// GET /archive: the complete permanent archive, grouped by month, on the
// shared broadsheet chrome. Enumerates from the gazette:index set, so every
// edition ever stored appears, forever.

import { editionList } from '../topics.js';
import { listing, byDate } from '../listings.js';
import { makeRedis, getDates, getIssues } from '../store.js';
import {
  SITE, AUTHOR, AUTHOR_URL,
  headCommon, css, headerInterior, footerHtml,
} from '../layout.js';

export function renderArchive(entries) {
  const items = [...entries].sort(byDate);
  const intro = `Browse ${items.length} daily editions of the Great Lakes Gazette, published by ${AUTHOR} in Bay City, Michigan.`;

  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': `${SITE}/archive#webpage`, url: `${SITE}/archive`,
        name: 'Great Lakes Gazette Archive',
        isPartOf: { '@type': 'WebSite', name: 'Great Lakes Gazette', url: SITE },
        about: { '@id': `${AUTHOR_URL}/#person` }, description: intro.slice(0, 155),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.map((it, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE}/issue/${it.date}`,
            name: it.headline || 'Daily Maritime Brief',
          })),
        } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
        { '@type': 'ListItem', position: 2, name: 'Archive', item: `${SITE}/archive` } ] },
      { '@type': 'Person', '@id': `${AUTHOR_URL}/#person`, name: AUTHOR, url: AUTHOR_URL,
        sameAs: [AUTHOR_URL, 'https://github.com/izworskic'] }
    ]
  });

  return `<!DOCTYPE html>
<html lang="en"><head>
${headCommon()}
<title>Great Lakes Gazette Archive: Every Daily Edition by ${AUTHOR}</title>
<meta name="description" content="The full archive of the Great Lakes Gazette daily maritime brief by Chris Izworski. Vessel traffic, water levels, and shipping news across the Great Lakes.">
<link rel="canonical" href="${SITE}/archive">
<meta property="og:type" content="website">
<meta property="og:title" content="Great Lakes Gazette Archive">
<meta property="og:description" content="Every daily edition of the Great Lakes Gazette by Chris Izworski.">
<meta property="og:url" content="${SITE}/archive">
<meta property="og:site_name" content="Great Lakes Gazette">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${ld.replaceAll('<', '\\u003c')}</script>
<style>${css()}</style>
<link rel="stylesheet" href="/paper.css">
</head><body>
${headerInterior('/archive')}
<main class="wrap directory">
  <div class="breadcrumb"><a href="/">Great Lakes Gazette</a> &rsaquo; Archive</div>
  <h1 class="headline">The Gazette Archive</h1>
  <p class="intro">${intro.replace(AUTHOR, `<a href="/chris-izworski">${AUTHOR}</a>`)}</p>
  ${listing(items,{editions:true})}
</main>
${footerHtml()}
</body></html>`;
}

export default async function handler(req, res) {
  const r = makeRedis();
  const dates = await getDates(r);
  const entries = editionList(dates, await getIssues(r, dates));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!entries.length) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('<h1>Archive temporarily unavailable</h1><a href="/">Read the front page</a>');
  }
  res.setHeader('Cache-Control', entries.length < dates.length ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=300');
  return res.status(200).send(renderArchive(entries));
}
