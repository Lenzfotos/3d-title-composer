import { loadImage } from '../util/file';

/**
 * Generate a tangent-space normal map from an image's luminance (Sobel
 * gradients) and return it as a PNG data URL. Baked at a fixed base strength;
 * fine intensity is controlled live via the material's normalScale, so this
 * only needs to run once per image. Large images are downscaled for speed.
 */
export async function generateNormalMap(src: string, baseStrength = 2): Promise<string> {
  const img = await loadImage(src);
  const cap = 512;
  const scale = Math.min(1, cap / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(2, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(2, Math.round((img.naturalHeight || 1) * scale));

  const src2d = document.createElement('canvas');
  src2d.width = w;
  src2d.height = h;
  const sctx = src2d.getContext('2d');
  if (!sctx) throw new Error('No 2D context');
  sctx.drawImage(img, 0, 0, w, h);
  const px = sctx.getImageData(0, 0, w, h).data;

  // Luminance, weighted by alpha so transparent regions read as flat.
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const a = px[o + 3] / 255;
    lum[i] = ((px[o] * 0.299 + px[o + 1] * 0.587 + px[o + 2] * 0.114) / 255) * a;
  }
  const at = (x: number, y: number) => {
    const cx = Math.min(w - 1, Math.max(0, x));
    const cy = Math.min(h - 1, Math.max(0, y));
    return lum[cy * w + cx];
  };

  const out = new ImageData(w, h);
  const d = out.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Sobel gradients
      const gx =
        at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1) -
        (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1));
      const gy =
        at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1) -
        (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1));
      let nx = gx * baseStrength;
      let ny = gy * baseStrength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      const o = (y * w + x) * 4;
      d[o] = (nx * 0.5 + 0.5) * 255;
      d[o + 1] = (ny * 0.5 + 0.5) * 255;
      d[o + 2] = (1 / len) * 255;
      d[o + 3] = 255;
    }
  }

  const dst = document.createElement('canvas');
  dst.width = w;
  dst.height = h;
  dst.getContext('2d')!.putImageData(out, 0, 0);
  return dst.toDataURL('image/png');
}
