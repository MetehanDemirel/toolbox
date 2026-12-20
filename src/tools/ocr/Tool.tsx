import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, DropZone, Panel, Segmented, SendTo, Split, Status, ToolBody, Toolbar } from '@/design/ui';
import { useImage } from '@/design/useImage';
import { canvasOf } from '@/lib/image';
import type { ToolProps } from '@/lib/types';

type Lang = 'tur+eng' | 'tur' | 'eng';

export default function Ocr({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { img, load } = useImage(input);
  const [langs, setLangs] = useState<Lang>('tur+eng');
  const [text, setText] = useState('');
  const [conf, setConf] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  const run = async () => {
    if (!img) return;
    setProgress(0);
    setError('');
    try {
      const { createWorker } = await import('tesseract.js');
      const base = `${location.origin}/vendor/tesseract/`;
      const worker = await createWorker(langs.split('+'), 1, {
        workerPath: base + 'worker.min.js',
        corePath: base + 'core/',
        langPath: base + 'lang/',
        gzip: false,
        logger: (m: { status: string; progress: number }) => m.status === 'recognizing text' && setProgress(m.progress),
      });
      // Upscale small images: tesseract wants roughly 30px-tall text.
      const k = Math.max(1, Math.min(3, 1800 / Math.max(img.bmp.width, img.bmp.height)));
      const [c, ctx] = canvasOf(img.bmp.width * k, img.bmp.height * k);
      ctx.filter = 'grayscale(1) contrast(1.2)';
      ctx.drawImage(img.bmp, 0, 0, c.width, c.height);
      const { data } = await worker.recognize(c);
      setText(data.text.trim());
      setConf(data.confidence);
      await worker.terminate();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setProgress(null);
    }
  };

  useEffect(() => {
    if (img) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img]);

  return (
    <ToolBody>
      <DropZone accept="image/*,.heic" onFiles={(f) => void load(f[0])} hint={tr ? 'Fotoğraf, ekran görüntüsü veya taranmış sayfa bırak / yapıştır' : 'Drop or paste a photo, screenshot or scanned page'} className="py-6" />
      <Toolbar>
        <Segmented id="olang" value={langs} onChange={setLangs} options={[{ value: 'tur+eng', label: tr ? 'Türkçe + İngilizce' : 'Turkish + English' }, { value: 'tur', label: tr ? 'Türkçe' : 'Turkish' }, { value: 'eng', label: tr ? 'İngilizce' : 'English' }]} />
        <Button variant="accent" disabled={!img || progress !== null} onClick={() => void run()}>{progress !== null ? `${Math.round(progress * 100)}%` : tr ? 'Metni oku' : 'Read text'}</Button>
        <Status tone={error ? 'err' : conf !== null && conf < 60 ? 'warn' : undefined} items={[error, conf !== null && `${tr ? 'Güven' : 'Confidence'} ${Math.round(conf)}%`, conf !== null && conf < 60 && (tr ? 'Daha net/büyük bir görsel deneyin' : 'Try a sharper or larger image')]} />
      </Toolbar>
      {img && (
        <Split>
          <Panel bodyClassName="grid place-items-center overflow-auto p-3"><img src={img.url} alt="" className="max-h-[60vh] max-w-full" /></Panel>
          <Panel label={tr ? 'Metin' : 'Text'} actions={<><CopyButton text={text} /><SendTo payload={() => ({ type: 'text', text, from: 'ocr' })} /></>}>
            <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="font-sans" />
          </Panel>
        </Split>
      )}
    </ToolBody>
  );
}
