import { useState } from 'react';
import { useStore } from '../store';
import { Slider } from './Slider';
import { generateNormalMap } from '../image/relief';
import type { ImageElement } from '../types';

export function ReliefControls({ element }: { element: ImageElement }) {
  const id = element.id;
  const updateMaterial = useStore((s) => s.updateMaterial);
  const [busy, setBusy] = useState(false);

  const enabled = !!element.material.normalMap;
  const strength = element.material.normalScale ?? 1;

  const toggle = async () => {
    if (enabled) {
      updateMaterial(id, { normalMap: undefined });
      return;
    }
    setBusy(true);
    try {
      const url = await generateNormalMap(element.image.src);
      updateMaterial(id, { normalMap: url, normalScale: 1 });
    } catch (err) {
      console.error('Relief generation failed', err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relief">
      <h3>Relief (2.5D)</h3>
      <label className="toggle">
        <input type="checkbox" checked={enabled} disabled={busy} onChange={toggle} />
        <span>{busy ? 'Generating…' : 'Emboss from image detail'}</span>
      </label>
      {enabled && (
        <>
          <Slider
            label="Strength"
            value={strength}
            min={-3}
            max={3}
            step={0.1}
            onChange={(v) => updateMaterial(id, { normalScale: v })}
          />
          <p className="muted small">Negative values deboss (push in) instead of emboss.</p>
        </>
      )}
    </div>
  );
}
