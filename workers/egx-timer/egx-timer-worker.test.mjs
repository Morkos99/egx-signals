import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { SLOTS, TZ, checkLastRun } from './egx-timer-worker.js';

async function withFetch(mock, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

test('SLOTS and TZ match the new Cairo schedule', () => {
  assert.deepEqual(SLOTS, ['17:45', '18:45', '20:45']);
  assert.equal(TZ, 'Africa/Cairo');
});

test('/status returns SLOTS, Cairo time and hc_configured without a token', async () => {
  const res = await worker.fetch(new Request('https://egx-timer.example/status'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.SLOTS, ['17:45', '18:45', '20:45']);
  assert.equal(body.TZ, 'Africa/Cairo');
  assert.equal(body.timezone, 'Africa/Cairo');
  assert.equal(body.hc_configured, false);
  assert.match(body.nowCairo, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);

  const configured = await worker.fetch(
    new Request('https://egx-timer.example/status'),
    { HC_PING_URL: 'https://hc-ping.com/test' },
  );
  assert.equal((await configured.json()).hc_configured, true);
});

test('root returns the running message', async () => {
  const res = await worker.fetch(new Request('https://egx-timer.example/'));
  assert.equal(res.status, 200);
  assert.match(await res.text(), /egx-timer is running/);
});

test('successful check sends a normal healthchecks ping', async () => {
  const calls = [];
  await withFetch(async (url, init) => {
    calls.push({ url, method: init && init.method || 'GET' });
    return new Response('ok', { status: 200 });
  }, async () => {
    const res = await checkLastRun(
      new Date('2027-01-03T18:00:00Z'), // 20:00 Cairo, before alert time
      { HC_PING_URL: 'https://hc-ping.com/abc', ALERT_AFTER_CAIRO: '21:00' },
    );
    assert.equal(res.alert, false);
    assert.equal(res.hc.configured, true);
    assert.equal(res.hc.sent, true);
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://hc-ping.com/abc');
  assert.equal(calls[0].method, 'GET');
});

test('missed run sends healthchecks /fail ping', async () => {
  const calls = [];
  const mock = async (url, init) => {
    calls.push({ url, method: init && init.method || 'GET' });
    if (String(url).startsWith('https://api.github.com/')) {
      return new Response(JSON.stringify({ workflow_runs: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response('ok', { status: 200 });
  };
  await withFetch(mock, async () => {
    const res = await checkLastRun(
      new Date('2027-01-03T19:05:00Z'), // 21:05 Cairo
      {
        HC_PING_URL: 'https://hc-ping.com/abc',
        GITHUB_TOKEN: 'test-token',
        ALERT_AFTER_CAIRO: '21:00',
      },
    );
    assert.equal(res.alert, true);
    assert.equal(res.hc.sent, true);
  });
  assert.ok(calls.some(c => c.url === 'https://hc-ping.com/abc/fail' && c.method === 'GET'));
});

test('missing HC_PING_URL is non-fatal and logs skip', async () => {
  let fetched = false;
  const originalLog = console.log;
  const logs = [];
  console.log = (...args) => logs.push(args.join(' '));
  try {
    await withFetch(async () => {
      fetched = true;
      return new Response('ok', { status: 200 });
    }, async () => {
      const res = await checkLastRun(
        new Date('2027-01-03T18:00:00Z'),
        { ALERT_AFTER_CAIRO: '21:00' },
      );
      assert.equal(res.alert, false);
      assert.equal(res.hc.configured, false);
      assert.equal(res.hc.sent, false);
    });
  } finally {
    console.log = originalLog;
  }
  assert.equal(fetched, false);
  assert.ok(logs.some(line => line.includes('HC_PING_URL is not configured')));
});

test('healthchecks ping failure is a warning and does not stop the check', async () => {
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    await withFetch(async () => {
      throw new Error('network down');
    }, async () => {
      const res = await checkLastRun(
        new Date('2027-01-03T18:00:00Z'),
        { HC_PING_URL: 'https://hc-ping.com/abc', ALERT_AFTER_CAIRO: '21:00' },
      );
      assert.equal(res.alert, false);
      assert.equal(res.hc.configured, true);
      assert.equal(res.hc.sent, false);
    });
  } finally {
    console.warn = originalWarn;
  }
  assert.ok(warnings.some(line => line.includes('HC_PING warn')));
});
