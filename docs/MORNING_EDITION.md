# Great Lakes Gazette | Front-page specification

## The morning read

A reader can open the paper, discover what changed overnight and finish two stories without leaving the page. An editor working from Bay City should lead with a consequential development, an unusual comparison or a pattern a reader can recognize along the water. The publisher is Chris Izworski. No personal byline implies firsthand observation.

The first design placed a link to the source where the lead belonged. The replacement removes the outbound lead, the source-first writing rule and the four-sentence ceiling. Both desktop and mobile deliver the full articles before the searchable ship reports.

## Reading order

- Set the date in Michigan time. Keep a local illustrated nameplate, issue number where space allows and links to the next article, ships, lakes and archive.
- Make the strongest story the largest headline. Add a deck with new information, a credited archive photograph when it matches, a complete story and end credit. The second article has its own headline, deck, paragraphs and attribution. A separate archive photograph gets its own label if neither article has a match.
- On wide screens the lead occupies two thirds of the paper with balanced newspaper columns. A rule separates the companion story. At tablet size the lead becomes a single column. On phones stack the stories, retaining an in-page jump to the second.
- The watch points, gauges, forecasts, corrections, full-text record, further reading and older editions follow. Search opens the matched ship in its passage list. Clear restores previous selections. Navigation and disclosure of stored reports work without JavaScript.
- Older issues keep their original headline and text in the full-text disclosure. When both frozen ledgers are available, the reading view can compare the adjacent dates without rewriting an archive object. No new model requests occur on a visit.

## Daily publication

1. The existing GitHub Actions job starts at 4:53 a.m. Detroit time, with a recovery attempt at 6:23. Keep one durable writer, date preflight, serialization and duplicate protection. Public requests remain read only.
2. Keep the existing health, freshness, date and identity gates. Require five recent passage lists, three distinct gauges and three lake forecasts. Missing traffic never establishes an empty waterway. Hold the edition if the source checks fail.
3. Group records into bounded files. Only include recent shipping articles with an allowed URL, matching title and UTC timestamp, and complete source sentences. Suppress recent repeats. Keep at most four news items, five local ship groups with up to five observations apiece and one weather file per lake with up to two gauges. Send no raw markup, secret, reader information or provider error.
4. Compare reports only when the clocks are verified, names and directions agree, positions differ and the older observation is unique in the previous edition. The new observation must follow that edition's close and be within 36 hours of the first. For repeated pairs, compare elapsed time between reports. No continuous track, identity, speed, cargo, destination or confirmed arrival follows from this.
5. Build two local accounts first. Rank weather bulletins, changes in time between reports, closely spaced observations, paired reports and other groups. Prefer a second angle. Keep precise ship estimates in the watch lists. Preserve alert priority with a required lead for storm or special marine warnings. Recheck dates before staging.
6. When ANTHROPIC_API_KEY is configured and GAZETTE_AI_STORIES is not off, pass the bounded files and recent headline context to the writer in lib/story-writer.js. One request writes two different stories. The lead aims for 110 to 175 words and the second for 75 to 130, each in three to five short paragraphs. Shorter copy is preferable to unsupported detail.
7. Validate distinct source IDs, structure, original titles, supported numerical values, clocks, qualifiers, names, markup, duplicate content, attribution placement and dates. The second request receives only the selected source files and numbered blocks. It checks every sentence in each headline, deck and paragraph. Require a positive decision and exact evidence excerpt per block in order, plus an affirmative overall verdict. The model can still make errors. A separate request to the same model does not independently corroborate the sources.
8. Bound each publication attempt to one draft and one check, 1,900 and 2,550 output tokens respectively, with 55 seconds per request and zero SDK retries. A missing key, opt-out, unsuitable copy, incomplete response, timeout or failed proof uses the local edition. No rejected text reaches stored records, feeds or logs.
9. Store the accepted articles in brief.stories. Promote the headline, deck, full sections and plain text to the familiar issue fields so the permanent issue, home page, latest API, discovery, feeds and optional WordPress draft carry the same copy. Disclose AI involvement and corrections below the stories. The condensed photo, headline and deck never imply a current vessel sighting.

## Acceptance and recovery

- Run npm ci and npm test. The morning suite injects a provider test double and includes malformed responses, missing evidence, swapped checks, an invented number, a rejected closing paragraph, a forced warning lead, absent news, an unverified arrival, a missing key and partial history.
- Exercise home, dated pages, a delayed edition, script and image failure, keyboard navigation, search and clearing, ship and lake disclosures, topic and archive links, and full feeds. Test the phone layout at 360 and 390 pixels plus tablet and desktop.
- After a scheduled publication, inspect the stored date, both articles, editorial.writer.checkedBlocks and the public run log. The source health check alone cannot prove that the model ran. No ad, tracking, key, schedule or archive permission change is needed.
- To stop model requests, set GAZETTE_AI_STORIES to off in the server environment. Revert the application change to roll back the presentation. Leave the durable gazette-data branch alone.

## Picture desk

All photos are archival. Use a name match for a featured vessel where possible. Otherwise show a separate photo column. A photograph is never evidence of position or weather. Files are local WebP renditions with responsive framing.

- [Algoma Innovator, Oshawa, May 2018](https://commons.wikimedia.org/wiki/File:Algoma_Innovator_in_Oshawa_Harbour,_Spring_2018.jpg) by Frunze103, CC0, existing Commons crop, converted to WebP.
- [Edgar B. Speer, Duluth](https://commons.wikimedia.org/wiki/File:USEPA_GL_collection_148_DuluthAerialLiftBridge.jpg) by the U.S. Army Corps of Engineers, EPA collection, public domain. Capture date unknown. Resized and encoded as WebP.
- [Burns Harbor in the Poe Lock, January 2020](https://commons.wikimedia.org/wiki/File:MV_Burns_Harbor,_the_last_vessel_to_traverse_the_Poe_Lock_in_2019-2020_-_200115-A-VC442-0172.jpeg) by Carmen Paris, public domain. Soo Locks site rendition converted to WebP.
- [Tugboat Nancy Anne, July 2020](https://commons.wikimedia.org/wiki/File:Tugboat_Nancy_Anne.jpg) by GuavaTrain. Rogers City archive rendition resized to 960 pixels and encoded as WebP. The image remains under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Playfair Display Bold is distributed locally under the SIL Open Font License. See public/Playfair-OFL.txt. The masthead drawing is inline SVG.
