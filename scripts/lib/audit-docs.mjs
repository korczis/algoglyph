// The browser gate's judge of a rendered document (ADR 0019; korczis/algoglyph#55), used by the ide
// section (scripts/lib/audit-ide.mjs) on every docs file it opens. In the page it reads the
// document's prose (its text outside links, code, blocks and diagrams) and refuses:
//   - raw-markdown: a heading, a fence, a link or a strong span left as Markdown text;
//   - diagram: a Mermaid figure not drawn (still its source, or one that does not parse);
//   - formula: a display formula the build did not typeset (ADR 0056);
//   - unlinked-name: a name that has a page (a plate by its title, an MCP tool, an ADR, a project
//     rule) in the prose with no link to that page anywhere in the document, or a tool or a rule
//     alone in a code span that is no link.
// A paper or a post (scripts/papers.mjs) is judged block by block (`each`): a name is linked where a
// paragraph, an item, a cell or a caption first says it, and misplaced-link refuses one in a heading or a <pre>, or
// one that leads to the page's own plate.
// The livebooks' prose is judged the same way (scripts/lib/audit-book.mjs), its blocks as one
// document. The names are the IDE's own (src/ide/links.ts nameIndex: test/ide-links.test.ts proves
// docNames gives the same). negativeControl proves each check refuses a planted page
// and passes a clean one, so a judge that stopped seeing would fail the gate.

/**
 * The names a document must link, as the IDE derives them: each plate by its title, each published
 * MCP tool by its name and its capability id, each ADR by "ADR <n>", each project rule by its id.
 * `code` marks those a code span names too.
 */
export function docNames({ entries, tools = [], adrs, rules }) {
  return [
    ...entries.map((e) => ({ text: e.title, href: `#/p/${e.id}` })),
    ...tools.flatMap((t) => [t, t.replace(/^algoglyph_/, 'algoglyph.').replaceAll('_', '.')].map((text) => ({ text, href: `#/mcp?tool=${encodeURIComponent(t)}`, code: true }))),
    ...adrs.map((a) => ({ text: `ADR ${a.n}`, href: `./docs/adr/${a.n}/` })),
    ...rules.map((r) => ({ text: r.id, href: `./docs/rules/${r.id.replace('project.', '')}/`, code: true })),
  ].filter((n) => n.text.length > 1);
}

/** In the page: the findings on the document at `sel`, all its blocks together, or each on its own (see the header). */
export function judgeDoc({ sel, names, self, each = false }) {
  const roots = [...document.querySelectorAll(sel)];
  if (!roots.length) return [{ check: 'missing', what: `no ${sel}` }];
  const all = (what) => roots.flatMap((r) => [...r.querySelectorAll(what)]);
  const out = [];
  const BLOCK = `p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote${each ? ', figcaption' : ''}`;
  const HEADS = 'h1, h2, h3, h4, h5, h6, th';
  const SKIP = `a, code, pre, svg, script, style, button, details > summary, ${each ? `.ag-shell, .ag-mermaid, .ag-formula-row, cite, ${HEADS}` : 'figure, figcaption'}`;
  const blocks = new Map();
  for (const root of roots) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest(SKIP)) continue;
      const block = el.closest(BLOCK) ?? el;
      blocks.set(block, (blocks.get(block) ?? '') + n.data);
    }
  }
  const prose = [...blocks.values()].join('\n');
  const raw = [[/^\s*#{1,6}[ \t]+\S/m, 'a heading'], [/^\s*(```|~~~)/m, 'a fence'], [/\[[^\]\n]+\]\([^)\s]+\)/, 'a link'], [/\*\*[^*\n]+\*\*/, 'a strong span']];
  for (const [re, what] of raw) {
    const m = re.exec(prose);
    if (m) out.push({ check: 'raw-markdown', what: `${what} left as Markdown: ${JSON.stringify(m[0].trim().slice(0, 60))}` });
  }
  for (const fig of all('[data-mermaid]')) {
    if (fig.dataset.mermaid !== 'drawn' || !fig.querySelector('svg')) out.push({ check: 'diagram', what: `a Mermaid figure is ${fig.dataset.mermaid}, not drawn` });
  }
  for (const f of all('[data-formula]')) {
    if (f.dataset.formula !== 'set' || !f.querySelector('math')) out.push({ check: 'formula', what: `${f.id} is ${f.dataset.formula}, not typeset` });
  }
  // matched as the IDE's linker matches (src/ide/links.ts linker): the longest name first, whole words
  // only, case kept, and the page itself (the card's own, in an index) asked for nowhere
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const byText = new Map(names.map((n) => [n.text, n]));
  const flat = each ? prose.replace(/\s+/g, ' ') : prose;
  const sorted = [...byText.keys()].filter((t) => flat.includes(t)).sort((a, b) => b.length - a.length);
  const W = '\\wÀ-ž';
  const re = sorted.length ? new RegExp(`(?<![${W}.-])(${sorted.map(esc).join('|')})(?![${W}-]|\\.[${W}])`, 'g') : null;
  const unlinked = (text, links, codes, own) => {
    const told = new Set([own, ...links.map((a) => a.getAttribute('href'))]);
    for (const m of re ? text.matchAll(re) : []) {
      const n = byText.get(m[1]);
      if (told.has(n.href)) continue;
      told.add(n.href);
      out.push({ check: 'unlinked-name', what: `${JSON.stringify(n.text)} is named without a link to ${n.href}` });
    }
    for (const c of codes) {
      const n = c.closest(each ? `a, pre, ${HEADS}` : 'a, pre') ? null : byText.get(c.textContent);
      // in a document a link elsewhere does not excuse the span; in a block the first mention is the link
      if (!n?.code || n.href === own || (each ? told.has(n.href) : out.some((f) => f.what.endsWith(` to ${n.href}`)))) continue;
      told.add(n.href);
      out.push({ check: 'unlinked-name', what: `the code span ${JSON.stringify(n.text)} is no link to ${n.href}` });
    }
  };
  if (!each) { unlinked(prose, all('a[href]'), all('code'), self); return out; }
  const ownOf = (el) => el.closest('[data-names-self]')?.dataset.namesSelf ?? self;
  // a line break of the source is a space to a reader
  for (const b of new Set([...blocks.keys(), ...all('code').map((c) => c.closest(BLOCK) ?? c)])) {
    const mine = (what) => [...b.querySelectorAll(what)].filter((x) => x.closest(BLOCK) === b);
    unlinked((blocks.get(b) ?? '').replace(/\s+/g, ' '), mine('a[href]'), mine('code'), ownOf(b));
  }
  for (const a of all('a[data-name-link]')) {
    if (a.closest(`pre, ${HEADS}`) || a.getAttribute('href') === ownOf(a)) out.push({ check: 'misplaced-link', what: `${JSON.stringify(a.textContent)} is linked in a heading, in code or to its own page` });
  }
  return out;
}

/**
 * Runs in the page: what is wrong with the formulas' edges under `sel`. A formula wider than its block
 * fades at the edge that hides more of it, at each end only while there is more, and one that fits fades
 * nowhere.
 */
export async function judgeCues(sel) {
  const out = [];
  for (const box of document.querySelectorAll(`${sel} .ag-formula-math`)) {
    const more = box.scrollWidth - box.clientWidth;
    const id = box.closest('figure')?.id;
    for (const [at, start, end] of more > 1 ? [[0, false, true], [more / 2, true, true], [more, true, false]] : [[0, false, false]]) {
      box.scrollLeft = at;
      await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
      const s = getComputedStyle(box);
      const drawn = s.maskImage !== 'none';
      const [a, b] = ['--cue-start', '--cue-end'].map((p) => drawn && parseFloat(s.getPropertyValue(p)) >= 1);
      if (a !== start || b !== end) out.push(`${id}, ${more} px wider than its block and scrolled by ${Math.round(at)}, ${a ? 'fades' : 'does not fade'} at its start and ${b ? 'fades' : 'does not fade'} at its end`);
    }
    box.scrollLeft = 0;
  }
  return out;
}

/** The judge of the edges, proved on the page's own first formula: made too wide it fades, and without the fade it is refused. */
export async function cueControl(p, fail, where) {
  const set = (css) => p.evaluate((x) => { let e = document.getElementById('cue-control'); if (!e) { e = document.createElement('style'); e.id = 'cue-control'; document.head.append(e); } e.textContent = x; }, css);
  const wide = '.ag-formula math { min-width: 900px; }';
  await set(wide);
  const wider = await p.evaluate(() => [...document.querySelectorAll('.ag-formula-math')].every((e) => e.scrollWidth > e.clientWidth + 1));
  if (!wider) fail(where, 'the formulas could not be made wider than their blocks, so their edges are not proved');
  for (const f of await p.evaluate(judgeCues, 'body')) fail(where, `a formula made too wide: ${f}`);
  await set(`${wide} .ag-formula-math { mask-image: none !important; }`);
  if (!(await p.evaluate(judgeCues, 'body')).length) fail(where, 'a formula cut without a fade was not refused');
  await p.evaluate(() => document.getElementById('cue-control').remove());
}

/** Wait until no Mermaid figure and no formula under `sel` is still waiting or being drawn. */
export async function settled(p, sel) {
  await p.waitForFunction((s) => !document.querySelector(`${s} [data-mermaid="pending"], ${s} [data-mermaid="drawing"], ${s} [data-formula="pending"]`), sel, { timeout: 30000 }).catch(() => {});
}

const PAGE = (body) => `<!doctype html><html lang="en"><body><main><article data-doc>${body}</article></main></body></html>`;
const NAMES = [{ text: 'Heapsort', href: '#/p/heapsort' }, { text: 'ADR 0019', href: './docs/adr/0019/' },
  { text: 'algoglyph_heapsort', href: '#/mcp?tool=algoglyph_heapsort', code: true }];
/** Planted pages, each with the one check it must fail; the clean page must pass every check. */
export const PLANTED = [
  { check: 'raw-markdown', body: '# Quicksort\n\nSorts by **partition**, see [the plate](#/p/quicksort).' },
  { check: 'diagram', body: '<figure data-mermaid="unparsed"><pre><code>flowchart LR\n  a --&gt;</code></pre></figure>' },
  { check: 'formula', body: '<h1>Quicksort</h1><figure id="eq-1" data-formula="pending"><pre>a \\le b</pre></figure>' },
  { check: 'unlinked-name', body: '<h1>Quicksort</h1><p>Faster than Heapsort on average.</p>' },
  { check: 'unlinked-name', body: '<h1>Quicksort</h1><p>Called as <code>algoglyph_heapsort</code>.</p>' },
  // a decision has a page of its own: a link to its file elsewhere is not it
  { check: 'unlinked-name', body: '<h1>Quicksort</h1><p>ADR 0019 asks for it (<a href="https://github.com/korczis/algoglyph/blob/main/.ai/repo/adrs/0019.md">the file</a>).</p>' },
  // a second block of the same document, as a livebook's prose is
  { check: 'raw-markdown', body: '<h1>Quicksort</h1></article><article data-doc>~~~\nfn run() {}\n~~~' },
];
const CLEAN = '<h1>Quicksort</h1><table><tr><th>#</th><th>Slice</th></tr></table><p>Faster than <a href="#/p/heapsort">Heapsort</a>, as <a href="./docs/adr/0019/">ADR 0019</a> asks; <code>**x**</code>, called as <a href="#/mcp?tool=algoglyph_heapsort"><code>algoglyph_heapsort</code></a>.</p>'
  + '<figure data-mermaid="drawn"><svg></svg></figure><figure id="eq-1" data-formula="set"><math><mi>a</mi></math></figure>';

/** Each planted defect is refused by its check, and the clean page by none. */
export async function negativeControl(context, fail, where = 'docs negative control') {
  const p = await context.newPage();
  try {
    for (const t of PLANTED) {
      await p.setContent(PAGE(t.body));
      const found = await p.evaluate(judgeDoc, { sel: '[data-doc]', names: NAMES, self: '#/p/quicksort' });
      if (!found.some((f) => f.check === t.check)) fail(where, `a page with the ${t.check} defect was not refused: ${JSON.stringify(found)}`);
    }
    await p.setContent(PAGE(CLEAN));
    const good = await p.evaluate(judgeDoc, { sel: '[data-doc]', names: NAMES, self: '#/p/quicksort' });
    if (good.length) fail(where, `a clean document was refused: ${JSON.stringify(good)}`);
  } finally {
    await p.close();
  }
}

/** Planted papers, judged block by block, each with the check it must fail. */
export const PLANTED_PAPERS = [
  { check: 'unlinked-name', body: '<p>Faster than <a href="#/p/heapsort">Heapsort</a>.</p><p>Heapsort again, in a block of its own.</p>' },
  { check: 'unlinked-name', body: '<ul><li>As <a href="#/p/heapsort">Heapsort</a> does<ul><li>Heapsort, deeper</li></ul></li></ul>' },
  { check: 'unlinked-name', body: '<p>As ADR\n0019 asks.</p>' },
  { check: 'unlinked-name', body: '<p>Called as <code>algoglyph_heapsort</code>.</p>' },
  { check: 'unlinked-name', body: '<figure class="ag-formula"><div class="ag-formula-row">Heapsort</div><figcaption>Heapsort, in words.</figcaption></figure>' },
  { check: 'misplaced-link', body: '<h3><a href="#/p/heapsort" data-name-link="plate">Heapsort</a></h3>' },
  { check: 'misplaced-link', body: '<p><a href="#/p/quicksort" data-name-link="plate">Quicksort</a> is this page.</p>' },
];
const CLEAN_PAPER = '<h3>Beside Heapsort</h3><p>Quicksort beats <a href="#/p/heapsort" data-name-link="plate">Heapsort</a>, and Heapsort knows it.</p>'
  + '<p>Řazení Heapsortář is another word, <cite>Heapsort</cite> a work.</p><pre>Heapsort</pre><div data-names-self="#/p/heapsort"><p>Heapsort is its own card.</p></div>';

/** The judge of the papers refuses each planted page and passes a clean one. */
export async function paperControl(context, fail, where = 'papers negative control') {
  const p = await context.newPage();
  const found = async (body) => { await p.setContent(PAGE(body)); return p.evaluate(judgeDoc, { sel: '[data-doc]', names: NAMES, self: '#/p/quicksort', each: true }); };
  for (const t of PLANTED_PAPERS) {
    const got = await found(t.body);
    if (!got.some((f) => f.check === t.check)) fail(where, `a page with the ${t.check} defect was not refused: ${JSON.stringify(got)}`);
  }
  const good = await found(CLEAN_PAPER);
  if (good.length) fail(where, `a clean page was refused: ${JSON.stringify(good)}`);
  await p.close();
}
