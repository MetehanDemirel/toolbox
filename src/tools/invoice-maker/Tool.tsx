import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, downloadBlob, Field, IconButton, Input, NumField, Panel, Segmented, SendTo, Select, Status, ToolBody, Toolbar } from '@/design/ui';
import { kvGet, kvSet } from '@/lib/storage';
import { embedFonts, openPdf, pdfFile, pdfLib, renderPage } from '@/lib/pdf';
import { Writer } from '@/lib/pdf-layout';
import { invoiceTr } from '@/tools/number-words/core';
import type { ToolProps } from '@/lib/types';
import { money, totals, type Line } from './core';

type Kind = 'proforma' | 'receipt' | 'quote' | 'smm';
interface Party { name: string; address: string; taxOffice: string; taxNo: string; email: string; phone: string; iban: string }
const emptyParty: Party = { name: '', address: '', taxOffice: '', taxNo: '', email: '', phone: '', iban: '' };

const TITLES: Record<Kind, { tr: string; en: string }> = {
  proforma: { tr: 'PROFORMA FATURA', en: 'PROFORMA INVOICE' },
  receipt: { tr: 'TAHSİLAT MAKBUZU', en: 'PAYMENT RECEIPT' },
  quote: { tr: 'FİYAT TEKLİFİ', en: 'QUOTATION' },
  smm: { tr: 'SERBEST MESLEK MAKBUZU (TASLAK)', en: 'FREELANCE RECEIPT (DRAFT)' },
};

export default function InvoiceMaker(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [kind, setKind] = useState<Kind>('proforma');
  const [seller, setSeller] = useState<Party>(emptyParty);
  const [buyer, setBuyer] = useState<Party>(emptyParty);
  const [no, setNo] = useState(`${new Date().getFullYear()}-0001`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [due, setDue] = useState('');
  const [cur, setCur] = useState<'TRY' | 'USD' | 'EUR'>('TRY');
  const [lines, setLines] = useState<Line[]>([{ desc: tr ? 'Web sitesi tasarımı' : 'Website design', qty: 1, unit: tr ? 'adet' : 'pc', price: 10000, disc: 0, vat: 20 }]);
  const [stopaj, setStopaj] = useState(0);
  const [notes, setNotes] = useState('');
  const [out, setOut] = useState<File | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);

  // The seller block is remembered on this device.
  useEffect(() => {
    void kvGet<Party>('invoice-seller', emptyParty).then(setSeller);
  }, []);
  useEffect(() => {
    if (seller.name) void kvSet('invoice-seller', seller);
  }, [seller]);
  useEffect(() => {
    if (kind === 'smm') setStopaj(20);
  }, [kind]);

  const t = totals(lines, stopaj);
  const L = (k: Kind) => TITLES[k][lang];

  const build = async () => {
    const { PDFDocument, rgb } = await pdfLib();
    const doc = await PDFDocument.create();
    doc.setTitle(`${L(kind)} ${no}`);
    doc.setProducer('toolbox');
    const fonts = await embedFonts(doc);
    const grey = rgb(0.42, 0.45, 0.5);
    const ink = rgb(0.1, 0.11, 0.13);
    const accent = rgb(0.43, 0.6, 0.12);
    const w = new Writer(doc, fonts, 44);
    const fmt = (n: number) => money(n, lang, cur);

    w.text(L(kind), { size: 18, bold: true, color: ink });
    w.text(`No: ${no}   ${tr ? 'Tarih' : 'Date'}: ${new Date(date).toLocaleDateString(tr ? 'tr-TR' : 'en-GB')}${due ? `   ${tr ? 'Vade' : 'Due'}: ${new Date(due).toLocaleDateString(tr ? 'tr-TR' : 'en-GB')}` : ''}`, { size: 9, color: grey });
    w.space(14);

    const col = (w.width - 20) / 2;
    const party = (p: Party, title: string, x: number) => {
      const saveY = w.y;
      w.text(title, { size: 8, bold: true, color: accent, x, width: col });
      w.text(p.name || '—', { size: 11, bold: true, x, width: col, color: ink });
      const rows = [p.address, p.taxOffice || p.taxNo ? `${p.taxOffice}${p.taxOffice && p.taxNo ? ' / ' : ''}${p.taxNo}` : '', p.email, p.phone].filter(Boolean);
      for (const r of rows) w.text(r, { size: 9, x, width: col, color: grey });
      const h = saveY - w.y;
      w.y = saveY;
      return h;
    };
    const h1 = party(seller, tr ? 'DÜZENLEYEN' : 'FROM', w.margin);
    const h2 = party(buyer, tr ? 'ALICI' : 'BILL TO', w.margin + col + 20);
    w.space(Math.max(h1, h2) + 16);

    // Line table.
    const cols = [
      { k: 'desc', label: tr ? 'Açıklama' : 'Description', w: 0.4, align: 'left' as const },
      { k: 'qty', label: tr ? 'Miktar' : 'Qty', w: 0.11, align: 'right' as const },
      { k: 'price', label: tr ? 'Birim fiyat' : 'Unit price', w: 0.15, align: 'right' as const },
      { k: 'vat', label: tr ? 'KDV' : 'VAT', w: 0.08, align: 'right' as const },
      { k: 'net', label: tr ? 'Tutar' : 'Amount', w: 0.26, align: 'right' as const },
    ];
    const row = (cells: string[], o: { bold?: boolean; color?: ReturnType<typeof rgb>; size?: number }) => {
      let x = w.margin;
      let h = 0;
      const y0 = w.y;
      cells.forEach((c, i) => {
        w.y = y0;
        h = Math.max(h, w.text(c, { size: o.size ?? 9, bold: o.bold, color: o.color ?? ink, x: x + (i ? 4 : 0), width: cols[i].w * w.width - 8, align: cols[i].align }, true));
        x += cols[i].w * w.width;
      });
      w.y = y0 - h - 4;
    };
    w.page.drawRectangle({ x: w.margin, y: w.y - 16, width: w.width, height: 18, color: rgb(0.95, 0.96, 0.97) });
    w.space(3);
    row(cols.map((c) => c.label), { bold: true, size: 8, color: grey });
    lines.forEach((l, i) => {
      w.ensure(30);
      const label = l.disc ? `${l.desc}\n${tr ? 'İndirim' : 'Discount'} %${l.disc}` : l.desc;
      row([label, `${l.qty.toLocaleString(tr ? 'tr-TR' : 'en-US')} ${l.unit}`, fmt(l.price), `%${l.vat}`, fmt(t.lines[i].net)], {});
      w.rule(rgb(0.9, 0.91, 0.92), 0.4);
      w.space(4);
    });
    w.space(8);

    // Totals block on the right.
    const tx = w.margin + w.width * 0.5;
    const tw = w.width * 0.5;
    const sum = (label: string, v: string, bold = false) => {
      w.ensure(16);
      const y0 = w.y;
      w.text(label, { size: bold ? 11 : 9, bold, x: tx, width: tw * 0.55, color: bold ? ink : grey }, true);
      w.y = y0;
      w.text(v, { size: bold ? 11 : 9, bold, x: tx + tw * 0.55, width: tw * 0.45, align: 'right', color: ink });
      w.space(2);
    };
    if (t.discount) {
      sum(tr ? 'Brüt toplam' : 'Gross', fmt(t.gross));
      sum(tr ? 'İndirim' : 'Discount', `−${fmt(t.discount)}`);
    }
    sum(tr ? 'Ara toplam' : 'Subtotal', fmt(t.net));
    for (const [rate, v] of t.vatByRate) sum(`${tr ? 'KDV' : 'VAT'} %${rate}`, fmt(v));
    w.rule(rgb(0.8, 0.82, 0.85), 0.6, tx, tw);
    w.space(6);
    sum(tr ? 'Genel toplam' : 'Total', fmt(t.total), true);
    if (t.withholding) {
      sum(`${tr ? 'Stopaj' : 'Withholding'} %${stopaj}`, `−${fmt(t.withholding)}`);
      sum(tr ? 'Ödenecek' : 'Payable', fmt(t.payable), true);
    }
    w.space(10);
    if (tr && cur === 'TRY') w.text(invoiceTr(t.payable.toFixed(2), 'TRY'), { size: 9, color: grey, bold: true });
    w.space(12);
    if (seller.iban) w.text(`IBAN: ${seller.iban}`, { size: 9, color: ink });
    if (notes) {
      w.space(6);
      w.text(notes, { size: 9, color: grey });
    }
    if (kind !== 'quote') {
      w.y = w.margin + 20;
      w.text(kind === 'smm' ? (tr ? 'Bu belge bilgi amaçlı taslaktır; resmî e-SMM yerine geçmez.' : 'Informational draft; not an official e-receipt.') : kind === 'proforma' ? (tr ? 'Proforma faturadır; mali değeri yoktur.' : 'Proforma invoice; not a tax document.') : '', { size: 7, color: grey, align: 'center' });
    }
    return doc.save();
  };

  useEffect(() => {
    let live = true;
    const id = setTimeout(async () => {
      const bytes = await build();
      const pdoc = await openPdf(bytes);
      if (live && preview.current) await renderPage(pdoc, 1, 0.75, preview.current);
    }, 300);
    return () => {
      live = false;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, seller, buyer, no, date, due, cur, lines, stopaj, notes, lang]);

  const setLine = (i: number, p: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const partyForm = (p: Party, set: (p: Party) => void, title: string) => (
    <Panel label={title} bodyClassName="grid grid-cols-2 gap-2 p-3">
      <Field label={tr ? 'Ad / unvan' : 'Name'} className="col-span-2"><Input value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} /></Field>
      <Field label={tr ? 'Adres' : 'Address'} className="col-span-2"><Input value={p.address} onChange={(e) => set({ ...p, address: e.target.value })} /></Field>
      <Field label={tr ? 'Vergi dairesi' : 'Tax office'}><Input value={p.taxOffice} onChange={(e) => set({ ...p, taxOffice: e.target.value })} /></Field>
      <Field label={tr ? 'VKN / TCKN' : 'Tax no'}><Input value={p.taxNo} onChange={(e) => set({ ...p, taxNo: e.target.value })} /></Field>
      <Field label="E-posta"><Input value={p.email} onChange={(e) => set({ ...p, email: e.target.value })} /></Field>
      <Field label={tr ? 'Telefon' : 'Phone'}><Input value={p.phone} onChange={(e) => set({ ...p, phone: e.target.value })} /></Field>
      {set === setSeller && <Field label="IBAN" className="col-span-2"><Input value={p.iban} onChange={(e) => set({ ...p, iban: e.target.value })} className="font-mono" /></Field>}
    </Panel>
  );

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="ikind" value={kind} onChange={setKind} options={(Object.keys(TITLES) as Kind[]).map((k) => ({ value: k, label: { proforma: tr ? 'Proforma' : 'Proforma', receipt: tr ? 'Makbuz' : 'Receipt', quote: tr ? 'Teklif' : 'Quote', smm: tr ? 'SMM taslağı' : 'Freelance' }[k] }))} />
        <Input value={no} onChange={(e) => setNo(e.target.value)} className="w-28 font-mono" aria-label="No" />
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-36" />
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-36" aria-label={tr ? 'Vade' : 'Due'} />
        <Select value={cur} onChange={setCur} options={['TRY', 'USD', 'EUR'].map((c) => ({ value: c as 'TRY', label: c }))} />
      </Toolbar>
      <div className="grid gap-3 xl:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 md:grid-cols-2">
            {partyForm(seller, setSeller, tr ? 'Düzenleyen (bu cihazda hatırlanır)' : 'From (remembered on this device)')}
            {partyForm(buyer, setBuyer, tr ? 'Alıcı' : 'Bill to')}
          </div>
          <Panel label={tr ? 'Kalemler (KDV hariç fiyat)' : 'Items (prices excl. VAT)'} actions={<IconButton label={tr ? 'Kalem ekle' : 'Add line'} onClick={() => setLines([...lines, { desc: '', qty: 1, unit: tr ? 'adet' : 'pc', price: 0, disc: 0, vat: 20 }])}><Plus size={14} /></IconButton>} bodyClassName="flex flex-col gap-2 p-3">
            {lines.map((l, i) => (
              <div key={i} className="grid grid-cols-[1fr_60px_64px_96px_64px_76px_auto] items-center gap-1.5">
                <Input value={l.desc} onChange={(e) => setLine(i, { desc: e.target.value })} placeholder={tr ? 'Açıklama' : 'Description'} />
                <NumField lang={lang} value={l.qty} onChange={(qty) => setLine(i, { qty })} />
                <Input value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} />
                <NumField lang={lang} value={l.price} onChange={(price) => setLine(i, { price })} />
                <NumField lang={lang} value={l.disc} onChange={(disc) => setLine(i, { disc })} suffix="%" />
                <Select value={String(l.vat)} onChange={(v) => setLine(i, { vat: Number(v) })} options={['0', '1', '10', '20'].map((v) => ({ value: v, label: `%${v}` }))} />
                <IconButton label={tr ? 'Sil' : 'Delete'} disabled={lines.length < 2} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={13} /></IconButton>
              </div>
            ))}
            <Toolbar>
              <NumField lang={lang} label={tr ? 'Stopaj %' : 'Withholding %'} value={stopaj} onChange={setStopaj} className="w-16" />
              <Status items={[`${tr ? 'Ara toplam' : 'Subtotal'} ${money(t.net, lang, cur)}`, `KDV ${money(t.vat, lang, cur)}`, `${tr ? 'Toplam' : 'Total'} ${money(t.total, lang, cur)}`, t.withholding > 0 && `${tr ? 'Ödenecek' : 'Payable'} ${money(t.payable, lang, cur)}`]} />
            </Toolbar>
          </Panel>
          <Panel label={tr ? 'Not / ödeme koşulları' : 'Notes / terms'}><CodeArea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-16 font-sans" /></Panel>
          <Toolbar>
            <Button variant="accent" onClick={() => void build().then((b) => { const f = pdfFile(b, `${L(kind).toLowerCase().replace(/\s+/g, '-')}-${no}`); setOut(f); downloadBlob(f, f.name, f.type); })}>{tr ? 'PDF indir' : 'Download PDF'}</Button>
            {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'invoice-maker' })} />}
          </Toolbar>
        </div>
        <Panel label={tr ? 'Önizleme' : 'Preview'} bodyClassName="p-3"><canvas ref={preview} className="w-[446px] max-w-full shadow" /></Panel>
      </div>
    </ToolBody>
  );
}
