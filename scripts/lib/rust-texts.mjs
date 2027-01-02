// The texts a Rust kernel tells a reader: the phase it says it has reached, `t.phase("merge")` or
// `t.phase(&format!("gap {gap}"))`, which the plate shows as its Phase readout. A value the code fills
// in is a hole, as in a text TypeScript declares (scripts/lib/say.mjs). Tests declare nothing.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tidy } from '../../src/core/say.ts';

const DIR = 'crates/algoglyph-kernels/src/sorting';

/** The phases a Rust source declares, `{gap}` and `{}` written as numbered holes. */
export function phases(source) {
  const s = source.split('#[cfg(test)]')[0];
  const out = new Set();
  for (const m of s.matchAll(/\.phase\(/g)) {
    let i = m.index + m[0].length;
    const from = i;
    for (let depth = 1, quoted = false; depth && i < s.length; i++) {
      if (quoted) { if (s[i] === '\\') i++; else quoted = s[i] !== '"'; } else if (s[i] === '"') quoted = true; else if (s[i] === '(') depth++; else if (s[i] === ')') depth--;
    }
    for (const [, text] of s.slice(from, i - 1).matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
      let n = 0;
      out.add(tidy(text.replace(/\\\n\s*/g, '').replace(/\{[^{}]*\}/g, () => `{${n++}}`)));
    }
  }
  return out;
}

/** [file, algorithm's id, its phases and those of the modules it calls] of every kernel that has one: wikisort runs the block merge sort's. */
export function rustTexts(root) {
  if (!existsSync(join(root, DIR))) return [];
  const stem = (f) => f.replace(/^.*\//, '').slice(0, -3);
  const files = readdirSync(join(root, DIR), { recursive: true }).filter((f) => f.endsWith('.rs')).sort();
  // a module is known by its name; a second file of the same name keeps its path
  const at = new Map(files.map((f, i) => [files.findIndex((g) => stem(g) === stem(f)) === i ? stem(f) : f, { file: f, code: readFileSync(join(root, DIR, f), 'utf8').split('#[cfg(test)]')[0] }]));
  const reach = (name) => { const seen = new Set([name]); for (const n of seen) for (const [, m] of at.get(n).code.matchAll(/\bsuper::(\w+)::/g)) if (at.has(m)) seen.add(m); return [...seen]; };
  return [...at].map(([name, { file }]) => [`${DIR}/${file}`, stem(`/${file}`).replace(/_/g, '-'), new Set(reach(name).flatMap((n) => [...phases(at.get(n).code)]))]).filter(([, , p]) => p.size);
}
