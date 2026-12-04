type Bounds = { left: number; top: number; right: number; bottom: number };
type Size = { width: number; height: number };

const gap = 3;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

// Keep the cell and clue journal unobscured whenever one of the four sides fits.
export function pickerPosition(anchor: Bounds, box: Size, viewport: Bounds, stage?: Bounds) {
  const frame = stage && stage.right - stage.left >= box.width + 2 * gap && stage.bottom - stage.top >= box.height + 2 * gap
    ? { left: Math.max(stage.left, viewport.left), right: Math.min(stage.right, viewport.right),
        top: Math.max(stage.top, viewport.top), bottom: Math.min(stage.bottom, viewport.bottom) } : viewport;
  const middleX = (anchor.left + anchor.right - box.width) / 2;
  const middleY = (anchor.top + anchor.bottom - box.height) / 2;
  const candidates = [
    { x: middleX, y: anchor.bottom + gap },
    { x: middleX, y: anchor.top - gap - box.height },
    { x: anchor.right + gap, y: middleY },
    { x: anchor.left - gap - box.width, y: middleY },
  ];
  let best = candidates[0], leastOverlap = Infinity;
  for (const candidate of candidates) {
    const x = clamp(candidate.x, frame.left + gap, frame.right - box.width - gap);
    const y = clamp(candidate.y, frame.top + gap, frame.bottom - box.height - gap);
    const coveredWidth = Math.max(0, Math.min(x + box.width, anchor.right) - Math.max(x, anchor.left));
    const coveredHeight = Math.max(0, Math.min(y + box.height, anchor.bottom) - Math.max(y, anchor.top));
    const overlap = coveredWidth * coveredHeight;
    if (overlap < leastOverlap) { best = { x, y }; leastOverlap = overlap; }
    if (overlap === 0) break;
  }
  return best;
}
