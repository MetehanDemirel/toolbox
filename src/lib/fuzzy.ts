import { matchSorter, rankings } from 'match-sorter';
import type { ToolManifest, ToolSection } from './types';

/** Fold Turkish (and general) diacritics so "cozucu" finds "Çözücü" and "ip" finds "IP". */
export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

/** A searchable palette row: a whole tool, or one section (tab) of a hybrid tool. */
export interface Entry {
  key: string;
  tool: ToolManifest;
  section?: ToolSection;
  href: string;
}

export const toolHref = (id: string, section?: string) => (section ? `/t/${id}/${section}` : `/t/${id}`);

export function buildEntries(tools: ToolManifest[]): Entry[] {
  return tools.flatMap((tool) => [
    { key: tool.id, tool, href: toolHref(tool.id) },
    ...(tool.sections ?? []).map((section) => ({
      key: `${tool.id}/${section.id}`,
      tool,
      section,
      href: toolHref(tool.id, section.id),
    })),
  ]);
}

export function searchEntries(entries: Entry[], query: string): Entry[] {
  const q = fold(query.trim());
  if (!q) return entries.filter((e) => !e.section);
  return matchSorter(entries, q, {
    keys: [
      (e) => (e.section ? [fold(e.section.name.tr), fold(e.section.name.en)] : [fold(e.tool.name.tr), fold(e.tool.name.en)]),
      { threshold: rankings.CONTAINS, key: (e) => (e.section?.keywords ?? e.tool.keywords ?? []).map(fold) },
      // sections also match on their parent tool's name, ranked below direct hits
      { threshold: rankings.WORD_STARTS_WITH, key: (e) => (e.section ? [fold(e.tool.name.tr), fold(e.tool.name.en)] : []) },
      { threshold: rankings.WORD_STARTS_WITH, key: (e) => (e.section ? [] : [fold(e.tool.desc.tr), fold(e.tool.desc.en)]) },
    ],
  });
}
