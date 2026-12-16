// Daily cron - early Michigan morning (schedules set in vercel.json and GitHub Actions).
// Scrapes current maritime sources, generates the edition, and stages it for the GitHub archive writer.
// Duplicate-safe retries repair an unhealthy issue in place instead of publishing a second one.
// Protected by CRON_SECRET - Vercel injects this header automatically on cron calls.

import { fetchAllData } from '../lib/scraper.js';
import { publishToWordPress, updateWordPressPost } from '../lib/publisher.js';
import { makeRedis, saveIssue, INDEX_KEY, getDates, getIssue, getIssues } from '../lib/store.js';
import { produceEdition } from '../lib/editor.js';
import { michiganDateKey } from '../lib/dates.js';
import { assessIssueHealth, assertPublishableIssue } from '../lib/source-health.js';
import { topicSlugsForIssue } from '../lib/topics.js';
import { fetchLatestFreighterWeekly } from '../lib/freighter-weekly.js';

const SITE = 'https://gazette.chrisizworski.com';

export function buildIndexNowUrls(date, payload) {
  return Array.from(new Set([
    `${SITE}/`,
    `${SITE}/issue/${date}`,
    `${SITE}/archive`,
    `${SITE}/topics`,
    ...topicSlugsForIssue(payload).map(slug => `${SITE}/topics/${slug}`),
  ]));
}

export { assessIssueHealth } from '../lib/source-health.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // Only the repository-owned Actions runner may persist the returned issue.
  // Vercel has no GitHub write token and must not report a staged write as published.
  if (req.query?.preflight === 'github') {
    return res.status(200).json({ ok: true, backend: 'github', publishedAt: new Date().toISOString() });
  }
  if (req.query?.capture !== 'github') {
    return res.status(409).json({ error: 'Gazette publishing now requires the GitHub Actions archive writer' });
  }
  const auth = req.headers['authorization'];
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const log = [];
  const ts  = () => new Date().toISOString();
  const today = michiganDateKey();
  const r = makeRedis();
  const lockKey = `gazette:publish-lock:${today}`;
  const lockToken = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let lockAcquired = false;

  async function publish() {
  try {
    log.push(`[${ts()}] Cron starting - Great Lakes Gazette daily run (${today})`);
    if (!r) throw new Error('Archive access is required to publish the Gazette');

    const existing = await getIssue(r, today);
    const existingHealth = assessIssueHealth(existing, today);
    // Only a verified fact-ledger edition counts as done. A same-day issue in an
    // older format (narrative or source bulletin) is rebuilt in place, which keeps
    // its issue number and updates its existing FVF draft. Past days are never touched.
    const legacyFormat = Boolean(existing) && existing?.brief?.editorial?.mode !== 'fact-ledger';
    if (existing && existingHealth.healthy && !legacyFormat) {
      log.push(`[${ts()}] Healthy issue already exists for ${today}; duplicate run skipped`);
      return { status: 200, body: {
        success: true,
        alreadyPublished: true,
        issueUrl: `https://gazette.chrisizworski.com/issue/${today}`,
        health: existingHealth,
        log,
      } };
    }

    lockAcquired = Boolean(await r.set(lockKey, lockToken, { nx: true, ex: 330 }));
    if (!lockAcquired) {
      log.push(`[${ts()}] Another publisher owns today's lock; this trigger is a no-op`);
      return { status: 200, body: { success: true, inProgress: true, log } };
    }
    if (existing) {
      log.push(legacyFormat && existingHealth.healthy
        ? `[${ts()}] Existing issue is in an unverified legacy format (${existing?.brief?.editorial?.mode || 'narrative'}); rebuilding it as a fact-ledger edition in place`
        : `[${ts()}] Existing issue is unhealthy; repairing it in place (${JSON.stringify(existingHealth)})`);
    }

    const data = await fetchAllData();
    log.push(`[${ts()}] Data fetched: ${data.portReports.length} port reports, ${data.shippingNews.length} news items`);

    const aisHealthy = (data.aisPassages || []).filter(p => p.status === 'ok').length;
    const aisActive = (data.aisPassages || []).filter(p => p.status === 'ok' && p.vessels.length > 0).length;
    log.push(`[${ts()}] AIS: ${aisHealthy}/7 source checks healthy, ${aisActive} ports with named passages`);

    // Edition number is the issue's position in the permanent archive, and the
    // last week of editions feeds the writer so no lead subject repeats.
    let issueNumber = 0;
    let recentEditions = [];
    try {
      const already = await r.sismember(INDEX_KEY, today);
      const count   = await r.scard(INDEX_KEY);
      issueNumber   = already ? count : count + 1;
      const dates   = (await getDates(r)).filter(d => d !== today).slice(0, 7);
      const map     = await getIssues(r, dates);
      recentEditions = dates.map(d => {
        const it = map.get(d);
        const b  = it && it.brief ? it.brief : {};
        return {
          date: d, ledger: b.ledger, headline: b.headline || '', leadSubject: b.leadSubject || '', spotlight: b.spotlight || '',
          storySubjects: b.stories?.map(s => s.subject),
          shipSections: b.stories?.filter(s => s.kind === 'ships').map(s => s.section),
        };
      }).filter(e => e.headline);
    } catch (e) {
      log.push(`[${ts()}] Recent-edition lookup failed (writing without novelty context): ${e.message}`);
    }

    const { brief, report } = await produceEdition({
      data,
      issueNumber,
      recentEditions,
      log,
      publicationDate: today,
      // No model call for ranking. Try one draft and one check only after
      // the fallback has passed. No key, or opt-out, means ledger only.
      writeStory: process.env.GAZETTE_AI_STORIES !== 'off',
      decide: async ({ fallbackId }) => ({ mode: 'deterministic', choiceId: fallbackId, confidence: 1, reason: 'ranked source records' }),
    });
    log.push(brief.editorial.writer ? 'Two checked AI stories included' : 'Verified local stories used');
    log.push(`[${ts()}] Fact-ledger edition verified: "${brief.headline}" (Issue ${brief.issueNumber}; lead chosen by ${brief.editorial.lead.chosenBy})`);

    // The Listen block is a pointer to the Freighter Weekly episode, not a
    // fact-ledger claim, so it rides on the payload beside the brief and the
    // ledger checks never see it. A failed fetch must never block the edition.
    let freighterWeekly = null;
    try {
      freighterWeekly = await fetchLatestFreighterWeekly();
      log.push(freighterWeekly
        ? `[${ts()}] Freighter Weekly attached: "${freighterWeekly.title}" (${freighterWeekly.date})`
        : `[${ts()}] Freighter Weekly unavailable; edition publishes without the Listen block`);
    } catch (e) {
      log.push(`[${ts()}] Freighter Weekly fetch failed (non-fatal): ${e.message}`);
    }

    // Stage the edition for the GitHub archive writer before optional
    // distribution work so an FVF draft failure can never erase the edition.
    // The run log is stored with the issue so the next failure or fallback is
    // visible after the fact instead of vanishing with the HTTP response.
    const payload = { data, brief, generated_at: new Date().toISOString(), runLog: log, ...(freighterWeekly ? { freighterWeekly } : {}) };
    const health = assertPublishableIssue(payload, today);
    await saveIssue(r, today, payload);
    log.push(`[${ts()}] Edition staged for authenticated GitHub Actions archival on ${today}`);

    let post = null;
    if (health.healthy) {
      try {
        const existingPostId = existing?.publication?.wordpress?.post_id;
        if (existingPostId) {
          post = await updateWordPressPost(existingPostId, brief);
          log.push(`[${ts()}] Updated existing FVF draft ${existingPostId}`);
        } else if (!existing) {
          post = await publishToWordPress(brief);
          log.push(`[${ts()}] Published FVF draft - ${post.edit_url}`);
        } else {
          log.push(`[${ts()}] Repaired public issue; skipped a new FVF draft to prevent duplication`);
        }
      } catch (error) {
        log.push(`[${ts()}] FVF draft failed (non-fatal): ${error.message}`);
      }
    }

    if (post?.post_id || existing?.publication) {
      payload.publication = post?.post_id
        ? { wordpress: { post_id: post.post_id, edit_url: post.edit_url, status: post.status } }
        : existing.publication;
      await saveIssue(r, today, payload);
    }

    // Submit every public discovery surface changed by this edition. Topic
    // classification is deterministic and adds no AI call or scheduled job.
    try {
      const urlList = buildIndexNowUrls(today, payload);
      const inResp = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          host:        'gazette.chrisizworski.com',
          key:         '0476a3c706866ff2744d876891a8d782',
          keyLocation: 'https://gazette.chrisizworski.com/0476a3c706866ff2744d876891a8d782.txt',
          urlList,
        })
      });
      log.push(`[${ts()}] IndexNow submitted ${urlList.length} affected URLs - HTTP ${inResp.status}`);
    } catch(e) {
      log.push(`[${ts()}] IndexNow failed (non-fatal): ${e.message}`);
    }

    const status = health.healthy ? 200 : 503;
    return { status, body: {
      success: health.healthy,
      issueUrl: `https://gazette.chrisizworski.com/issue/${today}`,
      health,
      log,
      post,
      capture: health.healthy ? { date: today, issue: payload } : null,
    } };

  } catch(e) {
    log.push(`[${ts()}] ERROR: ${e.message}`);
    console.error('[cron] Failed:', e.message);
    return { status: 500, body: { success: false, error: e.message, log } };
  } finally {
    if (r && lockAcquired) {
      try {
        await r.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", [lockKey], [lockToken]);
      } catch (error) {
        console.warn('[cron] Publish lock cleanup failed:', error.message);
      }
    }
  }
  }
  // Vercel can freeze background work after a response is sent. Complete the
  // owned-lock cleanup before sending success or failure to the scheduler.
  const outcome = await publish();
  return res.status(outcome.status).json(outcome.body);
}
