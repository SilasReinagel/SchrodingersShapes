type PlayEvent = 'first_solve' | 'return_solve' | 'daily_solve' | 'challenge_open' | 'challenge_solve';
const metricsKey = 'shapes.play-counts.v1';
const optInKey = 'shapes.allow-play-counts';

interface PlayCounts {
  firstDay?: string;
  returned?: boolean;
  opened: string[];
  solved: string[];
  pending: PlayEvent[];
}
type Batch = { token: string; counts: Partial<Record<PlayEvent, number>> };

export function playCountsEnabled() {
  try { return localStorage.getItem(optInKey) === 'yes' && navigator.doNotTrack !== '1'; } catch { return false; }
}
export function setPlayCountsEnabled(enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(optInKey, 'yes');
    else { localStorage.removeItem(optInKey); localStorage.removeItem(metricsKey); }
  } catch { /* Opt-in requires persistent storage. */ }
}

function readCounts(): PlayCounts {
  try {
    const data = JSON.parse(localStorage.getItem(metricsKey) ?? '{}');
    if (Array.isArray(data.opened) && Array.isArray(data.solved) && Array.isArray(data.pending)) return data;
  } catch { /* Start a fresh count when local data is unavailable. */ }
  return { opened: [], solved: [], pending: [] };
}
function persist(counts: PlayCounts) {
  try { localStorage.setItem(metricsKey, JSON.stringify(counts)); } catch { /* Never interrupt a game for metrics. */ }
}
let uploading = false;
export async function flushPlayCounts() {
  if (uploading || !playCountsEnabled() || !import.meta.env.PROD || !navigator.onLine) return;
  const counts = readCounts();
  const pending = counts.pending.slice(0, 64);
  if (pending.length === 0) return;
  uploading = true;
  try {
    const batch: Batch = { token: crypto.randomUUID(), counts: {} };
    for (const event of pending) batch.counts[event] = (batch.counts[event] ?? 0) + 1;
    const response = await fetch('/.netlify/functions/lab-events', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(batch),
    });
    if (response.status === 204 && playCountsEnabled()) {
      const latest = readCounts();
      latest.pending.splice(0, pending.length);
      persist(latest);
    }
  } catch { /* A later online visit retries a short batch. */ }
  finally { uploading = false; }
}
export function recordChallengeOpen(id: string) {
  if (!playCountsEnabled()) return;
  const counts = readCounts();
  if (counts.opened.includes(id)) return;
  counts.opened = [...counts.opened.slice(-127), id];
  counts.pending = [...counts.pending.slice(-63), 'challenge_open'];
  persist(counts);
  void flushPlayCounts();
}
export function recordSolve(id: string, daily: boolean, shared: boolean) {
  if (!playCountsEnabled()) return;
  const counts = readCounts();
  if (counts.solved.includes(id)) return;
  const day = new Date().toISOString().slice(0, 10);
  if (!counts.firstDay) { counts.firstDay = day; counts.pending.push('first_solve'); }
  else if (!counts.returned && day > counts.firstDay) { counts.returned = true; counts.pending.push('return_solve'); }
  if (daily) counts.pending.push('daily_solve');
  if (shared || counts.opened.includes(id)) counts.pending.push('challenge_solve');
  counts.solved = [...counts.solved.slice(-127), id];
  counts.pending = counts.pending.slice(-64);
  persist(counts);
  void flushPlayCounts();
}
