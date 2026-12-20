import { describe, expect, it } from 'vitest';
import { convertCase, splitWords } from './core';

describe('case-studio', () => {
  it('uses Turkish casing rules', () => {
    expect(convertCase('istanbul ılık', 'upper')).toBe('İSTANBUL ILIK');
    expect(convertCase('İSTANBUL IRMAK', 'lower')).toBe('istanbul ırmak');
    expect(convertCase('izmir ilçesi', 'title')).toBe('İzmir İlçesi');
    expect(convertCase('illinois', 'upper', 'en')).toBe('ILLINOIS');
  });

  it('splits identifiers', () => {
    expect(splitWords('parseHTTPResponse_v2-final')).toEqual(['parse', 'HTTP', 'Response', 'v2', 'final']);
  });

  it('converts identifier styles', () => {
    expect(convertCase('user id field', 'camel', 'en')).toBe('userIdField');
    expect(convertCase('userIdField', 'snake', 'en')).toBe('user_id_field');
    expect(convertCase('user_id_field', 'pascal', 'en')).toBe('UserIdField');
    expect(convertCase('userId', 'constant', 'en')).toBe('USER_ID');
  });

  it('makes ASCII slugs from Turkish', () => {
    expect(convertCase('Çığ Düştü! Şimdi Ne Olacak?', 'slug')).toBe('cig-dustu-simdi-ne-olacak');
  });

  it('sentence case', () => {
    expect(convertCase('MERHABA DÜNYA. NASILSIN? iyiyim', 'sentence')).toBe('Merhaba dünya. Nasılsın? İyiyim');
  });
});
