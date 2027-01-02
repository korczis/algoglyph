#!/usr/bin/env node
// The capability coverage matrix (rule project.capability-coverage): one row per capability of the
// registry, per lab and per algorithm folder, one column per thing the done list asks of it, every
// cell derived; a column that does not apply to a row kind is a not-applicable cell with a reason.
//
//   node scripts/capability-matrix.mjs           write public/capability-coverage.json, docs/CAPABILITY-COVERAGE.md and
//                                              docs/capability-coverage.svg
//   node scripts/capability-matrix.mjs --check   fail when a written file is stale, when a column has
//                                              more gaps than its ceiling in config/capability-coverage.yaml,
//                                              or when the reason of an algorithm folder or a lab without a
//                                              tool, or of a tool without an entry, is missing or stale
//   node scripts/capability-matrix.mjs --callable [--base <rev>]   fail when fewer live entries are
//                                              callable as an MCP tool than at <rev> (default: the
//                                              merge base with origin/main); exit 2 without a base
//   node scripts/capability-matrix.mjs --negative-control   prove each of those refusals on planted data
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { entryTools, folderTools, judgeFolders, judgeTools, labReasons, overCeilings, parseReasons, toolName, toolTargets, withOwed } from './lib/algorithm-tools.mjs';
import { readOwed } from './lib/algo-complete.mjs';
import { callableAt, callableOf, callableRefusal, defaultBase } from './lib/callable.mjs';
import { loadCatalogue } from './lib/catalogue.mjs';
import { judgeLabs, labTools, liveMembers, typescriptOnly } from './lib/lab-tools.mjs';
import { authoredText, loadConfig } from './lib/trunk-derived.mjs';
import { silent } from './lib/inputs.mjs';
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
  // the README's derived regions are written from this matrix: as evidence they would be a circle
  const derived = loadConfig(ROOT);
  const tests = [...files('test', (p) => /\.(ts|mjs)$/.test(p)), ...files('crates', (p) => /\.rs$|fixture\.json$/.test(p)),
    ...files('algorithms', (p) => /test/.test(p))].map((p) => ({ p: rel(p), t: read(p) }))
    .filter((f) => !f.p.endsWith('.rs') || /#\[(cfg\()?test/.test(f.t));
  const docs = [join(ROOT, 'README.md'), ...files('docs', (p) => p.endsWith('.md')), ...files('algorithms', (p) => p.endsWith('.md'))]
    .filter((p) => !p.endsWith('COVERAGE.md')).map((p) => ({ p: rel(p), t: authoredText(derived, rel(p), read(p)) }));
  return { tests, docs };
}

/** The algorithm folders (ADR 0021): every directory under algorithms/. */
const algorithmFolders = () => readdirSync(join(ROOT, 'algorithms'), { withFileTypes: true })
  .filter((e) => e.isDirectory()).map((e) => e.name).sort();

/**
 * Which served tool belongs to each algorithm folder (scripts/lib/algorithm-tools.mjs): the links
 * the registry states (Rhai origin.path, Rust catalogue), checked against the capability a folder's
 * README names, and the written reasons of the folders without one.
 */
function folderModel(model, capabilities) {
  const folders = algorithmFolders();
  const declared = new Map(model.entries.filter((e) => e.capability && folders.includes(e.id)).map((e) => [e.id, e.capability]));
  const { tools, errors } = folderTools(folders, capabilities, declared);
  const file = Object.values(cfg.columns).find((c) => c.source.kind === 'folder-tool')?.source.reasons;
  const parsed = file ? parseReasons(read(join(ROOT, file))) : { reasons: new Map(), errors: [] };
  const reasons = withOwed(parsed.reasons, folders, tools, readOwed(ROOT)?.owed ?? {});
  return { folders, tools, errors: [...errors, ...parsed.errors.map((e) => `${file} ${e}`)], reasons, reasonsFile: file,
    ...judgeFolders(folders, tools, reasons) };
}

/**
 * Which labs a served capability runs, the written reasons of the others and what is wrong with
 * them (scripts/lib/lab-tools.mjs, ADR 0038).
 */
function labModel(model, capabilities) {
  const file = cfg.rows.find((r) => r.kind === 'labs').reasons;
  const { tools, errors } = labTools(model.labs, capabilities);
  const parsed = parseReasons(read(join(ROOT, file)));
  const only = (lab) => typescriptOnly(ROOT, model, lab);
  return { labs: model.labs, tools, reasons: parsed.reasons, only, file,
    refusals: [...errors, ...parsed.errors.map((e) => `${file} ${e}`), ...judgeLabs(model.labs, tools, parsed.reasons, only)] };
}

/**
 * The tools that belong to no entry: their written reasons, and what is wrong with them
 * (config/tool-entry-reasons.txt); the reason of a lab's tool is derived (labReasons).
 */
function toolModel(model, capabilities) {
  const file = cfg.rows.find((r) => r.kind === 'capabilities').reasons;
  const { reasons, errors } = parseReasons(read(join(ROOT, file)));
  const entries = new Set(model.entries.map((e) => e.id));
  const derived = labReasons(capabilities, (lab) => liveMembers(model, lab).map((e) => e.id));
  const judge = (caps, why) => judgeTools(caps, entries, why, derived).map((e) => `${file}: ${e}`);
  return { file, reasons, derived, judge, capabilities, refusals: [...errors.map((e) => `${file} ${e}`), ...judge(capabilities, reasons)] };
}

/** Sources of rows: each returns { id, kind, title, keys, entries, capability?, lab?, wing, bytes }. */
function rowsOf(model, capabilities, fm, lm) {
  const byId = new Map(model.entries.map((e) => [e.id, e]));
  // the folder of a capability is the one whose tool it is, never a folder with a similar name
  const folderOf = new Map([...fm.tools].flatMap(([f, ts]) => ts.map((t) => [t.id, `algorithms/${f}`])));
  const out = [];
  for (const src of cfg.rows) {
    if (src.kind === 'capabilities') {
      for (const c of capabilities) {
        // its entries are those the registry names, never one with a similar name
        const ids = [...new Set(toolTargets(c).map((t) => t.id))];
        const entries = ids.map((i) => byId.get(i)).filter(Boolean);
        // a capability that runs a comparison lab has that lab's page, summary and budget suite
        const lab = model.labs.find((l) => l.id === c.cell?.origin?.lab);
        out.push({ id: c.id, kind: 'capability', title: c.title, keys: [...ids.flatMap(spellings), c.id, toolName(c.id)], entries,
          capability: c, lab, wing: lab ? 'labs' : entries[0]?.path?.[0] ?? null, folder: folderOf.get(c.id) ?? null });
      }
    } else if (src.kind === 'labs') {
      for (const l of model.labs) {
        out.push({ id: `lab.${l.id}`, kind: 'lab', title: l.title, keys: [`${l.id}-lab`, `lab/${l.id}`], entries: [], lab: l, wing: 'labs', folder: null,
          capability: capabilities.find((c) => lm.tools.get(l.id).includes(c.id)) });
      }
    } else if (src.kind === 'algorithms') {
      for (const f of fm.folders) {
        out.push({ id: `algorithms/${f}`, kind: 'algorithm', title: byId.get(f)?.title ?? f, keys: [], entries: [], wing: null,
          folder: `algorithms/${f}`, slug: f });
      }
    } else throw new Error(`capability-coverage.yaml: unknown row source ${src.kind}`);
  }
  return out;
}

/** The not-applicable rule of a row kind and a column, or -1 when the column judges that kind. */
const naIndex = (kind, col) => (cfg.not_applicable ?? []).findIndex((n) => n.rows.includes(kind) && n.columns.includes(col));

/** Where an entry's Markdown lives: catalogue/entries, or its algorithm's folder (ADR 0021). */
const entryFile = (id) => [`catalogue/entries/${id}.md`, `algorithms/${id}/README.md`].find((f) => existsSync(join(ROOT, f))) ?? 'catalogue/';

/** A cell: ok, the numerator and denominator it shows, the files that are its evidence and a note. */
const cell = (ok, n, d, evidence = [], note) => ({ ok, n, d, evidence: evidence.slice(0, 3), ...(note ? { note } : {}) });

const kinds = {
  mentions(row, col, ctx) {
    const keys = row.kind !== 'lab' ? row.keys
      : row.keys.concat(col.source.corpus === 'docs' ? [row.title] : [`'${row.lab.id}'`, `"${row.lab.id}"`]);
    const pool = ctx.corpora[col.source.corpus].filter((f) => row.kind !== 'lab' || col.source.corpus !== 'tests' || /lab|book/i.test(f.p));
    const hits = pool.filter((f) => keys.some((k) => f.p.includes(k) || f.t.includes(k))).map((f) => f.p);
    return cell(hits.length > 0, hits.length, 1, hits);
  },
  entries(row, col) {
    if (row.lab) {
      const ok = col.source.field === 'status' || (row.lab.summary ?? '').trim() !== '';
      return cell(ok, ok ? 1 : 0, 1, ['catalogue/labs.yaml']);
    }
    const { field, equals, nonempty } = col.source;
    const hits = row.entries.filter((e) => (nonempty ? String(e[field] ?? '').trim() !== '' : e[field] === equals));
    return cell(hits.length > 0, hits.length, Math.max(row.entries.length, 1), hits.map((e) => entryFile(e.id)));
  },
  registry(row, col, ctx) {
    if (!row.capability) return cell(false, 0, 1, [ctx.labs.file], ctx.labs.reasons.get(row.lab.id) ?? 'no reason written');
    const fields = col.source.field.split('+');
    const ok = fields.every((f) => { const v = row.capability[f]; return Array.isArray(v) ? v.length > 0 : Boolean(v); });
    const n = fields.length === 1 && Array.isArray(row.capability[fields[0]]) ? row.capability[fields[0]].length : Number(ok);
    return cell(ok, n, 1, ok ? ['public/capabilities.json'] : []);
  },
  facet(row, col, ctx) {
    if (row.lab) return cell(ctx.labsListed, ctx.labsListed ? 1 : 0, 1, ['index.html']);
    const hits = row.entries.filter((e) => ctx.inFacet.has(e.id));
    return cell(hits.length > 0, hits.length, Math.max(row.entries.length, 1), ['catalogue/facets.yaml']);
  },
  'folder-tool'(row, col, ctx) {
    const tools = ctx.folders.tools.get(row.slug) ?? [];
    if (tools.length) return cell(true, tools.length, 1, tools.map((t) => t.evidence), tools.map((t) => t.id).join(', '));
    return cell(false, 0, 1, [col.source.reasons], ctx.folders.reasons.get(row.slug) ?? 'no reason written');
  },
  budget(row, col, ctx) {
    const test = ctx.budgetTests.get(row.wing);
    // what the folder ships to the main thread, derived from the site's imports (lib/shipped-bytes.mjs)
    const bytes = row.folder ? shippedBytes(join(ROOT, row.folder), ctx.globs) : 0;
    const ok = Boolean(test) && bytes <= col.source.bytes_max;
    return cell(ok, bytes, col.source.bytes_max, test ? [test] : []);
  },
};

/**
 * The matrix. `derived: false` leaves out the derived facets (catalogue/facets.yaml `from:`), so the
 * negative control can prove which landing cells the served-tools facet holds.
 */
export function build({ derived = true } = {}) {
  const { errors, model } = loadCatalogue(ROOT);
  if (errors.length) throw new Error(`the catalogue has ${errors.length} error(s)`);
  const capabilities = JSON.parse(read(join(ROOT, cfg.rows.find((r) => r.kind === 'capabilities').from))).capabilities;
  const folders = folderModel(model, capabilities);
  const labs = labModel(model, capabilities);
  const tools = toolModel(model, capabilities);
  const ctx = {
    folders,
    labs,
    corpora: corpora(),
    inFacet: new Set(model.facets.filter((f) => derived || !f.from).flatMap((f) => f.entries)),
    labsListed: /x-for="l in labs"/.test(read(join(ROOT, 'index.html'))),
    globs: folderGlobs(ROOT),
    budgetTests: new Map(readdirSync(join(ROOT, 'test/budget')).filter((f) => f.endsWith('.test.ts'))
      .map((f) => [f.replace('.test.ts', ''), `test/budget/${f}`])),
  };
  const rows = rowsOf(model, capabilities, folders, labs).map((r) => ({
    id: r.id, kind: r.kind, title: r.title,
    cells: Object.fromEntries(COLUMNS.map((c) => {
      const na = naIndex(r.kind, c);
      return [c, na >= 0 ? { ok: null, na } : kinds[cfg.columns[c].source.kind](r, cfg.columns[c], ctx)];
    })),
  }));
  const gaps = Object.fromEntries(COLUMNS.map((c) => [c, rows.filter((r) => r.cells[c].ok === false).map((r) => r.id)]));
  const applicable = Object.fromEntries(COLUMNS.map((c) => [c, rows.filter((r) => r.cells[c].ok !== null).length]));
  return { rows, gaps, applicable, folders, labs, tools, plates: { live: model.entries.filter((e) => e.status === 'live').length,
    callable: callableOf(model).ids, silent: silent(model.entries) } };
}

/** The row kinds in the order the sources list them, each with its heading. */
const HEADINGS = { capability: 'Capabilities', lab: 'Labs', algorithm: 'Algorithm folders' };
const kindsOf = (rows) => [...new Set(rows.map((r) => r.kind))];
/** The columns that judge a row kind (the others are not applicable to it). */
const columnsOf = (kind) => COLUMNS.filter((c) => naIndex(kind, c) < 0);
const esc = (s) => String(s).replaceAll('|', '\\|');

const text = (c, col) => {
  if (c.ok === null) return 'n/a';
  const ev = c.evidence[0];
  const shown = col === 'perf' ? `${(c.n / 1024).toFixed(1)} KiB of ${(c.d / 1024).toFixed(0)}` : `${c.n} of ${c.d}`;
  const label = c.ok ? shown : `**gap** ${shown}`;
  const linked = ev ? `[${label}](../${ev})` : label;
  return c.note ? `${linked}: ${esc(c.note)}` : linked;
};
export function markdown({ rows, gaps, applicable, plates, folders }) {
  const sum = COLUMNS.map((c) => `| ${c} | ${cfg.columns[c].state} | ${applicable[c] - gaps[c].length} of ${applicable[c]} | ${gaps[c].length} | ${cfg.ceilings[c].max} | ${esc(cfg.columns[c].holds)} |`).join('\n');
  const sections = kindsOf(rows).map((kind) => {
    const cols = columnsOf(kind);
    const of = rows.filter((r) => r.kind === kind);
    const na = (cfg.not_applicable ?? []).filter((n) => n.rows.includes(kind))
      .map((n) => `Not applicable to these rows: ${n.columns.join(', ')}, because ${n.reason}.`).join('\n\n');
    const lead = kind === 'algorithm'
      ? `${folders.covered.length} of ${folders.folders.length} folders can be tried over MCP; the other ${folders.uncovered.length} each carry a reason, written in \`${folders.reasonsFile}\` or read from \`config/algorithm-completeness.yaml\`.\n\n` : '';
    const head = `| row | ${cols.map((c) => `${c} (${cfg.columns[c].state})`).join(' | ')} |\n|---|${cols.map(() => '---').join('|')}|`;
    const body = of.map((r) => `| \`${r.id}\` | ${cols.map((c) => text(r.cells[c], c)).join(' | ')} |`).join('\n');
    return `## ${HEADINGS[kind]} (${of.length})\n\n${lead}${na ? `${na}\n\n` : ''}${head}\n${body}\n`;
  }).join('\n');
  return `# Capability coverage

Derived by \`node scripts/capability-matrix.mjs\` from the capability registry, the labs, the
algorithm folders and the catalogue (rule \`project.capability-coverage\`); never edited by hand.
Each column proves one of the epistemic states (${cfg.states.join(', ')}); each cell is a numerator
and a denominator linked to its evidence, and a column has a ceiling in
\`config/capability-coverage.yaml\` that may only fall. There is no percentage: a cell holds, is a
gap, or is not applicable to its row's kind for a written reason. Latency is not stored here,
because it depends on load; the browser gate measures it live.

![coverage matrix](capability-coverage.svg)

Rows: ${rows.length} (${kindsOf(rows).map((k) => `of kind ${k}: ${rows.filter((r) => r.kind === k).length}`).join('; ')}). Live plates: ${plates.live}, callable as an MCP tool of their own: ${plates.callable.length} (the facet \`served-tools\`, \`#/try-mcp\`).

Of the live plates above, ${plates.live - plates.silent.length} say in their entry what their inputs change (\`interaction\`); what each one takes is derived for all of them (\`catalogue/inputs.json\`). Without a sentence: ${plates.silent.length}, ceiling ${cfg.plates.interaction.max}.

| column | state | holds for | gaps | ceiling | a cell holds when |
|---|---|---|---|---|---|
${sum}

${sections}`;
}

export function svg({ rows }) {
  const cw = 54; const rh = 10; const label = 190;
  const blocks = []; let y = 14; let w = 0;
  for (const kind of kindsOf(rows)) {
    const cols = columnsOf(kind);
    const of = rows.filter((r) => r.kind === kind);
    // a kind judged by one column is laid out in lanes, so a long list stays readable
    const lanes = cols.length === 1 ? 3 : 1;
    const per = Math.ceil(of.length / lanes);
    const laneW = label + cols.length * cw + 10;
    w = Math.max(w, lanes * laneW);
    blocks.push(`<text x="4" y="${y + 8}" font-size="10" font-weight="bold" fill="#111827">${HEADINGS[kind]} (${of.length})</text>`);
    y += 14;
    for (let l = 0; l < lanes; l++) blocks.push(cols.map((c, j) => `<text x="${l * laneW + label + j * cw}" y="${y + 8}" font-size="9" fill="#374151">${c}</text>`).join(''));
    y += 14;
    of.forEach((r, i) => {
      const x0 = Math.floor(i / per) * laneW; const yy = y + (i % per) * rh;
      blocks.push(`<text x="${x0 + 4}" y="${yy + 8}" font-size="8" fill="#6b7280">${r.id.slice(0, 40)}</text>`
        + cols.map((c, j) => `<rect x="${x0 + label + j * cw}" y="${yy}" width="${cw - 2}" height="${rh - 2}" fill="${r.cells[c].ok ? '#16a34a' : '#dc2626'}"><title>${r.id} ${c} (${cfg.columns[c].state}): ${r.cells[c].ok ? 'holds' : 'gap'}, ${r.cells[c].n} of ${r.cells[c].d}${r.cells[c].note ? `: ${r.cells[c].note}` : ''}</title></rect>`).join(''));
    });
    y += per * rh + 10;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${y}" viewBox="0 0 ${w} ${y}" role="img" aria-label="Capability coverage matrix: green cells hold, red cells are gaps; a column that does not apply to a kind of row is not drawn for it">\n${blocks.join('\n')}\n</svg>\n`;
}

/** The columns whose gaps exceed their ceiling. */
export const over = (gaps, ceilings) => overCeilings(COLUMNS, gaps, ceilings);

/** The refusal of live plates without a sentence past their ceiling, or null. */
export const silentRefusal = (ids, max) => (ids.length > max
  ? `${ids.length} live plates have no \`interaction\`, ceiling ${max}: say in the entry what its inputs change (${ids.slice(0, 6).join(', ')}${ids.length > 6 ? ', ...' : ''})` : null);

/** The refusals of the algorithm folders' reasons: data errors, missing reasons and stale reasons. */
export const folderRefusals = (fm) => [
  ...fm.errors,
  ...fm.missing.map((f) => `algorithms/${f}/ has no MCP tool and no reason in ${fm.reasonsFile}`),
  ...fm.stale.map((s) => `${fm.reasonsFile} has a stale reason for ${s.folder}: ${s.why}`),
];

function negativeControl(m) {
  // a ceiling one below today's gaps must refuse, today's must pass, and a full matrix must pass
  let wrong = 0;
  const expect = (ok, yes, no) => { if (ok) console.log(`negative control: ${yes}`); else { console.error(`negative control: ${no}`); wrong++; } };
  for (const c of COLUMNS.filter((k) => m.gaps[k].length > 0)) {
    const tight = Object.fromEntries(COLUMNS.map((k) => [k, { max: k === c ? m.gaps[k].length - 1 : m.gaps[k].length }]));
    expect(over(m.gaps, tight).includes(c), `a new gap in ${c} refused`, `a new gap in ${c} was not refused`);
  }
  expect(!over(m.gaps, Object.fromEntries(COLUMNS.map((k) => [k, { max: m.gaps[k].length }]))).length, 'the current matrix passes', 'the current matrix was refused');
  const quiet = m.plates.silent;
  expect(silentRefusal([...quiet, 'planted-plate'], quiet.length) !== null && silentRefusal(quiet, quiet.length) === null,
    'one more live plate without a sentence refused', 'a live plate without a sentence was not refused');
  // the callable figure: a tool gone from the registry lowers it and is refused by name; no fall passes
  {
    const { callable } = m.plates;
    const caps = JSON.parse(read(join(ROOT, 'public/capabilities.json'))).capabilities;
    const held = entryTools(callable, caps);
    const lost = callable.find((id) => held.get(id).length === 1);
    const fewer = [...entryTools(callable, caps.filter((c) => toolName(c.id) !== held.get(lost)[0])).keys()];
    expect(callableRefusal(fewer, callable)?.includes(lost), 'a live entry that lost its tool refused', 'a live entry that lost its tool was not refused');
    expect(callableRefusal(callable, callable) === null && callableRefusal(callable, fewer) === null,
      'the same and a higher callable figure pass', 'a callable figure that did not fall was refused');
  }
  // the derived facet (from: served-tools) is what holds the landing cells of the tools' entries
  const bare = build({ derived: false });
  expect(bare.gaps.landing.length > cfg.ceilings.landing.max,
    `without the derived facets the landing column has ${bare.gaps.landing.length} gaps, past its ceiling ${cfg.ceilings.landing.max}`,
    'the landing column holds its ceiling without the derived facets, so they hold nothing');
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
  expect(stale !== markdown(m), 'an edited derived file is told apart', 'the staleness check cannot tell');
  // the algorithm folders: today's reasons pass, and each planted defect is refused
  const fm = m.folders;
  expect(folderRefusals(fm).length === 0, 'every folder has a tool or a reason, and no reason is stale', 'the current folders were refused');
  const planted = [...fm.folders, 'planted-folder'];
  const extra = { ...fm, ...judgeFolders(planted, fm.tools, fm.reasons) };
  expect(folderRefusals(extra).some((e) => e.includes('planted-folder')), 'a folder with no tool and no reason refused', 'a folder with no tool and no reason was not refused');
  const covered = fm.covered[0];
  const withCovered = new Map([...fm.reasons, [covered, 'planted']]);
  expect(folderRefusals({ ...fm, ...judgeFolders(fm.folders, fm.tools, withCovered) }).some((e) => e.includes(`stale reason for ${covered}`)),
    'a reason for a folder that has a tool refused', 'a reason for a folder that has a tool was not refused');
  const withGone = new Map([...fm.reasons, ['no-such-folder', 'planted']]);
  expect(folderRefusals({ ...fm, ...judgeFolders(fm.folders, fm.tools, withGone) }).some((e) => e.includes('stale reason for no-such-folder')),
    'a reason for a folder that does not exist refused', 'a reason for a folder that does not exist was not refused');
  const rust = [...fm.tools].find(([, ts]) => ts.some((t) => t.via === 'catalogue'));
  if (rust) {
    const lying = new Map([[fm.uncovered[0].folder, rust[1][0].id]]);
    const caps = JSON.parse(read(join(ROOT, 'public/capabilities.json'))).capabilities;
    expect(folderTools(fm.folders, caps, lying).errors.length > 0, 'a README naming a capability that does not name its folder refused',
      'a README naming a capability that does not name its folder was not refused');
  }
  // the labs: today's reasons pass, and each planted defect is refused
  const lm = m.labs;
  const judged = (tools, reasons, labs = lm.labs) => judgeLabs(labs, tools, reasons, lm.only);
  expect(lm.refusals.length === 0, 'every lab has a tool or a true reason', 'the current labs were refused');
  const callable = [...lm.tools].find(([, t]) => t.length)[0];
  const [reasoned, reason] = [...lm.reasons][0];
  const without = new Map([...lm.reasons].filter(([l]) => l !== reasoned));
  for (const [what, got, want] of [
    ['a lab with no tool and no reason', judged(lm.tools, without), `the lab ${reasoned} has no MCP tool and no reason`],
    ['a lab whose tool is gone, with no reason', judged(new Map([...lm.tools, [callable, []]]), lm.reasons), `the lab ${callable} has no MCP tool and no reason`],
    ['a reason for a lab that has a tool', judged(lm.tools, new Map([...lm.reasons, [callable, reason]])), `stale reason for the lab ${callable}: it has a tool now`],
    ['a reason for a lab that does not exist', judged(lm.tools, new Map([...lm.reasons, ['no-such-lab', reason]])), 'stale reason for the lab no-such-lab'],
    ['a reason that does not list the entries it is about', judged(lm.tools, new Map([...lm.reasons, [reasoned, 'nobody asked']])), `the reason of the lab ${reasoned} is not`],
    ['a reason that names an entry which has a package', judged(lm.tools, new Map([...lm.reasons, [reasoned, reason.replace('TypeScript only: ', 'TypeScript only: dijkstra, ')]])), `stale reason for the lab ${reasoned}: it lists dijkstra`],
  ]) expect(got.some((e) => e.startsWith(want)), `${what} refused`, `${what} was not refused`);
  // the tools without an entry: today's reasons pass, and each planted defect is refused
  const tm = m.tools;
  expect(tm.refusals.length === 0, 'every tool names an entry or has a reason', 'the current tools were refused');
  const [loose] = tm.reasons.keys();
  const linked = tm.capabilities.find((c) => toolTargets(c).length).id;
  const unlinked = tm.capabilities.map((c) => (c.id === 'algoglyph.graph.dijkstra' ? { ...c, catalogue: [] } : c));
  for (const [what, got, want] of [
    ['a tool with no entry and no reason', tm.judge(tm.capabilities, new Map([...tm.reasons].filter(([id]) => id !== loose))), `${loose} names no catalogue entry and has no reason`],
    ['a tool that only has the name of an entry', tm.judge(unlinked, tm.reasons), 'algoglyph.graph.dijkstra names no catalogue entry and has no reason'],
    ['a reason for a tool that names an entry', tm.judge(tm.capabilities, new Map([...tm.reasons, [linked, 'planted']])), `stale reason for ${linked}`],
    ['a written reason for a tool that runs a lab', tm.judge(tm.capabilities, new Map([...tm.reasons, [[...tm.derived.keys()][0], 'each entry has its own tool']])), `stale reason for ${[...tm.derived.keys()][0]}: it runs a lab`],
    ['a reason for a tool that is not served', tm.judge(tm.capabilities, new Map([...tm.reasons, ['algoglyph.gone', 'planted']])), 'stale reason for algoglyph.gone'],
  ]) expect(got.some((e) => e.startsWith(`${tm.file}: ${want}`)), `${what} refused`, `${what} was not refused`);
  return wrong;
}

/** The callable gate: today's tree against the commit it starts from. Exit 0, 1 a fall, 2 no readable base. */
function callableGate() {
  const at = process.argv.indexOf('--base');
  try {
    const { errors, model } = loadCatalogue(ROOT);
    if (errors.length) throw new Error(`the catalogue has ${errors.length} error(s)`);
    const rev = at > 0 ? process.argv[at + 1] : defaultBase(ROOT);
    if (!rev) throw new Error('--base needs a revision');
    const { ids, live } = callableOf(model);
    const base = callableAt(ROOT, rev);
    console.log(`callable: ${ids.length} of ${live} live entries as an MCP tool of their own; ${base.length} at the base ${rev.slice(0, 12)}`);
    const refusal = callableRefusal(ids, base);
    if (refusal) console.error(`FAIL callable: ${refusal}`);
    return refusal ? 1 : 0;
  } catch (e) {
    console.error(`callable: ${e.message}`);
    return 2;
  }
}

// The exit code is set and node ends by itself: process.exit() drops what a pipe has not taken yet, and
// on a loaded runner the list of reasons ended in its middle.
function main() {
  if (process.argv.includes('--callable')) { process.exitCode = callableGate(); return; }
  const m = build();
  const outs = {
    'public/capability-coverage.json': `${JSON.stringify({ states: cfg.states, columns: Object.fromEntries(COLUMNS.map((c) => [c, { state: cfg.columns[c].state, holds: cfg.columns[c].holds }])), not_applicable: cfg.not_applicable ?? [], rows: m.rows, gaps: Object.fromEntries(COLUMNS.map((c) => [c, m.gaps[c].length])), applicable: m.applicable, ceilings: cfg.ceilings, plates: { live: m.plates.live, without_interaction: m.plates.silent.length, ceiling: cfg.plates.interaction.max } }, null, 1)}\n`,
    'docs/CAPABILITY-COVERAGE.md': markdown(m),
    'docs/capability-coverage.svg': svg(m),
  };
  if (process.argv.includes('--negative-control')) { process.exitCode = negativeControl(m) ? 1 : 0; return; }
  let bad = 0;
  for (const c of COLUMNS) {
    const n = m.gaps[c].length;
    console.log(`coverage: ${c.padEnd(8)} ${String(n).padStart(3)} gap(s) of ${m.applicable[c]} (ceiling ${cfg.ceilings[c].max}; ${cfg.ceilings[c].reason})`);
    if (CHECK && n > cfg.ceilings[c].max) { console.error(`FAIL ${c}: ${n} gaps, ceiling ${cfg.ceilings[c].max}: ${m.gaps[c].slice(0, 6).join(', ')}${n > 6 ? ', ...' : ''}`); bad++; }
  }
  console.log(`coverage: plates   ${String(m.plates.silent.length).padStart(3)} of ${m.plates.live} live without a sentence (ceiling ${cfg.plates.interaction.max}; ${cfg.plates.interaction.reason})`);
  const quiet = silentRefusal(m.plates.silent, cfg.plates.interaction.max);
  if (quiet) { console.error(`${CHECK ? 'FAIL' : 'WARN'} ${quiet}`); if (CHECK) bad++; }
  for (const n of cfg.not_applicable ?? []) console.log(`coverage: not applicable to ${n.rows.join(', ')} rows: ${n.columns.join(', ')}: ${n.reason}`);
  // every run prints why each folder without a tool has none
  for (const u of m.folders.uncovered) console.log(`coverage: mcp-tool  ${u.folder}: ${u.reason ?? 'NO REASON'}`);
  for (const [lab, reason] of m.labs.reasons) console.log(`coverage: lab       ${lab}: ${reason}`);
  for (const [id, reason] of [...m.tools.reasons, ...m.tools.derived]) console.log(`coverage: tool      ${id}: ${reason}`);
  for (const e of [...folderRefusals(m.folders), ...m.labs.refusals, ...m.tools.refusals]) { console.error(`${CHECK ? 'FAIL' : 'WARN'} ${e}`); if (CHECK) bad++; }
  for (const [f, t] of Object.entries(outs)) {
    const p = join(ROOT, f);
    if (CHECK) { if (!existsSync(p) || read(p) !== t) { console.error(`FAIL ${f} is stale; run node scripts/capability-matrix.mjs`); bad++; } } else writeFileSync(p, t);
  }
  process.exitCode = bad ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
