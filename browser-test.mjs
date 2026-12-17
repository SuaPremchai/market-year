import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import assert from 'node:assert/strict';
const fixture=String.raw`<!doctype html><main id="result">WAITING</main>
<script>
(async()=>{
const until=async(fn)=>{for(let n=0;n<120;n++){const r=fn();if(r)return r;await new Promise(r=>setTimeout(r,50));}throw new Error('timed out '+fn.toString());};
const check=(x,msg)=>{if(!x)throw new Error(msg);};
try {
 for(const width of [390,1280]){
  localStorage.removeItem('market-year-language');
  const frame=document.createElement('iframe');frame.width=width;frame.height=920;frame.src='/index.html';document.body.append(frame);
  const d=await until(()=>{const doc=frame.contentDocument;return doc?.querySelector('[data-slot=calendar] button[data-date]')&&doc;});
  const find=selector=>d.querySelector(selector);
  const select=(selector,value)=>{
    const field=find(selector);field.value=value;
    field.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));
  };
  const day=key=>find('[data-slot=calendar] button[data-date="'+key+'"]');
  const verify=async(key,value)=>{
    await until(()=>day(key)?.dataset.selectedSingle==='true');
    const dot=find('[data-selected-point]');
    check(dot?.dataset.selectedPoint===key && Number(dot.dataset.price)===value,'chart '+key);
    check(Number(find('#day-detail .value').textContent.replace(/,/g,''))===value,'price '+key);
    check(find('#rows [aria-pressed=true]')?.dataset.day===key,'table '+key);
    check(d.documentElement.scrollWidth<=width,'horizontal overflow '+width);
  };
  await verify('2026-12-06',49300);
  for(const state of ['up','down','flat'])check(find('#cards .value.'+state),'status '+state);
  check(day('2026-12-07').disabled,'missing date enabled');
  const pick=day('2026-12-02');
  check(pick.getBoundingClientRect().height>=44,'touch target');
  pick.focus();
  pick.click();
  await verify('2026-12-02',48500);
  check(d.activeElement===pick,'calendar lost focus');
  check(find('#day-detail').textContent.includes('+200 (+0.41%)'),'price change');
  select('#series','diesel');
  await verify('2026-12-02',33.1);
  select('#series','goldSell');
  await verify('2026-12-02',48500);
  find('#en').click();
  await until(()=>find('.rdp-month_caption').textContent.includes('December 2026'));
  await verify('2026-12-02',48500);
  check(find('#day-detail').textContent.includes('THB') && find('#simulation').textContent.includes('Simulated'),'language');
  find('[aria-label="Previous month"]').click();
  await until(()=>find('#day-detail').textContent.includes('No data'));
  check(!find('#chart svg') && !find('#day-detail .value') && !find('#rows button'),'stale values in empty month');
  await until(()=>day('2026-11-01'));
  find('[aria-label="Next month"]').click();
  await verify('2026-12-02',48500);
  find('#th').click();
  await until(()=>find('[aria-label="เดือนก่อนหน้า"]'));
  select('#year','2568');
  await verify('2025-12-06',47100);
  select('#series','ant');
  await verify('2025-12-06',99);
  check(find('#rows').textContent.includes('99.00 USD'),'stock unit');
  const original=frame.contentWindow.fetch.bind(frame.contentWindow);
  frame.contentWindow.fetch=(url,options)=>url.includes('fuel') ? Promise.reject(Error()) : original(url,options);
  select('#year','2569');
  await until(()=>find('#status').textContent.includes('บางหมวด'));
  check(!find('#retry').hidden && find('#series').value==='ant' && !find('[value=diesel]'),'partial load');
  await verify('2026-12-06',100);
  frame.contentWindow.fetch=()=>Promise.reject(Error());
  select('#year','2568');
  await until(()=>find('#status').textContent.includes('โหลดข้อมูลของปีนี้ไม่ได้'));
  check(find('#series').disabled && find('#board').hidden && !find('#chart svg'),'failed year');
  frame.contentWindow.fetch=original;
  find('#retry').click();
  await verify('2025-12-06',47100);
  check(find('#retry').hidden,'retry recovery');
  frame.remove();
 }
 document.querySelector('#result').textContent='PASS_BROWSER_390_1280';
} catch (e){document.querySelector('#result').textContent='FAIL_BROWSER '+e.message;}
})();
</script>`;
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/browser-test'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fixture);return;}
 if(!/^\/(index\.html|assets\/(calendar-v1\.js|board\.css|board\.mjs|prices\.mjs)|data\/202[56]\/(gold|fuel|stocks)\.json)$/.test(path)){res.writeHead(404);res.end();return;}
 try{
 const body=path==='/index.html'?(await readFile('.'+path,'utf8')).replace(/<iframe loading="lazy"[^>]*><\/iframe>/,''):await readFile('.'+path);
 res.writeHead(200,{'Content-Type':path.endsWith('.css')?'text/css; charset=utf-8':path.endsWith('js')?'text/javascript; charset=utf-8':path.endsWith('.json')?'application/json; charset=utf-8':'text/html; charset=utf-8'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const {stdout}=await promisify(execFile)(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--virtual-time-budget=24000','--dump-dom','http://127.0.0.1:'+server.address().port+'/browser-test'],{timeout:35000,maxBuffer:1000000});
 const actual=stdout.match(/<main id="result">([^<]+)/)?.[1];
 assert.equal(actual,'PASS_BROWSER_390_1280');console.log(actual);
}finally{server.close();}
