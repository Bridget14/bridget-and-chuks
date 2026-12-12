const json = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});
export function databaseConfig(env = process.env) {
  const key = env.SUPABASE_SECRET_KEY?.trim();
  try {
    const url = new URL(env.SUPABASE_URL);
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.endsWith('.supabase.co') || !key?.startsWith('sb_secret_')) return null;
    return { url: url.origin, headers: { apikey: key } };
  } catch { return null; }
}
export function validateRsvp(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const text = value => typeof value === 'string' ? value.trim() : '';
  const name = text(data.name), email = text(data.email).toLowerCase(), note = text(data.note);
  const attendance = data.attendance;
  if (!name || name.length > 120 || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || !['yes', 'no'].includes(attendance) || note.length > 2000) return null;
  const guests = attendance === 'no' ? 0 : Number(data.guests);
  const celebration = attendance === 'no' ? null : data.celebration;
  if (!Number.isInteger(guests) || guests < 0 || guests > 4 || (attendance === 'yes' && guests < 1)) return null;
  if (celebration !== null && !['Both celebrations', 'Traditional wedding only', 'Court wedding & reception only'].includes(celebration)) return null;
  return { name, email, attendance, guests, celebration, note };
}
export async function getCapabilities({ env = process.env, fetcher = fetch } = {}) {
  const config = databaseConfig(env);
  if (!config) return json({ rsvp: false });
  try {
    const response = await fetcher(`${config.url}/rest/v1/rsvps?select=id&limit=0`, {
      method: 'HEAD', headers: config.headers, cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    return json({ rsvp: response.ok });
  } catch { return json({ rsvp: false }); }
}
// This per-instance burst limit is an additional safeguard, not durable invitation enforcement.
const attempts = new Map();
function allowRequest(request) {
  const now = Date.now();
  for (const [ip, record] of attempts) if (record.until < now) attempts.delete(ip);
  if (attempts.size > 10000) return false;
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const record = attempts.get(ip) || { count: 0, until: now + 60000 };
  record.count += 1; attempts.set(ip, record);
  return record.count <= 10;
}
export async function postRsvp(request, { env = process.env, fetcher = fetch, rateLimit = allowRequest } = {}) {
  const config = databaseConfig(env);
  if (!config) return json({ error: 'RSVP is not connected yet. Please try again later.' }, 503);
  const origin = request.headers.get('origin');
  if (origin) {
    try { if (new URL(origin).origin !== new URL(request.url).origin) return json({ error: 'Invalid request origin.' }, 403); }
    catch { return json({ error: 'Invalid request origin.' }, 403); }
  }
  if (!request.headers.get('content-type')?.includes('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!rateLimit(request)) return json({ error: 'Please wait a minute before trying again.' }, 429);
  let payload;
  try {
    if (Number(request.headers.get('content-length')) > 12000) return json({ error: 'Response too large.' }, 413);
    const reader = request.body?.getReader();
    if (!reader) return json({ error: 'Missing response.' }, 400);
    const chunks = []; let total = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      total += value.byteLength;
      if (total > 12000) { await reader.cancel(); return json({ error: 'Response too large.' }, 413); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch { return json({ error: 'Please check your response.' }, 400); }
  const row = validateRsvp(payload);
  if (!row) return json({ error: 'Please check your name, email and guest details.' }, 400);
  try {
    const response = await fetcher(`${config.url}/rest/v1/rsvps`, {
      method: 'POST',
      headers: { ...config.headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row), cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return json({ error: 'Your RSVP could not be saved. Please try again.' }, 502);
    return json({ received: true }, 201);
  } catch { return json({ error: 'Your RSVP could not be confirmed. Please try again shortly.' }, 502); }
}
