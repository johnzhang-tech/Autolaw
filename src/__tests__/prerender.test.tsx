// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import { ROOT_PLACEHOLDER, entryOf, injectRoot, pageInputs, problemsWith } from '../../scripts/prerender.mjs';

/*
 * Node, not jsdom: this is the environment the build renders in. A page that reaches for
 * window, document or storage while rendering fails here exactly as it would fail the build.
 */
const ROOT = process.cwd();
const config = readFileSync(join(ROOT, 'vite.config.ts'), 'utf8');
const pages = pageInputs(config).map((p) => ({ ...p, entry: entryOf(readFileSync(join(ROOT, p.html), 'utf8')) }));

describe('prerender helpers', () => {
  it('reads the shipped pages out of vite.config.ts', () => {
    expect(pages.length).toBeGreaterThan(20);
    expect(pages).toContainEqual({ name: 'productIntake', html: 'product/intake/index.html', entry: 'product/intake/main.tsx' });
    expect(pages).toContainEqual({ name: 'main', html: 'index.html', entry: 'src/main.tsx' });
  });

  /* Markup is inserted literally: `$&` in copy must not become the matched placeholder. */
  it('fills the root once and keeps the markup literal', () => {
    expect(injectRoot(`<body>${ROOT_PLACEHOLDER}</body>`, '<h1>$& $1</h1>')).toBe('<body><div id="root"><h1>$& $1</h1></div></body>');
  });

  it('refuses a page whose root is missing or repeated', () => {
    expect(() => injectRoot('<body></body>', 'x')).toThrow(/found 0/);
    expect(() => injectRoot(ROOT_PLACEHOLDER + ROOT_PLACEHOLDER, 'x')).toThrow(/found 2/);
  });

  /* The failure this whole change exists to prevent: a page a crawler finds empty. */
  it('refuses markup a crawler would find empty or headless', () => {
    expect(problemsWith('<div></div>')).toEqual(['0 <h1> elements', '0 words']);
    expect(problemsWith(`<h1>a</h1><h1>b</h1><p>${'word '.repeat(60)}</p>`)).toEqual(['2 <h1> elements']);
    expect(problemsWith(`<h1>Title</h1><p>${'word '.repeat(60)}</p>`)).toEqual([]);
  });
});

describe('every page the build ships', () => {
  it.each(pages)('$html renders on the server with its text and one h1', async ({ entry }) => {
    const { page } = await import(/* @vite-ignore */ join(ROOT, entry));
    expect(page, `${entry} exports no page`).toBeDefined();
    expect(problemsWith(renderToString(page))).toEqual([]);
  });
});
