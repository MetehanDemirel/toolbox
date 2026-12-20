import { expect, it } from 'vitest';
import { svgDataUri, toJsx } from './core';

it('builds data URIs and JSX', () => {
  expect(svgDataUri('<svg fill="#f00"/>')).toBe("data:image/svg+xml,%3Csvg fill='%23f00'/%3E");
  const jsx = toJsx('<svg stroke-width="2" class="a" style="fill-opacity: .5"><path xlink:href="#x"/></svg>');
  expect(jsx).toContain('<svg {...props} strokeWidth="2" className="a" style={{ fillOpacity: \'.5\' }}>');
  expect(jsx).toContain('xlinkHref="#x"');
});
