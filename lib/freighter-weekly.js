// Great Lakes Freighter Weekly: the latest episode, fetched from the
// chrisizworski-com episode manifest at edition build time.
//
// The Gazette never writes episode copy into the fact ledger. This is a
// pointer to the ship tracker page, rendered as a Listen block on the front
// page and on each issue page. Any fetch or shape failure returns null so
// the edition publishes without it.

export const FREIGHTER_WEEKLY_EPISODES_URL =
  'https://raw.githubusercontent.com/izworskic/chrisizworski-com/main/data/freighter-weekly/episodes.json';
export const FREIGHTER_WEEKLY_SITE = 'https://chrisizworski.com';
export const FREIGHTER_WEEKLY_LISTEN_URL =
  `${FREIGHTER_WEEKLY_SITE}/great-lakes-freighter-tracking/`;

function cleanString(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function absoluteUrl(value) {
  const clean = cleanString(value);
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return clean.startsWith('/') ? FREIGHTER_WEEKLY_SITE + clean : '';
}

// Validate one manifest entry and return the fields the Listen block needs.
// Returns null for anything malformed so a bad manifest never breaks an edition.
export function normalizeFreighterWeeklyEpisode(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const title = cleanString(entry.title);
  const date = cleanString(entry.date);
  const audio = absoluteUrl(entry.audio);
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !audio) return null;
  return {
    title,
    date,
    durationLabel: cleanString(entry.durationLabel),
    description: cleanString(entry.description),
    audio,
    transcript: absoluteUrl(entry.transcript),
    listenUrl: FREIGHTER_WEEKLY_LISTEN_URL,
  };
}

// Fetch the newest episode from the manifest. Never throws: null means the
// edition publishes without a Listen block.
export async function fetchLatestFreighterWeekly({ fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  try {
    const response = await fetchImpl(FREIGHTER_WEEKLY_EPISODES_URL, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response || response.ok === false) return null;
    const json = await response.json();
    const episodes = Array.isArray(json) ? json : json?.episodes;
    if (!Array.isArray(episodes) || !episodes.length) return null;
    return normalizeFreighterWeeklyEpisode(episodes[0]);
  } catch {
    return null;
  }
}
