import { esc, stripDashes, longDate } from './layout.js';

// Keep the entire list and all links in the HTML. Sorting only moves rows
// already on the page, so it works without another archive read.
export function byDate(a, b) {
  return b.date.localeCompare(a.date) || (a.anchor || '').localeCompare(b.anchor || '');
}

export function listing(items, { editions = false, author = false } = {}) {
  const unit = editions ? 'edition' : 'story';
  const plural = editions ? 'editions' : 'stories';
  let previous = '';
  const rows = [...items].sort(byDate).map(item => {
    const { date, anchor = '', headline, excerpt, section, second, search } = item;
    const month = date.slice(0,7);
    const monthHeading = editions && !author && month !== previous
      ? `<h2 class="archive-month" data-month="${esc(month)}">${esc(new Date(date).toLocaleDateString('en-US', {month:'long', year:'numeric', timeZone:'UTC'}))}</h2>` : '';
    previous = month;
    const url = '/issue/' + esc(date);
    return `${monthHeading}<article class="r-item" data-date="${esc(date)}" data-search="${esc(search)}">
      <div class="r-date"><time datetime="${esc(date)}">${esc(longDate(date))}</time>${section ? ' · ' + esc(section) : ''}</div>
      <a class="r-head" href="${url}${esc(anchor)}">${esc(stripDashes(headline))}</a>
      ${second ? `<a class="also" href="${url}#second">${esc(stripDashes(second))}</a>` : ''}
      ${excerpt ? `<p class="edition-summary">${esc(stripDashes(excerpt))}</p>` : ''}
    </article>`;
  }).join('\n');
  return `<div class="listing" data-unit="${unit}" data-plural="${plural}">
    <div class="list-controls" hidden>
      <label>Search<input type="search" placeholder="Ship, port or date" autocomplete="off" aria-controls="results"></label>
      <label>Sort by<select aria-controls="results">
        <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        <option value="az">Headline A–Z</option><option value="za">Headline Z–A</option>
      </select></label>
      <button type="button">Reset</button>
    </div>
    <p class="list-count" role="status" aria-atomic="true">${items.length} ${items.length === 1 ? unit : plural}</p>
    <div id="results">${rows}</div>
    <script type="module" src="/listings.js"></script>
  </div>`;
}
