import { useState } from 'react';
import { useStore } from '../store';
import { PRESETS } from '../animation/presets';
import { getManager } from '../three/handle';
import { isWebMSupported, recordCanvas, downloadBlob } from '../export/webm';
import type { Element } from '../types';

export function Timeline() {
  const duration = useStore((s) => s.duration);
  const playhead = useStore((s) => s.playhead);
  const playing = useStore((s) => s.playing);
  const loop = useStore((s) => s.loop);
  const play = useStore((s) => s.play);
  const pause = useStore((s) => s.pause);
  const stop = useStore((s) => s.stop);
  const toggleLoop = useStore((s) => s.toggleLoop);
  const setDuration = useStore((s) => s.setDuration);
  const setPlayhead = useStore((s) => s.setPlayhead);
  const applyPreset = useStore((s) => s.applyPreset);
  const clearAnimation = useStore((s) => s.clearAnimation);

  const selected = useStore((s) => s.elements.find((e) => e.id === s.selectedId));
  const hasAnimation = useStore((s) => s.elements.some((e) => e.animation?.tracks.length));

  const [recording, setRecording] = useState(false);
  const [webmHeight, setWebmHeight] = useState<number>(1080);
  const [webmBg, setWebmBg] = useState('#101014');
  const [transparent, setTransparent] = useState(false);

  const exportWebM = async () => {
    const manager = getManager();
    if (!manager || !isWebMSupported()) {
      alert('WebM recording is not supported in this browser.');
      return;
    }
    const st = useStore.getState();
    const prevPlayhead = st.playhead;
    const prevLoop = st.loop;

    setRecording(true);
    manager.setGizmoVisible(false);
    manager.beginRecording(webmHeight, transparent ? null : webmBg);
    if (st.loop) st.toggleLoop(); // play once, don't wrap
    st.setPlayhead(0);
    st.play();
    try {
      const blob = await recordCanvas(manager.canvas, 30, st.duration * 1000 + 200);
      downloadBlob(blob, 'animation.webm');
    } catch (err) {
      console.error('WebM export failed', err);
      alert((err as Error).message);
    } finally {
      const s2 = useStore.getState();
      s2.pause();
      s2.setPlayhead(prevPlayhead);
      if (s2.loop !== prevLoop) s2.toggleLoop();
      manager.endRecording();
      manager.setGizmoVisible(true);
      setRecording(false);
    }
  };

  return (
    <div className="timeline">
      <div className="transport">
        <button className="primary" onClick={() => (playing ? pause() : play())}>
          {playing ? '❚❚ Pause' : '▶ Play'}
        </button>
        <button onClick={() => stop()}>■ Stop</button>
        <button className={loop ? 'active' : ''} onClick={() => toggleLoop()} title="Loop">
          ↻ Loop
        </button>
        <span className="time">
          {playhead.toFixed(2)}s / {duration.toFixed(1)}s
        </span>
        <label className="dur">
          Duration
          <input
            type="number"
            min={0.2}
            max={30}
            step={0.1}
            value={duration}
            onChange={(e) => setDuration(parseFloat(e.target.value) || 0.2)}
          />
        </label>
        <div className="webm-cluster">
          <select value={webmHeight} onChange={(e) => setWebmHeight(Number(e.target.value))} title="WebM resolution">
            {[720, 1080, 1440].map((h) => (
              <option key={h} value={h}>
                {h}p
              </option>
            ))}
          </select>
          <label className="webm-bg" title="Background (WebM can't be transparent)">
            <input
              type="color"
              value={webmBg}
              disabled={transparent}
              onChange={(e) => setWebmBg(e.target.value)}
            />
          </label>
          <label className="webm-transp" title="Best-effort transparency (most players show it opaque)">
            <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />
            transp.
          </label>
          <button
            className="webm-btn"
            disabled={recording || !hasAnimation}
            title={hasAnimation ? 'Record the animation to a WebM file' : 'Apply a preset to an element first'}
            onClick={exportWebM}
          >
            {recording ? '● Recording…' : '⤓ WebM'}
          </button>
        </div>
      </div>

      <input
        className="scrub"
        type="range"
        min={0}
        max={duration}
        step={0.01}
        value={Math.min(playhead, duration)}
        onChange={(e) => {
          pause();
          setPlayhead(parseFloat(e.target.value));
        }}
      />

      <div className="tracks">
        {!selected && <p className="muted small">Select an element to keyframe it.</p>}
        {selected && (
          <SelectedTracks
            element={selected}
            duration={duration}
            playhead={playhead}
            onPreset={(name) => applyPreset(selected.id, name)}
            onClear={() => clearAnimation(selected.id)}
          />
        )}
      </div>
    </div>
  );
}

function SelectedTracks({
  element,
  duration,
  playhead,
  onPreset,
  onClear,
}: {
  element: Element;
  duration: number;
  playhead: number;
  onPreset: (name: (typeof PRESETS)[number]['name']) => void;
  onClear: () => void;
}) {
  const tracks = element.animation?.tracks ?? [];
  const pct = (t: number) => `${Math.min(100, Math.max(0, (t / Math.max(duration, 0.001)) * 100))}%`;

  return (
    <>
      <div className="preset-row">
        <span className="muted small">Presets:</span>
        {PRESETS.map((p) => (
          <button key={p.name} className="chip" onClick={() => onPreset(p.name)}>
            {p.label}
          </button>
        ))}
        {tracks.length > 0 && (
          <button className="ghost small-btn" onClick={onClear}>
            Clear
          </button>
        )}
      </div>

      {tracks.length === 0 && <p className="muted small">No keyframes. Apply a preset to animate.</p>}

      <div className="track-rows">
        {tracks.map((track) => (
          <div key={track.property} className="track-row">
            <span className="track-name">{track.property}</span>
            <div className="track-lane">
              <div className="playhead-line" style={{ left: pct(playhead) }} />
              {track.keys.map((k, i) => (
                <span key={i} className="keyframe" style={{ left: pct(k.time) }} title={`${k.time}s → ${k.value}`} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
