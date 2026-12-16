import assert from 'node:assert/strict';
import { parseBoatNerdTime, vesselFacts, buildLedger } from '../lib/fact-ledger.js';
import { buildLedgerEdition, verifyMorningEdition } from '../lib/ledger-edition.js';
import { wireItems, comparisons } from '../lib/morning-desk.js';
import { withCheckedStory } from '../lib/story-writer.js';
import { produceEdition } from '../lib/editor.js';
import { renderHome } from '../lib/routes/home.js';
import { buildIssuePage } from '../api/issue-page/[date].js';
import { renderJsonFeed, renderRssFeed } from '../lib/routes/sitemap.js';
import { makeRedis, getIssues } from '../lib/store.js';
import { buildPostHtml } from '../lib/publisher.js';

// Synthetic, local publication attempt. Never calls the model, archive, or feeds.
const date = '2026-12-16';
const now = new Date('2026-12-16T11:00:00Z');
const earlier = new Date('2026-12-15T11:00:00Z');
const iso = now.toISOString();
const ports = ['Detroit River', 'Soo Locks', 'Welland Canal', 'Port Huron', 'Saginaw', 'Duluth / Superior'];
const vessel = { name: 'EXAMPLE LAKER', timestamp: '12-16-2026 05:35', location: 'Algonac', watchPoint: 'Dossin Museum / Detroit',
  eta: '12-16-2026 08:35', direction: 'Downbound', destination: 'UNKNOWN' };
const news = { postTitle: 'Example Shipping to Double Great Lakes Capacity in 2028', publishedAt: '2026-12-16T05:05:00.000Z',
  url: 'https://www.boatnerd.com/news/example/', stories: [{ body: 'Example Shipping plans to add a second ship to its Great Lakes service in 2028. The proposal includes four new itineraries.' }] };
const data = {
  aisPassages: ports.map((port, i) => ({ port, status: i === 5 ? 'error' : 'ok', vessels: i ? [] : [vessel], fetched_at: iso })),
  waterLevels: ['Lake Superior','Lake Huron','Lake Erie'].map((lake,i) => ({ lake, stationName:'Gauge '+i, stationId:'906300'+i, level_ft:0, valueText:'0.000', observedAt:iso, status:'ok' })),
  marineWeather: ['Lake Superior','Lake Huron','Lake Erie'].map(lake => ({ lake, status:'ok', issuanceTime:iso, synopsis:'Low pressure moves east.' })),
  shippingNews: [news],
};
const past = { ...vessel, timestamp:'12-15-2026 05:30', location:'Soo Locks', eta:'' };
const prior = buildLedger({ aisPassages: [{ port:'Soo Locks', status:'ok', vessels:[past], fetched_at:earlier.toISOString() }] }, { now:+earlier });
const options = { publicationDate:date, now, issueNumber:10, decide:async({fallbackId})=>({mode:'deterministic',choiceId:fallbackId}),
  recentEditions:[{date:prior.publicationDate,ledger:prior}] };
const assemble = (changes = {}, overrides = {}) => buildLedgerEdition({...data,...changes}, {...options,...overrides});
const home = brief => renderHome({ dates:[date], issuesMap:new Map([[date,{brief,data}]]), now });
const all = await assemble();
assert.equal(all.headline,news.postTitle);
assert.equal(all.ledger.pairs.length,1);
assert.equal(all.ledger.vessels[0].aisDestination,'');
assert.match(home(all),/empty list/);
assert.match(home(all),/unavailable at press time/);
assert.match(home(all),/2026-12-15#report-v1/);
assert.match(home(all),/0.000 ft/);
assert.doesNotMatch(home(all),/Still ahead|Tomorrow's Watch/);
assert.match(renderHome({dates:[],issuesMap:new Map(),now}),/Try again/);
const delayed = renderHome({dates:['2026-12-17',date],issuesMap:new Map([[date,{brief:all,data}]]),now:new Date('2026-12-17T14:00Z')});
assert.match(delayed,/edition is delayed/);
assert.doesNotMatch(delayed,/Previous edition/);
assert.match((await assemble({shippingNews:[]})).headline,/Soo Locks, then Algonac/);
assert.match((await assemble({shippingNews:[]},{recentEditions:[]})).headline,/Dossin Museum/);
assert.match((await assemble({},{recentEditions:[{date:prior.publicationDate,ledger:prior,leadSubject:news.postTitle}]})).headline,/Algonac/);
assert.equal(comparisons(all.ledger,{...prior,publicationDate:'2026-12-14'}).length,0);
assert.equal(comparisons(all.ledger,{...prior,vessels:prior.vessels.concat(prior.vessels)}).length,0);
assert.equal(comparisons(all.ledger,{...prior,vessels:[{...prior.vessels[0],direction:'Upbound'}]}).length,0);
const weather = data.marineWeather.map((x,i)=>i?x:{...x,warning:'GALE WARNING IN EFFECT'});
const alert = await assemble({marineWeather:weather,shippingNews:[]},{decide:async()=>({choiceId:'v1',mode:'jev'})});
assert.match(alert.headline,/Gale Warning/);
assert.equal(alert.editorial.lead.chosenBy,'deterministic');
assert.match(home(await assemble({marineWeather:weather})),/Gale Warning/);
assert.match((await assemble({marineWeather:weather.map(w=>({...w,warning:'STORM WARNING'}))})).headline,/Storm Warning/);
assert.match((await assemble({aisPassages:data.aisPassages.map(p=>({...p,vessels:[]})),shippingNews:[]})).headline,/marine forecast/);
for (const k of ['aisPassages','waterLevels','marineWeather']) {
  await assert.rejects(assemble({[k]:Array(8).fill(data[k][0])}), /Fresh-source/);
}
await assert.rejects(assemble({aisPassages:data.aisPassages.map(p=>({...p,fetched_at:earlier.toISOString()}))}),/Fresh-source/);
for (const v of ['2-30-2026 07:00','11-01-2026 01:30','03-08-2026 02:30','12-15-2026 22:60','14-18-2026 09:59']) assert.equal(parseBoatNerdTime(v),null);
const ships = (...vessels) => vesselFacts([{port:'Detroit River',vessels,status:'ok',fetched_at:iso}],{now:+now,publicationDate:date});
assert.equal(ships(vessel,{...vessel,location:'Elsewhere'}).facts.length,0);
assert.equal(ships({...vessel,timestamp:'12-16-2026 06:01'}).facts.length,0);
assert.equal(ships({...vessel,timestamp:'12-16-2026 01:30'}).facts[0].kind,'vessel-report');
assert.equal(ships({...vessel,eta:'12-16-2026 05:36'}).facts[0].kind,'vessel-report');
for (const change of [{url:'javascript:alert(1)'},{url:'https://www.boatnerd.com.example.org/news/test/'},{publishedAt:undefined},
    {publishedAt:'2026-12-17T00:00:00.000Z'},{publishedAt:'2026-12-14T10:59:59.000Z'},{postTitle:'<script>unsafe</script>'}]) {
  assert.deepEqual(wireItems([{...news,...change}],+now),[]);
}
assert.equal(wireItems([news,news],+now).length,1);
for (const field of ['headline','deck','brief','tomorrow']) {
  assert.throws(()=>verifyMorningEdition({...all,[field]:all[field]+' A ship arrived.'},data,prior),/Unverified/);
}
const tamper=structuredClone(all);
tamper.ledger.pairs[0].location='Bay City';
assert.throws(()=>verifyMorningEdition(tamper,data,prior),/mismatch/);
console.log('Source boundaries, news ranking, history, watch points and degraded editions passed.');

const draft = [{source:'lead',text:'Example Shipping plans to double its Great Lakes capacity in 2028, BoatNerd reports.'},
  {source:'context',text:'The proposal would add four itineraries and a second ship.'}];
function mock({sentences=draft, alter=x=>x, fail=0}={}) {
  const requests = [];
  return { requests, messages:{create:async request=>{
    requests.push(request);
    if (requests.length===fail) throw Error('Provider failure');
    const { evidence }=JSON.parse(request.messages[0].content);
    const result=requests.length===1?{sentences}:alter({allSupported:true,checks:sentences.map(({source},index)=>({
      index,source,supported:true,quote:evidence[source].slice(0,45),
    }))});
    return {stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(result)}]};
  }}};
}
const client=mock();
const {brief:featured}=await produceEdition({...options,data,writeStory:true,storyOptions:{client}});
assert.equal(client.requests.length,2);
assert.notEqual(client.requests[0].system,client.requests[1].system);
assert.equal(featured.feature.checked,true);
const issue={brief:featured,data};
const entries=[{date,issue}];
for(const html of [home(featured),buildIssuePage(date,issue,{}),renderRssFeed(entries),renderJsonFeed(entries),buildPostHtml(featured).bodyHtml]){
  assert.ok(html.includes(draft[1].text));assert.ok(html.includes(news.url));
}
assert.equal(await withCheckedStory(all,data,{apiKey:''}),all);
for(const test of [{fail:1},{fail:2},{sentences:[]},{alter:r=>({...r,allSupported:false})},
  {alter:r=>({...r,checks:[]})},{alter:r=>({...r,checks:r.checks.reverse()})},
  {alter:r=>{r.checks[1].quote='invented supporting evidence';return r}},
  {alter:r=>{r.checks[0].supported=false;return r}},
  ...['The company added 800 new routes.','The company would serve Cleveland.','The company will arrive today.','<script>alert(1)</script>'].map(text=>({sentences:[draft[0],{source:'context',text}]}))]){
  const client=mock(test);
  assert.equal(await withCheckedStory(all,data,{client}),all);
  assert.ok(client.requests.length<=2);
}
const original=globalThis.fetch;
try{
 globalThis.fetch=async url=>{if(url.includes('2026-12-15'))throw Error('Synthetic unavailable record');return {ok:true,json:async()=>issue}};
 const result=await getIssues(makeRedis(),['2026-12-15',date]);
 assert.equal(result.size,1);assert.ok(result.has(date));
}finally{globalThis.fetch=original}
console.log('Bounded draft, separate fact check, rejection, fallback, feeds and partial archive passed.');
