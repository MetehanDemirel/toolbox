import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Input, Panel } from '@/design/ui';

interface Lic { name: string; version?: string; license: string; url?: string }
interface Data { generated: string; bundled: Lic[]; downloadable: Lic[]; npm: Lic[]; cargo: Lic[] }

export default function LicensesPage() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [d, setD] = useState<Data | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    void import('@/data/licenses.json').then((m) => setD(m.default as Data));
  }, []);
  const f = (l: Lic[]) => l.filter((x) => !q || `${x.name} ${x.license}`.toLowerCase().includes(q.toLowerCase()));
  const table = (title: string, list: Lic[]) => (
    <Panel label={`${title} (${list.length})`} bodyClassName="max-h-96 overflow-auto">
      <table className="w-full text-xs">
        <tbody className="divide-y divide-line">
          {list.map((x, i) => (
            <tr key={i}>
              <td className="px-3 py-1">{x.url ? <a href={x.url} target="_blank" rel="noreferrer" className="hover:text-accent">{x.name}</a> : x.name}</td>
              <td className="px-3 font-mono text-2xs text-faint">{x.version}</td>
              <td className="px-3 font-mono text-2xs text-muted">{x.license}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-5 py-8">
      <h1 className="text-lg font-semibold tracking-tight">{tr ? 'Lisanslar & atıflar' : 'Licences & attribution'}</h1>
      <p className="text-xs text-muted">
        {tr
          ? 'toolbox GPL-3.0-or-later lisanslı açık kaynak bir yazılımdır. Aşağıda uygulamaya dahil olan ve isteğe bağlı indirilen tüm bileşenlerin lisansları listelenmiştir. GPL/LGPL bileşenlerin kaynak kodu bağlantılarda bulunur.'
          : 'toolbox is open-source software under GPL-3.0-or-later. Below are the licences of every bundled and optionally downloaded component. Sources for GPL/LGPL components are at the linked projects.'}
      </p>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Ara' : 'Filter'} className="w-64" />
      {d && (
        <>
          {table(tr ? 'Uygulamaya dahil veriler ve çalışma ortamları' : 'Bundled data and runtimes', f(d.bundled))}
          {table(tr ? 'İsteğe bağlı indirilen modeller' : 'Optional downloads', f(d.downloadable))}
          {table('npm', f(d.npm))}
          {table('Rust crates', f(d.cargo))}
          <p className="font-mono text-2xs text-faint">{d.generated}</p>
        </>
      )}
    </div>
  );
}
