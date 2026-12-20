/** Collapse whitespace and drop comments while leaving string literals and quoted identifiers intact. */
export function minifySql(sql: string): string {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === c && sql[j + 1] !== c)) j += sql[j] === c ? 2 : 1;
      out += sql.slice(i, j + 1);
      i = j + 1;
    } else if (c === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
    } else if (c === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end < 0 ? sql.length : end + 2;
    } else if (/\s/.test(c)) {
      while (i < sql.length && /\s/.test(sql[i])) i++;
      if (out && !/[\s(,]$/.test(out)) out += ' ';
    } else {
      if (/[),;]/.test(c) && out.endsWith(' ')) out = out.slice(0, -1);
      out += c;
      i++;
    }
  }
  return out.trim();
}
