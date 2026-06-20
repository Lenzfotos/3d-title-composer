import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { isoLines } from 'marchingsquares';
import { loadImage } from '../util/file';
import type { Depth } from '../types';

// 2D bounds of a set of shapes (including holes), sampling curves coarsely.
function shapesBBox(shapes: THREE.Shape[]): THREE.Box2 {
  const box = new THREE.Box2();
  for (const shape of shapes) {
    const pts = shape.extractPoints(12);
    for (const p of pts.shape) box.expandByPoint(p as THREE.Vector2);
    for (const hole of pts.holes) for (const p of hole) box.expandByPoint(p as THREE.Vector2);
  }
  return box;
}

/**
 * Extrude 2D shapes into a centered, ~1-unit-tall solid. Shapes come in source
 * space (SVG px / image px, y-down); we extrude in that space so bevels stay
 * proportional, then scale to world units and flip Y. DoubleSide keeps faces lit
 * regardless of the mirror's winding flip.
 */
function extrudeShapes(shapes: THREE.Shape[], depth: Depth): THREE.BufferGeometry {
  const box = shapesBBox(shapes);
  const size = new THREE.Vector2();
  box.getSize(size);
  const H = Math.max(size.y, 1e-3);
  const s = 1 / H; // target height ~1 world unit

  const geom = new THREE.ExtrudeGeometry(shapes, {
    depth: depth.extrude / s,
    bevelEnabled: depth.bevel > 0,
    bevelThickness: depth.bevel / s,
    bevelSize: depth.bevel / s,
    bevelSegments: 2,
    curveSegments: 8,
    steps: 1,
  });
  geom.scale(s, -s, s);
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export function buildSvgGeometry(svgText: string, depth: Depth): THREE.BufferGeometry {
  const data = new SVGLoader().parse(svgText);
  const shapes: THREE.Shape[] = [];
  for (const path of data.paths) shapes.push(...SVGLoader.createShapes(path));
  if (!shapes.length) throw new Error('No extrudable shapes found in SVG');
  return extrudeShapes(shapes, depth);
}

// Downsampled, border-padded alpha grid so traced contours always close.
async function alphaGrid(src: string, target = 220): Promise<number[][]> {
  const img = await loadImage(src);
  const scale = Math.min(1, target / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(2, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(2, Math.round((img.naturalHeight || 1) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D context');
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const grid: number[][] = [];
  for (let y = -1; y <= h; y++) {
    const row: number[] = [];
    for (let x = -1; x <= w; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) row.push(0);
      else row.push(data[(y * w + x) * 4 + 3] > 127 ? 1 : 0);
    }
    grid.push(row);
  }
  return grid;
}

export async function buildAlphaGeometry(src: string, depth: Depth): Promise<THREE.BufferGeometry> {
  const grid = await alphaGrid(src);
  const rings = isoLines(grid, 0.5, { noFrame: true });

  const shapePath = new THREE.ShapePath();
  for (const ring of rings) {
    if (ring.length < 3) continue;
    shapePath.moveTo(ring[0][0], ring[0][1]);
    for (let i = 1; i < ring.length; i++) shapePath.lineTo(ring[i][0], ring[i][1]);
  }
  const shapes = shapePath.toShapes(true);
  if (!shapes.length) throw new Error('Could not trace a silhouette from the alpha channel');
  return extrudeShapes(shapes, depth);
}
