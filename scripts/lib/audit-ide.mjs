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
//     bytes (at the served revision); the proof's language is lean;
//   - a Rhai package runs in the page on its reference input and returns what its MCP tool's
//     fixture returns, with its own check passed; a planted syntax error is reported with its
//     reason and Reset brings the repository's script back;
//   - Escape leaves the IDE for the plate; axe passes and nothing overflows.
// The other passes (light, phone) open a smaller spread the same way: bar, IDE, highlight, axe,
// overflow, Escape.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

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
  await p.locator('[data-code-docs] [data-code-docs-link="ide"]').waitFor({ state: 'visible', timeout: 60000 });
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

/** Open a file in the IDE through its route (the tree is a drawer on a phone). */
async function openFile(p, base, id, path, view = '') {
  await p.goto(`${base}#/ide/${enc(id)}?file=${enc(path)}${view ? `&view=${view}` : ''}`, { waitUntil: 'load' });
  await ready(p, path);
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
  await p.locator('[data-ide-run-button]').waitFor({ state: 'visible', timeout: 30000 });
  await p.waitForFunction(() => document.querySelector('[data-ide-input] .cm-content')?.textContent?.trim(), null, { timeout: 30000 });
  const status = async () => p.waitForFunction(() => {
    const s = document.querySelector('[data-ide-run-status]')?.dataset.ideRunStatus;
    return s === 'ok' || s === 'error' ? s : null;
  }, null, { timeout: 90000 }).then((h) => h.jsonValue());
  await p.click('[data-ide-run-button]');
  const s = await status();
  if (s !== 'ok') { fail(where, `${rhai} did not run: ${await p.textContent('[data-ide-error]')}`); return; }
  const out = await p.getAttribute('[data-ide-output]', 'data-json');
  if (out !== JSON.stringify(want)) fail(where, `${rhai} returned ${out?.slice(0, 120)}…, not its tool's reference ${JSON.stringify(want).slice(0, 120)}…`);
  const check = await p.getAttribute('[data-ide-output]', 'data-check');
  if (check !== 'true') fail(where, `${rhai}: its own check returned ${check}`);
  // a planted syntax error is reported with its reason, and Reset restores the repository's script
  await p.click('[data-ide-editor] .cm-content');
  await p.keyboard.press('ControlOrMeta+End');
  await p.keyboard.type('\nlet planted = ;');
  if ((await p.getAttribute(`[data-ide-tab="${rhai}"] [data-ide-modified]`, 'data-ide-modified')) !== 'true') fail(where, 'an edit does not mark the tab modified');
  await p.click('[data-ide-run-button]');
  if ((await status()) !== 'error') fail(where, 'a planted syntax error ran');
  const reason = await p.getAttribute('[data-ide-error]', 'data-reason');
  if (!reason) fail(where, 'a planted syntax error shows no reason');
  log(`ide ${where}: ${pkg} ran equal to its tool's reference; a planted error reads ${reason}`);
  await p.click('[data-ide-reset]');
  if ((await p.getAttribute(`[data-ide-tab="${rhai}"] [data-ide-modified]`, 'data-ide-modified')) !== 'false') fail(where, 'Reset did not restore the script');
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
  await p.click('[data-code-docs] [data-code-docs-link="docs"]');
  await ready(p, rec.plate.docs);
  const doc = await p.evaluate(() => {
    const pv = document.querySelector('[data-ide-preview]');
    return {
      headings: pv?.querySelectorAll('h1, h2').length ?? 0,
      raw: [...(pv?.querySelectorAll('p, li') ?? [])].some((e) => /^#{1,6}\s/.test(e.textContent ?? '')),
    };
  });
  if (!doc.headings) fail(where, `${rec.plate.docs} is not rendered (no heading)`);
  if (doc.raw) fail(where, `${rec.plate.docs} shows raw Markdown headings`);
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
    await openFile(p, base, id, f);
    const want = r.url.startsWith('sources/files/') ? repoText(f, rev) : await (await fetch(`${base}${r.url}`)).text();
    await source(p, where, f, want, fail);
  }
  if (rec.plate.rhai) {
    await openFile(p, base, id, rec.plate.rhai);
    if (whole) {
      await source(p, where, rec.plate.rhai, repoText(rec.plate.rhai, rev), fail);
      await runs(p, base, rec, where, fail, log);
    }
    await axe(p, `${where} rhai`);
    await overflow(p, `${where} rhai`);
    if (shots && (whole || width < 1024)) await p.screenshot({ path: `${shots}/ide-${id}-rhai-${theme}-${width}.png` });
  }
  if (whole && rec.plate.lean4) {
    // its Lean 4 proof (rule project.lean-proofs): highlighted as Lean, byte for byte the repository's
    await openFile(p, base, id, rec.plate.lean4);
    await source(p, where, rec.plate.lean4, repoText(rec.plate.lean4, rev), fail);
    const lang = await p.evaluate(() => document.querySelector('[data-ide-lang]')?.textContent ?? '');
    if (lang !== 'lean') fail(where, `${rec.plate.lean4} opens as ${lang || 'nothing'}, not lean`);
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
  const p = await page(context, `${label} ide`);
  const list = whole ? sample : spread(sample);
  const ctx = { browser, page, base, label, fail, axe, overflow, log, shots, rev, theme, width, mcpChecked: false };
  for (const id of list) {
    try {
      await plate(p, ctx, id, whole);
    } catch (e) {
      fail(`${label} ide ${id}`, `stopped: ${e.message.split('\n')[0]}`);
    }
  }
  log(`ide ${label}: ${list.length} plate(s)${whole ? ' walked whole' : ''}`);
  await p.close();
}

/** The spread of the sample: its first plate (a Rhai one), its middle one and its last. */
function spread(sample) {
  return [...new Set([sample[0], sample[Math.floor(sample.length / 2)], sample.at(-1)])].filter(Boolean);
}
