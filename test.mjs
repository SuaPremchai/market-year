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

const {validateOR,fetchOR}=await import('./assets/or-fuel-live.mjs');
const orNow=new Date('2026-12-18T00:00:00Z');
const validOR={schema:1,source:'https://orapiweb.pttor.com/oilservice/OilPrice.asmx',unit:'THB/L',scope:'Bangkok',checkedAt:'2026-12-18T05:05:00+07:00',effectiveAt:'2026-12-12T05:00:00+07:00',prices:{diesel:38.64,g95:38.19,g91:37.82,e20:29.60},previousDate:'2026-12-17',previous:null};
assert.equal(validateOR(validOR,orNow),validOR);
for(const change of [
  d=>d.prices.e20=0,d=>d.prices.g95=null,d=>delete d.prices.diesel,
  d=>d.prices.g91='37.82',d=>d.source='https://example.com',
  d=>d.checkedAt='2026-12-19T05:05:00+07:00',d=>d.effectiveAt='2026-12-18T06:00:00+07:00',
  d=>d.checkedAt='2026-11-31T05:05:00+07:00',d=>d.previousDate='2026-12-16',
  d=>d.previous={effectiveAt:'2026-12-18T00:00:00+07:00',prices:d.prices}
]){
  const bad=structuredClone(validOR);change(bad);
  assert.throws(()=>validateOR(bad,orNow));
}
await assert.rejects(()=>fetchOR('/unavailable',async()=>({ok:false})));
console.log('PASS: automatic OR data validation and unavailable-price fallback');

const {LIMIT,DEFAULTS,normalizeSymbol,restore,validSymbol}=await import('./assets/stocks.mjs');
assert.equal(LIMIT,15);
assert.deepEqual(restore(null),{symbols:DEFAULTS,active:DEFAULTS[0]});
assert.equal(normalizeSymbol('NASDAQ',' aapl '),'NASDAQ:AAPL');
assert.equal(normalizeSymbol('NYSE','brk.b'),'NYSE:BRK.B');
for(const v of ['NYSE:<img>','NASDAQ:','NASDAQ:A A','OTHER:MU','NASDAQ:MU?x=1','NASDAQ:MU/ANT','NASDAQ:123','NASDAQ:ABCDEFGHIJKLM'])assert.equal(validSymbol(v),false);
assert.deepEqual(restore(JSON.stringify({symbols:['NASDAQ:MU','NASDAQ:MU','invalid','NYSE:KO'],active:'invalid'})),{symbols:['NASDAQ:MU','NYSE:KO'],active:'NASDAQ:MU'});
assert.deepEqual(restore('{"symbols":[],"active":null}'),{symbols:[],active:null});
assert.equal(restore(JSON.stringify({symbols:Array.from({length:20},(_,i)=>'NASDAQ:A'+i)})).symbols.length,15);
console.log('PASS: watchlist defaults, limits, normalization, deduplication and saved state');

const {moveStock}=await import('./assets/stocks.mjs');
const list=['NASDAQ:MU','NASDAQ:ANT','NYSE:KO'];
assert.deepEqual(moveStock(list,0,2),['NASDAQ:ANT','NYSE:KO','NASDAQ:MU']);
assert.deepEqual(moveStock(list,2,0),['NYSE:KO','NASDAQ:MU','NASDAQ:ANT']);
assert.deepEqual(list,['NASDAQ:MU','NASDAQ:ANT','NYSE:KO']);
for(const [from,to] of [[-1,0],[0,3],[1,1],[1.5,0]])assert.equal(moveStock(list,from,to),list);
console.log('PASS: watchlist ordering moves without changing membership');

const {watchlistFromURL,watchlistURL}=await import('./assets/stocks.mjs');
const base='https://example.org/market-year/?v=old#daily';
assert.equal(watchlistFromURL(base),null);
const share=watchlistURL(base,['NASDAQ:ANT','NYSE:KO'],'NYSE:KO',true);
assert.deepEqual(watchlistFromURL(share),{symbols:['NASDAQ:ANT','NYSE:KO'],active:'NYSE:KO'});
assert.equal(new URL(share).hash,'#stocks');
assert.equal(new URL(share).searchParams.get('v'),'old');
assert.deepEqual(watchlistFromURL(watchlistURL(base,[],null)),{symbols:[],active:null});
for(const value of ['NYSE:KO,NYSE:KO','NASDAQ:<script>','NASDAQ:','bad'])assert.equal(watchlistFromURL('https://example.org/?wl='+encodeURIComponent(value)),null);
assert.equal(watchlistFromURL('https://example.org/?wl='+encodeURIComponent(Array.from({length:16},(_,i)=>'NASDAQ:A'+i).join(','))),null);
assert.deepEqual(watchlistFromURL('https://example.org/?wl=NASDAQ%3AMU&sel=NYSE%3AKO'),{symbols:['NASDAQ:MU'],active:'NASDAQ:MU'});
console.log('PASS: portable watchlist link round-trip, empty list and malformed input');

const {validateGold,priorGoldDate}=await import('./assets/gold-live.mjs');
const date='2026-12-18', time='09:51', round=8, canonical='https://goldprice88.com/gold-2026-12-18', sourceURL='https://classic.goldtraders.or.th/UpdatePriceList.aspx';
const goldFixture={status:'ok',source:{url:sourceURL},date_iso:date,updated_at:date+'T'+time+':00+07:00',time,round,bar:{buy:59300,sell:59500},stats:{close:59500,updates:round,previous_close:59400},canonical_url:canonical,retrieval:{state:'current_verified_announcement',facts:{gold_purity_percent:96.5,unit:'THB per one baht-weight',gold_bar_buy:59300,gold_bar_sell:59500},citation:{source_date_iso:date,source_time_bangkok:time,announcement_round:round,snapshot_id:date+'-r'+round,source_url:sourceURL,canonical_daily_record:canonical}}};
const goldNow=new Date('2026-12-18T03:00:00Z');
assert.equal(priorGoldDate('2027-01-01'),'2026-12-31');
assert.equal(validateGold(goldFixture,goldNow).sell,59500);
for(const change of [x=>x.status='error',x=>x.bar.buy=0,x=>x.bar.sell='59500',x=>x.retrieval.facts.gold_purity_percent=99.99,x=>x.updated_at='2026-12-19T09:51:00+07:00',x=>x.round=9,x=>x.canonical_url='https://evil.example/',x=>x.retrieval.citation.source_date_iso='2026-12-17']){
 const bad=structuredClone(goldFixture);change(bad);assert.throws(()=>validateGold(bad,goldNow));
}
assert.throws(()=>validateGold(goldFixture,goldNow,'2026-12-17'));
console.log('PASS: live gold quote timestamp, price, source, provenance and wrong-date rejection');

const manifest=JSON.parse(readFileSync('manifest.webmanifest','utf8'));
assert.equal(manifest.name,'Market'); assert.equal(manifest.short_name,'Market');
assert.equal(manifest.display,'standalone'); assert.equal(manifest.scope,'./'); assert.equal(manifest.start_url,'./');
assert.match(html,/<meta name="apple-mobile-web-app-title" content="Market">/);
assert.match(html,/<link rel="apple-touch-icon" sizes="180x180" href="\.\/assets\/market-icon-180\.png">/);
assert.match(html,/<link rel="manifest" href="\.\/manifest\.webmanifest">/);
for(const size of [180,192,512]){
  const png=readFileSync('assets/market-icon-'+size+'.png');
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
}
for(const icon of manifest.icons)assert.equal(readFileSync(icon.src).readUInt32BE(16),Number(icon.sizes.split('x')[0]));
console.log('PASS: Market Home Screen manifest, Apple title and valid PNG sizes');
const {initialWatchlist}=await import('./assets/stocks.mjs');
const newer={symbols:['NASDAQ:AAPL','NASDAQ:MU'],active:'NASDAQ:AAPL'};
assert.deepEqual(initialWatchlist(JSON.stringify(newer),share),{current:newer,importBackup:false,offerRestore:true});
assert.deepEqual(initialWatchlist(null,share),{current:watchlistFromURL(share),importBackup:true,offerRestore:false});
assert.deepEqual(initialWatchlist('{"symbols":[],"active":null}',share),{current:{symbols:[],active:null},importBackup:false,offerRestore:true});
console.log('PASS: old backup URL cannot overwrite saved or intentionally empty watchlists');
