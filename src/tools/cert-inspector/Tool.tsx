import { useBusy } from '@/design/useBusy';
import 'reflect-metadata';
import { useEffect, useState } from 'react';
import * as x509 from '@peculiar/x509';
import { KeyRound } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, cx, DownloadButton, Empty, Input, KVList, Panel, Segmented, Status, ToolBody, Toolbar, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { ed25519PrivateOpenSsh, ed25519PublicLine, parseSshPublic, sshFingerprint, toPem } from './ssh';

x509.cryptoProvider.set(crypto);

type Row = [string, React.ReactNode, string?];

const SAMPLE = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl ayse@laptop';

async function decode(text: string, tr: boolean): Promise<{ title: string; rows: Row[]; warn?: string } | null> {
  const t = text.trim();
  const ssh = parseSshPublic(t);
  if (ssh) {
    return {
      title: tr ? 'SSH açık anahtarı' : 'SSH public key',
      rows: [
        [tr ? 'Tür' : 'Type', ssh.type],
        [tr ? 'Bit' : 'Bits', ssh.bits],
        [tr ? 'Parmak izi' : 'Fingerprint', await sshFingerprint(ssh.blob), await sshFingerprint(ssh.blob)],
        [tr ? 'Yorum' : 'Comment', ssh.comment || '—'],
      ],
      warn: ssh.type === 'ssh-rsa' && ssh.bits < 3072 ? (tr ? '3072 bitten kısa RSA anahtarları önerilmez.' : 'RSA keys under 3072 bits are not recommended.') : undefined,
    };
  }
  if (/BEGIN (NEW )?CERTIFICATE REQUEST/.test(t)) {
    const csr = new x509.Pkcs10CertificateRequest(t);
    const san = csr.extensions.find((e): e is x509.SubjectAlternativeNameExtension => e instanceof x509.SubjectAlternativeNameExtension);
    return {
      title: 'CSR',
      rows: [
        [tr ? 'Konu' : 'Subject', csr.subject],
        ['SAN', san ? san.names.items.map((n) => n.value).join(', ') : '—'],
        [tr ? 'Açık anahtar' : 'Public key', `${csr.publicKey.algorithm.name} ${(csr.publicKey.algorithm as RsaHashedKeyAlgorithm).modulusLength ?? (csr.publicKey.algorithm as EcKeyAlgorithm).namedCurve ?? ''}`],
        [tr ? 'İmza' : 'Signature', (csr.signatureAlgorithm as Algorithm).name],
      ],
    };
  }
  if (/BEGIN CERTIFICATE/.test(t)) {
    const c = new x509.X509Certificate(t);
    const days = Math.floor((c.notAfter.getTime() - Date.now()) / 86400000);
    const san = c.getExtension(x509.SubjectAlternativeNameExtension);
    const bc = c.getExtension(x509.BasicConstraintsExtension);
    const ku = c.getExtension(x509.KeyUsagesExtension);
    const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(':').toUpperCase();
    const fp256 = isSecureContext ? hex(await c.getThumbprint('SHA-256')) : '—';
    const fp1 = isSecureContext ? hex(await c.getThumbprint('SHA-1')) : '—';
    const fmt = (d: Date) => d.toLocaleString(tr ? 'tr-TR' : 'en-GB');
    return {
      title: tr ? 'X.509 sertifikası' : 'X.509 certificate',
      rows: [
        [tr ? 'Konu' : 'Subject', c.subject],
        [tr ? 'Veren' : 'Issuer', c.issuer],
        [tr ? 'Geçerlilik' : 'Valid', `${fmt(c.notBefore)} → ${fmt(c.notAfter)}`],
        [tr ? 'Kalan' : 'Remaining', <span className={days < 0 ? 'text-err' : days < 30 ? 'text-warn' : 'text-ok'}>{days < 0 ? (tr ? `${-days} gün önce doldu` : `expired ${-days} days ago`) : `${days} ${tr ? 'gün' : 'days'}`}</span>],
        ['SAN', san ? san.names.items.map((n) => n.value).join(', ') : '—'],
        [tr ? 'Seri no' : 'Serial', c.serialNumber, c.serialNumber],
        [tr ? 'Açık anahtar' : 'Public key', `${c.publicKey.algorithm.name} ${(c.publicKey.algorithm as RsaHashedKeyAlgorithm).modulusLength ?? (c.publicKey.algorithm as EcKeyAlgorithm).namedCurve ?? ''}`],
        [tr ? 'İmza' : 'Signature', (c.signatureAlgorithm as Algorithm).name + ((c.signatureAlgorithm as RsaHashedKeyAlgorithm).hash ? ` / ${((c.signatureAlgorithm as RsaHashedKeyAlgorithm).hash as Algorithm).name}` : '')],
        ['CA', bc ? String(bc.ca) : '—'],
        [tr ? 'Anahtar kullanımı' : 'Key usage', ku ? x509.KeyUsageFlags[ku.usages] ?? String(ku.usages) : '—'],
        ['SHA-256', <span className="text-2xs">{fp256}</span>, fp256],
        ['SHA-1', <span className="text-2xs">{fp1}</span>, fp1],
        [tr ? 'Kendinden imzalı' : 'Self-signed', String(c.subject === c.issuer)],
      ],
    };
  }
  return null;
}

export default function CertInspector({ input, section = 'decode' }: ToolProps) {
  return section === 'keygen' ? <KeyGen /> : <Decode input={input} />;
}

function Decode({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, demo] = useSample(SAMPLE);
  const [res, setRes] = useState<Awaited<ReturnType<typeof decode>>>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (input?.text != null) setText(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setText);
  }, [input]);

  useEffect(() => {
    let alive = true;
    decode(text, tr)
      .then((r) => alive && (setRes(r), setError(null)))
      .catch((e) => alive && (setRes(null), setError((e as Error).message)));
    return () => {
      alive = false;
    };
  }, [text, tr]);

  return (
    <ToolBody>
      <Panel label="PEM / SSH" className="shrink-0">
        <CodeArea value={text} data-demo={demo || undefined} onChange={(e) => setText(e.target.value)} className="min-h-32 break-all" rows={6} placeholder="-----BEGIN CERTIFICATE-----" />
      </Panel>
      <Panel label={res?.title ?? (tr ? 'Sonuç' : 'Result')} className="flex-1">
        {res ? <KVList rows={res.rows} /> : <Empty>{error ?? (tr ? 'Sertifika, CSR veya SSH açık anahtarı yapıştırın.' : 'Paste a certificate, CSR or SSH public key.')}</Empty>}
      </Panel>
      <Status tone={res?.warn ? 'warn' : error ? 'err' : undefined} items={[res?.warn ?? error]} />
    </ToolBody>
  );
}

function KeyGen() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [kind, setKind] = useState<'ed25519' | 'rsa' | 'ecdsa'>('ed25519');
  const [comment, setComment] = useState('ayse@laptop');
  const [keys, setKeys] = useState<{ pub: string; priv: string; privName: string; pubName: string; fp: string } | null>(null);
  const [busy, setBusy] = useBusy();
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      if (kind === 'ed25519') {
        const kp = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
        const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
        const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey));
        const seed = pkcs8.slice(-32);
        const line = ed25519PublicLine(pub, comment);
        setKeys({ pub: line, priv: ed25519PrivateOpenSsh(seed, pub, comment), privName: 'id_ed25519', pubName: 'id_ed25519.pub', fp: await sshFingerprint(parseSshPublic(line)!.blob) });
      } else {
        const alg = kind === 'rsa' ? { name: 'RSASSA-PKCS1-v1_5', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' } : { name: 'ECDSA', namedCurve: 'P-256' };
        const kp = (await crypto.subtle.generateKey(alg, true, ['sign', 'verify'])) as CryptoKeyPair;
        setKeys({
          pub: toPem('PUBLIC KEY', await crypto.subtle.exportKey('spki', kp.publicKey)),
          priv: toPem('PRIVATE KEY', await crypto.subtle.exportKey('pkcs8', kp.privateKey)),
          privName: `${kind}-private.pem`,
          pubName: `${kind}-public.pem`,
          fp: kind === 'rsa' ? 'RSA 4096' : 'ECDSA P-256',
        });
      }
    } catch (e) {
      setError(tr ? `Bu ortam ${kind} anahtarı üretemiyor: ${(e as Error).message}` : `This environment cannot generate ${kind}: ${(e as Error).message}`);
    }
    setBusy(false);
  };

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="kg-kind" value={kind} onChange={(k) => (setKind(k), setKeys(null))} options={[{ value: 'ed25519', label: 'SSH Ed25519' }, { value: 'rsa', label: 'RSA 4096 (PEM)' }, { value: 'ecdsa', label: 'ECDSA P-256 (PEM)' }]} />
        {kind === 'ed25519' && <Input value={comment} onChange={(e) => setComment(e.target.value)} className="w-48 font-mono" placeholder="comment" />}
        <Button variant="accent" disabled={busy} onClick={() => void generate()}>
          <KeyRound size={13} /> {tr ? 'Üret' : 'Generate'}
        </Button>
      </Toolbar>
      {keys && (
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
          <Panel label={tr ? `Gizli anahtar · ${keys.privName}` : `Private key · ${keys.privName}`} actions={<><CopyButton text={keys.priv} compact /><DownloadButton data={() => keys.priv} filename={keys.privName} /></>}>
            <CodeArea readOnly value={keys.priv} className="text-xs" />
          </Panel>
          <Panel label={tr ? `Açık anahtar · ${keys.pubName}` : `Public key · ${keys.pubName}`} actions={<><CopyButton text={keys.pub} compact /><DownloadButton data={() => keys.pub} filename={keys.pubName} /></>}>
            <CodeArea readOnly value={keys.pub} className="break-all text-xs" />
          </Panel>
        </div>
      )}
      <Status
        tone={error ? 'err' : undefined}
        items={[error ?? keys?.fp, kind === 'ed25519' && (tr ? 'Gizli anahtarı ~/.ssh/ içine koyup izni 600 yapın' : 'Put the private key in ~/.ssh/ with mode 600')]}
      />
      <p className={cx('text-2xs text-faint')}>{tr ? 'Anahtarlar bu cihazda üretilir ve hiçbir yere gönderilmez.' : 'Keys are generated on this device and never sent anywhere.'}</p>
    </ToolBody>
  );
}
