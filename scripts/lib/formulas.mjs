// The display formulas (ADR 0056, rule project.formulas-are-typeset): TeX in a ```math fence, typeset
// to MathML by Temml when the site is built. Here: the typesetting, what the repository's documents
// hold, and what the gate (scripts/papers.mjs) refuses. The block's markup is src/ui/formula.ts.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { Lexer } from 'marked';
import temml from 'temml';

export const FONT = 'public/fonts/stix-two-math.woff2';

const RELATION = /^[=<>≤≥≠≈≡∼≃∝∈∉⊂⊆→←↔⇒⇐⇔↦≔≪≫]$/u;
const OPEN = /^[([{⌊⌈⟨]$/u;
const CLOSE = /^[)\]}⌋⌉⟩]$/u;

/** The elements of a run of MathML, each whole. */
function elements(xml) {
  const out = [];
  let depth = 0;
  let from = 0;
  for (const m of xml.matchAll(/<(\/?)[a-z]+[^>]*?(\/?)>/g)) {
    if (m[1]) depth--;
    else if (!m[2]) depth++;
    if (depth === 0) { out.push(xml.slice(from, m.index + m[0].length)); from = m.index + m[0].length; }
  }
  return out;
}

const line = (parts) => `<mrow class="ag-formula-line">${parts.join('')}</mrow>`;

/**
 * A formula's outer row in pieces that a narrow block may put on lines of their own (.ag-formula-line in
 * app.css). What a wide space parts are statements, and they part first; in a statement a piece starts at
 * a relation, and at a plus or a minus between two terms, never inside brackets. It stays one formula for
 * whoever listens to it.
 */
export function breakable(mathml) {
  const m = /^(<math[^>]*><semantics>)<mrow>([\s\S]*)<\/mrow>(<annotation [\s\S]*)$/.exec(mathml);
  if (!m) return mathml;
  const statements = [['']];
  let depth = 0;
  let bar = false;
  let term = false;
  for (const e of elements(m[2])) {
    const sign = /^<m[io][^>]*>([^<]*)<\/m[io]>$/.exec(e)?.[1].replace('&lt;', '<').replace('&gt;', '>') ?? '';
    const top = depth === 0 && !bar;
    const now = statements.at(-1);
    const joins = top && term && /^[+−-]$/.test(sign);
    if (top && /^<mspace[^>]*width="[2-9]/.test(e)) {
      // a piece of its own: at the end of a line it must not make the line wider
      now.push(e);
      statements.push(['']);
      term = false;
      continue;
    }
    if (joins || (top && now.at(-1) && RELATION.test(sign))) now.push('');
    // the first of a row is taken for a sign, which stands closer
    now[now.length - 1] += joins ? e.replace('<mo', '<mo form="infix"') : e;
    if (OPEN.test(sign)) depth++;
    else if (CLOSE.test(sign)) depth--;
    else if (/^[|∣‖∥]$/.test(sign)) bar = !bar;
    term = !e.startsWith('<mo') || CLOSE.test(sign) || (/^[|∣‖∥]$/.test(sign) && !bar);
  }
  if (statements.flat().length < 2) return mathml;
  const rows = statements.map((p) => (p.length > 1 ? line(p.map((x) => `<mrow>${x}</mrow>`)) : `<mrow>${p[0]}</mrow>`));
  return `${m[1]}${rows.length > 1 ? line(rows) : rows[0]}${m[3]}`;
}

/** `tex` as MathML, its TeX kept in an annotation; throws on what Temml does not understand. */
export const typeset = (tex) => breakable(temml.renderToString(tex, { displayMode: true, throwOnError: true, strict: true, annotate: true })
  // Temml's inline `display:block math` is no value of a page that forbids inline styles; app.css says it
  .replace(/ style="display:block math;"/, ''));

const isMath = (t) => t.type === 'code' && /^math$/i.test((t.lang ?? '').trim());
const all = (tokens) => tokens.flatMap((t) => [t, ...all([...(t.tokens ?? []), ...(t.items ?? []), ...(t.rows ?? []).flat()])]);

/** The formulas of a Markdown text: `{ tex, words, nested }`, in order. */
export function formulasOf(md) {
  const top = new Lexer({ gfm: true }).lex(md);
  const out = top.flatMap((t, i) => {
    if (!isMath(t)) return [];
    const next = top[i + 1]?.type === 'space' ? top[i + 2] : top[i + 1];
    return [{ tex: t.text, words: next?.type === 'paragraph' ? next.text : '', nested: false }];
  });
  const inside = all(top).filter((t) => isMath(t) && !top.includes(t));
  return [...out, ...inside.map((t) => ({ tex: t.text, words: '', nested: true }))];
}

/** The repository's documents that may hold a formula, found by path: `{ path: text }`. */
export function documents(root) {
  const under = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir), { withFileTypes: true }) : []);
  const md = (dir) => under(dir).filter((f) => f.isFile() && f.name.endsWith('.md')).map((f) => `${dir}/${f.name}`);
  const paths = ['docs', 'content/blog', ...under('algorithms').filter((d) => d.isDirectory()).flatMap((d) => [`algorithms/${d.name}`, `algorithms/${d.name}/i18n`])].flatMap(md);
  return Object.fromEntries(paths.map((p) => [p, readFileSync(join(root, p), 'utf8')]).filter(([, t]) => /^\s*(```|~~~)\s*math\b/im.test(t)));
}

/** Every formula of `docs`, typeset: what `virtual:formulas` holds. */
export const formulaTable = (docs) => Object.fromEntries(Object.values(docs).flatMap(formulasOf).map((f) => [f.tex, typeset(f.tex)]));

/** The code points a WOFF2 font draws, read from its own character map. */
export function fontCovers(woff2) {
  const u16 = woff2.readUInt16BE.bind(woff2);
  let at = 48;
  const base128 = () => { let v = 0; for (;;) { const b = woff2[at++]; v = v * 128 + (b & 127); if (!(b & 128)) return v; } };
  let from = 0;
  let cmap = null;
  for (let i = 0; i < u16(12); i++) {
    const flags = woff2[at++];
    // the table's name is one of 63 known ones (`cmap` is the first), or four letters of its own
    if ((flags & 63) === 63) at += 4;
    const size = base128();
    // glyf and loca (10 and 11) are transformed unless their version is 3; every other table when it is not 0
    const changed = [10, 11].includes(flags & 63) ? flags >> 6 !== 3 : flags >> 6 !== 0;
    const stored = changed ? base128() : size;
    if ((flags & 63) === 0) cmap = [from, stored];
    from += stored;
  }
  const t = brotliDecompressSync(woff2.subarray(at, at + woff2.readUInt32BE(20))).subarray(cmap[0], cmap[0] + cmap[1]);
  const out = new Set();
  for (let i = 0; i < t.readUInt16BE(2); i++) {
    const s = t.readUInt32BE(8 + i * 8);
    // format 12, groups of code points: what a font beyond the first 65536 characters has to have
    if (t.readUInt16BE(s) !== 12) continue;
    for (let g = 0; g < t.readUInt32BE(s + 12); g++) for (let c = t.readUInt32BE(s + 16 + g * 12); c <= t.readUInt32BE(s + 20 + g * 12); c++) out.add(c);
  }
  return out;
}

const shown = (mathml) => mathml.replace(/<annotation[\s\S]*?<\/annotation>/g, '').replace(/<[^>]*>/g, '')
  .replace(/&(lt|gt|amp|quot);/g, (_, n) => ({ lt: '<', gt: '>', amp: '&', quot: '"' })[n]).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));

/** What is wrong with the formulas of `docs`, as lines. `covers`: the code points the font draws. */
export function formulaFindings(docs, covers) {
  const out = [];
  for (const [path, text] of Object.entries(docs)) {
    formulasOf(text).forEach((f, i) => {
      const where = `${path}: formula ${i + 1}`;
      if (f.nested) out.push(`${where} stands inside a list or a quote; it is a block of its own`);
      else if ((f.words.match(/\p{L}+/gu) ?? []).length < 4) out.push(`${where} has no sentence in words after it`);
      try {
        const gone = [...new Set(shown(typeset(f.tex)))].filter((c) => c.trim() && !covers.has(c.codePointAt(0)));
        if (gone.length) out.push(`${where} needs ${gone.map((c) => `${c} (U+${c.codePointAt(0).toString(16).toUpperCase()})`).join(', ')}, which ${FONT} does not draw`);
      } catch (e) {
        out.push(`${where} is not typeset: ${e.message.split('\n')[0]}`);
      }
    });
    // a formula is the same in every language; only its sentence is translated
    const pivot = path.replace(/\/i18n\/cs\.md$/, '/i18n/en.md');
    if (pivot !== path || path.endsWith('/i18n/en.md')) {
      const twin = pivot !== path ? pivot : path.replace(/en\.md$/, 'cs.md');
      const tex = (p) => formulasOf(docs[p] ?? '').map((f) => f.tex).join('\n---\n');
      if (tex(path) !== tex(twin) && (pivot === path || !docs[pivot])) out.push(`${path} and ${twin} do not hold the same formulas`);
    }
  }
  return out;
}

/** The module of the app's documents: `virtual:formulas`. */
export function formulasPlugin() {
  let root = process.cwd();
  return {
    name: 'algoglyph-formulas',
    configResolved(c) { root = c.root; },
    resolveId: (id) => (id === 'virtual:formulas' ? '\0virtual:formulas' : undefined),
    load(id) {
      if (id !== '\0virtual:formulas') return undefined;
      const docs = documents(root);
      for (const p of Object.keys(docs)) this.addWatchFile(join(root, p));
      return `export default ${JSON.stringify(formulaTable(docs))};`;
    },
  };
}
