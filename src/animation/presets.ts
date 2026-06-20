import type { Animation, Keyframe, Track } from '../types';
import { uid } from '../util/id';

export type PresetName = 'spin' | 'rise' | 'shimmer';

export const PRESETS: { name: PresetName; label: string }[] = [
  { name: 'spin', label: 'Spin' },
  { name: 'rise', label: 'Rise' },
  { name: 'shimmer', label: 'Shimmer' },
];

const k = (time: number, value: number): Keyframe => ({ id: uid('k'), time, value });

/**
 * Build a keyframe animation for a preset, scaled to `duration` seconds.
 * Tracks hold absolute property values; the playback engine layers them over
 * each element's base transform/material.
 */
export function buildPreset(name: PresetName, duration: number): Animation {
  const d = Math.max(0.1, duration);
  let tracks: Track[];

  switch (name) {
    case 'spin':
      tracks = [{ property: 'rotY', keys: [k(0, 0), k(d, 360)] }];
      break;

    case 'rise':
      tracks = [
        { property: 'y', keys: [k(0, -1.5), k(d * 0.6, 0)] },
        { property: 'scale', keys: [k(0, 0.6), k(d * 0.6, 1)] },
      ];
      break;

    case 'shimmer':
      tracks = [
        { property: 'roughness', keys: [k(0, 0.5), k(d * 0.5, 0.05), k(d, 0.5)] },
        { property: 'metalness', keys: [k(0, 0.6), k(d * 0.5, 1), k(d, 0.6)] },
        { property: 'rotY', keys: [k(0, -8), k(d * 0.5, 8), k(d, -8)] },
      ];
      break;
  }

  return { tracks };
}
