import { describe, expect, it } from 'vitest';
import { rankTools } from './rank';
import type { ToolManifest } from '@/lib/types';

const t = (id: string) => ({ id }) as ToolManifest;

describe('rankTools', () => {
  it('puts used tools first, then popular, then original order', () => {
    const list = [t('zzz'), t('aaa'), t('json-studio'), t('regex-lab')];
    expect(rankTools(list, {}).map((x) => x.id)).toEqual(['json-studio', 'regex-lab', 'zzz', 'aaa']);
    expect(rankTools(list, { aaa: 3, 'regex-lab': 1 }).map((x) => x.id)).toEqual(['aaa', 'regex-lab', 'json-studio', 'zzz']);
  });
});
