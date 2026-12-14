#!/usr/bin/env node
// The doctrine gate (rule project.doctrine-gate): the owner's UI doctrine as a check that reads the
// source, driven by config/doctrine.yaml. The browser half is scripts/lib/audit-doctrine.mjs.
//
//   node scripts/check-doctrine.mjs                    judge the tree; exit 1 on any finding
//   node scripts/check-doctrine.mjs --root <dir>       judge <dir> instead (the negative control)
//   node scripts/check-doctrine.mjs --negative-control plant every defect in a copy and require
//                                                      the gate to refuse each one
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
const glob = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '(?:.*/)?')
  .replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*')}$`);

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(relative(ROOT, p).split('\\').join('/'));
  }
  return out;
}

/** Distinct utility signatures among the elements `spec` selects: the variants of one pattern. */
export function variants(text, spec) {
  const sigs = new Set();
  const re = new RegExp(`<(?:${spec.element})\\b[^>]*\\bclass="([^"]*)"`, 'g');
  for (const m of text.matchAll(re)) {
    const cls = m[1].split(/\s+/).filter(Boolean);
    if (!(spec.must_have ?? []).every((c) => cls.includes(c))) continue;
    sigs.add(cls.filter((c) => !c.startsWith('dark:') && spec.class_prefixes.some((p) => c.startsWith(p))).sort().join(' '));
  }
  return sigs.size;
}

/** Judge `files` (path -> text) and return { findings, exempted }. */
export function judge(files, cfg = config) {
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
    const n = variants(files[r.file] ?? '', r);
    if (n > r.max) {
      findings.push({ check: `ratchet:${r.id}`, path: r.file, line: 0, text: `${n} variants, ceiling ${r.max}`, why: r.why });
    }
  }
  for (const r of cfg.requires ?? []) {
    if (!(r.file in files) || !new RegExp(r.pattern).test(files[r.file])) {
      findings.push({ check: 'requires', path: r.file, line: 0, text: r.pattern, why: r.why });
    }
  }
  return { findings, exempted };
}

function load(root) {
  const files = {};
  for (const p of walk(root)) if (/\.(html|ts|css|json)$/.test(p) && !p.startsWith('.ai/')) {
    files[p] = readFileSync(join(root, p), 'utf8');
  }
  return files;
}

/** Each planted defect must be refused by exactly its check; a clean tree must pass. */
function negativeControl() {
  const clean = { 'package.json': '{"dependencies":{"flowbite":"1"}}', 'index.html': '<div class="dark:bg-gray-800"></div>' };
  const plants = {
    'no-css-3d': { 'src/ui/x.ts': "el.style.perspective = '800px';" },
    'no-autoplay': { 'src/ui/y.ts': 'const o = { autoplay: true };' },
    'no-dead-link': { 'src/ui/z.ts': 'return `<a href="#">x</a>`;' },
    'no-other-ui-kit': { 'package.json': '{"dependencies":{"flowbite":"1","bootstrap":"5"}}' },
    requires: { 'package.json': '{"dependencies":{}}' },
    'ratchet:button-variants': { 'index.html': '<div class="dark:bg-gray-800"></div>'
      + Array.from({ length: config.ratchets[0].max + 1 }, (_, i) => `<button class="px-${i} rounded">x</button>`).join('') },
  };
  const bare = { ...config, exemptions: [] };
  let bad = 0;
  const base = judge(clean, bare);
  if (base.findings.length) { console.error('negative control: the clean tree was refused', base.findings); bad++; }
  for (const [id, plant] of Object.entries(plants)) {
    const got = judge({ ...clean, ...plant }, bare).findings.map((f) => f.check);
    if (!got.includes(id)) { console.error(`negative control: ${id} was not refused (${got.join(',') || 'nothing'})`); bad++; }
    else console.log(`negative control: ${id} refused`);
  }
  const stale = judge(clean, { ...config, exemptions: [{ check: 'no-autoplay', path: 'gone.ts', because: 'x', fix: 'y' }] });
  if (!stale.findings.some((f) => f.text === 'stale exemption')) { console.error('negative control: a stale exemption was accepted'); bad++; }
  else console.log('negative control: stale exemption refused');
  // the same planted tree on disk, judged through --root, exits non-zero
  const dir = mkdtempSync(join(tmpdir(), 'doctrine-'));
  try {
    for (const [p, t] of Object.entries({ ...clean, 'src/ui/x.ts': plants['no-css-3d']['src/ui/x.ts'] })) {
      mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), t);
    }
    const r = judge(load(dir), bare);
    if (!r.findings.length) { console.error('negative control: the planted tree on disk passed'); bad++; }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  process.exit(bad ? 1 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (args.includes('--negative-control')) negativeControl();
  const { findings, exempted } = judge(load(ROOT));
  for (const e of exempted) console.log(`exempt ${e.check} ${e.path}:${e.line} (${e.because}; removed by ${e.fix})`);
  for (const f of findings) console.error(`${f.check} ${f.path}:${f.line} ${f.text}\n    ${f.why}`);
  console.log(`check-doctrine: ${findings.length} finding(s), ${exempted.length} exempted`);
  process.exit(findings.length ? 1 : 0);
}
