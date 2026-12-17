# Great Lakes Gazette

**A daily Great Lakes maritime newspaper.**

Live at: [gazette.chrisizworski.com](https://gazette.chrisizworski.com)

Built and published by [Chris Izworski](https://chrisizworski.com) from Bay City, Michigan.

## What It Is

The GitHub Actions publisher attempts one dated issue in the Michigan morning.
The server stages the issue and the workflow persists it on the gazette-data branch.
Public requests only read that archive. The same stored record powers the front page,
permanent issue, full-text feeds and main-site cards.

The editor groups dated shipping news, NWS bulletins and ship reports by subject.
One Anthropic request writes the lead and a second story. Another checks both against
their evidence before publication. Local stories take over on a failed check or missing key. NOAA station readings use Low Water Datum.
Ship reports are snapshots. Estimates cannot establish arrivals. [Publication details,
photographs and recovery](docs/MORNING_EDITION.md).

## Automated Organic Growth Engine

Each stored edition also updates a deterministic discovery layer without another AI call or
scheduled job:

- Eight permanent search-aligned topic archives covering Great Lakes freighters, the Soo Locks,
  each lake's shipping, water levels, and marine weather
- Topic-aware links from each issue to relevant hubs and related editions
- A clean standard sitemap plus a separate two-day Google News sitemap
- Full-text RSS and JSON Feed 1.1 distribution
- IndexNow submission for the issue and every affected discovery page
- Vercel Web Analytics pageview instrumentation on public pages

The executable launch benchmark is stored in `benchmarks/gazette-growth.json` and enforced by
`npm run benchmark:growth`. This is an internal release gate, not a public roadmap.

## Shared navigation

The Gazette serves the main site's header, stylesheet and menu script locally.
To pick up a navigation change, run `node scripts/sync-site-navigation.mjs /path/to/chrisizworski-com` from this repository using a trusted checkout of the main site, then run `npm test`.
The script renders the shared header and points its links to chrisizworski.com.
Keep the Gazette masthead and edition links on the Gazette domain.

## Public API

Public pages that need the newest stored edition should call `GET /api/latest`. It is read-only, cached, and does not require a credential.

The compatibility route `/api/generate` reads an existing edition. Only the authenticated
GitHub capture on `/api/cron` may prepare a new issue. Never put a secret in client code or source.

## Built By

Chris Izworski is a Michigan 911 director turned AI implementer and Solutions Consultant at [Prepared](https://www.prepared911.com). He lives in Bay City, Michigan, where the Saginaw River meets Saginaw Bay and Great Lakes freighters are a daily backdrop.

- Website: [chrisizworski.com](https://chrisizworski.com)
- Great Lakes blog: [freighterviewfarms.com](https://freighterviewfarms.com)
- Great Lakes pages: [chrisizworski.com/great-lakes/](https://chrisizworski.com/great-lakes/)
