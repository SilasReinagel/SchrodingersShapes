import { useEffect, useState } from 'react';

function percentile95(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)] ?? 0;
}

export function PerformanceProfiler({ enabled = false }: { enabled?: boolean }) {
  const [sample, setSample] = useState({ fps: 0, frame: 0, slow: 0, tap: 0 });
  useEffect(() => {
    if (!enabled) return;
    let frameId = 0;
    let lastTime = 0;
    let lastReport = 0;
    const frames: number[] = [];
    const interactions: number[] = [];
    function measure(time: number) {
      if (lastTime) frames.push(time - lastTime);
      if (frames.length > 600) frames.shift();
      lastTime = time;
      if (frames.length && time - lastReport >= 1000) {
        const average = frames.reduce((sum, value) => sum + value, 0) / frames.length;
        setSample({
          fps: Math.round(1000 / average), frame: percentile95(frames),
          slow: 100 * frames.filter(value => value > 33).length / frames.length,
          tap: percentile95(interactions),
        });
        lastReport = time;
      }
      frameId = requestAnimationFrame(measure);
    }
    function onVisibility() {
      cancelAnimationFrame(frameId);
      lastTime = 0;
      if (!document.hidden) frameId = requestAnimationFrame(measure);
    }
    // Event Timing measures through the next paint on supporting browsers.
    let observer: PerformanceObserver | undefined;
    if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('event')) {
      observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (entry.name === 'click' || entry.name === 'pointerup' || entry.name === 'keydown') interactions.push(entry.duration);
        }
        if (interactions.length > 120) interactions.splice(0, interactions.length - 120);
      });
      observer.observe({ type: 'event', durationThreshold: 16 } as PerformanceObserverInit);
    }
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { cancelAnimationFrame(frameId); observer?.disconnect(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [enabled]);

  if (!enabled) return null;
  return <aside className="perf-overlay" aria-label="Frame pacing">
    <b>{sample.fps} FPS</b> · frame p95 {sample.frame.toFixed(1)} ms<br />
    Frames over 33 ms {sample.slow.toFixed(1)}%<br />
    Input p95 {sample.tap ? sample.tap.toFixed(0) + ' ms' : '—'}
  </aside>;
}
