import { useState } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, downloadBlob, Field, Input, Panel, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { PasswordPrompt, PdfDrop, usePdfs } from '@/design/pdf-ui';
import { pdfFile, pdfLib } from '@/lib/pdf';
import type { ToolProps } from '@/lib/types';

export default function PdfProtect({ input, section = 'protect' }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { list, add, open, locked } = usePdfs(input);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [owner, setOwner] = useState('');
  const [perm, setPerm] = useState({ printing: true, copying: false, modifying: false, annotating: true, fillingForms: true });
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [out, setOut] = useState<File | null>(null);
  const d = list[0];
  const unlock = section === 'unlock';

  const run = async () => {
    const { PDFDocument } = await pdfLib();
    try {
      const doc = await PDFDocument.load(d.bytes, d.password !== undefined ? { password: d.password } : {});
      if (!unlock) {
        doc.encrypt({
          userPassword: pw,
          ownerPassword: owner || pw + '-owner-' + crypto.getRandomValues(new Uint32Array(1))[0],
          permissions: { printing: perm.printing ? 'highResolution' : false, copying: perm.copying, modifying: perm.modifying, annotating: perm.annotating, fillingForms: perm.fillingForms },
        });
      }
      const f = pdfFile(await doc.save(), `${d.file.name.replace(/\.pdf$/i, '')}-${unlock ? 'unlocked' : 'protected'}.pdf`);
      setOut(f);
      downloadBlob(f, f.name, f.type);
      setMsg({ tone: 'ok', text: unlock ? (tr ? 'Parola kaldırıldı' : 'Password removed') : tr ? 'AES-256 ile şifrelendi' : 'Encrypted with AES-256' });
    } catch (e) {
      setMsg({ tone: 'err', text: (e as Error).message });
    }
  };

  const ok = unlock ? d?.password !== undefined : pw.length > 0 && pw === pw2;
  const p = (k: keyof typeof perm, label: string) => <Toggle checked={perm[k]} onChange={(v) => setPerm({ ...perm, [k]: v })} label={label} />;

  return (
    <ToolBody>
      <PdfDrop onFiles={(f) => void add(f)} hint={unlock ? (tr ? 'Parolalı PDF’i bırak' : 'Drop the password-protected PDF') : undefined} />
      <PasswordPrompt locked={locked} onSubmit={(x) => locked && void open(locked.file, x, locked.bytes)} />
      {d && (
        <Panel label={d.file.name} bodyClassName="flex max-w-xl flex-col gap-3 p-3">
          {unlock ? (
            d.password !== undefined ? (
              <p className="text-xs text-muted">{tr ? 'Parola doğru. Kaydedilen kopya parolasız açılır. Yalnızca size ait veya açma yetkiniz olan belgelerde kullanın.' : 'Password accepted. The saved copy opens without one. Use only on documents you own or are allowed to open.'}</p>
            ) : (
              <Status tone="ok" items={[tr ? 'Bu PDF zaten parolasız' : 'This PDF has no password']} />
            )
          ) : (
            <>
              <Field label={tr ? 'Açma parolası' : 'Open password'}><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
              <Field label={tr ? 'Tekrar' : 'Confirm'}><Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={pw2 && pw2 !== pw ? 'border-err' : ''} /></Field>
              <Field label={tr ? 'Sahip parolası (isteğe bağlı, izinleri değiştirmek için)' : 'Owner password (optional, to change permissions)'}><Input type="password" value={owner} onChange={(e) => setOwner(e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-2">
                {p('printing', tr ? 'Yazdırma' : 'Printing')}
                {p('copying', tr ? 'Metin kopyalama' : 'Copying text')}
                {p('modifying', tr ? 'Değiştirme' : 'Modifying')}
                {p('annotating', tr ? 'Not ekleme' : 'Annotating')}
                {p('fillingForms', tr ? 'Form doldurma' : 'Filling forms')}
              </div>
            </>
          )}
          <Toolbar>
            <Button variant="accent" disabled={!ok} onClick={() => void run()}>
              {unlock ? <LockOpen size={13} /> : <Lock size={13} />} {unlock ? (tr ? 'Parolayı kaldır' : 'Remove password') : tr ? 'Şifrele' : 'Encrypt'}
            </Button>
            {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'pdf-protect' })} />}
            {msg && <Status tone={msg.tone} items={[msg.text]} />}
          </Toolbar>
        </Panel>
      )}
    </ToolBody>
  );
}
