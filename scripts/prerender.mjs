/**
 * Writes each page's server-rendered markup into its built HTML.
 *
 * Every page is a React tree mounted into <div id="root">. Until 2026-11-29 that div
 * shipped empty and was filled by JavaScript, so crawlers that do not run JavaScript
 * (GPTBot, ClaudeBot, PerplexityBot, OAI-SearchBot) read a blank page. Google rendered it;
 * the answer engines did not.
 *
 * Runs after `vite build` (package.json "build"). It SSR-builds each page's own entry
 * module, renders the `page` that module exports, and refuses to write anything if a page
 * renders without exactly one <h1> or with fewer than MIN_WORDS words. A failure exits 1,
 * which fails the Docker build, so a broken prerender never deploys.
 *
 * .dockerignore lets this file (and only this file under scripts/) into the build context.
 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ROOT_PLACEHOLDER = '<div id="root"></div>';
/* Privacy and terms are noindex placeholders of ~74 words; every real page has 300+. */
export const MIN_WORDS = 50;

/**
 * The HTML pages the client build ships, read from vite.config.ts the way the tests read them.
 * @param {string} viteConfig
 * @returns {Array<{ name: string, html: string }>}
 */
export function pageInputs(viteConfig) {
  const inputs = viteConfig.slice(viteConfig.indexOf('rollupOptions'));
  return [...inputs.matchAll(/(\w+):\s*path\.resolve\(__dirname,\s*['"]([^'"]+\.html)['"]\)/g)].map((m) => ({ name: m[1], html: m[2] }));
}

/**
 * The module script a source HTML page loads, e.g. "product/intake/main.tsx".
 * @param {string} html
 */
export function entryOf(html) {
  const src = /<script type="module" src="\/([^"]+)"/.exec(html)?.[1];
  if (!src) throw new Error('page has no module script');
  return src;
}

/**
 * What is wrong with one page's markup; empty means it can ship.
 * @param {string} markup
 * @returns {string[]}
 */
export function problemsWith(markup) {
  const problems = [];
  const headings = (markup.match(/<h1[\s>]/g) ?? []).length;
  if (headings !== 1) problems.push(`${headings} <h1> elements`);
  const words = markup.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  if (words < MIN_WORDS) problems.push(`${words} words`);
  return problems;
}

/**
 * The built HTML with the markup inside its root. A function replacement, so `$&` or `$1`
 * in page copy is inserted as written.
 * @param {string} html
 * @param {string} markup
 */
export function injectRoot(html, markup) {
  const found = html.split(ROOT_PLACEHOLDER).length - 1;
  if (found !== 1) throw new Error(`expected one ${ROOT_PLACEHOLDER}, found ${found}`);
  return html.replace(ROOT_PLACEHOLDER, () => `<div id="root">${markup}</div>`);
}

async function main() {
  const ROOT = process.cwd();
  /* Inside node_modules so the SSR bundle's bare imports (react, react-dom) resolve. */
  const OUT = join(ROOT, 'node_modules/.prerender');
  const pages = pageInputs(readFileSync(join(ROOT, 'vite.config.ts'), 'utf8')).map((p) => ({
    ...p,
    entry: entryOf(readFileSync(join(ROOT, p.html), 'utf8')),
  }));

  const { build } = await import('vite');
  const { default: react } = await import('@vitejs/plugin-react-swc');
  await build({
    /* Standalone: merging vite.config.ts would add its HTML inputs to this SSR build. */
    configFile: false,
    logLevel: 'warn',
    mode: 'production',
    plugins: [react()],
    build: {
      ssr: true,
      outDir: OUT,
      emptyOutDir: true,
      rollupOptions: {
        input: Object.fromEntries(pages.map((p) => [p.name, join(ROOT, p.entry)])),
        output: { entryFileNames: '[name].mjs' },
      },
    },
  });

  const { renderToString } = await import('react-dom/server');
  const rendered = [];
  const failures = [];
  for (const p of pages) {
    const { page } = await import(pathToFileURL(join(OUT, `${p.name}.mjs`)).href);
    if (!page) {
      failures.push(`${p.html}: its entry exports no page`);
      continue;
    }
    const markup = renderToString(page);
    const problems = problemsWith(markup);
    if (problems.length) failures.push(`${p.html}: ${problems.join(', ')}`);
    else rendered.push({ ...p, markup });
  }
  rmSync(OUT, { recursive: true, force: true });

  if (failures.length) {
    console.error(`prerender: refused to write; ${failures.length} page(s) would ship empty or headless:\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }
  for (const p of rendered) {
    const built = join(ROOT, 'build', p.html);
    writeFileSync(built, injectRoot(readFileSync(built, 'utf8'), p.markup));
  }
  console.log(`prerender: wrote ${rendered.length} pages`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
