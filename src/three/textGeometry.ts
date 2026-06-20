import * as THREE from 'three';
import opentype from 'opentype.js';
import type { Depth, TextData } from '../types';

const fontCache = new Map<string, Promise<opentype.Font>>();

export function loadFont(url: string): Promise<opentype.Font> {
  let p = fontCache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to load font: ${url} (${r.status})`);
        return r.arrayBuffer();
      })
      .then((buf) => opentype.parse(buf));
    fontCache.set(url, p);
  }
  return p;
}

interface BuildOpts {
  text: TextData;
  depth: Depth;
  curveSegments?: number;
}

// opentype.js emits glyph paths in a y-down coordinate space (canvas
// convention). We negate y while transcribing commands so the text is upright
// in Three's y-up world.
function appendCommands(shapePath: THREE.ShapePath, path: opentype.Path): void {
  for (const cmd of path.commands) {
    switch (cmd.type) {
      case 'M':
        shapePath.moveTo(cmd.x, -cmd.y);
        break;
      case 'L':
        shapePath.lineTo(cmd.x, -cmd.y);
        break;
      case 'C':
        shapePath.bezierCurveTo(cmd.x1, -cmd.y1, cmd.x2, -cmd.y2, cmd.x, -cmd.y);
        break;
      case 'Q':
        shapePath.quadraticCurveTo(cmd.x1, -cmd.y1, cmd.x, -cmd.y);
        break;
      case 'Z':
        // current subpath auto-closes when the next subpath/extrude runs
        break;
    }
  }
}

/**
 * Build an extruded BufferGeometry for a (possibly multi-line) text element.
 * The geometry is centered on the origin so transform gizmos and sliders pivot
 * around the visual center.
 */
export function buildTextGeometry(font: opentype.Font, opts: BuildOpts): THREE.BufferGeometry {
  const { text, depth } = opts;
  const curveSegments = opts.curveSegments ?? 6;
  const size = text.fontSize;
  const lines = text.content.length ? text.content.split('\n') : [' '];
  const lineStep = size * text.lineHeight;

  const widths = lines.map((line) => font.getAdvanceWidth(line || ' ', size));
  const maxWidth = Math.max(...widths, 0.0001);

  const shapePath = new THREE.ShapePath();
  lines.forEach((line, i) => {
    if (!line) return;
    const w = widths[i];
    let x = 0;
    if (text.align === 'center') x = (maxWidth - w) / 2;
    else if (text.align === 'right') x = maxWidth - w;
    const y = i * lineStep; // baseline grows downward; negated inside append
    appendCommands(shapePath, font.getPath(line, x, y, size));
  });

  // After the y-flip, glyph outer contours wind clockwise, so solid regions are
  // not CCW. Passing isCCW=false makes toShapes treat letters as solids and
  // their counters (e.g. the bowl of "D", "O", "A") as holes.
  const shapes = shapePath.toShapes(false);

  const bevelEnabled = depth.bevel > 0;
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: depth.extrude,
    bevelEnabled,
    bevelThickness: depth.bevel,
    bevelSize: depth.bevel,
    bevelSegments: 2,
    curveSegments,
    steps: 1,
  });

  geometry.center();
  geometry.computeVertexNormals();
  return geometry;
}
