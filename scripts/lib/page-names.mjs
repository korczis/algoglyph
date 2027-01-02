// The names a paper or a post links (korczis/algoglyph#55): those the IDE's documents link
// (src/ide/links.ts nameIndex, ADR 0019) and, since a static page says a plate's name inside a
// sentence, the forms of it that can mean nothing else: a name of several words with its first letter
// small, its English plural, and its Czech cases by the closed endings below. A name of one word
// ("Bridges", "Most") is found only as it is written, unless it is a coined one (quicksort, quick-find).
// An ending that makes no Czech word matches no text; a form shared by several plates is dropped. Pure but for the repository's own lists of ADRs and rules.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { names as adrsAndRules } from './record-names.mjs';

const { linker, nameIndex } = await import('../../src/ide/links.ts');

/** Case endings by gender: [what the nominative ends in, what the other cases put there]. */
const ADJ = {
  m: [[/ý$/, ['ého', 'ému', 'ém', 'ým']], [/í$/, ['ího', 'ímu', 'ím']], [/ův$/, ['ova', 'ovu', 'ově', 'ovým']]],
  n: [[/é$/, ['ého', 'ému', 'ém', 'ým']], [/í$/, ['ího', 'ímu', 'ím']], [/ovo$/, ['ova', 'ovu', 'ově', 'ovým']]],
  f: [[/á$/, ['é', 'ou']], [/í$/, ['í']], [/ova$/, ['ovy', 'ově', 'ovu', 'ovou']]],
};
const NOUN = {
  m: [[/us$/, ['u', 'em']], [/$/, ['u', 'em']]],
  n: [[/í$/, ['í', 'ím']], [/o$/, ['a', 'u', 'em']]],
  f: [[/a$/, ['y', 'ě', 'u', 'ou']], [/e$/, ['i', 'í']], [/ost$/, ['osti', 'ostí']]],
};
const gender = (noun) => (/[ío]$/.test(noun) ? 'n' : /(?:[ae]|ost)$/.test(noun) ? 'f' : 'm');
const ending = (word, table) => {
  const row = table.find(([re]) => re.test(word));
  return row ? row[1].map((e) => word.replace(row[0], e)) : [];
};
const LETTERS = /^[\p{L}-]+$/u;

/** The Czech cases of a name made of adjectives and their noun, or opened by a verbal noun (Řazení haldou). */
export function czechCases(title) {
  const words = title.split(' ');
  const out = [];
  // the verbal noun alone changes, what it governs stays
  if (words.length > 1 && /[eá]ní$/.test(words[0])) out.push([`${words[0]}m`, ...words.slice(1)].join(' '));
  const noun = words.at(-1);
  if (words.length < 2 || !LETTERS.test(noun)) return out;
  const g = gender(noun);
  // Floydův–Warshallův: each part of a name takes the ending
  const adjectives = words.slice(0, -1).map((w) => w.split('–').map((part) => ending(part, ADJ[g])));
  if (adjectives.some((parts) => parts.some((x) => !x.length))) return out;
  for (const n of [noun, ...ending(noun, NOUN[g])]) {
    for (let i = 0; i < 4; i++) out.push([...adjectives.map((parts) => parts.map((x) => x[Math.min(i, x.length - 1)]).join('–')), n].join(' '));
  }
  return out;
}

const small = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Every form of a plate's name that is certain to be that name, the name itself left out. */
export function formsOf(title, lang) {
  const one = !title.includes(' ');
  const coined = one && /.sort$|^\p{Ll}?\p{L}{3,}-\p{L}/u.test(title);
  const out = [];
  if (lang === 'cs') out.push(...(coined ? ['u', 'em'].map((e) => title + e) : czechCases(title)));
  if (lang === 'en' && !one && /[a-rt-z]$/.test(title)) out.push(`${title}s`);
  if (!one || coined) out.push(...[title, ...out].map(small));
  return [...new Set(out)].filter((f) => f !== title);
}

/** A text's own words in a link's title; the plate's title is its summary, already in the page's language. */
const TITLE = {
  en: null,
  cs: { tool: 'Nástroj MCP', adr: 'Architektonické rozhodnutí, anglicky', rule: 'Pravidlo projektu, anglicky' },
};

/**
 * The names of the pages in `lang`: the titles of that language, the English ones a Czech text says too,
 * and the forms of both. `models`: the catalogue's model in each language, the page's first.
 */
export function namesIn(lang, models, sources) {
  const index = models.map((m) => nameIndex({ ...sources, entries: m.entries }));
  const own = new Map();
  for (const n of index.flat()) if (!own.has(n.text)) own.set(n.text, { ...n, title: TITLE[lang]?.[n.kind] ?? index[0].find((x) => x.href === n.href).title });
  const forms = new Map();
  models.forEach((m, i) => {
    for (const e of m.entries.filter((x) => x.status === 'live')) {
      // a Czech text gives an English name Czech endings (quicksortu), not an English plural
      for (const text of new Set([...formsOf(e.title, lang), ...(i ? formsOf(e.title, 'en') : [])])) {
        const was = forms.get(text);
        const href = `#/p/${e.id}`;
        if (!own.has(text)) forms.set(text, was !== undefined && was?.href !== href ? null : { ...own.get(e.title), text, href });
      }
    }
  });
  return [...own.values(), ...[...forms.values()].filter(Boolean)];
}

/** What the lists of a repository hold besides its plates: its MCP tools, its ADRs and its rules. */
export const recordsOf = (root) => ({
  ...adrsAndRules(root),
  tools: JSON.parse(readFileSync(join(root, 'public/capabilities.json'), 'utf8')).capabilities.map((c) => c.id.replaceAll('.', '_')),
});

/** The names whose every letter stands in a text, by the word each opens with: a page holds few of thousands. */
function present(names) {
  const first = new Map();
  const WORD = /[\p{L}\p{N}]+/gu;
  for (const n of names) {
    const [w] = n.text.match(WORD) ?? [];
    if (w) first.set(w, [...(first.get(w) ?? []), n]);
  }
  return (text) => [...new Set(text.match(WORD) ?? [])].flatMap((w) => first.get(w) ?? []).filter((n) => text.includes(n.text));
}

/** An address inside the site, a route (`#/p/heapsort`) or a page (`./docs/adr/0019/`), from a page whose app lies at `app`. */
export const fromApp = (app, href) => (/^#|^\.\//.test(href) ? app + href.replace(/^\.\//, '') : href);

/**
 * The linkers of a page's blocks. `byLang`: the names in each language; the app of a page lies at `app`,
 * since a static page lies below the site's root. A block is handed over whole (`block`), then linked text
 * by text, each name once; `self` is the page's own plate.
 */
export function pageNames(byLang) {
  const find = Object.fromEntries(Object.entries(byLang).map(([lang, names]) => [lang, present(names)]));
  return (lang, app, self) => (block) => linker(
    find[lang](block).map((n) => ({ ...n, href: fromApp(app, n.href) })),
    { self: self ? fromApp(app, self) : undefined },
  );
}
