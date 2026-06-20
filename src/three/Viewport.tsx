import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import { SceneManager } from './SceneManager';

export function Viewport() {
  const hostRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<SceneManager | null>(null);

  // Create the scene manager once and keep it in sync with the store.
  useEffect(() => {
    if (!hostRef.current) return;
    const manager = new SceneManager(hostRef.current, (id) => useStore.getState().select(id));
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

  const hasElements = useStore((s) => s.elements.length > 0);
  const addText = useStore((s) => s.addText);

  return (
    <div className="viewport">
      <div ref={hostRef} className="viewport-canvas" />
      {!hasElements && (
        <div className="viewport-empty">
          <p>Nothing here yet.</p>
          <button onClick={() => addText()}>＋ Text</button>
        </div>
      )}
    </div>
  );
}
