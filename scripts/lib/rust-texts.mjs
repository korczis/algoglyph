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

/** [file, algorithm's id, its phases] of every kernel that declares one. */
export function rustTexts(root) {
  if (!existsSync(join(root, DIR))) return [];
  return readdirSync(join(root, DIR), { recursive: true }).filter((f) => f.endsWith('.rs')).sort()
    .map((f) => [`${DIR}/${f}`, f.replace(/^.*\//, '').slice(0, -3).replace(/_/g, '-'), phases(readFileSync(join(root, DIR, f), 'utf8'))]).filter(([, , p]) => p.size);
}
