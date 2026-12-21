// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { docxToHtml, htmlToDocx } from './docx';

test('round-trips headings, formatting, lists, tables and links', () => {
  const html =
    '<h1>Başlık</h1><p style="text-align:center">Merhaba <b>kalın</b> <i>eğik</i> <u>altı</u> <a href="https://x.test">link</a></p>' +
    '<ul><li>bir</li><li>iki</li></ul><ol><li>first</li></ol><table><tr><td>a</td><td>b</td></tr></table>';
  const bytes = htmlToDocx(html);
  const files = unzipSync(bytes);
  expect(Object.keys(files)).toContain('word/document.xml');
  expect(strFromU8(files['word/document.xml'])).toContain('Heading1');
  const back = docxToHtml(bytes);
  expect(back).toContain('<h1>Başlık</h1>');
  expect(back).toContain('<b>kalın</b>');
  expect(back).toContain('<i>eğik</i>');
  expect(back).toContain('text-align:center');
  expect(back).toMatch(/<ul><li>bir<\/li><li>iki<\/li><\/ul>/);
  expect(back).toMatch(/<ol><li>first<\/li><\/ol>/);
  expect(back).toContain('<a href="https://x.test">');
  expect(back).toContain('<table><tr><td><p>a</p></td>');
});
