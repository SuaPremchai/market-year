import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync('index.html','utf8');
const nodes=Object.fromEntries(['year','series','cards','chart','rows','status'].map(k=>[k,{value:k==='year'?'2569':'',innerHTML:'',replaceChildren(){this.innerHTML=''}}]));
const seen=[];
for(const year of [2025,2026]) {
 const ids=[];
 for(const group of ['gold','fuel','stocks']){
  const json=JSON.parse(readFileSync('data/'+year+'/'+group+'.json','utf8'));
  assert.equal(json.year,year);assert.equal(json.demo,true);
  for(const {id,points} of json.series){
   ids.push(id);assert.equal(points.length,6);
   assert.equal(new Set(points.map(p=>p.date)).size,6);
   assert.ok(points.every(p=>p.date.startsWith(year+'-')&&Number.isFinite(p.value)));
  }
 }
 assert.equal(new Set(ids).size,8);
}
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],{
 document:{getElementById:id=>nodes[id]},
 Option:function(label,id){this.value=id},
 fetch:async url=>{seen.push(url);return {ok:true,json:async()=>JSON.parse(readFileSync(url,'utf8'))}}
});
await new Promise(resolve=>setImmediate(resolve));
assert.ok(nodes.cards.innerHTML.includes('value up')&&nodes.cards.innerHTML.includes('value down')&&nodes.cards.innerHTML.includes('value flat'));
assert.match(nodes.rows.innerHTML,/49,300/);
nodes.year.value='2568';await nodes.year.onchange();assert.match(nodes.rows.innerHTML,/47,100/);
nodes.series.value='ant';nodes.series.onchange();assert.match(nodes.rows.innerHTML,/99.00 USD/);
assert.equal(seen.length,6);
console.log('PASS: six data files, color states, year and series selectors');
