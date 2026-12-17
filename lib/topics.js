import { frontStories, readingCopy } from './newsroom.js';
import { previousDate } from './morning-desk.js';

export const TOPICS = [
  {
    slug: 'great-lakes-freighters',
    name: 'Great Lakes Freighters',
    label: 'Freighters',
    title: 'Great Lakes Freighter News & Daily Ship Reports',
    description: 'Daily Great Lakes freighter news, vessel movements, port calls, and ship traffic reports from the Great Lakes Gazette archive.',
    intro: [
      'Follow Great Lakes freighters through a continuously updated record of daily vessel movements, port calls, cargo activity, and shipping conditions across the five lakes.',
      'Each report is drawn from the Great Lakes Gazette, Chris Izworski\'s daily maritime newspaper assembled from live AIS observations, port reports, NOAA water levels, and National Weather Service marine forecasts.',
    ],
    patterns: [
      /\bfreighters?\b/i, /\blakers?\b/i, /\bbulk carriers?\b/i,
      /\bore carriers?\b/i, /\bvessels?\b/i, /\bships?\b/i,
      /\btug(?:boat)?s?\b/i, /\bbarges?\b/i, /\bAIS\b/i,
      /\bthousand[- ]footers?\b/i, /\bself[- ]unloaders?\b/i,
      /\bore boats?\b/i, /\bsteamers?\b/i, /\bflaggers?\b/i,
      /\bcarferr(?:y|ies)\b/i, /\btankers?\b/i, /\bicebreakers?\b/i,
      /\bschooners?\b/i,
    ],
  },
  {
    slug: 'soo-locks',
    name: 'Soo Locks',
    title: 'Soo Locks News: Daily Ship Traffic & Freighters',
    description: 'Latest Soo Locks news, freighter passages, and St. Marys River ship traffic reported in daily Great Lakes Gazette editions.',
    intro: [
      'Track Soo Locks news and the freighters moving between Lake Superior and the lower Great Lakes through the St. Marys River system.',
      'This archive automatically gathers Gazette editions that report activity at Sault Ste. Marie, the Soo Locks, Whitefish Bay, and the approaches used by upbound and downbound commercial traffic.',
    ],
    patterns: [
      /\bSoo Locks?\b/i, /\bSault Ste\.? Marie\b/i, /\bSt\.? Marys River\b/i,
      /\bSaint Marys River\b/i, /\bWhitefish (?:Bay|Point)\b/i, /\bGros Cap\b/i,
      /\bthe Soo\b/i,
    ],
  },
  {
    slug: 'lake-superior-shipping',
    name: 'Lake Superior Shipping',
    label: 'Lake Superior',
    title: 'Lake Superior Shipping News & Freighter Reports',
    description: 'Daily Lake Superior shipping news, freighter movements, port calls, marine weather, and cargo reports from the Great Lakes Gazette.',
    intro: [
      'Read the latest Lake Superior shipping reports, including vessel movements, cargo activity, weather, and port calls around the largest Great Lake.',
      'Relevant daily Gazette editions are collected here automatically when they cover Lake Superior or its commercial ports and approaches, including Duluth-Superior, Two Harbors, Marquette, and Thunder Bay.',
    ],
    patterns: [
      /\bLake Superior\b/i, /\bDuluth-Superior\b/i,
      /\bPresque Isle Harbor\b/i, /\bKeweenaw\b/i,
    ],
    places: ['Duluth', 'Superior', 'Two Harbors', 'Silver Bay', 'Thunder Bay', 'Marquette'],
  },
  {
    slug: 'lake-michigan-shipping',
    name: 'Lake Michigan Shipping',
    label: 'Lake Michigan',
    title: 'Lake Michigan Shipping News & Freighter Reports',
    description: 'Daily Lake Michigan shipping news, freighter movements, port calls, marine weather, and cargo reports from the Great Lakes Gazette.',
    intro: [
      'Follow Lake Michigan shipping through daily reports on freighter movements, port activity, cargoes, marine weather, and notable crossings.',
      'This living archive gathers Gazette editions about Lake Michigan and ports such as Chicago, Milwaukee, Green Bay, Manitowoc, Muskegon, and the industrial harbors at the lake\'s southern end.',
    ],
    patterns: [
      /\bLake Michigan\b/i,
    ],
    places: ['Chicago', 'Milwaukee', 'Green Bay', 'Manitowoc', 'Muskegon', 'Burns Harbor', 'Indiana Harbor', 'Sturgeon Bay'],
  },
  {
    slug: 'lake-huron-shipping',
    name: 'Lake Huron Shipping',
    label: 'Lake Huron',
    title: 'Lake Huron Shipping News & Freighter Reports',
    description: 'Daily Lake Huron shipping news, freighter movements, port calls, marine weather, and vessel reports from the Great Lakes Gazette.',
    intro: [
      'Follow Lake Huron vessels and port activity with daily coverage of freighter movements, cargo calls, marine weather, and the lake\'s connecting waterways.',
      'Gazette editions are added here automatically when they cover Lake Huron, Saginaw Bay, Port Huron, Alpena, the St. Clair River, or other important shipping locations in the region.',
    ],
    patterns: [
      /\bLake Huron\b/i, /\bSaginaw Bay\b/i, /\bSaginaw River\b/i,
      /\bSt\.? Clair River\b/i,
      /\bBlue Water Bridge\b/i, /\bMackinac Bridge\b/i,
    ],
    places: ['Port Huron', 'Alpena', 'Algonac', 'Marine City', 'Bay City'],
  },
  {
    slug: 'lake-erie-shipping',
    name: 'Lake Erie Shipping',
    label: 'Lake Erie',
    title: 'Lake Erie Shipping News & Freighter Reports',
    description: 'Daily Lake Erie shipping news, freighter movements, port calls, marine weather, and cargo reports from the Great Lakes Gazette.',
    intro: [
      'Read current Lake Erie shipping reports covering freighter passages, port calls, cargo activity, weather, and movement through the western lake approaches.',
      'This page automatically collects Gazette editions about Lake Erie, the Detroit River, and commercial ports including Toledo, Cleveland, Sandusky, Ashtabula, and Conneaut.',
    ],
    patterns: [
      /\bLake Erie\b/i, /\bDetroit River\b/i,
    ],
    places: ['Detroit', 'Toledo', 'Cleveland', 'Sandusky', 'Ashtabula', 'Conneaut', 'Lorain'],
  },
  {
    slug: 'lake-ontario-shipping',
    name: 'Lake Ontario & Seaway Shipping',
    label: 'Ontario & Seaway',
    title: 'Lake Ontario Shipping News & Freighter Reports',
    description: 'Daily Lake Ontario and St. Lawrence Seaway shipping news, vessel movements, port calls, and reports from the Great Lakes Gazette.',
    intro: [
      'Follow Lake Ontario and St. Lawrence Seaway shipping with daily reports on vessels, locks, ports, weather, and the route connecting the Great Lakes to the Atlantic.',
      'Relevant Gazette editions appear here automatically when they cover Lake Ontario, the Seaway, the Welland Canal, or ports such as Hamilton, Toronto, Oswego, and Massena.',
    ],
    patterns: [
      /\bLake Ontario\b/i, /\bSt\.? Lawrence Seaway\b/i, /\bSaint Lawrence Seaway\b/i,
      /\bWelland Canal\b/i, /\bHamilton Harbour\b/i, /\bHamilton Harbor\b/i,
    ],
    places: ['Port Weller', 'Port Colborne', 'Hamilton', 'Toronto', 'Oswego', 'Massena'],
  },
  {
    slug: 'water-levels-marine-weather',
    name: 'Water Levels & Marine Weather',
    label: 'Weather & levels',
    title: 'Great Lakes Water Levels & Marine Weather News',
    description: 'Daily Great Lakes water levels, marine weather, wind, waves, and navigation conditions reported by the Great Lakes Gazette.',
    intro: [
      'Monitor the conditions that shape Great Lakes navigation through daily reporting on lake levels, winds, waves, marine forecasts, and weather hazards.',
      'The Gazette builds these reports from NOAA station readings and National Weather Service marine forecasts, then connects the conditions to the day\'s vessel and port activity.',
    ],
    includeRoutineConditions: true,
    patterns: [
      /\bwater levels?\b/i, /\bLevels Ledger\b/i, /\bmarine (?:weather|forecast|warning)\b/i,
      /\bWeather on (?:the )?Water\b/i, /\bsmall craft advisory\b/i,
      /\bgale warning\b/i, /\bwave heights?\b/i, /\bNOAA\b/i,
    ],
  },
];

export function topicBySlug(slug) {
  return TOPICS.find(topic => topic.slug === slug) || null;
}

function cleanText(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function openingSentence(value, maxLength = 600) {
  const text = cleanText(value).slice(0, maxLength);
  const maskPeriod = match => match.replaceAll('.', '\u0000');
  const masked = text
    .replace(/\b(?:a\.m|p\.m)\./gi, maskPeriod)
    .replace(/\b(?:St|Ste|Co|Corp|Inc|Ltd|Dr|Mr|Mrs|Ms|Capt|Lt|Mt|Ft|No|Mich|Wis|Ont|Ind|Ill)\./gi, maskPeriod)
    .replace(/\b(?:[A-Z]\.){1,4}/g, maskPeriod);
  const ending = masked.match(/[.!?](?:["')\]]*)?(?:\s|$)/);
  if (!ending || ending.index == null) return text;
  return text.slice(0, ending.index + ending[0].trimEnd().length);
}

// A section archive must describe the article a reader actually opens. New
// editions file each story separately. For legacy editions use only the
// lead, excluding routine departments, spotlights and tomorrow's teasers.
export function issueLeadStoryText(issue) {
  const brief = issue && typeof issue.brief === 'object' ? issue.brief : {};
  const sourceSections = Array.isArray(brief.sections) ? brief.sections.filter(section => section?.body) : [];
  const leadSection = sourceSections.find(section => !cleanText(section.kicker));
  return [
    brief.headline,
    brief.deck,
    brief.leadSubject,
    leadSection?.body,
    sourceSections.length ? null : openingSentence(brief.brief),
  ].map(cleanText).filter(Boolean).join(' ');
}

// Lake and waterway sections use the news peg, not background later in the
// lead. This prevents a Sturgeon Bay repair story from becoming a Lake
// Superior story merely because it mentions an earlier stop in Superior.
export function issuePrimaryGeographyText(issue) {
  const brief = issue && typeof issue.brief === 'object' ? issue.brief : {};
  const sourceSections = Array.isArray(brief.sections) ? brief.sections.filter(section => section?.body) : [];
  const leadSection = sourceSections.find(section => !cleanText(section.kicker));
  return [
    brief.headline,
    brief.leadSubject,
    openingSentence(leadSection?.body || brief.brief),
  ].map(cleanText).filter(Boolean).join(' ');
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function placeUsedAsLocation(text, place) {
  const name = escapeRegex(place);
  const locationPreposition = [
    'at', 'in', 'into', 'from', 'off', 'near', 'past', 'through', 'toward',
    'towards', 'for', 'to', 'outside', 'around', 'along', 'within', 'bound for',
  ].join('|');
  const movementAction = [
    'leaves?', 'left', 'clears?', 'cleared', 'calls?', 'called',
    'arrives?', 'arrived', 'departs?', 'departed', 'docks?', 'docked',
    'loads?', 'loaded', 'unloads?', 'unloaded', 'passes?', 'passed',
    'heads?', 'headed', 'aims?', 'aimed', 'works?', 'worked', 'enters?',
    'entered', 'exits?', 'exited', 'reaches?', 'reached', 'visits?', 'visited',
    'approaches?', 'approached', 'moors?', 'moored', 'ties up', 'tied up',
  ].join('|');
  const locationNoun = [
    'harbou?r', 'port', 'dock', 'terminal', 'anchorage', 'breakwall',
    'channel', 'shipyard', 'yard', 'berth', 'waterfront', 'grain elevator',
  ].join('|');
  return new RegExp(
    `(?:(?<!far\\s)\\b(?:${locationPreposition})\\s+(?:the\\s+)?${name}\\b|` +
    `\\b(?:${movementAction})(?:\\s+(?:at|in|into|from|off|near|past|through|for|to))?\\s+(?:the\\s+)?${name}\\b|` +
    `\\b(?:${locationNoun})\\s+(?:at|in|near|outside)\\s+(?:the\\s+)?${name}\\b|` +
    `\\bport of\\s+${name}\\b|` +
    `\\b${name}(?:'s)?\\s+(?:${locationNoun})\\b|` +
    `\\b${name}[- ]bound\\b)`,
    'i',
  ).test(text);
}

function legacyTopics(issue) {
  const leadStoryText = issueLeadStoryText(issue);
  const geographyText = issuePrimaryGeographyText(issue);
  return TOPICS.filter(topic =>
    topic.patterns.some(pattern => pattern.test(
      topic.slug === 'great-lakes-freighters' || topic.slug === 'water-levels-marine-weather'
        ? leadStoryText
        : geographyText
    )) ||
    topic.places?.some(place => placeUsedAsLocation(geographyText, place))
  );
}

// Use the observation's own location. A watch list, destination field or
// ship named for a port is not evidence of a report at that port.
const waterways = {
  'soo-locks': /^(?:Soo Locks?|Sault Ste\.? Marie|St\.? Marys River|De ?Tour|Whitefish (?:Bay|Point)|Gros Cap)$/i,
  'lake-superior-shipping': /^(?:Duluth(?: Piers)?|Superior(?: Entry)?|Two Harbors|Marquette|Thunder Bay|Silver Bay|Keweenaw)$/i,
  'lake-michigan-shipping': /^(?:Chicago|Milwaukee|Green Bay|Manitowoc|Muskegon|Burns Harbor|Indiana Harbor|Sturgeon Bay|Straits of Mackinac)$/i,
  'lake-huron-shipping': /^(?:Algonac|Marine City|Port Huron|Stag Island(?: Upper)?|St\.? Clair River|Alpena|Saginaw(?: Bay| River)?|Bay City|Straits of Mackinac)$/i,
  'lake-erie-shipping': /^(?:Detroit|Detroit River(?: Light)?|Grassy Island|South East Shoal|Toledo|Cleveland|Sandusky|Ashtabula|Conneaut|Lorain)$/i,
  'lake-ontario-shipping': /^(?:Welland Canal|Port Weller|Port Colborne|Hamilton|Toronto|Oswego|Massena|St\.? Lawrence Seaway)$/i,
};

function storyTopics(story, ledger) {
  const opening = openingSentence(story.paragraphs?.[0]);
  const geography = [story.headline, story.deck, opening].map(cleanText).join(' ');
  const observation = story.kind === 'ships' && ledger?.vessels?.find(v=>v.id === story.id);
  const local = name => name.split(' / ').at(-1).trim();
  const places = [local(observation?.location || story.section || '')];
  // An earlier observation belongs here only when this headline actually
  // compares the two places. A ship can itself be named Whitefish Bay.
  if (observation) {
    for (const pair of ledger.pairs || []) {
      if (!pair.location || !(story.ids || [story.id]).includes(pair.currentId)) continue;
      const earlier = local(pair.location);
      if (placeUsedAsLocation(story.headline, earlier)) places.push(earlier);
    }
  }
  const forecast = story.kind === 'weather' && ledger?.weather?.find(w=>w.id === story.id);
  return TOPICS.filter(topic => {
    if (topic.slug === 'great-lakes-freighters') {
      return story.kind === 'ships' || (story.kind === 'news' && topic.patterns.some(rx=>rx.test(geography)));
    }
    if (topic.slug === 'water-levels-marine-weather') {
      return story.kind === 'weather' || (story.kind === 'news' && topic.patterns.some(rx=>rx.test(geography)));
    }
    if (forecast) return topic.patterns.some(rx=>rx.test(forecast.lake));
    if (story.kind === 'ships') {
      return places.some(location => waterways[topic.slug]?.test(location) ||
        topic.patterns.some(rx=>rx.test(location)));
    }
    return topic.patterns.some(rx=>rx.test(geography)) ||
      topic.places?.some(place=>placeUsedAsLocation(geography, place));
  });
}

export function issueStories(issue, prior) {
  if (!issue?.brief) return [];
  const brief = readingCopy(issue.brief, prior);
  const articles = frontStories(brief);
  if (!articles.length) {
    if (!brief.headline) return [];
    return [{ headline:cleanText(brief.headline), excerpt:issueExcerpt(issue),
      anchor:'', topics:legacyTopics(issue), search:issueLeadStoryText(issue) }];
  }
  return articles.map((story, i) => {
    const paragraphs = story.paragraphs || [];
    const excerpt = story.kind === 'weather' ? paragraphs[0] : story.deck || paragraphs[0];
    return {
      headline:cleanText(story.headline), section:cleanText(story.section),
      excerpt:issueExcerpt({brief:{deck:excerpt}}), anchor:i ? '#second' : '#lead',
      search:cleanText([story.deck,...paragraphs].join(' ')), topics:storyTopics(story, brief.ledger),
    };
  });
}

export function topicsForIssue(issue, prior) {
  const selected = new Set(issueStories(issue, prior).flatMap(s=>s.topics));
  return TOPICS.filter(t=>selected.has(t));
}

export function topicSlugsForIssue(issue, prior) {
  return topicsForIssue(issue, prior).map(topic => topic.slug);
}

export function storiesOn(date, issuesMap) {
  const prior = issuesMap.get(previousDate(date))?.brief?.ledger;
  return issueStories(issuesMap.get(date), prior).map(story=>({...story, date}));
}

export function editionList(dates, issuesMap) {
  return [...new Set(dates)].sort().reverse().flatMap(date=>{
    const [lead,second] = storiesOn(date, issuesMap);
    return lead ? [{date, headline:lead.headline, second:second?.headline,
      search:[lead.search,second?.search].filter(Boolean).join(' ')}] : [];
  });
}

export function topicUrl(topicOrSlug) {
  const slug = typeof topicOrSlug === 'string' ? topicOrSlug : topicOrSlug.slug;
  return `/topics/${slug}`;
}

export function issueExcerpt(issue, maxLength = 210) {
  const brief = issue && typeof issue.brief === 'object' ? issue.brief : {};
  const source = String(brief.deck || brief.brief || brief.dateline || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (source.length <= maxLength) return source;
  return source.slice(0, maxLength).replace(/\s+\S*$/, '').trim() + '...';
}
