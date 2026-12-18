export const LIMIT = 15;
export const DEFAULTS = ['NASDAQ:MU','NASDAQ:ANT'];
const STORAGE = 'market-year-stock-watchlist-v1';
export function validSymbol(value) {
  return typeof value === 'string' && /^(NASDAQ|NYSE|AMEX):[A-Z][A-Z0-9.-]{0,11}$/.test(value);
}
export function normalizeSymbol(exchange, ticker) {
  const symbol = exchange + ':' + ticker.trim().toUpperCase();
  return validSymbol(symbol) ? symbol : null;
}
export function moveStock(symbols, from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 ||
      from >= symbols.length || to >= symbols.length || from === to) return symbols;
  const ordered = [...symbols];
  ordered.splice(to,0,ordered.splice(from,1)[0]);
  return ordered;
}
// The URL holds ticker identifiers only. Explicit links restore a watchlist even
// after an in-app browser clears localStorage or on another device.
export function watchlistFromURL(href) {
  try {
    const params=new URL(href).searchParams;
    if(!params.has('wl'))return null;
    const raw=params.get('wl');
    const symbols=raw===''?[]:raw.split(',');
    if(symbols.length>LIMIT || symbols.some(s=>!validSymbol(s)) ||
        new Set(symbols).size!==symbols.length)return null;
    const selected=params.get('sel');
    return {symbols,active:symbols.includes(selected)?selected:symbols[0]??null};
  } catch {return null;}
}
export function watchlistURL(href,symbols,active,forSharing=false) {
  const url=new URL(href);
  url.searchParams.set('wl',symbols.join(','));
  if(active)url.searchParams.set('sel',active);else url.searchParams.delete('sel');
  if(forSharing)url.hash='stocks';
  return url.href;
}
export function savedWatchlist(raw) {
  try {
    const value = JSON.parse(raw);
    if (Array.isArray(value?.symbols)) {
      const symbols = [...new Set(value.symbols.filter(validSymbol))].slice(0,LIMIT);
      return {symbols, active:symbols.includes(value.active)?value.active:symbols[0]??null};
    }
  } catch {}
  return null;
}
export function restore(raw) {
  return savedWatchlist(raw)??{symbols:[...DEFAULTS],active:DEFAULTS[0]};
}
export function initialWatchlist(raw, href) {
  const saved=savedWatchlist(raw), backup=watchlistFromURL(href);
  const differs=!!(saved&&backup&&(saved.active!==backup.active||
    saved.symbols.join(',')!==backup.symbols.join(',')));
  return {current:saved??backup??restore(null),importBackup:!saved&&!!backup,offerRestore:differs};
}
function cleanWatchlistURL(href){
  const url=new URL(href);
  url.searchParams.delete('wl');url.searchParams.delete('sel');
  return url.href;
}

if(typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const root = $('stocks');
  let raw;
  try { raw=localStorage.getItem(STORAGE); } catch {}
  const originalURL=location.href;
  const initial=initialWatchlist(raw,originalURL);
  let {symbols,active}=initial.current, loaded=false, language='',theme='', message='';
  let tapeKey='',chartKey='',drag=null,dragFrame=0;
  const widgetStates={ticker:'idle',chart:'idle'}, widgetCleanup=new WeakMap();
  let recoveredOnResume=false;
  const list=$('stock-list');
  const en=()=>document.documentElement.lang==='en';
  const t=(th,eng)=>en()?eng:th;
  function replaceURL(href){try{if(href!==location.href)history.replaceState(history.state,'',href);}catch{}}
  function save(){
    const backup=watchlistURL(location.href,symbols,active);
    let saved=false;
    try { localStorage.setItem(STORAGE,JSON.stringify({symbols,active})); saved=true; }catch{}
    replaceURL(saved?cleanWatchlistURL(location.href):backup);
    if(!$('stock-backup-field').hidden)$('stock-backup-url').value=watchlistURL(location.href,symbols,active,true);
    return saved;
  }
  function status(code){
    message=code;
    const messages={
      invalid:t('กรอกตัวย่อหุ้นให้ถูกต้อง เช่น AAPL','Enter a valid symbol, e.g. AAPL'),
      duplicate:t('หุ้นนี้อยู่ในรายการแล้ว','Already in your watchlist'),
      limit:t('ติดดาวได้สูงสุด 15 ตัว ลบตัวเดิมก่อน','Maximum 15 stocks. Remove one first.'),
      added:t('เพิ่มหุ้นในรายการแล้ว','Added to watchlist'),
      removed:t('นำหุ้นออกจากรายการแล้ว','Removed from watchlist'),
      moved:t('บันทึกลำดับใหม่แล้ว','Watchlist order saved'),
      storage:t('เก็บในอุปกรณ์ไม่ได้ ใช้ลิงก์สำรองเพื่อคืนค่ารายการ','Could not save locally. Use the backup link to restore your list.'),
      copied:t('คัดลอกลิงก์แล้ว เก็บไว้เปิดคืนค่ารายการได้','Link copied. Save it to restore this watchlist.'),
      invalidBackup:t('ลิงก์สำรองไม่ถูกต้อง กรุณาใช้ลิงก์ Watchlist จาก Market Year','Invalid backup link. Use a Market Year watchlist link.'),
      backupPending:t('เก็บ Watchlist เดิมไว้แล้ว หากต้องการใช้ลิงก์นี้ ให้กดแทนรายการปัจจุบัน','Saved watchlist kept. To use this link, choose Replace current list.'),
      restored:t('กู้คืน Watchlist และลำดับเรียบร้อย','Watchlist and order restored'),
      copyManual:t('คัดลอกลิงก์จากช่องด้านล่างเพื่อเก็บไว้','Copy the link below to save your watchlist.'),
      provider:t('โหลดกราฟจาก TradingView ไม่สำเร็จ เปิดลิงก์ด้านบนเพื่อดูข้อมูล','Could not load TradingView. Open the link above for prices.')
    };
    $('stock-status').textContent=messages[code]||'';
  }
  const sourceURL=symbol=>'https://www.tradingview.com/symbols/'+symbol.replace(':','-')+'/';
  function showWidgetStatus(){
    const c=widgetStates.chart, tick=widgetStates.ticker;
    const messages={
      idle:t('กำลังเตรียมกราฟ…','Preparing chart…'),
      loading:t('กำลังโหลดกราฟจาก TradingView…','Loading TradingView chart…'),
      slow:t('กราฟยังโหลดไม่เสร็จ ลองโหลดกราฟใหม่','Chart is taking longer than expected. Try reloading.'),
      error:t('โหลดกราฟไม่สำเร็จ ลองโหลดใหม่หรือเปิดใน TradingView','Chart could not load. Retry or open TradingView.')
    };
    $('stock-widget-status').textContent=messages[c]??(
      ['slow','error'].includes(tick)?t('แถบราคายังไม่โหลด ลองโหลดกราฟใหม่','Quote strip unavailable. Try reloading.'):
      t('หากกราฟว่าง ให้ลองโหลดใหม่หรือเปิดใน TradingView','If the chart is blank, reload it or open TradingView.'));
    $('stock-widget-status').dataset.state=c;
  }
  function clearWidget(host){
    widgetCleanup.get(host)?.();
    widgetCleanup.delete(host);
    host.replaceChildren();
  }
  function embed(host,kind,config){
    clearWidget(host);
    const stateKey=kind==='ticker-tape'?'ticker':'chart';
    const wrapper=document.createElement('div'); wrapper.className='tradingview-widget-container';
    const content=document.createElement('div'); content.className='tradingview-widget-container__widget'; wrapper.append(content);
    const copyright=document.createElement('div'); copyright.className='tradingview-widget-copyright';
    const link=document.createElement('a'); link.href='https://www.tradingview.com/'; link.target='_blank'; link.rel='noopener noreferrer'; link.textContent='TradingView';
    copyright.append(link); wrapper.append(copyright);
    const script=document.createElement('script');
    script.type='text/javascript'; script.async=true;
    script.src='https://s3.tradingview.com/external-embedding/embed-widget-'+kind+'.js';
    script.textContent=JSON.stringify(config);
    let timer, observer, iframe, disposed=false;
    const state=value=>{
      if(disposed||!wrapper.isConnected)return;
      widgetStates[stateKey]=value;
      showWidgetStatus();
    };
    const cleanup=()=>{
      disposed=true;clearTimeout(timer);observer?.disconnect();
    };
    widgetCleanup.set(host,cleanup);
    // Observe only our own iframe element, never the third-party document.
    // The load event confirms navigation, not that market data rendered.
    observer=new MutationObserver(()=>{
      const next=wrapper.querySelector('iframe');
      if(!next||next===iframe)return;
      iframe=next;
      iframe.addEventListener('load',()=>{clearTimeout(timer);state('frame');},{once:true});
      iframe.addEventListener('error',()=>{clearTimeout(timer);state('error');},{once:true});
    });
    observer.observe(wrapper,{childList:true,subtree:true});
    script.onerror=()=>{clearTimeout(timer);state('error');};
    widgetStates[stateKey]='loading';
    wrapper.append(script); host.append(wrapper);
    showWidgetStatus();
    timer=setTimeout(()=>state('slow'),12000);
  }
  function reloadWidgets(){
    if(!symbols.length)return;
    loaded=true;tapeKey='';chartKey='';
    renderWidgets();
  }
  function renderWidgets(){
    if(!loaded) return;
    const colorTheme=document.documentElement.dataset.theme==='dark'?'dark':'light';
    const locale=en()?'en':'th';
    const tk=JSON.stringify([symbols,colorTheme,locale]);
    if(tapeKey!==tk){
      tapeKey=tk;
      if(symbols.length) embed($('stock-tickers'),'ticker-tape',{symbols:symbols.map(s=>({proName:s,title:s.split(':')[1]})),colorTheme,locale,isTransparent:false,showSymbolLogo:true,displayMode:'adaptive'});
      else {clearWidget($('stock-tickers'));widgetStates.ticker='idle';}
    }
    const ck=JSON.stringify([active,colorTheme,locale]);
    if(chartKey!==ck){
      chartKey=ck;
      if(active) embed($('stock-chart'),'symbol-overview',{symbols:[[active,active+'|1D']],chartOnly:false,width:'100%',height:400,locale,colorTheme,autosize:false,isTransparent:false,showVolume:false,showMA:false,hideDateRanges:false,hideMarketStatus:false,hideSymbolLogo:false,scalePosition:'right',scaleMode:'Normal',fontFamily:'-apple-system, BlinkMacSystemFont, Trebuchet MS, Roboto, Ubuntu, sans-serif',fontSize:'12',noTimeScale:false,valuesTracking:'1',changeMode:'price-and-percent',chartType:'area',dateRanges:['1d|1','1m|30','3m|60','12m|1D','60m|1W','all|1M']});
      else {clearWidget($('stock-chart'));widgetStates.chart='idle';}
    }
  }
  function reorder(from,to,focus){
    const ordered=moveStock(symbols,from,to);
    if(ordered===symbols)return;
    symbols=ordered;
    const ok=save();
    renderList(focus,'handle');
    status(ok?'moved':'storage');
  }
  function clearDrag(){
    if(!drag)return null;
    const previous=drag;
    drag=null;
    cancelAnimationFrame(dragFrame);
    dragFrame=0;
    list.classList.remove('is-sorting');
    for(const el of list.children)el.classList.remove('is-dragging','is-drop-target');
    if(list.hasPointerCapture(previous.id))list.releasePointerCapture(previous.id);
    return previous;
  }
  function targetAt(x,y){
    const item=document.elementFromPoint(x,y)?.closest('[data-stock-item]');
    return item && item.parentElement===list ? item : null;
  }
  function highlightTarget(){
    const target=targetAt(drag.x,drag.y);
    for(const el of list.children)el.classList.toggle('is-drop-target',el===target && el.dataset.stockItem!==drag.symbol);
    return target;
  }
  function scrollDrag(){
    if(!drag)return;
    // Only the handle disables regular touch scroll. Near viewport edges, scroll
    // the page to let longer watchlists be reordered with one continuous gesture.
    const edge=64;
    const delta=drag.y<edge ? -Math.ceil((edge-drag.y)/5) :
      drag.y>innerHeight-edge ? Math.ceil((drag.y-(innerHeight-edge))/5) : 0;
    if(delta){window.scrollBy({top:delta,behavior:'instant'}); highlightTarget();}
    dragFrame=requestAnimationFrame(scrollDrag);
  }
  list.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('.stock-handle');
    if(!handle || !event.isPrimary || event.button!==0 || drag)return;
    const item=handle.closest('[data-stock-item]');
    event.preventDefault();
    drag={id:event.pointerId,symbol:item.dataset.stockItem,x:event.clientX,y:event.clientY};
    list.classList.add('is-sorting');item.classList.add('is-dragging');
    try {list.setPointerCapture(event.pointerId);} catch {}
    dragFrame=requestAnimationFrame(scrollDrag);
  });
  list.addEventListener('pointermove',event=>{
    if(!drag || event.pointerId!==drag.id)return;
    drag.x=event.clientX;drag.y=event.clientY;
    highlightTarget();
  });
  list.addEventListener('pointerup',event=>{
    if(!drag || event.pointerId!==drag.id)return;
    const target=targetAt(event.clientX,event.clientY)?.dataset.stockItem;
    const previous=clearDrag();
    if(target)reorder(symbols.indexOf(previous.symbol),symbols.indexOf(target),previous.symbol);
  });
  for(const name of ['pointercancel','lostpointercapture'])list.addEventListener(name,event=>{
    if(drag?.id===event.pointerId)clearDrag();
  });
  function renderList(focus,focusKind='select'){
    clearDrag();
    $('stocks-count').textContent=symbols.length+' / '+LIMIT;
    $('stock-tickers').hidden=!symbols.length;
    $('stock-chart-panel').hidden=!active;
    $('stock-empty').hidden=!!active;
    $('stock-chart-title').textContent=active||'';
    if(active) $('stock-source').href=sourceURL(active); else $('stock-source').removeAttribute('href');
    $('stock-sort-help').hidden=symbols.length<2;
    list.replaceChildren();
    for(const symbol of symbols){
      const li=document.createElement('li');li.dataset.stockItem=symbol;
      const handle=document.createElement('button');handle.type='button';handle.className='stock-handle';handle.dataset.handle=symbol;
      handle.setAttribute('aria-label',t('จัดลำดับ '+symbol,'Reorder '+symbol));
      handle.setAttribute('aria-describedby','stock-sort-help');
      handle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/></svg>';
      handle.disabled=symbols.length<2;
      handle.onkeydown=event=>{
        const step=['ArrowLeft','ArrowUp'].includes(event.key)?-1:['ArrowRight','ArrowDown'].includes(event.key)?1:0;
        if(!step && !['Home','End'].includes(event.key))return;
        event.preventDefault();
        const from=symbols.indexOf(symbol);
        const to=event.key==='Home'?0:event.key==='End'?symbols.length-1:from+step;
        reorder(from,to,symbol);
      };
      const select=document.createElement('button'); select.type='button'; select.dataset.stock=symbol;
      select.setAttribute('aria-label',symbol);select.className='stock-select';
      const [exchange,ticker]=symbol.split(':');
      const name=document.createElement('span');name.textContent=ticker;
      const market=document.createElement('small');market.textContent=exchange;
      select.append(name,market);
      select.setAttribute('aria-pressed',String(symbol===active));
      select.onclick=()=>{active=symbol;const ok=save();renderList(symbol);status(ok?'':'storage');};
      const remove=document.createElement('button'); remove.type='button'; remove.className='stock-star'; remove.textContent='★';
      remove.setAttribute('aria-label',t('เลิกติดดาว '+symbol,'Unstar '+symbol));
      remove.onclick=()=>{
        const i=symbols.indexOf(symbol);
        symbols=symbols.filter(s=>s!==symbol);
        if(active===symbol)active=symbols[Math.min(i,symbols.length-1)]??null;
        const ok=save();renderList(symbols[Math.min(i,symbols.length-1)]??'input');status(ok?'removed':'storage');
      };
      li.append(handle,select,remove);list.append(li);
    }
    showWidgetStatus();
    if(focus==='input') $('stock-symbol').focus();
    else if(focus) [...list.querySelectorAll(focusKind==='handle'?'[data-handle]':'[data-stock]')].find(b=>(focusKind==='handle'?b.dataset.handle:b.dataset.stock)===focus)?.focus({preventScroll:focusKind==='handle'});
    renderWidgets();
  }
  function translate(){
    const words={
      'stocks-title':t('หุ้นสหรัฐฯ','US stocks'),
      'stocks-delay':t('ข้อมูลล่าช้า','Delayed'),
      'stocks-description':t('ราคาและกราฟจาก TradingView · USD','Quotes and charts from TradingView · USD'),
      'stock-exchange-label':t('ตลาด','Exchange'),
      'stock-symbol-label':t('ตัวย่อหุ้น','Symbol'),
      'stock-add-label':t('ติดดาว','Star'),
      'stock-backup':t('คัดลอกลิงก์รายการ','Copy watchlist link'),
      'stock-chart-retry':t('โหลดกราฟใหม่','Reload chart'),
      'stock-source-label':t('เปิดใน TradingView','Open TradingView'),
      'stock-restore-summary':t('กู้คืนจากลิงก์สำรอง','Restore from backup link'),
      'stock-restore-label':t('วางลิงก์ Watchlist ที่เคยสำรองไว้','Paste your saved watchlist link'),
      'stock-restore-button':t('แทนรายการปัจจุบัน','Replace current list'),
      'stock-backup-label':t('ลิงก์สำรอง Watchlist','Watchlist backup link'),
      'stock-backup-note':t('เก็บลิงก์ไว้เพื่อคืนรายการเดิมเมื่อเปลี่ยนเบราว์เซอร์หรือเครื่อง','Save the link to restore this list in another browser or device.'),
      'stock-sort-help':t('ลากปุ่มหกจุดเพื่อจัดลำดับ หรือใช้ปุ่มลูกศรบนคีย์บอร์ด','Drag the six-dot handle to reorder, or use arrow keys.'),
      'stock-empty':t('ติดดาวหุ้นเพื่อดูราคาและกราฟย้อนหลัง','Star a stock to view quotes and historical charts'),
      'stock-notice':t('ข้อมูลจาก Cboe One เป็นแบบล่าช้า รายการติดดาวเก็บบนอุปกรณ์นี้เท่านั้น ไม่ได้จัดเก็บราคาหุ้นใน Market Year','Cboe One data is delayed. Watchlist stays on this device; Market Year does not store stock prices.')
    };
    for(const [id,word] of Object.entries(words)) $(id).textContent=word;
    $('stock-symbol').placeholder=t('เช่น AAPL','e.g. AAPL');
    $('stock-list').setAttribute('aria-label',t('หุ้นที่ติดดาว','Starred stocks'));
    status(message);renderList();
  }
  $('stock-backup').addEventListener('click',async()=>{
    const link=watchlistURL(location.href,symbols,active,true);
    try {
      await navigator.clipboard.writeText(link);
      $('stock-backup-field').hidden=true;
      status('copied');
    } catch {
      const field=$('stock-backup-url');
      $('stock-backup-field').hidden=false;
      field.value=link;field.focus();field.select();
      status('copyManual');
    }
  });
  $('stock-restore-form').addEventListener('submit',event=>{
    event.preventDefault();
    const field=$('stock-restore-url');
    let backup=null;
    try{
      const url=new URL(field.value.trim());
      const normalize=path=>path.replace(/index\.html$/,'').replace(/\/$/,'');
      if(url.origin===location.origin&&normalize(url.pathname)===normalize(location.pathname))backup=watchlistFromURL(url.href);
    }catch{}
    if(!backup){status('invalidBackup');field.focus();return;}
    symbols=backup.symbols;active=backup.active;
    const ok=save();field.value='';$('stock-restore').open=false;
    renderList();$('stock-restore-summary').focus();status(ok?'restored':'storage');
  });
  $('stock-form').addEventListener('submit',event=>{
    event.preventDefault();
    const symbol=normalizeSymbol($('stock-exchange').value,$('stock-symbol').value);
    if(!symbol){status('invalid');return;}
    if(symbols.includes(symbol)){status('duplicate');return;}
    if(symbols.length>=LIMIT){status('limit');return;}
    symbols.push(symbol);active=symbol;$('stock-symbol').value='';
    const ok=save();renderList('input');status(ok?'added':'storage');
  });
  language=document.documentElement.lang;theme=document.documentElement.dataset.theme;
  translate();
  if(initial.importBackup){
    if(!save())status('storage');
  }else if(savedWatchlist(raw)){
    replaceURL(cleanWatchlistURL(location.href));
    if(initial.offerRestore){
      $('stock-restore-url').value=originalURL;
      $('stock-restore').open=true;
      status('backupPending');
    }
  }
  new MutationObserver(()=>{
    if(language!==document.documentElement.lang){language=document.documentElement.lang;translate();}
    if(theme!==document.documentElement.dataset.theme){theme=document.documentElement.dataset.theme;renderWidgets();}
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});
  const start=()=>{if(!loaded){loaded=true;renderWidgets();}};
  $('stock-chart-retry').addEventListener('click',reloadWidgets);
  root.addEventListener('focusin',start,{once:true});
  root.addEventListener('click',start,{once:true});
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}},{rootMargin:'150px'});
    observer.observe(root);
  } else start();
  // Home Screen Web Apps can resume at a restored scroll position before an
  // intersection callback is delivered. A single deferred startup is a fallback.
  setTimeout(()=>{if(!document.hidden)start();},1500);
  function resumeWidgets(){
    if(document.hidden)return;
    if(!loaded){start();return;}
    if(!recoveredOnResume&&Object.values(widgetStates).some(s=>s==='slow'||s==='error')){
      recoveredOnResume=true;reloadWidgets();
    }
  }
  window.addEventListener('pageshow',event=>{if(event.persisted)resumeWidgets();});
  document.addEventListener('visibilitychange',resumeWidgets);
}
