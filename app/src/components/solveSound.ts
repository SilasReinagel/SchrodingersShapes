let context: AudioContext | null = null;
function enabled() {
  try { return localStorage.getItem('shapes.sound') === 'on'; } catch { return false; }
}
export function prepareSolveAudio() {
  if (!enabled()) return;
  try {
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    context ??= new Audio();
    if (context.state === 'suspended') void context.resume().catch(() => {});
  } catch { /* Audio is optional in silent and embedded browsers. */ }
}
export function playSolveChord(signature: boolean) {
  if (!enabled() || context?.state !== 'running') return;
  const audio = context;
  const start = audio.currentTime + .015;
  const notes = signature ? [392, 493.88, 587.33] : [440, 554.37];
  notes.forEach((frequency, i) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const at = start + i * .10;
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(.068, at + .027);
    gain.gain.exponentialRampToValueAtTime(.0001, at + .67);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + .68);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  });
}
