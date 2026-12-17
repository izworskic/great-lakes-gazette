const normalize = value => value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f.'’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
// Match calendar dates against the edition, never a number in a ship report.
const monthNames = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function searchParts(raw) {
  let date = '';
  function pick(y, m, d) {
    date = (y || '') + '-' + String(m).padStart(2,'0') + (d ? '-' + d.padStart(2,'0') : '');
    return ' ';
  }
  const clean = raw.toLowerCase()
    .replace(/\b(\d{4})-(\d{1,2})(?:-(\d{1,2}))?\b/, (_, y, m, d) => pick(y,m,d))
    .replace(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/, (_, m, d, y) => pick(y,m,d))
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b(?:,?\s+(\d{4}))?/, (_, m, d, y) => pick(y,monthNames.indexOf(m)+1,d));
  return {date, words:normalize(clean).split(' ').filter(Boolean)};
}
const collator = new Intl.Collator('en', {sensitivity:'base', numeric:true, ignorePunctuation:true});

export function selectRows(rows, query, order) {
  const {date, words} = searchParts(query);
  const filtered = Boolean(date || words.length);
  const alpha = order === 'az' || order === 'za';
  const sign = order === 'za' ? -1 : 1;
  const visible = rows.filter(row=>row.date.includes(date) && words.every(word=>row.text.includes(word)));
  visible.sort((a,b) => {
    const title = alpha ? collator.compare(a.title, b.title) : 0;
    return sign * title || (order === 'oldest' ? -1 : 1) * b.date.localeCompare(a.date) || a.index - b.index;
  });
  return {visible, filtered, alpha};
}

// Keep filters in this history entry only. Back restores the list without
// sending a reader's search to the server or putting it in shared URLs.
function init() {
  const list = document.querySelector('.listing');
  if (!list) return;
  const controls = list.querySelector('.list-controls');
  const field = controls.querySelector('input');
  const sort = controls.querySelector('select');
  const count = list.querySelector('.list-count');
  const results = list.querySelector('#results');
  const months = new Map([...results.querySelectorAll('[data-month]')].map(m=>[m.dataset.month, m]));
  const rows = [...results.querySelectorAll('[data-date]')].map((node, index) => ({
    node, index, date:node.dataset.date, title:node.querySelector('.r-head').textContent,
    text:normalize([node.dataset.date, node.textContent, node.dataset.search].join(' ')),
  }));
  const heading = document.getElementById('topic-editions');
  function render(save = true) {
    const {visible, filtered, alpha} = selectRows(rows, field.value, sort.value);
    if (heading) heading.textContent = filtered ? 'Search results' : sort.value === 'newest' ? 'Latest Reports' : 'Reports';
    const fragment = document.createDocumentFragment();
    let lastMonth;
    for (const row of visible) {
      const month = row.date.slice(0,7);
      if (!alpha && month !== lastMonth && months.has(month)) fragment.append(months.get(month));
      lastMonth = month;
      fragment.append(row.node);
    }
    results.replaceChildren(fragment);
    const label = visible.length === 1 ? list.dataset.unit : list.dataset.plural;
    count.textContent = visible.length ? visible.length + ' ' + label + (filtered ? ' found' : '')
      : 'No matches. Try part of a name or reset the list.';
    if (save) {
      try { history.replaceState({...history.state, gazetteList:{query:field.value, order:sort.value}}, ''); }
      catch { /* Storage can be disabled. The list still works. */ }
    }
  }
  function restore() {
    const saved = history.state?.gazetteList;
    field.value = saved?.query || '';
    sort.value = saved?.order || 'newest';
    render(false);
  }
  field.addEventListener('input', () => render());
  sort.addEventListener('change', () => render());
  controls.querySelector('button').addEventListener('click', () => {
    field.value = '';
    sort.value = 'newest';
    render();
    field.focus();
  });
  controls.hidden = false;
  restore();
  window.addEventListener('pageshow', e=>{ if (e.persisted) restore(); });
}

if (typeof document !== 'undefined') init();
