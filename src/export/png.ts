import type { SceneManager } from '../three/SceneManager';

export const PNG_RESOLUTIONS = [720, 1080, 2160] as const;
export type PngResolution = (typeof PNG_RESOLUTIONS)[number];

/**
 * Capture the full composed scene as a transparent PNG and trigger a download.
 * Always available — independent of whether elements use real 3D depth.
 */
export function exportScenePNG(manager: SceneManager, height: PngResolution) {
  const url = manager.exportPNG(height);
  const a = document.createElement('a');
  a.href = url;
  a.download = `title-${height}p.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
