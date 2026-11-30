import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';

const start = vi.hoisted(() => vi.fn());
vi.mock('../measure', () => ({ startPageAnalytics: (...args: unknown[]) => start(...args) }));

import { mountPage } from '../mount';

afterEach(() => {
  document.body.innerHTML = '';
  start.mockReset();
});

describe('mountPage', () => {
  /* The page view is what every funnel starts from, so a page that mounts must also count. */
  it('starts analytics with the page view and renders an empty root', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    await act(async () => mountPage(<h1>Hello</h1>, 'pricing_viewed'));
    expect(start).toHaveBeenCalledWith('pricing_viewed');
    expect(document.querySelector('h1')?.textContent).toBe('Hello');
  });

  /*
   * The prerendered HTML is the page. Adopting it (the same DOM node survives) is what
   * hydration means; redrawing it would throw away what the build produced.
   */
  it('adopts prerendered markup instead of replacing it', async () => {
    document.body.innerHTML = '<div id="root"><h1>Hello</h1></div>';
    const prerendered = document.querySelector('h1');
    await act(async () => mountPage(<h1>Hello</h1>));
    expect(document.querySelector('h1')).toBe(prerendered);
  });
});
