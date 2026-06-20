import { ControlPanel } from './panels/ControlPanel';
import { LayersPanel } from './panels/LayersPanel';
import { Viewport } from './three/Viewport';

export function App() {
  return (
    <div className="app">
      <header className="topbar">
        <strong>3D Title &amp; Logo Composer</strong>
        <span className="muted small">Text MVP · transparent PNG export</span>
      </header>
      <div className="workspace">
        <ControlPanel />
        <Viewport />
        <LayersPanel />
      </div>
    </div>
  );
}
