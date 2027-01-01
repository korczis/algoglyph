// The words one plate's page shows, so a page in another language loads its own and not its wing's
// (rule project.bilingual-site: a phone pays for what it reads). Nothing is listed by hand. A text
// belongs to an algorithm when
//   - a module of its plate declares it, or a module that one imports (followed to the end);
//   - a module of its own holds it as a string, though the reader cannot tell that it is shown;
//   - its catalogue entry says it: prose, claims, tags, controls, and a list the page joins;
//   - the Rust kernel it plays reaches it as a phase (catalogue/sorting-sidecar.yaml names the kernel).
// What the engines and the shared modules say is the `plates` table, one for every plate. A text of a
// wing that none of this claims (a form put together at run time) goes to every plate of the wing.
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { areasOf, tidy } from '../../src/core/say.ts';
import { rustTexts } from './rust-texts.mjs';
import { areaFile, entryProse, ownerOf, sources } from './say.mjs';

/** file -> every file it reaches by relative imports, itself included. */
export function reaches(files) {
  const at = (from, spec) => { const p = normalize(join(dirname(from), spec)); return [p, `${p}.ts`, `${p}/index.ts`].find((x) => files.has(x)); };
  const next = new Map([...files].map(([f, source]) => [f, [...source.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].map((m) => at(f, m[1])).filter(Boolean)]));
  return (start) => { const seen = new Set(start); for (const f of seen) for (const d of next.get(f) ?? []) seen.add(d); return seen; };
}

const strings = (x, out = new Set()) => {
  if (typeof x === 'string') out.add(tidy(x));
  else if (x && typeof x === 'object') for (const y of Object.values(x)) strings(y, out);
  return out;
};

/**
 * English -> the ids of the algorithms whose page shows it; `want` is catalogueTexts(root). `code` takes
 * the same for the texts that their modules and kernels say, without the prose about them: what a lab shows.
 */
export function owners(root, model, want, code = new Map()) {
  const of = new Map();
  const add = (map, key, id) => (map.get(key) ?? map.set(key, new Set()).get(key)).add(id);
  const own = (key, id) => add(of, key, id);
  const says = (key, id) => { own(key, id); add(code, key, id); };
  const files = new Map(sources(root).map((f) => [f, readFileSync(join(root, f), 'utf8')]));
  const reach = reaches(files);
  const mine = new Map();
  for (const f of files.keys()) { const id = ownerOf(f); if (id) mine.set(id, [...(mine.get(id) ?? []), f]); }
  const declared = new Map();
  for (const [key, { files: at }] of want) for (const f of at) declared.set(f, [...(declared.get(f) ?? []), key]);
  const held = [];
  const read = new Map();
  const literals = (f) => read.get(f) ?? read.set(f, new Set([...files.get(f).matchAll(/'([^'\\\n]{2,60})'/g)].map((m) => m[1]))).get(f);
  const tags = new Set(model.entries.flatMap((e) => e.tags ?? []));
  for (const e of model.entries) {
    // `string` is a tag of one algorithm and a type in the contract of another
    for (const t of strings(e)) if (!tags.has(t) || e.tags?.includes(t)) own(t, e.id);
    for (const list of Object.values(entryProse(e))) for (const t of [...list, list.join(' ')]) own(t, e.id);
    for (const f of reach(mine.get(e.id) ?? [])) {
      for (const key of declared.get(f) ?? []) says(key, e.id);
      if (/^(?:algorithms|src\/kernels)\//.test(f)) for (const t of literals(f)) held.push([t, e.id]);
    }
  }
  const plays = new Map();
  for (const [id, s] of Object.entries(model.sidecar ?? {})) plays.set(s.kernel, [...(plays.get(s.kernel) ?? []), id]);
  for (const [, kernel, said] of rustTexts(root)) for (const id of [kernel, ...(plays.get(kernel) ?? [])]) for (const key of said) says(key, id);
  // last, when it is known what is claimed at all: a text nobody claims goes to the whole wing
  for (const [t, id] of held) if (want.has(t) || of.has(t)) says(t, id);
  return of;
}

/** id -> { English: translation }: each algorithm's part of its wing's table, and what its package says; one for every entry, so a page asks without a list of them. */
export function plateTables(model, areas, of, packages = {}) {
  const out = Object.fromEntries(model.entries.map((e) => [e.id, {}]));
  const put = (id, key, to) => { (out[id] ??= {})[key] ??= to; };
  const claims = (key) => of.get(key) ?? of.get(key.replace(/@[^@\s]+$/, '')) ?? []; // "Keys@input" is a text with its context
  const ids = new Map();
  for (const e of model.entries) { const w = e.taxonomy.split('/')[0]; ids.set(w, [...(ids.get(w) ?? []), e]); }
  for (const [wing, entries] of ids) {
    const live = entries.filter((e) => e.status === 'live').map((e) => e.id);
    for (const [key, to] of Object.entries(areas[wing] ?? {})) {
      const here = [...claims(key)].filter((id) => entries.some((e) => e.id === id));
      for (const id of here.length ? here : live) put(id, key, to);
    }
  }
  // an algorithm shows a module of another wing's too
  for (const wing of ids.keys()) for (const [key, to] of Object.entries(areas[wing] ?? {})) for (const id of claims(key)) if (model.entries.some((e) => e.id === id)) put(id, key, to);
  for (const [id, texts] of Object.entries(packages)) out[id] = { ...out[id], ...texts };
  return out;
}

/**
 * lab -> { English: translation }: what the algorithms a lab runs side by side say, and what no algorithm of their
 * wings claims. Their prose stays on their pages.
 */
export function labTables(model, areas, of, code) {
  const wing = new Map(model.entries.map((e) => [e.id, e.taxonomy.split('/')[0]]));
  const bare = (key) => key.replace(/@[^@\s]+$/, '');
  return Object.fromEntries(model.labs.map((l) => {
    const here = new Set(l.entries.map((id) => wing.get(id)));
    const out = {};
    for (const [w, texts] of Object.entries(areas)) for (const [key, to] of Object.entries(texts)) {
      const said = code.get(key) ?? code.get(bare(key));
      if (said ? l.entries.some((id) => said.has(id)) : here.has(w) && !of.has(key) && !of.has(bare(key))) out[key] ??= to;
    }
    return [l.id, out];
  }));
}

/**
 * What one plate's page may load in words, compressed. Measured 2026-12-31 over every algorithm, planned
 * ones too: 38.9 kB for the two tables every page loads (`plates`, `ide`), 38.9 kB the median page,
 * 66.7 kB the heaviest (two-slit-amplitudes). The limit is the heaviest and a tenth, so a page may gain a few
 * paragraphs; a table that takes in a neighbour's words, or a wing's (62 to 664 kB before), is refused.
 */
export const PLATE_TEXTS_MAX = 73_000;
const gz = (s) => gzipSync(s).length;
/** id -> the bytes, compressed, of every table its plate's page loads (src/core/say.ts areasOf). */
export function plateWeights(files, locale) {
  const dir = `${locale}/texts/`;
  const ids = [...files.keys()].filter((f) => f.startsWith(`${dir}p/`)).map((f) => f.slice(dir.length + 2, -5));
  const weight = new Map([...files].filter(([f]) => f.startsWith(dir)).map(([f, s]) => [f, gz(s)]));
  return new Map(ids.map((id) => [id, areasOf('plate', false, id).reduce((n, a) => n + (weight.get(areaFile(locale, a)) ?? 0), 0)]));
}
/** The plates whose tables weigh more than `limit`, the heaviest first. */
export const heavyPlates = (files, locale, limit) => [...plateWeights(files, locale)].filter(([, n]) => n > limit).sort((a, b) => b[1] - a[1]);
