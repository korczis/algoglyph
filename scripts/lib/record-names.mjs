// The repository's own records a text names: its ADRs and its project rules, read from the tracked tree
// (git ls-files). Used by the build's names file (./vite-sources.mjs) and the papers (./page-names.mjs).
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['node_modules', 'dist', 'target', '.git', '.ai/local']);

/** The tracked files (git ls-files), else every file outside the build and dependency folders. */
export function trackedFiles(root) {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8').split('\0').filter(Boolean);
  } catch {
    const out = [];
    const walk = (dir) => {
      for (const d of readdirSync(join(root, dir), { withFileTypes: true })) {
        const rel = dir ? `${dir}/${d.name}` : d.name;
        if (SKIP.has(rel) || SKIP.has(d.name)) continue;
        if (d.isDirectory()) walk(rel); else out.push(rel);
      }
    };
    walk('');
    return out;
  }
}

const front = (text) => /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
/** One line of a front matter, as it is written: a title may hold a colon no YAML reader takes. */
export const field = (fm, key) => (new RegExp(`^${key}:\\s*"?(.*?)"?\\s*$`, 'm').exec(fm)?.[1] ?? '');

/** The ADRs and project rules, by what a document calls them, with the file that holds each. */
export function names(root, files = trackedFiles(root)) {
  const read = (f) => readFileSync(join(root, f), 'utf8');
  const adrs = files.filter((f) => /^\.ai\/repo\/adrs\/\d{4}-.*\.md$/.test(f)).map((f) => {
    const fm = front(read(f));
    return { n: /(\d{4})-/.exec(f)[1], title: field(fm, 'title'), path: f };
  });
  const rules = files.filter((f) => /^\.ai\/repo\/rules\/project\/[^/]+\.v\d+\.md$/.test(f)).map((f) => {
    const fm = front(read(f));
    return { id: field(fm, 'id'), title: field(fm, 'title'), path: f };
  }).filter((r) => r.id);
  return { adrs, rules };
}
