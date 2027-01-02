// The texts TypeScript declares and their translations (rule project.bilingual-site, ADR 0057). The
// code says a text in English where it is declared and src/core/say.ts translates it where it is
// shown, so the build must know what is declared: this module reads it from the syntax tree, never
// by a pattern over lines. A value the code fills in is a hole, `{0}`; a hole that chooses between
// two words ("step", "steps") gives two texts, so a sentence is never put together from pieces.
// Translations: catalogue/i18n/<locale>/texts/<any>.yaml, keyed by the English. Which file of the
// site a text ships in follows from where the code declares it (`areaOf`), never from the yaml file.
// Not read: what an Error says (scripts/site-i18n-browser.mjs meets it where a page shows it).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync } from 'vite';
import { parse as parseYaml } from 'yaml';
import { PROPERTIES } from '../../src/contract/registry.mjs';
import { fp, parseLocale } from './i18n.mjs';
import { lostFigures, tightPercents } from './kept-figures.mjs';
import { reached } from './reached.mjs';
import { rustTexts } from './rust-texts.mjs';
import { english, Say, tidy, worded } from '../../src/core/say.ts';

export const TEXTS_DIR = (locale) => `catalogue/i18n/${locale}/texts`;
export const OWED_FILE = 'owed.txt';
/** The site's file of an area's texts; `shared` rides with the catalogue's overlay instead. */
export const areaFile = (locale, area) => `${locale}/texts/${area}.json`;

/** Properties whose string is shown to a reader, also when it is a single word. */
const SHOWN = new Set(['label', 'title', 'hint', 'name', 'aria-label', 'aria-description', 'aria-roledescription', 'alt', 'placeholder',
  'summary', 'note', 'detail', 'caption', 'prompt', 'xLabel', 'yLabel', 'text', 'why', 'reason', 'heading', 'description']);
/** Properties and calls whose string is for the machine. */
const MACHINE = new Set(['class', 'className', 'style', 'cssText', 'extraCssText', 'd', 'viewBox', 'font', 'transform', 'accept', 'rel', 'href', 'src', 'signature', 'code', 'example', 'sql', 'fragmentShader', 'vertexShader', 'content', 'pattern']);
const MACHINE_CALLS = /^(querySelector(All)?|closest|matches|log|warn|error|debug|importScripts|RegExp|fetch|readInReach|getItem|setItem|test|exec|match|replace(All)?|split|join|startsWith|endsWith|includes|indexOf|localeCompare|createElement|addEventListener|getContext|createShader|matchMedia|getPropertyValue|setProperty|.*Error)$/;
/** Tailwind classes, paths and code: strings with spaces that are no sentence. */
const CODE = /\[(?:role|contenteditable)=|^(?=\S+-)(?:(?:(?:fill|stroke|text|bg|border)-(?:none|gray|heading|body(?:-subtle|-strong|-muted)?|(?:neutral|default)-[a-z-]+)|border|sentence|\{\d\})(?:\s+|$))+$|\bclass="|^(?:btn|field)\S*(?: (?:btn|field)-\S+)+$|^(?:(?:flex|grid|block|hidden|absolute|relative|fixed|sticky|static|truncate|uppercase|underline|italic)(?:\s+|$))+$|(?:^|\s)(?:inline-flex|sr-only|rounded(?:-\S+)?|(?:dark|hover|focus|sm|md|lg|xl|group-\w+|disabled):\S+|-?(?:p|m|w|h|z|text|bg|border|gap|px|py|pt|pb|pl|pr|mt|mb|ml|mr|mx|my|min-w|max-w|min-h|max-h|items|justify|overflow|font|leading|tracking|shrink|grow|whitespace|pointer-events|inset|top|left|right|bottom|space-[xy]|divide|opacity|cursor|select|object|self|grid-cols|col-span)-(?:\d[\w./]*|\[[^\]]+\]|px|full|auto|none|xs|sm|md|lg|xl|center|start|end|between|stretch|baseline|hidden|scroll|nowrap|pre|mono|sans|medium|semibold|bold|tight|snug|relaxed|wide|screen|pointer|cover|contain|left|right|default|[a-z]+-\d{2,3}(?:\/\d+)?|x-auto|y-auto))(?:\s|$)|[{};]\s*\n|=>|^\s*(?:let|const|fn|SELECT|precision|uniform)\s|^\w+\(\S*\)$|[=({,]\s*$.*=|\b\w+-width=|marker-end=|data-\w+=|\$\{|===|&&|\breturn \w+;|^(?!\p{Lu}\p{Ll}+\.$)[\w./-]+$(?<=[/_.].*)/u;

const text = (n) => (n?.type === 'Literal' && typeof n.value === 'string' ? n.value : null);
const strip = (n) => (n && /^(TSAsExpression|TSNonNullExpression|ParenthesizedExpression|TSSatisfiesExpression)$/.test(n.type) ? strip(n.expression) : n);

/** The words a control's own value may be, where its options say them: set for the file that is read (declared). */
let optionsOf = () => null;

/** What an expression can say: lists of parts, a string or null for a value the code fills in. */
function says(node) {
  const n = strip(node);
  if (!n) return [[null]];
  if (text(n) !== null) return [[text(n)]];
  if (n.type === 'TemplateLiteral') {
    let out = [[]];
    n.quasis.forEach((q, i) => {
      out = out.map((p) => [...p, q.value.cooked ?? '']);
      if (i < n.expressions.length) out = cross(out, choice(n.expressions[i]));
    });
    return out;
  }
  if (n.type === 'BinaryExpression' && n.operator === '+') return cross(says(n.left), says(n.right));
  return [[null]];
}
/** A hole that can only be one of a few words is those words: a choice of the code, or the options of a control. */
function choice(node) {
  const n = strip(node);
  if (n?.type === 'ConditionalExpression') {
    const both = [...choice(n.consequent), ...choice(n.alternate)];
    if (both.every((p) => p.every((x) => x !== null)) && both.length <= 4) return both;
  }
  const options = optionsOf(n);
  if (options) return options.map((v) => [v]);
  return text(n) !== null ? [[text(n)]] : [[null]];
}
const cross = (a, b) => (a.length * b.length > 16 ? a.map((p) => [...p, null]) : a.flatMap((p) => b.map((q) => [...p, ...q])));
/** The key of a list of parts: neighbouring values are one hole. */
function keyOf(parts) {
  let n = 0; let was = false; let out = '';
  for (const p of parts) {
    if (p === '') continue;
    if (p === null) { if (!was) out += `{${n++}}`; was = true; } else { out += p; was = false; }
  }
  return tidy(out);
}
/** Markup written as a string: the texts between its tags and in the attributes a reader is told. */
export function segments(key) {
  if (!/<\/?[a-z][^>]*>|<[a-z]+ /i.test(key)) return [key];
  const said = [...key.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"]*)"/g)].map((m) => m[1]);
  const between = key.replace(/<[^<>]*>?/g, '\n').replace(/^[^\n]*"[^\n]*>/, '').split('\n').filter((x) => !/["<>=]/.test(x));
  return [...said, ...between].map((x) => { let n = 0; return tidy(x.replace(/\{\d+\}/g, () => `{${n++}}`)); }).filter(Boolean);
}
const bare = (key) => tidy(key.replace(/\{\d+\}/g, ' '));

/** Controls whose values are names in every language, so a text may hold them as they are. */
const NAMES_OF = {
  'algorithms/langton-turmites/plate/plate.ts': 'turmite', // a rule is its own code, RL
  'src/kernels/signal/stft-spectrogram.ts': 'window', // a window has its author's name, hann
};
/**
 * The control whose own value an expression is, str(params, 'shape') or a variable that was given one:
 * that value is an identifier of the code, and in a text it stays English whatever the language.
 */
function controlValues(body, file) {
  const from = new Map();
  const of = (node) => {
    const n = strip(node);
    if (n?.type === 'CallExpression' && n.callee.name === 'str') return text(n.arguments[1]) ?? '?';
    return n?.type === 'Identifier' ? from.get(n.name) : undefined;
  };
  const given = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.type === 'VariableDeclarator') given.push([node.id.name, node.init]);
    if (node.type === 'AssignmentExpression') given.push([node.left.name, node.right]);
    for (const k in node) if (k !== 'type') walk(node[k]);
  };
  walk(body);
  for (let was = -1; was !== from.size;) {
    was = from.size;
    for (const [name, value] of given) if (name && of(value)) from.set(name, of(value));
  }
  return (node) => { const c = of(node); return c === NAMES_OF[file] ? undefined : c; };
}
/** The values of each select of a plate, as its options say them: key -> ['box', 'finite']. One that reads them from elsewhere has none. */
function selects(body) {
  const out = new Map();
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.type === 'ObjectExpression') {
      const at = Object.fromEntries(node.properties.map((p) => [p.key?.name, strip(p.value)]));
      if (text(at.kind) === 'select' && at.options?.type === 'ArrayExpression') {
        const values = at.options.elements.map((o) => text(strip(strip(o)?.properties?.find((p) => p.key?.name === 'value')?.value)));
        if (values.every((v) => v !== null)) out.set(text(at.key), values);
      }
    }
    for (const k in node) if (k !== 'type') walk(node[k]);
  };
  walk(body);
  return out;
}
/** The values a text is filled with, through its joined and nested parts. */
function filled(node) {
  const n = strip(node);
  if (n?.type === 'TemplateLiteral') return n.expressions.flatMap(filled);
  if (n?.type === 'BinaryExpression' && n.operator === '+') return [...filled(n.left), ...filled(n.right)];
  if (n?.type === 'ConditionalExpression') return [...filled(n.consequent), ...filled(n.alternate)];
  return [n];
}

/** Where a map's item is read, by name: itself (true), or the places of a pair, ([id, label]) => …. */
const itemsOf = (param) => (param?.type === 'Identifier' ? [[param.name, true]] : param?.type === 'ArrayPattern' ? param.elements.flatMap((x, i) => (x?.type === 'Identifier' ? [[x.name, i]] : [])) : []);

/**
 * The lists a map makes labels of, CRITERIA.map((c) => ({ value: …, label: c })): each word of such a
 * list is shown, alone (true), under the property the label is read from (label: s.name) or at its place in
 * a pair: [['run', 'Run']].map(([id, label]) => h('button', {}, label)). A list is known by its name, or as it stands.
 */
function labelLists(body) {
  const lists = new Map();
  const shownOf = (node, item, put) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const x of node) shownOf(x, item, put); return; }
    // a completion of the editor is code
    if (node.type === 'ObjectExpression' && node.properties.some((p) => p.key?.name === 'type' && /^(keyword|function)$/.test(text(p.value) ?? ''))) return;
    if (node.type === 'Property' && SHOWN.has(node.key.name)) {
      const v = strip(node.value);
      if (v?.type === 'Identifier' && v.name === item) put(true);
      if (v?.type === 'MemberExpression' && !v.computed && v.object.name === item) put(v.property.name);
    }
    if (node.type === 'CallExpression' && node.callee.name === 'h' && node.arguments.slice(2).some((a) => strip(a)?.type === 'Identifier' && strip(a).name === item)) put(true);
    for (const k in node) if (k !== 'type') shownOf(node[k], item, put);
  };
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.type === 'CallExpression' && node.callee.property?.name === 'map') {
      const list = strip(node.callee.object);
      const key = list?.type === 'Identifier' ? list.name : list?.type === 'ArrayExpression' ? list : null;
      if (key) for (const [item, at] of itemsOf(node.arguments[0]?.params?.[0])) shownOf(node.arguments[0].body, item, (p) => lists.set(key, (lists.get(key) ?? new Set()).add(p === true ? at : p)));
    }
    for (const k in node) if (k !== 'type') walk(node[k]);
  };
  walk(body);
  return lists;
}

/**
 * The texts one source file declares. A control's own value in a text is an identifier of the code, so the
 * text is said whole for each option of the control; `raw` receives those whose options cannot be read.
 */
export function declared(source, file = 'x.ts', raw = new Map()) {
  const found = new Set();
  let control = () => undefined;
  let lists = new Map();
  const put = (node, shown) => {
    for (const key of says(node).map(keyOf).flatMap(segments)) {
      const own = bare(key);
      if (!worded(own) || (CODE.test(key) && !(shown && /^[a-z]+$/.test(key))) || // a label 'grid' is a word, a class 'grid' is not shown
        (!shown && !/\p{L}{2,}\S* \S*\p{L}{2,}/u.test(own) && !/\{\d+\} \p{L}{3,}|\p{L}{3,}:? \{\d+\}/u.test(key))) continue;
      if (/^#|^\.{0,2}\/\S+$|^\{"|^#\{|^curl |\bfor \w+ in \w+\[|^\w+(?:_\{\d+\}|\{\d+\}_)\w*$|sans-serif|^\w+\.\w+\(/.test(key)) continue;
      if (/^[a-z]+(?:[-:/._][a-z0-9]+)+$/i.test(own) && !(shown && /^\p{Lu}\p{Ll}*-\p{Ll}+$/u.test(own))) continue; // an id, a file, a data key
      if (/^[\w.-]+\/$|^data-[\w-]+(?: data-[\w-]+)*$/.test(key)) continue; // a folder, attributes of the markup
      found.add(key);
      const c = /\{\d+\}/.test(key) ? filled(node).map(control).find(Boolean) : undefined;
      if (c) raw.set(key, c);
    }
  };
  const bilingual = (n) => n?.type === 'ObjectExpression' && ['en', 'cs'].every((l) => n.properties.some((p) => p.key?.name === l));
  const readouts = new WeakSet();
  const walk = (node, shown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const x of node) walk(x, shown); return; }
    if (node.type === 'ObjectExpression' && node.properties.some((p) => p.key?.name === 'label')) for (const p of node.properties) if (p.key?.name === 'value') readouts.add(p);
    if (/^(Import|Export(All|Named)|TS(Type|Interface|Literal|Union))/.test(node.type) && !node.declaration) return;
    const isText = text(node) !== null || node.type === 'TemplateLiteral' || (node.type === 'BinaryExpression' && node.operator === '+');
    if (isText) {
      put(node, shown);
      const inner = (n) => { const x = strip(n); if (x?.type === 'BinaryExpression' && x.operator === '+') { inner(x.left); inner(x.right); } else if (x?.type === 'TemplateLiteral') x.expressions.forEach((e) => walk(e, false)); else if (text(x) === null) walk(x, false); };
      inner(node);
      return;
    }
    if (node.type === 'TaggedTemplateExpression') return;
    // words written in both languages side by side ({ en: …, cs: … }) are no debt
    if (bilingual(node)) return;
    // a table of labels (SHAPE_LABELS, KEY_NAMES) says each of its words
    if (node.type === 'VariableDeclarator' && /(?:LABELS?|_NAMES)$|^R$/.test(node.id.name ?? '') && strip(node.init)?.type === 'ObjectExpression' && !bilingual(strip(node.init))) {
      // a value of several words, drag: ['Drag', 'drag across the picture'], says each
      for (const p of strip(node.init).properties) { const v = strip(p.value ?? p); for (const x of v.type === 'ArrayExpression' ? v.elements : [v]) walk(x, true); }
      return;
    }
    // so does a name a run counts under: export const FRAME = 'Frames'
    if (node.type === 'VariableDeclarator' && /^[A-Z_]+$/.test(node.id.name ?? '') && /^\p{Lu}\p{Ll}{2,}$/u.test(text(strip(node.init)) ?? '')) { walk(node.init, true); return; }
    // so does a list a map makes labels of
    const named = node.type === 'VariableDeclarator' && lists.has(node.id.name) ? strip(node.init) : null;
    if (named?.type === 'ArrayExpression' || lists.has(node)) {
      const read = lists.get(named ? node.id.name : node);
      for (const x of (named ?? node).elements) {
        const e = strip(x);
        if (e?.type === 'ArrayExpression') { e.elements.forEach((y, i) => walk(y, read.has(i))); continue; }
        if (e?.type !== 'ObjectExpression') { walk(e, read.has(true)); continue; }
        for (const p of e.properties) if (read.has(p.key?.name)) walk(p.value, true); else walk(p, false);
      }
      return;
    }
    if (node.type === 'Property') {
      const k = node.key.name ?? node.key.value;
      if (node.computed) walk(node.key, false);
      // a readout, { label: 'Outcome', value: done ? outcome(lp) : 'pivoting' }: its value is shown too, where it is not a choice's code
      if (k === 'value' && readouts.has(node) && !text(strip(node.value))) { walk(node.value, true); return; }
      if (MACHINE.has(k)) return;
      // the readouts of a plate's counts, { cmp: 'Comparisons' } or [['cmp', 'Comparisons']], and what a kernel calls its sets
      if (k === 'counters' && strip(node.value)?.type === 'ArrayExpression') {
        for (const x of strip(node.value).elements) { const e = strip(x); if (e?.type === 'ArrayExpression') e.elements.slice(1).forEach((y) => walk(y, true)); else walk(e, false); }
        return;
      }
      if (/^(?:counters|names)$/.test(k) && strip(node.value)?.type === 'ObjectExpression') {
        for (const p of strip(node.value).properties) walk(p.value ?? p, true);
        return;
      }
      // the axes of a chart, { chart: { x: 'row', y: 'operations' } }, and the names beside a table's rows
      if (k === 'chart' && strip(node.value)?.type === 'ObjectExpression') {
        for (const p of strip(node.value).properties) if (/^[xy]$/.test(p.key?.name)) walk(p.value, true); else walk(p, false);
        return;
      }
      if (/^(?:rowLabels|colLabels|rowNames|columns|legend|series|lanes|rowHead|colHead)$/.test(k) && strip(node.value)?.type === 'ArrayExpression') {
        for (const x of strip(node.value).elements) walk(x, text(strip(x)) !== null);
        return;
      }
      walk(node.value, SHOWN.has(k));
      return;
    }
    if (node.type === 'CallExpression' || node.type === 'NewExpression') {
      const c = strip(node.callee);
      const name = c?.name ?? c?.property?.name ?? '';
      walk(node.callee, false);
      if (MACHINE_CALLS.test(name)) { for (const a of node.arguments) if (/Function/.test(strip(a)?.type ?? '')) walk(a, false); return; }
      node.arguments.forEach((a, i) => walk(a, (name === 'h' && i >= 2) || (/^(?:point|setSeries|plot|series)$/.test(name) && i === 0) || (/^(?:mark|bar|state)$/.test(name) && i === 1) || (name === 'caption' && i === 2) || (/^(fillText|text)$/.test(name) && i === 0) || (name === 'setAttribute' && i === 1 && SHOWN.has(text(node.arguments[0]))) || (name === 'stat' && i === 0) || (name === 'add' && i === 0 && /meter/i.test(strip(c.object)?.name ?? strip(c.object)?.property?.name ?? ''))));
      return;
    }
    if (node.type === 'AssignmentExpression') {
      walk(node.left, false);
      const k = node.left.property?.name;
      if (!MACHINE.has(k)) walk(node.right, k === 'textContent' || SHOWN.has(k));
      return;
    }
    if (node.type === 'ConditionalExpression') { walk(node.test, false); walk(node.consequent, shown); walk(node.alternate, shown); return; }
    if (node.type === 'LogicalExpression') { walk(node.left, shown); walk(node.right, shown); return; }
    if (node.type === 'BinaryExpression') { walk(node.left, false); walk(node.right, false); return; }
    for (const k in node) if (k !== 'type' && typeof node[k] === 'object') walk(node[k], /Expression$|^expression$/.test(node.type) && node.type !== 'ArrayExpression' ? shown && k === 'expression' : false);
  };
  const { program, errors } = parseSync(file, source);
  if (errors?.length) throw new Error(`${file}: ${errors[0].message}`);
  optionsOf = () => null;
  if (/\bstr\(/.test(source)) {
    const of = controlValues(program.body, file);
    const values = selects(program.body);
    optionsOf = (n) => values.get(of(n)) ?? null;
    control = (n) => (optionsOf(n) ? undefined : of(n));
  }
  if (/\.map\(/.test(source)) lists = labelLists(program.body);
  walk(program.body, false);
  for (const n of reached(program.body)) put(n, true);
  return found;
}

const SCREENS = { flow: 'flow', livebook: 'book', workflow: 'workflow', 'mcp-routes': 'mcp', ide: 'ide', contract: 'ide', sources: 'sources', 'capability-coverage': 'coverage', landing: 'home', engines: 'plates' };
/** The algorithm a file is the plate or the kernel of, by its path. */
export const ownerOf = (file) => (/^algorithms\/([^/]+)\/plate\//.exec(file) ?? /^src\/kernels\/[^/]+\/([^/_][^/]*)\.ts$/.exec(file))?.[1];
/** The area whose table holds the texts of `file`: a wing's, a screen's, or the one every page loads. */
export function areaOf(file, wingOf) {
  const own = ownerOf(file);
  if (own) return wingOf(own) ?? 'plates';
  if (/^src\/(kernels|labs|plates)\//.test(file)) return 'plates';
  return SCREENS[/^src\/([^/]+)\//.exec(file)?.[1]] ?? 'shared';
}

const below = (root, dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir), { recursive: true }).map((f) => `${dir}/${f}`) : []);
/** The badge of what a run established; the other .mjs files beside it are validators, whose words are not read yet. */
const REGISTRY = 'src/contract/registry.mjs';
export const sources = (root) => [...below(root, 'src'), ...readdirSync(join(root, 'algorithms')).flatMap((a) => below(root, `algorithms/${a}/plate`))]
  .filter((f) => (f.endsWith('.ts') || f === REGISTRY) && !f.endsWith('.d.ts') && !f.startsWith('src/wasm/') && !/\/cli\.ts$/.test(f)).sort();

/** Every declared text: Map English -> { areas: Set, files: [path] }. */
export function catalogueTexts(root, wingOf) {
  const all = new Map();
  for (const file of sources(root)) {
    const raw = new Map();
    for (const key of declared(readFileSync(join(root, file), 'utf8'), file, raw)) {
      const at = all.get(key) ?? { areas: new Set(), files: [] };
      at.areas.add(areaOf(file, wingOf));
      at.files.push(file);
      if (raw.has(key)) (at.raw ??= []).push([file, raw.get(key)]);
      all.set(key, at);
    }
  }
  for (const [file, id, said] of rustTexts(root)) for (const key of said) {
    if (!worded(bare(key))) continue;
    const at = all.get(key) ?? { areas: new Set(), files: [] };
    at.areas.add(wingOf(id) ?? 'sorting');
    at.files.push(file);
    all.set(key, at);
  }
  return all;
}

/** The translations of a locale: { texts: Map key -> { to, file }, same: Map, owed: [key], errors }. */
export function readTexts(root, locale) {
  const dir = TEXTS_DIR(locale);
  const out = { texts: new Map(), same: new Map(), also: new Map(), owed: [], errors: [] };
  if (!existsSync(join(root, dir))) return out;
  for (const f of readdirSync(join(root, dir)).filter((x) => x.endsWith('.yaml')).sort()) {
    const file = `${dir}/${f}`;
    let doc = null;
    try { doc = parseYaml(readFileSync(join(root, file), 'utf8')); } catch (e) { out.errors.push({ code: 'bad-file', where: file, message: e.message.split('\n')[0] }); continue; }
    if (doc?.schema !== 'algoglyph.texts-i18n/v1' || doc.locale !== locale || !doc.provenance?.authored_by) {
      out.errors.push({ code: 'bad-file', where: file, message: 'needs schema algoglyph.texts-i18n/v1, its folder as locale and provenance.authored_by' });
      continue;
    }
    const add = (map, key, to) => {
      const was = out.texts.get(key) ?? out.same.get(key);
      if (was) out.errors.push({ code: 'duplicate', where: file, message: `${JSON.stringify(key)} is already in ${was.file}` });
      else map.set(key, { to, file });
    };
    for (const [k, to] of Object.entries(doc.texts ?? {})) add(out.texts, k, String(to));
    for (const k of doc.same ?? []) add(out.same, String(k), String(k));
    // translated in another file, shown in this one's area too
    for (const k of doc.also ?? []) out.also.set(k, [...(out.also.get(k) ?? []), shownArea(f)]);
  }
  const owed = join(root, dir, OWED_FILE);
  if (existsSync(owed)) out.owed = readOwed(readFileSync(owed, 'utf8'));
  return out;
}
export const readOwed = (s) => s.split('\n').filter((l) => l && !l.startsWith('#'));

export const TEXT_CODES = ['missing', 'orphan', 'untranslated', 'holes', 'owed-paid', 'owed-orphan', 'owed-grew', 'figures', 'raw-value', 'uncounted'];
const holes = (s) => new Set([...s.matchAll(/\{(\d+)(?:\?[^}]*)?\}/g)].map((m) => m[1]));
const context = (key) => key.replace(/@[a-z]+$/, '');

/** The area a file of texts nobody declares ships in (shown-<area>.yaml), or null for a declared text's. */
export const shownArea = (file) => /(?:^|\/)shown-([a-z]+)\.yaml$/.exec(file)?.[1] ?? null;

/** The finding of a translation that lost a number, a sign or a name of the code (scripts/lib/kept-figures.mjs). */
export function judgeFigures(text, to, where, locale = 'cs') {
  const lost = lostFigures(context(text), to, locale);
  const out = lost.length ? [{ code: 'figures', where, message: `the translation of ${JSON.stringify(text)} does not hold ${lost.join(', ')}` }] : [];
  if (locale === 'cs' && tightPercents(to).length) out.push({ code: 'figures', where, message: `the translation of ${JSON.stringify(text)} lacks the space of a per cent ("90 %")` });
  return out;
}

/** The findings: every declared text has its translation or is owed by name, and what is owed only shrinks. */
export function judgeTexts(want, { texts, same, owed, also = new Map() }, { locale = 'cs', before = null, seen = new Set() } = {}) {
  const out = [];
  const list = `${TEXTS_DIR(locale)}/${OWED_FILE}`;
  const debt = new Set(owed);
  const has = (k) => texts.has(k) || same.has(k);
  for (const [k, at] of want) if (!has(k) && !debt.has(k)) out.push({ code: 'missing', where: at.files[0], message: `${JSON.stringify(k)} has no translation in ${TEXTS_DIR(locale)}` });
  for (const [k, at] of want) for (const [file, control] of at.raw ?? []) out.push({ code: 'raw-value', where: file, message: `${JSON.stringify(k)} is filled with the value of the control "${control}", which no translation reaches; say the whole phrase for each value` });
  for (const [k, { file }] of [...texts, ...same]) if (!shownArea(file) && !want.has(context(k)) && !want.has(k) && !seen.has(k)) out.push({ code: 'orphan', where: file, message: `no code says ${JSON.stringify(k)}` });
  for (const [k, { to, file }] of texts) {
    if (to === k) out.push({ code: 'untranslated', where: file, message: `${JSON.stringify(k)} is the English text; list it under same if it is the same word` });
    const a = holes(k); const b = holes(to);
    if ([...a].some((x) => !b.has(x)) || [...b].some((x) => !a.has(x))) out.push({ code: 'holes', where: file, message: `${JSON.stringify(k)} and its translation fill in different values` });
    if (locale === 'cs' && uncounted(k, to)) out.push({ code: 'uncounted', where: file, message: `${JSON.stringify(k)} counts, and its translation has one form for every number; write {0?one|two to four|more}` });
    out.push(...judgeFigures(k, to, file, locale));
  }
  for (const k of also.keys()) if (!has(k)) out.push({ code: 'orphan', where: TEXTS_DIR(locale), message: `${JSON.stringify(k)} is listed under also and has no translation` });
  for (const k of debt) {
    if (has(k)) out.push({ code: 'owed-paid', where: list, message: `${JSON.stringify(k)} has a translation; take it off the list` });
    else if (!want.has(k)) out.push({ code: 'owed-orphan', where: list, message: `no code says ${JSON.stringify(k)}` });
    if (before && !before.has(k)) out.push({ code: 'owed-grew', where: list, message: `${JSON.stringify(k)} is new on the list, which may only shrink` });
  }
  return out;
}

/** The prose of a catalogue entry a page shows, by its field. */
export function entryProse(e) {
  const p = e.pedagogy ?? {};
  const a = e.algorithm ?? {};
  const of = {
    complexity: [e.complexity], interaction: [e.interaction], motivation: [e.motivation], notes: e.notes ?? [],
    objectives: p.objectives, misconceptions: p.misconceptions, questions: p.questions, exercises: p.exercises?.map((x) => x.prompt),
    bounds: Object.values(e.bounds ?? {}), limitations: a.limitations, invariants: a.invariants, conditions: [...(a.preconditions ?? []), ...(a.postconditions ?? [])],
    claims: e.claims?.flatMap((c) => [c.statement, c.readout]), experiments: e.experiments?.flatMap((x) => [x.title, x.observe]),
    data: e.data?.flatMap((d) => [d.title, d.note]), controls: e.inputs?.controls?.map((c) => c.label), links: e.links?.map((l) => l.reason),
  };
  return Object.fromEntries(Object.entries(of).map(([k, v]) => [k, [...new Set([v ?? []].flat().filter((t) => typeof t === 'string' && worded(t)).map(tidy))]]).filter(([, v]) => v.length));
}

/**
 * The Czech a package already has (algorithms/<id>/i18n, rule project.bilingual-algorithm-docs) for
 * what the site shows of it: id -> { English: translation }. A unit pins the English it translates by
 * a fingerprint, so the pair is found by it and a stale translation finds none. A text with Markdown
 * in it is shown in pieces, so no whole sentence would be looked up; it stays owed.
 */
export function packageTexts(root, locale, model) {
  const out = {};
  const manifest = join(root, 'public/capabilities.json');
  const caps = new Map((existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')).capabilities : []).map((c) => [c.cell?.origin?.package, c]));
  for (const e of model.entries) {
    const file = join(root, `algorithms/${e.id}/i18n/${locale}.md`);
    if (!existsSync(file)) continue;
    const { fm, units } = parseLocale(readFileSync(file, 'utf8'), file, []);
    const cap = caps.get(e.id);
    const compiled = join(root, `algorithms/${e.id}/contract.json`);
    const contract = existsSync(compiled) ? JSON.parse(readFileSync(compiled, 'utf8')) : {};
    const english = [...Object.values(entryProse(e)).flat(), ...Object.values(PROPERTIES).map((p) => p.title), ...(cap?.cell?.params ?? []).map((p) => p.help),
      cap?.title, cap?.summary, ...(contract.declarations?.contract?.preconditions ?? []).map((p) => p.statement)].filter(Boolean);
    const by = new Map(english.map((t) => [fp(t), tidy(t)]));
    const own = {};
    const summary = tidy(cap?.summary ?? ''); // shown as it is written, its markup included
    for (const [unit, pin] of Object.entries(fm?.translates ?? {})) {
      const en = by.get(pin);
      const to = tidy(units.get(unit) ?? '');
      if (en && to && to !== en && (en === summary || !/[`*[\]{}]/.test(en))) own[en] = to;
    }
    if (Object.keys(own).length) out[e.id] = own;
  }
  return out;
}

/** What a card's badge says in words of its own (src/ui/complexity.ts), so its bound stands without them. */
const CASE = {
  en: /^extra space +| +(?:in every case|best and average|average and worst|best|(?:on )?average|(?:in the )?worst(?: case)?)$/,
  cs: /^(?:paměť navíc|průměrně|nejhůř|v nejhorším případě) +| +(?:v každém případě|nejlépe i průměrně|průměrně i nejhůř|nejlépe|průměrně|v průměru|nejhůř|v nejhorším případě)$/,
};

/** What each algorithm costs, for the cards that list them: each part a badge shows. */
export const costs = (model, own, texts, locale) => Object.assign({}, ...model.entries.map((e) => {
  const en = tidy(e.complexity ?? '');
  const to = own[e.id]?.[en] ?? texts.get(en)?.to;
  if (!to) return {};
  const out = {};
  const pair = (a, b, then) => { if (a.length === b.length) a.forEach((x, i) => then(x, b[i])); };
  const put = (x, y) => { if (x !== y) out[x] = y; };
  pair(en.split('; '), to.split('; '), (x, y) => {
    put(x, y);
    pair(x.split(', '), y.split(', '), (p, q) => { if (CASE.en.test(p) && CASE[locale].test(q)) put(p.replace(CASE.en, ''), q.replace(CASE[locale], '')); });
  });
  return out;
}));

/** A list the page shows as one paragraph, its sentences joined, where every one of them has its Czech: wing -> { English: translation }. */
export function joined(model, own, texts) {
  const out = {};
  for (const e of model.entries.filter((x) => x.status === 'live')) for (const list of Object.values(entryProse(e))) {
    const to = list.map((t) => own[e.id]?.[t] ?? texts.get(t)?.to);
    if (list.length > 1 && to.every(Boolean)) (out[e.taxonomy.split('/')[0]] ??= {})[list.join(' ')] = to.join(' ');
  }
  return out;
}

/** The Czech of a tool's title and description, for the MCP index: a function of the English, undefined where there is none. */
export function toolWords(root, locale, map, model) {
  const { texts } = readTexts(root, locale);
  const say = new Say({ ...Object.fromEntries([...texts].map(([k, { to }]) => [k, to])), ...Object.assign({}, ...Object.values(packageTexts(root, locale, model))), ...toolTitles(root, map) });
  // the server ends each description with its capability's name; the package's summary stands before it
  return (en) => {
    const [, text, id = ''] = /^(.*?)( Capability [\w.-]+ v\d+\.)?$/s.exec(tidy(en));
    const to = say.say(text);
    return to && to + id.replace('Capability', 'Schopnost');
  };
}

/** What the Academy's lessons and the list of capabilities show of the packages. */
export function lessonTexts(root, model, own) {
  const caps = new Map((JSON.parse(readFileSync(join(root, 'public/capabilities.json'), 'utf8')).capabilities).map((c) => [c.cell?.origin?.package, tidy(c.summary ?? '')]));
  return Object.assign({}, ...model.entries.filter((e) => own[e.id]).map((e) => {
    const p = entryProse(e);
    const shown = [caps.get(e.id), ...(p.objectives ?? []), ...(p.misconceptions ?? []), ...(p.exercises ?? [])];
    return Object.fromEntries(shown.filter((t) => own[e.id][t]).map((t) => [t, own[e.id][t]]));
  }));
}

/** What the smart cells of the livebooks show of every served capability: its title, what it does, and the name, the unit and the help of each control. */
export function cellTexts(root, own, texts) {
  const say = new Say({ ...Object.fromEntries([...texts].map(([k, { to }]) => [k, to])), ...Object.assign({}, ...Object.values(own)) });
  const { capabilities } = JSON.parse(readFileSync(join(root, 'public/capabilities.json'), 'utf8'));
  const shown = capabilities.flatMap((c) => [[c, c.title], [c, c.summary], ...(c.cell?.params ?? []).flatMap((p) => [[c, p.label], [c, p.help]])]);
  return Object.fromEntries(shown.map(([c, t]) => [c, tidy(t ?? '')]).filter(([, t]) => t).map(([c, t]) => [t, own[c.cell?.origin?.package]?.[t] ?? say.say(t)]).filter(([, to]) => to));
}

/** A tool is shown by its capability's title: the Czech of the entry it runs, for the screens that list tools. */
export function toolTitles(root, map) {
  const manifest = join(root, 'public/capabilities.json');
  const caps = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')).capabilities : [];
  return Object.fromEntries(caps.map((c) => [tidy(c.title ?? ''), map.get(c.cell?.origin?.package ?? '')?.title]).filter(([en, to]) => en && to && en !== to));
}

/** What of the catalogue's prose has no translation: '<id>.<field>' -> how many texts. */
export function catalogueDebt(model, own, texts) {
  const out = {};
  for (const e of model.entries.filter((x) => x.status === 'live')) {
    for (const [field, list] of Object.entries(entryProse(e))) {
      const n = list.filter((t) => !own[e.id]?.[t] && !texts.has(t)).length;
      if (n) out[`${e.id}.${field}`] = n;
    }
  }
  return out;
}
export const CATALOGUE_FILE = 'owed-catalogue.txt';
export const readDebt = (s) => Object.fromEntries(readOwed(s).map((l) => [l.slice(0, l.lastIndexOf(' ')), Number(l.slice(l.lastIndexOf(' ') + 1))]));
/** The list says exactly what is owed, and no line of it is new or larger than the trunk's. */
export function judgeDebt(now, listed, before = null) {
  const out = [];
  const where = `${TEXTS_DIR('cs')}/${CATALOGUE_FILE}`;
  for (const k of new Set([...Object.keys(now), ...Object.keys(listed)])) {
    const [a, b] = [now[k] ?? 0, listed[k] ?? 0];
    if (a > b) out.push({ code: 'missing', where, message: `${k} has ${a} text(s) without a translation, ${b} listed` });
    if (a < b) out.push({ code: 'owed-paid', where, message: `${k} owes ${a}, not ${b}; lower the list` });
    if (before && b > (before[k] ?? 0)) out.push({ code: 'owed-grew', where, message: `${k} rose from ${before[k] ?? 0} to ${b}; the list may only shrink` });
  }
  return out;
}

/** The texts met in English on a Czech page that no declaration owns (a contract's prose, a tool's message), numbers as #. */
export const SHOWN_FILE = 'owed-shown.txt';
export const shape = (s) => s.replace(/\d+(?:[.,\u00a0]\d+)*/g, '#');

/**
 * What a page showed in English against the lists: a text is owed by name (OWED_FILE, its values
 * filled in) or by shape (SHOWN_FILE); every other one is refused.
 */
export function judgeShown(seen, { owed, shown, prose = '' }, foreign = english) {
  const names = new Say(Object.fromEntries(owed.map((k) => [k, `${k}\u200b`])));
  const shapes = new Set(shown);
  const plain = (t) => t.replace(/[`*]/g, '').trim();
  // a caption may name what it shows first, "Zkusit: <title>"
  const ofProse = (t) => prose.includes(plain(t)) || (t.includes(': ') && prose.includes(plain(t.slice(t.indexOf(': ') + 2))));
  return seen.filter(({ text }) => !text.replace(/^[✓✗●•▶→:] /u, '').split(' · ').every((t) => !foreign(t) || ALIKE.some(([form]) => form.test(t)) || (prose && ofProse(t)) || names.say(t) !== undefined || shapes.has(shape(t))));
}

/** What a canvas drew without a translation, a short label too, and no list knows: `seen` are the lookup's own records. */
export const judgeDrawn = (seen, lists, alike) => judgeShown(judgeAlike(seen, seen, alike), lists, () => true);

export const NAMES_FILE = 'shown-names.txt';
/** Texts that read alike in both languages by their form, each with its reason. */
const ALIKE = [
  [/^\(?(?=\S*[\w$][._/:@]\w)[^\s()]+\)?(?: v\d+\)?)?$/, 'a file, an address or an id'],
  [/^[a-z]+(?:_[a-z0-9]+)+$|^[0-9a-f]{12,}$|^[0-9A-F]{12,}$|^(?=[a-f]*\d)[0-9a-f]{7}$/, 'an identifier, a digest or a commit'],
  [/^(?:GET|POST) https?:\S+$|^\w+(?:\/\w+)?(?:, \w+(?:\/\w+)?)*, \w+\/\w+$/, 'a request, or the methods of a protocol'],
  [/^algoglyph \d+(?:\.\d+)+$/, 'the name and the version of the server'],
  [/^[\w.-]+ ❯$/, 'a prompt'],
  [/^(?:[a-zA-Z]\w* [\w./-]+, )*seed \d+$/, 'the parameters of a run, as its link names them'],
  [/^[^\p{L}\d]{0,3}\d[\d.,\s]*(?:[\p{L}%°µ/²³·]{0,3}|dBFS)$/u, 'a number and its unit'],
  [/^[+−]\p{Ll}+$/u, 'an element that a replica adds or removes'],
  [/^\w = \w+(?:, \w = \w+)*$/, 'the values of variables'],
  [/^\w+<.*>$|^\S+ ← \S+ \(\w+\)$/, 'a type or a binding of the flow'],
  [/^(?:log|max|min|a?(?:sin|cos|tan)h?|(?<!\p{L})\p{L}(?!\p{L})|[^\p{L}])+$/u, 'a formula'],
  [/^(?=.*\d)(?=.*[a-f])[0-9a-f]{8}(?: [0-9a-f]{8})*$/, 'numbers of 32 bits in hex'],
];
/** An exponent is a formula where each run of plain letters is a quantity or two (kT, dx) or a function's name, beside a sign or a Greek letter: "n to 2" and "th" are words. */
const exponent = (t) => /[^A-Za-z\s]/.test(t) && !english(t) && !/\b(?:to|up|on|no|if|so|do|we|us|my|th|nd|rd|st)\b/i.test(t) && (t.match(/[A-Za-z]+/g) ?? []).every((w) => w.length < 3 || /^a?(?:sin|cos|tan)h?$|^(?:exp|log|ln)$/.test(w));
export const TAGS_FILE = 'tags.txt';
/** The tags in a locale: tag -> its words, one "tag = words" a line. */
export const readTags = (s) => new Map(readOwed(s).map((l) => { const at = l.indexOf(' = '); return at < 1 ? [l, ''] : [l.slice(0, at), l.slice(at + 3)]; }));
const tagsOf = (model) => new Set(model.entries.flatMap((e) => e.tags ?? [])); // a planned entry has its page too
/** Every tag an entry carries has its words, and no line is left of a tag that went. */
export function judgeTags(model, tags) {
  const used = tagsOf(model);
  return [...[...used].filter((t) => !tags.get(t)).map((t) => ({ code: 'missing', where: TAGS_FILE, message: `the tag ${JSON.stringify(t)} has no words` })),
    ...[...tags.keys()].filter((t) => !used.has(t)).map((t) => ({ code: 'orphan', where: TAGS_FILE, message: `no entry carries the tag ${JSON.stringify(t)}` }))];
}
/** wing -> its entries' tags in the locale. */
export function tagTexts(model, tags) {
  const out = {};
  for (const e of model.entries) for (const t of e.tags ?? []) if (tags.get(t)) (out[e.taxonomy.split('/')[0]] ??= {})[t] = tags.get(t);
  return out;
}

/** The names file: one "text = reason" a line; a line without a reason is refused. */
export function readNames(s) {
  const out = new Map();
  for (const l of readOwed(s)) {
    const at = l.lastIndexOf(' = ');
    if (at < 1 || l.length < at + 8) throw new Error(`${NAMES_FILE}: ${JSON.stringify(l)} gives no reason`);
    out.set(l.slice(0, at), l.slice(at + 3));
  }
  return out;
}
/**
 * The texts and accessible names of a page that its English twin shows letter for letter, and that
 * nobody says are alike: neither a table (`same`), nor their form, nor the names file. A single word
 * counts, so "Copy" on a Czech page is found where no function word gives it away.
 */
export function judgeAlike(seen, twin, { same, names }) {
  const there = new Set(twin.map((x) => x.text));
  // texts joined with a dot: "AVL strom · height 0" is no text of the twin, and its second part is;
  // in prose the dot is a product, "1 − 2 · rate", which reads alike in any language: in a paragraph,
  // and in the words that explain a term of a list, "`name`: tries = n · (1 + …)"
  const prose = ({ text, where }) => where === 'p' || text.startsWith(': ');
  const parts = new Set([...there].flatMap((t) => t.split(' · ')));
  const known = new Say(Object.fromEntries(same.map((k) => [k, `${k}\u200b`])));
  const alike = (t) => !worded(t) || names.has(t) || ALIKE.some(([form]) => form.test(t)) || known.say(t) !== undefined;
  return seen.filter((x) => !names.has(x.text) && !(x.where === 'sup' && exponent(x.text))
    && !(prose(x) ? [x.text] : x.text.split(' · ')).every((t) => !(prose(x) ? there : parts).has(t) || alike(t)));
}

/**
 * A line the page joined, `'Try: ' + title`: the build put the page's own words into Czech, the
 * value stayed English, and the line equals no text of the twin. `ui` is the page's table [English,
 * Czech]: a line that is the twin's once its Czech words are put back holds the rest in English. A
 * rest that is a name, or that a table says is alike, is right.
 */
export function judgeJoined(seen, twin, ui, alike) {
  const there = new Set(twin.map((x) => x.text));
  const pairs = ui.filter(([en, to]) => en !== to && worded(to)).sort((a, b) => b[1].length - a[1].length);
  const inWord = (c) => /[\p{L}\d]/u.test(c ?? '');
  return seen.flatMap((x) => {
    if (there.has(x.text)) return []; // judgeAlike's
    for (const [en, to] of pairs) {
      const at = x.text.indexOf(to);
      const end = at + to.length;
      if (at < 0 || inWord(x.text[at - 1]) || inWord(x.text[end])) continue;
      const rest = [x.text.slice(0, at), x.text.slice(end)].map((s) => s.replace(/^[\s:,;·]+|[\s:,;·]+$/g, '')).filter(worded).map((text) => ({ text, where: x.where }));
      if (!rest.length || !there.has(x.text.slice(0, at) + en + x.text.slice(end))) continue;
      return judgeAlike(rest, rest, alike).length ? [x] : [];
    }
    return [];
  });
}

/** Nouns in the plural after a count, in the case of five and more: beside one or two they are wrong. */
const MANY = /^(?:\p{L}+ů|buněk|hran|hodnot|položek|skupin|přihrádek|iterací|slov|těles|period|otáček|vrstev|řádek|kol|dávek)$/u;
/** Before these a count of any size takes this form: "{0} z {1} vrcholů". */
const ANY = /(?:^|\s)(?:z|ze|až|do|od|bez|kolem|dalších|všech) $/iu;
/** Whether `key` counts something, "{0} poles", and its translation has one form for every number. */
export const uncounted = (key, to) => [...to.matchAll(/\{(\d+)\}[ \u00a0](\p{L}+)/gu)].some((m) => MANY.test(m[2]) && !ANY.test(to.slice(0, m.index))
  && new RegExp(`\\{${m[1]}\\} (?:\\p{Ll}+ )?\\p{Ll}{2,}(?:s|vertices)\\b`, 'u').test(key));

/** The tables the site ships: area -> { English: translation }, `same` texts included so they are known. */
export function tables(want, { texts, same, also = new Map() }) {
  const out = { shared: {} };
  const put = (area, k, to) => { (out[area] ??= {})[k] = to; };
  for (const [k, { to, file }] of [...same, ...texts]) for (const area of new Set([...(want.get(context(k))?.areas ?? (shownArea(file) ? [] : ['shared'])), ...(shownArea(file) ? [shownArea(file)] : []), ...(also.get(k) ?? [])])) put(area, k, to);
  return out;
}
