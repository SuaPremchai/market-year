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
  const frame=document.createElement('iframe');
  frame.width=width;frame.height=920;frame.src='/index.html?fail=1';document.body.append(frame);
  const find=s=>frame.contentDocument?.querySelector(s);
  const select=(s,v)=>{
    const field=find(s);field.value=v;
    field.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));
  };
  await until(()=>find('#official-retry')?.hidden===false);
  check(find('main > section')?.id==='daily-2026-12-17','daily snapshot must be first');
  check([...frame.contentDocument.querySelectorAll('.daily-quotes dd')].map(el=>el.textContent).join('|')==='58,950|59,150|38.64|38.19|37.82|29.60','verified daily data on initial view');
  check(find('#snapshot-gold-time').dateTime==='2026-12-17T09:28:00+07:00','gold announced time, not report time');
  check(find('#snapshot-fuel-time').dateTime==='2026-12-12T05:00:00+07:00','OR effective day, not report day');
  check(!find('#official-status strong') && find('#official-table').hidden,'Failure must not show any price');
  find('#official-retry').click();
  await until(()=>find('#official-status strong'));
  check(find('#official-status strong').textContent==='40.26','EPPO September B7');
  check(find('#official-rows').children.length===9 && find('#official-chart svg'),'EPPO nine months; no invented months');
  select('#official-product','g91');
  check(find('#official-status strong').textContent==='38.94','EPPO September gasohol 91');
  select('#official-year','2025');
  check(find('#official-rows').children.length===12,'EPPO 2025 months');
  find('#official-table summary').click();
  check(find('#official-table').open,'accessible data table');
  find('#en').click();
  await until(()=>find('#daily-snapshot-title').textContent==='Daily gold and fuel prices');
  check(find('#official-year').value==='2025' && find('#official-product').value==='g91','language keeps filters');
  find('.source summary').click();
  await until(()=>find('.source iframe').src.includes('lang=en'));
  check(frame.contentDocument.documentElement.scrollWidth<=width,'horizontal overflow '+width);
  check(!/Simulated|ข้อมูลจำลอง/.test(frame.contentDocument.body.textContent),'production must not show demo');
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
  if(path==='/mock-or'){res.end('OR board test stand-in');return;}
  if(!/^\/(index\.html|assets\/(board\.css|official-fuel\.mjs)|data\/eppo-fuel-monthly\.json)$/.test(path)){res.writeHead(404);res.end();return;}
  if(path.endsWith('.json') && fail){fail=false;res.writeHead(503);res.end();return;}
  if(url.searchParams.has('fail'))fail=true;
  try{
    const body=path==='/index.html'?(await readFile('.'+path,'utf8')).replace('https://www.pttor.com/oil_price_board','/mock-or'):await readFile('.'+path);
    const contentType=path.endsWith('.css')?'text/css':path.endsWith('.mjs')?'text/javascript':path.endsWith('.json')?'application/json':'text/html';
    res.writeHead(200,{'Content-Type':contentType+'; charset=utf-8'});res.end(body);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const {stdout}=await promisify(execFile)(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--virtual-time-budget=24000','--dump-dom','http://127.0.0.1:'+server.address().port+'/browser-test'],{timeout:35000,maxBuffer:1000000});
 assert.equal(stdout.match(/<main id="result">([^<]+)/)?.[1],'PASS_BROWSER_390_1280');
 console.log('PASS_BROWSER_390_1280');
}finally{server.close();}
