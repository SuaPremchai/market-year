// A missing observation is a gap. Do not connect or compare non-adjacent months.
export function runs(points) {
  const segments = [];
  for (const point of points) {
    if (segments.at(-1)?.at(-1)[0] !== point[0]-1) segments.push([]);
    segments.at(-1).push(point);
  }
  return segments;
}

export function valueAt(years, year, grade, month) {
  return years[year]?.[grade].find(([m]) => m === month)?.[1];
}

export function monthlyChange(years, year, grade, month) {
  const price = valueAt(years, year, grade, month);
  const previous = month === 1
    ? valueAt(years, year-1, grade, 12)
    : valueAt(years, year, grade, month-1);
  if (price == null || previous == null) return null;
  const delta = price - previous;
  return {delta, percent: 100*delta/previous, direction: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'};
}

export function csv(years, year, grade) {
  return ['month,grade,WT.AVG (THB/L)', ...years[year][grade].map(([m,v]) =>
    year+'-'+String(m).padStart(2,'0')+','+grade+','+v)].join('\r\n');
}

function line(points, x, y) {
  return points.map(([m,v],i) => (i ? 'L' : 'M') + x(m) + ' ' + y(v)).join(' ');
}

export function sparkline(points, selected) {
  const values = points.map(p => p[1]);
  const low = Math.min(...values), span = Math.max(...values) - low;
  const x = m => 4 + (m-1)*7;
  const y = v => span ? 27 - (v-low)*22/span : 16;
  const paths = runs(points).map(segment => segment.length === 1
    ? `<circle cx="${x(segment[0][0])}" cy="${y(segment[0][1])}" r="2"/>`
    : `<path d="${line(segment,x,y)}"/>`).join('');
  const target = points.find(p => p[0] === selected);
  const marker = target ? `<circle cx="${x(selected)}" cy="${y(target[1])}" r="3"/>` : '';
  return `<svg aria-hidden="true" viewBox="0 0 85 32">${paths}${marker}</svg>`;
}

// Choose round, evenly spaced ticks for the combined domain of both years.
function scale(values) {
  const min = Math.min(...values), max = Math.max(...values);
  const span = Math.max(max-min, 0.1);
  const power = 10**Math.floor(Math.log10(span/4));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n*power >= span/4)*power;
  const start = Math.floor(min/step);
  const end = Math.ceil(max/step);
  const floor = start === end ? start-1 : start;
  const count = Math.max(2, end-floor);
  return Array.from({length: count+1}, (_,i) => Number(((floor+i)*step).toFixed(4)));
}

export function plot(host, points, comparison, selected, monthName, noData) {
  const width = host.clientWidth, height = host.clientHeight;
  if (!width || !height) return;
  const ticks = scale([...points,...comparison].map(p => p[1]));
  const left = 38, right = width - 20, top = 14, bottom = height - 34;
  const step = (right-left)/11;
  const x = m => left + (m-1)*step;
  const y = v => bottom - (bottom-top)*(v-ticks[0])/(ticks.at(-1)-ticks[0]);
  const months = Array.from({length:12}, (_,i) => i+1);
  const prices = new Map(points);
  const grid = ticks.map(v => `<path class="grid" d="M${left} ${y(v)}H${right}"/>
    <text x="${left-10}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('');
  const labels = months.map(m => {
    return `<text x="${x(m)}" y="${height-9}" text-anchor="middle" data-tick="${m}">${monthName(m)}</text>`;
  }).join('');
  const missing = runs(months.filter(m => !prices.has(m)).map(m => [m])).map(group => {
    const begin = Math.max(left, x(group[0][0])-step/2);
    const end = Math.min(right,x(group.at(-1)[0])+step/2);
    const caption = !comparison.length && end-begin > 93
      ? `<text x="${(begin+end)/2}" y="${(top+bottom)/2}" text-anchor="middle">${noData}</text>` : '';
    return `<rect x="${begin}" y="${top}" width="${end-begin}" height="${bottom-top}" fill="url(#hatch)"/>${caption}`;
  }).join('');
  const area = runs(points).map(group => `<path class="area" d="${line(group,x,y)}V${bottom}H${x(group[0][0])}Z"/>`).join('');
  const series = (list, cls) => {
    const paths = runs(list).map(group=>`<path d="${line(group,x,y)}"/>`).join('');
    const dots = list.map(([m,v])=>`<circle cx="${x(m)}" cy="${y(v)}" r="2.7" data-month="${m}"/>`).join('');
    return `<g class="${cls}">${paths}${dots}</g>`;
  };
  host.innerHTML = `<svg width="100%" height="100%">
    <defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse">
    <path d="M0 7L7 0" class="stripe"/></pattern></defs>
    ${grid}${missing}${area}
    <path class="guide" d="M0 ${top}V${bottom}"/>
    ${series(comparison,'secondary')}${series(points,'primary-line')}${labels}
  </svg>`;
  selectMonth(host,selected);
}

// Move only the guide and emphasis during scrubbing. Never tween the data itself.
export function selectMonth(host, selected) {
  const ticks = host.querySelectorAll('[data-tick]');
  if (!ticks.length) return;
  const x = tick => Number(tick.getAttribute('x'));
  const position = x(ticks[selected-1]);
  const compact = x(ticks[1])-x(ticks[0]) < 37;
  host.querySelector('.guide').style.transform = 'translateX('+position+'px)';
  for (const tick of ticks) {
    const m = Number(tick.dataset.tick);
    const hide = m !== selected && compact && (m%2 === 0 || Math.abs(m-selected)<2);
    tick.style.display = hide ? 'none' : '';
    tick.classList.toggle('active',m===selected);
  }
  for (const point of host.querySelectorAll('circle[data-month]')) {
    point.classList.toggle('chosen',Number(point.dataset.month) === selected);
  }
}
