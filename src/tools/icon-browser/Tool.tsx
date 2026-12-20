import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fold } from '@/lib/fuzzy';
import { Button, ColorSwatch, CopyButton, cx, downloadBlob, Empty, Input, NumField, Panel, Status, ToolBody, Toolbar } from '@/design/ui';
import { canvasOf } from '@/lib/image';
import type { ToolProps } from '@/lib/types';
import { jsxUse, kebab, toSvg, type IconNode, type IconStyle } from './core';

/** A few Turkish search words mapped to the English icon vocabulary. */
const TR: Record<string, string> = {
  ev: 'home house', kalp: 'heart', yıldız: 'star', ok: 'arrow', kullanıcı: 'user', kişi: 'user', ayar: 'settings', arama: 'search', ara: 'search', posta: 'mail', telefon: 'phone', takvim: 'calendar', saat: 'clock', kilit: 'lock', dosya: 'file', klasör: 'folder', resim: 'image', görsel: 'image', kamera: 'camera', müzik: 'music', video: 'video', sil: 'trash', çöp: 'trash', düzenle: 'pencil edit', indir: 'download', yükle: 'upload', paylaş: 'share', sepet: 'shopping cart', para: 'banknote wallet coins', harita: 'map', konum: 'map-pin', bulut: 'cloud', güneş: 'sun', ay: 'moon', bilgi: 'info', uyarı: 'alert triangle', onay: 'check', kapat: 'x', artı: 'plus', eksi: 'minus', menü: 'menu', zil: 'bell', kitap: 'book', araba: 'car', uçak: 'plane', kod: 'code', veri: 'database', grafik: 'chart', mesaj: 'message',
};

export default function IconBrowser(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [icons, setIcons] = useState<Record<string, IconNode> | null>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [style, setStyle] = useState<IconStyle>({ size: 24, stroke: 2, color: 'currentColor' });
  const [limit, setLimit] = useState(240);

  useEffect(() => {
    void import('lucide').then((m) => setIcons(m.icons as unknown as Record<string, IconNode>));
  }, []);

  const names = useMemo(() => {
    if (!icons) return [];
    const all = Object.keys(icons);
    const words = q.toLocaleLowerCase('tr-TR').split(/\s+/).filter(Boolean).flatMap((w) => (TR[w] ?? fold(w)).split(' '));
    if (!words.length) return all;
    return all.filter((n) => {
      const k = kebab(n);
      return words.some((w) => k.includes(w));
    });
  }, [icons, q]);

  useEffect(() => setLimit(240), [q]);

  const svg = (n: string, s = style) => toSvg(icons![n], s);
  const png = (n: string, size: number) => {
    const img = new Image();
    img.onload = () => {
      const [c, ctx] = canvasOf(size, size);
      ctx.drawImage(img, 0, 0, size, size);
      c.toBlob((b) => b && downloadBlob(b, `${kebab(n)}-${size}.png`, 'image/png'));
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(n, { ...style, size, color: style.color === 'currentColor' ? '#000000' : style.color }));
  };

  return (
    <ToolBody>
      <Toolbar>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Simge ara (TR/EN)… ör. kalp, arrow' : 'Search icons… e.g. heart, arrow'} className="h-8 w-72" autoFocus />
        <NumField lang={lang} label={tr ? 'Boyut' : 'Size'} value={style.size} onChange={(size) => setStyle({ ...style, size })} className="w-14" />
        <NumField lang={lang} label={tr ? 'Çizgi' : 'Stroke'} value={style.stroke} onChange={(stroke) => setStyle({ ...style, stroke })} className="w-14" />
        <ColorSwatch value={style.color === 'currentColor' ? '#b4e33d' : style.color} onChange={(color) => setStyle({ ...style, color })} label={tr ? 'Renk' : 'Colour'} />
        {style.color !== 'currentColor' && <Button variant="ghost" onClick={() => setStyle({ ...style, color: 'currentColor' })}>currentColor</Button>}
        <Status items={[`${names.length} ${tr ? 'simge' : 'icons'}`, 'Lucide · ISC']} />
      </Toolbar>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_300px]">
        <Panel bodyClassName="overflow-auto p-2">
          {!icons ? (
            <Empty>{tr ? 'Yükleniyor…' : 'Loading…'}</Empty>
          ) : (
            <>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-1">
                {names.slice(0, limit).map((n) => (
                  <button
                    key={n}
                    type="button"
                    title={kebab(n)}
                    onClick={() => setSel(n)}
                    className={cx('flex h-16 flex-col items-center justify-center gap-1 rounded-md text-muted hover:bg-surface-2 hover:text-fg', sel === n && 'bg-accent-soft text-fg ring-1 ring-accent')}
                  >
                    <span className="[&_svg]:size-5" dangerouslySetInnerHTML={{ __html: svg(n, { ...style, size: 20 }) }} />
                    <span className="w-full truncate px-1 text-center text-[10px]">{kebab(n)}</span>
                  </button>
                ))}
              </div>
              {names.length > limit && (
                <Button variant="ghost" className="mx-auto mt-2 flex" onClick={() => setLimit((l) => l + 480)}>
                  {tr ? 'Daha fazla' : 'Show more'} ({names.length - limit})
                </Button>
              )}
            </>
          )}
        </Panel>
        <Panel label={sel ? kebab(sel) : tr ? 'Bir simge seç' : 'Pick an icon'} bodyClassName="flex flex-col gap-3 p-3">
          {sel && icons && (
            <>
              <div className="grid h-36 place-items-center rounded-md bg-sunken text-fg [&_svg]:size-24" dangerouslySetInnerHTML={{ __html: svg(sel, { ...style, size: 96 }) }} />
              <Row label="SVG" text={svg(sel)} />
              <Row label="React" text={`import { ${sel} } from 'lucide-react';\n\n${jsxUse(sel, style)}`} />
              <Row label={tr ? 'Ad' : 'Name'} text={kebab(sel)} />
              <Toolbar>
                <Button onClick={() => downloadBlob(svg(sel), `${kebab(sel)}.svg`, 'image/svg+xml')}>SVG</Button>
                {[64, 256, 512].map((s) => (
                  <Button key={s} variant="ghost" onClick={() => png(sel, s)}>PNG {s}</Button>
                ))}
              </Toolbar>
            </>
          )}
        </Panel>
      </div>
    </ToolBody>
  );
}

const Row = ({ label, text }: { label: string; text: string }) => (
  <div className="flex items-center gap-2">
    <span className="w-12 text-2xs text-faint">{label}</span>
    <code className="flex-1 truncate rounded bg-sunken px-2 py-1 font-mono text-2xs">{text.split('\n').pop()}</code>
    <CopyButton text={text} compact />
  </div>
);
