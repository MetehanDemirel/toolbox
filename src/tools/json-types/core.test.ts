import { describe, expect, it } from 'vitest';
import { generate, infer, merge } from './core';

const sample = {
  id: 1,
  name: 'Ayşe',
  email: 'ayse@ornek.com',
  score: 9.5,
  tags: ['a', 'b'],
  address: { city: 'İzmir', zip: null },
  orders: [{ total: 10, note: 'x' }, { total: 12.5 }],
};

describe('json-types', () => {
  it('merges ints and floats, marks missing fields optional', () => {
    const t = infer(sample);
    if (t.kind !== 'object') throw new Error();
    const orders = t.fields.get('orders')!.type;
    if (orders.kind !== 'array' || orders.item.kind !== 'object') throw new Error();
    expect(orders.item.name).toBe('Order');
    expect(orders.item.fields.get('total')!.type.kind).toBe('float');
    expect(orders.item.fields.get('note')!.optional).toBe(true);
    expect(merge({ kind: 'null' }, { kind: 'int' })).toEqual({ kind: 'nullable', inner: { kind: 'int' } });
  });

  it('emits TypeScript', () => {
    const out = generate(sample, 'ts');
    expect(out).toContain('export interface Root {');
    expect(out).toContain('  tags: string[];');
    expect(out).toContain('  zip: null;');
    expect(out).toContain('export interface Order {\n  total: number;\n  note?: string;\n}');
  });

  it('emits Go with json tags and pointers for optional', () => {
    const out = generate(sample, 'go');
    expect(out).toContain('Id int64 `json:"id"`');
    expect(out).toContain('Note *string `json:"note,omitempty"`');
  });

  it('emits Rust with serde', () => {
    const out = generate({ userName: 'x', type: 1 }, 'rust');
    expect(out).toContain('#[serde(rename = "userName")]\n    pub user_name: String,');
    expect(out).toContain('pub r#type: i64,');
  });

  it('emits JSON Schema with formats and required', () => {
    const s = JSON.parse(generate(sample, 'schema'));
    expect(s.properties.email).toEqual({ type: 'string', format: 'email' });
    expect(s.required).toContain('orders');
    expect(s.properties.orders.items.required).toEqual(['total']);
  });

  it('handles a top-level array', () => {
    expect(generate([{ a: 1 }, { a: 2, b: true }], 'ts', 'Items')).toContain('export type Items = Item[];');
  });
});
