export function scrollMainToTop(behavior: ScrollBehavior = 'instant' as ScrollBehavior): void {
  window.scrollTo({ top: 0, left: 0, behavior });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  document.querySelectorAll<HTMLElement>('[data-main-scroller="true"]').forEach((el) => {
    el.scrollTo({ top: 0, left: 0, behavior });
  });
}

// Central SPA navigation: updates the URL, notifies App's route listener
// (which reads location.pathname on popstate), and scrolls to top.
export function navigateTo(path: string): void {
  try {
    window.history.pushState({}, '', path);
  } catch {
    return;
  }
  // Scroll instantly before React re-renders so there's no visible stutter.
  scrollMainToTop('instant' as ScrollBehavior);
  // Dispatch popstate after scroll so React's route update doesn't clobber it.
  window.dispatchEvent(new PopStateEvent('popstate'));
  // Second shot after React commits its DOM update (catches scroll-restore).
  requestAnimationFrame(() => {
    scrollMainToTop('instant' as ScrollBehavior);
  });
}
