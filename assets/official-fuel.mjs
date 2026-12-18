import {plot, selectMonth, sparkline, valueAt, monthlyChange, csv} from './history.mjs?v=motion';
import {setupCalculator, rate} from './calculator.mjs?v=or-live';

import {fetchOR} from './or-fuel-live.mjs?v=1';
import {fetchGold,priorGoldDate} from './gold-live.mjs?v=1';

const $ = id => document.getElementById(id);
const source = 'https://catalog.eppo.go.th/dataset/33ee54ae-0967-46a5-945d-40cdb12cda4f/resource/079c3c22-d46d-4c05-965f-17d44b922e53';
const names = {
  diesel: ['ดีเซล B7','Diesel B7'], g95: ['แก๊สโซฮอล์ 95 (E10)','Gasohol 95 (E10)'],
  g91: ['แก๊สโซฮอล์ 91','Gasohol 91'], e20: ['แก๊สโซฮอล์ E20','Gasohol E20']
};
export function parseOfficialFuel(body) {
  if (body?.source !== source || body.statistic !== 'WT.AVG' || body.unit !== 'THB/L')
    throw new Error('Unexpected source, statistic or unit');
  for (const year of [2025,2026]) {
    for (const fuel of Object.keys(names)) {
      const points = body.years?.[year]?.[fuel];
      if (!Array.isArray(points) || !points.length || !points.every((point,i) =>
        Array.isArray(point) && point.length === 2 &&
        Number.isInteger(point[0]) && point[0] >= 1 && point[0] <= 12 &&
        (!i || point[0] > points[i-1][0]) && Number.isFinite(point[1]) && point[1] > 0))
        throw new Error('Invalid EPPO series');
    }
  }
  return body.years;
}

// Use the Bangkok calendar date in the ISO timestamp, independent of the viewer's zone.
// The live label follows the publication calendar, not the visitor’s timezone.
const bangkokCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Bangkok', year:'numeric', month:'2-digit', day:'2-digit'
});
export function isSnapshotToday(snapshot, now = new Date()) {
  const {year,month,day} = Object.fromEntries(bangkokCalendar.formatToParts(now).map(({type,value}) => [type,value]));
  return snapshot.slice(0,10) === [year,month,day].join('-');
}

export function todayLabelLifetime(snapshot, now = new Date()) {
  if (!isSnapshotToday(snapshot, now)) return 0;
  const nextMidnight = Date.parse(snapshot.slice(0,10) + 'T00:00:00+07:00') + 86400000;
  return Math.max(0, nextMidnight - now.getTime());
}

// The comparison expires when a new snapshot is published without yesterday's close.
function isPreviousDay(snapshot, priorDate) {
  return Date.parse(snapshot.slice(0,10)) - Date.parse(priorDate) === 86400000;
}

export function dailyChange(snapshot, priorDate, current, prior) {
  if (!isPreviousDay(snapshot,priorDate)) return null;
  if (![current,prior].every(v => Number.isFinite(v) && v > 0)) return null;
  return (Math.round(current*100) - Math.round(prior*100))/100;
}

// Daily values and effective times live in the static snapshot in index.html.
const copy = {
  'daily-snapshot-title': ['ราคาทองและน้ำมันรายวัน','Daily gold and fuel prices'],
  'snapshot-gold': ['ทองคำแท่ง 96.5%','Thai gold bar 96.5%'],
  'snapshot-gold-source': ['สมาคมค้าทองคำ','Gold Traders Association'],
  'snapshot-buy': ['ร้านรับซื้อ','Dealer buys'], 'snapshot-sell': ['ร้านขายออก','Dealer sells'],
  'snapshot-gold-unit': ['บาทต่อทองคำ 1 บาท','THB per baht-weight of gold'],
  'snapshot-fuel': ['PTT Station · กทม. และปริมณฑล','PTT Station · Bangkok and vicinity'],
  'snapshot-fuel-unit': ['บาท/ลิตร ไม่รวมภาษีบำรุงท้องที่ (ถ้ามี)','THB/L excluding applicable local tax'],
  'snapshot-g95': ['แก๊สโซฮอล์ 95','Gasohol 95'],
  'jump-monthly': ['ดูย้อนหลังรายเดือน','View monthly history'],
  'jump-daily': ['กลับไปราคารายวัน','Back to daily prices'],
  'official-title': ['ราคาน้ำมันย้อนหลัง','Fuel price history'],
  'monthly-period': ['รายเดือน','Monthly'],
  'official-description': ['ค่าเฉลี่ยถ่วงน้ำหนักในกรุงเทพฯ จาก สนพ.','EPPO weighted averages for Bangkok'],
  'official-year-label': ['พ.ศ.','Year'], 'official-product-label': ['ชนิดน้ำมัน','Fuel grade'],
  'official-table-label': ['ดูข้อมูลแบบตาราง','View data table'],
  'official-month-label': ['เดือน','Month'], 'official-price-label': ['บาท/ลิตร','THB/L'],
  'change-label': ['เทียบเดือนก่อน','Monthly change'],
  'grades-title': ['เปรียบเทียบชนิดน้ำมัน','Compare fuel grades'],
  'grade-note': ['ส่วนต่างเทียบเดือนก่อน','Changes vs previous month'],
  'chart-help': ['ใช้ลูกศรซ้ายขวาเพื่อเลือกเดือน','Use the left and right arrows to choose a month.'],
  'eppo-link': ['ชุดข้อมูล สนพ. (Open Data Common)','EPPO dataset (Open Data Common)'],
  'gold-link': ['ราคาทองไทยย้อนหลัง','Thai gold archive'], 'daily-title': ['แหล่งข้อมูลรายวัน','Daily price sources'],
  'or-title': ['กระดานราคาน้ำมันล่าสุดจาก OR','Current OR fuel price board'],
  'or-note': ['ข้อมูลจาก OR แยกจากราคาเฉลี่ยรายเดือน','The OR board shows station prices separately from EPPO monthly averages.'],
  'or-link': ['ราคาปัจจุบันและย้อนหลังที่ OR','Current and historical prices at OR'],
  'official-retry': ['ลองโหลดใหม่','Retry'],
  'calc-name': ['คำนวณราคา','Calculator'], 'calc-title': ['คำนวณราคาจากรอบนี้','Snapshot calculator']
};

const money = n => n.toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:2});
const precise = n => n.toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:6});
// Avoid showing a small nonzero change as +0.00 (e.g. B7, February 2025).
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') +
  (Math.abs(n) < 0.005 ? precise : money)(Math.abs(n));

export function mountOfficialFuel() {
  const year = $('official-year'), product = $('official-product'), status = $('official-status');
  const frame = document.querySelector('.source iframe'), compare = $('compare');
  const cursor = $('cursor'), chart = $('official-chart');
  let data, preview, error = false, lang = 'th', fuelState='loading', goldState='loading', goldProvider=false;
  let goldPending=false, goldLastCheck=0, goldBaseline=null;
  try { if (localStorage.getItem('market-year-language') === 'en') lang = 'en'; } catch {}
  const t = (th,en) => lang === 'en' ? en : th;
  const unit = () => t('บาท/ลิตร','THB/L');
  const displayedYear = y => t(Number(y)+543, y);
  const otherYear = () => year.value === '2026' ? '2025' : '2026';
  const monthName = (m, short = false) => new Intl.DateTimeFormat(t('th-TH','en-GB'), {
    timeZone:'UTC', month:short ? 'short' : 'long', ...(short ? {} : {year:'numeric'})
  }).format(Date.UTC(+year.value,m-1,1));
  const missing = () => t('ไม่มีข้อมูล','No data');
  const selection = () => data[year.value][product.value];

  function showOR() {
    frame.title = $('or-title').textContent;
    if (frame.closest('details').open) {
      const url = frame.dataset.src + '?lang=' + lang;
      if (frame.src !== url) frame.src = url;
    }
  }
  function theme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const label = dark ? t('ใช้โหมดสว่าง','Light mode') : t('ใช้โหมดมืด','Dark mode');
    $('theme').title = label;
    $('theme').setAttribute('aria-label', label);
    $('theme').querySelector('use').setAttribute('href',dark ? '#sun' : '#moon');
  }

  function showDailyChanges() {
    for (const [asset,ids] of [['gold',['buy','sell']],['fuel',Object.keys(names)]]) {
      const date = $('snapshot-'+asset+'-date').dateTime;
      const previous = document.querySelector('.'+asset).dataset.previousDate;
      const valid = isPreviousDay(date,previous);
      const day = valid ? new Date(previous).toLocaleDateString(t('th-TH','en-GB'), {
        timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric'
      }) : '';
      $(asset+'-previous-date').textContent = valid ? t('เทียบ '+day,'vs '+day+' close')
        : t('ไม่มีราคาของวันก่อนหน้า','No previous-day prices');
      for (const id of ids) {
        const cell = $('snapshot-'+id).nextElementSibling;
        cell.querySelector('small')?.remove();
        if (!valid) continue;
        const prior = Number(cell.dataset.previous);
        const delta = dailyChange(date, previous, rate(id), prior);
        const label = document.createElement('small');
        if (delta === null) {
          label.textContent = t('ไม่มีราคาเดิม','No prior price');
        } else {
          const gold = id === 'buy' || id === 'sell';
          const format = value => gold ? value.toLocaleString('en-US') : money(value);
          label.className = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
          const direction = delta > 0 ? t('เพิ่มขึ้น +','Up +') : delta < 0 ? t('ลดลง −','Down −') : t('คงที่ ','Flat ');
          label.textContent = direction + format(Math.abs(delta));
          const from = document.createElement('span');
          from.className = 'sr';
          from.textContent = t(' จาก ',' from ')+format(prior);
          label.append(from);
          label.title = day+' · '+format(prior);
        }
        cell.append(label);
      }
    }
  }

  let periodTimer;
  function labelDailyPeriod() {
    clearTimeout(periodTimer);
    $('daily-period').textContent = t('รายวัน','Daily');
    const lifetimes = [];
    for (const asset of ['gold','fuel']) {
      const tag = $(asset+'-period');
      const remaining = todayLabelLifetime($('snapshot-'+asset+'-date').dateTime);
      const today = remaining > 0;
      if (today) lifetimes.push(remaining);
      tag.textContent = today ? t('วันนี้','Today') : t('รายวัน','Daily');
      tag.dataset.today = String(today);
    }
    showFuelStatus();
    showGoldStatus();
    if (lifetimes.length) periodTimer = setTimeout(labelDailyPeriod, Math.min(...lifetimes));
  }
  function showFuelStatus() {
    const today = isSnapshotToday($('snapshot-fuel-date').dateTime);
    $('fuel-live-status').textContent = fuelState==='loaded'
      ? (today ? t('OR · อัปเดตอัตโนมัติ','OR · Automatically updated') : t('OR · ยังไม่ได้อัปเดตวันนี้','OR · Not yet updated today'))
      : fuelState==='loading' ? t('ข้อมูลสำรอง · กำลังตรวจ OR','Saved price · Checking OR')
      : t('ข้อมูลสำรอง · ตรวจ OR ไม่สำเร็จ','Saved price · OR update unavailable');
    if(fuelState!=='loaded') {
      const tag=$('fuel-period');
      tag.dataset.today='false';
      tag.textContent=t('รายวัน','Daily');
    }
  }
  function showGoldStatus(){
    const today=isSnapshotToday($('snapshot-gold-date').dateTime);
    $('gold-live-status').textContent=goldState==='loaded'
      ? (today?t('GoldPrice88 · อัปเดตอัตโนมัติ','GoldPrice88 · Automatically updated'):t('GoldPrice88 · รอประกาศวันนี้','GoldPrice88 · Awaiting today’s announcement'))
      :goldState==='loading'?t('ข้อมูลสำรอง · กำลังตรวจราคาทอง','Saved price · Checking gold')
      :t('ข้อมูลสำรอง · ตรวจราคาทองไม่สำเร็จ','Saved price · Gold update unavailable');
    if(goldState!=='loaded'){
      $('gold-period').dataset.today='false';$('gold-period').textContent=t('รายวัน','Daily');
    }
  }
  function applyGoldBaseline(prior){
    const card=document.querySelector('.gold');
    card.dataset.previousDate=prior?.date??'';
    for(const id of ['buy','sell']){
      const cell=$('snapshot-'+id).nextElementSibling;
      if(prior)cell.dataset.previous=String(prior[id]);else delete cell.dataset.previous;
    }
    showDailyChanges();
  }
  async function loadGold(){
    if(goldPending||Date.now()-goldLastCheck<300000)return;
    goldPending=true;goldLastCheck=Date.now();
    const card=document.querySelector('.gold');
    try{
      const reading=await fetchGold(card.dataset.liveUrl);
      if(Date.parse(reading.stamp)<Date.parse($('snapshot-gold-time').dateTime)||
        (reading.date===$('snapshot-gold-time').dateTime.slice(0,10)&&reading.round<Number($('snapshot-gold-time').dataset.issue)))
        throw new Error('Older gold snapshot');
      $('snapshot-gold-date').dateTime=reading.stamp;
      $('snapshot-gold-time').dateTime=reading.stamp;
      $('snapshot-gold-time').dataset.issue=String(reading.round);
      for(const id of ['buy','sell'])$('snapshot-'+id).nextElementSibling.querySelector('.quote').textContent=reading[id].toLocaleString('en-US');
      $('snapshot-gold-source').closest('a').href=reading.canonical;
      goldProvider=true;goldState='loaded';
      const priorDate=priorGoldDate(reading.date);
      if(goldBaseline?.date!==priorDate||goldBaseline.sell!==reading.previousClose)goldBaseline=null;
      applyGoldBaseline(goldBaseline);
      translateSnapshot();refreshCalculator();
      if(!goldBaseline){
        try{
          const prior=await fetchGold(card.dataset.dailyUrl+'?date='+priorDate,priorDate);
          if(prior.sell===reading.previousClose){goldBaseline=prior;applyGoldBaseline(prior);}
        }catch{/* A missing comparison must not invent a price. */}
      }
    }catch{
      goldState='unavailable';translateSnapshot();refreshCalculator();
    }finally{goldPending=false;}
  }
  async function loadOR() {
    const card=document.querySelector('.fuel');
    try {
      const separator=card.dataset.liveUrl.includes('?')?'&':'?';
      const reading=await fetchOR(card.dataset.liveUrl+separator+'v='+Math.floor(Date.now()/60000));
      if(Date.parse(reading.checkedAt)<Date.parse($('snapshot-fuel-date').dateTime))
        throw new Error('Older OR snapshot');
      $('snapshot-fuel-date').dateTime=reading.checkedAt;
      $('snapshot-fuel-time').dateTime=reading.effectiveAt;
      card.dataset.previousDate=reading.previous?reading.previousDate:'';
      for(const id of Object.keys(names)) {
        const cell=$('snapshot-'+id).nextElementSibling;
        cell.querySelector('.quote').textContent=money(reading.prices[id]);
        if(reading.previous) cell.dataset.previous=String(reading.previous.prices[id]);
        else delete cell.dataset.previous;
      }
      fuelState='loaded';
    } catch {
      fuelState='unavailable';
    }
    translateSnapshot();
    showDailyChanges();
    refreshCalculator();
  }
  window.addEventListener('pageshow', labelDailyPeriod);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {labelDailyPeriod();loadGold();}
  });

  function translateSnapshot() {
    labelDailyPeriod();
    const local = (id,opts) => new Date($(id).dateTime).toLocaleString(t('th-TH','en-GB'),{
      ...opts,timeZone:'Asia/Bangkok'
    });
    const date = id => local(id,{day:'numeric',month:'short',year:'numeric'});
    const time = id => local(id,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}) + t(' น.',' ICT');
    for (const asset of ['gold','fuel']) {
      const id = 'snapshot-'+asset+'-date';
      $(id).textContent = date(id) + ' · ' + time(id);
    }
    $('snapshot-gold-source').textContent=goldProvider?'GoldPrice88':t('สมาคมค้าทองคำ','Gold Traders Association');
    const number = $('snapshot-gold-time').dataset.issue;
    $('snapshot-gold-time').textContent = t('ประกาศครั้งที่ '+number+' เวลา ','Issue '+number+' · ') + time('snapshot-gold-time');
    $('snapshot-fuel-time').textContent = t('มีผลตั้งแต่ ','Effective ') + date('snapshot-fuel-time') + t(' เวลา ',' at ') + time('snapshot-fuel-time');
    for (const id of Object.keys(names)) {
      if (id !== 'g95') $('snapshot-'+id).textContent = t(...names[id]);
    }
  }

  function translate() {
    document.documentElement.lang = lang;
    document.title = 'Market Year · '+t('ราคาทองและน้ำมัน','Gold and fuel prices');
    for (const [id,pair] of Object.entries(copy)) $(id).textContent = t(...pair);
    for (const opt of product.options) opt.text = t(...names[opt.value]);
    for (const opt of year.options) opt.text = displayedYear(opt.value);
    for (const id of ['th','en']) $(id).setAttribute('aria-pressed',id === lang);
    $('open-calculator').setAttribute('aria-label',$('calc-name').textContent);
    $('close-calc').setAttribute('aria-label',t('ปิด','Close'));
    cursor.setAttribute('aria-label',t('เลือกเดือนในกราฟ','Chart month'));
    cursor.setAttribute('aria-describedby','chart-help');
    theme(document.documentElement.dataset.theme === 'dark');
    translateSnapshot();
    showDailyChanges();
    showOR();
    render();
  }

  function draw(month) {
    plot($('plot-image'), selection(), compare.checked ? data[otherYear()][product.value] : [],
      month, m => monthName(m,true), missing());
  }

  function inspect(month, redraw = false) {
    const y = Number(year.value), grade = product.value;
    const value = valueAt(data,y,grade,month);
    const change = monthlyChange(data,y,grade,month);
    const other = valueAt(data,otherYear(),grade,month);
    const price = value == null ? missing() : money(value)+' '+unit();
    if (preview == null) {
      const comparison = compare.checked ? ' · '+displayedYear(otherYear())+' '+(other == null ? missing() : money(other)+' '+unit()) : '';
      cursor.setAttribute('aria-valuetext',monthName(month)+' · '+price+comparison);
    }
    const changeText = change ? {
      up:t('เพิ่มขึ้น','Up'),down:t('ลดลง','Down'),flat:t('คงที่','Unchanged')
    }[change.direction] : '';
    const movement = change
      ? `<span class="${change.direction}">${changeText} ${signed(change.delta)} (${signed(change.percent)}%)</span> ${t('จากเดือนก่อน','vs previous month')}`
      : value != null ? t('ไม่มีข้อมูลเดือนก่อน','No previous month') : '';
    const comparison = compare.checked
      ? `<span class="other">${displayedYear(otherYear())} · ${other == null ? missing() : money(other)+' '+unit()}</span>` : '';
    status.innerHTML = `<div class="period">${monthName(month)}${comparison}</div>
      <div class="reading"><span>${value == null ? missing() : '<strong>'+money(value)+'</strong> '+unit()}</span>
        <span class="movement">${movement}</span></div>`;

    $('grades-date').textContent = monthName(month)+' · '+unit();
    for (const button of $('grade-list').children) {
      const id = button.dataset.grade;
      const v = valueAt(data,y,id,month), diff = monthlyChange(data,y,id,month);
      button.setAttribute('aria-pressed',id === grade);
      button.innerHTML = `<span>${$('snapshot-'+id).textContent}</span>${sparkline(data[y][id],month)}
        <span class="grade-price">${v == null ? '—' : money(v)}
        <small class="${diff?.direction ?? ''}">${diff ? signed(diff.delta) : '—'}</small></span>`;
    }
    for (const row of $('official-rows').rows) row.classList.toggle('current',Number(row.dataset.month) === month);
    if (redraw) draw(month);
    else selectMonth($('plot-image'),month);
  }

  function renderTable() {
    const grade = product.value, y = Number(year.value);
    $('official-caption').textContent = t(...names[grade])+' · '+displayedYear(y);
    $('official-rows').innerHTML = selection().map(([m,v]) => {
      const diff = monthlyChange(data,y,grade,m);
      return `<tr data-month="${m}"><th scope="row">${monthName(m,true)}</th><td>${precise(v)}</td>
        <td class="${diff?.direction ?? ''}">${diff ? signed(diff.delta) : '—'}</td></tr>`;
    }).join('');
    $('csv').href = 'data:text/csv;charset=utf-8,'+encodeURIComponent(csv(data,y,grade));
    $('csv').download = 'eppo-'+grade+'-'+y+'.csv';
  }

  function render() {
    $('official-retry').hidden = !error;
    if (!data) {
      status.textContent = error ? t('โหลดข้อมูล สนพ. ไม่สำเร็จ เปิดชุดข้อมูลด้านล่างได้','EPPO data unavailable. Open the source below.')
        : t('กำลังโหลดข้อมูล สนพ.…','Loading EPPO prices…');
      return;
    }
    product.disabled = year.disabled = chart.hidden = $('grades').hidden = false;
    $('official-table').hidden = $('compare-label').hidden = false;
    $('compare-title').textContent = t('เทียบปี ','Compare ')+displayedYear(otherYear());
    renderTable();
    inspect(+cursor.value, true);
  }

  // Animate deliberate dataset changes only, never resize or individual pointer events.
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function changeSeries(event) {
    preview = undefined;
    render();
    if (reducedMotion.matches) return;
    const image = $('plot-image');
    if (!image.querySelector('svg')) return;
    const toggle = event?.target === compare;
    if (toggle && compare.checked) {
      image.querySelector('.secondary').animate([
        {clipPath:'inset(0 100% 0 0)'}, {clipPath:'inset(0 0 0 0)'}
      ],{duration:310, easing:'cubic-bezier(.2,.8,.24,1)'});
    } else {
      image.querySelector('svg').animate([
        {opacity:.38, transform:'translateY(4px)'}, {opacity:1, transform:'none'}
      ],{duration:210, easing:'ease-out'});
    }
  }

  async function load() {
    error = false;
    render();
    try {
      const r = await fetch(new URL('../data/eppo-fuel-monthly.json', import.meta.url), {signal:AbortSignal.timeout(7000)});
      if (!r.ok) throw new Error('EPPO snapshot unavailable');
      data = parseOfficialFuel(await r.json());
    } catch {
      error = true;
    }
    if (data) cursor.value = selection().at(-1)[0];
    render();
  }

  for (const id of Object.keys(names)) {
    product.add(new Option('',id));
    const button = document.createElement('button');
    button.dataset.grade = id;
    button.onclick = () => { if (product.value !== id) { product.value = id; changeSeries(); } };
    $('grade-list').append(button);
  }
  for (const id of ['th','en']) $(id).onclick = () => {
    lang = id;
    try { localStorage.setItem('market-year-language', id); } catch {}
    translate();
  };
  matchMedia('(prefers-color-scheme: dark)').onchange = event => {
    try { if (localStorage.getItem('market-year-theme')) return; } catch {}
    theme(event.matches);
  };
  $('theme').onclick = () => {
    theme(document.documentElement.dataset.theme !== 'dark');
    try { localStorage.setItem('market-year-theme',document.documentElement.dataset.theme); } catch {}
  };
  frame.closest('details').ontoggle = showOR;
  product.onchange = year.onchange = compare.onchange = changeSeries;
  // Mouse hover previews a month. Click, touch and arrow keys commit it.
  cursor.onpointermove = e => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const rect = cursor.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX-rect.left-11)/(rect.width-22)));
    const month = 1+Math.round(x*11);
    if (preview === month || (preview == null && +cursor.value === month)) return;
    preview = month;
    inspect(month);
  };
  cursor.onpointerleave = cursor.onfocus = cursor.onkeydown = () => {
    if (preview == null) return;
    preview = undefined;
    inspect(+cursor.value);
  };
  cursor.oninput = () => { preview = undefined; inspect(+cursor.value); };
  new ResizeObserver(() => { if (data) draw(preview ?? +cursor.value); }).observe(chart);
  $('official-retry').onclick = async () => {
    await load();
    (error ? $('official-retry') : product).focus();
  };
  const refreshCalculator=setupCalculator(t,names,money);
  translate();
  load();
  loadOR();
  loadGold();
  setInterval(()=>{if(!document.hidden)loadGold();},300000);
}

if (typeof document !== 'undefined') mountOfficialFuel();
