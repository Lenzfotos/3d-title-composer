import { useStore } from '../store';
import { FONTS } from '../fonts';
import { Slider } from './Slider';
import { ExportControls } from './ExportControls';
import type { TextElement } from '../types';

export function ControlPanel() {
  const element = useStore((s) => s.elements.find((e) => e.id === s.selectedId));

  if (!element) return <SceneControls />;
  if (element.type === 'text') return <TextControls key={element.id} element={element} />;

  // Image controls land in a later build step.
  return (
    <aside className="panel">
      <h2>Image</h2>
      <p className="muted">Image controls coming in a later step.</p>
    </aside>
  );
}

function SceneControls() {
  return (
    <aside className="panel">
      <h2>Scene</h2>
      <p className="muted">Nothing selected. Background is transparent.</p>
      <p className="muted">Click an element in the viewport or the Layers panel to edit it.</p>
      <h3>Export</h3>
      <ExportControls />
    </aside>
  );
}

function TextControls({ element }: { element: TextElement }) {
  const updateText = useStore((s) => s.updateText);
  const updateDepth = useStore((s) => s.updateDepth);
  const updateMaterial = useStore((s) => s.updateMaterial);
  const updateTransform = useStore((s) => s.updateTransform);
  const id = element.id;
  const { text, depth, material, transform } = element;

  return (
    <aside className="panel">
      <h2>Text</h2>

      <label className="field">
        <span className="field-label">Content</span>
        <textarea
          rows={2}
          value={text.content}
          onChange={(e) => updateText(id, { content: e.target.value })}
        />
      </label>

      <label className="field">
        <span className="field-label">Font</span>
        <select value={text.font} onChange={(e) => updateText(id, { font: e.target.value })}>
          {FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </label>

      <div className="field-row">
        <label className="field">
          <span className="field-label">Align</span>
          <select
            value={text.align}
            onChange={(e) => updateText(id, { align: e.target.value as TextElement['text']['align'] })}
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>
      </div>

      <Slider label="Size" value={text.fontSize} min={0.2} max={3} step={0.05} onChange={(v) => updateText(id, { fontSize: v })} />
      <Slider label="Line height" value={text.lineHeight} min={0.8} max={2.5} step={0.05} onChange={(v) => updateText(id, { lineHeight: v })} />

      <h3>Depth</h3>
      <Slider label="Extrude" value={depth.extrude} min={0} max={1.5} step={0.01} onChange={(v) => updateDepth(id, { extrude: v })} />
      <Slider label="Bevel" value={depth.bevel} min={0} max={0.2} step={0.005} onChange={(v) => updateDepth(id, { bevel: v })} />

      <h3>Material</h3>
      <label className="field">
        <span className="field-label">Color</span>
        <input type="color" value={material.color} onChange={(e) => updateMaterial(id, { color: e.target.value })} />
      </label>
      <Slider label="Metalness" value={material.metalness} min={0} max={1} step={0.01} onChange={(v) => updateMaterial(id, { metalness: v })} />
      <Slider label="Roughness" value={material.roughness} min={0} max={1} step={0.01} onChange={(v) => updateMaterial(id, { roughness: v })} />

      <h3>Transform</h3>
      <Slider label="Pos X" value={transform.x} min={-5} max={5} step={0.05} onChange={(v) => updateTransform(id, { x: v })} />
      <Slider label="Pos Y" value={transform.y} min={-5} max={5} step={0.05} onChange={(v) => updateTransform(id, { y: v })} />
      <Slider label="Rotate X" value={transform.rotX} min={-180} max={180} step={1} onChange={(v) => updateTransform(id, { rotX: v })} />
      <Slider label="Rotate Y" value={transform.rotY} min={-180} max={180} step={1} onChange={(v) => updateTransform(id, { rotY: v })} />
      <Slider label="Rotate Z" value={transform.rotZ} min={-180} max={180} step={1} onChange={(v) => updateTransform(id, { rotZ: v })} />
      <Slider label="Scale" value={transform.scale} min={0.1} max={4} step={0.05} onChange={(v) => updateTransform(id, { scale: v })} />

      <h3>Export</h3>
      <ExportControls />
    </aside>
  );
}
