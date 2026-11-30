import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactNode } from 'react';
import { act } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { entryOf, pageInputs } from '../../scripts/prerender.mjs';
import { PRACTICE_STORAGE_KEY } from '../practice/PracticeContext';

/* Importing an entry must not start it: here the test plays the browser. */
vi.mock('../mount', () => ({ mountPage: () => {} }));

const ROOT = process.cwd();
const pages = pageInputs(readFileSync(join(ROOT, 'vite.config.ts'), 'utf8')).map((p) => ({
  ...p,
  entry: entryOf(readFileSync(join(ROOT, p.html), 'utf8')),
}));

/*
 * The prerendered HTML is rendered before any visitor exists; `between` is what changes
 * before the visitor's browser hydrates it. A mismatch makes React throw the HTML away and
 * redraw the page, which these tests catch through onRecoverableError.
 */
async function hydrate(page: ReactNode, between: () => void = () => {}) {
  const container = document.createElement('div');
  container.innerHTML = renderToString(page);
  document.body.appendChild(container);
  between();
  const errors: string[] = [];
  let root: Root | undefined;
  await act(async () => {
    root = hydrateRoot(container, page, { onRecoverableError: (error) => errors.push(String((error as Error)?.message ?? error)) });
  });
  return { errors, unmount: () => act(() => root?.unmount()) };
}

afterEach(() => {
  window.sessionStorage.clear();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('hydration', () => {
  it.each(pages)('$html adopts its own prerendered markup', async ({ entry }) => {
    const { page } = await import(/* @vite-ignore */ join(ROOT, entry));
    const { errors, unmount } = await hydrate(page);
    unmount();
    expect(errors).toEqual([]);
  });

  it('adopts the home page for a visitor who chose WC earlier in the session', async () => {
    const { page } = await import('../main');
    const { errors, unmount } = await hydrate(page, () => window.sessionStorage.setItem(PRACTICE_STORAGE_KEY, 'WC'));
    unmount();
    expect(errors).toEqual([]);
  });

  /* The footer's year is the build's in the HTML and the visitor's once the page runs. */
  it('adopts a page built last year', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
    const { page } = await import('../pages/about/main');
    const { errors, unmount } = await hydrate(page, () => vi.setSystemTime(new Date('2027-06-01T12:00:00Z')));
    unmount();
    expect(errors).toEqual([]);
  });
});
