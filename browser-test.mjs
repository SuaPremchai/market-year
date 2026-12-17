import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import assert from 'node:assert/strict';
const fixture=String.raw`<!doctype html><main id="result">WAITING</main>
<script>
(async()=>{
const until=async(fn)=>{for(let n=0;n<80;n++){const r=fn();if(r)return r;await new Promise(r=>setTimeout(r,50));}throw new Error('timed out');};
const check=(x,msg)=>{if(!x)throw new Error(msg);};
try {
 for(const width of [390,1280]){
  const frame=document.createElement('iframe');frame.width=width;frame.height=920;frame.src='/index.html';document.body.append(frame);
  const d=await until(()=>{const doc=frame.contentDocument;return doc?.querySelector('[data-slot=calendar] button[data-date]')&&doc;});
  check(d.documentElement.scrollWidth<=width,'horizontal overflow '+width);
  check(d.querySelector('#days').hidden,'shadcn Calendar not active');
  const pick=d.querySelector('[data-slot=calendar] button[data-date="2026-12-02"]');
  check(pick?.getBoundingClientRect().height>=44,'touch target');
  pick.click();await until(()=>d.querySelector('#day-detail').textContent.includes('48,500'));
  check(d.querySelector('[data-selected-point]'),'missing chart highlight');
  d.querySelector('[data-slot=calendar] button[aria-label="เดือนก่อนหน้า"]').click();
  await until(()=>d.querySelector('#day-detail').textContent.includes('ไม่มีข้อมูล'));
  const year=d.querySelector('#year');year.value='2568';year.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));
  await until(()=>d.querySelector('[data-slot=calendar] button[data-date="2025-12-06"]'));
  frame.remove();
 }
 document.querySelector('#result').textContent='PASS_BROWSER_390_1280';
} catch (e){document.querySelector('#result').textContent='FAIL_BROWSER '+e.message;}
})();
</script>`;
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/browser-test'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fixture);return;}
 if(!/^\/(index\.html|assets\/calendar-v1\.js|data\/202[56]\/(gold|fuel|stocks)\.json)$/.test(path)){res.writeHead(404);res.end();return;}
 try{
 const body=path==='/index.html'?(await readFile('.'+path,'utf8')).replace(/<iframe loading="lazy"[^>]*><\/iframe>/,''):await readFile('.'+path);
 res.writeHead(200,{'Content-Type':path.endsWith('.js')?'text/javascript; charset=utf-8':path.endsWith('.json')?'application/json; charset=utf-8':'text/html; charset=utf-8'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const {stdout}=await promisify(execFile)(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--virtual-time-budget=12000','--dump-dom','http://127.0.0.1:'+server.address().port+'/browser-test'],{timeout:35000,maxBuffer:1000000});
 const actual=stdout.match(/<main id="result">([^<]+)/)?.[1];
 assert.equal(actual,'PASS_BROWSER_390_1280');console.log(actual);
}finally{server.close();}
