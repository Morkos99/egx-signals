import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { SLOTS, TZ } from './egx-timer-worker.js';

test('SLOTS and TZ match the new Cairo schedule', () => {
  assert.deepEqual(SLOTS, ['17:45', '18:45', '20:45']);
  assert.equal(TZ, 'Africa/Cairo');
});

test('/status returns SLOTS and current Cairo time without a token', async () => {
  const res = await worker.fetch(new Request('https://egx-timer.example/status'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.SLOTS, ['17:45', '18:45', '20:45']);
  assert.equal(body.TZ, 'Africa/Cairo');
  assert.equal(body.timezone, 'Africa/Cairo');
  assert.match(body.nowCairo, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
});

test('root returns the running message', async () => {
  const res = await worker.fetch(new Request('https://egx-timer.example/'));
  assert.equal(res.status, 200);
  assert.match(await res.text(), /egx-timer is running/);
});
