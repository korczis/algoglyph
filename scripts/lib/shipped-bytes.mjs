// What an algorithm folder ships to the main thread, derived from the site's own imports (rule
// project.capability-coverage, the matrix's perf column). The site reaches a folder only through
// `import.meta.glob('…algorithms/*/<suffix>')` patterns under src/; this module reads those patterns
// and counts, per folder:
//   - every code module a pattern names (`.ts`, `.js`), with every module it imports from inside
//     the folder, followed transitively (the plate and what the plate pulls in);
//   - every file an eager pattern names (in the initial bundle, e.g. algorithm.toml);
//   - the package source (`.rhai`), which the page runs in its IDE and Try panels.
// Lazy JSON data (contract.json, cases.json) is fetched by other pages, and README, i18n, tests and
// benches are never imported by the site, so none of them counts.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const GLOB = /import\.meta\.glob(?:<[^>]*>)?\(\s*['"]([^'"]*?algorithms\/\*\/([^'"]+))['"]\s*(?:,\s*(\{[^}]*\}))?/g;
const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g;
const CODE = /\.(ts|js|mjs)$/;

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p, out); } else out.push(p);
  }
  return out;
}

/** The site's glob patterns over algorithm folders: { suffix, eager, from }. */
export function folderGlobs(root, srcDir = 'src') {
  const out = [];
  for (const f of walk(join(root, srcDir)).filter((p) => CODE.test(p))) {
    for (const m of readFileSync(f, 'utf8').matchAll(GLOB)) {
      out.push({ suffix: m[2], eager: /eager:\s*true/.test(m[3] ?? ''), from: relative(root, f) });
    }
  }
  return out;
}

/** Which patterns put a file on the main thread: code, eager files and the package source. */
export const ships = (g) => CODE.test(g.suffix) || g.eager || g.suffix.endsWith('.rhai');

function resolveModule(from, spec) {
  const base = resolve(dirname(from), spec);
  return [base, `${base}.ts`, `${base}.js`, join(base, 'index.ts')].find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

/** The files of `folder` (absolute) the site ships to the main thread, sorted, absolute. */
export function shippedFiles(folder, globs) {
  const inFolder = (p) => p.startsWith(folder + '/');
  const seen = new Set();
  const queue = [];
  for (const g of globs.filter(ships)) {
    const p = join(folder, g.suffix);
    if (!existsSync(p) || seen.has(p)) continue;
    seen.add(p);
    if (CODE.test(p)) queue.push(p);
  }
  while (queue.length) {
    const f = queue.shift();
    for (const m of readFileSync(f, 'utf8').matchAll(SPEC)) {
      const p = resolveModule(f, m[1]);
      if (!p || !inFolder(p) || seen.has(p)) continue;
      seen.add(p);
      if (CODE.test(p)) queue.push(p);
    }
  }
  return [...seen].sort();
}

/** The bytes `folder` ships to the main thread. */
export const shippedBytes = (folder, globs) =>
  shippedFiles(folder, globs).reduce((n, p) => n + statSync(p).size, 0);
