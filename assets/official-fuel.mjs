
const $ = id => document.getElementById(id);
const source = 'https://catalog.eppo.go.th/dataset/33ee54ae-0967-46a5-945d-40cdb12cda4f/resource/079c3c22-d46d-4c05-965f-17d44b922e53';
const names = {
  diesel: ['ดีเซล B7','Diesel B7'], g95: ['แก๊สโซฮอล์ 95 (E10)','Gasohol 95 (E10)'],
  g91: ['แก๊สโซฮอล์ 91','Gasohol 91'], e20: ['แก๊สโซฮอล์ E20','Gasohol E20']
};
const pairs = {
  'official-title': ['ราคาน้ำมันย้อนหลังรายเดือน','Monthly fuel price history'],
  'daily-snapshot-title': ['ราคาทองและน้ำมันรายวัน','Daily gold and fuel prices'],
  'snapshot-date': ['17 ธ.ค. 2569 · รอบ 09:30 น. (ไทย)','17 Dec 2026 · 09:30 ICT snapshot'],
  'snapshot-gold': ['ทองคำแท่ง 96.5%','Thai gold bar 96.5%'],
  'snapshot-gold-time': ['ประกาศครั้งที่ 2 เวลา 09:28 น.','Second announcement at 09:28 ICT'],
  'snapshot-gold-source': ['สมาคมค้าทองคำ','Gold Traders Association'],
  'snapshot-buy': ['ร้านรับซื้อ','Dealer buys'],
  'snapshot-sell': ['ร้านขายออก','Dealer sells'],
  'snapshot-gold-unit': ['บาทต่อทองคำ 1 บาท','THB per baht-weight of gold'],
  'snapshot-fuel': ['น้ำมัน PTT Station กทม. และปริมณฑล','PTT Station · Bangkok and vicinity'],
  'snapshot-fuel-time': ['มีผลตั้งแต่ 12 ธ.ค. 2569 เวลา 05:00 น.','Effective 12 Dec 2026 at 05:00 ICT'],
  'snapshot-diesel': ['ดีเซล B7','Diesel B7'],
  'snapshot-g95': ['แก๊สโซฮอล์ 95','Gasohol 95'],
  'snapshot-g91': ['แก๊สโซฮอล์ 91','Gasohol 91'],
  'snapshot-e20': ['แก๊สโซฮอล์ E20','Gasohol E20'],
  'snapshot-fuel-unit': ['บาท/ลิตร ไม่รวมภาษีบำรุงท้องที่ (ถ้ามี)','THB/L excluding applicable local tax'],
  'official-description': ['ค่าเฉลี่ยถ่วงน้ำหนักรายเดือนของ สนพ. ไม่ใช่ราคาปั๊มรายวัน','EPPO monthly weighted averages, not daily station prices'],
  'official-year-label': ['ปี พ.ศ.','Year'],
  'official-product-label': ['ชนิดน้ำมัน','Fuel grade'],
  'official-table-label': ['ดูราคาจริงแบบตาราง','View actual prices as a table'],
  'official-month-label': ['เดือน','Month'],
  'official-price-label': ['บาท/ลิตร','THB/L'],
  'eppo-link': ['ชุดข้อมูลต้นทาง สนพ. (Open Data Common)','EPPO source dataset (Open Data Common)'],
  'market-links-label': ['ราคาจริงจากต้นทาง (ยังไม่มีกราฟบนเว็บนี้):','Publisher quotes (not charted here):'],
  'gold-link': ['ทองไทย','Thai gold'],
  'daily-title': ['ราคารายวันจากต้นทาง','Daily prices from publishers'],
  'or-title': ['กระดานราคาน้ำมันล่าสุดจาก OR','Current OR fuel price board'],
  'or-note': ['ข้อมูลจริงจาก OR แยกจากกราฟเฉลี่ยรายเดือน','Publisher-hosted OR prices, separate from the monthly averages.'],
  'or-link': ['ดูราคาปัจจุบันและย้อนหลังที่ OR','Current and historical prices at OR'],
  'official-retry': ['ลองโหลดใหม่','Retry']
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

export function mountOfficialFuel() {
  const year = $('official-year'), product = $('official-product'), status = $('official-status'), chart = $('official-chart');
  const frame = document.querySelector('.source iframe');
  let data, error = false, lang = 'th';
  try { if (localStorage.getItem('market-year-language') === 'en') lang = 'en'; } catch {}
  function showOR() {
    frame.title = $('or-title').textContent;
    if (frame.closest('details').open) {
      const url = frame.dataset.src + '?lang=' + lang;
      if (frame.src !== url) frame.src = url;
    }
  }
  frame.closest('details').ontoggle = showOR;
  for (const id of Object.keys(names)) product.append(new Option('', id));
  function render() {
    const en = lang === 'en';
    const t = (th,enText) => en ? enText : th;
    const unit = t('บาท/ลิตร','THB/L');
    const date = (month, short = false) => new Intl.DateTimeFormat(en ? 'en-GB' : 'th-TH',{
      timeZone:'UTC', month:short ? 'short' : 'long', ...(short ? {} : {year:'numeric'})
    }).format(new Date(Date.UTC(Number(year.value),month-1,1)));
    const fmt = n => n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:4});
    for (const [id, pair] of Object.entries(pairs)) $(id).textContent = t(...pair);
    for (const opt of product.options) opt.textContent = t(...names[opt.value]);
    for (const opt of year.options) opt.textContent = t(Number(opt.value)+543,opt.value);
    document.documentElement.lang = lang;
    for (const id of ['th','en']) $(id).setAttribute('aria-pressed',id === lang);
    showOR();
    $('official-retry').hidden = !error;
    if (!data) {
      status.textContent = error ? t('โหลดข้อมูล สนพ. ไม่สำเร็จ เปิดชุดข้อมูลต้นทางได้ด้านล่าง','Could not load EPPO data. Open the source below.')
        : t('กำลังโหลดข้อมูล สนพ.…','Loading EPPO prices…');
      return;
    }
    const points = data[year.value][product.value];
    const [m,v] = points.at(-1);
    status.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = fmt(v);
    status.append(date(m)+' · ', strong, ' '+unit);
    $('official-table').hidden = false;
    $('official-caption').textContent = t(...names[product.value])+' · '+year.selectedOptions[0].text;
    $('official-rows').replaceChildren(...points.map(([m,v]) => {
      const tr = document.createElement('tr');
      for (const value of [date(m),fmt(v)]) tr.insertCell().textContent = value;
      return tr;
    }));
    const low = Math.min(...points.map(p=>p[1]))-.25;
    const high = Math.max(...points.map(p=>p[1]))+.25;
    const x = m => 31+(m-1)*29;
    const coords = points.map(([m,v]) => [x(m), 105 - 85*(v-low)/(high-low)]);
    const path = coords.map(([cx,cy],i) => (i && points[i][0] === points[i-1][0]+1 ? 'L' : 'M')+cx+' '+cy).join(' ');
    const ticks = [1,4,7,10,12].map(m => '<text x="'+x(m)+'" y="131" text-anchor="middle">'+date(m,true)+'</text>');
    chart.innerHTML = '<svg viewBox="0 0 370 142"><path class="grid" d="M31 111H350"/><path class="line" d="'+path+'"/>'+
      coords.map(([cx,cy]) => '<circle cx="'+cx+'" cy="'+cy+'" r="3"/>').join('')+ticks.join('')+'</svg>';
  }
  for (const id of ['th','en']) $(id).onclick = () => {
    lang = id;
    try { localStorage.setItem('market-year-language', id); } catch {}
    render();
  };
  function load() {
    error = false;
    render();
    fetch(new URL('../data/eppo-fuel-monthly.json', import.meta.url), {signal:AbortSignal.timeout(7000)})
      .then(r => { if (!r.ok) throw new Error('EPPO snapshot unavailable'); return r.json(); })
      .then(body => { data = parseOfficialFuel(body); render(); })
      .catch(() => { error = true; render(); });
  }
  product.onchange = year.onchange = render;
  $('official-retry').onclick = load;
  load();
}

if (typeof document !== 'undefined') mountOfficialFuel();
