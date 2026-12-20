export type IconNode = [string, Record<string, string | number>][];

export interface IconStyle {
  size: number;
  stroke: number;
  color: string;
}

const attrs = (o: Record<string, string | number>) =>
  Object.entries(o)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

export function toSvg(node: IconNode, s: IconStyle) {
  const inner = node.map(([tag, a]) => `<${tag} ${attrs(a)}/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s.size}" height="${s.size}" viewBox="0 0 24 24" fill="none" stroke="${s.color}" stroke-width="${s.stroke}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}

/** PascalCase → kebab-case, as used by lucide's file names and web components. */
export const kebab = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([a-zA-Z])(\d)/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase();

export const jsxUse = (name: string, s: IconStyle) =>
  `<${name} size={${s.size}} strokeWidth={${s.stroke}}${s.color !== 'currentColor' ? ` color="${s.color}"` : ''} />`;
