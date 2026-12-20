import { describe, expect, it } from 'vitest';
import { styles } from './core';

const by = (id: string) => styles.find((s) => s.id === id)!.convert;

describe('fancy-text', () => {
  it('maps math alphabets including the letterlike exceptions', () => {
    expect(by('bold')('Ab1')).toBe('𝐀𝐛𝟏');
    expect(by('italic')('h')).toBe('ℎ');
    expect(by('double')('RZ')).toBe('ℝℤ');
    expect(by('script')('Be')).toBe('ℬℯ');
  });

  it('passes Turkish letters through', () => {
    expect(by('bold')('çay')).toBe('ç𝐚𝐲');
  });

  it('enclosed letters treat lowercase as uppercase where only caps exist', () => {
    expect(by('negSquared')('ab')).toBe(by('negSquared')('AB'));
    expect(by('circled')('a')).toBe('ⓐ');
  });

  it('flips and strikes', () => {
    expect(by('flip')('abc!')).toBe('¡ɔqɐ');
    expect(by('strike')('a b')).toBe('a̶ b̶');
  });
});
