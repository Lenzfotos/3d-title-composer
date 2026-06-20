// The scene is an ordered list of Elements. Text and image elements share a
// common "spine"; they differ only in how they generate geometry. All
// transforms, materials, lighting and export logic treat them identically.

export type ElementType = 'text' | 'image';

export interface Transform {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
}

export interface Depth {
  extrude: number;
  bevel: number;
}

export interface Material {
  color: string;
  metalness: number;
  roughness: number;
  texture?: string;
  normalMap?: string;
  normalScale?: number; // relief intensity; negative debosses
}

export interface TextData {
  content: string;
  font: string; // font id from the catalog
  fontSize: number;
  lineHeight: number;
  align: 'left' | 'center' | 'right';
}

export interface ImageData {
  src: string;
  sourceType: 'svg' | 'png-alpha' | 'opaque';
  aspect: number; // natural width / height, for flat-plane sizing
  mode: 'flat' | 'extrude';
  silhouettePath?: string;
  bgRemoved: boolean;
}

// Properties that can be keyframed. Transform channels plus a couple of
// material channels (used by the shimmer preset).
export type AnimatableProperty =
  | 'x'
  | 'y'
  | 'z'
  | 'rotX'
  | 'rotY'
  | 'rotZ'
  | 'scale'
  | 'metalness'
  | 'roughness';

export interface Keyframe {
  id: string;
  time: number; // seconds
  value: number;
}

export interface Track {
  property: AnimatableProperty;
  keys: Keyframe[]; // sorted by time
}

export interface Animation {
  tracks: Track[];
}

export interface ElementBase {
  id: string;
  type: ElementType;
  transform: Transform;
  depth: Depth;
  material: Material;
  zOrder: number;
  locked: boolean;
  visible: boolean;
  animation?: Animation;
}

export interface TextElement extends ElementBase {
  type: 'text';
  text: TextData;
}

export interface ImageElement extends ElementBase {
  type: 'image';
  image: ImageData;
}

export type Element = TextElement | ImageElement;

export interface Background {
  transparent: true;
}

export interface SceneState {
  elements: Element[];
  selectedId: string | null;
  background: Background;
}

export const DEFAULT_TRANSFORM: Transform = {
  x: 0,
  y: 0,
  z: 0,
  rotX: 0,
  rotY: 0,
  rotZ: 0,
  scale: 1,
};

export const DEFAULT_DEPTH: Depth = { extrude: 0.25, bevel: 0.03 };

export const DEFAULT_MATERIAL: Material = {
  color: '#e8c15a',
  metalness: 0.6,
  roughness: 0.3,
};
