import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, ColorSwatch, downloadBlob, Field, IconButton, Input, Panel, Segmented, SendTo, ToolBody, Toolbar } from '@/design/ui';
import { kvGet, kvSet } from '@/lib/storage';
import { canvasOf } from '@/lib/image';
import { embedFonts, openPdf, pdfFile, pdfLib, renderPage } from '@/lib/pdf';
import { Writer } from '@/lib/pdf-layout';
import type { ToolProps } from '@/lib/types';

interface Entry { title: string; org: string; start: string; end: string; desc: string }
interface Cv {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: string;
  summary: string;
  experience: Entry[];
  education: Entry[];
  skills: string;
  languages: string;
  extra: string;
  photo: string;
}
const blank: Entry = { title: '', org: '', start: '', end: '', desc: '' };
const SAMPLE: Cv = {
  name: 'Ayşe Yılmaz',
  headline: 'Ürün Tasarımcısı',
  email: 'ayse@example.com',
  phone: '+90 555 000 00 00',
  location: 'İstanbul',
  links: 'linkedin.com/in/ayse · ayse.design',
  summary: 'Kullanıcı araştırmasından yüksek çözünürlüklü prototiplere kadar uçtan uca ürün tasarımı yapan, 6 yıllık deneyime sahip tasarımcı.',
  experience: [{ title: 'Kıdemli Ürün Tasarımcısı', org: 'Örnek Teknoloji A.Ş.', start: '2022', end: 'Günümüz', desc: '• Ödeme akışını yeniden tasarlayarak dönüşümü %18 artırdım.\n• 4 kişilik tasarım ekibine mentorluk yaptım.' }],
  education: [{ title: 'Endüstriyel Tasarım, Lisans', org: 'Orta Doğu Teknik Üniversitesi', start: '2014', end: '2018', desc: '' }],
  skills: 'Figma, Kullanıcı araştırması, Prototipleme, Tasarım sistemleri, HTML/CSS',
  languages: 'Türkçe (ana dil), İngilizce (C1), Almanca (A2)',
  extra: '',
  photo: '',
};

type Tpl = 'classic' | 'sidebar';

export default function CvMaker(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [cv, setCv] = useState<Cv>(SAMPLE);
  const [tpl, setTpl] = useState<Tpl>('sidebar');
  const [accent, setAccent] = useState('#2f6f4f');
  const [out, setOut] = useState<File | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    void kvGet<Cv | null>('cv-draft', null).then((d) => {
      if (d) setCv(d);
      loaded.current = true;
    });
  }, []);
  useEffect(() => {
    if (loaded.current) void kvSet('cv-draft', cv);
  }, [cv]);

  const H = {
    summary: tr ? 'Özet' : 'Summary',
    exp: tr ? 'Deneyim' : 'Experience',
    edu: tr ? 'Eğitim' : 'Education',
    skills: tr ? 'Yetenekler' : 'Skills',
    langs: tr ? 'Diller' : 'Languages',
    extra: tr ? 'Sertifikalar & diğer' : 'Certificates & more',
    contact: tr ? 'İletişim' : 'Contact',
  };

  const build = async () => {
    const { PDFDocument, rgb } = await pdfLib();
    const doc = await PDFDocument.create();
    doc.setTitle(`${cv.name} CV`);
    doc.setAuthor(cv.name);
    const fonts = await embedFonts(doc);
    const n = parseInt(accent.slice(1), 16);
    const acc = rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    const ink = rgb(0.1, 0.11, 0.13);
    const grey = rgb(0.4, 0.42, 0.46);
    const side = tpl === 'sidebar' ? 180 : 0;
    const photo = cv.photo ? await doc.embedJpg(cv.photo) : null;

    const w = new Writer(doc, fonts, 40, undefined, (wr) => {
      if (side) wr.page.drawRectangle({ x: 0, y: 0, width: side, height: wr.size[1], color: acc });
    });
    const mainX = side ? side + 28 : w.margin;
    const mainW = w.size[0] - mainX - w.margin;

    if (side) {
      // Sidebar: photo, contact, skills, languages (first page only).
      const sx = 22;
      const sw = side - 44;
      let y = w.y;
      if (photo) {
        const s = 96;
        w.page.drawImage(photo, { x: (side - s) / 2, y: y - s, width: s, height: s });
        y -= s + 18;
      }
      const white = rgb(1, 1, 1);
      const soft = rgb(0.9, 0.93, 0.9);
      const block = (title: string, body: string) => {
        if (!body.trim()) return;
        w.y = y;
        w.text(title.toLocaleUpperCase(tr ? 'tr-TR' : 'en-US'), { size: 8.5, bold: true, color: white, x: sx, width: sw });
        w.space(2);
        w.text(body, { size: 8.5, color: soft, x: sx, width: sw, lineHeight: 1.45 });
        y = w.y - 14;
      };
      block(H.contact, [cv.email, cv.phone, cv.location, ...cv.links.split(/\s*·\s*|\n/)].filter(Boolean).join('\n'));
      block(H.skills, cv.skills.split(/\s*,\s*/).filter(Boolean).join('\n'));
      block(H.langs, cv.languages.split(/\s*,\s*/).filter(Boolean).join('\n'));
      w.y = w.size[1] - w.margin;
    }

    w.text(cv.name, { size: 24, bold: true, color: ink, x: mainX, width: mainW });
    w.text(cv.headline, { size: 12, color: acc, x: mainX, width: mainW });
    if (!side) {
      w.space(2);
      w.text([cv.email, cv.phone, cv.location, cv.links].filter(Boolean).join('  ·  '), { size: 8.5, color: grey, x: mainX, width: mainW });
      if (photo) {
        const s = 72;
        w.page.drawImage(photo, { x: w.size[0] - w.margin - s, y: w.size[1] - w.margin - s, width: s, height: s });
      }
    }
    w.space(14);

    const heading = (s: string) => {
      w.ensure(40);
      w.text(s.toLocaleUpperCase(tr ? 'tr-TR' : 'en-US'), { size: 9.5, bold: true, color: acc, x: mainX, width: mainW });
      w.space(1);
      w.rule(acc, 0.8, mainX, mainW);
      w.space(7);
    };
    const para = (s: string) => s.trim() && w.text(s, { size: 9.5, color: ink, x: mainX, width: mainW, lineHeight: 1.45 });
    const entries = (list: Entry[]) => {
      for (const e of list.filter((x) => x.title || x.org)) {
        w.ensure(44);
        const y0 = w.y;
        w.text(e.title, { size: 10.5, bold: true, color: ink, x: mainX, width: mainW * 0.72 }, true);
        w.text([e.start, e.end].filter(Boolean).join(' – '), { size: 8.5, color: grey, x: mainX + mainW * 0.72, width: mainW * 0.28, align: 'right' });
        w.y = y0 - 14;
        if (e.org) w.text(e.org, { size: 9.5, color: grey, x: mainX, width: mainW });
        w.space(2);
        para(e.desc);
        w.space(9);
      }
    };

    if (cv.summary.trim()) {
      heading(H.summary);
      para(cv.summary);
      w.space(10);
    }
    if (cv.experience.some((e) => e.title)) {
      heading(H.exp);
      entries(cv.experience);
    }
    if (cv.education.some((e) => e.title)) {
      heading(H.edu);
      entries(cv.education);
    }
    if (!side) {
      for (const [h, v] of [[H.skills, cv.skills], [H.langs, cv.languages]] as const)
        if (v.trim()) {
          heading(h);
          para(v.split(/\s*,\s*/).join('  ·  '));
          w.space(10);
        }
    }
    if (cv.extra.trim()) {
      heading(H.extra);
      para(cv.extra);
    }
    return doc.save();
  };

  useEffect(() => {
    let live = true;
    const id = setTimeout(async () => {
      const pdoc = await openPdf(await build());
      if (live && preview.current) await renderPage(pdoc, 1, 0.75, preview.current);
    }, 350);
    return () => {
      live = false;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cv, tpl, accent, lang]);

  const setPhoto = async (f: File) => {
    const bmp = await createImageBitmap(f);
    const s = Math.min(bmp.width, bmp.height);
    const [c, ctx] = canvasOf(400, 400);
    ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 400, 400);
    setCv({ ...cv, photo: c.toDataURL('image/jpeg', 0.88) });
  };

  const entryList = (key: 'experience' | 'education', title: string) => (
    <Panel label={title} actions={<IconButton label="+" onClick={() => setCv({ ...cv, [key]: [...cv[key], { ...blank }] })}><Plus size={14} /></IconButton>} bodyClassName="flex flex-col gap-3 p-3">
      {cv[key].map((e, i) => {
        const set = (p: Partial<Entry>) => setCv({ ...cv, [key]: cv[key].map((x, j) => (j === i ? { ...x, ...p } : x)) });
        return (
          <div key={i} className="grid grid-cols-2 gap-2 border-b border-line pb-3 last:border-0">
            <Input value={e.title} onChange={(ev) => set({ title: ev.target.value })} placeholder={key === 'experience' ? (tr ? 'Pozisyon' : 'Role') : tr ? 'Bölüm / derece' : 'Degree'} />
            <Input value={e.org} onChange={(ev) => set({ org: ev.target.value })} placeholder={key === 'experience' ? (tr ? 'Şirket' : 'Company') : tr ? 'Okul' : 'School'} />
            <Input value={e.start} onChange={(ev) => set({ start: ev.target.value })} placeholder={tr ? 'Başlangıç' : 'Start'} />
            <div className="flex gap-1">
              <Input value={e.end} onChange={(ev) => set({ end: ev.target.value })} placeholder={tr ? 'Bitiş' : 'End'} className="flex-1" />
              <IconButton label={tr ? 'Sil' : 'Delete'} onClick={() => setCv({ ...cv, [key]: cv[key].filter((_, j) => j !== i) })}><Trash2 size={13} /></IconButton>
            </div>
            <textarea value={e.desc} onChange={(ev) => set({ desc: ev.target.value })} placeholder={tr ? 'Açıklama (• ile madde)' : 'Description (• for bullets)'} className="col-span-2 min-h-14 rounded-md border border-line bg-sunken p-2 text-xs outline-none focus:border-accent" />
          </div>
        );
      })}
    </Panel>
  );

  const f = (k: keyof Cv, label: string) => <Field label={label}><Input value={cv[k] as string} onChange={(e) => setCv({ ...cv, [k]: e.target.value })} /></Field>;

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="cvtpl" value={tpl} onChange={setTpl} options={[{ value: 'sidebar', label: tr ? 'Kenar çubuklu' : 'Sidebar' }, { value: 'classic', label: tr ? 'Klasik' : 'Classic' }]} />
        <ColorSwatch value={accent} onChange={setAccent} label={tr ? 'Vurgu' : 'Accent'} />
        <Button variant="accent" onClick={() => void build().then((b) => { const file = pdfFile(b, `${cv.name || 'cv'} CV`); setOut(file); downloadBlob(file, file.name, file.type); })}>{tr ? 'PDF indir' : 'Download PDF'}</Button>
        {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'cv-maker' })} />}
        <Button variant="ghost" onClick={() => downloadBlob(JSON.stringify(cv, null, 2), 'cv.json', 'application/json')}>{tr ? 'JSON olarak yedekle' : 'Back up as JSON'}</Button>
        <label className="cursor-pointer text-xs text-muted hover:text-fg">{tr ? 'JSON yükle' : 'Load JSON'}<input type="file" accept=".json" className="hidden" onChange={(e) => e.target.files?.[0] && void e.target.files[0].text().then((t) => { try { setCv({ ...SAMPLE, ...JSON.parse(t) }); } catch { /* not a CV backup */ } })} /></label>
        <Button variant="ghost" onClick={() => setCv({ ...SAMPLE, name: '', headline: '', email: '', phone: '', location: '', links: '', summary: '', experience: [{ ...blank }], education: [{ ...blank }], skills: '', languages: '', extra: '', photo: '' })}>{tr ? 'Boş başla' : 'Start blank'}</Button>
      </Toolbar>
      <div className="grid gap-3 xl:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'Kişisel' : 'Personal'} bodyClassName="grid grid-cols-2 gap-2 p-3">
            {f('name', tr ? 'Ad soyad' : 'Full name')}
            {f('headline', tr ? 'Unvan' : 'Headline')}
            {f('email', 'E-posta')}
            {f('phone', tr ? 'Telefon' : 'Phone')}
            {f('location', tr ? 'Konum' : 'Location')}
            {f('links', tr ? 'Bağlantılar (· ile ayır)' : 'Links (separate with ·)')}
            <div className="col-span-2 flex items-center gap-2">
              {cv.photo && <img src={cv.photo} alt="" className="size-10 rounded" />}
              <label className="cursor-pointer text-xs text-muted hover:text-fg">{cv.photo ? (tr ? 'Fotoğrafı değiştir' : 'Change photo') : tr ? 'Fotoğraf ekle (isteğe bağlı)' : 'Add photo (optional)'}<input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void setPhoto(e.target.files[0])} /></label>
              {cv.photo && <Button variant="ghost" onClick={() => setCv({ ...cv, photo: '' })}>{tr ? 'Kaldır' : 'Remove'}</Button>}
            </div>
          </Panel>
          <Panel label={H.summary}><CodeArea value={cv.summary} onChange={(e) => setCv({ ...cv, summary: e.target.value })} className="min-h-20 font-sans" /></Panel>
          {entryList('experience', H.exp)}
          {entryList('education', H.edu)}
          <Panel bodyClassName="grid gap-2 p-3">
            {f('skills', `${H.skills} (${tr ? 'virgülle' : 'comma-separated'})`)}
            {f('languages', `${H.langs} (${tr ? 'virgülle' : 'comma-separated'})`)}
            <Field label={H.extra}><textarea value={cv.extra} onChange={(e) => setCv({ ...cv, extra: e.target.value })} className="min-h-14 rounded-md border border-line bg-sunken p-2 text-xs outline-none focus:border-accent" /></Field>
          </Panel>
        </div>
        <Panel label={tr ? 'Önizleme · taslak bu cihazda saklanır' : 'Preview · draft saved on this device'} bodyClassName="p-3"><canvas ref={preview} className="w-[446px] max-w-full shadow" /></Panel>
      </div>
    </ToolBody>
  );
}
