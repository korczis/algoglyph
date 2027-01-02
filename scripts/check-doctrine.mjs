#!/usr/bin/env node
// The doctrine gate (rule project.doctrine-gate): the owner's UI doctrine as a check that reads the
// source, driven by config/doctrine.yaml. The browser half is scripts/lib/audit-doctrine.mjs.
//
//   node scripts/check-doctrine.mjs                    judge the tree; exit 1 on any finding
//   node scripts/check-doctrine.mjs --root <dir>       judge <dir> instead (the negative control)
//   node scripts/check-doctrine.mjs --negative-control plant every defect in a copy and require
//                                                      the gate to refuse each one
//   node scripts/check-doctrine.mjs --write-counts     write the per-file counts of config/doctrine.yaml
//                                                      `counts`, where every one of them fell or stayed
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const rootArg = args.indexOf('--root');
const ROOT = rootArg >= 0 ? resolve(args[rootArg + 1]) : HERE;
const SKIP = new Set(['node_modules', 'dist', 'target', '.git', 'wasm']);

const config = parseYaml(readFileSync(join(HERE, 'config/doctrine.yaml'), 'utf8'));

/** A glob in the layer's subset: `**` spans segments, `*` stays in one. */
const glob = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/|\*\*|\*/g,
  (m) => ({ '**/': '(?:.*/)?', '**': '.*' })[m] ?? '[^/]*')}$`);

function walk(dir, root = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, root, out); else out.push(relative(root, p).split('\\').join('/'));
  }
  return out;
}

/** Every tag of `text` with its static class list and the literals its :class may add. */
function* classed(text) {
  for (const [, tag, attrs] of text.matchAll(/<([a-z][a-z0-9]*)\b((?:[^>"]|"[^"]*")*)>/g)) {
    const own = /(?:^|\s)class="([^"]*)"/.exec(attrs)?.[1] ?? '';
    const bound = /(?:^|\s):class="([^"]*)"/.exec(attrs)?.[1] ?? '';
    yield { tag, own: own.split(/\s+/).filter(Boolean), bound: [...bound.matchAll(/'([^']*)'/g)].map((m) => m[1].split(/\s+/).filter(Boolean)) };
  }
}

/**
 * Distinct looks among the elements `spec` selects: the variants of one pattern. An element is
 * selected by its tag (`element`), by a component class (`component`, on any tag) or by looking
 * like one (`lookalike`: a tag and the classes that give it away). Its look is its component
 * classes plus any look utility beside them, so a component with an override is a variant too.
 */
export function variants(text, spec) {
  const tags = (spec.element ?? '').split('|').filter(Boolean);
  const isLook = (c) => !c.includes('dark:') && spec.class_prefixes.some((p) => c.startsWith(p));
  const isOne = (c) => c.startsWith(spec.component) && !(spec.not_component ?? []).includes(c);
  const sigs = new Set();
  for (const { tag, own, bound } of classed(text)) {
    if ((spec.written_by_a_component ?? []).some((c) => own.includes(c))) continue;
    const states = bound.some((b) => b.some((c) => isLook(c) || isOne(c))) ? bound.map((b) => [...own, ...b]) : [own];
    for (const cls of states) {
      const alike = (spec.lookalike ?? []).some((l) => l.element.split('|').includes(tag) && l.has.every((c) => cls.includes(c)));
      if (!tags.includes(tag) && !alike && !cls.some(isOne)) continue;
      sigs.add([...new Set(cls.filter((c) => isLook(c) || isOne(c)))].sort().join(' '));
    }
  }
  return sigs;
}

/** How often each file `c` includes matches its pattern: { path: count }, the files with none left out. */
export function count(files, c) {
  const inc = c.include.map(glob);
  const re = new RegExp(c.pattern, 'g');
  return Object.fromEntries(Object.entries(files).filter(([p]) => inc.some((r) => r.test(p)))
    .map(([p, t]) => [p, (t.match(re) ?? []).length]).filter(([, n]) => n).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Judge `files` (path -> text) and return { findings, exempted }. */
export function judge(files, cfg = config, baselines = readBaselines(cfg)) {
  const findings = [];
  const exempted = [];
  const used = new Set();
  for (const c of cfg.checks) {
    const inc = c.include.map(glob);
    const exc = (c.exclude ?? []).map(glob);
    let flags = 'g';
    let src = c.pattern;
    if (src.startsWith('(?i)')) { src = src.slice(4); flags += 'i'; }
    const re = new RegExp(src, flags);
    for (const [path, text] of Object.entries(files)) {
      if (!inc.some((r) => r.test(path)) || exc.some((r) => r.test(path))) continue;
      text.split('\n').forEach((line, i) => {
        re.lastIndex = 0;
        if (!re.test(line)) return;
        const ex = (cfg.exemptions ?? []).find((x) => x.check === c.id && x.path === path);
        const hit = { check: c.id, path, line: i + 1, text: line.trim().slice(0, 100), why: c.why.trim() };
        if (ex) { used.add(ex); exempted.push({ ...hit, because: ex.because, fix: ex.fix }); } else findings.push(hit);
      });
    }
  }
  for (const x of cfg.exemptions ?? []) {
    if (!used.has(x)) findings.push({ check: x.check, path: x.path, line: 0, text: 'stale exemption',
      why: `the exemption (fix ${x.fix}) matches nothing; remove it` });
  }
  for (const r of cfg.ratchets ?? []) {
    const looks = variants(files[r.file] ?? '', r);
    if (looks.size > r.max) {
      findings.push({ check: `ratchet:${r.id}`, path: r.file, line: 0, text: `${looks.size} variants, ceiling ${r.max}`,
        why: `${r.why}\n    ${[...looks].map((l) => l || '(no component class)').join('\n    ')}` });
    }
  }
  for (const c of cfg.counts ?? []) {
    const now = count(files, c);
    const was = baselines[c.id] ?? {};
    for (const path of new Set([...Object.keys(now), ...Object.keys(was)])) {
      const [n, max] = [now[path] ?? 0, was[path] ?? 0];
      if (n === max || (!(path in files) && n === 0 && cfg.partial)) continue;
      findings.push({ check: `count:${c.id}`, path, line: 0, text: n > max ? `${n}, the ceiling is ${max}` : `${n}, below the ceiling of ${max}`,
        why: n > max ? c.why : 'the count fell: node scripts/check-doctrine.mjs --write-counts keeps it there' });
    }
  }
  for (const r of cfg.requires ?? []) {
    if (!(r.file in files) || !new RegExp(r.pattern).test(files[r.file])) {
      findings.push({ check: 'requires', path: r.file, line: 0, text: r.pattern, why: r.why });
    }
  }
  return { findings, exempted };
}

/** The counts the repository holds, by check id. */
function readBaselines(cfg) {
  return Object.fromEntries((cfg.counts ?? []).map((c) => [c.id, parseYaml(readFileSync(join(HERE, c.baseline), 'utf8'))?.files ?? {}]));
}

/** Write the counts of `files`; a file whose count rose is returned, and nothing is written. */
export function writeCounts(files, cfg, baselines, write) {
  const rose = [];
  for (const c of cfg.counts ?? []) {
    const now = count(files, c);
    for (const [p, n] of Object.entries(now)) if (n > (baselines[c.id][p] ?? 0)) rose.push(`${c.id} ${p}: ${n}, the ceiling is ${baselines[c.id][p] ?? 0}`);
    if (!rose.length) write(c.baseline, `# ${c.id} of config/doctrine.yaml, per file; it only falls. Written by node scripts/check-doctrine.mjs --write-counts.\nfiles:\n${Object.entries(now).map(([p, n]) => `  ${p}: ${n}\n`).join('')}`);
  }
  return rose;
}

function load(root) {
  const files = {};
  for (const p of walk(root)) if (/\.(html|ts|css|json|mjs)$/.test(p) && !p.startsWith('.ai/')) {
    files[p] = readFileSync(join(root, p), 'utf8');
  }
  return files;
}

/** Each planted defect must be refused by exactly its check; a clean tree must pass. */
function negativeControl() {
  const clean = { 'package.json': '{"dependencies":{"flowbite":"1"}}', 'index.html': '<div class="bg-neutral-primary-medium text-gray-700"></div>' };
  const plants = {
    'no-css-3d': { 'src/ui/x.ts': "el.style.perspective = '800px';" },
    'no-autoplay': { 'src/ui/y.ts': 'const o = { autoplay: true };' },
    'no-dead-link': { 'src/ui/z.ts': 'return `<a href="#">x</a>`;' },
    'no-other-ui-kit': { 'package.json': '{"dependencies":{"flowbite":"1","bootstrap":"5"}}' },
    requires: { 'package.json': '{"dependencies":{}}' },
    'one-control': { 'src/ui/w.ts': "const BTN_BIG = 'px-3 py-2 bg-white border';" },
    'one-title': { 'src/ui/t.ts': "h('h1', { class: 'text-xl' }, 'x');" },
    'one-breadcrumb': { 'scripts/lib/papers-html.mjs': '<nav class="mb-5" aria-label="${w.crumbs}">' },
    'one-word': { 'src/ui/m.ts': "b.textContent = 'Maximise';" },
    'count:raw-gray': { 'src/ui/deep/er/v.ts': "const c = 'text-gray-500';" },
    'ratchet:button-variants': { 'index.html': '<div class="bg-neutral-primary-medium text-gray-700"></div>'
      + Array.from({ length: config.ratchets[0].max + 1 }, (_, i) => `<button class="px-${i} rounded">x</button>`).join('') },
  };
  const bare = { ...config, exemptions: [], partial: true };
  // the planted trees hold one gray, in index.html
  const grays = { 'raw-gray': { 'index.html': 1 } };
  let bad = 0;
  const base = judge(clean, bare, grays);
  if (base.findings.length) { console.error('negative control: the clean tree was refused', base.findings); bad++; }
  for (const [id, plant] of Object.entries(plants)) {
    const got = judge({ ...clean, ...plant }, bare, grays).findings.map((f) => f.check);
    if (!got.includes(id)) { console.error(`negative control: ${id} was not refused (${got.join(',') || 'nothing'})`); bad++; }
    else console.log(`negative control: ${id} refused`);
  }
  // the ceilings are tight: the repository's own page passes, and one more variant is refused
  const page = readFileSync(join(HERE, 'index.html'), 'utf8');
  const extra = {
    'button-variants': ['<button class="px-7 py-3 bg-primary-700 rounded-lg">x</button>', '<button class="btn-primary px-7">x</button>',
      '<button>x</button>', '<a href="#/" class="inline-flex px-7 py-3 font-medium rounded-lg">x</a>'],
    'card-variants': ['<div class="p-7 bg-white rounded-lg shadow">x</div>', '<section class="card p-7">x</section>',
      '<div class="card" :class="on ? \'p-7\' : \'\'">x</div>', '<li class="p-7 border border-gray-200 rounded-lg">x</li>',
      '<li class="p-7 border border-default-medium rounded-lg">x</li>'],
  };
  for (const r of config.ratchets) {
    const only = { ...bare, checks: [], requires: [], counts: [], ratchets: [r] };
    if (judge({ [r.file]: page }, only).findings.length) { console.error(`negative control: ${r.file} is over the ${r.id} ceiling`); bad++; }
    for (const html of extra[r.id] ?? []) {
      if (!judge({ [r.file]: page + html }, only).findings.length) { console.error(`negative control: ${r.id} accepted ${html}`); bad++; }
      else console.log(`negative control: ${r.id} refused ${html}`);
    }
  }
  // a count that fell is refused until it is written down, and one that rose cannot be written
  if (!judge({ ...clean, 'index.html': '' }, bare, grays).findings.some((f) => f.check === 'count:raw-gray')) { console.error('negative control: a slack count was accepted'); bad++; }
  const wrote = [];
  const rose = writeCounts({ ...clean, 'src/ui/v.ts': "const c = 'text-gray-500';" }, bare, grays, (...a) => wrote.push(a));
  if (rose.length !== 1 || wrote.length) { console.error('negative control: a risen count was written'); bad++; } else console.log('negative control: a risen count is not written');
  const stale = judge(clean, { ...config, exemptions: [{ check: 'no-autoplay', path: 'gone.ts', because: 'x', fix: 'y' }], partial: true }, grays);
  if (!stale.findings.some((f) => f.text === 'stale exemption')) { console.error('negative control: a stale exemption was accepted'); bad++; }
  else console.log('negative control: stale exemption refused');
  // the same planted tree on disk, judged through --root, exits non-zero
  const dir = mkdtempSync(join(tmpdir(), 'doctrine-'));
  try {
    for (const [p, t] of Object.entries({ ...clean, 'src/ui/x.ts': plants['no-css-3d']['src/ui/x.ts'] })) {
      mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), t);
    }
    const r = judge(load(dir), bare, grays);
    if (!r.findings.some((f) => f.check === 'no-css-3d')) { console.error('negative control: the planted tree on disk passed'); bad++; }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  process.exit(bad ? 1 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (args.includes('--negative-control')) negativeControl();
  if (args.includes('--write-counts')) {
    const rose = writeCounts(load(ROOT), config, readBaselines(config), (p, t) => writeFileSync(join(HERE, p), t));
    for (const r of rose) console.error(r);
    process.exit(rose.length ? 1 : 0);
  }
  const { findings, exempted } = judge(load(ROOT));
  for (const e of exempted) console.log(`exempt ${e.check} ${e.path}:${e.line} (${e.because}; removed by ${e.fix})`);
  for (const f of findings) console.error(`${f.check} ${f.path}:${f.line} ${f.text}\n    ${f.why}`);
  console.log(`check-doctrine: ${findings.length} finding(s), ${exempted.length} exempted`);
  process.exit(findings.length ? 1 : 0);
}
