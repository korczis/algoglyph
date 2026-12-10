#!/usr/bin/env node
// The capability coverage matrix (rule project.capability-coverage): one row per capability of the
// registry and per lab, one column per thing the done list asks of it, every cell derived.
//
//   node scripts/capability-matrix.mjs           write public/capability-coverage.json, docs/CAPABILITY-COVERAGE.md and
//                                              docs/coverage.svg
//   node scripts/capability-matrix.mjs --check   fail when a written file is stale, or when a column
//                                              has more gaps than its ceiling in config/coverage.yaml
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { loadCatalogue } from './lib/catalogue.mjs';
import { folderGlobs, shippedBytes, shippedFiles } from './lib/shipped-bytes.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const cfg = parseYaml(readFileSync(join(ROOT, 'config/capability-coverage.yaml'), 'utf8'));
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
const rel = (p) => p.startsWith(ROOT) ? p.slice(ROOT.length + 1) : p;

/** The spellings of a slug in code: bubble-sort, bubble_sort, bubbleSort. */
const spellings = (slug) => [slug, slug.replaceAll('-', '_'), slug.replace(/-(\w)/g, (_, c) => c.toUpperCase())];

/** Named corpora of files a `mentions` column searches. */
function corpora() {
  const tests = [...files('test', (p) => /\.(ts|mjs)$/.test(p)), ...files('crates', (p) => /\.rs$|fixture\.json$/.test(p)),
    ...files('algorithms', (p) => /test/.test(p))].map((p) => ({ p: rel(p), t: read(p) }))
    .filter((f) => !f.p.endsWith('.rs') || /#\[(cfg\()?test/.test(f.t));
  const docs = [join(ROOT, 'README.md'), ...files('docs', (p) => p.endsWith('.md')), ...files('algorithms', (p) => p.endsWith('.md'))]
    .filter((p) => !p.endsWith('COVERAGE.md')).map((p) => ({ p: rel(p), t: read(p) }));
  return { tests, docs };
}

/** Sources of rows: each returns { id, kind, title, keys, entries, capability?, lab?, wing, bytes }. */
function rowsOf(model) {
  const byId = new Map(model.entries.map((e) => [e.id, e]));
  const out = [];
  for (const src of cfg.rows) {
    if (src.kind === 'capabilities') {
      for (const c of JSON.parse(read(join(ROOT, src.from))).capabilities) {
        const slug = c.id.replace(/^algoglyph\./, '');
        const ids = [...new Set([...(c.catalogue ?? []), slug.split('.').pop()])];
        const entries = ids.map((i) => byId.get(i)).filter(Boolean);
        out.push({ id: c.id, kind: 'capability', title: c.title, keys: [...ids.flatMap(spellings), c.id], entries,
          capability: c, wing: entries[0]?.path?.[0] ?? null, folder: `algorithms/${slug.split('.').pop()}` });
      }
    } else if (src.kind === 'labs') {
      for (const l of model.labs) {
        out.push({ id: `lab.${l.id}`, kind: 'lab', title: l.title, keys: [`${l.id}-lab`, `lab/${l.id}`], entries: [], lab: l, wing: 'labs', folder: null });
      }
    } else throw new Error(`coverage.yaml: unknown row source ${src.kind}`);
  }
  return out;
}

/** Where an entry's Markdown lives: catalogue/entries, or its algorithm's folder (ADR 0021). */
const entryFile = (id) => [`catalogue/entries/${id}.md`, `algorithms/${id}/README.md`].find((f) => existsSync(join(ROOT, f))) ?? 'catalogue/';

/** A cell: ok, the numerator and denominator it shows, and the files that are its evidence. */
const cell = (ok, n, d, evidence = []) => ({ ok, n, d, evidence: evidence.slice(0, 3) });

const kinds = {
  mentions(row, col, ctx) {
    const keys = row.kind !== 'lab' ? row.keys
      : row.keys.concat(col.source.corpus === 'docs' ? [row.title] : [`'${row.lab.id}'`, `"${row.lab.id}"`]);
    const pool = ctx.corpora[col.source.corpus].filter((f) => row.kind !== 'lab' || col.source.corpus !== 'tests' || /lab|book/i.test(f.p));
    const hits = pool.filter((f) => keys.some((k) => f.p.includes(k) || f.t.includes(k))).map((f) => f.p);
    return cell(hits.length > 0, hits.length, 1, hits);
  },
  entries(row, col) {
    if (row.kind === 'lab') {
      const ok = col.source.field === 'status' || (row.lab.summary ?? '').trim() !== '';
      return cell(ok, ok ? 1 : 0, 1, ['catalogue/labs.yaml']);
    }
    const { field, equals, nonempty } = col.source;
    const hits = row.entries.filter((e) => (nonempty ? String(e[field] ?? '').trim() !== '' : e[field] === equals));
    return cell(hits.length > 0, hits.length, Math.max(row.entries.length, 1), hits.map((e) => entryFile(e.id)));
  },
  registry(row, col) {
    if (row.kind === 'lab') return cell(false, 0, 1);
    const fields = col.source.field.split('+');
    const ok = fields.every((f) => { const v = row.capability[f]; return Array.isArray(v) ? v.length > 0 : Boolean(v); });
    const n = fields.length === 1 && Array.isArray(row.capability[fields[0]]) ? row.capability[fields[0]].length : Number(ok);
    return cell(ok, n, 1, ok ? ['public/capabilities.json'] : []);
  },
  facet(row, col, ctx) {
    if (row.kind === 'lab') return cell(ctx.labsListed, ctx.labsListed ? 1 : 0, 1, ['index.html']);
    const hits = row.entries.filter((e) => ctx.inFacet.has(e.id));
    return cell(hits.length > 0, hits.length, Math.max(row.entries.length, 1), ['catalogue/facets.yaml']);
  },
  budget(row, col, ctx) {
    const test = ctx.budgetTests.get(row.wing);
    // what the folder ships to the main thread, derived from the site's imports (lib/shipped-bytes.mjs)
    const bytes = row.folder ? shippedBytes(join(ROOT, row.folder), ctx.globs) : 0;
    const ok = Boolean(test) && bytes <= col.source.bytes_max;
    return cell(ok, bytes, col.source.bytes_max, test ? [test] : []);
  },
};

export function build() {
  const { errors, model } = loadCatalogue(ROOT);
  if (errors.length) throw new Error(`the catalogue has ${errors.length} error(s)`);
  const ctx = {
    corpora: corpora(),
    inFacet: new Set(model.facets.flatMap((f) => f.entries)),
    labsListed: /x-for="l in labs"/.test(read(join(ROOT, 'index.html'))),
    globs: folderGlobs(ROOT),
    budgetTests: new Map(readdirSync(join(ROOT, 'test/budget')).filter((f) => f.endsWith('.test.ts'))
      .map((f) => [f.replace('.test.ts', ''), `test/budget/${f}`])),
  };
  const rows = rowsOf(model).map((r) => ({
    id: r.id, kind: r.kind, title: r.title,
    cells: Object.fromEntries(COLUMNS.map((c) => [c, kinds[cfg.columns[c].source.kind](r, cfg.columns[c], ctx)])),
  }));
  const gaps = Object.fromEntries(COLUMNS.map((c) => [c, rows.filter((r) => !r.cells[c].ok).map((r) => r.id)]));
  return { rows, gaps, plates: { live: model.entries.filter((e) => e.status === 'live').length,
    withCapability: model.entries.filter((e) => e.status === 'live' && e.capability).length } };
}

const text = (c, col) => {
  const ev = c.evidence[0];
  const shown = col === 'perf' ? `${(c.n / 1024).toFixed(1)} KiB of ${(c.d / 1024).toFixed(0)}` : `${c.n} of ${c.d}`;
  const label = c.ok ? shown : `**gap** ${shown}`;
  return ev ? `[${label}](../${ev})` : label;
};
export function markdown({ rows, gaps, plates }) {
  const head = `| row | ${COLUMNS.map((c) => `${c} (${cfg.columns[c].state})`).join(' | ')} |\n|---|${COLUMNS.map(() => '---').join('|')}|`;
  const body = rows.map((r) => `| \`${r.id}\` | ${COLUMNS.map((c) => text(r.cells[c], c)).join(' | ')} |`).join('\n');
  const sum = COLUMNS.map((c) => `| ${c} | ${cfg.columns[c].state} | ${rows.length - gaps[c].length} of ${rows.length} | ${gaps[c].length} | ${cfg.ceilings[c].max} | ${cfg.columns[c].holds} |`).join('\n');
  return `# Capability coverage

Derived by \`node scripts/capability-matrix.mjs\` from the capability registry, the labs and the
catalogue (rule \`project.capability-coverage\`); never edited by hand. Each column proves one of the
epistemic states (${cfg.states.join(', ')}); each cell is a numerator and a denominator linked to its
evidence, and a column has a ceiling in \`config/coverage.yaml\` that may only fall. There is no
percentage: a cell either holds or is a gap. Latency is not stored here, because it depends on load;
the browser gate measures it live.

![coverage matrix](capability-coverage.svg)

Rows: ${rows.length} (of kind capability: ${rows.filter((r) => r.kind === 'capability').length}; of kind lab: ${rows.filter((r) => r.kind === 'lab').length}). Live plates: ${plates.live}, with a capability: ${plates.withCapability}.

| column | state | holds for | gaps | ceiling | a cell holds when |
|---|---|---|---|---|---|
${sum}

${head}
${body}
`;
}

export function svg({ rows }) {
  const cw = 54; const rh = 10; const left = 190; const top = 40;
  const w = left + COLUMNS.length * cw + 10; const h = top + rows.length * rh + 10;
  const cells = rows.map((r, i) => `<text x="4" y="${top + i * rh + 8}" font-size="8" fill="#6b7280">${r.id.slice(0, 40)}</text>`
    + COLUMNS.map((c, j) => `<rect x="${left + j * cw}" y="${top + i * rh}" width="${cw - 2}" height="${rh - 2}" fill="${r.cells[c].ok ? '#16a34a' : '#dc2626'}"><title>${r.id} ${c} (${cfg.columns[c].state}): ${r.cells[c].ok ? 'holds' : 'gap'}, ${r.cells[c].n} of ${r.cells[c].d}</title></rect>`).join('')).join('\n');
  const heads = COLUMNS.map((c, j) => `<text x="${left + j * cw}" y="30" font-size="9" fill="#374151">${c}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Capability coverage matrix: green cells hold, red cells are gaps">\n${heads}\n${cells}\n</svg>\n`;
}

const m = build();
const outs = {
  'public/capability-coverage.json': `${JSON.stringify({ states: cfg.states, columns: Object.fromEntries(COLUMNS.map((c) => [c, { state: cfg.columns[c].state, holds: cfg.columns[c].holds }])), rows: m.rows, gaps: Object.fromEntries(COLUMNS.map((c) => [c, m.gaps[c].length])) }, null, 1)}\n`,
  'docs/CAPABILITY-COVERAGE.md': markdown(m),
  'docs/capability-coverage.svg': svg(m),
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
  // the perf measure counts what ships and only that: a planted oversized plate module fails the
  // budget, an oversized README beside it does not, and a module only the plate imports is counted
  {
    const dir = mkdtempSync(join(tmpdir(), 'shipped-'));
    const max = cfg.columns.perf.source.bytes_max;
    mkdirSync(join(dir, 'plate'));
    writeFileSync(join(dir, 'plate/plate.ts'), "import { x } from './big';\nexport default x;\n");
    writeFileSync(join(dir, 'plate/big.ts'), `export const x = '${'a'.repeat(max)}';\n`);
    writeFileSync(join(dir, 'README.md'), 'r'.repeat(max * 2));
    const globs = folderGlobs(ROOT), bytes = shippedBytes(dir, globs);
    const names = shippedFiles(dir, globs).map((p) => p.slice(dir.length + 1));
    if (!(bytes > max)) { console.error('negative control: an oversized plate module was not counted'); wrong++; } else console.log('negative control: an oversized plate module fails the budget');
    if (names.includes('README.md')) { console.error('negative control: a README was counted as shipped'); wrong++; }
    if (!names.includes('plate/big.ts')) { console.error('negative control: a module the plate imports was not counted'); wrong++; }
    rmSync(dir, { recursive: true, force: true });
  }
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
  if (CHECK) { if (!existsSync(p) || read(p) !== t) { console.error(`FAIL ${f} is stale; run node scripts/capability-matrix.mjs`); bad++; } } else writeFileSync(p, t);
}
process.exit(bad ? 1 : 0);
