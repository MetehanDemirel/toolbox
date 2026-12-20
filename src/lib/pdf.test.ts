import { expect, it, vi } from 'vitest';

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '' }));
vi.mock('@/assets/fonts/NotoSans-Regular-tr.ttf?url', () => ({ default: '' }));
vi.mock('@/assets/fonts/NotoSans-Bold-tr.ttf?url', () => ({ default: '' }));
vi.stubGlobal('location', { origin: 'http://x' });

it('parses page ranges', async () => {
  const { parseRanges } = await import('./pdf');
  expect(parseRanges('1-3, 5, 9-', 10)).toEqual([0, 1, 2, 4, 8, 9]);
  expect(parseRanges('3,1,3, 40', 5)).toEqual([2, 0]);
  expect(parseRanges('-2', 5)).toEqual([0, 1]);
});
