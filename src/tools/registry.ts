import type { ToolManifest } from '@/lib/types';
import { categoryOrder } from '@/lib/i18n';

// Every tool folder contributes a manifest; the UI chunk itself stays lazy behind manifest.load().
const mods = import.meta.glob<ToolManifest>('./*/manifest.ts', { eager: true, import: 'default' });

export const tools: ToolManifest[] = Object.values(mods).sort(
  (a, b) => categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category) || a.name.en.localeCompare(b.name.en),
);

export const toolById = new Map(tools.map((t) => [t.id, t]));

const collators = { tr: new Intl.Collator('tr'), en: new Intl.Collator('en') };

/** Tools of one category, alphabetical in the UI language. */
export function toolsIn(category: string, lang: 'tr' | 'en'): ToolManifest[] {
  return tools.filter((t) => t.category === category).sort((a, b) => collators[lang].compare(a.name[lang], b.name[lang]));
}
