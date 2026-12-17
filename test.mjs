import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const {parseOfficialFuel} = await import('./assets/official-fuel.mjs');
const snapshot = JSON.parse(readFileSync('data/eppo-fuel-monthly.json', 'utf8'));
const official = parseOfficialFuel(snapshot);
assert.equal(official[2025].diesel.length, 12);
assert.deepEqual(official[2026].diesel.at(-1), [9,40.26]);
assert.deepEqual(official[2026].g91.at(-1), [9,38.94]);
for (const change of [
  s => { s.unit = 'USD'; },
  s => { s.years[2026].diesel.push([9, 4]); },
  s => { s.years[2026].g91[2][1] = 0; }
]) {
  const bad = structuredClone(snapshot);
  change(bad);
  assert.throws(() => parseOfficialFuel(bad));
}
console.log('PASS: official monthly fuel snapshot, boundaries, units and malformed rows');
const html = readFileSync('index.html','utf8');
assert.match(html, /www\.pttor\.com\/oil_price_board/);
assert.match(html, /nasdaq\.com\/market-activity\/stocks\/ant/);
assert.doesNotMatch(html, /demo|simulat|จำลอง|calendar-v1/i);
