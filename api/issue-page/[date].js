// GET /issue/:date (rewritten to this): server-rendered HTML for each daily
// edition. Pulls the brief from Redis, renders it on the shared broadsheet
// chrome, and links true previous/next editions from the permanent date
// index. The brief body is escaped and split into real paragraphs; the old
// renderer injected it raw and unsplit, which flattened every edition into
// a single block.

import { readingCopy, frontStories } from '../../lib/newsroom.js';
import { newspaper, hasLedger, paperHead, PAPER_STYLE } from '../../lib/newspaper.js';
import { makeRedis, getDates, getIssue, getIssues } from '../../lib/store.js';
import {
  SITE, AUTHOR, AUTHOR_URL, esc, stripDashes, paragraphs, longDate, shortDate,
  articleBodyHtml, DEPT_CSS,
  headCommon, css, headerInterior, footerHtml, publishingNote, freighterWeeklyBlock,
} from '../../lib/layout.js';
import { topicsForIssue, topicSlugsForIssue, topicUrl, storiesOn } from '../../lib/topics.js';

const PAGE_CSS = `
.also-by{margin-top:32px;padding-top:24px;border-top:1px solid var(--ink-4)}
.also-by-label{font-family:'Josefin Sans',sans-serif;font-size:10px;letter-spacing:.22em;text-transform:uppercase;color:var(--lake);margin-bottom:14px}
.also-by-list{list-style:none;padding:0;display:grid;gap:12px}
.also-by-list li{padding:10px 0;border-bottom:1px solid var(--ink-4)}
.also-by-list a{font-family:'IM Fell English',Georgia,serif;font-size:17px;color:var(--ink);font-weight:700}
.also-by-desc{font-size:14px;color:var(--ink-3);font-style:italic;margin-top:3px}
.related-issues{margin-top:36px;padding-top:24px;border-top:1px solid var(--ink-4)}
`;

function searchText(value, maxLength) {
  const text = stripDashes(String(value || ''))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3).replace(/\s+\S*$/, '').trim() + '...';
}

export function issueSearchTitle(headline, editionDate) {
  if (editionDate) {
    const suffix = ` | ${shortDate(editionDate)}`;
    return searchText(headline, 60 - suffix.length) + suffix;
  }
  const clean = searchText(headline, 60);
  const branded = `${clean} | Great Lakes Gazette`;
  return branded.length <= 60 ? branded : clean;
}

export function buildIssuePage(date, issue, nav) {
  const dateLong  = longDate(date);
  const dateShort = shortDate(date);

  const briefObj  = readingCopy(issue.brief || {},nav?.prior);
  const modern = hasLedger(briefObj, date);
  const briefBody = (Array.isArray(briefObj.sections) && briefObj.sections.length)
    ? articleBodyHtml(briefObj)
    : paragraphs(briefObj.brief || briefObj.html || issue.html || '');
  const stories = modern ? frontStories(briefObj) : [];
  const readingLead = stories[0];
  const headline  = stripDashes((readingLead?.headline || briefObj.headline || issue.headline || `Daily Maritime Brief for ${dateShort}`).trim());
  const summary   = searchText(
    readingLead?.deck || readingLead?.paragraphs?.[0] || briefObj.deck || briefObj.summary || briefObj.brief || issue.summary ||
      `The Great Lakes Gazette daily maritime brief by ${AUTHOR} for ${dateLong}.`,
    155,
  );
  const searchTitle = issueSearchTitle(headline, date);
  const spotlight = briefObj.spotlight && briefObj.spotlight !== 'none' ? stripDashes(briefObj.spotlight) : null;
  const { prevDate, nextDate, related } = nav || {};
  const issueTopics = topicsForIssue(issue,nav?.prior);

  const published = modern ? briefObj.ledger.builtAt : date + 'T12:00:00Z';
  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [{
      '@type': 'NewsArticle',
      headline,
      description: summary,
      datePublished: published,
      dateModified: issue.corrected_at || published,
      author: {
        '@type': 'Person',
        '@id': 'https://chrisizworski.com/#person',
        name: AUTHOR,
        url: AUTHOR_URL,
        sameAs: [
          AUTHOR_URL,
          'https://michigantroutreport.com',
          'https://daily.michigantroutreport.com',
          'https://michiganbirdingreport.com',
          'https://freighterviewfarms.com',
          'https://www.wikidata.org/wiki/Q138283432',
        ]
      },
      publisher: {
        '@type': 'Organization',
        name: 'Great Lakes Gazette',
        url: SITE,
        founder: { '@id': 'https://chrisizworski.com/#person' },
        logo: { '@type': 'ImageObject', url: `${SITE}/og-image.png` }
      },
      image: `${SITE}/og-image.png`,
      mainEntityOfPage: `${SITE}/issue/${date}`,
      articleSection: ['Maritime News', ...issueTopics.map(topic => topic.name)],
      keywords: ['Great Lakes shipping', 'vessel movements', 'AIS tracking', 'freighters', 'Chris Izworski', ...issueTopics.map(topic => topic.name)].join(', '),
    }, {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: AUTHOR, item: AUTHOR_URL },
        { '@type': 'ListItem', position: 2, name: 'Great Lakes Gazette', item: SITE },
        { '@type': 'ListItem', position: 3, name: dateLong, item: `${SITE}/issue/${date}` },
      ]
    }]
  });

  return `<!DOCTYPE html>
<html lang="en"><head>
${headCommon()}
<title>${esc(searchTitle.includes(AUTHOR) ? searchTitle : searchTitle + " | " + AUTHOR)}</title>
<meta name="description" content="${esc(summary.includes(AUTHOR) ? summary : AUTHOR + " reports on the Great Lakes. " + searchText(summary, 115))}">
<meta name="author" content="${AUTHOR}">
<meta name="keywords" content="Great Lakes shipping, vessel movements, Soo Locks, AIS tracking, NOAA water levels, ${esc(dateShort)}, Chris Izworski">
<link rel="canonical" href="${SITE}/issue/${date}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(headline)} | Great Lakes Gazette">
<meta property="og:description" content="${esc(summary)}">
<meta property="og:url" content="${SITE}/issue/${date}">
<meta property="og:site_name" content="Great Lakes Gazette">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:author" content="${AUTHOR_URL}">
<meta property="article:published_time" content="${esc(published)}">
<meta property="article:section" content="Maritime News">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@izworskic">
<meta name="twitter:creator" content="@izworskic">
<meta name="twitter:title" content="${esc(headline)} | Great Lakes Gazette">
<meta name="twitter:description" content="${esc(summary)}">
<meta name="twitter:image" content="${SITE}/og-image.png">
<script type="application/ld+json">${schema.replaceAll('<', '\\u003c')}</script>
<style>${css()}${DEPT_CSS}${PAGE_CSS}</style>${PAPER_STYLE}
</head><body>
${paperHead(date, briefObj.issueNumber, { ledger: modern })}
<main class="paper">
  ${modern ? newspaper(briefObj, { stories, extras: freighterWeeklyBlock(issue.freighterWeekly) }) : `<div class="paper-copy legacy">
  <div class="breadcrumb"><a href="${AUTHOR_URL}">${AUTHOR}</a> &rsaquo; <a href="/">Great Lakes Gazette</a> &rsaquo; ${esc(dateLong)}</div>
  <div class="kicker">Vol. I &nbsp;&middot;&nbsp; ${esc(dateLong)}</div>
  <h1 class="headline">${esc(headline)}</h1>
  <div class="byline">Published by <a href="/chris-izworski">${AUTHOR}</a> &nbsp;&middot;&nbsp; Founder, Great Lakes Gazette &nbsp;&middot;&nbsp; ${esc(dateShort)}</div>
  ${publishingNote(briefObj)}

  ${briefObj.deck ? `<div class="deck">${esc(stripDashes(briefObj.deck))}</div>` : ''}
  <div class="brief dropcap">${briefBody}</div>

  ${spotlight ? `<div class="spotlight">
    <div class="spotlight-label">Vessel Spotlight</div>
    <div class="spotlight-text">${esc(spotlight)}</div>
  </div>` : ''}

  ${freighterWeeklyBlock(issue.freighterWeekly)}</div>`}
  <div class="paper-copy">
  ${issueTopics.length ? `<nav class="topic-pills" aria-label="Topics in this edition">${issueTopics.map(topic => `<a class="topic-pill" href="${topicUrl(topic)}">${esc(topic.name)}</a>`).join('')}</nav>` : ''}
  <nav class="turn" aria-label="Adjacent editions">
    ${prevDate ? `<a href="/issue/${prevDate}" rel="prev">&larr; Previous edition, ${esc(shortDate(prevDate))}</a>` : '<span></span>'}
    <span class="pn-spacer"></span>
    ${nextDate ? `<a href="/issue/${nextDate}" rel="next">Next edition, ${esc(shortDate(nextDate))} &rarr;</a>` : `<a href="/">Today's edition &rarr;</a>`}
  </nav>

  ${related && related.length ? `<div class="related-issues">
    <div class="section-label">Related Great Lakes Shipping Editions</div>
    ${related.map(n => `<div class="r-item"><span class="r-date">${esc(longDate(n.date))}</span><a class="r-head" href="/issue/${n.date}${n.anchor || ''}">${esc(stripDashes(n.headline || 'Daily Maritime Brief'))}</a></div>`).join('\n    ')}
  </div>` : ''}

  <div class="author-bio">
    <div class="author-bio-label">About the Author</div>
    <div class="author-bio-text"><a href="${AUTHOR_URL}">${AUTHOR}</a> is a Bay City, Michigan writer and the founder of the <a href="${SITE}">Great Lakes Gazette</a>, a daily maritime news publication. He also publishes <a href="https://daily.michigantroutreport.com">Michigan Trout Daily</a> and operates the <a href="https://michigantroutreport.com">Michigan Trout Report</a>.</div>
  </div>

  <div class="also-by">
    <div class="also-by-label">Also by ${AUTHOR}</div>
    <ul class="also-by-list">
      <li><a href="https://daily.michigantroutreport.com" target="_blank" rel="noopener">Michigan Trout Daily</a><div class="also-by-desc">One Michigan trout stream conditions report every morning.</div></li>
      <li><a href="https://michigantroutreport.com" target="_blank" rel="noopener">Michigan Trout Report</a><div class="also-by-desc">Live conditions tracker for 110+ Michigan rivers.</div></li>
      <li><a href="https://freighterviewfarms.com" target="_blank" rel="noopener">Freighter View Farms</a><div class="also-by-desc">Seed-saving and Great Lakes-themed gardening blog.</div></li>
    </ul>
  </div>
</div></main>
${footerHtml()}
</body></html>`;
}

function notFoundPage(date) {
  return `<!DOCTYPE html>
<html lang="en"><head>
${headCommon()}
<title>No edition for ${esc(date)} | Great Lakes Gazette</title>
<meta name="robots" content="noindex">
<style>${css()}</style>
</head><body>
${headerInterior('')}
<div class="wrap-narrow" style="padding-top:40px">
  <h1 class="headline">No edition for ${esc(date)}</h1>
  <div class="brief"><p>The Gazette has no edition stored for that date. Editions from May 20 through July 1, 2026 were lost before the archive became permanent. Everything else is in the <a href="/archive">archive</a>, and <a href="/">today's edition</a> is on the front page.</p></div>
</div>
${footerHtml()}
</body></html>`;
}

export default async function handler(req, res) {
  const { date } = req.query;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).send('<h1>Invalid date format</h1><p>Use YYYY-MM-DD.</p>');
  }

  const r = makeRedis();
  if (!r) return res.status(503).send('<h1>Storage unavailable</h1>');

  try {
    const issue = await getIssue(r, date);
    if (!issue) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).send(notFoundPage(date));
    }

    // True neighbors from the permanent index, plus genuinely related nearby
    // editions. Generic freighter/weather tags cannot make two stories related.
    let nav = { prevDate: null, nextDate: null, related: [] };
    try {
      const dates = await getDates(r); // newest first
      const idx = dates.indexOf(date);
      if (idx !== -1) {
        nav.nextDate = idx > 0 ? dates[idx - 1] : null;
        nav.prevDate = idx < dates.length - 1 ? dates[idx + 1] : null;
        const candidates = dates
          .slice(Math.max(0, idx - 45), Math.min(dates.length, idx + 46))
          .filter(d => d !== date);
        const m = await getIssues(r, candidates);
        m.set(date, issue);
        nav.prior = m.get(nav.prevDate)?.brief?.ledger;
        const nonSpecificTopics = new Set(['great-lakes-freighters', 'water-levels-marine-weather']);
        const currentTopics = new Set(topicSlugsForIssue(issue, nav.prior).filter(slug => !nonSpecificTopics.has(slug)));
        nav.related = currentTopics.size ? candidates
          .map(candidateDate => {
            const [match] = storiesOn(candidateDate, m).map(story => ({
              ...story, sharedTopics:story.topics.filter(t=>currentTopics.has(t.slug)).length,
            })).sort((a,b)=>b.sharedTopics-a.sharedTopics);
            return {
              date: candidateDate,
              headline: match?.headline || '',
              anchor: match?.anchor,
              sharedTopics: match?.sharedTopics || 0,
              distance: Math.abs(Date.parse(`${candidateDate}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)),
            };
          })
          .filter(candidate => candidate.headline && candidate.sharedTopics > 0)
          .sort((a, b) => b.sharedTopics - a.sharedTopics || a.distance - b.distance || b.date.localeCompare(a.date))
          .slice(0, 4)
          .sort((a, b) => b.date.localeCompare(a.date)) : [];
      }
    } catch (e) { console.warn('[issue-page] nav failed:', e.message); }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=604800');
    return res.status(200).send(buildIssuePage(date, issue, nav));
  } catch (e) {
    console.error('[issue-page]', e.message);
    return res.status(500).send('<h1>Error rendering issue</h1>');
  }
}
