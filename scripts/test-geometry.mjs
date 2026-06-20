// Headless smoke test for the text-geometry pipeline. Mirrors
// src/three/textGeometry.ts and runs without a WebGL context, so it verifies
// the opentype -> THREE.Shape -> ExtrudeGeometry path produces real geometry.
import * as THREE from 'three';
import opentype from 'opentype.js';
import { readFileSync } from 'node:fs';

function appendCommands(shapePath, path) {
  for (const c of path.commands) {
    if (c.type === 'M') shapePath.moveTo(c.x, -c.y);
    else if (c.type === 'L') shapePath.lineTo(c.x, -c.y);
    else if (c.type === 'C') shapePath.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
    else if (c.type === 'Q') shapePath.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y);
  }
}

function build(font, content, size = 1) {
  const sp = new THREE.ShapePath();
  appendCommands(sp, font.getPath(content, 0, 0, size));
  const shapes = sp.toShapes(false);
  const geom = new THREE.ExtrudeGeometry(shapes, {
    depth: 0.25,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 6,
    steps: 1,
  });
  geom.center();
  geom.computeBoundingBox();
  return { geom, shapeCount: shapes.length };
}

const buf = readFileSync(new URL('../public/fonts/Anton-Regular.ttf', import.meta.url));
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

// Expected solid-shape counts confirm letters render as solids and counters
// (the bowls of D, O, A, g) become holes rather than inverting.
const cases = [
  { word: 'TITLE', shapes: 5 }, // no counters
  { word: 'TIDE', shapes: 4 }, // D has a counter -> hole, not a 5th solid
  { word: 'OO', shapes: 2 },
];
let ok = true;
for (const { word, shapes } of cases) {
  const { geom, shapeCount } = build(font, word);
  const pos = geom.getAttribute('position');
  const size = geom.boundingBox.getSize(new THREE.Vector3());
  const pass = pos.count > 0 && size.x > 0 && size.z > 0 && shapeCount === shapes;
  if (!pass) ok = false;
  console.log(
    `${word.padEnd(6)} shapes=${shapeCount} (want ${shapes}) verts=${pos.count} ` +
      `bbox=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)} ` +
      `${pass ? 'OK' : 'FAIL'}`,
  );
}
console.log(ok ? 'geometry pipeline: PASS' : 'geometry pipeline: FAIL');
process.exit(ok ? 0 : 1);
