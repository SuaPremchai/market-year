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
export function restore(raw) {
  try {
    const value = JSON.parse(raw);
    if (Array.isArray(value?.symbols)) {
      const symbols = [...new Set(value.symbols.filter(validSymbol))].slice(0,LIMIT);
      return {symbols, active:symbols.includes(value.active)?value.active:symbols[0]??null};
    }
  } catch {}
  return {symbols:[...DEFAULTS],active:DEFAULTS[0]};
}

if(typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const root = $('stocks');
  let raw;
  try { raw=localStorage.getItem(STORAGE); } catch {}
  let {symbols,active}=restore(raw), loaded=false, language='',theme='', message='';
  let tapeKey='',chartKey='';
  const en=()=>document.documentElement.lang==='en';
  const t=(th,eng)=>en()?eng:th;
  function save(){
    try { localStorage.setItem(STORAGE,JSON.stringify({symbols,active})); return true; }
    catch { return false; }
  }
  function status(code){
    message=code;
    const messages={
      invalid:t('กรอกตัวย่อหุ้นให้ถูกต้อง เช่น AAPL','Enter a valid symbol, e.g. AAPL'),
      duplicate:t('หุ้นนี้อยู่ในรายการแล้ว','Already in your watchlist'),
      limit:t('ติดดาวได้สูงสุด 15 ตัว ลบตัวเดิมก่อน','Maximum 15 stocks. Remove one first.'),
      added:t('เพิ่มหุ้นในรายการแล้ว','Added to watchlist'),
      removed:t('นำหุ้นออกจากรายการแล้ว','Removed from watchlist'),
      storage:t('บันทึกบนอุปกรณ์ไม่ได้ รายการใช้ได้จนกว่าจะปิดหน้า','Could not save locally. This list is available for this visit.'),
      provider:t('โหลดกราฟจาก TradingView ไม่สำเร็จ เปิดลิงก์ด้านบนเพื่อดูข้อมูล','Could not load TradingView. Open the link above for prices.')
    };
    $('stock-status').textContent=messages[code]||'';
  }
  const sourceURL=symbol=>'https://www.tradingview.com/symbols/'+symbol.replace(':','-')+'/';
  function embed(host,kind,config){
    host.replaceChildren();
    const wrapper=document.createElement('div'); wrapper.className='tradingview-widget-container';
    const content=document.createElement('div'); content.className='tradingview-widget-container__widget'; wrapper.append(content);
    const copyright=document.createElement('div'); copyright.className='tradingview-widget-copyright';
    const link=document.createElement('a'); link.href='https://www.tradingview.com/'; link.target='_blank'; link.rel='noopener noreferrer'; link.textContent='TradingView';
    copyright.append(link); wrapper.append(copyright);
    const script=document.createElement('script');
    script.type='text/javascript'; script.async=true;
    script.src='https://s3.tradingview.com/external-embedding/embed-widget-'+kind+'.js';
    script.textContent=JSON.stringify(config);
    script.onerror=()=>{if(wrapper.isConnected)status('provider');};
    wrapper.append(script); host.append(wrapper);
  }
  function renderWidgets(){
    if(!loaded) return;
    const colorTheme=document.documentElement.dataset.theme==='dark'?'dark':'light';
    const locale=en()?'en':'th';
    const tk=JSON.stringify([symbols,colorTheme,locale]);
    if(tapeKey!==tk){
      tapeKey=tk;
      if(symbols.length) embed($('stock-tickers'),'ticker-tape',{symbols:symbols.map(s=>({proName:s,title:s.split(':')[1]})),colorTheme,locale,isTransparent:false,showSymbolLogo:true,displayMode:'adaptive'});
      else $('stock-tickers').replaceChildren();
    }
    const ck=JSON.stringify([active,colorTheme,locale]);
    if(chartKey!==ck){
      chartKey=ck;
      if(active) embed($('stock-chart'),'symbol-overview',{symbols:[[active,active+'|1D']],chartOnly:false,width:'100%',height:'100%',locale,colorTheme,autosize:true,isTransparent:false,showVolume:false,showMA:false,hideDateRanges:false,hideMarketStatus:false,hideSymbolLogo:false,scalePosition:'right',scaleMode:'Normal',fontFamily:'-apple-system, BlinkMacSystemFont, Trebuchet MS, Roboto, Ubuntu, sans-serif',fontSize:'12',noTimeScale:false,valuesTracking:'1',changeMode:'price-and-percent',chartType:'area',dateRanges:['1d|1','1m|30','3m|60','12m|1D','60m|1W','all|1M']});
      else $('stock-chart').replaceChildren();
    }
  }
  function renderList(focus){
    $('stocks-count').textContent=symbols.length+' / '+LIMIT;
    $('stock-tickers').hidden=!symbols.length;
    $('stock-chart-panel').hidden=!active;
    $('stock-empty').hidden=!!active;
    $('stock-chart-title').textContent=active||'';
    if(active) $('stock-source').href=sourceURL(active); else $('stock-source').removeAttribute('href');
    const list=$('stock-list'); list.replaceChildren();
    for(const symbol of symbols){
      const li=document.createElement('li');
      const select=document.createElement('button'); select.type='button'; select.textContent=symbol; select.dataset.stock=symbol;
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
      li.append(select,remove);list.append(li);
    }
    if(focus==='input') $('stock-symbol').focus();
    else if(focus) [...list.querySelectorAll('[data-stock]')].find(b=>b.dataset.stock===focus)?.focus();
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
      'stock-empty':t('ติดดาวหุ้นเพื่อดูราคาและกราฟย้อนหลัง','Star a stock to view quotes and historical charts'),
      'stock-notice':t('ข้อมูลจาก Cboe One เป็นแบบล่าช้า รายการติดดาวเก็บบนอุปกรณ์นี้เท่านั้น ไม่ได้จัดเก็บราคาหุ้นใน Market Year','Cboe One data is delayed. Watchlist stays on this device; Market Year does not store stock prices.')
    };
    for(const [id,word] of Object.entries(words)) $(id).textContent=word;
    $('stock-symbol').placeholder=t('เช่น AAPL','e.g. AAPL');
    $('stock-list').setAttribute('aria-label',t('หุ้นที่ติดดาว','Starred stocks'));
    status(message);renderList();
  }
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
  new MutationObserver(()=>{
    if(language!==document.documentElement.lang){language=document.documentElement.lang;translate();}
    if(theme!==document.documentElement.dataset.theme){theme=document.documentElement.dataset.theme;renderWidgets();}
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});
  const start=()=>{if(!loaded){loaded=true;renderWidgets();}};
  root.addEventListener('focusin',start,{once:true});
  root.addEventListener('click',start,{once:true});
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}},{rootMargin:'150px'});
    observer.observe(root);
  } else start();
}
