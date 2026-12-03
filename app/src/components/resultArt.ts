import type { PuzzleDefinition, ShapeId } from '../game/types';
import { createChallengeId } from '../game/daily';

function mark(ctx: CanvasRenderingContext2D, shape: ShapeId, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineWidth = 1.8 / size;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (shape === 0) {
    ctx.moveTo(-.7, -.18);
    ctx.lineTo(-.74, -.82); ctx.lineTo(-.32, -.55);
    ctx.quadraticCurveTo(0, -.64, .32, -.55);
    ctx.lineTo(.74, -.82); ctx.lineTo(.7, -.18);
    ctx.bezierCurveTo(.9, .56, .4, .72, 0, .72);
    ctx.bezierCurveTo(-.45, .72, -.9, .56, -.7, -.18);
    ctx.moveTo(-.32, .01); ctx.lineTo(-.2, .01);
    ctx.moveTo(.2, .01); ctx.lineTo(.32, .01);
  } else if (shape === 1) {
    ctx.rect(-.65, -.65, 1.3, 1.3);
  } else if (shape === 2) {
    ctx.arc(0, 0, .69, 0, Math.PI * 2);
  } else {
    ctx.moveTo(0, -.76); ctx.lineTo(.72, .58); ctx.lineTo(-.72, .58); ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();
}

export function drawPostcard(canvas: HTMLCanvasElement, puzzle: PuzzleDefinition, title: string, moves: number, time: string) {
  canvas.width = 960;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  let fingerprint = 2166136261;
  for (const token of createChallengeId(puzzle)) {
    fingerprint = Math.imul(fingerprint ^ token.charCodeAt(0), 16777619) >>> 0;
  }
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--lab-accent').trim() || '#b4a6ff';
  const background = ctx.createRadialGradient(720, 238, 25, 625, 236, 560);
  background.addColorStop(0, '#2d3650');
  background.addColorStop(.6, '#171d32');
  background.addColorStop(1, '#101421');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 960, 480);
  ctx.strokeStyle = '#485269';
  ctx.lineWidth = 1;
  ctx.strokeRect(17.5, 17.5, 925, 445);
  ctx.save();
  ctx.translate(727, 235);
  const angle = (fingerprint % 360) * Math.PI / 180;
  ctx.strokeStyle = '#506078';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, 0, 158, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 56; i++) {
    const theta = angle + i * Math.PI / 28;
    const length = i % 7 === 0 ? 13 : 3 + ((fingerprint >>> (i % 28)) & 3);
    ctx.beginPath(); ctx.moveTo(163 * Math.cos(theta), 163 * Math.sin(theta));
    ctx.lineTo((163 + length) * Math.cos(theta), (163 + length) * Math.sin(theta)); ctx.stroke();
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 158, angle, angle + Math.PI * .35); ctx.stroke();
  const rows = puzzle.initialBoard.length;
  const cols = puzzle.initialBoard[0].length;
  const cell = 203 / Math.max(rows, cols);
  puzzle.initialBoard.forEach((row, y) => row.forEach((item, x) => {
    const px = (x + .5 - cols / 2) * cell;
    const py = (y + .5 - rows / 2) * cell;
    ctx.strokeStyle = '#526078';
    ctx.lineWidth = 1;
    ctx.strokeRect(px - cell * .43, py - cell * .43, cell * .86, cell * .86);
    ctx.strokeStyle = item.locked ? '#ffcf98' : '#c8d8e6';
    mark(ctx, item.shape, px, py, cell * .29);
  }));
  ctx.restore();
  ctx.fillStyle = accent;
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('Schrödinger’s Shapes', 53, 70);
  ctx.fillStyle = '#f3f4f7';
  ctx.font = '52px Georgia, serif';
  const words = title.split(' ');
  const lines = [''];
  for (const word of words) {
    const last = lines.length - 1;
    const line = [lines[last], word].filter(Boolean).join(' ');
    if (ctx.measureText(line).width > 452 && lines[last]) lines.push(word);
    else lines[last] = line;
  }
  lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, 52, 195 + i * 59, 450));
  ctx.fillStyle = '#c5cfe0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Experiment solved', 54, 137);
  ctx.fillStyle = accent;
  ctx.fillRect(54, 304, 380, 1);
  ctx.fillStyle = '#e6eaf1';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText(`${moves} placement${moves === 1 ? '' : 's'}  ·  ${time}`, 53, 353);
  ctx.fillStyle = '#b2bdd0';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Starting board', 675, 432);
  ctx.fillText(`Plate ${fingerprint.toString(16).toUpperCase().padStart(8, '0')}`, 54, 432);
  return true;
}
