import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, downloadBlob, DropZone, Field, formatBytes, Input, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { useImage } from '@/design/useImage';
import { baseName, canvasOf } from '@/lib/image';
import { decryptBytes, encryptBytes, readHeader } from '@/lib/crypto';
import type { ToolProps } from '@/lib/types';
import { capacity, embed, extract } from './core';

const canCrypt = typeof crypto !== 'undefined' && !!crypto.subtle;

export default function Steganography({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { img, load } = useImage(input);
  const [mode, setMode] = useState<'hide' | 'reveal'>('hide');
  const [text, setText] = useState('');
  const [pw, setPw] = useState('');
  const [status, setStatus] = useState<{ tone: 'ok' | 'err' | 'warn'; msg: string } | null>(null);
  const [found, setFound] = useState<string | null>(null);

  useEffect(() => {
    setStatus(null);
    setFound(null);
  }, [img, mode]);

  const pixels = () => {
    const [c, ctx] = canvasOf(img!.bmp.width, img!.bmp.height);
    ctx.drawImage(img!.bmp, 0, 0);
    return [c, ctx, ctx.getImageData(0, 0, c.width, c.height)] as const;
  };

  const hide = async () => {
    if (!img) return;
    let payload: Uint8Array = new TextEncoder().encode(text);
    if (pw) payload = await encryptBytes(payload, pw);
    const [c, ctx, data] = pixels();
    try {
      data.data.set(embed(data.data, payload));
    } catch {
      setStatus({ tone: 'err', msg: tr ? 'Mesaj bu görsel için çok uzun' : 'Message too long for this image' });
      return;
    }
    ctx.putImageData(data, 0, 0);
    c.toBlob((b) => {
      if (!b) return;
      downloadBlob(b, `${baseName(img.file.name)}-hidden.png`, 'image/png');
      setStatus({ tone: 'ok', msg: tr ? 'PNG kaydedildi. JPEG’e çevirmeyin veya sıkıştırmayın; mesaj bozulur.' : 'PNG saved. Do not convert it to JPEG or compress it, or the message is lost.' });
    }, 'image/png');
  };

  const reveal = async () => {
    if (!img) return;
    const [, , data] = pixels();
    const raw = extract(data.data);
    if (!raw) {
      setStatus({ tone: 'warn', msg: tr ? 'Bu görselde gizli mesaj bulunamadı' : 'No hidden message found in this image' });
      return;
    }
    try {
      const bytes = readHeader(raw) ? (await decryptBytes(raw, pw)).data : raw;
      setFound(new TextDecoder().decode(bytes));
      setStatus({ tone: 'ok', msg: tr ? 'Mesaj bulundu' : 'Message found' });
    } catch {
      setStatus({ tone: 'err', msg: tr ? 'Mesaj şifreli: parola yanlış veya eksik' : 'Message is encrypted: wrong or missing password' });
    }
  };

  const cap = img ? capacity(img.bmp.width * img.bmp.height) : 0;
  const used = new TextEncoder().encode(text).length + (pw ? 100 : 0);

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="smode" value={mode} onChange={setMode} options={[{ value: 'hide', label: tr ? 'Gizle' : 'Hide' }, { value: 'reveal', label: tr ? 'Çöz' : 'Reveal' }]} />
      </Toolbar>
      <DropZone accept="image/*" onFiles={(f) => void load(f[0])} hint={mode === 'hide' ? (tr ? 'Mesajı saklayacağın görseli bırak' : 'Drop the cover image') : tr ? 'Gizli mesajlı PNG’yi bırak' : 'Drop the PNG with a hidden message'} className="py-6" />
      {img && (
        <div className="grid gap-3 lg:grid-cols-[260px_1fr]">
          <Panel bodyClassName="p-3"><img src={img.url} alt="" className="w-full rounded" /></Panel>
          <Panel bodyClassName="flex flex-col gap-3 p-3">
            {mode === 'hide' && (
              <Field label={tr ? 'Gizlenecek mesaj' : 'Message to hide'}>
                <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="min-h-28 rounded-md border border-line" />
              </Field>
            )}
            <Field label={canCrypt ? (tr ? 'Parola (isteğe bağlı, AES-256)' : 'Password (optional, AES-256)') : tr ? 'Parola bu bağlantıda kullanılamaz (güvenli bağlam yok)' : 'Password unavailable on this connection (no secure context)'}>
              <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} disabled={!canCrypt} />
            </Field>
            <Toolbar>
              {mode === 'hide' ? (
                <Button variant="accent" disabled={!text} onClick={() => void hide()}>{tr ? 'Gizle ve PNG indir' : 'Hide & download PNG'}</Button>
              ) : (
                <Button variant="accent" onClick={() => void reveal()}>{tr ? 'Mesajı çıkar' : 'Extract message'}</Button>
              )}
              {mode === 'hide' && <Status tone={used > cap ? 'err' : undefined} items={[`${formatBytes(used)} / ${formatBytes(cap)}`]} />}
            </Toolbar>
            {status && <Status tone={status.tone} items={[status.msg]} />}
            {found !== null && (
              <Panel label={tr ? 'Gizli mesaj' : 'Hidden message'} actions={<CopyButton text={found} />}>
                <pre className="whitespace-pre-wrap break-words p-3 text-sm">{found}</pre>
              </Panel>
            )}
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}
