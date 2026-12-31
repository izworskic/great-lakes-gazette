import { editionList } from '../topics.js';
import { readingCopy } from '../newsroom.js';
// Read-only front page. Keep dated records intact during collection failures.
import { paperHead, hasLedger, newspaper, PAPER_STYLE } from '../newspaper.js';
import { makeRedis, getDates, getIssues } from '../store.js';
import { michiganDateKey } from '../dates.js';
import {
  SITE, AUTHOR, esc, stripDashes, paragraphs, longDate, shortDate,
  articleBodyHtml, DEPT_CSS,
  headCommon, css, followBox, freighterWeeklyWidget, resourcesBox, aboutStrip, footerHtml, publishingNote,
} from '../layout.js';
import { HOME_GRAPH } from '../schema-home.js';

const TITLE = 'Great Lakes Gazette: Daily Maritime News by Chris Izworski';
const DESC  = 'Great Lakes shipping news, daily vessel reports, NOAA water levels and NWS marine forecasts. Published in Bay City, Michigan by Chris Izworski.';

function firstSentence(s, cap = 170) {
  const t = stripDashes(String(s || '')).trim();
  const i = t.indexOf('. ');
  const out = i > 20 ? t.slice(0, i + 1) : t;
  return out.length > cap ? out.slice(0, cap).replace(/\s+\S*$/, '') + '...' : out;
}

function marineWidget(items, editionDate) {
  const rows = (items || []).filter(x => x && x.lake && x.synopsis).slice(0, 5);
  if (!rows.length) return '';
  return `<div class="widget">
  <div class="widget-label">On the Water</div>
  ${rows.map(x => `<div class="w-row"><b>${esc(x.lake)}</b><span class="w-sub">${esc(firstSentence(x.synopsis))}</span></div>`).join('\n  ')}
  <div class="w-note">NWS marine synopses from the ${esc(editionDate)} edition</div>
</div>`;
}

function levelsWidget(items) {
  const rows = (items || []).filter(x => x && x.lake && x.status === 'ok' && typeof x.level_ft === 'number').slice(0, 5);
  if (!rows.length) return '';
  return `<div class="widget">
  <div class="widget-label">Water Levels</div>
  ${rows.map(x => `<div class="w-row"><b>${esc(x.lake)}</b><span class="w-sub">${x.level_ft.toFixed(2)} ft · ${esc(x.city)}</span></div>`).join('\n  ')}
  <div class="w-note">NOAA CO-OPS station readings</div>
</div>`;
}

function historyWidget(items) {
  const rows = (items || []).filter(x => x && (x.title || x.text)).slice(0, 2);
  if (!rows.length) return '';
  return `<div class="widget">
  <div class="widget-label">From the Log</div>
  ${rows.map(x => `<div class="w-row"><b>${esc(stripDashes(x.title || 'Maritime note'))}</b><span class="w-sub">${esc(firstSentence(x.text, 190))}</span></div>`).join('\n  ')}
</div>`;
}

function wireWidget(gln) {
  const rows = ((gln && gln.items) || []).filter(x => x?.title && /^https:\/\/(www\.)?greatlakesnow\.org\//i.test(x.url)).slice(0, 5);
  if (!rows.length) return '';
  return `<div class="widget">
  <div class="widget-label">Around the Lakes</div>
  ${rows.map(x => `<div class="w-row"><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(stripDashes(x.title))}</a></div>`).join('\n  ')}
  <div class="w-note">Via Great Lakes Now</div>
</div>`;
}

function recentEditions(recent, total) {
  if (!recent.length) return '';
  return `<section class="recent">
  <div class="section-label">Recent Editions</div>
  ${recent.map(({ date, headline }) => `<div class="r-item"><span class="r-date">${esc(longDate(date))}</span><a class="r-head" href="/issue/${date}">${esc(stripDashes(headline || 'Daily Maritime Brief'))}</a></div>`).join('\n  ')}
  <p style="margin-top:18px;font-family:'Josefin Sans',sans-serif;font-size:11.5px;letter-spacing:.14em;text-transform:uppercase"><a href="/archive">Browse all ${total} editions in the archive</a></p>
</section>`;
}

// Pure renderer: testable without Redis or a request.
function readable(issue, date) {
  return typeof issue?.brief?.brief === 'string' && issue.brief.brief.trim() &&
    (!issue.brief.ledger || hasLedger(issue.brief, date));
}

export function renderHome({ dates, issuesMap, now = new Date() }) {
  const currentMichiganDate = michiganDateKey(now);
  dates = [...new Set(dates)].filter(d => d <= currentMichiganDate).sort().reverse();
  const total   = dates.length;
  // Feature the newest date whose payload actually parsed to a brief, so a
  // stray index entry with no stored issue can never blank the front page.
  let today = null, issue = null;
  for (const d of dates) {
    const it = issuesMap.get(d);
    if (readable(it, d)) { today = d; issue = it; break; }
  }

  const brief   = (issue && issue.brief) || null;
  const data    = (issue && issue.data) || {};

  const dateStr = today ? longDate(today) : longDate(currentMichiganDate);

  const graph = JSON.parse(JSON.stringify(HOME_GRAPH));
  for (const node of (graph['@graph'] || [])) {
    if (node['@type'] === 'WebPage' || node['@type'] === 'Dataset') {
      if (today) node.dateModified = today;
      else delete node.dateModified;
    }
  }

  const modern = hasLedger(brief, today);
  const prev = today && dates.slice(dates.indexOf(today) + 1).find(d => readable(issuesMap.get(d), d));
  const delayed = today && today !== currentMichiganDate
    ? `<p class="notice" role="status">Today's edition is delayed. This is the ${esc(dateStr)} edition. <a href="https://chrisizworski.com/soo-locks/">Soo Locks Today</a> · <a href="https://chrisizworski.com/great-lakes-freighter-tracking/">Live ship tracker</a></p>` : '';
  const extras = freighterWeeklyWidget(issue?.freighterWeekly) + historyWidget(data.todayInHistory) +
    wireWidget(data.greatLakesNow) + followBox() + resourcesBox();
  let article;
  if (modern) {
    const copy = readingCopy(brief, issuesMap.get(prev)?.brief?.ledger);
    article = newspaper(copy, { home: true, extras });
  } else if (brief) {
    article = `<div class="departments legacy"><article>
      <h2><a href="/issue/${today}">${esc(stripDashes(brief.headline || 'Daily Maritime Brief'))}</a></h2>
      <p class="by">Published by <a href="/chris-izworski">${AUTHOR}</a> · ${esc(shortDate(today))}</p>
      ${publishingNote(brief)}
      ${brief.deck ? `<p class="deck">${esc(stripDashes(brief.deck))}</p>` : ''}
      <div class="brief">${articleBodyHtml(brief)}</div>
      ${brief.spotlight && brief.spotlight !== 'none' ? `<div class="spotlight">Vessel Spotlight · ${esc(stripDashes(brief.spotlight))}</div>` : ''}
    </article><aside>${marineWidget(data.marineWeather, dateStr)}${levelsWidget(data.waterLevels)}${extras}</aside></div>`;
  } else {
    article = `<section class="legacy"><h2>We couldn’t load the latest edition</h2>
      <p>Try the front page again or check the <a href="/archive">edition archive</a>. For current reports, open the <a href="https://chrisizworski.com/great-lakes-freighter-tracking/">ship tracker</a>.</p>
      <a class="edition-link" href="/">Try again</a></section>`;
  }

  const recent = editionList(dates.filter(d => d !== today && readable(issuesMap.get(d),d)).slice(0,14), issuesMap);

  return `<!DOCTYPE html>
<html lang="en"><head>
${headCommon()}
<title>${TITLE}</title>
<meta name="description" content="${esc(DESC)}">
<meta name="author" content="${AUTHOR}">
<meta name="creator" content="${AUTHOR}">
<meta name="keywords" content="Great Lakes shipping, freighter tracking, vessel movements, Soo Locks, AIS tracking, Great Lakes news, maritime news, Lake Superior, Lake Michigan, Lake Huron, Lake Erie, Lake Ontario, Chris Izworski">
<link rel="canonical" href="${SITE}/">
<meta property="og:type" content="website">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${esc(DESC)}">
<meta property="og:url" content="${SITE}/">
<meta property="og:site_name" content="Great Lakes Gazette | ${AUTHOR}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@izworskic">
<meta name="twitter:title" content="${TITLE}">
<meta name="twitter:description" content="${esc(DESC)}">
<meta name="twitter:image" content="https://chrisizworski.com/assets/x-cards/great-lakes-gazette-daily-maritime-news-10cb4a05-chris-izworski.jpg">
        <meta name="twitter:image:alt" content="Great Lakes Gazette: Daily Maritime News. Page by Chris Izworski.">
<script type="application/ld+json">${JSON.stringify(graph)}</script>
<style>${css()}${DEPT_CSS}</style>${PAPER_STYLE}
</head><body>
${paperHead(today || currentMichiganDate, issue?.brief?.issueNumber || (today ? total - dates.indexOf(today) : null), { home: true, ledger: modern })}
<main class="paper">
  ${delayed}${article}
  ${today ? `<nav class="turn" aria-label="Edition links"><a href="/issue/${today}">Permanent link to this edition</a>${prev ? `<a href="/issue/${prev}">Previous edition · ${esc(shortDate(prev))}</a>` : ''}</nav>` : ''}
  ${recentEditions(recent, total)}
  ${aboutStrip()}
</main>
${footerHtml()}
</body></html>`;
}

export default async function handler(req, res) {
  let dates = [], issuesMap = new Map();
  try {
    const r = makeRedis();
    dates = await getDates(r);
    issuesMap = await getIssues(r, dates.slice(0, 16));
  } catch (e) {
    console.error('[home]', e.message);
  }
  const html = renderHome({ dates, issuesMap });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const unavailable = !dates.some(d => readable(issuesMap.get(d), d) && d <= michiganDateKey());
  res.setHeader('Cache-Control', unavailable ? 'no-store' : 'public, max-age=0, s-maxage=60, stale-while-revalidate=120');
  return res.status(unavailable ? 503 : 200).send(html);
}
