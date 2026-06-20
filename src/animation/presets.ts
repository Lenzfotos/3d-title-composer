import type { Animation, Track } from '../types';

export type PresetName = 'spin' | 'rise' | 'shimmer';

export const PRESETS: { name: PresetName; label: string }[] = [
  { name: 'spin', label: 'Spin' },
  { name: 'rise', label: 'Rise' },
  { name: 'shimmer', label: 'Shimmer' },
];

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
      tracks = [{ property: 'rotY', keys: [{ time: 0, value: 0 }, { time: d, value: 360 }] }];
      break;

    case 'rise':
      tracks = [
        { property: 'y', keys: [{ time: 0, value: -1.5 }, { time: d * 0.6, value: 0 }] },
        { property: 'scale', keys: [{ time: 0, value: 0.6 }, { time: d * 0.6, value: 1 }] },
      ];
      break;

    case 'shimmer':
      tracks = [
        {
          property: 'roughness',
          keys: [
            { time: 0, value: 0.5 },
            { time: d * 0.5, value: 0.05 },
            { time: d, value: 0.5 },
          ],
        },
        {
          property: 'metalness',
          keys: [
            { time: 0, value: 0.6 },
            { time: d * 0.5, value: 1 },
            { time: d, value: 0.6 },
          ],
        },
        { property: 'rotY', keys: [{ time: 0, value: -8 }, { time: d * 0.5, value: 8 }, { time: d, value: -8 }] },
      ];
      break;
  }

  return { tracks };
}
