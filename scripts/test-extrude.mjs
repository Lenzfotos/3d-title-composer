// Headless test for the extrude normalize/center math in src/image/extrude.ts.
// Mirrors extrudeShapes() (bevel 0) and verifies a source-space shape becomes a
// centered, ~1-unit-tall solid with world-unit extrude depth — the scaling that
// is easy to get wrong. SVGLoader/canvas paths are DOM-only and tested in-app.
import * as THREE from 'three';

function shapesBBox(shapes) {
  const box = new THREE.Box2();
  for (const shape of shapes) {
    const pts = shape.extractPoints(12);
    for (const p of pts.shape) box.expandByPoint(p);
    for (const hole of pts.holes) for (const p of hole) box.expandByPoint(p);
  }
  return box;
}

function extrudeShapes(shapes, depth) {
  const box = shapesBBox(shapes);
  const size = new THREE.Vector2();
  box.getSize(size);
  const H = Math.max(size.y, 1e-3);
  const s = 1 / H;
  const geom = new THREE.ExtrudeGeometry(shapes, {
    depth: depth.extrude / s,
    bevelEnabled: false,
    curveSegments: 8,
    steps: 1,
  });
  geom.scale(s, -s, s);
  geom.center();
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  return geom;
}

// A 200px square frame (outer square with a square hole) in source space.
const outer = new THREE.Shape();
outer.moveTo(0, 0);
outer.lineTo(200, 0);
outer.lineTo(200, 200);
outer.lineTo(0, 200);
outer.closePath();
const hole = new THREE.Path();
hole.moveTo(60, 60);
hole.lineTo(140, 60);
hole.lineTo(140, 140);
hole.lineTo(60, 140);
hole.closePath();
outer.holes.push(hole);

const geom = extrudeShapes([outer], { extrude: 0.25, bevel: 0 });
const size = new THREE.Vector3();
geom.boundingBox.getSize(size);
const center = new THREE.Vector3();
geom.boundingBox.getCenter(center);

const near = (a, b, t = 1e-3) => Math.abs(a - b) <= t;
const checks = [
  ['height ~= 1', near(size.y, 1)],
  ['width ~= 1 (square)', near(size.x, 1)],
  ['depth ~= 0.25 world units', near(size.z, 0.25)],
  ['centered on origin', center.length() < 1e-6],
  ['has geometry', geom.getAttribute('position').count > 0],
];

let ok = true;
for (const [name, pass] of checks) {
  if (!pass) ok = false;
  console.log(`${pass ? 'OK  ' : 'FAIL'} ${name}`);
}
console.log(
  `size=${size.x.toFixed(3)}x${size.y.toFixed(3)}x${size.z.toFixed(3)} ` +
    `center=(${center.x.toFixed(4)},${center.y.toFixed(4)},${center.z.toFixed(4)})`,
);
console.log(ok ? 'extrude math: PASS' : 'extrude math: FAIL');
process.exit(ok ? 0 : 1);
