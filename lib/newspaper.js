// Shared front page and dated issue. Read only the edition's frozen ledger,
// never the unfiltered scrape or a newly calculated position.
import { esc, stripDashes, longDate, shortDate, publishingNote, AUTHOR } from './layout.js';
import { comparisonCopy, displayName, wireItems } from './morning-desk.js';
import { whenText } from './fact-ledger.js';

const TRACKER = 'https://chrisizworski.com/great-lakes-freighter-tracking/';
const WEATHER = 'https://www.weather.gov/marine/greatlakestext';
const SOO = 'https://chrisizworski.com/soo-locks/';
const text = s => esc(stripDashes(s || ''));
const stamp = (t, l) => esc(whenText(t, l.publicationDate, l.timeLabel));
const tag = s => '<h2 class="section-heading">' + text(s) + '</h2>';
const shipId = id => 'report-' + String(id).replace(/[^a-zA-Z0-9-]/g, '');
export const PAPER_STYLE = '<link rel="stylesheet" href="/paper.css">';

export function paperHead(date, number, { home = false, ledger = false } = {}) {
  const brand = home ? 'h1' : 'div';
  return `<header class="paper-head">
  <div class="folio-line"><span>Bay City, Michigan</span><span>${esc(longDate(date))}</span><span class="folio-no">${number ? 'No. ' + esc(number) : 'Morning edition'}</span></div>
  <${brand} class="nameplate${home ? '' : ' compact'}"><a href="/">Great Lakes <em>Gazette</em></a></${brand}>
  <nav class="paper-nav" aria-label="Gazette"><a href="/"${home ? ' aria-current="page"' : ''}>Front page</a>
  ${ledger ? '<a href="#ships">Ships</a><a href="#lakes">Lakes</a>' : ''}
  <a href="/topics">Sections</a><a href="/archive">Archive</a>
  <a class="optional" href="/feed.xml">RSS</a><a class="optional" href="/chris-izworski">Publisher</a>
  <a class="track optional" href="${TRACKER}">Live tracker →</a></nav>
</header>`;
}

export function hasLedger(brief, date) {
  const l = brief?.ledger;
  return Array.isArray(brief?.sections) && brief?.editorial?.mode === 'fact-ledger' && l?.publicationDate === date &&
    Number.isFinite(Date.parse(l.builtAt)) && [l.vessels, l.weather, l.levels, l.watchPoints].every(Array.isArray);
}

// The photo desk is deliberately finite. Match by name when possible.
// Otherwise run an independently labeled, dated archive column.
const photos = [
  { image: 'duluth', width: 1300, height: 869, vessel: 'EDGAR B SPEER',
    name: 'Edgar B. Speer under Duluth’s Aerial Lift Bridge',
    file: 'USEPA_GL_collection_148_DuluthAerialLiftBridge.jpg', credit: 'U.S. Army Corps of Engineers' },
  { image: 'poe', width: 1200, height: 800, vessel: 'BURNS HARBOR',
    name: 'Burns Harbor in the Poe Lock, January 2020',
    file: 'MV_Burns_Harbor,_the_last_vessel_to_traverse_the_Poe_Lock_in_2019-2020_-_200115-A-VC442-0172.jpeg', credit: 'Carmen Paris' },
  { image: 'harbor', width: 960, height: 720, vessel: 'NANCY ANNE',
    name: 'Tugboat Nancy Anne at Rogers City, July 2020',
    file: 'Tugboat_Nancy_Anne.jpg', credit: 'GuavaTrain', license: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  { image: 'algoma', width: 1156, height: 889, vessel: 'ALGOMA INNOVATOR',
    name: 'Algoma Innovator in Oshawa Harbour, May 2018',
    file: 'Algoma_Innovator_in_Oshawa_Harbour,_Spring_2018.jpg', credit: 'Frunze103' },
];

function photograph(vessel, date) {
  const match = photos.find(p => p.vessel === vessel?.toUpperCase().replaceAll('.', ''));
  const picture = match || photos[Math.floor(Date.parse(date) / 86400000) % photos.length];
  const { name, image, width, height, credit, file, license } = picture;
  return `<figure class="plate">${match ? '' : '<p class="eyebrow">From the photo archive</p>'}
  <img src="/${image}.webp" alt="${name}" fetchpriority="high" width="${width}" height="${height}">
  <figcaption>${match ? '<b>Archive photograph</b> ' : ''}${name}. <a href="https://commons.wikimedia.org/wiki/File:${file}">${credit}</a>${license ? ` · <a rel="license" href="${license}">CC BY-SA 4.0</a> · Resized` : ''}</figcaption></figure>`;
}

function leadStory(brief, home) {
  const l = brief.ledger;
  const id = brief.editorial.lead?.id;
  const f = [...l.weather, ...l.vessels].find(v => v.id === id);
  const pair = l.pairs?.find(p => p.currentId === id);
  const news = verifiedLinks(brief).find(n => n.title === brief.headline && /^n/.test(id));
  const day = l.publicationDate;
  const heading = home ? 'h2' : 'h1';
  let label = 'Morning edition';
  let body = text(f?.text || brief.sections?.[0]?.body || brief.deck);
  let action = '<a class="edition-link" href="#ships">Read the ship reports ↓</a>';
  if (news) {
    label = 'Shipping news · BoatNerd';
    body = `BoatNerd published this story at ${esc(whenText(news.publishedAt, day))}. This edition also includes ship reports from ${l.watchPoints.length} watch points and ${l.levels.length} NOAA station readings.`;
    action = `<a class="edition-link" href="${esc(news.url)}">Read the report on BoatNerd →</a>`;
  } else if (f?.lake) {
    label = 'Marine forecast · At press time';
    action = `<a class="edition-link" href="${WEATHER}">Check current NWS forecasts →</a>`;
  } else if (f && pair) {
    label = 'Across two editions';
    body = text(comparisonCopy(f, pair, day).body);
    action = `<a class="edition-link" href="/issue/${esc(pair.date)}#${shipId(pair.priorId)}">Compare the ${esc(shortDate(pair.date))} report →</a>`;
  } else if (f) {
    const estimate = f.kind === 'vessel-estimate';
    label = estimate ? 'Passage estimate · At press time' : 'Ship report · At press time';
    body = `BoatNerd reported ${text(displayName(f.vessel))} at ${text(f.location)} at ${stamp(f.reportedAt, l)}.` +
      (estimate ? ' The estimate does not confirm an arrival or a lock transit.' : ' A later position may be available.');
    action = f.watchPoint === 'Soo Locks' || f.location === 'Soo Locks'
      ? `<a class="edition-link" href="${SOO}">Check the Soo Locks now →</a>`
      : `<a class="edition-link" href="${TRACKER}">Open the live ship tracker →</a>`;
  }
  const title = text(brief.headline);
  const copy = featureText(brief);
  const second = !pair && l.pairs?.[0];
  const other = second && l.vessels.find(v => v.id === second.currentId);
  const companion = other ? `<div class="companion">
    <p class="eyebrow">Across two editions</p>
    <a class="news-link" href="#${shipId(other.id)}">${text(comparisonCopy(other, second, day).headline)}</a>
    <a class="credit" href="/issue/${esc(second.date)}#${shipId(second.priorId)}">Compare the ${esc(shortDate(second.date))} report →</a>${photograph(other.vessel, day)}</div>`
    : photograph(f?.vessel, day);
  const warnings = l.weather.filter(w => w.kind === 'warning' && w.id !== id);
  return `${warnings.length ? `<div class="notice"><b>At press time</b> ${warnings.map(w => text(w.text)).join(' ')} <a href="${WEATHER}">Current NWS forecasts →</a></div>` : ''}
  <div class="splash"><article class="story"><div class="eyebrow">${label}</div>
  <${heading}>${home ? `<a class="title-link" href="/issue/${day}">${title}</a>` : title}</${heading}>
  <p class="lede">${copy ? text(copy) : body}</p>
  ${copy ? '<p class="source">AI-written lead · <a href="#sources">How we checked it</a></p>' : ''}${action}</article>${companion}</div>
  <div class="by">Published by <a href="/chris-izworski">${AUTHOR}</a> · Edition closed ${esc(whenText(Date.parse(l.builtAt), day))} · <a href="#sources">Sources &amp; corrections</a></div>`;
}

function report(v, l) {
  const estimate = v.kind === 'vessel-estimate' ? `<p class="estimate">BoatNerd estimate at press time · ${text(v.watchPoint)}, around ${stamp(v.etaAt, l)}</p>` : '';
  return `<div class="reading" id="${shipId(v.id)}" data-ship="${text(v.vessel)}">
  <strong>${text(v.vessel)}${v.direction ? ' · ' + text(v.direction.toLowerCase()) : ''}</strong>
  Reported at ${text(v.location)} · <span>${stamp(v.reportedAt, l)}</span>${estimate}
  ${v.aisDestination && !/^(unknown|none|null)$/i.test(v.aisDestination) ? `<p class="source">Crew-entered AIS destination · ${text(v.aisDestination)}</p>` : ''}</div>`;
}

function watchPoints(l) {
  const coverage = l.coverage || l.watchPoints.map(port => ({ port, state: 'legacy' }));
  const reason = {
    empty: 'BoatNerd returned an empty list. There may still be traffic.',
    unavailable: 'This list was unavailable at press time. Local traffic is unknown.',
    unusable: 'No usable position report from the last 24 hours was available here.',
    withheld: 'No separate report to show. Conflicting readings are withheld and each name appears only once.',
    legacy: 'No separate report was preserved for this list. There may still be traffic.',
  };
  const ports = coverage.map(({ port, state }) => {
    const rows = l.vessels.filter(v => v.port === port);
    const count = rows.length ? rows.length + ' listed' : state === 'unavailable' ? 'Unavailable' : 'No listing';
    return `<details class="port"><summary>${text(port)}<span class="port-line">${count}</span></summary>
    ${rows.map(v => report(v, l)).join('') || `<p class="reading">${reason[state] || reason.legacy}</p>`}
    <p class="lake-note"><a href="${port === 'Soo Locks' ? SOO : TRACKER}">Check current ships →</a></p></details>`;
  }).join('');
  return `<section id="ships">${tag('At the watch points')}
  <p class="lake-note">BoatNerd listed ${l.vessels.length} distinct names in this edition. Each appears once under its passage list. The reported location can be elsewhere. Estimates do not confirm arrivals. <a href="${TRACKER}">Live tracker →</a></p>
  ${l.conflicts ? '<p class="notice">Conflicting reports for the same name and time were withheld.</p>' : ''}
  ${l.aisClock?.verified ? '' : '<p class="notice">BoatNerd’s time zone could not be confirmed. Read these times as reported by the source.</p>'}
  ${l.vessels.length ? `<div class="locator" hidden><input id="vessel-search" type="search" aria-label="Find a ship in this edition" placeholder="Find a ship in this edition" autocomplete="off"><button type="button">Clear</button></div>
  <div class="lake-note" id="match-count" role="status"></div><script src="/watch-points.js" defer></script>` : ''}
  ${ports}</section>`;
}

function conditions(l) {
  const lakeNames = ['Lake Superior','Lake Michigan','Lake Huron','Lake Erie','Lake Ontario'];
  const groups = lakeNames.map(lake => {
    const gauges = l.levels.filter(g => g.lake.includes(lake));
    const forecasts = l.weather.filter(w => w.lake === lake);
    const warn = forecasts.find(w => w.kind === 'warning');
    const label = warn ? text(warn.warningType) + ' at issue' : gauges.length ? gauges.length + (gauges.length === 1 ? ' station' : ' stations') : 'No gauge';
    return `<details class="lake"><summary>${lake}<span class="port-line">${label}</span></summary>
    ${gauges.map(g => `<div class="reading"><strong>${text(g.station)} · ${text(g.value)} ft${g.preliminary ? ' · Preliminary' : ''}</strong>
      ${text(g.lake)} · ${esc(whenText(g.observedAt, l.publicationDate))} · <a href="https://tidesandcurrents.noaa.gov/stationhome.html?id=${esc(g.stationId)}">NOAA ${text(g.stationId)}</a></div>`).join('') || '<p class="reading">No verified gauge reading in this edition.</p>'}
    ${forecasts.map(w => `<p class="reading">${text(w.text)}</p>`).join('')}
    ${forecasts.some(w => w.kind === 'forecast') ? '' : '<p class="reading">No forecast text in this edition.</p>'}
    <p class="lake-note"><a href="${WEATHER}">Current NWS marine forecasts →</a></p></details>`;
  });
  return `<section id="lakes">${tag('Water & weather')}
  <p class="lake-note">Station readings are in feet relative to Low Water Datum. They cannot establish channel depth or clearance. Forecasts reflect their issue time.</p>${groups.join('')}</section>`;
}

export function featureText(brief) {
  const f = brief.feature;
  return f?.checked === true && f.leadId === brief.editorial?.lead?.id && Array.isArray(f.sentences)
    ? f.sentences.map(s => s.text).join(' ') : '';
}

function verifiedLinks(brief) {
  // Revalidate stored URLs before producing clickable links, including feeds.
  return wireItems((Array.isArray(brief.wire) ? brief.wire : []).filter(n => Number.isFinite(n?.publishedAt) && Math.abs(n.publishedAt) < 8.64e15)
    .map(n => ({ postTitle: n.title, url: n.url, publishedAt: new Date(n.publishedAt).toISOString() })), Date.parse(brief.generated_at));
}

export function wire(brief, includeLead = true) {
  const items = verifiedLinks(brief).filter(n => includeLead || n.title !== brief.headline);
  if (!items.length) return '';
  return `<section>${tag(includeLead ? 'Shipping news' : 'More shipping news')}${items.map(n => `<div class="wire"><div class="smallprint">BoatNerd · ${esc(whenText(n.publishedAt, brief.ledger.publicationDate))}</div><a class="news-link" href="${esc(n.url)}">${text(n.title)} →</a></div>`).join('')}</section>`;
}

export function newspaper(brief, { home = false, extras = '' } = {}) {
  const l = brief.ledger;
  return `${leadStory(brief, home)}
  <div class="departments"><div>${watchPoints(l)}${conditions(l)}
  <div id="sources" class="explain"><h3>Sources &amp; corrections</h3>${publishingNote(brief)}
  <p>We match reports by name and direction in consecutive editions. These are snapshots, not a continuous track or a guarantee of identity. <a href="https://ais.boatnerd.com/passage">BoatNerd passages</a></p></div>
  <details class="explain"><summary>Read the full text edition</summary>${featureText(brief) ? `<p class="reading">${text(featureText(brief))}</p>` : ''}${brief.sections.map(s => `${s.kicker ? '<h3>' + text(s.kicker) + '</h3>' : ''}${s.body.split('\n\n').map(p => '<p class="reading">' + text(p) + '</p>').join('')}`).join('')}</details></div>
  <aside>${wire(brief, false)}${extras}</aside></div>`;
}
