// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { deckToPptx, makeSlide, newDeck, THEMES } from './deck';

test('pptx has one well-formed slide part per slide', () => {
  const d = newDeck(THEMES[1]);
  d.slides.push(makeSlide('two', d), makeSlide('section', d));
  d.slides[0].items[0].text = 'Ç & <özel> "karakter"';
  const files = unzipSync(deckToPptx(d));
  for (const n of [1, 2, 3, 4]) {
    const xml = strFromU8(files[`ppt/slides/slide${n}.xml`]);
    expect(new DOMParser().parseFromString(xml, 'application/xml').querySelector('parsererror')).toBeNull();
  }
  expect(strFromU8(files['ppt/slides/slide1.xml'])).toContain('Ç &amp; &lt;özel&gt; &quot;karakter&quot;');
  expect(strFromU8(files['ppt/presentation.xml'])).toContain('cx="18288000"');
  expect(Object.keys(files)).toContain('[Content_Types].xml');
});
