import type { ImageData as ImageElData } from '../types';
import { loadImage, readFileAsDataURL } from '../util/file';

export interface DetectedImage {
  src: string;
  sourceType: ImageElData['sourceType'];
  aspect: number;
}

// Sample the alpha channel; if a meaningful fraction of pixels are translucent
// the image already has a usable cutout, otherwise it's treated as opaque.
function hasAlpha(img: HTMLImageElement): boolean {
  const max = 256;
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let transparent = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) transparent++;
  }
  return transparent / (w * h) > 0.02;
}

export async function detectImageType(file: File): Promise<DetectedImage> {
  const src = await readFileAsDataURL(file);
  const img = await loadImage(src);
  const aspect = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;

  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    return { src, sourceType: 'svg', aspect };
  }
  return { src, sourceType: hasAlpha(img) ? 'png-alpha' : 'opaque', aspect };
}
