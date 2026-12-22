// GET /chris-izworski (rewritten via vercel.json): the author archive page.
// Keep the author, the archival photograph and the issue list distinct.

import { editionList } from '../topics.js';
import { listing, byDate } from '../listings.js';
import { makeRedis, getDates, getIssues } from '../store.js';
import {
  SITE, AUTHOR, AUTHOR_URL, esc,
  headCommon, css, headerInterior, footerHtml,
} from '../layout.js';

const BAY_PHOTO = 'https://chrisizworski.com/assets/garden/chris-izworski-heirloom-seed-garden-august-2024-bay-city.jpg';
const BAY_ALT = 'Freighter broadside on Saginaw Bay with birds overhead and a strip of salmon sky';
const PORTRAIT = 'https://chrisizworski.com/assets/portraits/chris-izworski.webp';
const PERSON = 'https://chrisizworski.com/#person';

const PAGE_CSS = `
.lede{font-style:italic;color:var(--ink-2);font-size:18px;margin-bottom:22px}
.publisher-bio{display:flex;align-items:center;gap:clamp(12px,3vw,24px);margin-bottom:22px}
.publisher-bio img{width:clamp(76px,21vw,126px);height:auto;flex:none;border-radius:50%}
.publisher-bio .lede{margin:5px 0 0}
@media(max-width:500px){.publisher-bio .headline{font-size:26px;line-height:1.12}.publisher-bio .lede{font-size:15px}}
.publisher-note{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:24px;align-items:start;margin-bottom:24px}
.publisher-note figure{margin:0}
.publisher-note img{display:block;width:100%;height:auto}
.publisher-note figcaption{font-size:15px;line-height:1.45;color:var(--ink-2);margin-top:8px}
.publisher-note p{margin:0 0 12px}
@media(max-width:680px){.publisher-note{grid-template-columns:1fr;gap:16px}}
.author-intro{font-size:16px;color:var(--ink-2);line-height:1.6;padding-bottom:10px;border-bottom:2px solid var(--ink)}
.author-intro a{color:var(--lake);font-weight:600}
`;

export function buildPage(entries) {
  const issues = [...entries].sort(byDate);

  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        url: SITE + '/chris-izworski',
        name: AUTHOR + ' | Great Lakes Gazette Author',
        primaryImageOfPage: {
          '@type': 'ImageObject',
          contentUrl: BAY_PHOTO,
          width: 1280, height: 848,
          caption: BAY_ALT,
          creator: { '@id': PERSON },
          creditText: AUTHOR + ' / Freighter View Farms',
        },
        mainEntity: {
          '@type': 'Person',
          '@id': 'https://chrisizworski.com/#person',
          name: AUTHOR,
          url: AUTHOR_URL,
          image: PORTRAIT,
          sameAs: [
            'https://github.com/izworskic',
            'https://freighterviewfarms.com/about/',
            'https://greatlakeslevels.org/chris-izworski',
            'https://www.linkedin.com/in/chris-izworski-15294510',
            'https://orcid.org/0009-0002-7268-6083',
          ],
        },
      },
      {
        '@type': 'CollectionPage',
        url: `${SITE}/chris-izworski`,
        name: `${AUTHOR}: Daily Great Lakes Maritime News Archive`,
        description: `Complete archive of daily Great Lakes Gazette issues by ${AUTHOR}. ${issues.length} daily maritime briefs.`,
        author: { '@id': 'https://chrisizworski.com/#person' },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: issues.length,
          itemListElement: issues.map((iss, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE}/issue/${iss.date}`,
            name: `${AUTHOR}: ${iss.headline || 'Daily Maritime Brief'}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: AUTHOR, item: AUTHOR_URL },
          { '@type': 'ListItem', position: 2, name: 'Great Lakes Gazette', item: SITE },
          { '@type': 'ListItem', position: 3, name: 'Daily Issues Archive', item: `${SITE}/chris-izworski` },
        ],
      },
    ],
  });

  return `<!DOCTYPE html>
<html lang="en"><head>
${headCommon()}
<title>${AUTHOR} | Great Lakes Gazette Author</title>
<meta name="description" content="${AUTHOR} founded the Great Lakes Gazette in Bay City, Michigan. Browse ${issues.length} daily reports on freighters, ports, water levels, and marine weather.">
<meta name="author" content="${AUTHOR}">
<meta name="keywords" content="Chris Izworski, Great Lakes Gazette, Great Lakes shipping news, daily maritime brief, Great Lakes Bay Region, Bay City Michigan">
<link rel="canonical" href="${SITE}/chris-izworski">
<meta property="og:type" content="profile">
<meta property="og:title" content="${AUTHOR}: Great Lakes Gazette Archive">
<meta property="og:description" content="${issues.length} daily maritime briefs by ${AUTHOR}.">
<meta property="og:url" content="${SITE}/chris-izworski">
<meta property="og:site_name" content="Great Lakes Gazette">
<meta property="og:image" content="${BAY_PHOTO}">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="848">
<meta property="og:image:alt" content="${BAY_ALT}">
<meta name="twitter:image" content="${BAY_PHOTO}">
<meta name="twitter:image:alt" content="${BAY_ALT}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${schema}</script>
<style>${css()}${PAGE_CSS}</style>
<link rel="stylesheet" href="/paper.css">
</head><body>
${headerInterior('/chris-izworski')}
<main class="wrap directory">
  <div class="breadcrumb"><a href="${AUTHOR_URL}">${AUTHOR}</a> &rsaquo; <a href="/">Great Lakes Gazette</a> &rsaquo; Archive</div>
  <div class="publisher-bio"><img src="${PORTRAIT}" alt="Chris Izworski, publisher of the Great Lakes Gazette" width="1024" height="1024"><div>
  <h1 class="headline">${AUTHOR}</h1>
  <p class="lede">Publisher of the Great Lakes Gazette in Bay City, Michigan · ${issues.length} editions</p>
  </div></div>
  <div class="publisher-note">
    <figure>
      <a href="${BAY_PHOTO}"><img src="${BAY_PHOTO}" alt="${BAY_ALT}" width="1280" height="848"></a>
      <figcaption>Saginaw Bay, Michigan. <a href="https://chrisizworski.com/chris-izworski-photos/#frame-102">Photograph by ${AUTHOR}</a>.</figcaption>
    </figure>
    <div class="author-intro">
      <p><a href="${AUTHOR_URL}">${AUTHOR}</a> founded the <a href="${SITE}">Great Lakes Gazette</a> on Saginaw Bay. Look closely at his photograph. You can pick out the long boom over the deck and the birds above the ship. Where is the freighter headed? The photograph leaves that question open.</p>
      <p>For a particular passage, open the edition for that date below. Look for a vessel name, a port and a reported time. An expected arrival and a recorded passage tell you different things.</p>
      <p>The Gazette draws on vessel reports, NOAA water levels and National Weather Service forecasts. The Gazette labels AI-written stories and checks them against source records. Chris is the publisher. The byline does not imply personal review of every edition.</p>
    </div>
  </div>
  ${listing(issues,{editions:true,author:true})}
</main>
${footerHtml()}
</body></html>`;
}

export default async function handler(req, res) {
  const r = makeRedis();
  if (!r) return res.status(503).send('<h1>Storage unavailable</h1>');

  try {
    const dates = await getDates(r);
    const m = await getIssues(r, dates);
    const issues = editionList(dates, m);
    if (!issues.length) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).send('<h1>Archive temporarily unavailable</h1><a href="/">Read the front page</a>');
    }
    const html = buildPage(issues);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', issues.length < dates.length ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=300');
    return res.send(html);
  } catch (e) {
    console.error('[chris-izworski archive]', e.message);
    return res.status(500).send(`<h1>Error</h1><p>${esc(e.message)}</p>`);
  }
}
