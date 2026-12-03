// Logs aggregate counters from players who enable them. No puzzle or player identifiers are accepted.
const eventNames = new Set(['first_solve', 'return_solve', 'daily_solve', 'challenge_open', 'challenge_solve']);

export default async function labEvents(request) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415 });
  if (Number(request.headers.get('content-length')) > 512) return new Response(null, { status: 413 });
  let data;
  try {
    const body = await request.text();
    if (body.length > 512) return new Response(null, { status: 413 });
    data = JSON.parse(body);
  } catch { return new Response(null, { status: 400 }); }
  if (!data || typeof data.token !== 'string' || !/^[0-9a-f-]{36}$/i.test(data.token) ||
      !data.counts || typeof data.counts !== 'object' || Array.isArray(data.counts)) return new Response(null, { status: 400 });
  const entries = Object.entries(data.counts);
  if (entries.length === 0 || entries.some(([name, count]) => !eventNames.has(name) || !Number.isInteger(count) || count < 1 || count > 64)) return new Response(null, { status: 400 });
  console.info(JSON.stringify({ event: 'lab_play_counts', batch: data.token, counts: Object.fromEntries(entries) }));
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
