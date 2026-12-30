export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Scroll an element into view while respecting the user's motion preference. */
export function scrollElementIntoView(
  element: Element | null | undefined,
  block: ScrollLogicalPosition = 'start',
): void {
  element?.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block,
  });
}

/** Scroll to the top of the page without an animated transition. */
export function jumpToTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
}
