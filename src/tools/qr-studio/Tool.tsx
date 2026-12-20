import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, ImageUp } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, CodeArea, CopyButton, downloadBlob, DropZone, Field, Input, KVList, Panel, Segmented, SendTo, Split, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { decodeQr, decodeQrFile } from '@/lib/qr-read';
import { describe, mailPayload, smsPayload, telPayload, vcardPayload, wifiPayload, type Contact, type Wifi } from './core';

export default function QrStudio({ input, section = 'create' }: ToolProps) {
  return section === 'read' ? <ReadTab input={input} /> : <CreateTab input={input} />;
}

type Kind = 'text' | 'wifi' | 'vcard' | 'email' | 'sms' | 'tel';
type Ec = 'L' | 'M' | 'Q' | 'H';

function CreateTab({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [kind, setKind] = useState<Kind>('text');
  const [text, setText] = useState('https://');
  const [wifi, setWifi] = useState<Wifi>({ ssid: '', password: '', auth: 'WPA', hidden: false });
  const [card, setCard] = useState<Contact>({ name: '', phone: '', email: '', org: '', url: '' });
  const [mail, setMail] = useState({ to: '', subject: '', body: '' });
  const [phone, setPhone] = useState({ to: '', body: '' });
  const [fg, setFg] = useState('#000000');
  const [bg, setBg] = useState('#ffffff');
  const [ec, setEc] = useState<Ec>('M');
  const [margin, setMargin] = useState(2);
  const [logo, setLogo] = useState<string | null>(null);
  const [svg, setSvg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (input?.text) {
      setKind('text');
      setText(input.text);
    }
  }, [input]);

  const payload =
    kind === 'wifi' ? wifiPayload(wifi)
    : kind === 'vcard' ? vcardPayload(card)
    : kind === 'email' ? mailPayload(mail.to, mail.subject, mail.body)
    : kind === 'sms' ? smsPayload(phone.to, phone.body)
    : kind === 'tel' ? telPayload(phone.to)
    : text;

  // A centred logo hides modules, so force the highest error correction while one is set.
  const level = logo ? 'H' : ec;
  useEffect(() => {
    let live = true;
    void import('qrcode').then((QR) =>
      QR.toString(payload || ' ', { type: 'svg', margin, errorCorrectionLevel: level, color: { dark: fg, light: bg } })
        .then((s) => live && (setSvg(s), setErr('')))
        .catch((e: Error) => live && setErr(e.message)),
    );
    return () => {
      live = false;
    };
  }, [payload, margin, level, fg, bg]);

  const fullSvg = () => {
    if (!logo) return svg;
    const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
    const n = vb ? Number(vb[1]) : 33;
    const s = n * 0.22;
    const o = (n - s) / 2;
    const pad = s * 0.12;
    return svg.replace(
      '</svg>',
      `<rect x="${o - pad}" y="${o - pad}" width="${s + pad * 2}" height="${s + pad * 2}" rx="${pad}" fill="${bg}"/><image href="${logo}" x="${o}" y="${o}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet"/></svg>`,
    );
  };

  const png = async (px: number) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fullSvg());
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, px, px);
    c.toBlob((b) => b && downloadBlob(b, 'qr.png', 'image/png'), 'image/png');
  };

  const set = <T,>(fn: (v: T) => void, v: T) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => fn({ ...v, [e.target.name]: e.target.value });
  const kinds: { value: Kind; label: string }[] = [
    { value: 'text', label: tr ? 'Metin / URL' : 'Text / URL' },
    { value: 'wifi', label: 'Wi‑Fi' },
    { value: 'vcard', label: tr ? 'Kartvizit' : 'Contact' },
    { value: 'email', label: 'E-posta' },
    { value: 'sms', label: 'SMS' },
    { value: 'tel', label: tr ? 'Telefon' : 'Phone' },
  ];

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="qrkind" value={kind} onChange={setKind} options={kinds} />
      </Toolbar>
      <Split>
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'İçerik' : 'Content'} bodyClassName="flex flex-col gap-3 p-3">
            {kind === 'text' && <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="min-h-28 rounded-md border border-line" />}
            {kind === 'wifi' && (
              <>
                <Field label={tr ? 'Ağ adı (SSID)' : 'Network name (SSID)'}><Input name="ssid" value={wifi.ssid} onChange={set(setWifi, wifi)} /></Field>
                <Field label={tr ? 'Şifre' : 'Password'}><Input name="password" value={wifi.password} onChange={set(setWifi, wifi)} disabled={wifi.auth === 'nopass'} /></Field>
                <Toolbar>
                  <Segmented id="auth" value={wifi.auth} onChange={(auth) => setWifi({ ...wifi, auth })} options={[{ value: 'WPA', label: 'WPA/WPA2/3' }, { value: 'WEP', label: 'WEP' }, { value: 'nopass', label: tr ? 'Şifresiz' : 'Open' }]} />
                  <Toggle checked={wifi.hidden} onChange={(hidden) => setWifi({ ...wifi, hidden })} label={tr ? 'Gizli ağ' : 'Hidden network'} />
                </Toolbar>
              </>
            )}
            {kind === 'vcard' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={tr ? 'Ad soyad' : 'Full name'}><Input name="name" value={card.name} onChange={set(setCard, card)} /></Field>
                <Field label={tr ? 'Telefon' : 'Phone'}><Input name="phone" value={card.phone} onChange={set(setCard, card)} /></Field>
                <Field label="E-posta"><Input name="email" value={card.email} onChange={set(setCard, card)} /></Field>
                <Field label={tr ? 'Kurum' : 'Organisation'}><Input name="org" value={card.org} onChange={set(setCard, card)} /></Field>
                <Field label="Web" className="sm:col-span-2"><Input name="url" value={card.url} onChange={set(setCard, card)} /></Field>
              </div>
            )}
            {kind === 'email' && (
              <>
                <Field label={tr ? 'Alıcı' : 'To'}><Input name="to" value={mail.to} onChange={set(setMail, mail)} /></Field>
                <Field label={tr ? 'Konu' : 'Subject'}><Input name="subject" value={mail.subject} onChange={set(setMail, mail)} /></Field>
                <Field label={tr ? 'Mesaj' : 'Body'}><CodeArea name="body" value={mail.body} onChange={set(setMail, mail)} className="min-h-20 rounded-md border border-line font-sans" /></Field>
              </>
            )}
            {(kind === 'sms' || kind === 'tel') && (
              <>
                <Field label={tr ? 'Telefon numarası' : 'Phone number'}><Input name="to" value={phone.to} onChange={set(setPhone, phone)} placeholder="+90 5xx xxx xx xx" /></Field>
                {kind === 'sms' && <Field label={tr ? 'Mesaj' : 'Message'}><CodeArea name="body" value={phone.body} onChange={set(setPhone, phone)} className="min-h-20 rounded-md border border-line font-sans" /></Field>}
              </>
            )}
          </Panel>
          <Panel label={tr ? 'Görünüm' : 'Style'} bodyClassName="flex flex-col gap-3 p-3">
            <Toolbar>
              <ColorSwatch label={tr ? 'Ön' : 'Fore'} value={fg} onChange={setFg} />
              <ColorSwatch label={tr ? 'Arka' : 'Back'} value={bg} onChange={setBg} />
              <Segmented id="ec" value={level} onChange={setEc} options={(['L', 'M', 'Q', 'H'] as Ec[]).map((v) => ({ value: v, label: v }))} />
              <Segmented id="margin" value={String(margin) as '2'} onChange={(v) => setMargin(Number(v))} options={['0', '1', '2', '4'].map((v) => ({ value: v as '2', label: `${tr ? 'Kenar' : 'Margin'} ${v}` }))} />
            </Toolbar>
            <Toolbar>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted hover:text-fg">
                <ImageUp size={14} /> {tr ? 'Ortaya logo ekle' : 'Add centre logo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setLogo(r.result as string);
                    r.readAsDataURL(f);
                  }}
                />
              </label>
              {logo && <Button variant="ghost" onClick={() => setLogo(null)}>{tr ? 'Logoyu kaldır' : 'Remove logo'}</Button>}
            </Toolbar>
            <p className="text-2xs text-faint">{tr ? 'Hata düzeltme: L %7 · M %15 · Q %25 · H %30 hasara dayanır. Logo varken H kullanılır.' : 'Error correction: L 7% · M 15% · Q 25% · H 30% damage tolerated. H is used while a logo is set.'}</p>
          </Panel>
        </div>
        <Panel
          label={tr ? 'Önizleme' : 'Preview'}
          actions={
            <>
              <Button variant="ghost" onClick={() => void png(1024)}>PNG</Button>
              <Button variant="ghost" onClick={() => downloadBlob(fullSvg(), 'qr.svg', 'image/svg+xml')}>SVG</Button>
              <CopyButton text={payload} compact />
            </>
          }
          bodyClassName="flex flex-col items-center justify-center gap-3 p-6"
        >
          {err ? (
            <Status tone="err" items={[tr ? 'İçerik bu düzey için çok uzun' : 'Content too long for this level']} />
          ) : (
            <div className="w-full max-w-80 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: fullSvg() }} />
          )}
          <Status items={[`${new TextEncoder().encode(payload).length} B`, `EC ${level}`]} />
        </Panel>
      </Split>
    </ToolBody>
  );
}

function ReadTab({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [result, setResult] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [cam, setCam] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  const readFile = async (f: File) => {
    setStatus(tr ? 'Okunuyor…' : 'Reading…');
    try {
      const r = await decodeQrFile(f);
      setResult(r);
      setStatus(r ? '' : tr ? 'Görselde QR kod bulunamadı' : 'No QR code found in the image');
    } catch {
      setStatus(tr ? 'Görsel açılamadı' : 'Could not open the image');
    }
  };

  useEffect(() => {
    const f = input?.files?.find((x) => x.type.startsWith('image/'));
    if (f) void readFile(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) {
        e.preventDefault();
        void readFile(f);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!cam) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const tick = async () => {
      const v = video.current;
      if (stop || !v) return;
      if (v.videoWidth) {
        const r = await decodeQr(v, v.videoWidth, v.videoHeight);
        if (r) {
          setResult(r);
          setCam(false);
          return;
        }
      }
      timer = setTimeout(() => void tick(), 250);
    };
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
        void tick();
      })
      .catch(() => {
        setStatus(tr ? 'Kameraya erişilemedi' : 'Camera unavailable');
        setCam(false);
      });
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cam, tr]);

  const info = result ? describe(result) : null;
  const kindName: Record<string, string> = tr
    ? { wifi: 'Wi‑Fi ağı', vcard: 'Kartvizit', otp: '2FA anahtarı (otpauth)', url: 'Bağlantı', email: 'E-posta', phone: 'Telefon', text: 'Metin' }
    : { wifi: 'Wi‑Fi network', vcard: 'Contact card', otp: '2FA secret (otpauth)', url: 'Link', email: 'Email', phone: 'Phone', text: 'Text' };

  return (
    <ToolBody>
      <Split>
        <div className="flex flex-col gap-3">
          <DropZone accept="image/*" onFiles={(f) => f[0] && void readFile(f[0])} hint={tr ? 'QR içeren görseli bırak veya yapıştır' : 'Drop or paste an image with a QR code'} className="py-10" />
          <Toolbar>
            <Button onClick={() => setCam((c) => !c)}>
              {cam ? <CameraOff size={14} /> : <Camera size={14} />} {cam ? (tr ? 'Kamerayı kapat' : 'Stop camera') : tr ? 'Kamerayla tara' : 'Scan with camera'}
            </Button>
            {status && <Status tone="warn" items={[status]} />}
          </Toolbar>
          {cam && <video ref={video} muted playsInline className="max-h-80 rounded-lg border border-line bg-black" />}
        </div>
        <Panel label={info ? kindName[info.kind] : tr ? 'Sonuç' : 'Result'} actions={result && <><CopyButton text={result} compact /><SendTo payload={() => ({ type: 'text', text: result, from: 'qr-studio' })} /></>}>
          {result ? (
            <div className="flex flex-col">
              {info && info.fields.length > 0 && <KVList rows={info.fields.map(([k, v]) => [k, v, v])} />}
              <pre className="whitespace-pre-wrap break-all p-3 font-mono text-(length:--code-size)">{result}</pre>
              {info?.kind === 'otp' && <p className="px-3 pb-3 text-2xs text-faint">{tr ? '“Gönder” ile Doğrulayıcı aracına aktarabilirsiniz.' : 'Use “Send to” to import it into the Authenticator.'}</p>}
            </div>
          ) : (
            <p className="p-3 text-xs text-faint">{tr ? 'Henüz bir kod okunmadı.' : 'Nothing decoded yet.'}</p>
          )}
        </Panel>
      </Split>
    </ToolBody>
  );
}
