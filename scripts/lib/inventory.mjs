// The inventory of every algorithm-like entity (ADR 0032, rule project.algorithm-inventory).
// Pure derivation from files: nothing here is authored, nothing is a status label someone typed.
// A dimension is `real` (the evidence exists and says what the dimension claims), `partial`
// (something exists but not the whole claim, the reason is recorded), `missing` (nothing) or
// `n/a` (the dimension cannot apply, the reason is recorded). Counts are by dimension; they are
// never summed into one number.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitFrontMatter } from './catalogue.mjs';
import { entryFiles } from './contract.mjs';
import { judge as judgeI18n } from './i18n.mjs';

export const SCHEMA = 'algoglyph.inventory/v1';
export const DIMENSIONS = ['catalogue', 'rhai', 'runtime-checker', 'contract', 'lean', 'tests', 'pedagogy',
  'doc-en', 'doc-cs', 'trace', 'visualization', 'smart-cell', 'wasm', 'mcp'];
export const CLASSES = ['package', 'legacy-live', 'legacy-planned'];

const has = (root, p) => existsSync(join(root, p));
const read = (root, p) => readFileSync(join(root, p), 'utf8');
const dirs = (root, p) => (has(root, p) ? readdirSync(join(root, p), { withFileTypes: true }) : []);
const stripComments = (s) => s.replace(/\/\/[^\n]*/g, '');
const stripLean = (s) => s.replace(/\/-[\s\S]*?-\//g, '').replace(/--[^\n]*/g, '');

/** What an algorithm.lean structurally contains. Whether it compiles is the Lean gate's verdict, not this. */
export function leanStructure(text) {
  const code = stripLean(text);
  const theorems = [...code.matchAll(/^\s*(?:theorem|lemma)\s+([\w.']+)/gm)].map((m) => m[1]);
  const defs = [...code.matchAll(/^\s*(?:def|structure|inductive|abbrev)\s+([\w.']+)/gm)].map((m) => m[1]);
  const shortcuts = /\b(sorry|admit)\b|^\s*axiom\b/m.test(code);
  return { defs: defs.length, theorems: theorems.length, bridged: theorems.includes('rhai_refines_model'), shortcuts };
}

const d = (status, why) => (why ? { status, why } : { status });

/** The entries of the catalogue as {id, fm, body}, front matter read as the few scalar keys we need. */
function readEntries(root) {
  const out = new Map();
  // an entry is algorithms/<id>/README.md, or catalogue/entries/<id>.md until it moves (ADR 0021): one resolver
  for (const [id, rel] of [...entryFiles(root)].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const sp = splitFrontMatter(read(root, rel));
    const head = sp?.head ?? '';
    const top = (k) => new RegExp(`^${k}:\\s*(.+)$`, 'm').exec(head)?.[1]?.trim().replace(/^['"]|['"]$/g, '') ?? null;
    out.set(id, {
      id, status: top('status'), engine: top('engine'), taxonomy: top('taxonomy'),
      hasPedagogy: /^pedagogy:/m.test(head), hasContract: /^contract:/m.test(head),
      hasTrace: /^ {2}trace:/m.test(head), hasOracle: /^ {2}oracle:/m.test(head),
      exercises: /^ {2}exercises:/m.test(head),
      locales: [...head.matchAll(/^ {2}(en|cs):/gm)].map((m) => m[1]),
      body: sp?.body ?? '',
    });
  }
  return out;
}

/** The test files that name the algorithm: by file name (`<id>*.test.ts`) or an exact quoted id. */
function testIndex(root) {
  const files = dirs(root, 'test').map((x) => x.name).filter((n) => n.endsWith('.test.ts'));
  return files;
}

export function inventory(root) {
  const entries = readEntries(root);
  // a Rhai package is a folder with algorithm.rhai; a folder without one is an entry that moved (ADR 0021), still legacy
  const pkgIds = new Set(dirs(root, 'algorithms').filter((x) => x.isDirectory() && has(root, `algorithms/${x.name}/algorithm.rhai`)).map((x) => x.name));
  const tests = testIndex(root);
  // a custom plate, in its algorithm's folder (ADR 0021) or not yet
  const plates = new Map([
    ...dirs(root, 'src/plates').filter((x) => x.isDirectory()).map((x) => [x.name, `src/plates/${x.name}`]),
    ...dirs(root, 'algorithms').filter((x) => has(root, `algorithms/${x.name}/plate/plate.ts`)).map((x) => [x.name, `algorithms/${x.name}/plate`]),
  ]);
  const ids = [...new Set([...entries.keys(), ...pkgIds])].sort();
  const items = ids.map((id) => {
    const e = entries.get(id) ?? null;
    const pkg = pkgIds.has(id);
    const base = `algorithms/${id}`;
    const rhai = pkg && has(root, `${base}/algorithm.rhai`) ? stripComments(read(root, `${base}/algorithm.rhai`)) : null;
    const fns = rhai ? ['example', 'meta', 'run', 'check'].filter((f) => new RegExp(`\\bfn\\s+${f}\\s*\\(`).test(rhai)) : [];
    const localKernel = ['array', 'geometry', 'string', 'signal', 'stochastic'].includes(e?.engine) && has(root, `${base}/plate/${e.engine}.ts`);
    const kernel = e?.engine && has(root, `src/kernels/${e.engine}/${id}.ts`);
    const named = tests.filter((t) => t.startsWith(`${id}.`) || t.startsWith(`${id}-`));
    const lean = pkg && has(root, `${base}/algorithm.lean`) ? leanStructure(read(root, `${base}/algorithm.lean`)) : null;
    const contractJson = pkg && has(root, `${base}/contract.json`);
    // a locale is real only when the bilingual gate (scripts/i18n.mjs) judges the whole package: complete, fresh, links and examples real
    const i18n = pkg && has(root, `${base}/i18n`) ? judgeI18n(root, id).errors : null;
    const locale = (l) => (pkg && has(root, `${base}/i18n/${l}.md`)
      ? (i18n.length ? d('partial', `${base}/i18n/${l}.md exists; the gate refuses the package: ${i18n[0].code} ${i18n[0].where}`) : d('real', `${base}/i18n/${l}.md, judged complete and fresh by scripts/i18n.mjs`))
      : e?.locales.includes(l) ? d('partial', 'front matter names the locale; no package file') : d('missing'));
    const klass = pkg ? 'package' : e?.status === 'live' ? 'legacy-live' : 'legacy-planned';
    const dim = {
      catalogue: e ? d('real') : d('missing', 'package folder without a catalogue entry'),
      rhai: !pkg ? d(e?.status === 'planned' ? 'n/a' : 'missing', e?.status === 'planned' ? 'planned entry' : `${kernel ? `TypeScript kernel src/kernels/${e.engine}/${id}.ts` : plates.has(id) ? 'custom plate' : 'no implementation file'}, no Rhai package`)
        : fns.length === 4 ? d('real') : d('partial', `missing fn ${['example', 'meta', 'run', 'check'].filter((f) => !fns.includes(f)).join(', ')}`),
      'runtime-checker': !pkg ? d('n/a', 'no package')
        : e?.hasContract && e.hasOracle ? d('real', 'oracle outside the editable Rhai')
          : fns.includes('check') ? d('partial', 'only the editable check(), which a reader can rewrite to true') : d('missing'),
      contract: e?.hasContract && contractJson ? d('real') : e?.hasContract ? d('partial', 'declared, no compiled contract.json')
        : pkg ? d('missing', 'package without a contract block') : d('n/a', 'not a package'),
      lean: !pkg ? d('n/a', 'no package')
        : !lean ? d('missing')
          : lean.shortcuts ? d('partial', 'contains sorry/admit/axiom: the Lean gate refuses it')
            : lean.theorems ? d('real', `structure only: ${lean.theorems} theorem(s)${lean.bridged ? ', bridge theorem present' : ', model only'}; compilation is the Lean gate's verdict`)
              : d('partial', 'definitions only, no theorem'),
      tests: named.length ? d('real', `named test files: ${named.length}`)
        : pkg && e?.hasContract && has(root, 'test/contract-packages.test.ts') ? d('real', 'test/contract-packages.test.ts runs every contracted package: cases, walk edit, lying check()')
        : pkg ? d('partial', 'covered only by the generic package tests') : e?.status === 'planned' ? d('n/a', 'planned entry') : d('missing'),
      pedagogy: e?.hasPedagogy ? d(e.exercises ? 'real' : 'partial', e.exercises ? 'objectives and exercises' : 'no exercises') : (e?.status === 'planned' ? d('n/a', 'planned entry') : d('missing')),
      'doc-en': pkg && has(root, `${base}/README.md`) ? d('real', 'derived README (English)') : e?.body.trim() && e.status === 'live' ? d('partial', 'entry body only') : e?.status === 'planned' ? d('n/a', 'planned entry') : d('missing'),
      'doc-cs': locale('cs'),
      trace: e?.hasTrace ? d('real') : pkg ? d('missing', 'no declared trace adapter') : d('n/a', 'no package'),
      visualization: localKernel ? d('real', `${base}/plate/${e.engine}.ts via the ${e.engine} engine`)
        : plates.has(id) ? d('real', plates.get(id)) : pkg ? d('partial', 'generic Smart Cell views only') : e?.status === 'live' ? d('partial', 'engine-generic plate') : d('n/a', 'planned entry'),
      'smart-cell': pkg ? d('real', 'derived from the package (ADR 0015)') : d('n/a', 'no package'),
      wasm: pkg ? d('real', 'same runtime as WebAssembly (ADR 0015)') : d('n/a', 'no package'),
      mcp: pkg ? d('real', `capability algoglyph.${id} (ADR 0015)`) : d('n/a', 'no package'),
    };
    return { id, class: klass, engine: e?.engine ?? null, entryStatus: e?.status ?? null, taxonomy: e?.taxonomy ?? null,
      path: pkg ? base : e ? (entryFiles(root).get(id) ?? null) : null, dimensions: dim };
  });
  const summary = {};
  for (const c of CLASSES) {
    const of = items.filter((i) => i.class === c);
    summary[c] = { total: of.length, dimensions: Object.fromEntries(DIMENSIONS.map((k) => {
      const counts = { real: 0, partial: 0, missing: 0, 'n/a': 0 };
      for (const i of of) counts[i.dimensions[k].status]++;
      return [k, counts];
    })) };
  }
  // Committed form: packages in full; legacy entries as counts per dimension and the live ids (the
  // 2100 per-entry rows are rederived by `node scripts/inventory.mjs --write`, not stored).
  return { schema: SCHEMA, dimensions: DIMENSIONS, summary,
    legacyLive: items.filter((i) => i.class === 'legacy-live').map((i) => i.id),
    items: items.filter((i) => i.class === 'package') };
}

/** The migration ledger: per package, what blocks `contract` complete, and the legacy waiting list. */
export function ledger(inv) {
  const need = ['rhai', 'runtime-checker', 'contract', 'lean', 'tests', 'pedagogy', 'doc-cs', 'trace'];
  const rows = inv.items.filter((i) => i.class === 'package').map((i) => {
    const blockers = need.filter((k) => !['real'].includes(i.dimensions[k].status))
      .map((k) => ({ dimension: k, status: i.dimensions[k].status, why: i.dimensions[k].why ?? null }));
    return { id: i.id, state: blockers.length ? 'migrating' : 'migrated', blockers };
  });
  const legacy = inv.legacyLive;
  return { schema: 'algoglyph.migration-ledger/v1', packages: rows,
    legacyLive: { count: legacy.length, note: 'live entries with no Rhai package; each needs a package before any other dimension applies', ids: legacy },
    plannedCount: inv.summary['legacy-planned'].total };
}
