import { useRef, useState } from 'react';
import { useStore } from '../store';
import { baseValue, sampleTrack } from '../animation/evaluate';
import type { AnimatableProperty, Element, Track } from '../types';

const PROPERTIES: { property: AnimatableProperty; label: string; step: number }[] = [
  { property: 'x', label: 'Pos X', step: 0.05 },
  { property: 'y', label: 'Pos Y', step: 0.05 },
  { property: 'z', label: 'Pos Z', step: 0.05 },
  { property: 'rotX', label: 'Rotate X', step: 1 },
  { property: 'rotY', label: 'Rotate Y', step: 1 },
  { property: 'rotZ', label: 'Rotate Z', step: 1 },
  { property: 'scale', label: 'Scale', step: 0.05 },
  { property: 'metalness', label: 'Metalness', step: 0.01 },
  { property: 'roughness', label: 'Roughness', step: 0.01 },
];

const labelFor = (p: AnimatableProperty) => PROPERTIES.find((m) => m.property === p)?.label ?? p;
const stepFor = (p: AnimatableProperty) => PROPERTIES.find((m) => m.property === p)?.step ?? 0.05;

interface Selection {
  property: AnimatableProperty;
  keyId: string;
}

export function KeyframeEditor({
  element,
  duration,
  playhead,
}: {
  element: Element;
  duration: number;
  playhead: number;
}) {
  const addKeyframe = useStore((s) => s.addKeyframe);
  const addTrack = useStore((s) => s.addTrack);
  const moveKeyframe = useStore((s) => s.moveKeyframe);
  const setKeyframeValue = useStore((s) => s.setKeyframeValue);
  const removeKeyframe = useStore((s) => s.removeKeyframe);

  const [sel, setSel] = useState<Selection | null>(null);
  const [newProp, setNewProp] = useState<AnimatableProperty>('rotY');
  const suppressClick = useRef(false);

  const id = element.id;
  const tracks = element.animation?.tracks ?? [];
  const pct = (t: number) => `${Math.min(100, Math.max(0, (t / Math.max(duration, 0.001)) * 100))}%`;
  const tracked = new Set(tracks.map((t) => t.property));
  const available = PROPERTIES.filter((m) => !tracked.has(m.property));
  // The chosen property can go stale once it becomes tracked; fall back to the
  // first still-available one so the select and the button stay in sync.
  const effectiveProp = available.some((m) => m.property === newProp)
    ? newProp
    : available[0]?.property;

  const addAt = (track: Track, clientX: number, laneEl: HTMLElement) => {
    const rect = laneEl.getBoundingClientRect();
    const time = Math.min(duration, Math.max(0, ((clientX - rect.left) / rect.width) * duration));
    const value = track.keys.length ? sampleTrack(track, time)! : baseValue(element, track.property);
    addKeyframe(id, track.property, time, value);
  };

  const startDrag = (property: AnimatableProperty, keyId: string, laneEl: HTMLElement) => {
    const rect = laneEl.getBoundingClientRect();
    const onMove = (e: PointerEvent) => {
      suppressClick.current = true;
      const time = Math.min(duration, Math.max(0, ((e.clientX - rect.left) / rect.width) * duration));
      moveKeyframe(id, property, keyId, time);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      // Let the post-drag click be swallowed, then re-enable lane clicks.
      setTimeout(() => (suppressClick.current = false), 0);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const selectedKey =
    sel && tracks.find((t) => t.property === sel.property)?.keys.find((k) => k.id === sel.keyId);

  return (
    <div className="kf-editor">
      <div className="kf-add">
        <select
          value={effectiveProp ?? ''}
          onChange={(e) => setNewProp(e.target.value as AnimatableProperty)}
          disabled={!available.length}
        >
          {(available.length ? available : PROPERTIES).map((m) => (
            <option key={m.property} value={m.property}>
              {m.label}
            </option>
          ))}
        </select>
        <button
          className="ghost small-btn"
          disabled={!effectiveProp}
          onClick={() => {
            if (!effectiveProp) return;
            addTrack(id, effectiveProp, playhead, baseValue(element, effectiveProp));
          }}
        >
          ＋ Track
        </button>
        <span className="muted small">Click a lane to add a key · drag to move · select to edit</span>
      </div>

      {tracks.length === 0 && <p className="muted small">No keyframes. Apply a preset or add a track.</p>}

      <div className="track-rows">
        {tracks.map((track) => (
          <div key={track.property} className="track-row">
            <span className="track-name">{labelFor(track.property)}</span>
            <div
              className="track-lane"
              onClick={(e) => {
                if (suppressClick.current) return;
                addAt(track, e.clientX, e.currentTarget);
              }}
            >
              <div className="playhead-line" style={{ left: pct(playhead) }} />
              {track.keys.map((key) => {
                const isSel = sel?.property === track.property && sel?.keyId === key.id;
                return (
                  <span
                    key={key.id}
                    className={`keyframe${isSel ? ' selected' : ''}`}
                    style={{ left: pct(key.time) }}
                    title={`${key.time.toFixed(2)}s → ${key.value}`}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSel({ property: track.property, keyId: key.id });
                      startDrag(track.property, key.id, e.currentTarget.parentElement as HTMLElement);
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {sel && selectedKey && (
        <div className="kf-detail">
          <span className="track-name">{labelFor(sel.property)}</span>
          <label>
            t
            <input
              type="number"
              min={0}
              max={duration}
              step={0.05}
              value={Number(selectedKey.time.toFixed(3))}
              onChange={(e) => moveKeyframe(id, sel.property, sel.keyId, parseFloat(e.target.value) || 0)}
            />
          </label>
          <label>
            value
            <input
              type="number"
              step={stepFor(sel.property)}
              value={Number(selectedKey.value.toFixed(3))}
              onChange={(e) => setKeyframeValue(id, sel.property, sel.keyId, parseFloat(e.target.value) || 0)}
            />
          </label>
          <button
            className="ghost small-btn"
            onClick={() => {
              removeKeyframe(id, sel.property, sel.keyId);
              setSel(null);
            }}
          >
            Delete key
          </button>
        </div>
      )}
    </div>
  );
}
