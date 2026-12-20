import { describe, expect, it } from 'vitest';
import Deasciifier from 'turkish-deasciifier';
import { asciify, decodeBytes, detectEncodingIssue, fixEncoding, looksLikeWrongLayout, turkishToUs, usToTurkish } from './core';

describe('turkish-fixer', () => {
  it('maps wrong keyboard layout both ways', () => {
    // on Turkish-Q the comma key is "ö", so a typed "," becomes ö too: the mapping is key-for-key
    // Turkish-Q: "i" lives on the US ' key and "ı" on the US i key
    expect(usToTurkish("Bug]n hava g]zel ;eh'r .ok kalabalik")).toBe('Bugün hava güzel şehir çok kalabalık');
    expect(usToTurkish('Merhaba\\ ak;am di;ari .ikalim mi_')).toBe('Merhaba, akşam dışarı çıkalım mı?');
    expect(turkishToUs('ğüşiöç')).toBe("[];',.");
    expect(looksLikeWrongLayout('Bug]n hava g]zel ;ehir')).toBe(true);
    expect(looksLikeWrongLayout('normal bir cümle')).toBe(false);
  });

  it('asciifies', () => {
    expect(asciify('Işık Çiğdem Öğütücü')).toBe('Isik Cigdem Ogutucu');
  });

  it('restores diacritics', () => {
    expect(new Deasciifier().deasciify('Turkce karakter kullanmadan yazilmis cumle')).toBe('Türkçe karakter kullanmadan yazılmış cümle');
  });

  it('fixes mojibake', () => {
    expect(detectEncodingIssue('TÃ¼rkÃ§e')).toBe('utf8-as-latin1');
    expect(fixEncoding('TÃ¼rkÃ§e karakterler: ÅŸ Ä± ÄŸ')).toBe('Türkçe karakterler: ş ı ğ');
    expect(fixEncoding("Ýstanbul'da þiþ kebap")).toBe("İstanbul'da şiş kebap");
    expect(fixEncoding('temiz metin')).toBe('temiz metin');
  });

  it('decodes legacy Turkish files', () => {
    const cp1254 = new Uint8Array([0xdd, 0x73, 0x74, 0x61, 0x6e, 0x62, 0x75, 0x6c, 0x20, 0xfe]); // "İstanbul ş"
    expect(decodeBytes(cp1254.buffer)).toEqual({ text: 'İstanbul ş', encoding: 'windows-1254' });
  });
});
