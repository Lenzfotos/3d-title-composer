import { useState } from 'react';
import ColorThief from 'colorthief';
import { useStore } from '../store';
import { Slider } from './Slider';
import type { Material } from '../types';

interface Preset {
  label: string;
  metalness: number;
  roughness: number;
}

// Material presets adjust finish only (metalness/roughness), not color.
const PRESETS: Preset[] = [
  { label: 'Chrome', metalness: 1, roughness: 0.05 },
  { label: 'Polished', metalness: 1, roughness: 0.2 },
  { label: 'Brushed', metalness: 1, roughness: 0.55 },
  { label: 'Glossy', metalness: 0, roughness: 0.15 },
  { label: 'Matte', metalness: 0, roughness: 0.85 },
];

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function MaterialControls({ id, material }: { id: string; material: Material }) {
  const updateMaterial = useStore((s) => s.updateMaterial);

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>, key: 'texture' | 'normalMap') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = await readFileAsDataURL(file);
    updateMaterial(id, { [key]: url });
  };

  return (
    <div>
      <label className="field">
        <span className="field-label">Color</span>
        <input
          type="color"
          value={material.color}
          onChange={(e) => updateMaterial(id, { color: e.target.value })}
        />
      </label>

      <Slider label="Metalness" value={material.metalness} min={0} max={1} step={0.01} onChange={(v) => updateMaterial(id, { metalness: v })} />
      <Slider label="Roughness" value={material.roughness} min={0} max={1} step={0.01} onChange={(v) => updateMaterial(id, { roughness: v })} />

      <div className="presets">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            className="chip"
            onClick={() => updateMaterial(id, { metalness: p.metalness, roughness: p.roughness })}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="field-row tex-row">
        <TextureSlot
          label="Texture"
          active={!!material.texture}
          onUpload={(e) => onUpload(e, 'texture')}
          onClear={() => updateMaterial(id, { texture: undefined })}
        />
        <TextureSlot
          label="Normal map"
          active={!!material.normalMap}
          onUpload={(e) => onUpload(e, 'normalMap')}
          onClear={() => updateMaterial(id, { normalMap: undefined })}
        />
      </div>

      <ReferencePalette onPick={(hex) => updateMaterial(id, { color: hex })} />
    </div>
  );
}

function TextureSlot({
  label,
  active,
  onUpload,
  onClear,
}: {
  label: string;
  active: boolean;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}) {
  return (
    <div className="field tex-slot">
      <span className="field-label">{label}</span>
      <label className="upload-btn">
        {active ? 'Replace' : 'Upload'}
        <input type="file" accept="image/*" onChange={onUpload} hidden />
      </label>
      {active && (
        <button className="ghost small-btn" onClick={onClear}>
          Clear
        </button>
      )}
    </div>
  );
}

function ReferencePalette({ onPick }: { onPick: (hex: string) => void }) {
  const [palette, setPalette] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const onRef = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const url = await readFileAsDataURL(file);
      const img = new Image();
      img.src = url;
      await img.decode();
      const colors = new ColorThief().getPalette(img, 6) ?? [];
      setPalette(colors.map(rgbToHex));
    } catch {
      setError('Could not read that image.');
    }
  };

  return (
    <div className="reference">
      <h3>Reference palette</h3>
      <label className="upload-btn block">
        Upload reference image
        <input type="file" accept="image/*" onChange={onRef} hidden />
      </label>
      {error && <p className="muted small">{error}</p>}
      {palette.length > 0 && (
        <>
          <div className="swatches">
            {palette.map((hex) => (
              <button
                key={hex}
                className="swatch"
                style={{ background: hex }}
                title={`Apply ${hex}`}
                onClick={() => onPick(hex)}
              />
            ))}
          </div>
          <p className="muted small">
            Palette extraction only — click a swatch to set the element color. Fonts and lighting
            aren't inferred.
          </p>
        </>
      )}
    </div>
  );
}
