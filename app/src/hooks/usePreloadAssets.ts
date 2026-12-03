import { useEffect } from 'react';

// A single small atlas contains every playable face, including the shape picker.
export function usePreloadAssets() {
  useEffect(() => {
    const image = new Image();
    image.decoding = 'async';
    image.src = '/art/shape-faces.webp';
  }, []);
}
