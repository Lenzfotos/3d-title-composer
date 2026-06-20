import { useStore } from '../store';
import { FONTS } from '../fonts';
import { Slider } from './Slider';
import { ExportControls } from './ExportControls';
import { MaterialControls } from './MaterialControls';
import { TransformControlsPanel } from './TransformControlsPanel';
import { ReliefControls } from './ReliefControls';
import type { ImageElement, TextElement } from '../types';

export function ControlPanel() {
  const element = useStore((s) => s.elements.find((e) => e.id === s.selectedId));

  if (!element) return <SceneControls />;
  if (element.type === 'text') return <TextControls key={element.id} element={element} />;
  return <ImageControls key={element.id} element={element} />;
}

const SOURCE_LABEL: Record<ImageElement['image']['sourceType'], string> = {
  svg: 'SVG (vector)',
  'png-alpha': 'PNG · has transparency',
  opaque: 'Opaque image',
};

function ImageControls({ element }: { element: ImageElement }) {
  const updateImage = useStore((s) => s.updateImage);
  const updateDepth = useStore((s) => s.updateDepth);
  const id = element.id;
  const { image, material, depth } = element;

  const canExtrude = image.sourceType !== 'opaque';
  const extruding = image.mode === 'extrude';

  return (
    <aside className="panel">
      <h2>Image</h2>

      <div className="image-head">
        <img className="image-thumb" src={image.src} alt="" />
        <div>
          <span className="badge">{SOURCE_LABEL[image.sourceType]}</span>
          <p className="muted small">Lit &amp; tiltable. Use the gizmo or sliders.</p>
        </div>
      </div>

      <h3>Geometry</h3>
      {canExtrude ? (
        <>
          <div className="seg">
            <button className={!extruding ? 'active' : ''} onClick={() => updateImage(id, { mode: 'flat' })}>
              Flat
            </button>
            <button className={extruding ? 'active' : ''} onClick={() => updateImage(id, { mode: 'extrude' })}>
              {image.sourceType === 'svg' ? 'Extrude paths' : 'Extrude outline'}
            </button>
          </div>
          {extruding && (
            <>
              <Slider label="Extrude" value={depth.extrude} min={0.02} max={1.5} step={0.01} onChange={(v) => updateDepth(id, { extrude: v })} />
              <Slider label="Bevel" value={depth.bevel} min={0} max={0.2} step={0.005} onChange={(v) => updateDepth(id, { bevel: v })} />
              <p className="muted small">Solid 3D form from the silhouette — the image texture is dropped.</p>
            </>
          )}
        </>
      ) : (
        <p className="muted small">
          Opaque image — flat only. Background removal (a later step) will unlock outline extrude.
        </p>
      )}

      {!extruding && <ReliefControls element={element} />}

      <h3>Material</h3>
      <MaterialControls id={id} material={material} />

      <h3>Transform</h3>
      <TransformControlsPanel id={id} transform={element.transform} />

      <h3>Export</h3>
      <ExportControls />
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
  const id = element.id;
  const { text, depth, material } = element;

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
      <MaterialControls id={id} material={material} />

      <h3>Transform</h3>
      <TransformControlsPanel id={id} transform={element.transform} />

      <h3>Export</h3>
      <ExportControls />
    </aside>
  );
}
