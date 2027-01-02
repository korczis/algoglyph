// A text that a template left unfilled: the reader sees `{verts(300)}` or `${n}` where the value belongs.
// A formula's braces are not one: `\frac{f(x)}`, `x^{exp(t)}` and `p_{i(k)}` have a letter, `^`, `_` or `}`
// before the brace, and a function of one letter is mathematics. Code between backquotes is quoted, not said.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const CODE = /```[\s\S]*?```|`[^`\n]*`/g;
const PIECE = /\$\{[^{}]*\}|(?<![\\^_}\w])\{[A-Za-z_]\w+\([^(){}]*\)\}/g;

/** The pieces of a text that a template should have filled. */
export const unfilled = (text) => text.replace(CODE, '').match(PIECE) ?? [];

/** Where the site's prose lives: the packages, the catalogue with its Czech, the blog, the docs. */
export const PROSE = ['README.md', 'algorithms', 'catalogue', 'content', 'docs'];

/** Every unfilled piece in the prose under a root, as { file, line, piece }. */
export function unfilledIn(root, places = PROSE) {
  const files = places.filter((p) => existsSync(join(root, p))).flatMap((p) => (statSync(join(root, p)).isDirectory()
    ? readdirSync(join(root, p), { recursive: true }).map((f) => `${p}/${f}`) : [p])).filter((f) => /\.(md|ya?ml)$/.test(f));
  return files.sort().flatMap((file) => {
    const text = readFileSync(join(root, file), 'utf8');
    return [...new Set(unfilled(text))].map((piece) => ({ file, line: text.slice(0, text.indexOf(piece)).split('\n').length, piece }));
  });
}
