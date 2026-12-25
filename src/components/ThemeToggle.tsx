import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getTheme, subscribeTheme, toggleTheme, ThemeName } from '../utils/theme';

interface ThemeToggleProps {
  className?: string;
}

/** Light / dark switch: a sliding thumb over Sun and Moon icons. */
export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const [theme, setThemeState] = useState<ThemeName>(() => getTheme());

  useEffect(() => subscribeTheme(setThemeState), []);

  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      onClick={() => setThemeState(toggleTheme())}
      className={`relative inline-flex h-8 w-[60px] shrink-0 items-center rounded-full border border-neutral-200 bg-neutral-100 p-1 text-neutral-500 transition-colors hover:border-neutral-300 cursor-pointer sm:h-9 sm:w-[68px] ${className}`}
    >
      <span
        aria-hidden="true"
        className={`theme-toggle-thumb absolute left-1 top-1 h-6 w-6 rounded-full bg-surface shadow-sm transition-transform duration-200 ease-out sm:h-7 sm:w-7 ${
          isDark ? 'translate-x-[28px] sm:translate-x-[32px]' : 'translate-x-0'
        }`}
      />
      <Sun
        aria-hidden="true"
        className={`relative z-10 ml-1 h-3.5 w-3.5 transition-colors sm:h-4 sm:w-4 ${!isDark ? 'text-amber-500' : ''}`}
      />
      <Moon
        aria-hidden="true"
        className={`relative z-10 ml-auto mr-1 h-3.5 w-3.5 transition-colors sm:h-4 sm:w-4 ${isDark ? 'text-blue-400' : ''}`}
      />
    </button>
  );
};
