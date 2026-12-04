import { describe, expect, it } from 'vitest';
import { pickerPosition } from './pickerPosition';

describe('shape selection stays at the board', () => {
  const box = { width: 262, height: 130 };
  it.each([
    [390, 844, 0, 54, 390, 434, 2, 2],
    [375, 667, 0, 54, 375, 357, 4, 4],
    [844, 390, 0, 48, 520, 346, 4, 4],
    [1024, 768, 0, 64, 710, 720, 3, 2],
    [1440, 900, 0, 70, 1008, 852, 2, 2],
  ])('keeps every cell selectable at %i × %i', (w, h, left, top, right, bottom, cols, rows) => {
    const stage = { left, top, right, bottom };
    const side = Math.min((right - left - 26) / cols, (bottom - top - 26) / rows);
    const x = (right + left - cols * side) / 2, y = (bottom + top - rows * side) / 2;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const cell = { left: x + side * col, right: x + side * (col + 1), top: y + side * row, bottom: y + side * (row + 1) };
      const pos = pickerPosition(cell, box, { left: 0, right: w, top: 0, bottom: h }, stage);
      expect(pos.x).toBeGreaterThanOrEqual(left);
      expect(pos.x + box.width).toBeLessThanOrEqual(right);
      expect(pos.y).toBeGreaterThanOrEqual(top);
      expect(pos.y + box.height).toBeLessThanOrEqual(bottom);
      expect(pos.y >= cell.bottom || pos.y + box.height <= cell.top || pos.x >= cell.right || pos.x + box.width <= cell.left).toBe(true);
    }
  });
});
