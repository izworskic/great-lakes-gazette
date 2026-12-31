import { makeRedis, getDates, getIssues } from '../store.js';
import {
  SITE, AUTHOR, AUTHOR_URL, esc,
  headCommon, css, headerInterior, footerHtml, topicSectionNavHtml,
} from '../layout.js';
import {
  TOPICS, topicBySlug, storiesOn, topicUrl,
} from '../topics.js';

import { byDate, listing } from '../listings.js';

const PERSON_ID = 'https://chrisizworski.com/#person';

export function collectTopicEditions(dates, issuesMap) {
  const collections = Object.fromEntries(TOPICS.map(topic => [topic.slug, []]));
  collections.all = [];
  for (const date of [...new Set(dates)].sort().reverse()) {
    for (const story of storiesOn(date, issuesMap)) {
      collections.all.push(story);
      for (const topic of story.topics) collections[topic.slug].push(story);
    }
  }
  return collections;
}

function personSchema() {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: AUTHOR,
    url: AUTHOR_URL,
    sameAs: [
      'https://www.wikidata.org/wiki/Q138283432',
      'https://github.com/izworskic',
      'https://www.youtube.com/@izworskic',
    ],
  };
}

export function renderTopicIndex(collections) {
  const counts = Object.fromEntries(TOPICS.map(topic => [topic.slug, collections[topic.slug]?.length || 0]));
  const latest = collections.all || [];
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${SITE}/topics#webpage`,
        url: `${SITE}/topics`,
        name: 'Great Lakes Shipping Topics',
        description: 'Daily Great Lakes freighter, ship traffic, lake shipping, water level, and marine weather archives by Chris Izworski.',
        author: { '@id': PERSON_ID },
        isPartOf: { '@type': 'WebSite', name: 'Great Lakes Gazette', url: SITE },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: TOPICS.length,
          itemListElement: TOPICS.map((topic, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: topic.name,
            url: `${SITE}${topicUrl(topic)}`,
          })),
        },
      },
      personSchema(),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
          { '@type': 'ListItem', position: 2, name: 'Shipping Topics', item: `${SITE}/topics` },
        ],
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="en"><head>
${headCommon()}
<title>Great Lakes Shipping Topics | ${AUTHOR}</title>
<meta name="description" content="Search Great Lakes Gazette stories by Chris Izworski by ship, port or date. Browse the Soo Locks, five lakes, freighters and marine weather.">
<meta name="author" content="${AUTHOR}">
<link rel="canonical" href="${SITE}/topics">
<meta property="og:type" content="website">
<meta property="og:title" content="Great Lakes Shipping Topics">
<meta property="og:description" content="Eight continuously updated archives for Great Lakes freighters, shipping, locks, water levels, and marine weather.">
<meta property="og:url" content="${SITE}/topics">
<meta property="og:site_name" content="Great Lakes Gazette">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(graph).replaceAll('<', '\\u003c')}</script>
<style>${css()}</style>
<link rel="stylesheet" href="/paper.css">
</head><body>
${headerInterior('/topics')}
<main class="wrap directory">
  <div class="breadcrumb"><a href="/">Great Lakes Gazette</a> &rsaquo; Shipping Sections</div>
  <div class="kicker">The Latest from the Five Lakes</div>
  <h1 class="headline">Great Lakes Shipping News</h1>
  ${topicSectionNavHtml({ counts, heading: 'Browse by Waterway' })}
  <section class="news-lead" aria-labelledby="latest-shipping-news">
    <h2 class="section-label" id="latest-shipping-news">All stories</h2>
    ${latest.length ? listing(latest) : '<p class="intro">No stories are available. <a href="/archive">Browse the archive</a>.</p>'}
  </section>
</main>
${footerHtml()}
</body></html>`;
}

export function renderTopicPage(topic, reports) {
  const items = [...reports].sort(byDate);
  const canonical = `${SITE}${topicUrl(topic)}`;
  const latestDate = items[0]?.date;
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: topic.title,
        description: topic.description,
        author: { '@id': PERSON_ID },
        about: topic.name,
        ...(latestDate ? { dateModified: latestDate } : {}),
        isPartOf: { '@type': 'WebSite', name: 'Great Lakes Gazette', url: SITE },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.headline,
            url: `${SITE}/issue/${item.date}${item.anchor || ''}`,
          })),
        },
      },
      personSchema(),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
          { '@type': 'ListItem', position: 2, name: 'Shipping Sections', item: `${SITE}/topics` },
          { '@type': 'ListItem', position: 3, name: topic.name, item: canonical },
        ],
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="en"><head>
${headCommon()}
<title>${esc(topic.title)} | ${AUTHOR}</title>
<meta name="description" content="${esc(topic.description)} By ${AUTHOR}.">
<meta name="author" content="${AUTHOR}">
${items.length ? '' : '<meta name="robots" content="noindex,follow">'}
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(topic.title)}">
<meta property="og:description" content="${esc(topic.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="Great Lakes Gazette">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(graph).replaceAll('<', '\\u003c')}</script>
<style>${css()}</style>
<link rel="stylesheet" href="/paper.css">
</head><body>
${headerInterior('/topics')}
<main class="wrap directory">
  <div class="breadcrumb"><a href="/">Great Lakes Gazette</a> &rsaquo; <a href="/topics">Shipping Sections</a> &rsaquo; ${esc(topic.name)}</div>
  <div class="kicker">Great Lakes Gazette &nbsp;&middot;&nbsp; <a href="/chris-izworski">${AUTHOR}</a></div>
  <h1 class="headline">${esc(topic.title)}</h1>
  <details class="switch-section">
    <summary>Change section</summary>
    ${topicSectionNavHtml({active:topic.slug})}
  </details>
  <section class="news-lead" aria-labelledby="topic-editions">
    <h2 class="section-label" id="topic-editions">Latest Reports</h2>
    ${items.length ? listing(items) : '<p class="intro">No stories in this section yet. <a href="/topics">See all stories</a>.</p>'}
  </section>
</main>
${footerHtml()}
</body></html>`;
}

function notFoundPage() {
  return `<!DOCTYPE html><html lang="en"><head>${headCommon()}<title>Section not found | Great Lakes Gazette</title><meta name="robots" content="noindex"><style>${css()}</style><link rel="stylesheet" href="/paper.css">
</head><body>${headerInterior('/topics')}<main class="wrap-narrow" style="padding-top:40px"><h1 class="headline">Section not found</h1><p class="intro">Browse the <a href="/topics">Great Lakes shipping sections</a> or return to <a href="/">today's edition</a>.</p></main>${footerHtml()}</body></html>`;
}

function unavailablePage() {
  return `<!DOCTYPE html><html lang="en"><head>${headCommon()}<title>Shipping sections temporarily unavailable | Great Lakes Gazette</title><meta name="robots" content="noindex"><style>${css()}</style><link rel="stylesheet" href="/paper.css">
</head><body>${headerInterior('/topics')}<main class="wrap-narrow" style="padding-top:40px"><h1 class="headline">Shipping sections are temporarily unavailable</h1><p class="intro">Today's full edition remains on the <a href="/">Gazette front page</a>. Please try the sections again shortly.</p></main>${footerHtml()}</body></html>`;
}

export default async function handler(req, res) {
  const slug = typeof req.query?.slug === 'string' ? req.query.slug : '';
  const topic = slug ? topicBySlug(slug) : null;
  if (slug && !topic) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).send(notFoundPage());
  }

  let dates = [];
  let issuesMap = new Map();
  try {
    const r = makeRedis();
    dates = await getDates(r);
    issuesMap = await getIssues(r, dates);
  } catch (error) {
    console.error('[topics]', error.message);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send(unavailablePage());
  }
  if (!dates.length || !issuesMap.size) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send(unavailablePage());
  }
  const collections = collectTopicEditions(dates, issuesMap);
  const html = topic
    ? renderTopicPage(topic, collections[topic.slug] || [])
    : renderTopicIndex(collections);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', issuesMap.size < dates.length ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=300');
  return res.status(200).send(html);
}
