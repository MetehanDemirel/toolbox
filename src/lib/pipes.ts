import { createStore } from './store';
import type { DetectInput, Payload, Port, ToolManifest, ToolSection } from './types';
import { tools } from '@/tools/registry';

/** Payload waiting to be consumed by the next opened tool, plus the trail of tools it went through. */
export const pending = createStore<{ payload: Payload | null; target: string | null; trail: string[] }>({
  payload: null,
  target: null,
  trail: [],
});

export function handOff(payload: Payload, toId: string) {
  pending.set((p) => ({
    payload,
    target: toId,
    // continue the trail only when chaining from the tool that ended the previous hop
    trail: payload.from
      ? p.trail.at(-1) === payload.from
        ? [...p.trail, toId]
        : [payload.from, toId]
      : [toId],
  }));
}

export function consumers(port: Port, exceptId?: string): ToolManifest[] {
  return tools.filter((t) => t.id !== exceptId && t.inputs.includes(port));
}

export interface Detected {
  tool: ToolManifest;
  section?: ToolSection;
  score: number;
}

/** Rank tools (and individual sections of hybrid tools) that can open the given input. */
export function detectTools(input: DetectInput, limit = 6): Detected[] {
  const safe = (fn?: (i: DetectInput) => number) => {
    try {
      return fn?.(input) ?? 0;
    } catch {
      return 0;
    }
  };
  const out: Detected[] = [];
  for (const tool of tools) {
    const own = safe(tool.detect);
    if (own > 0) out.push({ tool, score: own });
    for (const section of tool.sections ?? []) {
      const s = safe(section.detect);
      if (s > 0) out.push({ tool, section, score: s });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Detected matches, topped up with every tool that accepts the input's type, so the picker is never empty. */
export function suggestTools(input: DetectInput, limit = 8): Detected[] {
  const found = detectTools(input, limit);
  const p = payloadFrom(input);
  if (!p || found.length >= limit) return found;
  const seen = new Set(found.map((d) => d.tool.id));
  const extra = consumers(p.type)
    .filter((t) => !seen.has(t.id))
    .slice(0, limit - found.length)
    .map((tool) => ({ tool, score: 0 }));
  return [...found, ...extra];
}

export function portForFile(f: File): Port {
  const n = f.name.toLowerCase();
  if (f.type.startsWith('image/')) return 'image';
  if (f.type === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (f.type.startsWith('audio/')) return 'audio';
  if (f.type.startsWith('video/')) return 'video';
  if (n.endsWith('.json')) return 'json';
  if (n.endsWith('.csv') || n.endsWith('.tsv')) return 'table';
  if (f.type.startsWith('text/')) return 'text';
  return 'files';
}

export function payloadFrom(input: DetectInput): Payload | null {
  if (input.files?.length) {
    const ports = new Set(input.files.map(portForFile));
    return { type: ports.size === 1 ? [...ports][0] : 'files', files: input.files };
  }
  if (input.text != null) return { type: 'text', text: input.text };
  return null;
}

/** Helpers for detect() */
export const anyFile = (input: DetectInput, pred: (f: File) => boolean) => (input.files ?? []).some(pred);
export const isImage = (f: File) => f.type.startsWith('image/');
export const isPdf = (f: File) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
