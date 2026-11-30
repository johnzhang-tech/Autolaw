import type { ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { startPageAnalytics, type AnalyticsEvent } from './measure';

/**
 * How every page starts in the browser.
 *
 * The build prerenders each page (scripts/prerender.mjs), so the HTML a visitor or a crawler
 * receives already holds the page, and React adopts that markup with hydrateRoot instead of
 * drawing it again. The Vite dev server serves the unrendered shell, and an empty root is
 * rendered from scratch, as every page was before prerendering.
 *
 * With no document (the build importing this entry to prerender it), it does nothing. That
 * is what lets one entry module serve both.
 */
export function mountPage(page: ReactNode, view?: AnalyticsEvent): void {
  if (typeof document === 'undefined') return;
  startPageAnalytics(view);
  const root = document.getElementById('root')!;
  if (root.hasChildNodes()) hydrateRoot(root, page);
  else createRoot(root).render(page);
}
