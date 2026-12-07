import { runConformance } from '../src/engine/conformance.ts';

const r = runConformance();
const pad = (s: string, n: number) => s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n);

console.log();
for (const c of r.results) {
  console.log(`  ${c.passed ? '✓' : '✗'} ${pad(c.klass, 30)} ${pad(c.what, 62)} ${c.mode === 'allow' ? 'allowed' : c.got[0] ?? '—'}`);
  if (!c.passed) console.log(`      expected ${c.expect}, got ${c.got.join(', ') || 'no refusal'}`);
}
console.log(`\n  ${r.passed} passed · ${r.failed} failed · ${r.ms.toFixed(0)}ms`);
console.log(`  ${r.leaked} rows leaked by a refusal · ${r.committed} committed by the cases meant to be allowed\n`);
process.exit(r.failed ? 1 : 0);
