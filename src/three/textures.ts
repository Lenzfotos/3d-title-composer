import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map<string, Promise<THREE.Texture>>();

/**
 * Load a texture from a URL (including data URLs), cached by URL.
 * `srgb` should be true for color maps and false for data maps (normal maps).
 */
export function loadTexture(url: string, srgb: boolean): Promise<THREE.Texture> {
  const key = `${srgb ? 's' : 'l'}:${url}`;
  let p = cache.get(key);
  if (!p) {
    p = loader.loadAsync(url).then((tex) => {
      tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 4;
      return tex;
    });
    cache.set(key, p);
  }
  return p;
}
