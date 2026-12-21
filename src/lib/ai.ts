/**
 * Local AI runtime. Models are fetched once through the app's model cache (/api/models/*) after the
 * user agrees, then load from disk; nothing is sent anywhere for inference.
 */
import { startJob } from './jobs';
import { useCallback, useEffect, useState } from 'react';
import { createStore } from './store';
import { kvGet, kvSet } from './storage';

export const ORT_VERSION = '1.22.0-dev.20250409-89f8206ba4';

export interface ModelInfo {
  id: string;
  task: string;
  name: { tr: string; en: string };
  /** approximate download in MB */
  mb: number;
  license: string;
  dtype?: string;
}

export const MODELS: Record<string, ModelInfo> = {
  'whisper-base': { id: 'Xenova/whisper-base', task: 'automatic-speech-recognition', name: { tr: 'Whisper base (konuşmadan yazıya)', en: 'Whisper base (speech to text)' }, mb: 80, license: 'Apache-2.0', dtype: 'q8' },
  'whisper-tiny': { id: 'Xenova/whisper-tiny', task: 'automatic-speech-recognition', name: { tr: 'Whisper tiny (hızlı, daha az doğru)', en: 'Whisper tiny (fast, less accurate)' }, mb: 42, license: 'Apache-2.0', dtype: 'q8' },
  'tr-en': { id: 'Xenova/opus-mt-tr-en', task: 'translation', name: { tr: 'Çeviri Türkçe → İngilizce', en: 'Translation Turkish → English' }, mb: 110, license: 'CC-BY-4.0', dtype: 'q8' },
  'en-tr': { id: 'Xenova/opus-mt-en-mul', task: 'translation', name: { tr: 'Çeviri İngilizce → Türkçe', en: 'Translation English → Turkish' }, mb: 110, license: 'CC-BY-4.0', dtype: 'q8' },
  modnet: { id: 'Xenova/modnet', task: 'background-removal', name: { tr: 'Arka plan silme (MODNet)', en: 'Background removal (MODNet)' }, mb: 25, license: 'Apache-2.0', dtype: 'fp32' },
  'upscale-x2': { id: 'Xenova/swin2SR-classical-sr-x2-64', task: 'image-to-image', name: { tr: 'Büyütme 2× (Swin2SR)', en: 'Upscale 2× (Swin2SR)' }, mb: 52, license: 'Apache-2.0', dtype: 'fp32' },
};

let configured: Promise<typeof import('@huggingface/transformers')> | null = null;

export function transformers() {
  configured ??= import('@huggingface/transformers').then((t) => {
    const origin = location.origin;
    t.env.allowLocalModels = false;
    t.env.useBrowserCache = false;
    t.env.remoteHost = `${origin}/api/models/hf/`;
    t.env.remotePathTemplate = '{model}/resolve/{revision}/';
    const onnx = t.env.backends.onnx as { wasm?: { wasmPaths?: string; numThreads?: number } };
    if (onnx.wasm) {
      onnx.wasm.wasmPaths = `${origin}/api/models/cdn/onnxruntime-web@${ORT_VERSION}/dist/`;
      // Threads need cross-origin isolation, which LAN (plain http) pages don't have.
      if (!crossOriginIsolated) onnx.wasm.numThreads = 1;
    }
    return t;
  });
  return configured;
}

/** Models the user has agreed to download (remembered on this device). */
export const consent = createStore<string[]>([]);
void kvGet<string[]>('ai-consent', []).then((c) => consent.set(c));
export function allow(key: string) {
  const next = [...new Set([...consent.get(), key])];
  consent.set(next);
  void kvSet('ai-consent', next);
}

export interface Progress {
  file: string;
  loaded: number;
  total: number;
}

type AnyPipe = (...args: unknown[]) => Promise<unknown>;
const loaded = new Map<string, Promise<AnyPipe>>();

/** Load (and on first use download) a pipeline. `onProgress` reports per-file download progress. */
export function loadPipeline(key: keyof typeof MODELS, onProgress?: (p: Progress) => void): Promise<AnyPipe> {
  const m = MODELS[key];
  if (!loaded.has(key)) {
    const p = transformers().then(
      (t) =>
        t.pipeline(m.task as never, m.id, {
          dtype: m.dtype as never,
          progress_callback: (e: { status: string; file?: string; loaded?: number; total?: number }) => {
            if (e.status === 'progress' && e.file) onProgress?.({ file: e.file, loaded: e.loaded ?? 0, total: e.total ?? 0 });
          },
        }) as unknown as Promise<AnyPipe>,
    );
    p.catch(() => loaded.delete(key));
    loaded.set(key, p);
  }
  return loaded.get(key)!;
}

/** Hook: consent state + loader with progress for one model. */
export function useModel(key: keyof typeof MODELS) {
  const agreed = consent.use().includes(key);
  const [pipe, setPipe] = useState<AnyPipe | null>(null);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const g = startJob(MODELS[key].id.split('/').pop() ?? key);
    const files: Record<string, Progress> = {};
    try {
      const p = await loadPipeline(key, (pr) => {
        files[pr.file] = pr;
        setProgress((x) => ({ ...x, [pr.file]: pr }));
        const all = Object.values(files);
        const total = all.reduce((a, f) => a + (f.total || 0), 0);
        g.update(total ? all.reduce((a, f) => a + (f.loaded || 0), 0) / total : null, pr.file);
      });
      setPipe(() => p);
      g.done();
      return p;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      g.fail(e);
      return null;
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    if (agreed && !pipe && !loading) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agreed]);

  const files = Object.values(progress);
  const total = files.reduce((a, f) => a + (f.total || 0), 0);
  const done = files.reduce((a, f) => a + (f.loaded || 0), 0);
  return { info: MODELS[key], agreed, allow: () => allow(key), pipe, loading, error, fraction: total ? done / total : 0, load };
}
