export const patterns = [
  { level: 10000, name: 'Direct observation', diagram: 'observe',
    description: 'A clue names a single cell. One collapse is enough to test it.', lesson: 'First observation' },
  { level: 10001, name: 'Cross-reference', diagram: 'cross',
    description: 'Read a row and a column together. Their intersection rules out a possibility.', lesson: 'Cross-reference' },
  { level: 10002, name: 'Superposition', diagram: 'cat',
    description: 'A cat can satisfy two shape counts at once. Sometimes the answer is to leave it alone.', lesson: 'Superposition' },
] as const;

export const palettes = [
  { id: 'ultraviolet', name: 'Ultraviolet', accent: '#b4a6ff', soft: '#393355', atmosphere: '#292347', requires: 'Available from the start' },
  { id: 'verdigris', name: 'Verdigris', accent: '#91ebcd', soft: '#214b43', atmosphere: '#163c37', requires: 'Solve Cross-reference' },
  { id: 'afterglow', name: 'Afterglow', accent: '#ffbe98', soft: '#623c3c', atmosphere: '#492737', requires: 'Solve Superposition' },
  { id: 'moonrise', name: 'Moonrise', accent: '#acdbff', soft: '#28475b', atmosphere: '#172c48', requires: 'Solve a Daily Experiment' },
] as const;

export type PaletteId = (typeof palettes)[number]['id'];
const paletteKey = 'schrodingers_shapes_lab_palette_v1';

export function canUsePalette(id: PaletteId, lessons: readonly number[], challenges: readonly string[]): boolean {
  switch (id) {
    case 'ultraviolet': return true;
    case 'verdigris': return lessons.includes(10001);
    case 'afterglow': return lessons.includes(10002);
    case 'moonrise': return challenges.some(challenge => challenge.startsWith('d1-'));
  }
}

function applyPalette(id: PaletteId) {
  const palette = palettes.find(item => item.id === id)!;
  const root = document.documentElement;
  root.dataset.labPalette = id;
  root.style.setProperty('--lab-accent', palette.accent);
  root.style.setProperty('--lab-accent-soft', palette.soft);
  root.style.setProperty('--lab-atmosphere', palette.atmosphere);
}

export function restoreNotebookPalette(): PaletteId {
  let selected: string | null = null;
  try { selected = localStorage.getItem(paletteKey); } catch { /* Storage can be disabled. */ }
  const id = palettes.find(palette => palette.id === selected)?.id ?? 'ultraviolet';
  applyPalette(id);
  return id;
}

export function selectNotebookPalette(id: PaletteId) {
  applyPalette(id);
  try { localStorage.setItem(paletteKey, id); } catch { /* Keep this session's selection. */ }
}
