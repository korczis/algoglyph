#!/usr/bin/env node
// The gate of the papers and the blog (ADR 0041, rule project.pages-are-papers).
//
//   node scripts/papers.mjs                     every paper has every section, or config/papers.yaml names the gap
//   node scripts/papers.mjs --write-baseline    drop from config/papers.yaml what is no longer missing (it never grows)
//   node scripts/papers.mjs --negative-control  break a paper and a post in every way and require each refusal
//   node scripts/papers.mjs --dist dist         also open every page of the build in a browser, at 390 and
//                                               1280 px, in both themes: no overflow, no axe WCAG 2.2 A/AA
//                                               violation, no failed request, every diagram drawn, every link
//                                               into the site or the repository resolves, and every name that
//                                               has a page linked where a block first says it; a page planted
//                                               with an unlinked name is refused. AUDIT_COVERAGE=<dir> keeps
//                                               what the pages ran
//                                               The repository's documents (docs/, ./lib/records.mjs) are
//                                               opened too, each at 390 px in light and 1280 px in dark
//   node scripts/papers.mjs --out <dir>         also write the pages there, to be looked at
// Exit 1 on any finding.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { stringify } from 'yaml';
import { parsePost } from './lib/blog.mjs';
import { cueControl, judgeCues, judgeDoc, paperControl, settled } from './lib/audit-docs.mjs';
import { judge as judgeTargets, sizes } from './lib/audit-targets.mjs';
import { loadCatalogue } from './lib/catalogue.mjs';
import { documents, FONT, fontCovers, formulaFindings, formulasOf } from './lib/formulas.mjs';
import { CONFIG, findings, judge, readBaseline, shrink } from './lib/papers.mjs';
import { fromApp, recordsOf } from './lib/page-names.mjs';
import { cover } from './lib/v8-coverage.mjs';
import { paperFiles } from './lib/vite-papers.mjs';

const root = process.cwd();
const args = process.argv.slice(2);
const REPO = 'https://github.com/korczis/algoglyph/blob/main/';
const log = (m) => console.log(`papers: ${m}`);
const { errors, model } = loadCatalogue(root);
if (errors.length) { console.error(`papers: the catalogue has ${errors.length} error(s)`); process.exit(2); }
const made = paperFiles(root, model, args.includes('--out') ? 'site.css' : 'assets/index-check.css');

if (args.includes('--write-baseline')) {
  const head = '# The sections a paper still lacks, by algorithm package (ADR 0041, rule project.pages-are-papers).\n# A shrink-only list: `node scripts/papers.mjs --write-baseline` removes what is there now and adds\n# nothing; the gate refuses an entry that is no longer true and any gap that is not listed.\n';
  writeFileSync(join(root, CONFIG), head + stringify({ missing: shrink(made.papers, readBaseline(root)) }));
  log(`wrote ${CONFIG}`);
  process.exit(0);
}

if (args.includes('--negative-control')) {
  const whole = made.papers.find((p) => judge(p).length === 0);
  if (!whole) { console.error('papers: no paper is whole, so nothing proves the gate accepts one'); process.exit(1); }
  const breaks = {
    'no abstract': [(p) => { p.abstract = ''; }, 'abstract'],
    'no introduction': [(p) => { p.introduction = ''; }, 'introduction'],
    'no assumption': [(p) => { p.definitions.assumptions = []; }, 'definitions'],
    'no steps': [(p) => { p.method.steps = ''; }, 'method'],
    'no bound': [(p) => { p.complexity.bound = ''; }, 'complexity'],
    'no Lean file': [(p) => { p.proofs = null; }, 'theorems'],
    'only open goals': [(p) => { p.proofs.main.forEach((t) => { t.open = true; }); }, 'theorems'],
    'no case proved': [(p) => { p.proofs.cases = 0; }, 'theorems'],
    'no oracle property': [(p) => { p.evaluation.properties = []; }, 'evaluation'],
    'nothing said to be unproved': [(p) => { p.proofs.notProved = []; }, 'limitations'],
    'no contract': [(p) => { p.contract = null; }, 'reproducibility'],
    'no reference': [(p) => { p.references = []; }, 'references'],
  };
  let ok = true;
  const say = (what, held) => { ok &&= held; log(`${what}: ${held ? 'refused' : 'NOT REFUSED'}`); };
  for (const [what, [edit, section]] of Object.entries(breaks)) {
    const p = structuredClone(whole);
    edit(p);
    say(what, findings([p], {}).some((f) => f.includes(`: ${section}: `)));
  }
  say('a baseline entry that is no longer missing', findings([whole], { [whole.id]: ['theorems'] }).length === 1);
  say('a baseline entry for no paper', findings([whole], { nothing: ['theorems'] }).length === 1);
  const post = (body, refs = '[{author: A, year: 2000, title: T}]') => parsePost('content/blog/2026-01-01-x.md', `---\ntitle: X\ndescription: D\nauthored_by: a\ntags: [t]\nreferences: ${refs}\n---\n${body}`, { papers: 1 }).errors;
  const good = '## Abstract\n\nA [1](#ref-1).\n\n## Introduction\n\nB\n\n## Limitations\n\nC\n';
  if (post(good).length) { ok = false; log(`a whole post is refused: ${post(good).join('; ')}`); }
  say('a post without limitations', post(good.replace(/## Limitations[\s\S]*/, '')).length > 0);
  say('a post with a reference it never cites', post(good.replace('[1](#ref-1)', '')).length > 0);
  say('a post that cites nothing listed', post(good.replace('C', '[2](#ref-2)')).length > 0);
  say('a post with an unknown fact', post(good.replace('C', '{{plates}}')).length > 0);
  const covers = fontCovers(readFileSync(join(root, FONT)));
  const formula = (md, path = 'docs/x.md', docs = {}) => formulaFindings({ ...docs, [path]: md }, covers).length;
  const math = (tex, words = 'One is less than two, always.') => `\`\`\`math\n${tex}\n\`\`\`\n\n${words}\n`;
  if (formula(math('1 < 2'))) { ok = false; log('a whole formula is refused'); }
  say('a formula without words', formula(math('1 < 2', '')) === 1);
  say('a formula that is not TeX Temml knows', formula(math('\\nosuch{1}')) === 1);
  say('a formula the font cannot draw', formula(math('\\mathfrak{A}')) === 1);
  say('a formula inside a list', formula('- a\n\n  ```math\n  1 < 2\n  ```\n') === 1);
  say('a formula that differs between the languages', formula(math('1 < 2'), 'algorithms/x/i18n/en.md', { 'algorithms/x/i18n/cs.md': math('1 < 3') }) === 1);
  say('a formula one language lacks', formula(math('1 < 2'), 'algorithms/x/i18n/cs.md') === 1);
  process.exit(ok ? 0 : 1);
}

for (const e of made.errors) console.error(`papers: ${e}`);
if (made.errors.length) process.exit(1);
const at = args.indexOf('--out');
if (at >= 0) for (const [f, text] of Object.entries(made.files)) { const to = join(args[at + 1], f); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text); }
if (args.includes('--dist')) {
  const found = await inBrowser(resolve(args[args.indexOf('--dist') + 1]), Object.keys(made.files));
  for (const f of found) console.error(`papers: ${f}`);
  if (found.length) process.exit(1);
}
const gaps = Object.keys(readBaseline(root)).length;
log(`${made.papers.length} papers, ${made.posts.length} posts and ${Object.keys(made.files).filter((f) => /^docs\/.+\//.test(f)).length} documents; ${made.papers.length - gaps} papers whole, ${gaps} with a gap listed in ${CONFIG}`);

/** Every page of the build opened as a reader opens it; what is wrong, as lines. */
async function inBrowser(dist, files) {
  const { chromium } = await import('playwright-core');
  const axe = readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8');
  const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  const fileOf = (path) => join(dist, path.endsWith('/') ? `${path}index.html` : path);
  const server = createServer((req, res) => {
    const file = fileOf(decodeURIComponent(new URL(req.url, 'http://host').pathname));
    const ok = file.startsWith(dist) && existsSync(file) && statSync(file).isFile();
    res.writeHead(ok ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(ok ? readFileSync(file) : '');
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const base = `http://127.0.0.1:${server.address().port}/`;
  const channel = process.env.AUDIT_CHANNEL ?? '';
  const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true });
  const out = [];
  const links = new Set();
  let views = 0;
  let set = 0;
  let linked = 0;
  let drawn = 0;
  const names = Object.fromEntries(Object.entries(made.names).map(([lang, all]) => [lang, all.map(({ text, href, kind }) => ({ text, href, code: kind === 'tool' || kind === 'rule' }))]));
  /** A document of the repository, judged whole as the IDE's are; the index of them names nothing. */
  const isRecord = (f) => /^(cs\/)?docs\/.+\/index\.html$/.test(f);
  /** What the page at `f` names without a link, and its links and diagrams out of place. */
  const judgeNames = async (page, f) => {
    const [, cs, rest] = /^(cs\/)?(.*)index\.html$/.exec(f);
    const app = `${'../'.repeat(f.split('/').length - 1)}${cs ?? ''}`;
    const record = isRecord(f);
    const plate = /^papers\/([^/]+)\/$/.exec(rest)?.[1];
    const self = record ? `./${rest}` : plate && `#/p/${plate}`;
    const to = (href) => fromApp(app, href);
    // of thousands of names the page is handed those it holds
    const text = (await page.evaluate(() => document.body.textContent)).replace(/\s+/g, ' ');
    return page.evaluate(judgeDoc, { sel: record ? '[data-record-text]' : '[data-paper-section]:not(#references), [data-names]', each: !record, self: self && to(self),
      names: names[cs ? 'cs' : 'en'].filter((n) => text.includes(n.text)).map((n) => ({ ...n, href: to(n.href) })) });
  };
  try {
    await Promise.all([[390, 'light'], [390, 'dark'], [1280, 'light'], [1280, 'dark']].map(async ([width, colorScheme]) => {
      const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme });
      const page = await context.newPage();
      let at = '';
      let proved = false;
      let planted = false;
      let plantedRecord = false;
      // a machine with other work is slow, and the page is still right: only a page that never loads is a finding
      page.setDefaultNavigationTimeout(180000);
      const first = width === 390 && colorScheme === 'light';
      if (first) await paperControl(context, (w, x) => out.push(`${w}: ${x}`));
      page.on('response', (r) => { if (r.status() >= 400) out.push(`${at}: ${r.url()} answered ${r.status()}`); });
      page.on('pageerror', (e) => out.push(`${at}: threw ${e.message}`));
      for (const f of files) {
        // a document is long and its frame one: each width and each theme once
        if (/^(cs\/)?docs\//.test(f) && (width === 390) !== (colorScheme === 'light')) continue;
        at = `${f}, ${width} px, ${colorScheme}`;
        await page.goto(base + f.replace(/index\.html$/, ''), { waitUntil: 'load' });
        await settled(page, 'body');
        await page.evaluate(axe);
        const seen = await page.evaluate(async () => {
          for (const d of document.querySelectorAll('details')) d.open = true;
          await document.fonts.ready;
          const r = await globalThis.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
          return {
            formulas: [...document.querySelectorAll('.ag-formula')].filter((f) => !f.querySelector('math') || f.querySelector('math').getBoundingClientRect().height < 12 || !f.querySelector('figcaption').textContent.trim()).map((f) => f.id),
            shown: document.querySelectorAll('.ag-formula').length, font: [...document.fonts].some((x) => /STIX/.test(x.family) && x.status === 'loaded'),
            over: document.documentElement.scrollWidth - innerWidth, dark: document.documentElement.classList.contains('dark'), axe: r.violations.map((v) => `${v.id}: ${v.nodes[0].target}`),
            names: document.querySelectorAll('[data-name-link]').length, diagrams: [...document.querySelectorAll('[data-mermaid]')].map((d) => d.dataset.mermaid), scripts: document.querySelectorAll('script[src]').length,
            dead: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => !document.getElementById(h.slice(1))), links: [...document.querySelectorAll('a[href]')].map((a) => a.href) };
        });
        views++;
        // every paper, not one of them: what a paper folds away differs from package to package
        if (width === 390) for (const t of judgeTargets({ ...await sizes(page), over: 0 }, 'papers/')) out.push(`${at}: ${t}`);
        if (seen.over > 0) out.push(`${at}: overflows by ${seen.over} px`);
        if (seen.dark !== (colorScheme === 'dark')) out.push(`${at}: does not follow the theme`);
        for (const id of seen.formulas) out.push(`${at}: ${id} is not typeset, or says nothing in words`);
        if (seen.font !== seen.shown > 0) out.push(`${at}: ${seen.shown} formula(s), and the font for them was ${seen.font ? '' : 'not '}loaded`);
        if (seen.shown) for (const x of await page.evaluate(judgeCues, 'body')) out.push(`${at}: ${x}`);
        if (seen.shown && !proved) { proved = true; await cueControl(page, (w, x) => out.push(`${w}: ${x}`), at); }
        for (const d of seen.diagrams) if (d !== 'drawn') out.push(`${at}: a diagram is ${d}, not drawn`);
        if (seen.scripts !== Number(seen.diagrams.length > 0)) out.push(`${at}: loads ${seen.scripts} script(s) for ${seen.diagrams.length} diagram(s)`);
        if (first) {
          set += seen.shown;
          linked += seen.names;
          drawn += seen.diagrams.length;
          if (!/^(cs\/)?docs\/index/.test(f)) for (const x of await judgeNames(page, f)) out.push(`${at}: ${x.check}: ${x.what}`);
          if (seen.names && (isRecord(f) ? !plantedRecord : !planted)) {
            // the same page with one of its links taken away
            if (isRecord(f)) plantedRecord = true; else planted = true;
            await page.evaluate(() => { const a = document.querySelector('[data-name-link]'); const { href } = a; for (const x of (a.closest('[data-record-text]') ?? a.closest('p, li, td')).querySelectorAll('a')) if (x.href === href) x.replaceWith(x.textContent); });
            if (!(await judgeNames(page, f)).some((x) => x.check === 'unlinked-name')) out.push(`${at}: a name whose link was taken away was not refused`);
          }
          if (seen.diagrams.length) {
            // opened again on its own: only such a page runs a script of the site, so only it is covered
            const again = await context.newPage();
            await cover(again);
            await again.goto(page.url(), { waitUntil: 'load', timeout: 180000 });
            await settled(again, 'body');
            await again.click('[data-theme-switch]');
            await again.waitForSelector('[data-mermaid="drawn"][data-mermaid-theme="dark"]', { timeout: 30000 }).catch(() => out.push(`${at}: a diagram does not follow the theme switch`));
            await again.evaluate(() => localStorage.clear());
            await again.close();
          }
        }
        for (const v of seen.axe) out.push(`${at}: axe ${v}`);
        for (const h of seen.dead) out.push(`${at}: ${h} leads nowhere on the page`);
        for (const l of seen.links) if (l.startsWith(base) || l.startsWith(REPO)) links.add(l);
      }
      await context.close();
    }));
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
  const tools = new Set(recordsOf(root).tools);
  for (const l of links) {
    if (l.startsWith(REPO)) {
      const path = decodeURIComponent(l.slice(REPO.length).split('#')[0]);
      if (!existsSync(join(root, path))) out.push(`${path} is linked and is not in the repository`);
      continue;
    }
    const { pathname, hash } = new URL(l);
    if (!existsSync(fileOf(pathname.slice(1) || 'index.html'))) out.push(`${pathname} is linked and is not in the build`);
    const tool = /^#\/mcp\?tool=([^&]+)/.exec(hash)?.[1];
    if (tool && !tools.has(tool)) out.push(`${hash} is linked and names no tool`);
    const plate = /^#\/(?:p|ide)\/([^?]+)/.exec(hash)?.[1];
    if (plate && !model.entries.some((e) => e.id === plate)) out.push(`${hash} is linked and names no entry`);
  }
  // a paper has a source in each language; a post's translation holds the formulas of its original (judgeTwin)
  const want = Object.entries(documents(root)).reduce((n, [p, t]) => n + formulasOf(t).length * (/^(content|docs)\//.test(p) ? Object.keys(made.names).length : Number(/\/i18n\/[a-z]+\.md$/.test(p))), 0);
  if (set !== want) out.push(`${set} formulas stand on the pages, and their sources hold ${want}`);
  log(`${views} page views, ${set} formulas, ${drawn} diagrams, ${linked} names linked, ${links.size} links into the site and the repository`);
  return out;
}
