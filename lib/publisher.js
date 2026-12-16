import { esc } from './layout.js';
import { featureText, wire } from './newspaper.js';
// Publishes generated brief to FVF WordPress as a draft post

const WP_SITE_ID = '236609682';
const WP_TOKEN = process.env.WP_TOKEN;

export function buildPostHtml(briefData) {
  const { brief, deck, sections, tomorrow, issueDate, issueNumber, sources } = briefData;
  const title = `Great Lakes Gazette: Issue ${issueNumber}, ${issueDate}`;

  // Build source attribution footer
  const sourceLinks = [];
  (sources.portReports || []).forEach(p =>
    sourceLinks.push(`<a href="${p.url}" target="_blank">${p.title}</a>`)
  );
  (sources.newsItems || []).slice(0, 2).forEach(n =>
    sourceLinks.push(`<a href="${n.url}" target="_blank">${n.title}</a>`)
  );

  const aisNote = sources.aisPassages?.length > 0
    ? `AIS reports at press time: ${sources.aisPassages.map(p => `${p.port} (${p.count} vessels)`).join(', ')}. `
    : 'AIS live passage data not available this issue (off-season or database offline). ';

  const footer = `
<hr>
<p style="font-size:0.82em;color:#666;line-height:1.5">
<strong>Data sources:</strong> ${sourceLinks.join(' · ')}<br>
${aisNote}${briefData.editorial?.writer ? 'AI wrote both stories with automated source checks.' : briefData.feature?.checked ? 'AI wrote the lead with automated source checks.' : 'Compiled from dated source records.'} Verify important details with the linked original providers.
</p>`;

  const paras = (t) => String(t || '')
    .split('\n\n')
    .filter(p => p.trim())
    .map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
  const secs = Array.isArray(sections) ? sections.filter(s => s && s.body) : [];
  let core;
  if (secs.length) {
    core = (briefData.stories ? `<h2>${esc(briefData.headline)}</h2>` : '') + (deck && !briefData.stories?.[0]?.paragraphs.includes(deck) ? `<p><em>${esc(deck)}</em></p>\n` : '') +
      secs.map(s => (s.kicker ? `<h3>${esc(s.kicker)}</h3>\n` : '') + paras(s.body)).join('\n') +
      (tomorrow ? `\n<h3>Tomorrow's Watch</h3>\n<p>${tomorrow}</p>` : '');
  } else {
    core = paras(brief);
  }
  const story = featureText(briefData);
  return { title, bodyHtml: (story ? paras(story) : '') + core + wire(briefData) + footer };
}

export async function updateWordPressPost(postId, briefData) {
  if (!WP_TOKEN) throw new Error('WP_TOKEN environment variable is not set');
  const { title, bodyHtml } = buildPostHtml(briefData);
  const r = await fetch(`https://public-api.wordpress.com/rest/v1.1/sites/${WP_SITE_ID}/posts/${postId}`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${WP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, content: bodyHtml }),
  });
  if (!r.ok) throw new Error(`WP update failed ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

export async function publishToWordPress(briefData) {
  if (!WP_TOKEN) throw new Error('WP_TOKEN environment variable is not set');
  const { title, bodyHtml } = buildPostHtml(briefData);

  const r = await fetch(`https://public-api.wordpress.com/rest/v1.1/sites/${WP_SITE_ID}/posts/new`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${WP_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      content: bodyHtml,
      status: 'draft',
      tags: ['great lakes', 'shipping', 'freighters', 'maritime', 'gazette', 'ais'],
      format: 'standard',
    })
  });

  if (!r.ok) {
    const err = await r.text();
    throw new Error(`WordPress API ${r.status}: ${err.slice(0, 300)}`);
  }

  const result = await r.json();
  return {
    post_id:  result.ID,
    url:      result.URL,
    edit_url: `https://wordpress.com/post/freighterviewfarms.com/${result.ID}`,
    status:   result.status,
    title:    result.title,
  };
}
