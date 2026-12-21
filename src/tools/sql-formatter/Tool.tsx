import { useEffect, useState } from 'react';
import { format, type SqlLanguage, type KeywordCase } from 'sql-formatter';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, DownloadButton, Panel, Segmented, Select, SendTo, Split, Status, ToolBody, Toolbar, useTimed, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { minifySql } from './core';

const DIALECTS: { value: SqlLanguage; label: string }[] = [
  { value: 'sql', label: 'Standard SQL' },
  { value: 'postgresql', label: 'PostgreSQL' },
  { value: 'mysql', label: 'MySQL' },
  { value: 'mariadb', label: 'MariaDB' },
  { value: 'sqlite', label: 'SQLite' },
  { value: 'tsql', label: 'SQL Server (T-SQL)' },
  { value: 'plsql', label: 'Oracle PL/SQL' },
  { value: 'bigquery', label: 'BigQuery' },
  { value: 'snowflake', label: 'Snowflake' },
  { value: 'redshift', label: 'Redshift' },
  { value: 'spark', label: 'Spark' },
  { value: 'trino', label: 'Trino / Presto' },
  { value: 'db2', label: 'DB2' },
  { value: 'duckdb', label: 'DuckDB' },
  { value: 'clickhouse', label: 'ClickHouse' },
];

const SAMPLE =
  "select u.id, u.ad, count(s.id) as siparis_sayisi, sum(s.tutar) toplam from kullanicilar u left join siparisler s on s.kullanici_id = u.id where u.sehir = 'İzmir' and s.tarih >= '2026-01-01' group by u.id, u.ad having count(s.id) > 2 order by toplam desc limit 20;";

export default function SqlFormatter({ input }: ToolProps) {
  const { t, lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, demo] = useSample(SAMPLE);
  const [dialect, setDialect] = useState<SqlLanguage>('postgresql');
  const [kwCase, setKwCase] = useState<KeywordCase>('upper');
  const [indent, setIndent] = useState<'2' | '4' | 'tab'>('2');
  const [mode, setMode] = useState<'pretty' | 'min'>('pretty');

  useEffect(() => {
    if (input?.text != null) setText(input.text);
  }, [input]);

  const { value: res, ms } = useTimed(() => {
    try {
      const out =
        mode === 'min'
          ? minifySql(text)
          : format(text, { language: dialect, keywordCase: kwCase, tabWidth: indent === '4' ? 4 : 2, useTabs: indent === 'tab', linesBetweenQueries: 2 });
      return { ok: true as const, out };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [text, dialect, kwCase, indent, mode]);

  return (
    <ToolBody>
      <Toolbar>
        <Segmented
          id="sqlf-mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'pretty', label: tr ? 'Güzelleştir' : 'Beautify' },
            { value: 'min', label: tr ? 'Sıkıştır' : 'Minify' },
          ]}
        />
        <Select value={dialect} onChange={setDialect} options={DIALECTS} className="w-48" />
        <Segmented
          id="sqlf-case"
          value={kwCase}
          onChange={setKwCase}
          options={[
            { value: 'upper', label: 'SELECT' },
            { value: 'lower', label: 'select' },
            { value: 'preserve', label: tr ? 'Koru' : 'Keep' },
          ]}
        />
        <Segmented
          id="sqlf-indent"
          value={indent}
          onChange={setIndent}
          options={[
            { value: '2', label: '2' },
            { value: '4', label: '4' },
            { value: 'tab', label: 'Tab' },
          ]}
        />
      </Toolbar>
      <Split>
        <Panel label={t('input')}>
          <CodeArea value={text} data-demo={demo || undefined} onChange={(e) => setText(e.target.value)} />
        </Panel>
        <Panel
          label={t('output')}
          actions={
            res.ok && (
              <>
                <CopyButton text={res.out} compact />
                <DownloadButton data={() => res.out} filename="query.sql" />
                <SendTo payload={() => ({ type: 'text', text: res.out })} />
              </>
            )
          }
        >
          {res.ok ? <CodeArea readOnly value={res.out} wrap="off" /> : <div className="p-3 font-mono text-xs text-err">{res.error}</div>}
        </Panel>
      </Split>
      <Status tone={res.ok ? 'ok' : 'err'} items={[res.ok ? '✓' : '✕', `${ms.toFixed(1)} ms`]} />
    </ToolBody>
  );
}
