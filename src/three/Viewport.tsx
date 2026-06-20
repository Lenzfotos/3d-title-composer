import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { AddImageButton } from '../panels/AddImageButton';
import { computeOverrides } from '../animation/evaluate';
import { SceneManager, type GizmoMode } from './SceneManager';

const MODES: { mode: GizmoMode; label: string; key: string }[] = [
  { mode: 'translate', label: 'Move', key: 'W' },
  { mode: 'rotate', label: 'Rotate', key: 'E' },
  { mode: 'scale', label: 'Scale', key: 'R' },
];

export function Viewport() {
  const hostRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<SceneManager | null>(null);
  const [mode, setMode] = useState<GizmoMode>('translate');

  // Create the scene manager once and keep it in sync with the store.
  useEffect(() => {
    if (!hostRef.current) return;
    const manager = new SceneManager(
      hostRef.current,
      (id) => useStore.getState().select(id),
      (id, patch) => useStore.getState().updateTransform(id, patch),
    );
    managerRef.current = manager;

    // Expose for the export button without prop-drilling the imperative handle.
    (window as unknown as { __scene?: SceneManager }).__scene = manager;

    const apply = () => {
      const { elements, selectedId } = useStore.getState();
      manager.sync(elements, selectedId);
    };
    apply();
    const unsub = useStore.subscribe(apply);

    return () => {
      unsub();
      manager.dispose();
      managerRef.current = null;
    };
  }, []);

  // Animation playback: a continuous rAF that advances the playhead while
  // playing and pushes evaluated overrides onto the scene (reads the store
  // imperatively to avoid a React re-render per frame).
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const st = useStore.getState();
      const manager = managerRef.current;
      if (manager) {
        if (st.animationMode) {
          if (st.playing) {
            let t = st.playhead + dt;
            if (t >= st.duration) {
              if (st.loop) t = st.duration > 0 ? t % st.duration : 0;
              else {
                t = st.duration;
                st.pause();
              }
            }
            st.setPlayhead(t);
          }
          manager.applyAnimatedValues(computeOverrides(st.elements, useStore.getState().playhead));
        } else {
          manager.clearAnimatedValues();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Keyboard shortcuts for gizmo mode (W/E/R), ignoring text inputs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const hit = MODES.find((m) => m.key.toLowerCase() === e.key.toLowerCase());
      if (hit) selectMode(hit.mode);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectMode = (m: GizmoMode) => {
    setMode(m);
    managerRef.current?.setGizmoMode(m);
  };

  const hasElements = useStore((s) => s.elements.length > 0);
  const hasSelection = useStore((s) => s.selectedId !== null);
  const addText = useStore((s) => s.addText);

  return (
    <div className="viewport">
      <div ref={hostRef} className="viewport-canvas" />

      {hasSelection && (
        <div className="gizmo-toolbar">
          {MODES.map((m) => (
            <button
              key={m.mode}
              className={mode === m.mode ? 'active' : ''}
              title={`${m.label} (${m.key})`}
              onClick={() => selectMode(m.mode)}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      {!hasElements && (
        <div className="viewport-empty">
          <p>Nothing here yet.</p>
          <div className="empty-actions">
            <button onClick={() => addText()}>＋ Text</button>
            <AddImageButton />
          </div>
        </div>
      )}
    </div>
  );
}
