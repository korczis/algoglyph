// The site's second language (rule project.bilingual-site): the Czech of everything the catalogue
// names (entries, taxonomy nodes, labs, facets, figure collections), kept beside the catalogue in
// catalogue/i18n/<locale>/*.yaml and keyed by id, never by position. English is the pivot: each
// translation pins the fingerprint of the English it translates (`of`), so a changed English text
// makes it stale and the gate (scripts/site-i18n.mjs) refuses it. The documents of an algorithm's
// own package are the older rule's (scripts/lib/i18n.mjs); where a package has a Czech title, the
// catalogue uses the same one. Pure over a repository root and a model, so the self-test plants
// each defect in memory.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { fp } from './i18n.mjs';

export const LOCALES = ['en', 'cs'];
export const PIVOT = 'en';
/** Where each locale's pages live on the site: the pivot at the root, every other in its folder. */
export const LOCALE_DIR = { en: '', cs: 'cs/' };
export const OG_LOCALE = { en: 'en_US', cs: 'cs_CZ' };
export const DIR = 'catalogue/i18n';
/** The page's own texts, keyed by the English (scripts/lib/html-i18n.mjs), beside the catalogue's units. */
export const UI_FILE = 'ui.yaml';

/** Every defect class of the catalogue's translations; the self-test plants each one. */
export const CODES = ['bad-file', 'missing', 'orphan', 'duplicate', 'incomplete', 'untranslated', 'stale', 'title-differs'];

export const format = (e) => `[${e.code}] ${e.where}: ${e.message}`;
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** The fingerprint a translation pins: the English title and summary together. */
export const fingerprint = (x) => fp(`${norm(x.title)}\n${norm(x.summary)}`);

/** Everything the catalogue names, as [key, { title, summary }]: an entry by its id, the rest prefixed. */
export function units(model) {
  return [
    ...model.entries.map((e) => [e.id, e]),
    ...model.nodes.map((n) => [`node:${n.key}`, n]),
    ...model.labs.map((l) => [`lab:${l.id}`, l]),
    ...model.facets.map((f) => [`facet:${f.id}`, f]),
    ...model.collections.map((c) => [`collection:${c.id}`, c]),
  ];
}

/** The translations of a locale: Map key -> { title, summary, of, same, file }. */
export function readLocale(root, locale, out = []) {
  const map = new Map();
  const dir = join(root, DIR, locale);
  for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith('.yaml') && x !== UI_FILE).sort() : []) {
    const file = `${DIR}/${locale}/${f}`;
    let doc;
    try { doc = parseYaml(readFileSync(join(root, file), 'utf8')); } catch (e) {
      out.push({ code: 'bad-file', where: file, message: e.message.split('\n')[0] });
      continue;
    }
    if (doc?.schema !== 'algoglyph.site-i18n/v1' || doc.locale !== locale || typeof doc.units !== 'object' || !doc.provenance?.authored_by) {
      out.push({ code: 'bad-file', where: file, message: 'needs schema algoglyph.site-i18n/v1, its folder as locale, provenance.authored_by and units' });
      continue;
    }
    for (const [key, u] of Object.entries(doc.units ?? {})) {
      if (map.has(key)) out.push({ code: 'duplicate', where: file, message: `${key} is already in ${map.get(key).file}` });
      else map.set(key, { ...u, file });
    }
  }
  return map;
}

/** The Czech title of an algorithm's own document, when its package has one. */
export function packageTitle(root, locale, id) {
  const p = join(root, 'algorithms', id, 'i18n', `${locale}.md`);
  if (!existsSync(p)) return null;
  return norm(/^## title\s*\n+([\s\S]*?)(?=\n## |(?![\s\S]))/m.exec(readFileSync(p, 'utf8'))?.[1]) || null;
}

/** The findings of a locale's translations against the model. `titleOf(id)`: a package's own title. */
export function judge(model, map, { titleOf = () => null, out = [] } = {}) {
  const want = new Map(units(model));
  for (const [key, en] of want) {
    const t = map.get(key);
    if (!t) { out.push({ code: 'missing', where: DIR, message: `${key} ("${en.title}") has no translation` }); continue; }
    if (!norm(t.title) || (norm(en.summary) && !norm(t.summary))) { out.push({ code: 'incomplete', where: t.file, message: `${key} needs a title and a summary` }); continue; }
    if (norm(en.summary) && norm(t.summary) === norm(en.summary) && !t.same) out.push({ code: 'untranslated', where: t.file, message: `${key}: the summary is the English text` });
    if (t.of !== fingerprint(en)) out.push({ code: 'stale', where: t.file, message: `${key}: the English changed after this translation (of: ${t.of ?? 'missing'}, now ${fingerprint(en)})` });
    const own = titleOf(key);
    if (own && own !== norm(t.title)) out.push({ code: 'title-differs', where: t.file, message: `${key} is "${norm(t.title)}" here and "${own}" in its package's document` });
  }
  for (const [key, t] of map) if (!want.has(key)) out.push({ code: 'orphan', where: t.file, message: `${key} names nothing in the catalogue` });
  return out;
}

/** The model in a locale: the same shape, its titles and summaries replaced where a translation exists. */
export function localise(model, map) {
  const put = (prefix, id) => (x) => {
    const t = map.get(prefix + x[id]);
    return t ? { ...x, title: norm(t.title), ...(x.summary === undefined ? {} : { summary: norm(t.summary) || x.summary }) } : x;
  };
  return { ...model, entries: model.entries.map(put('', 'id')), nodes: model.nodes.map(put('node:', 'key')),
    labs: model.labs.map(put('lab:', 'id')), facets: model.facets.map(put('facet:', 'id')), collections: model.collections.map(put('collection:', 'id')) };
}

/** The titles and summaries alone, as the app's Czech chunk ships them. */
export const overlay = (map) => Object.fromEntries([...map].map(([k, t]) => [k, [norm(t.title), norm(t.summary)]]));

/** The page's texts in a locale: { texts: { English: translation }, same: [English] }. */
export function readUi(root, locale) {
  const doc = parseYaml(readFileSync(join(root, DIR, locale, UI_FILE), 'utf8'));
  if (doc?.schema !== 'algoglyph.ui-i18n/v1' || doc.locale !== locale) throw new Error(`${DIR}/${locale}/${UI_FILE}: needs schema algoglyph.ui-i18n/v1 and locale ${locale}`);
  return { texts: doc.texts ?? {}, same: doc.same ?? [] };
}
