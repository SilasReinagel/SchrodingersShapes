import type { ShapeId } from '../game/types';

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
function pluck(audio: AudioContext, at: number, frequency: number, volume: number, decay: number) {
  const oscillator = audio.createOscillator(), envelope = audio.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(.0001, at);
  envelope.gain.exponentialRampToValueAtTime(volume, at + .022);
  envelope.gain.exponentialRampToValueAtTime(.0001, at + decay);
  oscillator.connect(envelope).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + decay + .01);
  oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
}

export function playPlacementTone(shape: ShapeId, resolved: boolean) {
  if (!enabled() || context?.state !== 'running') return;
  const pitch = [293.66, 349.23, 440, 523.25][shape];
  pluck(context, context.currentTime, pitch, .035, .24);
  if (resolved) pluck(context, context.currentTime + .055, pitch * 1.5, .032, .34);
}

export function playSolveChord(signature: boolean) {
  if (!enabled() || context?.state !== 'running') return;
  const audio = context;
  const start = audio.currentTime + .015;
  const notes = signature ? [392, 493.88, 587.33] : [440, 554.37];
  notes.forEach((frequency, i) => pluck(audio, start + i * .10, frequency, .068, .67));
}
