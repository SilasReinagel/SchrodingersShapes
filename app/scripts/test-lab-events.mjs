import assert from 'node:assert/strict';
import handler from '../netlify/functions/lab-events.mjs';

const endpoint = 'https://shapes.example/.netlify/functions/lab-events';
async function post(data, origin = 'https://shapes.example') {
  const response = await handler(new Request(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(data),
  }));
  return response.status;
}
const batch = { token: crypto.randomUUID(), counts: { daily_solve: 1, challenge_open: 1 } };
assert.equal(await post(batch), 204);
assert.equal(await post(batch, 'https://elsewhere.example'), 403);
assert.equal(await post({ ...batch, counts: { daily_solve: 0 } }), 400);
assert.equal(await post({ ...batch, counts: { other: 1 } }), 400);
assert.equal(await post({ ...batch, counts: { daily_solve: 65 } }), 400);
assert.equal(await post({ ...batch, token: 'x'.repeat(600) }), 413);
console.log('First-party play counter request checks passed.');
