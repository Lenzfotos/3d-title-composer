// Record the live WebGL canvas to a WebM clip via MediaRecorder. The caller is
// responsible for driving playback (set playhead to 0 and play) for the
// duration of the recording; this module just captures whatever the canvas
// shows over `durationMs`.

const CANDIDATE_MIME_TYPES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

export function isWebMSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!pickMimeType();
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return CANDIDATE_MIME_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
}

export function recordCanvas(
  canvas: HTMLCanvasElement,
  fps: number,
  durationMs: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const mimeType = pickMimeType();
    if (!mimeType) {
      reject(new Error('WebM recording is not supported in this browser.'));
      return;
    }
    const stream = canvas.captureStream(fps);
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
    const chunks: BlobPart[] = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onerror = () => reject(new Error('Recording failed.'));
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      // A near-empty blob means no frames were captured — typically because the
      // tab was in the background (rAF/compositing throttled) during recording.
      if (blob.size < 1024) {
        reject(new Error('No frames were captured. Keep this tab in the foreground while exporting.'));
        return;
      }
      resolve(blob);
    };

    recorder.start();
    window.setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, durationMs);
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke after a tick so the download can start.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
