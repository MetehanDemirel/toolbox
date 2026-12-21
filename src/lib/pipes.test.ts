import { expect, test } from 'vitest';
import { detectTools } from './pipes';
const samples: Record<string, string> = {
  json: '{"a":1,"b":[1,2]}',
  url: 'https://example.com/a?b=1',
  jwt: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
  color: '#ff8800',
  cron: '*/5 * * * *',
  b64: 'SGVsbG8gd29ybGQgdGhpcyBpcyBiYXNlNjQ=',
  iban: 'TR33 0006 1005 1978 6457 8413 26',
  sentence: 'Merhaba dünya, bugün hava çok güzel ve ben dışarı çıkıyorum.',
  number: '1234.56',
  csv: 'a,b,c\n1,2,3\n4,5,6',
  md: '# Title\n\n- item\n- item2\n\n**bold**',
  epoch: '1700000000',
  uuid: '550e8400-e29b-41d4-a716-446655440000',
  tckn: '10000000146',
  hash: 'd41d8cd98f00b204e9800998ecf8427e',
  html: '<div class="a"><p>hi</p></div>',
  sql: 'SELECT * FROM users WHERE id = 1',
  email: 'ali@example.com',
  ip: '192.168.1.10',
  yaml: 'name: x\nlist:\n  - a\n  - b',
  regex: '/^\d+$/g',
  code: 'function add(a, b) {\n  return a + b;\n}',
};
// smart paste must send each kind of text to the right tool first
const expected: Record<string, string> = {
  json: 'json-studio', url: 'encoder-hub', jwt: 'jwt-decoder', color: 'color-toolkit', cron: 'cron-explainer',
  b64: 'encoder-hub', csv: 'data-converter', epoch: 'epoch-converter', uuid: 'id-generator', hash: 'hash-checksum',
  html: 'data-converter', sql: 'sql-playground', ip: 'network-tools', regex: 'regex-lab', code: 'code-editor',
};
test.each(Object.entries(expected))('%s → %s', (k, id) => {
  expect(detectTools({ text: samples[k] }, 1)[0]?.tool.id).toBe(id);
});
