// Great Lakes Gazette - Data Scraper
// Sources:
// 1. BoatNerd WP REST API - port reports & shipping news
// 2. BoatNerd AIS - live vessel passages by port
// 3. NOAA CO-OPS - Great Lakes water levels
// 4. NWS Marine Zones - lake weather forecasts
// 5. Great Lakes Now - environmental/lake news (RSS)

const BOATNERD_API        = 'https://boatnerd.com/wp-json/wp/v2/posts';
const BOATNERD_AIS_ORIGIN = 'https://ais.boatnerd.com';
const NOAA_COOPS          = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';
const NWS_API             = 'https://api.weather.gov';

const AIS_PORTS = [
  { id: '12', name: 'Soo Locks' },
  { id: '3',  name: 'Port Huron / St. Clair River' },
  { id: '8',  name: 'Detroit River' },
  { id: '44', name: 'Welland Canal' },
  { id: '23', name: 'Straits of Mackinac' },
  { id: '17', name: 'Duluth / Superior' },
  { id: '51', name: 'Saginaw' },
];

// One NOAA NWLON station on each lake, plus Essexville for Saginaw Bay. The
// printed station name always comes from NOAA's own response metadata; these
// ids were checked against the CO-OPS station registry on 2026-09-26. (The old
// list printed "Chicago", "Cleveland", "Rochester" and "Sault Ste. Marie" for
// stations NOAA names Holland, Fairport, Oswego and West Neebish Island.)
const WATER_LEVEL_STATIONS = [
  { id: '9099018', lake: 'Lake Superior' },
  { id: '9087031', lake: 'Lake Michigan' },
  { id: '9075014', lake: 'Lake Huron' },
  { id: '9075035', lake: 'Saginaw Bay, Lake Huron' },
  { id: '9063053', lake: 'Lake Erie' },
  { id: '9052030', lake: 'Lake Ontario' },
];

// NWS GLF (Great Lakes Forecast) product codes - one per lake
// Fetched via /products/types/GLF/locations/{code} → latest product text
const GLF_LAKES = [
  { code: 'LS', lake: 'Lake Superior' },
  { code: 'LM', lake: 'Lake Michigan' },
  { code: 'LH', lake: 'Lake Huron'   },
  { code: 'LE', lake: 'Lake Erie'    },
  { code: 'LO', lake: 'Lake Ontario' },
];

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/javascript, */*; q=0.01',
};

let boatNerdClientConfigPromise = null;

async function fetchTimeout(url, options = {}, ms = 10000) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { ...options, signal: ctrl.signal, headers: { ...HEADERS, ...(options.headers || {}) } });
    clearTimeout(id);
    return r;
  } catch(e) { clearTimeout(id); throw e; }
}

function stripHtml(html) {
  return html
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#8211;/g, '-')
    .replace(/&#8220;|&#8221;/g, '"').replace(/&#8216;|&#8217;/g, "'")
    .replace(/\s{2,}/g, ' ').trim();
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&#8211;/g, '-').replace(/&#8212;/g, '-')
    .replace(/&#8220;|&#8221;/g, '"').replace(/&#8216;|&#8217;/g, "'")
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
}

// BoatNerd's current passage application is a browser client backed by
// /api/v1. Its public client key is shipped in the application's JavaScript
// bundle and can rotate when BoatNerd deploys. Discovering that public config
// at runtime avoids baking a rotating value into this repository and, more
// importantly, turns another frontend migration into a visible source error
// instead of seven misleading HTTP 500 passage results.
export function extractBoatNerdClientConfig(html, bundle, origin = BOATNERD_AIS_ORIGIN) {
  const asset = String(html || '').match(/src=["']([^"']*\/assets\/index\.[^"']+\.js)["']/i)?.[1];
  const apiKey = String(bundle || '').match(/\bAPI_KEY\s*=\s*["']([^"']+)["']/)?.[1];
  const apiPath = String(bundle || '').match(/\bAPI_BASE_URL\s*=\s*["'](\/api\/v\d+)["']/)?.[1];
  if (!asset) throw new Error('BoatNerd client bundle was not found');
  if (!apiKey || !apiPath) throw new Error('BoatNerd public API client config was not found');
  return {
    assetUrl: new URL(asset, origin).toString(),
    apiBaseUrl: new URL(apiPath, origin).toString().replace(/\/$/, ''),
    apiKey,
  };
}

async function discoverBoatNerdClientConfig() {
  const configuredKey = process.env.BOATNERD_AIS_API_KEY;
  if (configuredKey) {
    return { apiBaseUrl: `${BOATNERD_AIS_ORIGIN}/api/v1`, apiKey: configuredKey };
  }

  const home = await fetchTimeout(`${BOATNERD_AIS_ORIGIN}/`, {}, 12000);
  if (!home.ok) throw new Error(`BoatNerd app HTTP ${home.status}`);
  const html = await home.text();
  const asset = html.match(/src=["']([^"']*\/assets\/index\.[^"']+\.js)["']/i)?.[1];
  if (!asset) throw new Error('BoatNerd client bundle was not found');
  const bundleResponse = await fetchTimeout(new URL(asset, BOATNERD_AIS_ORIGIN).toString(), {}, 20000);
  if (!bundleResponse.ok) throw new Error(`BoatNerd bundle HTTP ${bundleResponse.status}`);
  return extractBoatNerdClientConfig(html, await bundleResponse.text());
}

async function getBoatNerdClientConfig() {
  if (!boatNerdClientConfigPromise) {
    boatNerdClientConfigPromise = discoverBoatNerdClientConfig().catch(error => {
      boatNerdClientConfigPromise = null;
      throw error;
    });
  }
  return boatNerdClientConfigPromise;
}

// ── 1. Port Reports ───────────────────────────────────────────────────────────
export async function scrapePortReports() {
  try {
    const url = `${BOATNERD_API}?per_page=6&orderby=date&order=desc&search=port+report`;
    const r = await fetchTimeout(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const posts = await r.json();

    return posts
      .filter(p => /^port report/i.test(p.title?.rendered || ''))
      .map(p => {
        const title = decodeHtmlEntities(p.title?.rendered || '');
        const rawText = stripHtml(p.content?.rendered || '')
          .replace(/https?:\/\/\S+/g, '')
          .replace(/you can now visit[^.]+\./gi, '')
          .replace(/the \d{4}[-\u2013]\d{4} winter layup list[^.]+\./gi, '')
          .replace(/port reports? done by[^.]+\./gi, '')
          .replace(/please send [^.]+\./gi, '')
          .replace(/port and vessel activity for[^.]+\./gi, '')
          .replace(/\s{2,}/g, ' ').trim();
        const ports = parsePortEntries(rawText);
        return { title, date: p.date, url: p.link, rawText, ports };
      })
      .filter(p => p.ports.length > 0 ||
        (p.rawText && /\b(departed|arrived|ARRIVES|DEPARTS|DUE:|loaded|unloaded)\b/i.test(p.rawText)));
  } catch(e) {
    return [];
  }
}

// Parse port entries - handles two BoatNerd formats:
// 1. "City, ST (CODE): activity" - compact newer style
// 2. "CITY, STATE [CODE]-Reporter\n activity lines" - detailed older style
function parsePortEntries(text) {
  const entries = [];

  // Format 2: UPPERCASE port headers like "CLEVELAND, OHIO [USCLE]-Bill Kloss"
  const upperPattern = /([A-Z][A-Z\s,]+)\s*\[[A-Z]{3,6}\][^\n]*/g;
  const upperMatches = [...text.matchAll(upperPattern)];

  if (upperMatches.length >= 2) {
    // Detailed format - parse port-by-port
    for (let i = 0; i < upperMatches.length; i++) {
      const match = upperMatches[i];
      const portRaw = match[0].split('[')[0].trim().replace(/[-\u2013,]+$/, '').trim();
      // Title-case the port name
      const portName = portRaw.replace(/\b\w+/g, w =>
        w.length > 2 ? w[0] + w.slice(1).toLowerCase() : w
      ).trim();
      const start = match.index + match[0].length;
      const end = upperMatches[i + 1] ? upperMatches[i + 1].index : text.length;
      const activity = text.slice(start, end)
        .replace(/\d+\/\d+\/\d+/g, '') // strip raw dates like 3/10/2026
        .replace(/[-\u2013]\d+:\d+ [AP]M/g, '')
        .replace(/\s{2,}/g, ' ').trim();
      if (activity.length > 10 && portName.length > 3) {
        entries.push({ port: portName, activity });
      }
    }
  }

  // Format 1: "City, ST (CODE): activity" - compact newer style
  if (!entries.length) {
    const compactPattern = /([A-Z][a-zA-Z\s]+,\s*[A-Z]{2}(?:\s*\([A-Z]{3,6}\))?)\s*[-\u2013:]/g;
    const compactMatches = [...text.matchAll(compactPattern)];
    for (let i = 0; i < compactMatches.length; i++) {
      const match = compactMatches[i];
      const portName = match[1].replace(/\s*\([A-Z]+\)/, '').trim();
      const start = match.index + match[0].length;
      const end = compactMatches[i + 1] ? compactMatches[i + 1].index : text.length;
      const activity = text.slice(start, end).trim();
      if (activity.length > 10) entries.push({ port: portName, activity });
    }
  }

  // Fallback: return as one block
  if (!entries.length && text.length > 20) {
    entries.push({ port: null, activity: text.slice(0, 1500) });
  }

  return entries;
}

// ── 2. Vessel News - extracted from BoatNerd posts, split by <h1>/<h2> ────────
// BoatNerd News posts have multiple sub-stories each starting with an <h1> headline.
// We split on those, score each story block, discard site-meta noise.

const META_NOISE_STRICT = [
  /boatnerd was started/i,
  /30th anniversary/i,
  /501\(c\)/i,
  /board of directors/i,
  /advertising sales/i,
  /launching sunday/i,
  /temporarily unavailable/i,
  /easier to navigate/i,
  /lecture series/i,
  /national museum of the great lakes offers/i,
  /press releases in the gallery/i,
  /donate.*tab/i,
  /mobile app.*apple/i,
];

const VESSEL_SIGNALS = [
  /\b(departed|arrived|departs|arrives|steamed|inbound|outbound|upbound|downbound|unloaded|loaded|berthed|anchored|transited|icebreaking|ice.break|shuttle)\b/i,
  /\b(steamer|freighter|laker|tanker|self.unloader|bulker|tug|carferry|ferry|saltie|cutter|icebreaker|vessel|ship)\b/i,
  /\b(USCGC|CCGS|MV |SS )\b/,
  /\b(season|cargo|cement|coal|limestone|grain|iron ore|stone|salt|ore)\b/i,
  /\b(port|harbor|lock|canal|seaway|dock|berth)\b/i,
  /\b(cruise|shipyard|itineraries|passengers|tonnage|shipments)\b/i,
];

function isVesselStory(headline, body) {
  const full = headline + ' ' + body;
  const noiseHits = META_NOISE_STRICT.filter(rx => rx.test(full)).length;
  const vesselHits = VESSEL_SIGNALS.filter(rx => rx.test(full)).length;
  return vesselHits >= 2 && noiseHits === 0;
}

function stripHtmlKeepText(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#8211;/g, '-').replace(/&#8220;|&#8221;/g, '"').replace(/&#8216;|&#8217;/g, "'")
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ').trim();
}

export async function scrapeShippingNews() {
  try {
    const url = `${BOATNERD_API}?per_page=8&orderby=date&order=desc`;
    const r = await fetchTimeout(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const posts = await r.json();

    const vesselItems = [];

    for (const p of posts) {
      const title = decodeHtmlEntities(p.title?.rendered || '');
      if (/today in great lakes history/i.test(title)) continue;

      const html = p.content?.rendered || '';
      const isPortReport = /port report/i.test(title);
      const stories = [];

      if (isPortReport) {
        // Port reports are pure vessel data - skip noise filter entirely
        const body = stripHtmlKeepText(html).slice(0, 2500);
        if (body.length > 60) stories.push({ headline: title, body });
      } else {
        // BoatNerd News - split on <h1>/<h2>, filter each sub-story
        const blocks = html.split(/(?=<h[12][^>]*>)/i).filter(b => b.trim());
        for (const block of blocks) {
          const hm = block.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i);
          const headline = hm ? stripHtmlKeepText(hm[1]) : '';
          const bodyHtml = block.replace(/<h[12][^>]*>[\s\S]*?<\/h[12]>/i, '');
          const body = stripHtmlKeepText(bodyHtml.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, '')).slice(0, 600);
          if (body.length > 40 && isVesselStory(headline, body)) {
            stories.push({ headline, body });
          }
        }
      }

      if (stories.length > 0) {
        const publishedAt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(p.date_gmt)
          ? p.date_gmt + '.000Z' : null;
        vesselItems.push({ postTitle: title, date: p.date, publishedAt, url: p.link, stories });
      }
    }

    return vesselItems;
  } catch(e) {
    return [];
  }
}



// ── 3. AIS Live Passages ──────────────────────────────────────────────────────
async function fetchOneAISPort(port, clientConfig) {
  try {
    const params = new URLSearchParams({
      port: port.id,
      sort: 'destination_eta',
      order: 'desc',
      offset: '0',
    });
    const url = `${clientConfig.apiBaseUrl}/passages?${params}`;
    const r = await fetchTimeout(url, {
      headers: {
        ...HEADERS,
        'X-API-Key': clientConfig.apiKey,
        Referer: `${BOATNERD_AIS_ORIGIN}/passage`,
      }
    }, 12000);
    if (!r.ok) return { port: port.name, portId: port.id, vessels: [], status: `HTTP ${r.status}` };
    const text = await r.text();
    if (!text || text.trim() === '') return { port: port.name, portId: port.id, vessels: [], status: 'empty_response' };
    if (text.trimStart().startsWith('<')) return { port: port.name, portId: port.id, vessels: [], status: 'unexpected_html' };
    let data;
    try { data = JSON.parse(text); } catch(e) { return { port: port.name, portId: port.id, vessels: [], status: 'invalid_json' }; }
    if (data.statusCode && data.statusCode !== 200) {
      return { port: port.name, portId: port.id, vessels: [], status: `API ${data.statusCode}` };
    }
    if (data.error_message) return { port: port.name, portId: port.id, vessels: [], status: data.error_message };
    const rows = Array.isArray(data) ? data : (data.data?.rows ?? data.rows);
    if (!Array.isArray(rows)) return { port: port.name, portId: port.id, vessels: [], status: 'missing_rows' };
    const vessels = rows.map(v => ({
      name: v.vessel_name || v.name || v.ship_name || '',
      direction: v.direction_lbl || v.direction || v.bound || '',
      location: v.location_name || '',
      // destination_port_name is the BoatNerd watch point this list tracks, not
      // where the ship is going; destination is the crew-entered AIS field.
      watchPoint: v.destination_port_name || '',
      destination: v.destination || '',
      eta: v.destination_eta || v.eta || '',
      cargo: v.cargo_name || v.other_cargo || v.cargo || '',
      // gps_time is the position report. datein is a database insert time and
      // is not a position report, so it is never substituted for one.
      timestamp: v.gps_time || v.report_timestamp || v.timestamp || '',
      port: port.name,
    })).filter(v => v.name && v.name.length > 2);
    if (rows.length && !vessels.length) return { port: port.name, portId: port.id, vessels: [], status: 'invalid_rows' };
    return { port: port.name, portId: port.id, vessels, total: data.data?.total || data.total || rows.length, status: 'ok', fetched_at: new Date().toISOString() };
  } catch(e) {
    return { port: port.name, portId: port.id, vessels: [], status: 'error', error: e.message };
  }
}

export async function scrapeAISPassages() {
  try {
    const clientConfig = await getBoatNerdClientConfig();
    return Promise.all(AIS_PORTS.map(port => fetchOneAISPort(port, clientConfig)));
  } catch (error) {
    return AIS_PORTS.map(port => ({
      port: port.name,
      portId: port.id,
      vessels: [],
      status: 'client_config_error',
      error: error.message,
    }));
  }
}

// ── 4. Today in History ───────────────────────────────────────────────────────
export async function scrapeTodayInHistory() {
  try {
    const url = `${BOATNERD_API}?per_page=2&orderby=date&order=desc&search=great+lakes+history`;
    const r = await fetchTimeout(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const posts = await r.json();
    return posts.map(p => ({
      title: decodeHtmlEntities(p.title?.rendered || ''),
      date:  p.date,
      text:  stripHtml(p.content?.rendered || '').slice(0, 1500),
    }));
  } catch(e) { return []; }
}

// ── 5. NOAA Water Levels ──────────────────────────────────────────────────────
// Uses water_level product (6-min readings) - daily_mean is not offered at Great Lakes stations
// datum=LWD = Great Lakes Low Water Datum (nautical chart datum, per IGLD 1985)
// Fetch yesterday's date - always fully available
async function fetchOneWaterLevel(station) {
  try {
    // Latest observation in UTC; the edition renders it in Eastern time, so
    // stations in different local time zones are never compared by raw clock.
    const params = new URLSearchParams({
      station:     station.id,
      product:     'water_level',
      datum:       'LWD',
      time_zone:   'gmt',
      units:       'english',
      application: 'GreatLakesGazette',
      format:      'json',
      date:        'latest',
    });
    const r = await fetchTimeout(`${NOAA_COOPS}?${params}`, {}, 8000);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    if (data.error) throw new Error(data.error.message || 'NOAA error');
    const obs = data.data?.slice(-1)[0];
    if (!obs) throw new Error('No data');
    const level = parseFloat(obs.v);
    if (!Number.isFinite(level)) throw new Error('Non-numeric reading');
    const name = String(data.metadata?.name || '').trim();
    if (!name) throw new Error('NOAA returned no station name');
    return {
      lake: station.lake,
      city: name,
      stationName: name,
      stationId: station.id,
      level_ft: level,
      valueText: String(obs.v).trim(),
      observedAt: `${obs.t.replace(' ', 'T')}:00Z`,
      date: obs.t,
      preliminary: obs.q === 'p',
      status: 'ok',
    };
  } catch(e) {
    return { lake: station.lake, city: '', stationId: station.id, level_ft: null, status: 'error', error: e.message };
  }
}

export async function scrapeWaterLevels() {
  return Promise.all(WATER_LEVEL_STATIONS.map(s => fetchOneWaterLevel(s)));
}

// ── 6. NWS GLF Marine Weather (text products) ───────────────────────────────
async function fetchOneGLF(lake) {
  try {
    // Step 1: get latest product ID for this lake
    const listUrl = `${NWS_API}/products/types/GLF/locations/${lake.code}`;
    const listR = await fetchTimeout(listUrl, {
      headers: { ...HEADERS, Accept: 'application/geo+json', 'User-Agent': 'GreatLakesGazette/1.0 (freighterviewfarms.com)' }
    }, 8000);
    if (!listR.ok) throw new Error(`List HTTP ${listR.status}`);
    const listData = await listR.json();
    const latest = listData['@graph']?.[0];
    if (!latest) throw new Error('No products found');

    // Step 2: fetch the product text
    const prodR = await fetchTimeout(latest['@id'], {
      headers: { ...HEADERS, 'User-Agent': 'GreatLakesGazette/1.0 (freighterviewfarms.com)' }
    }, 8000);
    if (!prodR.ok) throw new Error(`Product HTTP ${prodR.status}`);
    const prodData = await prodR.json();
    const text = prodData.productText || '';

    // Parse synopsis
    const synMatch = text.match(/\.SYNOPSIS\.\.\.\s*([\s\S]+?)(?=\n\.[A-Z]|\n[A-Z]{2,}[0-9]|\$)/);
    const synopsis = synMatch ? synMatch[1].replace(/\s+/g, ' ').trim().slice(0, 1200) : '';

    // Parse wind/wave from first zone block
    const windMatch = text.match(/WIND\.\.\.([^\n]+)/i);
    const waveMatch = text.match(/WAVES\.\.\.([^\n]+)/i) || text.match(/waves?\s+(\d+(?:\.\d+)?)\s*(?:to\s+(\d+(?:\.\d+)?))?\s*(?:ft|feet)/i);
    const wind = windMatch ? windMatch[1].trim().slice(0, 80) : '';
    let waveHeight = null;
    if (waveMatch) {
      waveHeight = waveMatch[1] ? waveMatch[1].trim().slice(0, 40) : (waveMatch[2] ? `${waveMatch[1]}-${waveMatch[2]} ft` : `${waveMatch[1]} ft`);
    }

    // Check for warnings
    const warnMatch = text.match(/\.\.\.((?:GALE|STORM|SPECIAL MARINE|SMALL CRAFT)[^.]+)\.\.\./i);
    const warning = warnMatch ? warnMatch[1].trim() : null;

    return {
      lake:      lake.lake,
      code:      lake.code,
      synopsis,
      wind,
      waveHeight,
      warning,
      issuanceTime: latest.issuanceTime || null,
      status: 'ok',
    };
  } catch(e) {
    return { lake: lake.lake, code: lake.code, synopsis: '', wind: '', waveHeight: null, warning: null, status: 'error', error: e.message };
  }
}

export async function scrapeMarineWeather() {
  return Promise.all(GLF_LAKES.map(l => fetchOneGLF(l)));
}

// ── 7. Great Lakes Now RSS ────────────────────────────────────────────────────
export async function scrapeGreatLakesNow() {
  try {
    const r = await fetchTimeout('https://greatlakesnow.org/feed/', {
      headers: { ...HEADERS, Accept: 'application/rss+xml, text/xml, */*' }
    }, 10000);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const xml = await r.text();

    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    while ((match = itemRegex.exec(xml)) !== null && items.length < 6) {
      const block = match[1];
      const title   = (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) || block.match(/<title>(.*?)<\/title>/) || [])[1]?.trim();
      const link    = (block.match(/<link>(.*?)<\/link>/) || [])[1]?.trim();
      const pubDate = (block.match(/<pubDate>(.*?)<\/pubDate>/) || [])[1]?.trim();
      const desc    = (block.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/) || block.match(/<description>([\s\S]*?)<\/description>/) || [])[1];
      const cat     = (block.match(/<category><!\[CDATA\[(.*?)\]\]><\/category>/) || block.match(/<category>(.*?)<\/category>/) || [])[1]?.trim();
      if (title && link) {
        items.push({
          title:    decodeHtmlEntities(title),
          url:      link,
          date:     pubDate || '',
          summary:  desc ? stripHtml(decodeHtmlEntities(desc)).slice(0, 250) : '',
          category: cat || 'Great Lakes',
        });
      }
    }
    return { items, status: 'ok', source: 'Great Lakes Now' };
  } catch(e) {
    return { items: [], status: 'error', error: e.message, source: 'Great Lakes Now' };
  }
}

// ── Master fetch - includes marine weather for AI brief context ───────────────
export async function fetchAllData() {
  const [portReports, shippingNews, aisPassages, todayInHistory, waterLevels, greatLakesNow, marineWeather] = await Promise.all([
    scrapePortReports(),
    scrapeShippingNews(),
    scrapeAISPassages(),
    scrapeTodayInHistory(),
    scrapeWaterLevels(),
    scrapeGreatLakesNow(),
    scrapeMarineWeather(),
  ]);
  return { portReports, shippingNews, aisPassages, todayInHistory, waterLevels, greatLakesNow, marineWeather, fetched_at: new Date().toISOString() };
}
