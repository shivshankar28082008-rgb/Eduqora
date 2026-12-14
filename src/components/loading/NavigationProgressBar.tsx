import React, { useEffect, useState } from 'react';

interface NavigationProgressBarProps {
  active: boolean;
}

/**
 * Crisp non-blocking top navigation progress bar shown during page-to-page
 * navigation and lazy route chunk loading.
 */
export const NavigationProgressBar: React.FC<NavigationProgressBarProps> = ({ active }) => {
  const [visible, setVisible] = useState(active);

  useEffect(() => {
    if (active) {
      setVisible(true);
      return;
    }
    const timer = window.setTimeout(() => setVisible(false), 200);
    return () => window.clearTimeout(timer);
  }, [active]);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      aria-busy={active}
      className="fixed top-0 left-0 right-0 z-[90] h-[3px] bg-indigo-500/20 dark:bg-indigo-400/20 pointer-events-none overflow-hidden"
    >
      <div
        className={`h-full bg-gradient-to-r from-indigo-600 via-violet-500 to-cyan-400 shadow-[0_0_10px_rgba(79,70,229,0.65)] ${
          active ? 'w-1/2 cv-nav-progress-bar' : 'w-full transition-all duration-150 opacity-0'
        }`}
      />
    </div>
  );
};
