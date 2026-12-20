import { describe, expect, it } from 'vitest';
import { inspectId, nanoid, ulid, uuidV4, uuidV7 } from './core';

describe('id-generator', () => {
  it('generates well-formed UUIDs', () => {
    expect(uuidV4()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(uuidV7()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('v7 and ULID embed and sort by time', () => {
    const t = Date.UTC(2027, 0, 1);
    const v7 = uuidV7(t);
    expect(inspectId(v7)).toMatchObject({ kind: 'uuid', version: 7, time: new Date(t) });
    const u = ulid(t);
    expect(u).toHaveLength(26);
    expect(inspectId(u)).toEqual({ kind: 'ulid', time: new Date(t) });
    expect(ulid(t) < ulid(t + 1000)).toBe(true);
  });

  it('nanoid respects size and alphabet', () => {
    const id = nanoid(12, 'abc');
    expect(id).toMatch(/^[abc]{12}$/);
    expect(nanoid()).toHaveLength(21);
  });

  it('inspects v1 and v4', () => {
    expect(inspectId('c232ab00-9414-11ec-b3c8-9f6bdeced846')).toMatchObject({ version: 1, time: new Date('2022-02-22T19:22:22.000Z') });
    expect(inspectId(uuidV4())).toMatchObject({ version: 4, variant: 'RFC 9562' });
    expect(inspectId('nope')).toBeNull();
  });
});
