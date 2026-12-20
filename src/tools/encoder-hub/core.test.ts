import { describe, expect, it } from 'vitest';
import {
  b64DecodeText,
  b64EncodeText,
  base64ToBytes,
  binaryToText,
  buildQuery,
  hexToText,
  htmlEncode,
  looksLikeBase64,
  parseUrl,
  sniffMime,
  textToBinary,
  textToHex,
  unicodeEscape,
  unicodeUnescape,
  urlDecode,
  urlEncode,
} from './core';

describe('encoder-hub', () => {
  it('base64 round-trips UTF-8 and url-safe', () => {
    expect(b64EncodeText('Merhaba dünya')).toBe('TWVyaGFiYSBkw7xueWE=');
    expect(b64DecodeText('TWVyaGFiYSBkw7xueWE=')).toBe('Merhaba dünya');
    expect(b64EncodeText('??>', true)).toBe('Pz8-');
    expect(b64DecodeText('Pz8-')).toBe('??>');
    expect(looksLikeBase64('TWVyaGFiYSBkw7xueWE=')).toBe(true);
    expect(looksLikeBase64('hello world')).toBe(false);
  });

  it('sniffs mime of decoded data', () => {
    expect(sniffMime(base64ToBytes('iVBORw0KGgo='))?.ext).toBe('png');
    expect(sniffMime(base64ToBytes('data:application/pdf;base64,JVBERi0x'))?.ext).toBe('pdf');
  });

  it('url', () => {
    expect(urlEncode('a b&ç', 'component')).toBe('a%20b%26%C3%A7');
    expect(urlEncode('a b', 'form')).toBe('a+b');
    expect(urlDecode('a+b%26%C3%A7')).toBe('a b&ç');
    const p = parseUrl('https://ex.com:8080/yol/ş?q=çay&n=1#top')!;
    expect(p.params).toEqual([
      ['q', 'çay'],
      ['n', '1'],
    ]);
    expect(p.parts.find(([k]) => k === 'path')?.[1]).toBe('/yol/ş');
    expect(parseUrl('a=1&b=2')?.params).toHaveLength(2);
    expect(buildQuery([['q', 'a b'], ['', 'x']])).toBe('q=a+b');
  });

  it('html, hex, binary, unicode escapes', () => {
    expect(htmlEncode('<a href="x">Ç & ₺</a>', false)).toBe('&lt;a href=&quot;x&quot;&gt;Ç &amp; ₺&lt;/a&gt;');
    expect(htmlEncode('Ç', true)).toBe('&#199;');
    expect(textToHex('Aç')).toBe('41 c3 a7');
    expect(hexToText('0x41 0xc3a7')).toBe('Aç');
    expect(() => hexToText('abc')).toThrow();
    expect(binaryToText(textToBinary('ğ'))).toBe('ğ');
    expect(unicodeEscape('aş😀')).toBe('a\\u015f\\u{1f600}');
    expect(unicodeUnescape('a\\u015f\\u{1f600}\\x41')).toBe('aş😀A');
  });
});
