// The browser gate's ide section (scripts/audit-ui.mjs --only ide, ADR 0019): every plate's code
// and docs, judged in a real browser against what the build recorded and what the repository holds.
// The sample is derived: every plate a Rhai package computes, and one plate of every wing beside
// them. In the dark desktop pass each sampled plate is walked whole:
//   - its code-and-docs bar shows one MCP link per tool the build emitted for it, or says plainly
//     that it is not callable via MCP yet; its Docs link opens the docs file, its Code link the IDE;
//   - the MCP link opens #/mcp?tool=<its tool>, and the tool's file is served; once, in a context
//     where the service worker answers the routes, the page chooses that tool;
//   - the docs render as HTML (headings, no raw Markdown), the tree lists every file the plate's
//     record lists, each with the provenance the build derived;
//   - its own source, its Rhai package, a wasm listing and its Lean 4 proof (when it has one) open
//     highlighted, their integrity is "match", and the Copy button copies exactly the repository's
//     bytes (at the served revision); the proof's language is lean4;
//   - a Rhai package runs in the page on its reference input and returns what its MCP tool's
//     fixture returns, with its own check passed; a planted syntax error is reported with its
//     reason and Reset brings the repository's script back;
//   - Escape leaves the IDE for the plate; axe passes and nothing overflows.
// The other passes (light, phone) open a smaller spread the same way: bar, IDE, highlight, axe,
// overflow, Escape; the light passes open the IDE in its light theme (`theme=light`).
// The terminal shell (src/ui/shell.ts, ADR 0024) is driven wherever it is reused, in every pass
// (both themes, 390 and 1440 px): on a Rhai plate's page (its "try it" shell: the source tab
// highlighted with its provenance and its MCP, API, docs and IDE links resolving, the docs tab
// rendered with highlighted fences, a request typed at the prompt run equal to the tool's
// reference with the check passed, a refused line, the history on ArrowUp, the tabs' arrow keys
// kept from the page's), in the IDE's run panel (the prompt runs the package) and on the MCP page
// (the prompt calls the tool through the service worker); in each, the theme toggle changes the
// shell's colours and its link, Maximise fills the viewport and Escape restores it without
// leaving the page, and axe passes with the shell in either theme.
import { ideArea } from './audit-hands.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { plateLink } from './audit-plate-page.mjs';
import { docNames, judgeCues, judgeDoc, negativeControl as docsControl, settled } from './audit-docs.mjs';
import { loadCatalogue } from './catalogue.mjs';
import { documents, formulasOf } from './formulas.mjs';

export const NO_TOOL = 'Not callable via MCP yet';
const enc = encodeURIComponent;

/** Every plate a Rhai package computes, then the first live plate of each wing not yet chosen. */
export function ideSample(live, capabilities) {
  const ids = new Set(live.map((e) => e.id));
  const rhai = capabilities.filter((c) => c.cell?.origin?.kind === 'rhai').map((c) => c.cell.origin.entry).filter((id) => ids.has(id));
  const out = [...new Set(rhai)];
  const wings = new Set();
  for (const e of live) {
    const wing = e.path?.[0] ?? e.taxonomy?.[0] ?? '';
    if (wings.has(wing)) continue;
    wings.add(wing);
    if (!out.includes(e.id)) out.push(e.id);
  }
  return out;
}

/** The bytes the repository holds at `rev` (the served commit), or in the working tree. */
function repoText(path, rev) {
  if (rev) {
    try { return execFileSync('git', ['show', `${rev}:${path}`], { maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'); } catch { /* not fetched: the tree */ }
  }
  return readFileSync(path, 'utf8');
}

const json = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
};

const ready = (p, path) => p.waitForFunction((f) => document.querySelector('[data-ide]')?.dataset.ideLoaded === f, path, { timeout: 60000 });

/** The plate page's bar against the plate's record. */
async function bar(p, base, id, rec, where, fail) {
  await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
  await p.waitForFunction((i) => document.querySelector('[data-code-docs] [data-code-docs-link="ide"]')?.getAttribute('href') === `#/ide/${i}`, id, { timeout: 60000 });
  const links = await p.locator('[data-code-docs] [data-code-docs-link]').evaluateAll((ls) => ls.map((l) => ({ kind: l.dataset.codeDocsLink, href: l.getAttribute('href'), text: l.textContent.trim() })));
  const tools = rec.plate.tools.map((t) => t.name);
  const mcp = links.filter((l) => l.kind === 'mcp').map((l) => l.href);
  const want = tools.map((t) => `#/mcp?tool=${enc(t)}`);
  if (JSON.stringify(mcp) !== JSON.stringify(want)) fail(where, `the bar's MCP links are ${JSON.stringify(mcp)}, not ${JSON.stringify(want)}`);
  const none = links.filter((l) => l.kind === 'mcp-none');
  if (!tools.length && (none.length !== 1 || none[0].text !== NO_TOOL || none[0].href)) fail(where, `a plate no tool covers does not say "${NO_TOOL}"`);
  if (tools.length && none.length) fail(where, 'a plate a tool covers says it is not callable');
  const docs = links.find((l) => l.kind === 'docs')?.href;
  if (docs !== `#/ide/${enc(id)}?file=${enc(rec.plate.docs)}`) fail(where, `the Docs link is ${docs}, not the docs file ${rec.plate.docs}`);
  const code = links.find((l) => l.kind === 'ide')?.href;
  if (code !== `#/ide/${enc(id)}`) fail(where, `the Code link is ${code}`);
  for (const t of tools) {
    // a static host may answer a missing file with the page itself: the tool's own JSON, or nothing
    const r = await fetch(`${base}mcp/tools/${t}.json`);
    let name = '';
    try { name = r.ok ? (await r.json()).name : ''; } catch { /* not the tool's JSON */ }
    if (name !== t) fail(where, `the tool ${t} the bar links is not served (HTTP ${r.status}${r.ok ? ', not its JSON' : ''})`);
  }
  return tools;
}

/**
 * Open a file in the IDE through its route (the tree is a drawer on a phone), in the pass's
 * theme: the IDE opens dark, and the light passes judge it light (`theme=light` in its link).
 */
async function openFile(p, base, id, path, theme) {
  await p.goto(`${base}#/ide/${enc(id)}?file=${enc(path)}${theme === 'light' ? '&theme=light' : ''}`, { waitUntil: 'load' });
  await ready(p, path);
  await p.waitForFunction((t) => document.querySelector('[data-ide]')?.dataset.ideTheme === t
    && document.documentElement.classList.contains('dark') === (t === 'dark'), theme, { timeout: 30000 });
}

/** A file opened as source: highlighted, its integrity a match, its Copy equal to `want`. */
async function source(p, where, path, want, fail) {
  const t = await p.waitForFunction(() => document.querySelectorAll('[data-ide-editor] .cm-content [class*="tok-"]').length, null, { timeout: 30000 }).then(() => true).catch(() => false);
  if (!t) fail(where, `${path} is not highlighted (no tok-* span)`);
  const integrity = await p.waitForFunction(() => {
    const v = document.querySelector('[data-ide-integrity]')?.getAttribute('data-ide-integrity');
    return v && v !== 'pending' ? v : null;
  }, null, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => 'absent');
  if (integrity !== 'match') fail(where, `${path}: integrity ${integrity}, not match`);
  await p.evaluate(() => navigator.clipboard.writeText(''));
  await p.click('[data-ide-copy-file]');
  const copied = await p.waitForFunction(() => navigator.clipboard.readText().then((s) => s || null), null, { timeout: 10000 }).then((h) => h.jsonValue()).catch(() => '');
  if (copied !== want) fail(where, `${path}: the Copy button copied ${copied.length} bytes that differ from the repository's ${want.length}`);
}

async function leaves(p, id, where, fail) {
  await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await p.keyboard.press('Escape');
  // the plate's page, which then writes its seed into the link (#/p/<id>?seed=…)
  const ok = await p.waitForFunction((i) => new RegExp(`^#/p/${i}(\\?|$)`).test(location.hash) && document.querySelector('[data-ide]') === null, id, { timeout: 10000 }).then(() => true).catch(() => false);
  if (!ok) fail(where, `Escape did not return to #/p/${id} (at ${await p.evaluate(() => location.hash)})`);
}

/** Run the Rhai package on its reference input and compare with its tool's fixture. */
async function runs(p, base, rec, where, fail, log) {
  const rhai = rec.plate.rhai;
  const pkg = rhai.split('/').at(-2);
  const fixture = await json(`${base}mcp/tools/algoglyph_${pkg}.json`);
  const ref = fixture.examples?.[0]?.response?.result;
  const want = ref?.structuredContent ?? JSON.parse(ref?.content?.[0]?.text ?? 'null');
  await ideArea(p, 'run');
  await p.locator('[data-ide-run-button]').waitFor({ state: 'visible', timeout: 30000 });
  await p.waitForFunction(() => document.querySelector('[data-ide-input] .cm-content')?.textContent?.trim(), null, { timeout: 30000 });
  const status = async () => p.waitForFunction(() => {
    const s = document.querySelector('[data-ide-run-status]')?.dataset.ideRunStatus;
    return s === 'ok' || s === 'error' ? s : null;
  }, null, { timeout: 90000 }).then((h) => h.jsonValue());
  await p.click('[data-ide-run-button]');
  const s = await status();
  if (s !== 'ok') { fail(where, `${rhai} did not run: ${await p.textContent('[data-ide-error]')}`); return; }
  const last = await lastResult(p, 'ide');
  const out = last?.json;
  if (out !== JSON.stringify(want)) fail(where, `${rhai} returned ${out?.slice(0, 120)}…, not its tool's reference ${JSON.stringify(want).slice(0, 120)}…`);
  if (last?.checkValue !== 'true') fail(where, `${rhai}: its own check returned ${last?.checkValue}`);
  // a planted syntax error is reported with its reason, and Reset restores the repository's script
  await ideArea(p, 'document');
  await p.click('[data-ide-editor] .cm-content');
  await p.keyboard.press('ControlOrMeta+End');
  await p.keyboard.type('\nlet planted = ;');
  if ((await p.getAttribute(`[data-ide-tab="${rhai}"] [data-ide-modified]`, 'data-ide-modified')) !== 'true') fail(where, 'an edit does not mark the tab modified');
  await ideArea(p, 'run');
  await p.click('[data-ide-run-button]');
  if ((await status()) !== 'error') fail(where, 'a planted syntax error ran');
  const reason = await p.getAttribute('[data-ide-error]', 'data-reason');
  if (!reason) fail(where, 'a planted syntax error shows no reason');
  log(`ide ${where}: ${pkg} ran equal to its tool's reference; a planted error reads ${reason}`);
  await p.click('[data-ide-reset]');
  if ((await p.getAttribute(`[data-ide-tab="${rhai}"] [data-ide-modified]`, 'data-ide-modified')) !== 'false') fail(where, 'Reset did not restore the script');
}

/** The last result a shell printed: its status, its check, its output's JSON, its error. */
function lastResult(p, shell) {
  return p.evaluate((s) => {
    const all = [...document.querySelectorAll(`[data-shell="${s}"] [data-shell-result]`)];
    const r = all.at(-1);
    if (!r) return null;
    const o = r.querySelector('[data-shell-output]');
    return {
      n: all.length, status: r.dataset.shellStatus, check: r.dataset.shellCheck, json: o?.dataset.json ?? null,
      checkValue: o?.dataset.check ?? null, error: r.querySelector('[data-shell-error]')?.textContent ?? '',
    };
  }, shell);
}

/** Type `line` at a shell's prompt, press Enter and wait for its result (or its refusal). */
async function prompt(p, shell, line, expectResult = true) {
  const sel = `[data-shell="${shell}"]`;
  const before = await p.evaluate((s) => document.querySelectorAll(`${s} [data-shell-result], ${s} [data-shell-command-error]`).length, sel);
  await p.fill(`${sel} [data-shell-input]`, line);
  await p.press(`${sel} [data-shell-input]`, 'Enter');
  await p.waitForFunction(({ s, n }) => document.querySelectorAll(`${s} [data-shell-result], ${s} [data-shell-command-error]`).length > n
    && !document.querySelector(s)?.hasAttribute('data-shell-busy'), { s: sel, n: before }, { timeout: 90000 });
  return expectResult ? lastResult(p, shell) : null;
}

/** The theme toggle (colours and link), Maximise (the whole viewport) and Escape (restored, still here). */
async function themeAndMax(p, shell, where, fail, axe, overflow, stays) {
  const root = `[data-shell="${shell}"]`;
  const look = () => p.evaluate((r) => {
    const el = document.querySelector(r);
    return { theme: el.dataset.shellTheme, bg: getComputedStyle(el).backgroundColor, hash: decodeURIComponent(location.hash) };
  }, root);
  const a = await look();
  await p.click(`${root} [data-shell-theme-toggle]`);
  const b = await look();
  if (b.theme === a.theme || !['dark', 'light'].includes(b.theme)) fail(where, `the ${shell} shell's theme toggle went from ${a.theme} to ${b.theme}`);
  if (b.bg === a.bg) fail(where, `the ${shell} shell's theme toggle did not change its colours (${b.bg})`);
  if (!/[?&]shell=[^&]*\b(dark|light)\b/.test(b.hash)) fail(where, `the ${shell} shell's theme is not in the link (${b.hash})`);
  await axe(p, `${where} ${shell} shell ${b.theme}`);
  await p.click(`${root} [data-shell-max]`);
  const box = await p.evaluate((r) => {
    const x = document.querySelector(r).getBoundingClientRect();
    return { w: x.width, h: x.height, left: x.left, top: x.top, vw: window.innerWidth, vh: window.innerHeight, hash: decodeURIComponent(location.hash) };
  }, root);
  if (Math.abs(box.w - box.vw) > 1 || Math.abs(box.h - box.vh) > 1 || Math.abs(box.left) > 1 || Math.abs(box.top) > 1) {
    fail(where, `the maximised ${shell} shell covers ${box.w}x${box.h} at ${box.left},${box.top}, not the ${box.vw}x${box.vh} viewport`);
  }
  if (!/[?&]shell=[^&]*\bmax\b/.test(box.hash)) fail(where, `the ${shell} shell's maximised state is not in the link`);
  await overflow(p, `${where} ${shell} shell maximised`);
  await p.keyboard.press('Escape');
  const after = await p.evaluate((r) => ({ max: document.querySelector(r)?.hasAttribute('data-max'), hash: decodeURIComponent(location.hash) }), root);
  if (after.max !== false) fail(where, `Escape did not restore the maximised ${shell} shell`);
  if (!stays.test(after.hash)) fail(where, `Escape on the maximised ${shell} shell left the page (at ${after.hash})`);
  // back to the theme it had: the next check reads the page as the pass set it
  await p.click(`${root} [data-shell-theme-toggle]`);
  return b.theme;
}

/** The tool's reference result (its first example's response), as the shell shows an output. */
async function reference(base, tool) {
  return (await referenceCall(base, tool)).result;
}

/** The tool's first example: its arguments and its response's result. */
async function referenceCall(base, tool) {
  const fixture = await json(`${base}mcp/tools/${tool}.json`);
  const ex = fixture.examples?.[0];
  const ref = ex?.response?.result;
  return { args: ex?.request?.params?.arguments, result: ref?.structuredContent ?? JSON.parse(ref?.content?.[0]?.text ?? 'null') };
}

/** A Rhai plate's "try it" shell on its page (src/ide/try.ts). */
async function tryIt(p, ctx, id, rec, whole) {
  const { base, fail, axe, overflow, log, rev, shots, theme, width } = ctx;
  const where = `${ctx.label} shell ${id}`;
  const rhai = rec.plate.rhai;
  const sh = '[data-shell="plate"]';
  await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
  await p.locator(`${sh} [data-shell-input]`).waitFor({ state: 'visible', timeout: 60000 });
  await p.locator(sh).scrollIntoViewIfNeeded();
  // the terminal: the package's reference input, run here, equal to its tool's reference
  const pkg = rhai.split('/').at(-2);
  const tool = `algoglyph_${pkg}`;
  const call = await referenceCall(base, tool);
  const want = JSON.stringify(call.result);
  const r = await prompt(p, 'plate', 'example');
  if (r?.status !== 'ok') fail(where, `example did not run: ${r?.error}`);
  else if (r.json !== want) fail(where, `example returned ${r.json?.slice(0, 120)}…, not its tool's reference ${want.slice(0, 120)}…`);
  if (r?.check !== 'passed') fail(where, `the package's own check reads ${r?.check}`);
  // JSON typed at the prompt runs too, and a line that is not JSON is refused with its reason
  const typed = await prompt(p, 'plate', JSON.stringify(call.args));
  if (typed?.status !== 'ok' || typed.json !== want) fail(where, `the reference input typed as JSON did not give the reference (${typed?.status}: ${typed?.error || typed?.json?.slice(0, 80)})`);
  await prompt(p, 'plate', '{"oops":', false);
  const refusedLine = await p.locator(`${sh} [data-shell-command-error]`).last().textContent();
  if (!/^not JSON: /.test(refusedLine ?? '')) fail(where, `a line that is not JSON was not refused (${refusedLine})`);
  // the history: ArrowUp walks back through what was typed
  await p.focus(`${sh} [data-shell-input]`);
  await p.keyboard.press('ArrowUp');
  const up1 = await p.inputValue(`${sh} [data-shell-input]`);
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('ArrowUp');
  const up3 = await p.inputValue(`${sh} [data-shell-input]`);
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('ArrowDown');
  const down = await p.inputValue(`${sh} [data-shell-input]`);
  if (up1 !== '{"oops":' || up3 !== 'example' || down !== '{"oops":') fail(where, `the history reads ${JSON.stringify([up1, up3, down])}`);
  await p.fill(`${sh} [data-shell-input]`, '');
  if (whole) {
    // the rest of the prompt's commands, each seen to do what help says
    const said = async (line) => {
      const n = await p.locator(`${sh} [data-shell-log] > *`).count();
      await p.fill(`${sh} [data-shell-input]`, line);
      await p.press(`${sh} [data-shell-input]`, 'Enter');
      await p.waitForFunction(({ s, k }) => document.querySelector(`${s} [data-shell-log]`)?.children.length !== k && !document.querySelector(s)?.hasAttribute('data-shell-busy'), { s: sh, k: n }, { timeout: 90000 });
      return p.evaluate((s) => document.querySelector(`${s} [data-shell-log]`)?.textContent ?? '', sh);
    };
    if (!/tabs: source, docs, terminal/.test(await said('help'))) fail(where, 'help does not list the tabs');
    await said('examples');
    if (!(await p.locator(`${sh} [data-shell-example]`).count())) fail(where, 'examples lists none');
    await said('run');
    const again = await lastResult(p, 'plate');
    if (again?.json !== want) fail(where, `run without input did not rerun the last input (${again?.json?.slice(0, 80)})`);
    await said('theme light');
    if ((await p.getAttribute(sh, 'data-shell-theme')) !== 'light') fail(where, 'theme light did not set the theme');
    await said('theme');
    if ((await p.getAttribute(sh, 'data-shell-theme')) !== 'dark') fail(where, 'theme did not toggle the theme');
    await said('max');
    if (!(await p.$(`${sh}[data-max]`))) fail(where, 'max did not maximise');
    await said('max');
    if (await p.$(`${sh}[data-max]`)) fail(where, 'max did not restore');
    if (!/no tab nope/.test(await said('open nope'))) fail(where, 'open of a missing tab was not refused');
    await said('clear');
    if (await p.locator(`${sh} [data-shell-log] > *`).count()) fail(where, 'clear left the terminal with lines');
    await p.fill(`${sh} [data-shell-input]`, '');
    await p.press(`${sh} [data-shell-input]`, 'Enter');
    await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
    await p.locator(`${sh} [data-shell-input]`).waitFor({ state: 'visible', timeout: 60000 });
  }
  // the source: highlighted, with the provenance the build derived and links that resolve
  await p.click(`${sh} [data-shell-tab="source"]`);
  const src = await p.waitForFunction((s) => {
    const panel = document.querySelector(`${s} [data-shell-panel="source"]`);
    const pre = panel?.querySelector('pre');
    if (!pre || !pre.querySelector('[class*="tok-"]')) return null;
    return {
      provenance: panel.querySelector('[data-shell-filebar] [data-provenance]')?.dataset.provenance,
      links: Object.fromEntries([...panel.querySelectorAll('[data-shell-link]')].map((a) => [a.dataset.shellLink, a.getAttribute('href') ?? ''])),
      mcp: [...panel.querySelectorAll('[data-shell-link="mcp"]')].map((a) => a.getAttribute('href')),
      api: [...panel.querySelectorAll('[data-shell-link="api"]')].map((a) => a.getAttribute('href')),
    };
  }, sh, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => null);
  if (!src) fail(where, `${rhai} is not highlighted in the source tab`);
  else {
    if (src.provenance !== rec.files[rhai].provenance) fail(where, `the source tab shows ${src.provenance}, not ${rec.files[rhai].provenance}`);
    const tools = rec.plate.tools.map((t) => t.name);
    if (JSON.stringify(src.mcp) !== JSON.stringify(tools.map((t) => `#/mcp?tool=${enc(t)}`))) fail(where, `the source tab's MCP links are ${JSON.stringify(src.mcp)}`);
    if (src.links.ide !== `#/ide/${enc(id)}?file=${enc(rhai)}`) fail(where, `the source tab's IDE link is ${src.links.ide}`);
    if (src.links.docs !== `#/ide/${enc(id)}?file=${enc(rec.plate.docs)}`) fail(where, `the source tab's docs link is ${src.links.docs}`);
    if (src.links.cell !== `#/book/cell/algoglyph.${pkg}`) fail(where, `the source tab's Smart Cell link is ${src.links.cell}`);
    if (src.links.github !== `https://github.com/korczis/algoglyph/blob/main/${rhai}`) fail(where, `the source tab's GitHub link is ${src.links.github}`);
    // a plate with several tools (dijkstra: its package's and the graph kernel's) has an API link for
    // each, in the tools' order
    const served = await Promise.all(src.api.map((href) => json(href).then((f) => f.name, () => `nothing at ${href}`)));
    if (JSON.stringify(served) !== JSON.stringify(tools)) fail(where, `the API links serve ${JSON.stringify(served)}, not ${JSON.stringify(tools)}`);
  }
  if (whole) {
    await p.evaluate(() => navigator.clipboard.writeText(''));
    await p.click(`${sh} [data-shell-copy-file="source"]`);
    const copied = await p.waitForFunction(() => navigator.clipboard.readText().then((s) => s || null), null, { timeout: 10000 }).then((h) => h.jsonValue()).catch(() => '');
    if (copied !== repoText(rhai, rev)) fail(where, `the source tab's Copy copied ${copied.length} bytes that differ from the repository's`);
  }
  // the tabs' arrow keys move between tabs and never reach the page (the next plate)
  await p.focus(`${sh} [data-shell-tab="source"]`);
  await p.keyboard.press('ArrowRight');
  const moved = await p.evaluate((s) => ({ tab: document.querySelector(s)?.dataset.shellTab, hash: location.hash }), sh);
  if (moved.tab !== 'docs' || !moved.hash.startsWith(`#/p/${id}`)) fail(where, `ArrowRight on the tabs went to ${moved.tab} at ${moved.hash}`);
  // the docs: rendered, their fences highlighted in the shell's blocks
  const doc = await p.waitForFunction((s) => {
    const d = document.querySelector(`${s} [data-shell-doc]`);
    return d ? { headings: d.querySelectorAll('h1, h2').length, blocks: d.querySelectorAll('[data-shell-block]').length, lit: d.querySelectorAll('[data-shell-block] [class*="tok-"]').length, raw: /^#{1,6}\s/m.test([...d.querySelectorAll('p')].map((x) => x.textContent).join('\n')) } : null;
  }, sh, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => null);
  if (!doc?.headings) fail(where, `${rec.plate.docs} is not rendered in the docs tab`);
  else {
    if (doc.raw) fail(where, 'the docs tab shows raw Markdown headings');
    if (!doc.blocks || !doc.lit) fail(where, `the docs tab's code blocks are not the shell's highlighted blocks (${doc.blocks} blocks, ${doc.lit} tokens)`);
  }
  if (whole && doc?.blocks) {
    // a block's own Copy copies its code, the line numbers left out: a fence, or the front matter
    // unfolded when the docs have no fence (quicksort's have none)
    // a Mermaid fence shows as a block until its diagram takes its place, so the blocks are counted
    // once every diagram is drawn or refused; one that never settles is a failure of its own
    const settled = await p.waitForFunction((s) => !document.querySelector(`${s} [data-shell-doc] :is([data-mermaid="pending"], [data-mermaid="drawing"])`), sh, { timeout: 30000 }).then(() => true, () => false);
    if (!settled) fail(where, 'a Mermaid diagram in the docs tab was not drawn in 30 s');
    await p.evaluate(() => navigator.clipboard.writeText(''));
    if (!(await p.locator(`${sh} [data-shell-doc] [data-shell-block]:visible`).count())) await p.click(`${sh} [data-shell-front] > summary`);
    const block = p.locator(`${sh} [data-shell-doc] [data-shell-block]:visible`).first();
    await block.locator('[data-shell-copy]').click();
    const code = await block.locator('pre').textContent();
    const copied = await p.waitForFunction(() => navigator.clipboard.readText().then((x) => x || null), null, { timeout: 10000 }).then((h) => h.jsonValue()).catch(() => '');
    if (copied !== code) fail(where, 'a code block\'s Copy did not copy its code');
  }
  await axe(p, `${where} docs tab`);
  await overflow(p, `${where} docs tab`);
  // the theme and the maximised pane, and the link that carries them
  const set = await themeAndMax(p, 'plate', where, fail, axe, overflow, new RegExp(`^#/p/${id}(\\?|$)`));
  if (whole) {
    // a deep link opens the shell as it was: the docs tab, in the theme chosen
    await p.goto(`${base}#/p/${id}?shell=docs.${set}`, { waitUntil: 'load' });
    // the link is a move within the same page: the shell already shows a tab and a theme (themeAndMax
    // put its theme back), and the link's state lands a moment later, so the wait is for the state
    // the link names, and what the shell shows is read when it does not come (run 49760828709 read
    // the shell before the link had reached it: {docs, dark} for docs.light)
    const shown = () => p.evaluate(() => {
      const el = document.querySelector('[data-shell="plate"]');
      return el?.dataset.shellTab ? { tab: el.dataset.shellTab, theme: el.dataset.shellTheme } : null;
    });
    const opened = await p.waitForFunction((t) => {
      const el = document.querySelector('[data-shell="plate"]');
      return el?.dataset.shellTab === 'docs' && el.dataset.shellTheme === t;
    }, set, { timeout: 60000 }).then(shown, shown);
    if (opened?.tab !== 'docs' || opened?.theme !== set) fail(where, `the link shell=docs.${set} opened ${JSON.stringify(opened)}`);
  }
  if (shots && (whole || width < 1024)) await p.screenshot({ path: `${shots}/shell-${id}-${theme}-${width}.png`, fullPage: false });
  log(`shell ${where}: example and typed JSON ran equal to ${tool}'s reference; history, tabs, docs, theme, maximise and Escape hold`);
}

/** The IDE's terminal: its prompt runs the package; theme, maximise, Escape keeps the IDE. */
async function ideShell(p, ctx, id, rec) {
  const { base, fail, axe, overflow } = ctx;
  const where = `${ctx.label} shell ide ${id}`;
  await p.locator('[data-shell="ide"] [data-shell-input]').waitFor({ state: 'attached', timeout: 60000 });
  await ideArea(p, 'run');
  const pkg = rec.plate.rhai.split('/').at(-2);
  const want = JSON.stringify(await reference(base, `algoglyph_${pkg}`));
  const r = await prompt(p, 'ide', 'example');
  if (r?.status !== 'ok' || r.json !== want || r.check !== 'passed') fail(where, `example at the IDE's prompt: ${r?.status} ${r?.check} ${r?.error || r?.json?.slice(0, 80)}`);
  await themeAndMax(p, 'ide', where, fail, axe, overflow, new RegExp(`^#/ide/${id}(\\?|$)`));
  if (!(await p.$('[data-ide]'))) fail(where, 'Escape on the maximised shell left the IDE');
}

/** The MCP page's shell: its prompt calls the chosen tool through the service worker. */
async function mcpShell(ctx, tool) {
  const { browser, base, fail, page, label, axe, overflow, width, theme, log } = ctx;
  const where = `${label} shell mcp`;
  const c = await browser.newContext({ viewport: { width, height: width < 1024 ? 844 : 900 }, colorScheme: theme, serviceWorkers: 'allow' });
  await c.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
  try {
    const p = await page(c, where);
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true), null, { timeout: 60000 });
    await p.goto(`${base}#/mcp?tool=${enc(tool)}`, { waitUntil: 'load' });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction((t) => document.querySelector('[data-mcp-tool]')?.value === t && document.querySelector('[data-mcp-status]')?.dataset.mcpStatus === 'ready', tool, { timeout: 60000 });
    const want = JSON.stringify(await reference(base, tool));
    const r = await prompt(p, 'mcp', 'example');
    if (r?.status !== 'ok' || r.json !== want) fail(where, `example at the MCP prompt: ${r?.status} ${r?.error || r?.json?.slice(0, 80)}, not ${want.slice(0, 80)}`);
    const shown = await p.evaluate(() => {
      try { return JSON.parse(document.querySelector('[data-mcp-response]')?.getAttribute('data-json') ?? '').result ? 'result' : 'no result'; } catch { return 'not JSON'; }
    });
    if (shown !== 'result') fail(where, `the response tab after a prompt call reads ${shown}`);
    await prompt(p, 'mcp', 'open request', false).catch(() => undefined);
    const tab = await p.evaluate(() => document.querySelector('[data-shell="mcp"]')?.dataset.shellTab);
    if (tab !== 'request') fail(where, `open request showed ${tab}`);
    await axe(p, `${where} request tab`);
    await themeAndMax(p, 'mcp', where, fail, axe, overflow, /^#\/mcp(\?|$)/);
    log(`shell ${where}: ${tool} called at the prompt, equal to its reference`);
  } catch (e) {
    fail(where, `stopped: ${e.message.split('\n')[0]}`);
  } finally {
    await c.close();
  }
}

/** A plate a Rhai package does not compute has no "try it" shell. */
async function noTryIt(p, base, id, where, fail) {
  await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
  // this plate's bar, not the one the page showed before the route changed
  await p.waitForFunction((i) => document.querySelector('[data-code-docs] [data-code-docs-link="ide"]')?.getAttribute('href') === `#/ide/${i}`, id, { timeout: 60000 });
  const hidden = await p.locator('[data-try-shell]').waitFor({ state: 'hidden', timeout: 10000 }).then(() => true).catch(() => false);
  if (!hidden) fail(where, 'a plate without a Rhai package shows a "try it" shell');
}

/**
 * The MCP link followed where a service worker answers the routes (the main contexts block it):
 * the plate's link opens #/mcp with its tool chosen in the tool list the worker returned.
 */
async function mcpChooses(ctx, id, tool, where) {
  const { browser, base, fail, page, label } = ctx;
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', serviceWorkers: 'allow' });
  try {
    const p = await page(c, `${label} ide mcp`);
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true), null, { timeout: 60000 });
    await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
    await p.reload({ waitUntil: 'load' });
    await p.locator('[data-code-docs] [data-code-docs-link="mcp"]').first().click({ timeout: 60000 });
    const chosen = await p.waitForFunction((t) => document.querySelector('[data-mcp-tool]')?.value === t, tool, { timeout: 60000 }).then(() => true).catch(() => false);
    if (!chosen) fail(where, `the MCP link did not open #/mcp with ${tool} chosen (${await p.textContent('[data-mcp-status]')})`);
  } catch (e) {
    fail(where, `the MCP link with a service worker: ${e.message.split('\n')[0]}`);
  } finally {
    await c.close();
  }
}

/** One plate walked whole (dark desktop), or its smaller spread (other passes). */
async function plate(p, ctx, id, whole) {
  const { base, label, fail, axe, overflow, log, shots, rev, theme, width } = ctx;
  const where = `${label} ide ${id}`;
  const rec = await json(`${base}sources/plates/${id}.json`);
  const tools = await bar(p, base, id, rec, where, fail);
  if (rec.plate.rhai) await tryIt(p, ctx, id, rec, whole);
  else await noTryIt(p, base, id, where, fail);
  if (whole && tools.length) {
    // the link leads to the tool's route; that the route chooses it is judged once, with a worker
    await p.click('[data-code-docs] [data-code-docs-link="mcp"]');
    const routed = await p.waitForFunction((t) => location.hash === `#/mcp?tool=${encodeURIComponent(t)}` && document.querySelector('[data-mcp-tool]'), tools[0], { timeout: 30000 }).then(() => true).catch(() => false);
    if (!routed) fail(where, `the MCP link did not open #/mcp?tool=${tools[0]}`);
    if (!ctx.mcpChecked) { ctx.mcpChecked = true; await mcpChooses(ctx, id, tools[0], where); }
    await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
    await p.locator('[data-code-docs] [data-code-docs-link="docs"]').waitFor({ state: 'visible' });
  }
  // the docs, rendered
  await (await plateLink(p, 'docs')).click();
  await ready(p, rec.plate.docs);
  await openFile(p, base, id, rec.plate.docs, theme);
  const doc = await p.evaluate(() => ({ headings: document.querySelectorAll('[data-ide-preview] :is(h1, h2)').length }));
  if (!doc.headings) fail(where, `${rec.plate.docs} is not rendered (no heading)`);
  // no raw Markdown, every Mermaid figure drawn (the plate's relations among them), every name linked
  await settled(p, '[data-ide-preview]');
  for (const f of await p.evaluate(judgeDoc, { sel: '[data-ide-preview]', names: await ctx.names(), self: `#/p/${id}` })) fail(where, `${rec.plate.docs}: ${f.check}: ${f.what}`);
  for (const f of await p.evaluate(judgeCues, '[data-ide-preview]')) fail(where, `${rec.plate.docs}: ${f}`);
  if (whole && !ctx.diagramsChecked) { ctx.diagramsChecked = true; await diagrams(p, where, fail); }
  if (whole) {
    // every file of the record is in the tree with the provenance the build derived
    const listed = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-ide-tree] [data-ide-file]')].map((b) => [b.dataset.ideFile, b.dataset.provenance])));
    for (const f of rec.plate.files) {
      if (listed[f] !== rec.files[f].provenance) fail(where, `the tree shows ${f} as ${listed[f] ?? 'absent'}, not ${rec.files[f].provenance}`);
    }
    if (!Object.values(listed).includes('dynamic')) fail(where, 'the tree has no runtime (dynamic) file');
    if (!rec.plate.lean4 && !(await p.$('[data-ide-lean4="none"]'))) fail(where, 'the tree does not say there is no Lean 4 proof yet');
  }
  await axe(p, `${where} docs`);
  await overflow(p, `${where} docs`);
  if (shots && (whole || width < 1024)) await p.screenshot({ path: `${shots}/ide-${id}-docs-${theme}-${width}.png` });

  // the sources: its own file, its Rhai package and one wasm listing
  const own = rec.plate.files.find((f) => rec.files[f].provenance === 'hand-written' && rec.files[f].url.startsWith('sources/files/') && !f.endsWith('.md'));
  const wasm = rec.plate.files.find((f) => rec.files[f].provenance === 'wasm');
  const files = whole ? [own, wasm].filter(Boolean) : [own ?? wasm].filter(Boolean);
  for (const f of files) {
    const r = rec.files[f];
    await openFile(p, base, id, f, theme);
    const want = r.url.startsWith('sources/files/') ? repoText(f, rev) : await (await fetch(`${base}${r.url}`)).text();
    await source(p, where, f, want, fail);
  }
  if (rec.plate.rhai) {
    await openFile(p, base, id, rec.plate.rhai, theme);
    if (whole) {
      await source(p, where, rec.plate.rhai, repoText(rec.plate.rhai, rev), fail);
      await runs(p, base, rec, where, fail, log);
    }
    await ideShell(p, ctx, id, rec);
    await axe(p, `${where} rhai`);
    await overflow(p, `${where} rhai`);
    if (shots && (whole || width < 1024)) await p.screenshot({ path: `${shots}/ide-${id}-rhai-${theme}-${width}.png` });
  }
  if (whole && rec.plate.lean4) {
    // its Lean 4 proof (rule project.lean-proofs): highlighted as Lean, byte for byte the repository's
    await openFile(p, base, id, rec.plate.lean4, theme);
    await source(p, where, rec.plate.lean4, repoText(rec.plate.lean4, rev), fail);
    const lang = await p.evaluate(() => document.querySelector('span[data-ide-lang]')?.textContent ?? '');
    if (lang !== 'lean4') fail(where, `${rec.plate.lean4} opens as ${lang || 'nothing'}, not lean4`);
    await axe(p, `${where} lean`);
    if (shots) await p.screenshot({ path: `${shots}/ide-${id}-lean-${theme}-${width}.png` });
  }
  await leaves(p, id, where, fail);
}

/**
 * The section: `sample` plates walked whole in the dark desktop pass, a spread of three in the
 * others. `rev` is the commit the site was built from, for the repository's bytes.
 */
export async function auditIde({ browser, context, base, label, page, fail, axe, overflow, log, shots, theme, width, sample, rev }) {
  const whole = theme === 'dark' && width >= 1024;
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  // the document judge refuses each planted defect before it judges the served documents
  if (whole) await docsControl(context, fail, `${label} ide docs negative control`);
  const p = await page(context, `${label} ide`);
  const list = whole ? sample : spread(sample);
  let names = null;
  const ctx = {
    browser, page, base, label, fail, axe, overflow, log, shots, rev, theme, width, mcpChecked: false, diagramsChecked: false,
    names: async () => (names ??= docNames({ entries: loadCatalogue(process.cwd()).model.entries, ...(await json(`${base}sources/names.json`)) })),
  };
  for (const id of list) {
    try {
      await plate(p, ctx, id, whole);
    } catch (e) {
      fail(`${label} ide ${id}`, `stopped: ${e.message.split('\n')[0]}`);
    }
  }
  if (whole) {
    await formulas(p, base, fail, `${label} ide formulas`);
    const q = await page(context, `${label} ide lines`);
    await lines(q, base, sample[0], fail, `${label} ide lines`);
    await q.close();
  }
  log(`ide ${label}: ${list.length} plate(s)${whole ? ' walked whole' : ''}`);
  await p.close();
  // the MCP page's shell, at both widths, in the dark passes (a context of its own: the worker)
  if (theme === 'dark') {
    for (const id of list) {
      const rhai = (await json(`${base}sources/plates/${id}.json`)).plate.rhai;
      if (rhai) { await mcpShell(ctx, `algoglyph_${rhai.split('/').at(-2)}`); break; }
    }
  }
}

/** A package's script: a symbol of the outline leads to its line, a fault typed in it is named in the status line and leads to its own. A script that came empty is asked for again. */
export async function lines(p, base, id, fail, where) {
  const { rhai } = (await json(`${base}sources/plates/${id}.json`)).plate;
  await openFile(p, base, id, rhai, 'dark');
  await p.waitForSelector('[data-ide-area="contract"]:not([hidden])', { state: 'attached' });
  const at = () => p.locator('[data-ide-cursor]').textContent();
  const symbol = p.locator('[data-ide-outline] [data-ide-symbol]').last();
  const line = /line (\d+)$/.exec(await symbol.getAttribute('title'))?.[1];
  await symbol.click();
  if (!(await at()).startsWith(`Ln ${line},`)) fail(where, `the outline's line ${line} leads to ${await at()}`);
  await p.keyboard.type('let = ;');
  const fault = p.locator('[data-ide-fault="error"]');
  await fault.waitFor({ timeout: 60000 });
  const named = /^Line (\d+):/.exec(await fault.textContent())?.[1];
  await p.locator('[data-ide-outline] [data-ide-symbol]').first().click();
  await fault.click();
  if (!named || !(await at()).startsWith(`Ln ${named},`)) fail(where, `the fault of line ${named} leads to ${await at()}`);
  // beside another file the script is read on its own: when that answer is empty, the contract asks again
  const { files, plate } = await json(`${base}sources/plates/${id}.json`);
  const script = (url) => url.href.endsWith(files[rhai].url);
  let asked = 0;
  await p.route(script, (r) => (asked++ ? r.continue() : r.fulfill({ body: '' })));
  await p.goto('about:blank');
  await openFile(p, base, id, plate.docs, 'dark');
  await p.waitForSelector('[data-ide-area="contract"]:not([hidden])', { state: 'attached' });
  await p.unroute(script);
  if (asked !== 2) fail(where, `the script was asked for ${asked} time(s) after an empty answer, not twice`);
}

/** A document with display formulas, the first the repository holds: the IDE typesets every one of them (ADR 0056). */
export async function formulas(p, base, fail, where) {
  const [path, text] = Object.entries(documents(process.cwd())).find(([f]) => f.startsWith('algorithms/')) ?? [];
  if (!path) { fail(where, 'no document holds a formula'); return; }
  await openFile(p, base, path.split('/')[1], path, 'dark');
  await settled(p, '[data-ide-preview]');
  const states = await p.evaluate(() => [...document.querySelectorAll('[data-ide-preview] [data-formula]')].map((f) => (f.querySelector('math') ? f.dataset.formula : 'no math')));
  if (states.length !== formulasOf(text).length || states.some((x) => x !== 'set')) fail(where, `${path} holds ${formulasOf(text).length} formula(s), and the IDE shows ${JSON.stringify(states)}`);
}

/**
 * The drawn diagrams, driven: the plate's relations figure is drawn with each related plate a
 * link to its page; a planted diagram that does not parse stays its source and says so; the IDE's
 * theme toggle draws the figures again in the other theme (and back).
 */
async function diagrams(p, where, fail) {
  const rel = await p.evaluate(() => {
    const f = document.querySelector('[data-ide-relations] [data-mermaid]');
    return f && { state: f.dataset.mermaid, links: Object.values(JSON.parse(f.dataset.mermaidLinks ?? '{}')), drawn: [...f.querySelectorAll('svg a[href]')].map((a) => a.getAttribute('href')) };
  });
  if (!rel) fail(where, 'the docs have no relations figure');
  else if (rel.state !== 'drawn' || JSON.stringify(rel.drawn.sort()) !== JSON.stringify(rel.links.sort())) fail(where, `the relations figure is ${rel.state}, its nodes link ${JSON.stringify(rel.drawn)}, not ${JSON.stringify(rel.links)}`);
  await p.evaluate(() => {
    const f = document.createElement('figure');
    f.dataset.mermaid = 'pending';
    f.dataset.mermaidSource = 'flowchart LR\n  a -->';
    f.dataset.planted = '';
    document.querySelector('[data-ide-preview]').append(f);
  });
  const themed = async () => {
    await p.click('[data-ide-theme-toggle]');
    await settled(p, '[data-ide-preview]');
    return p.evaluate(() => [...document.querySelectorAll('[data-ide-preview] [data-mermaid]:not([data-planted])')].map((f) => f.dataset.mermaidTheme));
  };
  const light = await themed();
  const planted = await p.evaluate(() => {
    const f = document.querySelector('[data-planted]');
    return { state: f.dataset.mermaid, note: f.querySelector('[role="note"]')?.textContent ?? '' };
  });
  if (planted.state !== 'unparsed' || !/does not parse/.test(planted.note)) fail(where, `a diagram that does not parse is ${planted.state} (${planted.note || 'no note'})`);
  if (!light.length || light.some((t) => t !== 'default')) fail(where, `the light theme left the figures in ${JSON.stringify(light)}`);
  const dark = await themed();
  if (dark.some((t) => t !== 'dark')) fail(where, `the dark theme left the figures in ${JSON.stringify(dark)}`);
  await p.evaluate(() => document.querySelector('[data-planted]')?.remove());
}

/** The spread of the sample: its first plate (a Rhai one), its middle one and its last. */
function spread(sample) {
  return [...new Set([sample[0], sample[Math.floor(sample.length / 2)], sample.at(-1)])].filter(Boolean);
}
