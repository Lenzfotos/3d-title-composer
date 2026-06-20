import { useState } from 'react';
import { exportScenePNG, PNG_RESOLUTIONS, type PngResolution } from '../export/png';
import type { SceneManager } from '../three/SceneManager';

function getManager(): SceneManager | undefined {
  return (window as unknown as { __scene?: SceneManager }).__scene;
}

export function ExportControls() {
  const [res, setRes] = useState<PngResolution>(1080);

  return (
    <div className="export">
      <label className="field">
        <span className="field-label">PNG resolution</span>
        <select value={res} onChange={(e) => setRes(Number(e.target.value) as PngResolution)}>
          {PNG_RESOLUTIONS.map((r) => (
            <option key={r} value={r}>
              {r}p
            </option>
          ))}
        </select>
      </label>
      <button
        className="primary"
        onClick={() => {
          const m = getManager();
          if (m) exportScenePNG(m, res);
        }}
      >
        Export PNG (transparent)
      </button>
      <button className="ghost" disabled title="SVG export is available only when every element is flat/2D.">
        Export SVG
      </button>
      <p className="muted small">
        SVG export is disabled because elements use real 3D depth — that requires WebGL, which can't
        produce true vector output.
      </p>
    </div>
  );
}
