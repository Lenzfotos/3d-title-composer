// Headless test for the keyframe interpolation in src/animation/evaluate.ts.
// Mirrors sampleTrack() (linear, clamped) and checks the preset curves.
function sampleTrack(keys, time) {
  if (keys.length === 0) return undefined;
  if (time <= keys[0].time) return keys[0].value;
  const last = keys[keys.length - 1];
  if (time >= last.time) return last.value;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = b.time - a.time;
      const t = span <= 0 ? 0 : (time - a.time) / span;
      return a.value + (b.value - a.value) * t;
    }
  }
  return last.value;
}

const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const spin = [{ time: 0, value: 0 }, { time: 3, value: 360 }];
const rise = [{ time: 0, value: -1.5 }, { time: 1.8, value: 0 }];
const shimmer = [{ time: 0, value: 0.5 }, { time: 1.5, value: 0.05 }, { time: 3, value: 0.5 }];

const cases = [
  ['spin t=0', sampleTrack(spin, 0), 0],
  ['spin t=1.5 (mid)', sampleTrack(spin, 1.5), 180],
  ['spin t=3 (end)', sampleTrack(spin, 3), 360],
  ['spin t=4 (clamp hi)', sampleTrack(spin, 4), 360],
  ['spin t=-1 (clamp lo)', sampleTrack(spin, -1), 0],
  ['rise t=0.9 (mid)', sampleTrack(rise, 0.9), -0.75],
  ['rise t=2 (past last)', sampleTrack(rise, 2), 0],
  ['shimmer t=0.75 (1st seg)', sampleTrack(shimmer, 0.75), 0.275],
  ['shimmer t=1.5 (trough)', sampleTrack(shimmer, 1.5), 0.05],
  ['shimmer t=2.25 (2nd seg)', sampleTrack(shimmer, 2.25), 0.275],
];

let ok = true;
for (const [name, got, want] of cases) {
  const pass = got !== undefined && near(got, want);
  if (!pass) ok = false;
  console.log(`${pass ? 'OK  ' : 'FAIL'} ${name}: got ${got}, want ${want}`);
}
console.log(ok ? 'animation interpolation: PASS' : 'animation interpolation: FAIL');
process.exit(ok ? 0 : 1);
