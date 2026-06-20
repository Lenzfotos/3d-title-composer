import { create } from 'zustand';
import {
  DEFAULT_DEPTH,
  DEFAULT_MATERIAL,
  DEFAULT_TRANSFORM,
  type Depth,
  type Element,
  type ImageData,
  type ImageElement,
  type Material,
  type TextData,
  type TextElement,
  type Transform,
} from './types';
import { DEFAULT_FONT_ID } from './fonts';
import { buildPreset, type PresetName } from './animation/presets';
import { uid } from './util/id';
import type { AnimatableProperty, Track } from './types';

// Images render as lit, untinted planes by default (white tint, matte finish).
const IMAGE_MATERIAL: Material = { color: '#ffffff', metalness: 0, roughness: 0.85 };

let counter = 0;
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

interface SceneStore {
  elements: Element[];
  selectedId: string | null;

  addText: () => string;
  addImage: (data: Omit<ImageData, 'bgRemoved' | 'mode'>) => string;
  removeElement: (id: string) => void;
  select: (id: string | null) => void;

  updateTransform: (id: string, patch: Partial<Transform>) => void;
  updateDepth: (id: string, patch: Partial<Depth>) => void;
  updateMaterial: (id: string, patch: Partial<Material>) => void;
  updateText: (id: string, patch: Partial<TextData>) => void;
  updateImage: (id: string, patch: Partial<ImageData>) => void;

  setVisible: (id: string, visible: boolean) => void;
  setLocked: (id: string, locked: boolean) => void;
  reorder: (from: number, to: number) => void;

  // Animation
  animationMode: boolean;
  duration: number;
  playhead: number;
  playing: boolean;
  loop: boolean;
  toggleAnimationMode: () => void;
  setDuration: (d: number) => void;
  setPlayhead: (t: number) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  toggleLoop: () => void;
  applyPreset: (id: string, name: PresetName) => void;
  clearAnimation: (id: string) => void;

  // Manual keyframe editing
  addKeyframe: (id: string, property: AnimatableProperty, time: number, value: number) => void;
  addTrack: (id: string, property: AnimatableProperty, time: number, value: number) => void;
  moveKeyframe: (id: string, property: AnimatableProperty, keyId: string, time: number) => void;
  setKeyframeValue: (id: string, property: AnimatableProperty, keyId: string, value: number) => void;
  removeKeyframe: (id: string, property: AnimatableProperty, keyId: string) => void;

  selected: () => Element | undefined;
}

function patchElement(
  elements: Element[],
  id: string,
  fn: (el: Element) => Element,
): Element[] {
  return elements.map((el) => (el.id === id ? fn(el) : el));
}

const clampTime = (t: number, duration: number) => Math.min(duration, Math.max(0, t));

function ensureTrack(tracks: Track[], property: AnimatableProperty): Track {
  let track = tracks.find((t) => t.property === property);
  if (!track) {
    track = { property, keys: [] };
    tracks.push(track);
  }
  return track;
}

/**
 * Apply a mutation to a deep copy of an element's animation tracks, then drop
 * any empty tracks and clear the animation entirely when none remain.
 */
function editTracks(el: Element, fn: (tracks: Track[]) => Track[]): Element {
  const copy: Track[] = (el.animation?.tracks ?? []).map((t) => ({
    property: t.property,
    keys: t.keys.map((k) => ({ ...k })),
  }));
  const next = fn(copy).filter((t) => t.keys.length > 0);
  return { ...el, animation: next.length ? { tracks: next } : undefined };
}

export const useStore = create<SceneStore>((set, get) => ({
  elements: [],
  selectedId: null,

  addText: () => {
    const id = newId('text');
    const el: TextElement = {
      id,
      type: 'text',
      transform: { ...DEFAULT_TRANSFORM },
      depth: { ...DEFAULT_DEPTH },
      material: { ...DEFAULT_MATERIAL },
      zOrder: get().elements.length,
      locked: false,
      visible: true,
      text: {
        content: 'TITLE',
        font: DEFAULT_FONT_ID,
        fontSize: 1,
        lineHeight: 1.2,
        align: 'center',
      },
    };
    set((s) => ({ elements: [...s.elements, el], selectedId: id }));
    return id;
  },

  addImage: (data) => {
    const id = newId('image');
    const el: ImageElement = {
      id,
      type: 'image',
      transform: { ...DEFAULT_TRANSFORM },
      depth: { ...DEFAULT_DEPTH },
      material: { ...IMAGE_MATERIAL },
      zOrder: get().elements.length,
      locked: false,
      visible: true,
      image: { ...data, mode: 'flat', bgRemoved: false },
    };
    set((s) => ({ elements: [...s.elements, el], selectedId: id }));
    return id;
  },

  removeElement: (id) =>
    set((s) => ({
      elements: s.elements.filter((e) => e.id !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
    })),

  select: (id) => set({ selectedId: id }),

  updateTransform: (id, patch) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) => ({
        ...el,
        transform: { ...el.transform, ...patch },
      })),
    })),

  updateDepth: (id, patch) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) => ({
        ...el,
        depth: { ...el.depth, ...patch },
      })),
    })),

  updateMaterial: (id, patch) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) => ({
        ...el,
        material: { ...el.material, ...patch },
      })),
    })),

  updateText: (id, patch) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) =>
        el.type === 'text' ? { ...el, text: { ...el.text, ...patch } } : el,
      ),
    })),

  updateImage: (id, patch) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) =>
        el.type === 'image' ? { ...el, image: { ...el.image, ...patch } } : el,
      ),
    })),

  setVisible: (id, visible) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) => ({ ...el, visible })),
    })),

  setLocked: (id, locked) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) => ({ ...el, locked })),
    })),

  reorder: (from, to) =>
    set((s) => {
      const next = [...s.elements];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return { elements: next.map((e, i) => ({ ...e, zOrder: i })) };
    }),

  // Animation
  animationMode: false,
  duration: 3,
  playhead: 0,
  playing: false,
  loop: true,

  toggleAnimationMode: () =>
    set((s) => ({ animationMode: !s.animationMode, playing: false, playhead: 0 })),
  setDuration: (d) => set({ duration: Math.max(0.1, d) }),
  setPlayhead: (t) => set({ playhead: t }),
  play: () => set({ playing: true }),
  pause: () => set({ playing: false }),
  stop: () => set({ playing: false, playhead: 0 }),
  toggleLoop: () => set((s) => ({ loop: !s.loop })),

  applyPreset: (id, name) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) => ({
        ...el,
        animation: buildPreset(name, s.duration),
      })),
    })),
  clearAnimation: (id) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) => ({ ...el, animation: undefined })),
    })),

  addKeyframe: (id, property, time, value) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) =>
        editTracks(el, (tracks) => {
          const track = ensureTrack(tracks, property);
          track.keys.push({ id: uid('k'), time: clampTime(time, s.duration), value });
          track.keys.sort((a, b) => a.time - b.time);
          return tracks;
        }),
      ),
    })),

  addTrack: (id, property, time, value) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) =>
        editTracks(el, (tracks) => {
          if (tracks.some((t) => t.property === property)) return tracks; // already exists
          tracks.push({ property, keys: [{ id: uid('k'), time: clampTime(time, s.duration), value }] });
          return tracks;
        }),
      ),
    })),

  moveKeyframe: (id, property, keyId, time) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) =>
        editTracks(el, (tracks) => {
          const track = tracks.find((t) => t.property === property);
          const key = track?.keys.find((k) => k.id === keyId);
          if (key) {
            key.time = clampTime(time, s.duration);
            track!.keys.sort((a, b) => a.time - b.time);
          }
          return tracks;
        }),
      ),
    })),

  setKeyframeValue: (id, property, keyId, value) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) =>
        editTracks(el, (tracks) => {
          const key = tracks.find((t) => t.property === property)?.keys.find((k) => k.id === keyId);
          if (key) key.value = value;
          return tracks;
        }),
      ),
    })),

  removeKeyframe: (id, property, keyId) =>
    set((s) => ({
      elements: patchElement(s.elements, id, (el) =>
        editTracks(el, (tracks) => {
          const track = tracks.find((t) => t.property === property);
          if (track) track.keys = track.keys.filter((k) => k.id !== keyId);
          return tracks;
        }),
      ),
    })),

  selected: () => {
    const { elements, selectedId } = get();
    return elements.find((e) => e.id === selectedId);
  },
}));
