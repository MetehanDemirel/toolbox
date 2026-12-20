/** Smallest CSS-safe data URI for an SVG (URL-encoding only what must be encoded). */
export function svgDataUri(svg: string) {
  const s = svg.replace(/"/g, "'").replace(/\s+/g, ' ').trim();
  return `data:image/svg+xml,${s.replace(/[\r\n%#()<>?[\\\]^`{|}]/g, encodeURIComponent)}`;
}

const ATTR_MAP: Record<string, string> = { class: 'className', for: 'htmlFor', 'xlink:href': 'xlinkHref', 'xml:space': 'xmlSpace' };

/** SVG markup → a React component (camelCased attributes, style strings to objects). */
export function toJsx(svg: string, name = 'Icon') {
  const body = svg
    .replace(/<\?xml[^>]*>|<!--[\s\S]*?-->/g, '')
    .replace(/\s([a-z]+(?::[a-z]+)?(?:-[a-z]+)*)=/gi, (m, a: string) => {
      if (a.startsWith('data-') || a.startsWith('aria-')) return m;
      return ` ${ATTR_MAP[a] ?? a.replace(/[-:]([a-z])/g, (_, c: string) => c.toUpperCase())}=`;
    })
    .replace(/style="([^"]*)"/g, (_, css: string) => {
      const obj = css
        .split(';')
        .filter((d) => d.includes(':'))
        .map((d) => {
          const [k, ...v] = d.split(':');
          return `${k.trim().replace(/-([a-z])/g, (_x, c: string) => c.toUpperCase())}: '${v.join(':').trim()}'`;
        })
        .join(', ');
      return `style={{ ${obj} }}`;
    })
    .replace(/<svg\b/, '<svg {...props}')
    .trim();
  return `import type { SVGProps } from 'react';\n\nexport function ${name}(props: SVGProps<SVGSVGElement>) {\n  return (\n    ${body.replace(/\n/g, '\n    ')}\n  );\n}\n`;
}
