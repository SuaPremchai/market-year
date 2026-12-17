import {groups, readGroup, monthView, change, chartPath} from './prices.mjs';

const $ = id => document.getElementById(id);
const series = $('series'), year = $('year');
const selectedYear = () => Number(year.value) - 543;
let lang = 'th', data = [], month, preferred, generation = 0, message = '';
try { if (localStorage.getItem('market-year-language') === 'en') lang = 'en'; } catch {}
const t = (th, en) => lang === 'th' ? th : en;
const name = asset => t(...asset.names);
const unit = asset => t(...asset.units);
const format = (asset, value) => value.toLocaleString('en-US', {
  minimumFractionDigits: asset.decimals, maximumFractionDigits: 2
});
const price = (asset, value) => format(asset, value) + ' ' + unit(asset);
const dateText = (day, options = {day:'numeric', month:'short', year:'numeric'}) =>
  new Date(day).toLocaleDateString(t('th-TH','en-GB'), {...options, timeZone:'UTC'});
const monthText = () => dateText(Date.UTC(selectedYear(), month, 1), {month:'long', year:'numeric'});
const current = () => data.find(asset => asset.id === series.value);
const messages = {
  loading: ['กำลังโหลดข้อมูล…', 'Loading prices…'],
  partial: ['บางหมวดโหลดไม่ได้ ยังดูหมวดที่พร้อมได้', 'Some categories failed to load. Available prices are shown.'],
  error: ['โหลดข้อมูลของปีนี้ไม่ได้', 'Could not load prices for this year.'],
};
const labels = {
  'asset-label': ['สินทรัพย์', 'Asset'], 'year-label': ['ปี พ.ศ.', 'Year'],
  retry: ['ลองโหลดข้อมูลอีกครั้ง', 'Retry'],
  simulation: ['ข้อมูลจำลอง', 'Simulated data'], available: ['มีข้อมูล', 'With data'], missing: ['ไม่มีข้อมูล', 'No data'],
  'table-title': ['ดูแบบตาราง', 'View as table'], 'date-label': ['วันที่', 'Date'], 'price-label': ['ราคา', 'Price'],
  sources: ['แหล่งข้อมูล', 'Sources'], 'or-title': ['กระดานราคาน้ำมัน OR', 'OR fuel price board'],
  'or-note': ['ข้อมูลจาก OR แยกจากกราฟจำลองด้านบน', 'OR publishes this board separately from the simulated chart.'],
  'or-link': ['เปิดหน้าราคาต้นทาง', 'Visit OR']
};

function showMessage(key) {
  message = key;
  $('status').textContent = key ? t(...messages[key]) : '';
  $('retry').hidden = !['partial','error'].includes(key);
}

function updateSource() {
  const frame = document.querySelector('.source iframe');
  if (!frame) return;
  frame.title = $('or-title').textContent;
  if (frame.closest('details').open) {
    const src = frame.dataset.src + '?lang=' + lang;
    if (frame.src !== src) frame.src = src;
  }
}

function translate() {
  document.documentElement.lang = lang;
  document.title = 'Market Year · ' + t('กระดานราคา', 'Price board');
  for (const [id, pair] of Object.entries(labels)) $(id).textContent = t(...pair);
  document.querySelector('.calendar').ariaLabel = t('ปฏิทินราคา', 'Price calendar');
  updateSource();
  for (const id of ['th', 'en']) $(id).setAttribute('aria-pressed', id === lang);
  for (const option of year.options) option.text = t(option.value, String(Number(option.value) - 543));
  for (const option of series.options) option.text = name(data.find(a => a.id === option.value));
  showMessage(message);
  if (data.length) { draw(); drawLatest(); }
}

function quote(asset, point, previous) {
  const diff = change(point.value, previous?.value);
  const state = diff?.state ?? '';
  const status = {
    up: t('▲ เพิ่มขึ้น','▲ Up'), down: t('▼ ลดลง','▼ Down'), flat: t('คงที่','Unchanged')
  };
  const movement = diff
    ? status[state] + ' ' + diff.sign + format(asset, diff.amount) + ' (' + diff.sign + diff.percent + '%)'
    : t('ไม่มีรอบก่อนให้เปรียบเทียบ', 'No previous price');
  return `<span class="amount"><strong class="value ${state}">${format(asset, point.value)}</strong> ${unit(asset)}</span>
    <span class="change ${state}">${movement}</span>`;
}

function drawLatest() {
  $('latest').textContent = t('ราคาล่าสุดในปี ', 'Latest prices in ') + year.selectedOptions[0].text + t(' · ข้อมูลจำลอง',' · Simulated');
  $('cards').innerHTML = ['goldSell','diesel','mu','ant'].map(id => data.find(a => a.id === id))
    .filter(Boolean).map(asset => {
      const last = asset.points.at(-1);
      return `<button data-id="${asset.id}"><span class="asset">${name(asset)}</span>
        ${quote(asset, last, asset.points.at(-2))}
        <time datetime="${last.date}">${dateText(last.date)}</time></button>`;
    }).join('');
}

function plot(asset, points, selected) {
  const chart = $('chart');
  $('chart-sub').textContent = t('ราคา', 'Price') + ' (' + unit(asset) + ')';
  if (!selected) {
    chart.replaceChildren();
    return;
  }
  const width = chart.clientWidth, height = chart.clientHeight;
  const low = Math.min(...points.map(p => p.value)), high = Math.max(...points.map(p => p.value));
  // Space ticks in whole price increments even when the series is constant.
  const quantum = 10 ** -asset.decimals;
  const count = width < 430 ? 3 : 5;
  const step = Math.max(quantum, Math.ceil((high-low) / (count-1) / quantum - 1e-8) * quantum);
  const base = Math.max(0, low - Math.floor(((count-1)*step - (high-low)) / (2*quantum) + 1e-8) * quantum);
  const ticks = Array.from({length: count}, (_,i) => format(asset, base + step*i));
  const left = Math.max(...ticks.map(s => s.length)) * 8 + 14, right = width - 19;
  const bottom = height - 35, top = 16;
  const start = Date.parse(points[0].date), span = Date.parse(points.at(-1).date) - start;
  const coords = points.map(p => [
    left + (right-left) * (span ? (Date.parse(p.date) - start)/span : .5),
    bottom - (p.value-base) / (step*(count-1)) * (bottom-top)
  ]);
  const [x,y] = coords[points.indexOf(selected)];
  const grid = ticks.map((label,i) => {
    const h = bottom - i*(bottom-top)/(count-1);
    return `<path d="M${left} ${h}H${right}" class="grid"/><text x="${left-12}" y="${h+5}" text-anchor="end">${label}</text>`;
  });
  let lastLabel = -Infinity;
  const markers = points.map((point,i) => {
    const [cx,cy] = coords[i];
    const chosen = point === selected;
    const dot = chosen ? '' : `<circle cx="${cx}" cy="${cy}" r="4" />`;
    // Prioritise the selected day when labels would overlap.
    if (!chosen && (Math.abs(cx-x) < 34 || cx-lastLabel < 34)) return dot;
    lastLabel = cx;
    return dot + `<text x="${cx}" y="${height-8}" text-anchor="middle" class="${chosen?'active':''}">${Number(point.date.slice(-2))}</text>`;
  });
  const label = [name(asset), dateText(selected.date), price(asset, selected.value), $('simulation').textContent].join(' · ');
  chart.innerHTML = `<svg width="100%" height="100%" role="img" aria-label="${label}">
    ${grid.join('')}
    <path class="guide" d="M${x} ${top}V${bottom}"/>
    <path class="line" d="${chartPath(points,coords)}"/>
    <text x="${left-12}" y="${height-8}" text-anchor="end">${dateText(selected.date,{month:'short'})}</text>
    ${markers.join('')}
    <circle class="selection" cx="${x}" cy="${y}" r="7" data-selected-point="${selected.date}" data-price="${selected.value}"/>
  </svg>`;
}

function draw() {
  const asset = current();
  if (!asset) return;
  const {visible, selected, previous} = monthView(asset.points, month, preferred);
  const date = selected ? dateText(selected.date, {dateStyle:'long'}) : monthText();
  const comparison = previous ? t('เทียบกับ ', 'vs ') + dateText(previous.date) : '';
  $('day-detail').innerHTML = `<div class="headline"><h2 id="selected-name">${name(asset)}</h2><span>${date}</span></div>
    ${selected ? `<div class="reading">${quote(asset,selected,previous)}<span class="comparison">${comparison}</span></div>`
      : `<p>${t('เดือนนี้ไม่มีข้อมูล', 'No data for this month')}</p>`}`;
  document.querySelector('.plot').classList.toggle('no-data', !selected);
  plot(asset,visible,selected);
  const prices = new Map(asset.points.map(p => [p.date, price(asset, p.value)]));
  if (window.marketCalendar) {
    window.marketCalendar($('shadcn-calendar'), {
      year:selectedYear(), month, active:selected?.date, prices, lang,
      onChange: day => { preferred = day; draw(); },
      onMonthChange: next => { month = next; draw(); }
    });
  } else {
    $('shadcn-calendar').textContent = t('โหลดปฏิทินไม่ได้ เลือกวันที่จากตาราง', 'Calendar unavailable. Select a date in the table.');
    document.querySelector('.key').hidden = true;
    $('table-view').open = true;
  }
  $('caption').textContent = [name(asset), monthText(), $('simulation').textContent].join(' · ');
  $('rows').innerHTML = visible.slice().reverse().map(p =>
    `<tr><td><button data-day="${p.date}" aria-pressed="${p === selected}">${dateText(p.date)}</button></td>
      <td>${price(asset, p.value)}</td></tr>`).join('') ||
    `<tr><td colspan="2">${t('เดือนนี้ไม่มีข้อมูล','No data for this month')}</td></tr>`;
}

function selectAsset(id) {
  series.value = id;
  preferred = current().points.at(-1).date;
  month = Number(preferred.slice(5,7))-1;
  draw();
}

async function loadYear() {
  const gen = ++generation, y = selectedYear(), prior = series.value;
  data = [];
  showMessage('loading');
  $('board').hidden = series.disabled = true;
  for (const id of ['day-detail','chart','rows','cards']) $(id).replaceChildren();
  series.replaceChildren();
  const results = await Promise.allSettled(Object.keys(groups).map(async group => {
    const response = await fetch('./data/'+y+'/'+group+'.json', {signal:AbortSignal.timeout(7000)});
    if (!response.ok) throw Error('data unavailable');
    return readGroup(await response.json(),group,y);
  }));
  if (gen !== generation) return;
  data = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
  if (!data.length) return showMessage('error');
  series.replaceChildren(...data.map(asset => new Option(name(asset),asset.id)));
  $('board').hidden = series.disabled = false;
  showMessage(results.some(r => r.status === 'rejected') ? 'partial' : '');
  drawLatest();
  selectAsset([prior,'goldSell'].find(id => data.some(a => a.id === id)) ?? data[0].id);
}

document.querySelector('.source details').ontoggle = updateSource;
year.onchange = loadYear;
series.onchange = () => {
  // Keep the chosen day for comparisons when both assets cover it.
  if (monthView(current().points, month, preferred).visible.length) draw();
  else selectAsset(series.value);
};
$('retry').onclick = () => { year.focus(); loadYear(); };
$('cards').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  selectAsset(button.dataset.id);
  series.focus();
  window.scrollTo(0,0);
};
$('rows').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  preferred = button.dataset.day;
  draw();
  $('rows').querySelector('[aria-pressed=true]').focus();
};
for (const id of ['th','en']) $(id).onclick = () => {
  lang = id;
  try { localStorage.setItem('market-year-language', lang); } catch {}
  translate();
};
new ResizeObserver(() => {
  if (!current()) return;
  const {visible, selected} = monthView(current().points, month, preferred);
  plot(current(), visible, selected);
}).observe($('chart'));
translate();
loadYear();
