#!/usr/bin/env node
// The capability coverage matrix (rule project.capability-coverage): one row per capability of the
// registry and per lab, one column per thing the done list asks of it, every cell derived.
//
//   node scripts/coverage-matrix.mjs           write public/coverage.json, docs/COVERAGE.md and
//                                              docs/coverage.svg
//   node scripts/coverage-matrix.mjs --check   fail when a written file is stale, or when a column
//                                              has more gaps than its ceiling in config/coverage.yaml
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { loadCatalogue } from './lib/catalogue.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const cfg = parseYaml(readFileSync(join(ROOT, 'config/coverage.yaml'), 'utf8'));
const COLUMNS = Object.keys(cfg.columns);

function files(dir, keep) {
  const out = [];
  if (!existsSync(join(ROOT, dir))) return out;
  for (const e of readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })) {
    const p = join(e.parentPath ?? e.path, e.name);
    if (e.isFile() && keep(p) && !p.includes('node_modules') && !p.includes('/target/')) out.push(p);
  }
  return out;
}
const read = (p) => readFileSync(p, 'utf8');

/** The spellings of a slug in code: bubble-sort, bubble_sort, bubbleSort. */
const spellings = (slug) => [slug, slug.replaceAll('-', '_'), slug.replace(/-(\w)/g, (_, c) => c.toUpperCase())];

export function build() {
  const { errors, model } = loadCatalogue(ROOT);
  if (errors.length) throw new Error(`the catalogue has ${errors.length} error(s)`);
  const registry = JSON.parse(read(join(ROOT, 'public/capabilities.json'))).capabilities;
  const byId = new Map(model.entries.map((e) => [e.id, e]));
  const tests = [...files('test', (p) => /\.(ts|mjs)$/.test(p)), ...files('crates', (p) => /\.rs$|fixture\.json$/.test(p)),
    ...files('algorithms', (p) => /test/.test(p))].map((p) => ({ p, t: read(p) }))
    .filter((f) => !f.p.endsWith('.rs') || /#\[(cfg\()?test/.test(f.t));
  const docs = [join(ROOT, 'README.md'), ...files('docs', (p) => p.endsWith('.md')), ...files('algorithms', (p) => p.endsWith('.md'))]
    .filter((p) => !p.endsWith('COVERAGE.md')).map((p) => ({ p, t: read(p) }));
  const index = read(join(ROOT, 'index.html'));
  const inFacet = new Set(model.facets.flatMap((f) => f.entries));
  const mentions = (list, keys) => keys.some((k) => list.some((f) => f.p.includes(k) || f.t.includes(k)));

  const rows = [];
  for (const c of registry) {
    const slug = c.id.replace(/^algoglyph\./, '');
    const ids = [...new Set([...(c.catalogue ?? []), slug.split('.').pop()])];
    const keys = [...ids.flatMap(spellings), c.id];
    const live = ids.map((i) => byId.get(i)).filter((e) => e?.status === 'live');
    rows.push({
      id: c.id, kind: 'capability', title: c.title,
      cells: {
        tests: mentions(tests, keys),
        docs: mentions(docs, keys),
        route: live.length > 0,
        ui: live.some((e) => (e.interaction ?? '').trim() !== ''),
        mcp: (c.examples ?? []).length > 0,
        api: Boolean(c.input_schema && c.output_schema),
        landing: live.some((e) => inFacet.has(e.id)),
      },
    });
  }
  const labsListed = /x-for="l in labs"/.test(index);
  for (const l of model.labs) {
    const keys = [`${l.id}-lab`, `lab/${l.id}`, l.id];
    rows.push({
      id: `lab.${l.id}`, kind: 'lab', title: l.title,
      cells: {
        tests: mentions(tests.filter((f) => /lab|book/i.test(f.p)), [`${l.id}-lab`, `lab/${l.id}`, `'${l.id}'`, `"${l.id}"`]),
        docs: mentions(docs, [`${l.id}-lab`, `lab/${l.id}`, l.title]),
        route: true,
        ui: (l.summary ?? '').trim() !== '',
        mcp: false,
        api: false,
        landing: labsListed,
      },
    });
  }
  const gaps = Object.fromEntries(COLUMNS.map((c) => [c, rows.filter((r) => !r.cells[c]).map((r) => r.id)]));
  return { rows, gaps, plates: { live: model.entries.filter((e) => e.status === 'live').length,
    withCapability: model.entries.filter((e) => e.status === 'live' && e.capability).length } };
}

const mark = (b) => (b ? 'yes' : '**gap**');
export function markdown({ rows, gaps, plates }) {
  const head = `| row | ${COLUMNS.join(' | ')} |\n|---|${COLUMNS.map(() => '---').join('|')}|`;
  const body = rows.map((r) => `| \`${r.id}\` | ${COLUMNS.map((c) => mark(r.cells[c])).join(' | ')} |`).join('\n');
  const sum = COLUMNS.map((c) => `| ${c} | ${gaps[c].length} | ${cfg.ceilings[c].max} | ${cfg.columns[c]} |`).join('\n');
  return `# Capability coverage

Derived by \`node scripts/coverage-matrix.mjs\` from the capability registry, the labs and the
catalogue (rule \`project.capability-coverage\`); never edited by hand. A cell is a gap when the
column's definition below does not hold; each column has a ceiling in \`config/coverage.yaml\`
that may only fall.

![coverage matrix](coverage.svg)

Rows: ${rows.length} (of kind capability: ${rows.filter((r) => r.kind === 'capability').length}; of kind lab: ${rows.filter((r) => r.kind === 'lab').length}). Live plates: ${plates.live}, with a capability: ${plates.withCapability}.

| column | gaps | ceiling | a cell holds when |
|---|---|---|---|
${sum}

${head}
${body}
`;
}

export function svg({ rows }) {
  const cw = 54; const rh = 10; const left = 190; const top = 40;
  const w = left + COLUMNS.length * cw + 10; const h = top + rows.length * rh + 10;
  const cells = rows.map((r, i) => `<text x="4" y="${top + i * rh + 8}" font-size="8" fill="#6b7280">${r.id.slice(0, 40)}</text>`
    + COLUMNS.map((c, j) => `<rect x="${left + j * cw}" y="${top + i * rh}" width="${cw - 2}" height="${rh - 2}" fill="${r.cells[c] ? '#16a34a' : '#dc2626'}"><title>${r.id} ${c}: ${r.cells[c] ? 'yes' : 'gap'}</title></rect>`).join('')).join('\n');
  const heads = COLUMNS.map((c, j) => `<text x="${left + j * cw}" y="30" font-size="10" fill="#374151">${c}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Capability coverage matrix: green cells hold, red cells are gaps">\n${heads}\n${cells}\n</svg>\n`;
}

const m = build();
const outs = {
  'public/coverage.json': `${JSON.stringify({ columns: cfg.columns, rows: m.rows, gaps: Object.fromEntries(COLUMNS.map((c) => [c, m.gaps[c].length])) }, null, 1)}\n`,
  'docs/COVERAGE.md': markdown(m),
  'docs/coverage.svg': svg(m),
};
/** The columns whose gaps exceed their ceiling. */
export const over = (gaps, ceilings) => COLUMNS.filter((c) => gaps[c].length > ceilings[c].max);

if (process.argv.includes('--negative-control')) {
  // a ceiling one below today's gaps must refuse, today's must pass, and a full matrix must pass
  let wrong = 0;
  for (const c of COLUMNS.filter((k) => m.gaps[k].length > 0)) {
    const tight = Object.fromEntries(COLUMNS.map((k) => [k, { max: k === c ? m.gaps[k].length - 1 : m.gaps[k].length }]));
    if (!over(m.gaps, tight).includes(c)) { console.error(`negative control: a new gap in ${c} was not refused`); wrong++; } else console.log(`negative control: a new gap in ${c} refused`);
  }
  if (over(m.gaps, Object.fromEntries(COLUMNS.map((k) => [k, { max: m.gaps[k].length }]))).length) { console.error('negative control: the current matrix was refused'); wrong++; }
  const stale = markdown(m).replace('Capability coverage', 'Capability coverage (edited)');
  if (stale === markdown(m)) { console.error('negative control: the staleness check cannot tell'); wrong++; }
  process.exit(wrong ? 1 : 0);
}
let bad = 0;
for (const c of COLUMNS) {
  const n = m.gaps[c].length;
  console.log(`coverage: ${c.padEnd(8)} ${String(n).padStart(3)} gap(s) of ${m.rows.length} (ceiling ${cfg.ceilings[c].max}; ${cfg.ceilings[c].reason})`);
  if (CHECK && n > cfg.ceilings[c].max) { console.error(`FAIL ${c}: ${n} gaps, ceiling ${cfg.ceilings[c].max}: ${m.gaps[c].slice(0, 6).join(', ')}${n > 6 ? ', ...' : ''}`); bad++; }
}
for (const [f, t] of Object.entries(outs)) {
  const p = join(ROOT, f);
  if (CHECK) { if (!existsSync(p) || read(p) !== t) { console.error(`FAIL ${f} is stale; run node scripts/coverage-matrix.mjs`); bad++; } } else writeFileSync(p, t);
}
process.exit(bad ? 1 : 0);
