// egx-timer-worker.js — Cloudflare Worker timer/health check for egx-signals.
// All schedule values come from the single SLOTS/TZ constants below.
export const SLOTS = ['17:45', '18:45', '20:45'];
export const TZ = 'Africa/Cairo';
export const ALERT_AFTER_CAIRO = '21:00';

function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    status: init.status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', ...(init.headers || {}) },
  });
}

export function hcConfigured(env = {}) {
  return Boolean(String(env && env.HC_PING_URL || '').trim());
}

export function cairoParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(date).filter(p => p.type !== 'literal').map(p => [p.type, p.value]),
  );
  const d = `${parts.year}-${parts.month}-${parts.day}`;
  const t = `${parts.hour}:${parts.minute}:${parts.second}`;
  return { date: d, time: t, hm: `${parts.hour}:${parts.minute}`, iso: `${d}T${t}` };
}

// Optional healthchecks.io ping. Any failure is logged as a warning and never stops the check.
export async function pingHealthcheck(env = {}, ok = true, reason = '') {
  const base = String(env && env.HC_PING_URL || '').trim();
  if (!base) {
    console.log('HC_PING_URL is not configured; skipping healthcheck ping');
    return {
      configured: false, sent: false, ok: false,
      reason: 'HC_PING_URL is not configured',
    };
  }
  const url = ok ? base : `${base.replace(/\/+$/, '')}/fail`;
  try {
    const res = await fetch(url, { method: 'GET' });
    if (!res || !res.ok) {
      const status = res ? res.status : 0;
      console.warn(`HC_PING warn: healthcheck ping returned HTTP ${status}`);
      return { configured: true, sent: false, ok: false, status, reason: `HTTP ${status}` };
    }
    return { configured: true, sent: true, ok: true, status: res.status };
  } catch (e) {
    const reasonText = e && e.message ? e.message : String(e);
    console.warn(`HC_PING warn: healthcheck ping failed: ${reasonText}`);
    return { configured: true, sent: false, ok: false, reason: reasonText };
  }
}

async function fetchLatestSuccessfulRun(env) {
  if (!env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN is not configured');
  const repo = env.GITHUB_REPO || 'Morkos99/egx-signals';
  const workflow = env.WORKFLOW_FILE || 'daily.yml';
  const url = `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/runs?status=success&per_page=1`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'egx-timer-worker',
    },
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const data = await res.json();
  return (data.workflow_runs || [])[0] || null;
}

async function sendAlert(env, text) {
  console.log(text);
  if (!env.ALERT_WEBHOOK_URL) return { sent: false, reason: 'ALERT_WEBHOOK_URL is not configured' };
  try {
    const res = await fetch(env.ALERT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, worker: 'egx-timer', SLOTS, TZ }),
    });
    if (!res.ok) {
      console.warn(`ALERT warn: webhook returned HTTP ${res.status}`);
      return { sent: false, reason: `HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (e) {
    console.warn(`ALERT warn: ${e && e.message ? e.message : e}`);
    return { sent: false, reason: e && e.message ? e.message : String(e) };
  }
}

export async function checkLastRun(nowDate = new Date(), env = {}) {
  const now = cairoParts(nowDate);
  const alertAfter = env.ALERT_AFTER_CAIRO || ALERT_AFTER_CAIRO;
  if (now.hm < alertAfter) {
    const hc = await pingHealthcheck(env, true, `before ${alertAfter} Cairo`);
    return { alert: false, reason: `before ${alertAfter} Cairo`, nowCairo: now.iso, SLOTS, TZ, hc };
  }

  let latest;
  try {
    latest = await fetchLatestSuccessfulRun(env);
  } catch (e) {
    const message = `egx-timer: check failed: ${e && e.message ? e.message : e}`;
    const hc = await pingHealthcheck(env, false, 'check failed');
    const sent = await sendAlert(env, message);
    return { alert: true, message, sent, nowCairo: now.iso, SLOTS, TZ, hc };
  }

  const latestCairo = latest && latest.created_at ? cairoParts(new Date(latest.created_at)) : null;
  const hasSuccessToday = latestCairo && latestCairo.date === now.date;
  if (hasSuccessToday) {
    const hc = await pingHealthcheck(env, true, 'successful run today');
    return {
      alert: false, reason: 'successful run today',
      nowCairo: now.iso, latestSuccessCairo: latestCairo.iso, SLOTS, TZ, hc,
    };
  }

  const message = `egx-timer: no successful daily run before ${alertAfter} Cairo on ${now.date}`;
  const hc = await pingHealthcheck(env, false, 'no successful run before alert time');
  const sent = await sendAlert(env, message);
  return {
    alert: true, message, sent,
    nowCairo: now.iso, latestSuccessCairo: latestCairo ? latestCairo.iso : null,
    SLOTS, TZ, hc,
  };
}

export async function handleRequest(request, env = {}) {
  const url = new URL(request.url);
  if (url.pathname === '/status') {
    const now = cairoParts(new Date());
    return json({
      ok: true,
      worker: 'egx-timer',
      SLOTS,
      TZ,
      timezone: TZ,
      nowCairo: now.iso,
      nowCairoDisplay: `${now.date} ${now.time}`,
      slots: SLOTS,
      alertAfterCairo: ALERT_AFTER_CAIRO,
      hc_configured: hcConfigured(env),
    });
  }
  if (url.pathname === '/' || url.pathname === '') {
    return new Response('egx-timer is running\n', {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }
  return json({ ok: false, error: 'not found' }, { status: 404 });
}

export default {
  async fetch(request, env = {}) {
    return handleRequest(request, env);
  },
  async scheduled(event, env, ctx) {
    const now = event && event.scheduledTime ? new Date(event.scheduledTime) : new Date();
    ctx.waitUntil(checkLastRun(now, env));
  },
};
