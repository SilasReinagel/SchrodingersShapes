import React from 'react';

export const VersionTag: React.FC = () => (
  <span className="fixed bottom-2 right-3 z-50 text-[10px] text-white/15 font-mono select-none pointer-events-none">
    {__BUILD_VERSION__}
  </span>
);
