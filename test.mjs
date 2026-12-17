import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {groups, readGroup, monthView, change, chartPath} from './assets/prices.mjs';

function load(year, group) {
  return JSON.parse(readFileSync('data/'+year+'/'+group+'.json', 'utf8'));
}
for (const year of [2025,2026]) {
  const ids = new Set();
  for (const group of Object.keys(groups)) {
    const assets = readGroup(load(year,group), group, year);
    for (const {id,points} of assets) {
      ids.add(id);
      assert.equal(points.length, 6);
      assert.equal(new Set(points.map(p => p.date)).size, 6);
      assert.ok(points.every(p => p.date.startsWith(year+'-') && Number.isFinite(p.value)));
    }
  }
  assert.equal(ids.size, 8);
}
for (const mutate of [
  json => json.demo = false,
  json => json.series[0].id = 'ant',
  json => json.series[0].points[0].value = 0,
  json => json.series[0].points[0].date = '2026-02-30',
  json => json.series[0].points.reverse()
]) {
  const bad = load(2026,'gold');
  mutate(bad);
  assert.throws(() => readGroup(bad,'gold',2026));
}
const points = readGroup(load(2026,'gold'),'gold',2026).find(a => a.id === 'goldSell').points;
const picked = monthView(points,11,'2026-12-02');
assert.equal(picked.selected.value,48500);
assert.equal(picked.previous.value,48300);
assert.deepEqual(change(48500,48300), {state:'up',sign:'+',amount:200,percent:'0.41'});
assert.equal(change(1,2).state,'down');
assert.equal(change(2,2).state,'flat');
assert.equal(change(48300,undefined),null);
assert.equal(monthView(points,11).selected.value,49300);
assert.equal(monthView(points,10,'2026-12-02').selected,undefined);
assert.equal(monthView(points,10).visible.length,0);
const sparse = [points[0],points[1],points[4]];
assert.equal(chartPath(sparse,[[0,1],[2,3],[4,5]]),'M0 1 L2 3 M4 5');
assert.equal(monthView(sparse,11).previous.value,48500);
assert.equal(monthView([points[0]],11).previous,undefined);
console.log('PASS: six datasets, validation, previous observations, changes, gaps, single and empty months');
