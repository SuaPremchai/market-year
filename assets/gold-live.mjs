// GoldPrice88 publishes the v1 current/daily JSON for attributed display.
// No key or database; use only the latest quote and preceding calendar day's close.
export const GOLD_CURRENT='https://goldprice88.com/api/v1/gold/current';
export const GOLD_DAILY='https://goldprice88.com/api/v1/gold/daily';
const ISO=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/;
export function priorGoldDate(date){
  return new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
}
function safeURL(value,hosts){
  try {const u=new URL(value);return u.protocol==='https:' && !u.username && !u.password && !u.port && hosts.includes(u.hostname);}
  catch {return false;}
}
export function validateGold(body,now=new Date(),requestedDate=null){
  const stamp=body?.updated_at, date=body?.date_iso, round=body?.round;
  if(body?.status!=='ok'||typeof stamp!=='string'||!ISO.test(stamp)||
     !Number.isFinite(Date.parse(stamp))||Date.parse(stamp)>now.getTime()||
     new Date(Date.parse(stamp)+7*3600000).toISOString().slice(0,19)!==stamp.slice(0,19)||
     stamp.slice(0,10)!==date||stamp.slice(11,16)!==body.time||!Number.isInteger(round)||round<1)
    throw new Error('Invalid gold timestamp');
  const {buy,sell}=body.bar??{}, facts=body.retrieval?.facts, citation=body.retrieval?.citation;
  if(![buy,sell].every(v=>Number.isFinite(v)&&v>0)||buy>sell||
    facts?.gold_purity_percent!==96.5||facts.unit!=='THB per one baht-weight'||
    facts.gold_bar_buy!==buy||facts.gold_bar_sell!==sell||body.stats?.close!==sell||
    body.stats?.updates!==round||citation?.source_date_iso!==date||
    citation?.source_time_bangkok!==body.time||citation?.announcement_round!==round||
    citation?.snapshot_id!==date+'-r'+round||citation?.source_url!==body.source?.url||
    !safeURL(body.source?.url,['classic.goldtraders.or.th','sideb.goldtraders.or.th','www.goldtraders.or.th','goldtraders.or.th'])||
    !safeURL(body.canonical_url,['goldprice88.com'])||citation?.canonical_daily_record!==body.canonical_url)
    throw new Error('Invalid gold quote or provenance');
  if(requestedDate&&(date!==requestedDate||body.retrieval?.state!=='verified_daily_record'||
      body.retrieval.matches_requested_date!==true))throw new Error('Wrong daily gold record');
  return {date,stamp,round,buy,sell,canonical:body.canonical_url,previousClose:body.stats.previous_close};
}
export async function fetchGold(url,requestedDate=null,fetcher=fetch){
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8000);
  try{
    const r=await fetcher(url,{signal:controller.signal,cache:'no-store'});
    if(!r.ok)throw new Error('Gold source unavailable');
    return validateGold(await r.json(),new Date(),requestedDate);
  }finally{clearTimeout(timer);}
}
