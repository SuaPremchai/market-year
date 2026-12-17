export const groups = {
  gold: {goldBuy: ['ทองแท่ง · รับซื้อ', 'Gold bullion · Buy'], goldSell: ['ทองแท่ง · ขายออก', 'Gold bullion · Sell']},
  fuel: {
    diesel: ['ดีเซล B7', 'Diesel B7'], g95: ['แก๊สโซฮอล์ 95', 'Gasohol 95'],
    g91: ['แก๊สโซฮอล์ 91', 'Gasohol 91'], e20: ['แก๊สโซฮอล์ E20', 'Gasohol E20']
  },
  stocks: {mu: ['MU', 'MU'], ant: ['ANT', 'ANT']}
};
const units = {gold: ['บาท', 'THB'], fuel: ['บาท/ลิตร', 'THB/L'], stocks: ['USD', 'USD']};

export function readGroup(body, group, year) {
  const names = groups[group];
  if (body.year !== year || body.demo !== true || !Array.isArray(body.series) ||
      body.series.length !== Object.keys(names).length) throw Error('invalid dataset');
  const ids = new Set();
  return body.series.map(({id, points}) => {
    if (typeof id !== 'string' || !Object.hasOwn(names,id) || ids.has(id) ||
        !Array.isArray(points) || !points.length || points.length > 366) throw Error('invalid series');
    ids.add(id);
    let previous = '';
    for (const {date, value} of points) {
      if (typeof date !== 'string' || !date.startsWith(year + '-') || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          date <= previous || !Number.isFinite(value) || value <= 0) throw Error('invalid observation');
      const d = new Date(date);
      if (Number.isNaN(+d) || d.toISOString().slice(0,10) !== date) throw Error('invalid date');
      previous = date;
    }
    return {id, names: names[id], units: units[group], points, decimals: group === 'gold' ? 0 : 2};
  });
}

// Dates are ISO calendar days. Never infer missing days or a timestamp.
export function monthView(points, month, preferred) {
  const visible = points.filter(p => Number(p.date.slice(5,7)) === month + 1);
  const selected = visible.find(p => p.date === preferred) ?? visible.at(-1);
  return {visible, selected, previous: points[points.indexOf(selected) - 1]};
}

export function change(value, previous) {
  if (previous == null) return null;
  const delta = value - previous;
  return {
    state: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat',
    sign: delta > 0 ? '+' : delta < 0 ? '−' : '',
    amount: Math.abs(delta),
    percent: (Math.abs(delta) * 100 / previous).toFixed(2)
  };
}

export function chartPath(points, coords) {
  return points.map(({date}, i) => {
    const consecutive = i > 0 && Date.parse(date) - Date.parse(points[i-1].date) === 86400000;
    return (consecutive ? 'L' : 'M') + coords[i].join(' ');
  }).join(' ');
}
