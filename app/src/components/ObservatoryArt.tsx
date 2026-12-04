import { memo, useEffect, useRef } from 'react';
import type { ConstraintDefinition, ShapeId } from '../game/types';

const tau = Math.PI * 2;

// The engraved plate needs a single paint at each size. It has no animation loop.
export const ObservatoryPlate = memo(function ObservatoryPlate() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    function engrave() {
      if (!canvas || !ctx) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const density = Math.min(devicePixelRatio || 1, 1.5, 1600 / Math.max(width, height));
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      ctx.setTransform(density, 0, 0, density, 0, 0);
      let seed = 7521;
      const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < Math.min(320, width * height / 2300); i++) {
        const x = random() * width, y = random() * height;
        const size = .35 + random() * 1.1;
        ctx.fillStyle = i % 4 === 0 ? '#f6dfaaa0' : '#aedbe45e';
        ctx.beginPath(); ctx.arc(x, y, size, 0, tau); ctx.fill();
        if (i % 19 === 0) {
          ctx.strokeStyle = '#d2e6dd65';
          ctx.beginPath(); ctx.moveTo(x - 3 * size, y); ctx.lineTo(x + 3 * size, y);
          ctx.moveTo(x, y - 3 * size); ctx.lineTo(x, y + 3 * size); ctx.stroke();
        }
      }
      ctx.translate(width / 2, height / 2);
      const radius = .61 * Math.min(width, height);
      for (const scale of [.89, .91, 1, 1.025, 1.31]) {
        ctx.beginPath(); ctx.strokeStyle = scale === 1 ? '#e9c07880' : '#ddbb7f35';
        ctx.arc(0, 0, radius * scale, 0, tau); ctx.stroke();
      }
      for (let i = 0; i < 180; i++) {
        const angle = i * tau / 180, major = i % 5 === 0;
        const inner = radius * (major ? .952 : .984);
        ctx.strokeStyle = major ? '#e7cb9194' : '#d2b18655';
        ctx.beginPath(); ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
        ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius); ctx.stroke();
      }
      for (const tilt of [-.44, .44]) {
        ctx.beginPath(); ctx.strokeStyle = '#9dc1c83e';
        ctx.ellipse(0, 0, radius * 1.65, radius * .55, tilt, 0, tau); ctx.stroke();
      }
    }
    engrave();
    const observer = new ResizeObserver(engrave);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas className="observatory-plate" ref={ref} aria-hidden="true" />;
});

export interface PlacementLight {
  row: number;
  col: number;
  shape: ShapeId;
  scopes: ConstraintDefinition[];
}
const spectra = ['#e8b781', '#79d7ff', '#ffdb83', '#ffa8bd'];

// Optical traces travel along the row or column whose clue just became true.
export function Refraction({ light }: { light: PlacementLight }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const grid = canvas.parentElement?.querySelector('.ded-grid');
    const rect = grid?.querySelector('[data-spot="' + light.row + '-' + light.col + '"]')?.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx || !grid || !rect) return;
    const bounds = canvas.getBoundingClientRect(), board = grid.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const density = Math.min(1.5, devicePixelRatio || 1, 1000 / Math.max(bounds.width, bounds.height));
    canvas.width = Math.round(bounds.width * density);
    canvas.height = Math.round(bounds.height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    const x = rect.left + rect.width / 2 - bounds.left, y = rect.top + rect.height / 2 - bounds.top;
    const ends: [number, number][] = [];
    if (light.scopes.some(c => c.type === 'row')) ends.push([board.left - bounds.left, y], [board.right - bounds.left, y]);
    if (light.scopes.some(c => c.type === 'column')) ends.push([x, board.top - bounds.top], [x, board.bottom - bounds.top]);
    const radius = rect.width * .52;
    const start = performance.now();
    let frame = 0;
    function stop() {
      cancelAnimationFrame(frame);
      if (canvas) { canvas.width = 1; canvas.height = 1; }
    }
    function draw(now: number) {
      if (!ctx) return;
      const t = Math.min(1, (now - start) / 760);
      if (t >= 1 || document.hidden) { stop(); return; }
      const travel = 1 - (1 - t) ** 3;
      ctx.clearRect(0, 0, bounds.width, bounds.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.globalAlpha = (1 - t) * .86;
      ctx.strokeStyle = spectra[light.shape];
      for (const [endX, endY] of ends) {
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (endX - x) * travel, y + (endY - y) * travel); ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const angle = i * tau / 12 + light.shape * .2;
        const orbit = radius * (.28 + travel * (.95 + .2 * Math.sin(i * 17)));
        const tail = orbit - radius * .19 * (1 - t);
        ctx.strokeStyle = i % 3 ? spectra[light.shape] : '#fff4d7';
        ctx.lineWidth = i % 3 ? 1 : 2;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(angle) * tail, y + Math.sin(angle) * tail);
        ctx.lineTo(x + Math.cos(angle) * orbit, y + Math.sin(angle) * orbit); ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i === 1 ? '#fbe4af' : spectra[light.shape];
        ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.ellipse(x, y, radius * (.26 + travel), radius * (.08 + travel * .58), i * Math.PI / 3 + t * .4, 0, tau); ctx.stroke();
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    function visibility() { if (document.hidden) stop(); }
    document.addEventListener('visibilitychange', visibility);
    return () => { stop(); document.removeEventListener('visibilitychange', visibility); };
  }, [light]);
  return <canvas className="refraction" ref={ref} aria-hidden="true" />;
}
