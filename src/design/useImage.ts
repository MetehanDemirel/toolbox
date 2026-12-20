import { useCallback, useEffect, useState } from 'react';
import { firstImage, loadBitmap } from '@/lib/image';
import type { Payload } from '@/lib/types';

export interface LoadedImage {
  file: File;
  bmp: ImageBitmap;
  url: string;
}

/**
 * One working image for a tool: fed by Send-to/smart drop, by the tool's DropZone (call `load`),
 * and by pasting an image anywhere while the tool is open.
 */
export function useImage(input: Payload | null, opts: { paste?: boolean } = { paste: true }) {
  const [img, setImg] = useState<LoadedImage | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const bmp = await loadBitmap(file);
      setImg((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { file, bmp, url: URL.createObjectURL(file) };
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load(firstImage(input?.files));
  }, [input, load]);

  useEffect(() => {
    if (!opts.paste) return;
    const onPaste = (e: ClipboardEvent) => {
      const f = firstImage([...(e.clipboardData?.files ?? [])]);
      if (f) {
        e.preventDefault();
        e.stopPropagation();
        void load(f);
      }
    };
    window.addEventListener('paste', onPaste, true);
    return () => window.removeEventListener('paste', onPaste, true);
  }, [load, opts.paste]);

  return { img, load, error, busy, clear: () => setImg(null) };
}
