// A comparison is a pair of attributed name reports, never a reconstructed voyage.
// Reuse yesterday's already-fetched issue. Missing or ambiguous history is optional.
import { michiganDateKey } from './dates.js';
import { parseBoatNerdTime, whenText } from './fact-ledger.js';

const HOUR = 3600000;
const key = value => String(value || '').trim().toUpperCase().replace(/\s+/g, ' ');
export const previousDate = date => new Date(Date.parse(date + 'T12:00:00Z') - 24 * HOUR).toISOString().slice(0, 10);

export function displayName(name) {
  return name.replace(/\b[A-Z]{2,}\b/g, word =>
    /^(CSL|US|CG|RT|USS|USCG|II|III|IV|ATB|HMCS|BBC)$/.test(word) ? word : word[0] + word.slice(1).toLowerCase());
}

function usable(v) {
  return v && typeof v.vessel === 'string' && typeof v.location === 'string'
    && /^[A-Za-z][A-Za-z .'&-]{3,70}$/.test(v.vessel) && !/^(unknown|test|unidentified|no name)\b/i.test(v.vessel)
    && !/^(unknown|\d|offshore)|\b(hours?|miles?|minutes?|from)\b/i.test(v.location)
    && /^[A-Za-z][A-Za-z .'/()-]{2,79}$/.test(v.location)
    && /^(up|down|east|west|north|south|in|out)bound$/i.test(v.direction)
    && Number.isFinite(v.reportedAt) && parseBoatNerdTime(v.reportedRaw) === v.reportedAt;
}

export function comparisons(ledger, prior) {
  const date = previousDate(ledger.publicationDate);
  if (!ledger.aisClock.verified || !prior?.aisClock?.verified || prior.publicationDate !== date ||
      !Array.isArray(prior.vessels) || !Number.isFinite(Date.parse(prior.builtAt)) ||
      michiganDateKey(prior.builtAt) !== date) return [];
  const closed = Date.parse(prior.builtAt);
  const pairs = [];
  for (const v of ledger.vessels) {
    if (!usable(v) || v.reportedAt <= closed) continue;
    const matches = prior.vessels.filter(p => key(p?.vessel) === key(v.vessel));
    const p = matches[0];
    if (matches.length !== 1 || !usable(p) || key(v.direction) !== key(p.direction) ||
        key(p.location) === key(v.location) || p.reportedAt > closed ||
        closed - p.reportedAt > 24 * HOUR || v.reportedAt - p.reportedAt > 36 * HOUR) continue;
    pairs.push({ currentId: v.id, date, priorId: p.id, vessel: p.vessel, location: p.location,
      direction: p.direction, reportedAt: p.reportedAt, reportedRaw: p.reportedRaw });
  }
  return pairs;
}

export function comparisonCopy(v, pair, date) {
  const first = whenText(pair.reportedAt, date);
  const second = whenText(v.reportedAt, date);
  const at = place => place === 'Soo Locks' ? 'the Soo Locks' : place;
  return {
    headline: `${displayName(v.vessel)} reported at ${at(pair.location)}, then ${at(v.location)}`,
    body: `At ${first}, BoatNerd listed ${displayName(v.vessel)} at ${at(pair.location)}. A second report at ${second} placed the same name at ${at(v.location)}. Both reports show the ship ${v.direction.toLowerCase()}.`,
  };
}

// Include links, never article bodies, in a separate partner column. WordPress
// date_gmt is UTC without an offset. Do not guess the zone of legacy date fields.
export function wireItems(items, close) {
  const seen = new Set();
  if (!Number.isFinite(close) || !Array.isArray(items)) return [];
  return items.flatMap(item => {
    if (typeof item?.postTitle !== 'string' || typeof item.url !== 'string' ||
        !/^https:\/\/(?:www\.)?boatnerd\.com\/news\/[a-z0-9][a-z0-9-]*\/?$/i.test(item.url)) return [];
    const title = item.postTitle.trim().replace(/\s+/g, ' ');
    const publishedAt = Date.parse(item.publishedAt);
    if (!title || title.length > 180 || /[<>]/.test(title) || !Number.isFinite(publishedAt) ||
        new Date(publishedAt).toISOString() !== item.publishedAt ||
        close < publishedAt || close - publishedAt > 48 * HOUR) return [];
    return [{ url: item.url, title, publishedAt }];
  }).sort((a, b) => b.publishedAt - a.publishedAt).filter(item => {
    const slug = item.url.split('/news/').at(-1).replace(/\/$/, '');
    if (seen.has(slug) || seen.has(key(item.title))) return false;
    seen.add(slug);
    seen.add(key(item.title));
    return true;
  }).slice(0, 4);
}

// An attributed headline can lead only once. Avoid generic recaps, vague
// "today" claims, incomplete sentences and dates the calendar gate cannot certify.
export function newsCandidates(items, close, recent = []) {
  return items.flatMap(({ title, publishedAt, url }, index) => {
    if (title.length > 112 || title.split(/\s+/).length > 17 ||
        /[!?<>\u2013\u2014]|\b(today|tomorrow|yesterday|breaking|roundup|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i.test(title) ||
        recent.some(subject => key(subject) === key(title))) return [];
    const disruption = /\b(closes?|closed|closure|collision|grounding|grounded|sinks?|sunk|rescue|reopens?|suspends?|strike|disabled|fire|icebreaking)\b/i.test(title);
    const change = /\b(new|first|last|launch(?:ed|es)?|retires?|scrap\w*|record|opens?|sale|sold|approv\w*|expand\w*|double\w*|capacity|shipyard|drydock|inves\w*|build\w*)\b/i.test(title);
    if (!disruption && !change) return [];
    const id = 'n' + (index + 1);
    const score = (disruption ? 135 : 109) - Math.floor((close - publishedAt) / (2 * HOUR));
    return [{ id, subject: title, score, fact: { kind: 'news', id, text: title, publishedAt, url } }];
  });
}
