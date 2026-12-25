export type ThemeName = 'light' | 'dark';

const STORAGE_KEY = 'topsaas-theme';
const EVENT_NAME = 'topsaas-theme-change';
const SWITCH_CLASS = 'theme-switching';

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

let switchCleanupTimer: number | null = null;
let switchToken = 0;

const beginThemeSwitch = (): number => {
  if (typeof document === 'undefined') return switchToken;
  if (switchCleanupTimer !== null) {
    window.clearTimeout(switchCleanupTimer);
    switchCleanupTimer = null;
  }
  switchToken += 1;
  document.documentElement.classList.add(SWITCH_CLASS);
  return switchToken;
};

const endThemeSwitch = (delayMs: number, token: number): void => {
  if (typeof document === 'undefined' || token !== switchToken) return;
  if (switchCleanupTimer !== null) window.clearTimeout(switchCleanupTimer);
  switchCleanupTimer = window.setTimeout(() => {
    if (token === switchToken) {
      document.documentElement.classList.remove(SWITCH_CLASS);
    }
    switchCleanupTimer = null;
  }, delayMs);
};

const prefersReducedMotion = (): boolean => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

const systemPrefersDark = (): boolean => {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
};

export const getStoredTheme = (): ThemeName | null => {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
};

export const getTheme = (): ThemeName => {
  const stored = getStoredTheme();
  if (stored) return stored;
  return systemPrefersDark() ? 'dark' : 'light';
};

export const applyTheme = (theme: ThemeName): void => {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
};

export const setTheme = (theme: ThemeName): void => {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked. The theme still applies for this visit.
  }

  // A theme flip changes CSS variables shared by thousands of elements.
  // Suppress their individual transitions for the switch so they don't all
  // animate independently (which looks glitchy and janks the page), then
  // crossfade the whole page as one snapshot where supported.
  const token = beginThemeSwitch();
  const commit = () => {
    applyTheme(theme);
    // Flush styles while transitions are suppressed so the new palette is
    // committed without starting element-level transitions afterwards.
    void document.documentElement.offsetHeight;
  };
  const viewTransitionDocument = document as ViewTransitionDocument;

  if (!prefersReducedMotion() && typeof viewTransitionDocument.startViewTransition === 'function') {
    try {
      const transition = viewTransitionDocument.startViewTransition(commit);
      const finish = () => endThemeSwitch(0, token);
      transition.finished.then(finish, finish);
      endThemeSwitch(1200, token);
    } catch {
      commit();
      endThemeSwitch(80, token);
    }
  } else {
    commit();
    endThemeSwitch(80, token);
  }

  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: theme }));
};

export const toggleTheme = (): ThemeName => {
  const next: ThemeName = getTheme() === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
};

export const subscribeTheme = (listener: (theme: ThemeName) => void): (() => void) => {
  const onChange = (event: Event) => listener((event as CustomEvent).detail as ThemeName);
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystem = () => {
    if (getStoredTheme()) return;
    const theme: ThemeName = systemPrefersDark() ? 'dark' : 'light';
    applyTheme(theme);
    listener(theme);
  };
  window.addEventListener(EVENT_NAME, onChange);
  media.addEventListener?.('change', onSystem);
  return () => {
    window.removeEventListener(EVENT_NAME, onChange);
    media.removeEventListener?.('change', onSystem);
  };
};

/** Runs once at startup. Applies the saved theme, or the system theme on a first visit. */
export const initTheme = (): void => {
  applyTheme(getTheme());
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
      if (!getStoredTheme()) applyTheme(getTheme());
    });
  } catch {
    // Older browsers: no live system theme updates.
  }
};
