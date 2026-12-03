import { useState, useEffect } from 'react';

export function useProfilerToggle() {
  const [enabled, setEnabled] = useState(() => new URLSearchParams(window.location.search).get('perf') === '1');
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.code === 'KeyP') {
        event.preventDefault();
        setEnabled(previous => !previous);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return enabled;
}
