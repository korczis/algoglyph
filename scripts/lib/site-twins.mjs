// The built pages of another language beside their English twins (rule project.bilingual-site): the model
// they are written from, and what a page says in the same letters as its twin without a reason. No
// browser: a page's text, its attributes, its head and its JSON-LD are read from the file.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tidy, worded } from '../../src/core/say.ts';
import { texts as htmlTexts } from './html-i18n.mjs';
import { judgeAlike, NAMES_FILE, packageTexts, readNames, readTags, readTexts, TAGS_FILE, TEXTS_DIR } from './say.mjs';
import { localise, readLocale, readUi } from './site-i18n.mjs';

/**
 * The model a page is written from in `locale`: the names and summaries of its catalogue (localise), and
 * each algorithm's cost and tags by the tables the app looks them up in. A static page, its JSON-LD, a
 * paper's keywords and the app's plate say the same words.
 */
export function sayModel(root, locale, model, map) {
  const own = packageTexts(root, locale, model);
  const { texts } = readTexts(root, locale);
  const tags = readTags(readFileSync(join(root, TEXTS_DIR(locale), TAGS_FILE), 'utf8'));
  const to = localise(model, map);
  const say = (id, t) => (typeof t === 'string' ? own[id]?.[tidy(t)] ?? texts.get(tidy(t))?.to ?? t : t);
  return { ...to, entries: to.entries.map((e) => ({ ...e, ...(e.complexity === undefined ? {} : { complexity: say(e.id, e.complexity) }), ...(e.tags ? { tags: e.tags.map((t) => tags.get(t) ?? t) } : {}) })) };
}
/** The page without the elements it marks as English quotations (`<div lang="en">`), with all they hold. */
export function unquoted(html) {
  const open = /<([a-z][a-z0-9]*)\b[^>]*\slang="en"[^>]*>/g;
  let out = '', at = 0;
  for (let m = open.exec(html); m; m = open.exec(html)) {
    if (m[1] === 'html') continue;
    const tags = new RegExp(`<(/?)${m[1]}\\b[^>]*>`, 'g');
    tags.lastIndex = open.lastIndex;
    let depth = 1, end = html.length;
    for (let t = tags.exec(html); t; t = tags.exec(html)) { depth += t[1] ? -1 : 1; if (!depth) { end = tags.lastIndex; break; } }
    out += `${html.slice(at, m.index)}<br>`;
    at = open.lastIndex = end;
  }
  return out + html.slice(at);
}
/**
 * Every text of a built page, for its twin to be held against: what a reader and a search engine meet,
 * the prose of its JSON-LD too. A list of short names is read name by name: one left in English among
 * translated ones is met.
 */
export function pageTexts(page) {
  const html = unquoted(page);
  const out = new Map([...htmlTexts(html)].map(([text, kinds]) => [text, { text, where: [...kinds][0] }]));
  const put = (v, where) => { const text = tidy(v); if (worded(text) && !/^https?:/.test(text) && !out.has(text)) out.set(text, { text, where }); };
  const walk = (x) => { for (const [k, v] of Object.entries(x ?? {})) if (v && typeof v === 'object') walk(v); else if (typeof v === 'string' && /^(name|headline|abstract|description|keywords)$/.test(k)) put(v, 'json-ld'); };
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) walk(JSON.parse(m[1]));
  for (const { text, where } of [...out.values()]) { const parts = text.split(', '); if (parts.length > 1 && parts.every((p) => p.split(' ').length <= 3 && !/[()=≤<>\d]/.test(p))) { out.delete(text); for (const p of parts) put(p, where); } }
  return [...out.values()];
}
/** What may read the same in both languages: { same, names }, each with its reason in the tables. */
export function alikeOf(root, locale, model) {
  const list = (f) => { const at = join(root, TEXTS_DIR(locale), f); return existsSync(at) ? readFileSync(at, 'utf8') : ''; };
  const names = readNames(list(NAMES_FILE));
  const map = readLocale(root, locale);
  const titled = [...model.entries.map((e) => [e.id, e]), ...model.nodes.map((n) => [`node:${n.key}`, n]), ...model.labs.map((l) => [`lab:${l.id}`, l]), ...model.facets.map((f) => [`facet:${f.id}`, f])];
  for (const [key, x] of titled) if (map.get(key)?.title === x.title) names.set(x.title, 'a name');
  for (const [tag, words] of readTags(list(TAGS_FILE))) if (tag === words) names.set(tag, 'a tag that keeps its form');
  return { same: [...readTexts(root, locale).same.keys(), ...readUi(root, locale).same], names };
}
/** `pages`: file -> html of both languages. Each text a page of `dir` shares with its twin, once: { file, text, where, pages }. */
export function judgeTwins(pages, dir, alike) {
  const met = new Map();
  let held = 0;
  for (const [file, html] of pages) {
    const twin = file.startsWith(dir) ? pages.get(file.slice(dir.length)) : undefined;
    if (!twin) continue;
    held += 1;
    for (const x of judgeAlike(pageTexts(html), pageTexts(twin), alike)) { const was = met.get(x.text); if (was) was.pages += 1; else met.set(x.text, { ...x, file, pages: 1 }); }
  }
  return { held, met: [...met.values()] };
}
