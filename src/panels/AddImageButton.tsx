import { useRef, useState } from 'react';
import { useStore } from '../store';
import { detectImageType } from '../image/detect';

export function AddImageButton({ className }: { className?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const addImage = useStore((s) => s.addImage);
  const [busy, setBusy] = useState(false);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const detected = await detectImageType(file);
      addImage(detected);
    } catch (err) {
      console.error('Image import failed', err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button className={className} disabled={busy} onClick={() => inputRef.current?.click()}>
        {busy ? '…' : '＋ Image'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml,image/webp"
        hidden
        onChange={onPick}
      />
    </>
  );
}
