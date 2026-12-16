# Morning edition

The front page and dated issues share a server-rendered newspaper. Editorial decisions happen once per publication attempt. A reader can inspect a previous observation, search this issue locally by ship name, open any watch point or lake and check current sources. Native disclosures, the full text and outbound links work without the search script.

## Publishing

1. Keep GitHub Actions as the only durable writer. Its date check, serialization and duplicate protections precede publication. Never regenerate history for a presentation change.
2. Build a Michigan-dated ledger. Deduplicate source IDs, preserve source times and separate a valid empty response from unavailable, stale, duplicated and conflicted reports. Require five passage lists fetched in the last hour, three distinct verified gauges and three lake forecasts. An eligible forecast may lead when all valid passage lists are empty. A failure of these gates still stops publication.
3. Match a name only across adjacent Michigan issues with verified clocks, distinct reported places, agreeing directions and chronological observations within 36 hours. The previous issue must have closed before the new report. The link opens the exact previous ledger row. It is a name match, with no claim of continuous tracking. Retain the original headline and text of existing issues. Retire the misleading relative-time teaser for ledger editions.
4. Use the existing WordPress feed’s explicit UTC publication time. A BoatNerd news headline with a change or disruption may lead if dated within 48 hours, eligible and absent from the recent lead list. Suppress generic recaps. A storm or special marine warning outranks news. Other bulletin notices remain visible above the stories. The ranking weights are editorial preferences, not calibrated severity scores. Every forecast describes the bulletin at its issue time.
5. Verify the deterministic issue against its source records and calendar first. The protected scheduled path can then ask the existing Anthropic SDK for one short story and one separate check. Each call has a 15-second timeout, zero SDK retries and a 480 or 700 output-token ceiling respectively. One observation alone is insufficient. Only the selected public evidence goes into requests. Accepted sentences are kept separately in brief.feature and labeled on reading surfaces. A separate request to the same model is an automated check, never an independent fact source. It cannot eliminate all factual risk.
6. On missing access, malformed JSON, incomplete generation, disallowed copy, absent source evidence, failed sentence checks or timeout, publish the already verified edition. Never persist provider errors, raw responses or failed drafts. A feature failure cannot bypass source gates. No model calls from web views, feeds, distribution, discovery, archive browsing or tests.

## Operations

Run npm ci and npm test. The last suite uses synthetic reports and a stubbed model. Before release, check a dated issue, the front page, both feeds, navigation, source links, narrow mobile layouts and image or script failure. Verify the actual scheduled run after release. Compare the stored headline, attribution, date and feature status to the public edition. A fallback is an acceptable edition, not proof that the provider worked.

The existing ANTHROPIC_API_KEY enables the optional writer on the protected path. Set GAZETTE_AI_STORIES to off in the server environment to disable future calls without losing the deterministic paper. No provider, scheduler, persistence or authentication setup is required for the fallback. Revert this code change to roll back the entire design. Do not change gazette-data. Older readers can still display sections and the plain brief.

## Picture desk

All photos are archival. Use a name match for a featured vessel where possible. Otherwise show a separate photo column. A photograph is never evidence of position or weather. Files are local WebP renditions with responsive framing.

- [Algoma Innovator, Oshawa, May 2018](https://commons.wikimedia.org/wiki/File:Algoma_Innovator_in_Oshawa_Harbour,_Spring_2018.jpg) by Frunze103, CC0, existing Commons crop, converted to WebP.
- [Edgar B. Speer, Duluth](https://commons.wikimedia.org/wiki/File:USEPA_GL_collection_148_DuluthAerialLiftBridge.jpg) by the U.S. Army Corps of Engineers, EPA collection, public domain. Capture date unknown. Resized and encoded as WebP.
- [Burns Harbor in the Poe Lock, January 2020](https://commons.wikimedia.org/wiki/File:MV_Burns_Harbor,_the_last_vessel_to_traverse_the_Poe_Lock_in_2019-2020_-_200115-A-VC442-0172.jpeg) by Carmen Paris, public domain. Soo Locks site rendition converted to WebP.
- [Tugboat Nancy Anne, July 2020](https://commons.wikimedia.org/wiki/File:Tugboat_Nancy_Anne.jpg) by GuavaTrain. Rogers City archive rendition resized to 960 pixels and encoded as WebP. The image remains under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
