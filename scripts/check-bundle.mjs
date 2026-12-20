// Fail if the startup bundle (the shell every page loads) grows past the budget.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 160;
const entry = readdirSync('dist/assets').find((f) => /^index-.*\.js$/.test(f));
if (!entry) throw new Error('no entry chunk in dist/assets');
const kb = gzipSync(readFileSync(`dist/assets/${entry}`)).length / 1024;
console.log(`shell ${entry}: ${kb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB)`);
if (kb > BUDGET_KB) process.exit(1);
