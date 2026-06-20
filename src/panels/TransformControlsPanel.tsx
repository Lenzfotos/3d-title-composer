import { useStore } from '../store';
import { Slider } from './Slider';
import type { Transform } from '../types';

export function TransformControlsPanel({ id, transform }: { id: string; transform: Transform }) {
  const updateTransform = useStore((s) => s.updateTransform);
  return (
    <>
      <Slider label="Pos X" value={transform.x} min={-5} max={5} step={0.05} onChange={(v) => updateTransform(id, { x: v })} />
      <Slider label="Pos Y" value={transform.y} min={-5} max={5} step={0.05} onChange={(v) => updateTransform(id, { y: v })} />
      <Slider label="Pos Z" value={transform.z} min={-5} max={5} step={0.05} onChange={(v) => updateTransform(id, { z: v })} />
      <Slider label="Rotate X" value={transform.rotX} min={-180} max={180} step={1} onChange={(v) => updateTransform(id, { rotX: v })} />
      <Slider label="Rotate Y" value={transform.rotY} min={-180} max={180} step={1} onChange={(v) => updateTransform(id, { rotY: v })} />
      <Slider label="Rotate Z" value={transform.rotZ} min={-180} max={180} step={1} onChange={(v) => updateTransform(id, { rotZ: v })} />
      <Slider label="Scale" value={transform.scale} min={0.1} max={4} step={0.05} onChange={(v) => updateTransform(id, { scale: v })} />
    </>
  );
}
