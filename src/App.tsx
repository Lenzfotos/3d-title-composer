import { useStore } from './store';
import { ControlPanel } from './panels/ControlPanel';
import { LayersPanel } from './panels/LayersPanel';
import { Timeline } from './panels/Timeline';
import { Viewport } from './three/Viewport';

export function App() {
  const animationMode = useStore((s) => s.animationMode);
  const toggleAnimationMode = useStore((s) => s.toggleAnimationMode);

  return (
    <div className="app">
      <header className="topbar">
        <strong>3D Title &amp; Logo Composer</strong>
        <span className="muted small">Text · images · materials · animation</span>
        <button
          className={`animate-toggle${animationMode ? ' active' : ''}`}
          onClick={() => toggleAnimationMode()}
        >
          {animationMode ? '● Animating' : '◷ Animate'}
        </button>
      </header>
      <div className="workspace">
        <ControlPanel />
        <Viewport />
        <LayersPanel />
      </div>
      {animationMode && <Timeline />}
    </div>
  );
}
