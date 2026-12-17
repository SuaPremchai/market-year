import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const {parseOfficialFuel, dailyChange, isSnapshotToday, todayLabelLifetime} = await import('./assets/official-fuel.mjs');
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
const compared = (prior, current, value) => dailyChange('2026-12-17T09:30:00+07:00',prior,current,value);
assert.equal(compared('2026-12-16',58950,58900),50);
assert.equal(compared('2026-12-16',38.64,39.34),-0.70);
assert.equal(compared('2026-12-16',38.19,38.19),0);
assert.equal(compared('2026-12-15',58950,58900),null);
assert.equal(compared('2026-12-17',58950,58900),null);
for (const absent of [undefined,null,NaN,0,-1]) assert.equal(compared('2026-12-16',38.64,absent),null);
assert.equal(dailyChange('2027-01-01T01:00:00+07:00','2026-12-31',30.03,29.60),0.43);
console.log('PASS: previous calendar day, missing quotes and signed changes in satang');
const html = readFileSync('index.html','utf8');
assert.match(html, /www\.pttor\.com\/oil_price_board/);
assert.match(html, /nasdaq\.com\/market-activity\/stocks\/ant/);
assert.doesNotMatch(html, /demo|simulat|จำลอง|calendar-v1/i);

const {runs, monthlyChange, csv} = await import('./assets/history.mjs');
const {readAmount} = await import('./assets/calculator.mjs');
const sparse = [[1,31],[3,32],[4,32],[7,34]];
assert.deepEqual(runs(sparse),[[[1,31]], [[3,32],[4,32]], [[7,34]]]);
assert.equal(monthlyChange({2026:{diesel:sparse}},2026,'diesel',3),null);
assert.equal(monthlyChange({2026:{diesel:sparse}},2026,'diesel',4).direction,'flat');
assert.equal(monthlyChange(official,2025,'diesel',1),null);
assert.equal(monthlyChange(official,2026,'diesel',1).direction,'down');
assert.equal(monthlyChange(official,2026,'diesel',9).percent.toFixed(2),'7.10');
assert.equal(monthlyChange(official,2026,'diesel',10),null);
assert.equal(csv(official,2026,'diesel').split('\r\n').length,10);
assert.match(csv(official,2026,'diesel'),/2026-01,diesel,30\.069032/);
for (const input of ['','0','-1','1e3','Infinity','12,5','1.23456','10000000','<b>1']) {
  assert.equal(readAmount(input),null);
}
assert.equal(readAmount('1,000.50'),1000.5);
assert.equal(readAmount('0.25'),0.25);
console.log('PASS: gaps, adjacent month and year boundaries, CSV, calculator input');

const report = '2026-12-17T09:30:00+07:00';
assert.equal(isSnapshotToday(report,new Date('2026-12-16T16:59:59Z')),false);
assert.equal(isSnapshotToday(report,new Date('2026-12-16T17:00:00Z')),true);
assert.equal(isSnapshotToday(report,new Date('2026-12-17T16:59:59Z')),true);
assert.equal(isSnapshotToday(report,new Date('2026-12-17T17:00:00Z')),false);
console.log('PASS: Today follows midnight in Bangkok, including stale snapshots');
assert.equal(todayLabelLifetime(report,new Date('2026-12-17T16:59:59.999Z')),1);
assert.equal(todayLabelLifetime(report,new Date('2026-12-17T17:00:00Z')),0);
assert.equal(todayLabelLifetime(report,new Date('2026-12-16T17:00:00Z')),86400000);
