import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

export type Lang = 'tr' | 'en';
export type L10n = Record<Lang, string>;

/** Data shapes that can flow between tools. */
export type Port = 'text' | 'json' | 'table' | 'image' | 'pdf' | 'audio' | 'video' | 'files';

export interface Payload {
  type: Port;
  text?: string;
  files?: File[];
  /** id of the tool that produced it, for the pipe trail */
  from?: string;
}

export interface ToolProps {
  /** data handed in via smart paste/drop or "Send to" */
  input: Payload | null;
  /** active section id for tools with tabs (hybrid tools) */
  section?: string;
}

export type Category =
  | 'craft'
  | 'text'
  | 'data'
  | 'developer'
  | 'image'
  | 'design'
  | 'pdf'
  | 'media'
  | 'security'
  | 'math'
  | 'finance'
  | 'daily'
  | 'system';

/**
 * 'native' = needs the Rust backend and a client on this PC (blocked for LAN devices).
 * 'secureContext' = needs WebCrypto (crypto.subtle), which plain-http LAN pages don't get.
 */
export type Capability = 'webcodecs' | 'sharedArrayBuffer' | 'displayMedia' | 'camera' | 'mic' | 'clipboardRead' | 'native' | 'secureContext';

export interface DetectInput {
  text?: string;
  files?: File[];
}

/** A tab inside a hybrid tool; each one is searchable and deep-linkable (/t/<tool>/<section>). */
export interface ToolSection {
  id: string;
  name: L10n;
  keywords?: string[];
  detect?: (input: DetectInput) => number;
}

export interface ToolManifest {
  id: string;
  category: Category;
  icon: LucideIcon;
  name: L10n;
  desc: L10n;
  keywords?: string[];
  inputs: Port[];
  outputs: Port[];
  sections?: ToolSection[];
  /** 0..1 confidence that this tool fits a pasted/dropped input */
  detect?: (input: DetectInput) => number;
  requires?: Capability[];
  load: () => Promise<{ default: ComponentType<ToolProps> }>;
}

export const defineTool = (m: ToolManifest) => m;
