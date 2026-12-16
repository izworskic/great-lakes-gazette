// The edition remains fully readable with no script. This filter only searches
// the stored edition in the document. No query or click is sent off the page.
(() => {
  const field = document.getElementById('vessel-search');
  if (!field) return;
  const group = field.closest('section');
  const ports = [...group.querySelectorAll('.port')];
  const rows = [...group.querySelectorAll('[data-ship]')];
  const status = document.getElementById('match-count');
  let previous = null;
  function filter() {
    const term = field.value.toLowerCase().trim();
    if (term && !previous) previous = ports.filter(p => p.open);
    let count = 0;
    for (const row of rows) {
      row.hidden = !row.dataset.ship.toLowerCase().includes(term);
      if (!row.hidden) count++;
    }
    for (const port of ports) {
      port.hidden = !!term && !port.querySelector('[data-ship]:not([hidden])');
      if (term) port.open = !port.hidden;
      else if (previous) port.open = previous.includes(port);
    }
    if (!term) previous = null;
    status.textContent = !term ? '' : count ? count + (count === 1 ? ' matching report' : ' matching reports')
      : 'No match in this edition. Try part of a ship’s name or clear the search.';
  }
  function reset() { field.value = ''; filter(); }
  function reveal() {
    const el = document.getElementById(location.hash.slice(1));
    const port = el?.closest('.port');
    if (!port) return;
    reset();
    port.open = true;
    el.scrollIntoView({ block: 'start' });
  }
  field.closest('.locator').hidden = false;
  field.addEventListener('input', filter);
  group.querySelector('button').addEventListener('click', () => { reset(); field.focus(); });
  window.addEventListener('hashchange', reveal);
  window.addEventListener('pageshow', () => { if (field.value) filter(); else reveal(); });
})();
