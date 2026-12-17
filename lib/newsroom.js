// A desk file groups facts that belong in one story. It contains no model text.
// Public pages can also lay out older issues using only their frozen records.
import { whenText, wholeSentences } from './fact-ledger.js';
import { comparisons, displayName } from './morning-desk.js';
import { assertEditionDateIntegrity, michiganDateKey } from './dates.js';

const key = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const place = s => {
  if (s === 'Soo Locks') return 'the Soo Locks';
  if (s === 'Dossin Museum / Detroit') return 'the Dossin Museum in Detroit';
  if (s === 'Vantage Point / Port Huron') return 'Vantage Point in Port Huron';
  return s;
};
const local = s => s.split(' / ').at(-1);
const name = v => displayName(v.vessel).replace(/\bVanenkevort\b/gi,'VanEnkevort').replace(/\b([A-Z]) (?=[A-Z][a-z])/g,'$1. ');
const dir = v => v.direction.toLowerCase();
const minutes = (a,b) => Math.round((a.reportedAt - b.reportedAt) / 60000);
const clock = (v,l) => whenText(v.reportedAt, l.publicationDate, l.timeLabel);
const earlier = (v,l) => l.pairs?.find(p => p.currentId === v.id);
const suspicious = /[<>]|(?:ignore|disregard|override) (?:all|the|any|previous|prior)|system prompt|instructions?\b|https?:|\b(?:assistant|user|system)\s*:/i;

function newsFiles(brief, data, recent) {
  return (brief.ledger.news || []).flatMap((n,i) => {
    const row = data?.shippingNews?.find(r => r.url === n.url && r.postTitle === n.title && Date.parse(r.publishedAt) === n.publishedAt);
    const story = row?.stories?.[0];
    if (!story || (story.headline && story.headline !== n.title) || recent.includes(key(n.title))) return [];
    const body = wholeSentences(String(story.body || '').slice(0, 1500).replace(/\[[^\]]{1,85}\]/g, ''), 10);
    if (body.length < 95 || suspicious.test(body + n.title)) return [];
    return [{ id:'n'+(i+1), section:'Shipping & trade', subject:n.title, kind:'news',
      evidence:'BoatNerd, published ' + whenText(n.publishedAt, brief.ledger.publicationDate) + '. ' + n.title + '. ' + body }];
  });
}

// The same two names can turn up in the same order in consecutive
// editions. Compare intervals between *reports*, never speed or separation.
function consecutivePair(a,b,l) {
  const first = earlier(b,l), second = earlier(a,l);
  if (!first || !second || first.location !== second.location || first.reportedAt >= second.reportedAt) return null;
  const gap = minutes(a,b), prior = minutes(second,first);
  if (prior < 120 || gap >= 60 || gap < 2) return null;
  const where = place(a.location), before = place(first.location);
  const split = michiganDateKey(first.reportedAt) !== michiganDateKey(second.reportedAt);
  const sameHour = Math.floor(a.reportedAt/3600000) === Math.floor(b.reportedAt/3600000);
  return {
    headline:`Hours apart at ${before}, just ${gap} minutes apart at ${where}`,
    deck:`${name(b)} and ${name(a)} turned up in the same order on both ${dir(a)} lists.`,
    paragraphs:[
      split && sameHour
        ? `Midnight fell between the two names at ${before}. At ${where}, both reports fit inside the same hour.`
        : `The first two reports came ${prior} minutes apart. At ${where}, the interval between reports had narrowed to ${gap} minutes.`,
      `The earlier reports put ${name(b)} at ${before} at ${clock(first,l)}. The entry for ${name(a)} came at ${clock(second,l)}.`,
      `At ${where}, ${name(b)} was first again, listed at ${clock(b,l)}. The later ${dir(a)} report, at ${clock(a,l)}, carried the name ${name(a)}.`
    ],
    evidence:`The same two names appeared in the same order. Reports at ${before} were ${prior} minutes apart. At ${where} they were ${gap} minutes apart.`,
  };
}

// Look for a cluster, with no inference about other traffic on the water.
function sameDirection(rows,l) {
  const group = rows.slice(0,4).reverse();
  if (group.length!==4 || group.some(v=>dir(v)!==dir(group[0]))) return null;
  const [a,b,c,d] = group;
  if (minutes(d,a)>720 || group.some((v,i)=>i && v.reportedAt===group[i-1].reportedAt)) return null;
  const where = place(a.location);
  const middle = group.find(v=>earlier(v,l));
  const pair = middle && earlier(middle,l);
  const paragraphs = [
    `${name(a)} opened the sequence at ${clock(a,l)}. ${name(b)} appeared at the same point ${minutes(b,a)} ${minutes(b,a)===1?"minute":"minutes"} later, also ${dir(b)}.`,
    `The next entry in the group was ${name(c)} at ${clock(c,l)}. The last was ${name(d)} at ${clock(d,l)}.`
  ];
  if (pair) paragraphs.push(`${name(middle)} also appeared in the previous edition. At ${clock(pair,l)}, the same name was listed ${dir(middle)} at ${place(pair.location)}.`);
  return {
    headline:`${name(a)} opens a run of four ${dir(a)} reports at ${where}`,
    deck:`${name(b)} and ${name(c)} appeared between ${name(a)} and ${name(d)}.`,
    paragraphs,
    evidence:`Four ${dir(d)} reports at ${where}. The reports for ${name(a)} and ${name(b)} were ${minutes(b,a)} ${minutes(b,a)===1?'minute':'minutes'} apart.`
  };
}

function shipFiles(l) {
  if (!l.aisClock?.verified) return [];
  const groups = new Map();
  for (const v of l.vessels) {
    if (!/^[A-Za-z][A-Za-z .'&-]{2,70}$/.test(v.vessel) || /^(unknown|test|no name|unidentified)\b/i.test(v.vessel) ||
        !/^[A-Za-z][A-Za-z .'/()-]{2,60}$/.test(v.location) || /^(?:upbound|downbound|offshore|unknown)|\b(?:from|minutes?|miles?|hours?)\b/i.test(v.location) ||
        !/^(?:up|down|north|east|south|west|in|out)bound$/i.test(v.direction) || !Number.isFinite(v.reportedAt)) continue;
    if (!groups.has(v.location)) groups.set(v.location, []);
    groups.get(v.location).push(v);
  }
  return [...groups.values()].flatMap(rows => {
    rows.sort((a,b) => b.reportedAt - a.reportedAt);
    const [a,b,c] = rows;
    const pair = earlier(a,l);
    if (!b && !pair) return [];
    const where = place(a.location);
    const same = b && dir(a) === dir(b);
    const gap = b && minutes(a,b);
    const close = same && gap > 1 && gap <= 90;
    const comparison = close && consecutivePair(a,b,l);
    const group = sameDirection(rows,l);
    const turn = !same && b && c && dir(b)===dir(c);
    const head = close ? `At ${where}, ${name(b)} and ${name(a)} both ${dir(a)}`
      : pair ? `${name(a)} at ${where} after a report at ${place(pair.location)}`
      : turn ? `A change of direction on the ${a.location} list`
      : same ? `${name(b)} and ${name(a)} both ${dir(a)} at ${where}`
      : `Opposite directions for ${name(a)} and ${name(b)} at ${where}`;
    const body = [
      close ? `At ${clock(b,l)}, ${name(b)} was listed ${dir(b)} at ${where}.`
        : `The ${clock(a,l)} report at ${where} put ${name(a)} ${dir(a)}.`,
    ];
    if (close) body.push(`The entry for ${name(a)} came at ${clock(a,l)}.`);
    if (pair) body.push(`The name ${name(a)} also appeared at ${place(pair.location)} at ${clock(pair,l)}. Both entries show the same direction, ${dir(a)}.`);
    if (b && !close) body.push(`${name(b)} was listed ${dir(b)} at ${where} at ${clock(b,l)}.`);
    if (c && c.reportedAt < b.reportedAt) body.push(`Earlier, at ${clock(c,l)}, ${name(c)} was listed ${dir(c)} at ${where}.`);
    if (pair && !b) body.push('The two observations leave the route between them open.');
    const records = rows.slice(0,5).map(v => {
      const p = earlier(v,l);
      return `${name(v)}, ${dir(v)} at ${where} at ${clock(v,l)}.` + (p ?
        ` Earlier report under that name, ${dir(p)} at ${place(p.location)} at ${clock(p,l)}. Match by name only.` : '');
    });
    if (group) records.push(group.evidence);
    if (comparison) records.push(comparison.evidence);
    if (close && !comparison) records.push(`The two latest reports at ${where} were ${gap} minutes apart, both ${dir(a)}.`);
    return [{ id:a.id, ids:rows.slice(0,5).map(v=>v.id), section:local(a.location), kind:'ships',
      subject:a.vessel, angle:comparison?'paired':group?'cluster':close?'interval':pair?'follow':same?'same':'change', rank:(comparison?15:0) + (group ? 9 : close ? 6 : 0) + (pair ? 4 : 0) + Math.min(3,rows.length),
      evidence:'BoatNerd AIS position reports. ' + records.join(' '),
      fallback:comparison || group || { headline:head, deck:close ? `The two entries came ${gap} minutes apart.` : '', paragraphs:body } }];
  }).sort((a,b)=>b.rank-a.rank).slice(0,5);
}

function lakeFiles(l) {
  return l.weather.filter(f => f.kind === 'forecast').map(f => {
    const w = l.weather.find(w => w.kind === 'warning' && w.lake === f.lake);
    const levels = l.levels.filter(g => g.lake.includes(f.lake)).slice(0,2);
    const headline = w ? `${w.warningType} in the ${f.lake} forecast` : `The outlook for ${f.lake}`;
    const issued = whenText(f.issuedAt,l.publicationDate);
    const paragraphs = [`“${f.excerpt}”`];
    if (levels.length) paragraphs.push(levels[0].text);
    return { id:w?.id || f.id, section:'Weather on the water', subject:w ? f.lake+' '+w.warningType : f.lake,
      kind:'weather', warning:w?.warningType, lake:f.lake, issued,
      evidence:[w,f,...levels].filter(Boolean).map(r=>r.text).join(' '),
      fallback:{headline, deck:`Forecast issued at ${issued}.`, paragraphs} };
  }).sort((a,b)=>Number(!!b.warning)-Number(!!a.warning));
}

export function deskFiles(brief, data, recent = []) {
  const seen = recent.slice(0,4).flatMap(e=>[e.leadSubject,...(e.storySubjects || [])]).filter(Boolean).map(key);
  const l = brief.ledger;
  const places = recent.slice(0,2).flatMap(e=>e.shipSections || []);
  const repeated = file => Number(seen.includes(key(file.subject))) + Number(places.includes(file.section));
  const ships = shipFiles(l).sort((a,b)=>repeated(a)-repeated(b));
  const lakes = lakeFiles(l);
  const files = [...newsFiles(brief,data,seen), ...ships, ...lakes];
  const lead = files.find(f=>f.id===brief.editorial.lead?.id);
  const required = lakes.find(f=>/Storm Warning|Special Marine Warning/.test(f.warning)) ||
    (lead?.warning && lead) || (lead?.kind !== 'news' && lakes.find(f=>f.warning));
  if (required) files.unshift(...files.splice(files.indexOf(required),1));
  return { files, required:required?.id || null };
}

function article(file, copy, checked = false) {
  return { id:file.id, section:file.section, subject:file.subject, kind:file.kind, ids:file.ids || [file.id],
    checked, headline:copy.headline, deck:copy.deck, paragraphs:copy.paragraphs };
}

export function localStories(brief, recent = []) {
  const {files} = deskFiles(brief, null, recent);
  const [lead,...others] = files.filter(f=>f.fallback);
  if (!lead) return [];
  const second = others.find(f=>f.kind!==lead.kind || (f.angle && f.angle!==lead.angle)) || others[0];
  return [lead,second].filter(Boolean).map(f=>article(f,f.fallback));
}

// Reuse the neighboring issue the page already fetched. Store neither the
// reading view nor its comparisons back into the historical record.
export function readingCopy(brief, prior) {
  if (!brief?.ledger?.aisClock?.verified || !Array.isArray(brief.ledger.vessels) || brief.stories || brief.ledger.pairs || !prior) return brief;
  const ledger = {...brief.ledger, pairs:comparisons(brief.ledger, prior)};
  return {...brief,ledger};
}

export function hasLedger(brief, date) {
  const l = brief?.ledger;
  return !!l && Array.isArray(brief?.sections) && brief?.editorial?.mode === 'fact-ledger' && l?.publicationDate === date &&
    Number.isFinite(Date.parse(l.builtAt)) && [l.vessels, l.weather, l.levels, l.watchPoints].every(Array.isArray);
}

// The newspaper and its section listings must agree about what is on the
// page, even for an older issue that stored only the underlying ledger.
export function frontStories(brief) {
  if (Array.isArray(brief?.stories)) return brief.stories.slice(0, 2);
  return hasLedger(brief, brief?.ledger?.publicationDate) ? localStories(brief) : [];
}

// Replace the working lead in every publication format. Preserve the checked
// lists, levels and forecasts verbatim. Never append an upstream link stub.
export function composeEdition(brief, stories) {
  const [lead, second] = stories;
  const sections = [
    {kicker:'',body:lead.paragraphs.join('\n\n')},
    {kicker:second.headline,body:[second.deck,...second.paragraphs].filter(Boolean).join('\n\n')},
    ...brief.sections.slice(1),
  ];
  const result = {...brief, stories, headline:lead.headline, deck:lead.deck || lead.paragraphs[0],
    leadSubject:lead.subject, sections, brief:sections.map(s=>[s.kicker,s.body].filter(Boolean).join('\n\n')).join('\n\n'),
    editorial:{...brief.editorial, ranking:brief.editorial.lead, lead:{id:lead.id,subject:lead.subject,chosenBy:lead.checked?'anthropic':'deterministic'}}};
  return assertEditionDateIntegrity(result,brief.ledger.publicationDate);
}

export function checkedArticle(file, copy) {
  return article(file,copy,true);
}
