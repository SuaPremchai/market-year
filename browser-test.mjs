import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import assert from 'node:assert/strict';

const fixture=String.raw`<!doctype html><main id="result">WAITING</main>
<script>
(async()=>{
const until=async(fn)=>{for(let n=0;n<120;n++){const r=fn();if(r)return r;await new Promise(r=>setTimeout(r,50));}throw Error('Timed out '+fn);};
const check=(x,msg)=>{if(!x)throw Error(msg);};
for(const width of [390,1280]){
  localStorage.removeItem('market-year-language');
  localStorage.removeItem('market-year-stock-watchlist-v1');
  localStorage.setItem('market-year-theme','light');
  const frame=document.createElement('iframe');
  frame.width=width;frame.height=920;frame.src='/index.html?fail=1';document.body.append(frame);
  const find=s=>frame.contentDocument?.querySelector(s);
  const select=(s,v)=>{
    const field=find(s);field.value=v;
    field.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));
  };
  await until(()=>find('#official-retry')?.hidden===false);
  await until(()=>find('#fuel-live-status')?.textContent.includes('ตรวจ OR ไม่สำเร็จ'));
  await until(()=>find('#gold-live-status')?.textContent.includes('ตรวจราคาทองไม่สำเร็จ'));
  check(find('main > section')?.id==='daily','daily snapshot must be first');
  check([...frame.contentDocument.querySelectorAll('.daily-quotes .quote')].map(el=>el.textContent).join('|')==='58,950|59,150|38.64|38.19|37.82|29.60','verified daily data on initial view');
  check(find('#gold-previous-date').textContent.includes('16 ธ.ค. 2569') && find('#fuel-previous-date').textContent.includes('17 ธ.ค. 2569'),'independent prior dates');
  check(find('#snapshot-gold-date').dateTime==='2026-12-17T09:30:00+07:00' && find('#snapshot-fuel-date').dateTime==='2026-12-18T08:14:00+07:00','independent report times');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  for(const asset of ['gold','fuel']){
    const period=find('#'+asset+'-period');
    const isToday=false;
    check(period.dataset.today===String(isToday) && period.textContent===(isToday?'วันนี้':'รายวัน'),'Thai independent daily period');
  }
  check(find('#monthly-period').textContent==='รายเดือน','monthly section marker');
  check(getComputedStyle(find('.quote')).fontWeight>=650,'quote has visual priority');
  const dailyChanges=()=>[...frame.contentDocument.querySelectorAll('.daily-quotes small')].map(el=>el.firstChild.textContent);
  check(dailyChanges().join('|')==='เพิ่มขึ้น +50|เพิ่มขึ้น +50|คงที่ 0.00|คงที่ 0.00|คงที่ 0.00|คงที่ 0.00','Thai close-to-snapshot changes');
  if(width===390) {
    const panel=find('#monthly').getBoundingClientRect(), viewport=frame.contentWindow.innerHeight;
    check(panel.top>=viewport-1 && find('.fuel .snapshot-meta').getBoundingClientRect().bottom<viewport,
      'mobile first screen is reserved for daily prices and timestamps');
    check(find('#jump-monthly').getBoundingClientRect().bottom<=viewport,'link to monthly prices in first screen');
  }
  check(find('#snapshot-gold-time').dateTime==='2026-12-17T09:28:00+07:00','gold announced time, not report time');
  check(find('#snapshot-fuel-time').dateTime==='2026-12-12T05:00:00+07:00','OR effective day, not report day');
  check(!find('#official-status strong') && find('#official-table').hidden,'Failure must not show any price');
  const input=(s,v)=>{
    const el=find(s);
    el.value=v;
    el.dispatchEvent(new frame.contentWindow.Event('input',{bubbles:true}));
  };
  find('#open-calculator').click();
  check(find('#calc-date').textContent===find('#snapshot-fuel-date').textContent,'fuel calculation uses fuel timestamp');
  check(find('#calc').open && find('#result b').textContent.includes('1,545.60'),'40 litres of B7 from daily snapshot while EPPO is offline');
  select('#calc-grade','e20');
  check(find('#result b').textContent.includes('1,184.00'),'E20 cost');
  find('#reverse').click();
  input('#amount','1,480');
  check(find('#result b').textContent.includes('50.00'),'budget to litres');
  input('#amount','-1');
  check(!find('#result b') && find('#amount').getAttribute('aria-invalid')==='true','invalid amount');
  find('#calc-gold').click();
  check(find('#calc-date').textContent===find('#snapshot-gold-date').textContent,'gold calculation uses gold timestamp');
  find('#presets button').click();
  check(find('#result').textContent.includes('14,737.50') && find('#result').textContent.includes('14,787.50'),'quarter baht gold');
  check(find('#presets [aria-pressed=true]')?.value==='0.25','selected gold preset');
  find('#close-calc').click();
  find('#official-retry').click();
  await until(()=>find('#official-status strong'));
  check(find('#official-status strong').textContent==='40.26','EPPO September B7');
  check(find('#official-rows').children.length===9 && find('#official-chart svg'),'EPPO nine months; no invented months');
  check(find('#official-status').textContent.includes('+2.67 (+7.10%)'),'September change');
  check(find('.primary-line').querySelectorAll('circle').length===9,'no invented monthly points');
  find('#compare').click();
  check(find('.secondary').querySelectorAll('circle').length===12,'overlay second year');
  const series=find('#plot-image svg');
  find('#cursor').focus();
  input('#cursor',10);
  check(!find('#official-status strong') && !find('.primary-line .chosen') &&
    find('#official-status').textContent.includes('ไม่มีข้อมูล'),'October gap remains empty');
  input('#cursor',4);
  check(find('#official-status strong').textContent==='44.13','select April');
  check(series===find('#plot-image svg') && find('#cursor')===frame.contentDocument.activeElement,'scrubbing retains graph and keyboard focus');
  check(find('.primary-line .chosen')?.dataset.month==='4' && find('.secondary .chosen')?.dataset.month==='4' &&
    find('[data-tick].active')?.dataset.tick==='4' && find('#cursor').getAttribute('aria-valuetext').includes('44.13'),'both markers, axis and spoken price follow selection');
  find('[data-grade=e20]').click();
  check(find('#official-product').value==='e20' && find('#official-status strong').textContent==='36.68','select grade from comparison');
  input('#cursor',9);
  select('#official-product','g91');
  check(find('#official-status strong').textContent==='38.94','EPPO September gasohol 91');
  select('#official-year','2025');
  check(find('#official-rows').children.length===12,'EPPO 2025 months');
  find('#official-table summary').click();
  check(find('#official-table').open,'accessible data table');
  find('#en').click();
  await until(()=>find('#daily-snapshot-title').textContent==='Daily gold and fuel prices');
  check(find('#monthly-period').textContent==='Monthly' &&
    find('#daily-period').textContent==='Daily' && ['Today','Daily'].includes(find('#gold-period').textContent) && ['Today','Daily'].includes(find('#fuel-period').textContent),'English period labels');
  check(dailyChanges()[1]==='Up +50' && dailyChanges()[2]==='Flat 0.00','English daily changes');
  const previousGold=find('.gold').dataset.previousDate;
  find('.gold').dataset.previousDate='2026-12-15';
  find('#th').click();
  check(find('.gold .daily-quotes small')===null && find('.fuel .daily-quotes small')?.textContent.includes('คงที่'),'stale gold prior cannot remove valid fuel comparison');
  find('.gold').dataset.previousDate=previousGold;
  find('#en').click();
  const diesel=find('#snapshot-diesel').nextElementSibling;
  diesel.dataset.previous='39.34';
  find('#th').click();
  check(diesel.querySelector('.down')?.textContent.includes('ลดลง −0.70'),'negative change with label and sign');
  delete diesel.dataset.previous;
  find('#en').click();
  check(dailyChanges()[2]==='No prior price','a missing comparison is not a flat price');
  diesel.dataset.previous='38.64';
  find('#en').click();
  check(find('#official-year').value==='2025' && find('#official-product').value==='g91','language keeps filters');
  check(find('#cursor').value==='9' && find('#compare').checked,'language keeps month and comparison');
  check(find('#csv').download==='eppo-g91-2025.csv','download reflects selected series');
  find('#theme').click();
  check(frame.contentDocument.documentElement.dataset.theme==='dark','dark theme');
  find('#theme').click();
  await until(()=>find('#stock-list li'));
  check(find('#stocks-count').textContent==='2 / 15','initial MU and ANT watchlist');
  check(find('[data-stock="NASDAQ:MU"]').getAttribute('aria-pressed')==='true','initial chart');
  const stockOrder=()=>[...frame.contentDocument.querySelectorAll('[data-stock-item]')].map(el=>el.dataset.stockItem).join('|');
  const key=(symbol,key)=>find('[data-handle="'+symbol+'"]').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  key('NASDAQ:ANT','ArrowLeft');
  check(stockOrder()==='NASDAQ:ANT|NASDAQ:MU','keyboard reorder');
  check(find('#stock-chart-title').textContent==='NASDAQ:MU','reordering keeps active chart');
  check(JSON.parse(localStorage.getItem('market-year-stock-watchlist-v1')).symbols.join('|')===stockOrder(),'ordered watchlist persisted');
  check(find('[data-handle="NASDAQ:ANT"]')===frame.contentDocument.activeElement,'keyboard focus follows handle');
  find('#stock-list').scrollIntoView({behavior:'instant',block:'center'});
  const drag=(from,to,cancel=false)=>{
    const source=find('[data-handle="'+from+'"]'), target=find('[data-stock-item="'+to+'"]'), r=target.getBoundingClientRect(), q=source.getBoundingClientRect();
    const start={clientX:q.left+q.width/2,clientY:q.top+q.height/2};
    const end={clientX:r.left+r.width/2,clientY:r.top+r.height/2};
    const fire=(el,type,pos)=>el.dispatchEvent(new frame.contentWindow.PointerEvent(type,{bubbles:true,cancelable:true,pointerId:7,pointerType:width===390?'touch':'mouse',isPrimary:true,button:0,...pos}));
    check(frame.contentDocument.elementFromPoint(end.clientX,end.clientY)?.closest('[data-stock-item]')===target,'drop target in viewport');
    fire(source,'pointerdown',start);
    fire(find('#stock-list'),'pointermove',end);
    check(target.classList.contains('is-drop-target'),'drop target visual feedback');
    fire(find('#stock-list'),cancel?'pointercancel':'pointerup',end);
    check(!find('#stock-list').classList.contains('is-sorting'),'drag cleans up');
  };
  drag('NASDAQ:ANT','NASDAQ:MU',true);
  check(stockOrder()==='NASDAQ:ANT|NASDAQ:MU','cancel leaves order unchanged');
  drag('NASDAQ:ANT','NASDAQ:MU');
  check(stockOrder()==='NASDAQ:MU|NASDAQ:ANT','touch or pointer drag reorder');
  check(find('#stock-chart-title').textContent==='NASDAQ:MU','drag preserves chart');
  check(JSON.parse(localStorage.getItem('market-year-stock-watchlist-v1')).symbols.join('|')===stockOrder(),'drag order saved');
  find('#stock-restore-summary').click();
  input('#stock-restore-url',frame.contentWindow.location.origin+'/index.html?wl=NYSE%3AKO%2CNASDAQ%3AMU&sel=NYSE%3AKO');
  find('#stock-restore-button').click();
  check(stockOrder()==='NYSE:KO|NASDAQ:MU'&&find('#stock-chart-title').textContent==='NYSE:KO','restore link inside standalone web app');
  find('#stock-restore-summary').click();
  input('#stock-restore-url',frame.contentWindow.location.origin+'/index.html?wl=NASDAQ%3AMU%2CNASDAQ%3AANT&sel=NASDAQ%3AMU');
  find('#stock-restore-button').click();
  check(stockOrder()==='NASDAQ:MU|NASDAQ:ANT','restore defaults for other regression cases');

  check(!new URL(frame.contentWindow.location.href).searchParams.has('wl'),'ordinary saves do not leave a stale backup in the tab URL');

  find('[data-stock="NASDAQ:ANT"]').click();
  check(find('#stock-chart-title').textContent==='NASDAQ:ANT','select ANT chart');
  select('#stock-exchange','NYSE');
  input('#stock-symbol','ko');
  find('#stock-add').click();
  check(find('#stocks-count').textContent==='3 / 15' && find('#stock-chart-title').textContent==='NYSE:KO','add watchlist stock');
  input('#stock-symbol','KO');find('#stock-add').click();
  check(find('#stocks-count').textContent==='3 / 15' && find('#stock-status').textContent.includes('Already'),'no duplicates');
  for(let i=0;i<12;i++){input('#stock-symbol','T'+i);find('#stock-add').click();}
  check(find('#stocks-count').textContent==='15 / 15','15 stocks accepted');
  input('#stock-symbol','IBM');find('#stock-add').click();
  check(find('#stocks-count').textContent==='15 / 15' && find('#stock-status').textContent.includes('Maximum'),'16th stock refused');
  find('[data-stock="NYSE:KO"]').nextElementSibling.click();
  check(find('#stocks-count').textContent==='14 / 15' && !find('[data-stock="NYSE:KO"]'),'unstar');
  const state=JSON.parse(localStorage.getItem('market-year-stock-watchlist-v1'));
  check(state.symbols.length===14 && state.active==='NYSE:T11','watchlist persisted');
  find('#stocks').scrollIntoView();
  await until(()=>find('#stock-chart .tradingview-widget-container'));
  check(find('#stock-chart script').textContent.includes('NYSE:T11'),'only active chart configured');
  check(JSON.parse(find('#stock-tickers script').textContent).symbols.length===14,'ticker tape configured');
  check(JSON.parse(find('#stock-chart script').textContent).height===400 && JSON.parse(find('#stock-chart script').textContent).autosize===false,'explicit chart height');
  await until(()=>find('#stock-chart iframe'));
  check(find('#stock-chart iframe').getBoundingClientRect().height===400,'nonzero fixed chart iframe on both viewport sizes');
  const oldChartScript=find('#stock-chart script');
  oldChartScript.dispatchEvent(new frame.contentWindow.Event('error'));
  check(find('#stock-widget-status').dataset.state==='error','inline graph failure');
  find('#stock-chart-retry').click();
  await until(()=>find('#stock-chart iframe'));
  check(find('#stock-chart script')!==oldChartScript && find('#stock-chart-title').textContent==='NYSE:T11','retry rebuilds selected widget without deleting watchlist');
  check(find('#stocks-count').textContent==='14 / 15','retry preserves watchlist');

  find('#theme').click();
  await until(()=>JSON.parse(find('#stock-chart script').textContent).colorTheme==='dark');
  find('#theme').click();
  find('#th').click();
  await until(()=>find('#stocks-title').textContent==='หุ้นสหรัฐฯ');
  find('#en').click();
  await until(()=>find('#stocks-title').textContent==='US stocks');
  find('.source summary').click();
  await until(()=>find('.source iframe').src.includes('lang=en'));
  check(frame.contentDocument.documentElement.scrollWidth<=width,'horizontal overflow '+width);
  check(!/Simulated|ข้อมูลจำลอง/.test(frame.contentDocument.body.textContent),'production must not show demo');
  frame.remove();
}
for(const width of [390,1280]) {
  localStorage.setItem('market-year-language','th');
  const frame=document.createElement('iframe'); frame.width=width; frame.height=920;
  localStorage.setItem('market-year-stock-watchlist-v1',JSON.stringify({symbols:['NASDAQ:AAPL','NASDAQ:MU'],active:'NASDAQ:AAPL'}));
  frame.src='/index.html?or-live=1&wl=NYSE%3AKO%2CNASDAQ%3AMU&sel=NYSE%3AKO'; document.body.append(frame);
  const find=s=>frame.contentDocument?.querySelector(s);
  await until(()=>find('#fuel-live-status')?.textContent.includes('อัปเดตอัตโนมัติ')).catch(e=>{throw Error(e.message+' '+find('#fuel-live-status')?.textContent);});
  await until(()=>find('[data-stock-item]'));
  const prior=JSON.parse(localStorage.getItem('market-year-stock-watchlist-v1'));
  check(prior.symbols.length>0 && find('#stock-restore').open,'older tab or backup prompts before replacing newer saved list');
  check([...frame.contentDocument.querySelectorAll('[data-stock-item]')].map(x=>x.dataset.stockItem).join('|')===prior.symbols.join('|'),'older URL cannot replace stars');
  check(find('#stock-restore-url').value.includes('wl=')&&!new URL(frame.contentWindow.location.href).searchParams.has('wl'),'stale URL removed, explicit backup remains available');
  find('#stock-restore-button').click();
  await until(()=>find('[data-stock-item="NYSE:KO"]'));
  check([...frame.contentDocument.querySelectorAll('[data-stock-item]')].map(x=>x.dataset.stockItem).join('|')==='NYSE:KO|NASDAQ:MU' && find('#stock-chart-title').textContent==='NYSE:KO','explicit restore replaces order and selection');
  check(find('#snapshot-diesel').nextElementSibling.querySelector('.quote').textContent==='39.00','automatic OR price shown');
  check(find('#snapshot-diesel').nextElementSibling.querySelector('small').textContent.includes('+0.36'),'automatic prior-day comparison');
  check(find('#snapshot-gold-date').dateTime==='2026-12-17T09:30:00+07:00' && find('#snapshot-buy').nextElementSibling.querySelector('.quote').textContent==='58,950','OR update leaves gold untouched');
  check(find('#fuel-period').dataset.today==='true','automatic OR shows today only when checked today');
  find('#open-calculator').click();
  check(find('#result b').textContent.includes('1,560.00'),'calculator uses new OR price');
  check(find('#calc-date').textContent===find('#snapshot-fuel-date').textContent,'calculator uses new OR time');
  find('#close-calc').click();
  find('#en').click();
  check(find('#fuel-live-status').textContent.includes('Automatically updated'),'OR status translates');
  frame.remove();
}
for(const width of [390,1280]){
  localStorage.setItem('market-year-language','th');
  const frame=document.createElement('iframe');frame.width=width;frame.height=920;frame.src='/index.html?gold-live=1';document.body.append(frame);
  const find=s=>frame.contentDocument?.querySelector(s);
  await until(()=>find('#gold-live-status')?.textContent.includes('อัปเดตอัตโนมัติ'));
  await until(()=>find('#snapshot-buy').nextElementSibling.dataset.previous==='59000');
  check(find('#snapshot-buy').nextElementSibling.querySelector('.quote').textContent==='59,300'&&find('#snapshot-sell').nextElementSibling.querySelector('.quote').textContent==='59,500','live gold quotes');
  check(find('#snapshot-buy').nextElementSibling.querySelector('small').textContent.includes('+300'),'verified daily prior buy');
  check(find('#snapshot-sell').nextElementSibling.querySelector('small').textContent.includes('+300'),'verified daily prior sell');
  check(find('#snapshot-gold-time').dataset.issue==='8'&&find('#gold-period').dataset.today==='true','live gold time and round');
  check(find('#snapshot-diesel').nextElementSibling.querySelector('.quote').textContent==='38.64','gold update leaves oil unchanged');
  find('#open-calculator').click();find('#calc-gold').click();find('#presets button').click();
  check(find('#result').textContent.includes('14,825.00')&&find('#result').textContent.includes('14,875.00'),'calculator reads current gold');
  find('#close-calc').click(); find('#en').click();
  check(find('#gold-live-status').textContent.includes('Automatically updated')&&find('#snapshot-gold-source').textContent==='GoldPrice88','English and attribution');
  frame.remove();
}
document.querySelector('#result').textContent='PASS_BROWSER_390_1280';
})().catch(e=>document.querySelector('#result').textContent='FAIL_BROWSER '+e.message);
</script>`;
let fail=true;
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const path=url.pathname;
  if(path==='/browser-test'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fixture);return;}
  if(path==='/mock-gold-current'||path==='/mock-gold-daily'){
    const daily=path.endsWith('daily');
    if(!daily&&url.searchParams.get('ok')!=='1'){res.writeHead(503);res.end();return;}
    const bangkok=new Date(Date.now()+7*3600000-60000);
    const date=daily?url.searchParams.get('date'):bangkok.toISOString().slice(0,10);
    const time=daily?'16:00':bangkok.toISOString().slice(11,16);
    const buy=daily?59000:59300,sell=daily?59200:59500,round=8;
    const stamp=date+'T'+time+':00+07:00',canonical='https://goldprice88.com/gold-'+date,source='https://classic.goldtraders.or.th/UpdatePriceList.aspx';
    const body={status:'ok',source:{url:source},date_iso:date,updated_at:stamp,time,round,bar:{buy,sell},stats:{close:sell,updates:round,previous_close:59200},canonical_url:canonical,retrieval:{state:daily?'verified_daily_record':'current_verified_announcement',matches_requested_date:daily,facts:{gold_purity_percent:96.5,unit:'THB per one baht-weight',gold_bar_buy:buy,gold_bar_sell:sell},citation:{source_date_iso:date,source_time_bangkok:time,announcement_round:round,snapshot_id:date+'-r'+round,source_url:source,canonical_daily_record:canonical}}};
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(body));return;
  }
  if(path==='/mock-widget-frame'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Widget test frame</title>');return;}
  if(path.startsWith('/mock-widget-')){res.writeHead(200,{'Content-Type':'text/javascript'});res.end("(()=>{const f=document.createElement('iframe');f.src='/mock-widget-frame';document.currentScript.parentElement.querySelector('.tradingview-widget-container__widget').append(f);})();");return;}
  if(path==='/mock-or'){res.end('OR board test stand-in');return;}
  if(path==='/mock-or-current'){
    if(url.searchParams.get('ok')!=='1'){res.writeHead(503);res.end();return;}
    const now=new Date(Date.now()-60000), local=new Date(now.getTime()+7*3600000);
    const checkedAt=local.toISOString().slice(0,19)+'+07:00';
    const prior=new Date(Date.parse(checkedAt.slice(0,10))-86400000).toISOString().slice(0,10);
    const effectiveAt=prior+'T05:00:00+07:00';
    res.writeHead(200,{'Content-Type':'application/json'});
    res.end(JSON.stringify({schema:1,source:'https://orapiweb.pttor.com/oilservice/OilPrice.asmx',unit:'THB/L',scope:'Bangkok',checkedAt,effectiveAt,prices:{diesel:39,g95:38.19,g91:37.82,e20:29.60},previousDate:prior,previous:{effectiveAt,prices:{diesel:38.64,g95:38.19,g91:37.82,e20:29.60}}}));return;
  }
  if(!/^\/(index\.html|assets\/(board\.css|motion\.css|stocks\.css|stocks\.mjs|official-fuel\.mjs|gold-live\.mjs|or-fuel-live\.mjs|history\.mjs|calculator\.mjs|fonts\/(inter|plex-thai-[4567]00)\.woff2|(mark|gold|pump)\.svg)|data\/eppo-fuel-monthly\.json)$/.test(path)){res.writeHead(404);res.end();return;}
  if(path.endsWith('.json') && fail){fail=false;res.writeHead(503);res.end();return;}
  if(url.searchParams.has('fail'))fail=true;
  try{
    const body=path==='/assets/stocks.mjs'?(await readFile('.'+path,'utf8')).replace('https://s3.tradingview.com/external-embedding/embed-widget-','/mock-widget-'):path==='/index.html'?(await readFile('.'+path,'utf8')).replace('https://www.pttor.com/oil_price_board','/mock-or') .replace('https://goldprice88.com/api/v1/gold/current','/mock-gold-current?ok='+(url.searchParams.has('gold-live')?'1':'0')).replace('https://goldprice88.com/api/v1/gold/daily','/mock-gold-daily').replace('https://raw.githubusercontent.com/SuaPremchai/market-year/market-data/data/or-fuel-current.json','/mock-or-current?ok='+(url.searchParams.has('or-live')?'1':'0')):await readFile('.'+path);
    const types={woff2:'font/woff2',svg:'image/svg+xml',css:'text/css',mjs:'text/javascript',json:'application/json',html:'text/html'};
    const contentType=types[path.split('.').at(-1)];
    res.writeHead(200,{'Content-Type':contentType+'; charset=utf-8'});res.end(body);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const {stdout}=await promisify(execFile)(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--virtual-time-budget=24000','--dump-dom','http://127.0.0.1:'+server.address().port+'/browser-test'],{timeout:60000,maxBuffer:1000000});
 assert.equal(stdout.match(/<main id="result">([^<]+)/)?.[1],'PASS_BROWSER_390_1280');
 console.log('PASS_BROWSER_390_1280');
}finally{server.close();}
