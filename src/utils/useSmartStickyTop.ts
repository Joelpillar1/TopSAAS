import { useCallback, useEffect, useState } from 'react';

/**
 * Computes a sticky `top` offset for a side rail so that:
 * - On tall viewports where the entire rail fits below the header, it sticks at `baseTop`.
 * - On shorter laptop viewports where the rail is taller than the viewport, `top`
 *   shifts to `viewportHeight - railHeight - bottomGap` so normal outer page scrolling
 *   reveals the full bottom of the rail and its CTAs before pinning cleanly.
 */
export function useSmartStickyTop<T extends HTMLElement = HTMLElement>(
  baseTop = 64,
  bottomGap = 16
) {
  const [element, setElement] = useState<T | null>(null);
  const [stickyTop, setStickyTop] = useState<number>(baseTop);

  const ref = useCallback((node: T | null) => {
    setElement(node);
  }, []);

  useEffect(() => {
    if (!element || typeof window === 'undefined') {
      setStickyTop(baseTop);
      return;
    }

    const update = () => {
      const railHeight = element.getBoundingClientRect().height;
      const viewportHeight = window.innerHeight;
      if (!railHeight || !viewportHeight) {
        setStickyTop(baseTop);
        return;
      }
      const nextTop = Math.min(baseTop, viewportHeight - railHeight - bottomGap);
      setStickyTop((prev) => (Math.abs(prev - nextTop) > 1 ? nextTop : prev));
    };

    update();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update);
      observer.observe(element);
    }
    window.addEventListener('resize', update);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [element, baseTop, bottomGap]);

  return { ref, stickyTop };
}
