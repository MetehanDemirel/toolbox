import { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, IconButton, Panel, SendTo, Split, Status, ToolBody, Toolbar } from '@/design/ui';
import { ModelGate } from '@/design/ai-ui';
import { useModel } from '@/lib/ai';
import type { ToolProps } from '@/lib/types';

/** Split into sentence-sized pieces (the models handle ~400 tokens at a time), keeping paragraph breaks. */
export function chunk(text: string): string[][] {
  return text.split(/\n{2,}/).map((p) => p.replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*["')\]]*\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? []);
}

export default function Translator({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [dir, setDir] = useState<'tr-en' | 'en-tr'>('tr-en');
  const m = useModel(dir);
  const [src, setSrc] = useState(input?.text ?? '');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (input?.text) setSrc(input.text);
  }, [input]);

  const run = async () => {
    if (!m.pipe || !src.trim()) return;
    const paras = chunk(src);
    const total = paras.flat().length;
    let n = 0;
    const res: string[] = [];
    for (const p of paras) {
      const parts: string[] = [];
      for (const s of p) {
        setBusy(`${++n}/${total}`);
        // The en→mul model picks its target language from a token prefix.
        const r = (await m.pipe(dir === 'en-tr' ? `>>tur<< ${s}` : s, { max_new_tokens: 400 })) as { translation_text: string }[];
        parts.push(r[0].translation_text);
      }
      res.push(parts.join(' '));
      setOut(res.join('\n\n'));
    }
    setBusy('');
  };

  return (
    <ToolBody>
      <Toolbar>
        <span className="text-sm">{dir === 'tr-en' ? 'Türkçe' : 'English'}</span>
        <IconButton label={tr ? 'Yönü çevir' : 'Swap'} onClick={() => { setDir(dir === 'tr-en' ? 'en-tr' : 'tr-en'); setSrc(out || src); setOut(''); }}><ArrowLeftRight size={14} /></IconButton>
        <span className="text-sm">{dir === 'tr-en' ? 'English' : 'Türkçe'}</span>
        {m.pipe && <Button variant="accent" disabled={!!busy || !src.trim()} onClick={() => void run()}>{busy ? `${tr ? 'Çevriliyor' : 'Translating'} ${busy}` : tr ? 'Çevir' : 'Translate'}</Button>}
        <Status items={[tr ? 'Çevrimdışı makine çevirisi; önemli metinleri kontrol edin' : 'Offline machine translation; review important text']} />
      </Toolbar>
      <ModelGate m={m} />
      <Split>
        <Panel label={dir === 'tr-en' ? 'Türkçe' : 'English'}><CodeArea value={src} onChange={(e) => setSrc(e.target.value)} className="font-sans" /></Panel>
        <Panel label={dir === 'tr-en' ? 'English' : 'Türkçe'} actions={out && <><CopyButton text={out} /><SendTo payload={() => ({ type: 'text', text: out, from: 'translator' })} /></>}><CodeArea value={out} readOnly className="font-sans" /></Panel>
      </Split>
    </ToolBody>
  );
}
