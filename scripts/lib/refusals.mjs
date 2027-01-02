// Which precondition a package's refusal breaks (issue #56, rule project.algorithm-contract).
//
// The runtime refuses a request by the field at fault or by the script's own `throw`, and neither
// knows the contract. Nobody types the link: it is read from what each package already holds, its
// requests that must be refused (`tests/requests.json`, one for every `throw`, rule
// project.algorithm-complete) judged by the contract's own validators (src/contract/<id>.mjs).
//
//   one precondition    every refusal breaks that one; the package has no row
//   several             a row: `fields`, the precondition of each field of the request, and `throws`,
//                       the preconditions of each `throw` (more than one id: one of them)
//
// The rows are crates/algoglyph-runtime/src/refusals.json, which the runtime embeds
// (src/refusals.rs), so the native server and the page name the same precondition. A package whose
// link is not known is answered as before: nothing is guessed.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { VALIDATORS } from '../../src/contract/registry.mjs';

export const REFUSALS = 'crates/algoglyph-runtime/src/refusals.json';
/** Packages that were on their way to the trunk when the link came; they may lack their row until the next npm run contract. The list only shrinks: `--base` refuses an id the commit did not list. */
export const UNNAMED = 'config/unnamed-preconditions.txt';

/** The literals a script throws, in order; each interpolation is the placeholder `${}`. */
export function thrown(source) {
  const code = source.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const out = [];
  for (const m of code.matchAll(/\bthrow\s+(["`])/g)) {
    let text = '';
    for (let i = m.index + m[0].length; i < code.length && code[i] !== m[1]; i++) {
      if (code[i] === '\\') { text += code[++i]; continue; }
      if (m[1] === '`' && code.startsWith('${', i)) {
        let depth = 1;
        for (i += 2; depth && i < code.length; i++) depth += code[i] === '{' ? 1 : code[i] === '}' ? -1 : 0;
        i--;
        text += '${}';
      } else text += code[i];
    }
    if (!out.includes(text)) out.push(text);
  }
  return out;
}

/** Whether a message is what a thrown literal becomes: its fixed parts, in order. */
export function matches(literal, message) {
  const parts = literal.split('${}');
  if (parts.length === 1) return literal === message;
  let at = parts[0].length;
  if (!message.startsWith(parts[0])) return false;
  for (const p of parts.slice(1, -1)) {
    const k = message.indexOf(p, at);
    if (k < 0) return false;
    at = k + p.length;
  }
  return message.length - parts.at(-1).length >= at && message.endsWith(parts.at(-1));
}

/** The declared preconditions a request breaks; a validator that cannot read the request says nothing. */
export const broken = (ids, input) => ids.filter((id) => {
  try { return VALIDATORS[id].check(input) !== null; } catch { return false; }
});

/** The input of an authored request; `repeat` fills a list to a length with its own items, as the coverage tool does. */
export function asked({ input, repeat }) {
  const out = structuredClone(input);
  for (const [at, n] of Object.entries(repeat ?? {})) {
    const path = at.split('/').slice(1), key = path.pop(), holder = path.reduce((v, k) => v[k], out), list = holder[key];
    holder[key] = Array.from({ length: n }, (_, i) => list[i % list.length]);
  }
  return out;
}

/** What every observation has in common: the first precondition each breaks, else every one seen. */
function common(ids, seen) {
  const all = ids.find((id) => seen.every((s) => s.includes(id)));
  return all ? [all] : ids.filter((id) => seen.some((s) => s.includes(id)));
}

/**
 * The row of a package, or null when it needs none.
 * @param {string[]} ids the contract's preconditions, in order
 * @param {object} reference a request that holds them all
 * @param {{ input: object, repeat?: object, refused?: string }[]} requests tests/requests.json
 * @returns {{ row: object | null, errors: string[] }}
 */
export function rowOf(ids, source, reference, requests) {
  const literals = thrown(source), errors = [];
  const refused = requests.filter((r) => typeof r.refused === 'string')
    .map((r) => ({ message: r.refused, literal: literals.find((l) => matches(l, r.refused)), breaks: broken(ids, asked(r)) })).filter((r) => r.literal !== undefined);
  const throws = {};
  for (const l of literals) {
    const here = refused.filter((r) => r.literal === l), seen = here.map((r) => r.breaks);
    // a throw no request reaches has no row, and a throw on a request the contract allows names nothing
    if (!seen.length) { if (ids.length > 1) errors.push(`no request of tests/requests.json reaches the throw ${JSON.stringify(l)}`); continue; }
    const of = seen.some((s) => !s.length) ? [] : common(ids, seen);
    if (ids.length > 1 || !of.length) throws[l] = of;
    // one `throw` that words two refusals (`${what} is ...`): each wording speaks for its own precondition
    const wordings = new Set(here.map((r) => r.message));
    if (of.length > 1 && wordings.size > 1) for (const w of wordings) throws[w] = common(ids, here.filter((r) => r.message === w).map((r) => r.breaks));
  }
  const fields = {};
  if (ids.length > 1) {
    for (const f of Object.keys(reference)) {
      const { [f]: _, ...without } = reference;
      const of = common(ids, [broken(ids, without), broken(ids, { ...reference, [f]: null })]);
      if (of.length === 1) [fields[f]] = of; else errors.push(`no one precondition speaks for the field ${f}`);
    }
  }
  const row = { ...(Object.keys(fields).length ? { fields } : {}), ...(Object.keys(throws).length ? { throws } : {}) };
  return { row: Object.keys(row).length ? row : null, errors };
}

const json = (root, path) => JSON.parse(readFileSync(join(root, path), 'utf8'));

/** The rows of every contracted package of the tree at `root`, and what could not be read. */
export function derive(root) {
  const rows = {}, errors = [];
  for (const id of readdirSync(join(root, 'algorithms')).sort()) {
    const dir = `algorithms/${id}`;
    if (!['contract.json', 'cases.json', 'algorithm.rhai'].every((f) => existsSync(join(root, dir, f)))) continue;
    const ids = json(root, `${dir}/contract.json`).declarations.contract.preconditions.map((p) => p.id);
    const own = `${dir}/tests/requests.json`;
    const requests = existsSync(join(root, own)) ? json(root, own).requests : [];
    const { row, errors: e } = rowOf(ids, readFileSync(join(root, dir, 'algorithm.rhai'), 'utf8'), json(root, `${dir}/cases.json`).cases[0].input, requests);
    if (row) rows[id] = row;
    errors.push(...e.map((m) => `${id}: ${m}`));
  }
  return { rows, errors };
}

export const render = (rows) => `${JSON.stringify(rows, null, 1)}\n`;

// ---- lists that only shrink -----------------------------------------------------------------

/** The ids of a list file, one per line; `#` starts a comment. */
export const idsOf = (text) => text.split('\n').map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean);

/** The ids a list file of the tree holds; none when it is not there. */
export const listed = (root, file) => (existsSync(join(root, file)) ? idsOf(readFileSync(join(root, file), 'utf8')) : []);

/** The ids a list file holds at a commit, or null when the commit does not have it. An unknown commit throws. */
export function listAt(root, file, rev) {
  const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (git('cat-file', '-e', `${rev}^{commit}`).status) throw new Error(`no commit ${rev}`);
  const r = git('show', `${rev}:${file}`);
  return r.status ? null : idsOf(r.stdout);
}

/** The ids a list gained since its base; none when the base did not have the list (null). */
export const addedTo = (file, list, base) => (base ? list.filter((id) => !base.includes(id)).map((id) => `${file}: ${id} was added; the list only shrinks`) : []);

/** Takes the lines whose id `stale` names out of a list file; says which. */
export function prune(root, file, stale) {
  if (!stale.length) return [];
  const text = readFileSync(join(root, file), 'utf8');
  writeFileSync(join(root, file), text.split('\n').filter((l) => !stale.includes(idsOf(l)[0])).join('\n'));
  return stale;
}

/** The entries that no longer wait: their package's row is written and every `throw` is reached. */
export const namedNow = (list, have, errors) => list.filter((id) => have[id] && !errors.some((e) => e.startsWith(`${id}: `)));

/**
 * What is wrong with the committed rows: a row that is not what the package's requests give, a row
 * of a package that needs none, a `throw` no request reaches, and a package without its row; the
 * last two are allowed to a package of `unnamed`, which may not grow past its `base`.
 */
export function judgeRows({ rows, errors }, have, unnamed, base = null) {
  const wait = new Set(unnamed);
  const out = errors.filter((e) => !wait.has(e.slice(0, e.indexOf(':'))));
  for (const id of [...new Set([...Object.keys(rows), ...Object.keys(have)])].sort()) {
    if (JSON.stringify(rows[id]) === JSON.stringify(have[id]) || (wait.has(id) && !have[id])) continue;
    out.push(`${REFUSALS}: ${id} is stale; run npm run contract`);
  }
  return [...out, ...namedNow(unnamed, have, errors).map((id) => `${UNNAMED}: ${id} has its row now; run npm run contract`), ...addedTo(UNNAMED, unnamed, base)];
}

export const refusalErrors = (root, rev = null) => judgeRows(derive(root), json(root, REFUSALS), listed(root, UNNAMED), rev ? listAt(root, UNNAMED, rev) : null);

// ---- what the package itself answers ----------------------------------------------------------

/** The preconditions a message names in its fixed form, `[precondition a or b: …]`. */
const namedIn = (message) => /\[precondition ([a-z0-9-]+(?: or [a-z0-9-]+)*): /.exec(message)?.[1].split(' or ') ?? [];

/**
 * What is wrong with the answer to a request the package says must be refused (`refused` of its
 * cases.json with a `validator`, or a request of tests/requests.json with its `refused` text).
 * The answer is the package's own, asked as a tool: accepted, or a crash of the script, is an error
 * like a refusal that names the wrong precondition or says something else than the file states.
 * @param {object} r the authored request
 * @param {string[]} ids the contract's preconditions
 * @param {{ reason: string, message: string } | null} e the refusal, null when it was answered
 * @param {boolean} waits the package is on `UNNAMED`: its refusal may name nothing yet
 */
export function judgeAnswer(r, ids, e, waits = false) {
  const who = r.id ?? 'a request';
  if (!e) return [`${who}: the package answers it`];
  if (e.reason === 'script_error') return [`${who}: the script crashes instead of refusing it: ${e.message}`];
  const out = [], want = r.schema ?? r.refused, said = e.message.replace(/ \[precondition .*$/s, ''), says = namedIn(e.message), breaks = broken(ids, asked(r));
  if (want !== undefined && said !== want) out.push(`${who}: the tool says "${said}", the file states "${want}"`);
  if (waits) return out;
  // a field the request may not have and the operation limit are no precondition; nor is a throw the contract does not share
  if (r.validator ? !says.includes(r.validator) : breaks.length && !['unknown_field', 'operation_limit'].includes(e.reason) && !says.some((n) => breaks.includes(n))) {
    out.push(`${who}: names ${says.join(', ') || 'nothing'}, breaks ${r.validator ?? breaks.join(', ')}: ${e.message}`);
  }
  return out;
}

/** Writes the rows and shortens the list; returns what was written and what could not be read. */
export function writeRefusals(root) {
  const { rows, errors } = derive(root), wait = listed(root, UNNAMED);
  writeFileSync(join(root, REFUSALS), render(rows));
  return { rows, pruned: prune(root, UNNAMED, namedNow(wait, rows, errors)), errors: errors.filter((e) => !wait.includes(e.slice(0, e.indexOf(':')))) };
}

/** Rows, a list and a tree with one planted defect each, and the refusal each must draw. */
export function refusalControls(root) {
  const tree = derive(root), have = json(root, REFUSALS), wait = listed(root, UNNAMED), [id] = Object.keys(have);
  const { [id]: row, ...without } = have, field = Object.keys(row.fields)[0];
  return [
    ['the committed rows pass', judgeRows(tree, have, wait), null],
    ['a package whose refusals name no precondition', judgeRows(tree, without, wait), `${id} is stale`],
    ['a field that names another precondition', judgeRows(tree, { ...have, [id]: { ...row, fields: { ...row.fields, [field]: 'planted' } } }, wait), `${id} is stale`],
    ['a throw that no request reaches', judgeRows({ ...tree, errors: [`${id}: no request reaches it`] }, have, wait), `${id}: no request`],
    ['a listed package that has its row', judgeRows(tree, have, [...wait, id]), `${UNNAMED}: ${id}`],
    ['the committed list passes against itself', judgeRows(tree, have, wait, wait), null],
    ['a package that lists itself', judgeRows({ ...tree, errors: ['planted-package: no request reaches it'] }, have, [...wait, 'planted-package'], wait), `${UNNAMED}: planted-package was added`],
  ].map(([name, errors, want]) => ({ name, errors, refused: want === null ? !errors.length : errors.some((e) => e.includes(want)) }));
}
