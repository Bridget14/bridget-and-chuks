import test from 'node:test';
import assert from 'node:assert/strict';
import { postRsvp, getCapabilities, validateRsvp } from '../lib/rsvp-api.mjs';
const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_test_only' };
const valid = { name: ' Test Guest ', email: 'Guest@example.com', attendance: 'yes', guests: '4', note: ' Hello ' };
const request = (data, origin = 'https://wedding.example') => new Request('https://wedding.example/api/rsvp/', {
  method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(data),
});
test('saves a validated RSVP without returning guest records or secrets', async () => {
  let saved;
  const response = await postRsvp(request({ ...valid, untrusted: 'ignored' }), {
    env, rateLimit: () => true, fetcher: async (url, options) => { saved = { url, ...options }; return new Response(null, { status: 201 }); },
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { received: true });
  assert.equal(saved.headers.apikey, env.SUPABASE_SECRET_KEY);
  assert.deepEqual(JSON.parse(saved.body), { name: 'Test Guest', email: 'guest@example.com', attendance: 'yes', guests: 4, celebration: 'Reception only', note: 'Hello' });
});
test('invalid email and excess guests never reach storage', async () => {
  for (const extra of [{ email: 'invalid' }, { guests: 5 }, { guests: 1.5 }]) {
    const response = await postRsvp(request({ ...valid, ...extra }), { env, rateLimit: () => true, fetcher: () => { throw new Error('Must not save'); } });
    assert.equal(response.status, 400);
  }
});
test('declines are recorded with zero guests and no event', () => {
  const row = validateRsvp({ ...valid, attendance: 'no' });
  assert.equal(row.guests, 0); assert.equal(row.celebration, null);
});
test('rejects cross-origin, oversized and burst requests', async () => {
  assert.equal((await postRsvp(request(valid, 'https://elsewhere.example'), { env })).status, 403);
  assert.equal((await postRsvp(request({ ...valid, note: 'x'.repeat(13000) }), { env, rateLimit: () => true })).status, 413);
  assert.equal((await postRsvp(request(valid), { env, rateLimit: () => false })).status, 429);
});
test('unconfigured and failed storage never report an RSVP as received', async () => {
  assert.equal((await postRsvp(request(valid), { env: {} })).status, 503);
  const response = await postRsvp(request(valid), { env, rateLimit: () => true, fetcher: async () => new Response('private database error', { status: 403 }) });
  assert.equal(response.status, 502); assert.equal((await response.text()).includes('private database error'), false);
});
test('capabilities reports true only if storage is reachable', async () => {
  assert.deepEqual(await (await getCapabilities({ env: {} })).json(), { rsvp: false });
  assert.deepEqual(await (await getCapabilities({ env, fetcher: async () => new Response(null, { status: 200 }) })).json(), { rsvp: true });
  assert.deepEqual(await (await getCapabilities({ env, fetcher: async () => new Response(null, { status: 403 }) })).json(), { rsvp: false });
});

test('reception-only RSVP works without an event selection and ignores a forged event', () => {
  assert.equal(validateRsvp(valid).celebration, 'Reception only');
  assert.equal(validateRsvp({...valid, celebration:'Traditional wedding only'}).celebration, 'Reception only');
});
