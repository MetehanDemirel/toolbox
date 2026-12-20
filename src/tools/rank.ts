import type { ToolManifest } from '@/lib/types';

/** Editorial "most people want this" order; earlier = more popular. Unlisted tools rank after these. */
export const popular = [
  // text
  'text-inspector', 'diff-checker', 'case-studio', 'turkish-fixer', 'markdown-studio',
  // data
  'json-studio', 'data-converter', 'encoder-hub', 'excel-studio',
  // developer
  'regex-lab', 'jwt-decoder', 'epoch-converter', 'id-generator', 'cron-explainer',
  // security
  'password-gen', 'hash-checksum', 'authenticator', 'vault',
  // math
  'unit-converter', 'date-time', 'sci-calc', 'student-calc',
  // finance
  'salary-calc', 'kdv-percent', 'loan-card', 'inflation-rent', 'severance-calc',
  // design
  'qr-studio', 'color-toolkit', 'css-lab', 'barcode', 'favicon-pack', 'svg-optimizer',
  // image
  'image-studio', 'batch-optimizer', 'redact-watermark', 'passport-photo', 'exif-tool', 'collage',
  // pdf
  'pdf-organizer', 'pdf-compress', 'pdf-images', 'pdf-sign', 'invoice-maker', 'cv-maker',
  // media
  'video-compressor', 'audio-editor', 'video-trimmer', 'recorder', 'video-to-gif',
  // system & network
  'screenshot', 'lan-drop', 'system-info', 'process-manager', 'network-tools', 'http-client', 'currency',
  // daily
  'prayer-times', 'timers', 'quick-notes', 'giveaway',
];

const popRank = new Map(popular.map((id, i) => [id, i]));

/** Sort by personal use first, then editorial popularity, keeping the incoming (alphabetical) order as the tiebreak. */
export function rankTools(list: ToolManifest[], usage: Record<string, number>): ToolManifest[] {
  return list
    .map((t, i) => ({ t, i }))
    .sort(
      (a, b) =>
        (usage[b.t.id] ?? 0) - (usage[a.t.id] ?? 0) ||
        (popRank.get(a.t.id) ?? 1e6) - (popRank.get(b.t.id) ?? 1e6) ||
        a.i - b.i,
    )
    .map((x) => x.t);
}

/** How many tools a category shows before "show more". */
export const TOP_N = 5;
