import { useEffect, useMemo, useState } from 'react';
import Deasciifier from 'turkish-deasciifier';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, DownloadButton, DropZone, Panel, Segmented, SendTo, Split, Status, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { asciify, decodeBytes, detectEncodingIssue, fixEncoding, turkishToUs, usToTurkish } from './core';

const deasciifier = new Deasciifier();

const samples: Record<string, string> = {
  restore: 'Turkce karakter kullanmadan yazilmis bir mesaj: Yarin aksam saat yedide bulusalim mi? Cicekciye ugramayi unutma.',
  keyboard: 'Merhaba\\ bug]n hava .ok g]zel\\ ak;am di;ari .ikalim mi_',
  encoding: 'TÃ¼rkÃ§e altyazÄ±: Ã‡ok gÃ¼zel bir gÃ¼n. ÅžiÅŸli\'de buluÅŸalÄ±m.',
  ascii: 'Işıklı Çiğdem Öğütücü Şişli’de güzel bir gün',
};

/** Show the text with the characters that changed highlighted. */
function Changed({ from, to }: { from: string; to: string }) {
  const a = [...from];
  const b = [...to];
  if (a.length !== b.length) return <>{to}</>;
  return (
    <>
      {b.map((c, i) =>
        c === a[i] ? (
          c
        ) : (
          <mark key={i} className="rounded-[2px] bg-accent-soft text-accent">
            {c}
          </mark>
        ),
      )}
    </>
  );
}

export default function TurkishFixer({ input, section = 'restore' }: ToolProps) {
  const { t, lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState(samples[section]);
  const [dir, setDir] = useState<'toTr' | 'toUs'>('toTr');
  const [fileInfo, setFileInfo] = useState<{ name: string; encoding: string } | null>(null);

  useEffect(() => {
    setText(samples[section] ?? '');
    setFileInfo(null);
  }, [section]);

  const loadFile = async (f: File) => {
    const { text: decoded, encoding } = decodeBytes(await f.arrayBuffer());
    setText(decoded);
    setFileInfo({ name: f.name, encoding });
  };

  useEffect(() => {
    if (input?.text != null) setText(input.text);
    else if (input?.files?.[0]) void loadFile(input.files[0]);
  }, [input]);

  const out = useMemo(() => {
    switch (section) {
      case 'keyboard':
        return dir === 'toTr' ? usToTurkish(text) : turkishToUs(text);
      case 'encoding':
        return fixEncoding(text);
      case 'ascii':
        return asciify(text);
      default:
        return deasciifier.deasciify(text);
    }
  }, [text, section, dir]);

  const changes = [...out].filter((c, i) => c !== [...text][i]).length;
  const issue = section === 'encoding' ? detectEncodingIssue(text) : null;
  const outName = fileInfo ? fileInfo.name.replace(/(\.\w+)$/, '.utf8$1') : 'metin.txt';

  return (
    <ToolBody>
      {section === 'keyboard' && (
        <Toolbar>
          <Segmented
            id="tf-dir"
            value={dir}
            onChange={setDir}
            options={[
              { value: 'toTr', label: tr ? 'İngilizce klavye → Türkçe' : 'US layout → Turkish' },
              { value: 'toUs', label: tr ? 'Türkçe klavye → İngilizce' : 'Turkish layout → US' },
            ]}
          />
        </Toolbar>
      )}
      {section === 'encoding' && (
        <DropZone
          accept=".srt,.sub,.txt,.vtt,.csv"
          onFiles={(f) => void loadFile(f[0])}
          className="py-4"
          hint={tr ? 'Altyazı veya metin dosyası bırak (.srt, .txt). Windows-1254 otomatik tanınır.' : 'Drop a subtitle or text file (.srt, .txt). Windows-1254 is detected automatically.'}
        />
      )}
      <Split>
        <Panel label={fileInfo ? `${fileInfo.name} · ${fileInfo.encoding}` : t('input')}>
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="font-sans text-[13.5px]" />
        </Panel>
        <Panel
          label={t('output')}
          actions={
            <>
              <CopyButton text={out} compact />
              <DownloadButton data={() => out} filename={outName} type="text/plain;charset=utf-8" />
              <SendTo payload={() => ({ type: 'text', text: out })} />
            </>
          }
        >
          <div className="h-full min-h-40 overflow-auto whitespace-pre-wrap break-words p-3 text-[13.5px] leading-relaxed">
            <Changed from={text} to={out} />
          </div>
        </Panel>
      </Split>
      <div className="flex items-center justify-between gap-3">
        <Status
          tone={changes ? 'ok' : undefined}
          items={[
            `${changes} ${tr ? 'karakter değişti' : 'characters changed'}`,
            section === 'encoding' &&
              (issue === 'utf8-as-latin1'
                ? tr ? 'UTF-8, Latin-1 olarak okunmuş' : 'UTF-8 read as Latin-1'
                : issue === 'cp1254-as-latin1'
                  ? tr ? 'Windows-1254, Latin-1 olarak okunmuş' : 'Windows-1254 read as Latin-1'
                  : tr ? 'Bozulma bulunamadı' : 'No corruption found'),
          ]}
        />
        <Button variant="accent" disabled={!changes} onClick={() => setText(out)}>
          {tr ? 'Düzeltmeyi uygula' : 'Apply fix'}
        </Button>
      </div>
    </ToolBody>
  );
}
