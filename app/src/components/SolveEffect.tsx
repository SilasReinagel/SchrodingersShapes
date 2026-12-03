import { useEffect, useRef } from 'react';
import { playSolveChord } from './solveSound';
import { createSolveShader } from './solveShader';
import './solve-effect.css';

export function SolveEffect({ signature = false, onComplete }: { signature?: boolean; onComplete?: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const finished = useRef(onComplete);
  finished.current = onComplete;

  useEffect(() => {
    const node = layer.current;
    const canvas = node?.querySelector('canvas');
    if (!node || !canvas) return;
    const area = node.getBoundingClientRect();
    const target = signature ? node.parentElement?.querySelector('[data-spot="0-0"]')?.getBoundingClientRect() : null;
    const x = target && area.width ? (target.left + target.width / 2 - area.left) / area.width : .5;
    const y = target && area.height ? (target.top + target.height / 2 - area.top) / area.height : .5;
    node.style.setProperty('--solve-x', 100 * x + '%');
    node.style.setProperty('--solve-y', 100 * y + '%');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mode = new URLSearchParams(window.location.search).get('effects');
    const duration = reduce ? 650 : 960;
    let shader: ReturnType<typeof createSolveShader> = null;
    let frame = 0, timeout = 0;
    let done = false;
    const stop = () => {
      cancelAnimationFrame(frame); window.clearTimeout(timeout);
      shader?.release(); shader = null;
    };
    const complete = () => {
      if (done) return;
      done = true; node.hidden = true; stop(); finished.current?.();
    };
    // Deferring one frame also avoids double-playing audio in StrictMode.
    frame = requestAnimationFrame(start => {
      playSolveChord(signature);
      if (!reduce && mode !== 'css' && area.width && area.height) {
        const density = Math.min(1.5, window.devicePixelRatio || 1, 768 / Math.max(area.width, area.height));
        canvas.width = Math.max(1, Math.round(area.width * density));
        canvas.height = Math.max(1, Math.round(area.height * density));
        try { shader = createSolveShader(canvas, [x, y], signature); } catch { shader = null; }
      }
      node.dataset.renderer = reduce ? 'still' : shader ? 'webgl' : 'css';
      if (shader) {
        function draw(time: number) {
          const progress = Math.min(1, Math.max(0, (time - start) / duration));
          shader?.draw(progress);
          if (progress >= 1) complete(); else frame = requestAnimationFrame(draw);
        }
        draw(start);
      } else timeout = window.setTimeout(complete, duration);
    });
    function onHidden() { if (document.hidden) complete(); }
    function onContextLoss() {
      if (done) return;
      cancelAnimationFrame(frame);
      node!.dataset.renderer = reduce ? 'still' : 'css';
      timeout = window.setTimeout(complete, duration);
    }
    document.addEventListener('visibilitychange', onHidden);
    canvas.addEventListener('webglcontextlost', onContextLoss);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', onHidden);
      canvas.removeEventListener('webglcontextlost', onContextLoss);
      stop();
    };
  }, [signature]);

  return <div className="solve-effect" ref={layer} data-signature={signature || undefined} aria-hidden="true">
    <canvas /><div className="solve-css"><i /><b /><span /><em /></div>
  </div>;
}
