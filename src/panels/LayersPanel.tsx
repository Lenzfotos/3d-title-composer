import { useState } from 'react';
import { useStore } from '../store';
import { AddImageButton } from './AddImageButton';

export function LayersPanel() {
  const elements = useStore((s) => s.elements);
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const setVisible = useStore((s) => s.setVisible);
  const setLocked = useStore((s) => s.setLocked);
  const removeElement = useStore((s) => s.removeElement);
  const reorder = useStore((s) => s.reorder);
  const addText = useStore((s) => s.addText);

  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Top of the list = top of the z-stack, so render reversed.
  const ordered = elements.map((el, i) => ({ el, i })).reverse();

  return (
    <aside className="panel layers">
      <div className="layers-head">
        <h2>Layers</h2>
        <div className="layers-add">
          <button className="ghost" onClick={() => addText()}>
            ＋ Text
          </button>
          <AddImageButton className="ghost" />
        </div>
      </div>

      {elements.length === 0 && <p className="muted">No elements yet.</p>}

      <ul className="layer-list">
        {ordered.map(({ el, i }) => (
          <li
            key={el.id}
            className={`layer-item${el.id === selectedId ? ' selected' : ''}`}
            draggable
            onDragStart={() => setDragIndex(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex !== null && dragIndex !== i) reorder(dragIndex, i);
              setDragIndex(null);
            }}
            onClick={() => select(el.id)}
          >
            <span className="layer-name">
              {el.type === 'text' ? (
                el.text.content.split('\n')[0] || '(empty)'
              ) : (
                <>
                  <img className="layer-thumb" src={el.image.src} alt="" />
                  Image
                </>
              )}
            </span>
            <span className="layer-actions">
              <button
                className="icon"
                title={el.visible ? 'Hide' : 'Show'}
                onClick={(e) => {
                  e.stopPropagation();
                  setVisible(el.id, !el.visible);
                }}
              >
                {el.visible ? '👁' : '🚫'}
              </button>
              <button
                className="icon"
                title={el.locked ? 'Unlock' : 'Lock'}
                onClick={(e) => {
                  e.stopPropagation();
                  setLocked(el.id, !el.locked);
                }}
              >
                {el.locked ? '🔒' : '🔓'}
              </button>
              <button
                className="icon"
                title="Delete"
                onClick={(e) => {
                  e.stopPropagation();
                  removeElement(el.id);
                }}
              >
                ✕
              </button>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
