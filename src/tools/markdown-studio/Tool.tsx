import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, DownloadButton, Panel, Segmented, SendTo, Split, Status, ToolBody, Toolbar, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { parseGrid, renderMarkdown, standaloneHtml, toBoxTable, toMarkdownTable, type Align } from './core';

const SAMPLE = `# Toplantı notları

**Tarih:** 20 Aralık · **Katılımcılar:** Ayşe, Mehmet

## Kararlar
- [x] Yeni sürüm cuma günü çıkacak
- [ ] Türkçe çeviriler gözden geçirilecek

> Her şey bu cihazda işlenir.

| Görev | Sorumlu |
| ----- | ------- |
| Test  | Zeynep  |

\`\`\`js
console.log('merhaba');
\`\`\`
`;

export default function MarkdownStudio({ input, section }: ToolProps) {
  return section === 'table' ? <TableMaker input={input} /> : <Editor input={input} />;
}

function Editor({ input }: Pick<ToolProps, 'input'>) {
  const { t, lang } = useI18n();
  const [md, setMd, demo] = useSample(SAMPLE);
  useEffect(() => {
    if (input?.text != null) setMd(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setMd);
  }, [input]);
  const deferred = useDeferredValue(md);
  const html = useMemo(() => renderMarkdown(deferred), [deferred]);
  const title = md.match(/^#\s+(.+)$/m)?.[1] ?? 'Document';
  const words = md.trim() ? md.trim().split(/\s+/).length : 0;

  return (
    <ToolBody>
      <Split>
        <Panel label="Markdown" actions={<CopyButton text={md} compact />}>
          <CodeArea value={md} data-demo={demo || undefined} onChange={(e) => setMd(e.target.value)} />
        </Panel>
        <Panel
          label={lang === 'tr' ? 'Önizleme' : 'Preview'}
          actions={
            <>
              <CopyButton text={html} compact />
              <DownloadButton data={() => standaloneHtml(html, title)} filename="document.html" type="text/html" />
              <DownloadButton data={() => md} filename="document.md" type="text/markdown" />
              <SendTo payload={() => ({ type: 'text', text: html })} />
            </>
          }
        >
          <article className="md-prose h-full overflow-auto p-4" dangerouslySetInnerHTML={{ __html: html }} />
        </Panel>
      </Split>
      <Status items={[`${words} ${lang === 'tr' ? 'kelime' : 'words'}`, `${t('output')}: HTML · ${html.length} B`]} />
    </ToolBody>
  );
}

function TableMaker({ input }: Pick<ToolProps, 'input'>) {
  const { t, lang } = useI18n();
  const tr = lang === 'tr';
  const [src, setSrc] = useState('Ürün,Adet,Fiyat\nKalem,12,₺15\nDefter,3,₺40\nSilgi,25,₺5');
  const [align, setAlign] = useState<Align>('left');
  const [kind, setKind] = useState<'md' | 'single' | 'double' | 'ascii'>('md');
  useEffect(() => {
    if (input?.text != null) setSrc(input.text);
  }, [input]);
  const grid = parseGrid(src);
  const out = kind === 'md' ? toMarkdownTable(grid, align) : toBoxTable(grid, align, kind);

  return (
    <ToolBody>
      <Toolbar>
        <Segmented
          id="md-kind"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'md', label: 'Markdown' },
            { value: 'single', label: '┌─┐' },
            { value: 'double', label: '╔═╗' },
            { value: 'ascii', label: '+-+' },
          ]}
        />
        <Segmented
          id="md-align"
          value={align}
          onChange={setAlign}
          options={[
            { value: 'left', label: tr ? 'Sol' : 'Left' },
            { value: 'center', label: tr ? 'Orta' : 'Center' },
            { value: 'right', label: tr ? 'Sağ' : 'Right' },
          ]}
        />
      </Toolbar>
      <Split>
        <Panel label={`${t('input')} · CSV / TSV / Markdown`}>
          <CodeArea value={src} onChange={(e) => setSrc(e.target.value)} />
        </Panel>
        <Panel label={t('output')} actions={<><CopyButton text={out} compact /><SendTo payload={() => ({ type: 'text', text: out })} /></>}>
          <CodeArea readOnly value={out} className="whitespace-pre" wrap="off" />
        </Panel>
      </Split>
      <Status items={[`${grid.length} × ${grid[0]?.length ?? 0}`]} />
    </ToolBody>
  );
}
