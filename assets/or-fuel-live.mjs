const SOURCE = 'https://orapiweb.pttor.com/oilservice/OilPrice.asmx';
const IDS = ['diesel','g95','g91','e20'];
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/;
function timestamp(value) {
  if (typeof value !== 'string' || !ISO.test(value)) throw new Error('Invalid OR time');
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(ms+7*3600000).toISOString().slice(0,19)!==value.slice(0,19))
    throw new Error('Invalid OR calendar time');
  return ms;
}
function prices(value) {
  if (!value || Object.keys(value).length!==IDS.length ||
      !IDS.every(id => Number.isFinite(value[id]) && value[id]>0 &&
        Math.abs(value[id]*100-Math.round(value[id]*100))<1e-7))
    throw new Error('Invalid OR price data');
}
export function validateOR(body, now = new Date()) {
  if (body?.schema!==1 || body.source!==SOURCE || body.unit!=='THB/L' || body.scope!=='Bangkok')
    throw new Error('Invalid OR source');
  const checked=timestamp(body.checkedAt), effective=timestamp(body.effectiveAt);
  if (checked>now.getTime() || effective>checked) throw new Error('Future OR time');
  prices(body.prices);
  const prior= new Date(Date.parse(body.checkedAt.slice(0,10))-86400000).toISOString().slice(0,10);
  if (body.previousDate!==prior) throw new Error('Invalid OR baseline date');
  if (body.previous!==null) {
    if (!body.previous || timestamp(body.previous.effectiveAt)>=Date.parse(prior+'T00:00:00+07:00')+86400000)
      throw new Error('Invalid OR baseline effective date');
    prices(body.previous.prices);
  }
  return body;
}
export async function fetchOR(url, fetcher=fetch) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),8000);
  try {
    const resp = await fetcher(url,{signal:controller.signal,cache:'no-store'});
    if (!resp.ok) throw new Error('OR snapshot unavailable');
    return validateOR(await resp.json());
  } finally { clearTimeout(timer); }
}
