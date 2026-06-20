import type { AnimatableProperty, Animation, Element, Track } from '../types';

export type AnimatedValues = Partial<Record<AnimatableProperty, number>>;

/** Linear sample of a track at `time`, clamping before the first/after the last key. */
export function sampleTrack(track: Track, time: number): number | undefined {
  const keys = track.keys;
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

/** Evaluate every track of an animation at `time` into a property->value map. */
export function evaluateAnimation(animation: Animation, time: number): AnimatedValues {
  const out: AnimatedValues = {};
  for (const track of animation.tracks) {
    const v = sampleTrack(track, time);
    if (v !== undefined) out[track.property] = v;
  }
  return out;
}

/** The element's un-animated value for a property (the keyframe default). */
export function baseValue(el: Element, property: AnimatableProperty): number {
  switch (property) {
    case 'metalness':
      return el.material.metalness;
    case 'roughness':
      return el.material.roughness;
    default:
      return el.transform[property];
  }
}

/** Per-element animated values at `time`, only for elements that have tracks. */
export function computeOverrides(elements: Element[], time: number): Map<string, AnimatedValues> {
  const map = new Map<string, AnimatedValues>();
  for (const el of elements) {
    if (el.animation && el.animation.tracks.length) {
      map.set(el.id, evaluateAnimation(el.animation, time));
    }
  }
  return map;
}
