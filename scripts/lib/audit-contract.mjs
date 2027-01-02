// The browser gate's contract section (scripts/audit-ui.mjs --only contract, ADR 0031, rule
// project.algorithm-contract): every contracted algorithm's IDE, driven in a real browser the way a
// reader drives it. In the dark desktop pass each is walked whole:
//   - the panel is there with its mode buttons, Lean labelled as a model proof ("not this Rhai")
//     and the runtime said to be AST re-execution, not a JIT;
//   - Run: the unedited script is judged clean and the probe map shows the trace it emitted;
//   - the real Rhai is edited in the editor: until it runs the old result is marked stale (a stale
//     result shown as fresh is refused); Run makes the picture follow the edit (a different number
//     of probes drawn) and the independent oracle names the invariants the edit broke;
//   - the draft is kept in this browser's localStorage and restored after a reload;
//   - Live: restoring the script recomputes by itself, debounced, with no Run pressed;
//   - a broken variant whose check() was rewritten to return true passes its own check and is
//     still refused by the oracle, which names the violated properties;
//   - Step: the slider seeks the trace the script emitted, the picture and caption follow and the
//     mode and probe live in the URL;
//   - the draft is discardable and no request leaves the browser;
//   - the reference cases hold, each with a wrong expectation refused (a negative control), the
//     file's refused requests are refused by the precondition each names, and each case's Use
//     button runs its request in the panel, fresh and clean;
//   - a link to a hook file opens the hooks, runs them and reports as many events as the trace has;
//     a reader's own hook runs without a rebuild, a wrong one is refused with its reason, and the
//     oracle's verdict is shown beside the report (rule project.modules-take-hooks);
//   - Maximise fills the viewport and Escape restores it without leaving the IDE.
// The other passes open the panel (both themes, 390 and 1440 px) for axe and overflow.
// `judge` is pure: test/contract-audit.test.ts proves it refuses doctored observations (a stale
// result shown as new, an edit that does not move the picture, an oracle that names nothing, a Lean
// label that overclaims).
import { ideArea } from './audit-hands.mjs';
import { readFileSync } from 'node:fs';
import { applyMutations, contractedIds, walkPlan } from './contract.mjs';

const enc = encodeURIComponent;
const FILE = (id) => `algorithms/${id}/algorithm.rhai`;

/** The contracted algorithms the gate walks: derived from the catalogue entries that declare one. */
export const contractSample = (root = process.cwd()) => contractedIds(root);

/** Whether a caption tells step `k`: "Probe 2 of 4", or "Start 1 (2 of 11)" where the word counts places. */
export const tells = (text = '', word = '', k = 0) => {
  const place = /(\d[\d,]*) of [\d,]+/.exec(text)?.[1].replaceAll(',', '');
  return text.includes(word) && (place === undefined ? text.includes(`${word} ${k}`) : Number(place) === k);
};

/**
 * Judge what the browser showed: `obs` is the observations of one walk, `want` what the repository
 * says (the broken variant's expected violations, the probes of the reference run). Returns the
 * list of failures; empty when the contract held in the browser.
 */
export function judge(obs, want) {
  const out = [];
  const need = (ok, msg) => { if (!ok) out.push(msg); };
  need(obs.panel, 'the IDE shows no contract panel');
  need(obs.modes?.join() === 'run,live,step', `the modes are ${obs.modes?.join()}, not run,live,step`);
  if (want.lean) need(/model proof/i.test(obs.leanText ?? '') && /not this Rhai/i.test(obs.leanText ?? ''), 'Lean is not labelled as a model proof that does not cover this Rhai');
  else need(/^No Lean file/.test(obs.leanText ?? '') && !/proved by lean|lean proves this/i.test(obs.leanText ?? ''), `a package without Lean must say so and claim no proof (${obs.leanText})`);
  need(/AST/.test(obs.runtimeNote ?? '') && /not a JIT/i.test(obs.runtimeNote ?? ''), 'the runtime note does not say AST re-execution, not a JIT');
  need(obs.beforeRun?.fresh === 'none' || obs.beforeRun?.fresh === 'false', 'a result is shown before anything ran');
  const base = obs.run;
  need(base?.fresh === 'true' && base?.verdict === 'ok', `the unedited run is not fresh and clean (${base?.fresh}, ${base?.verdict})`);
  need(base?.frames === want.probes && want.probes > 0, `the unedited picture has ${base?.frames} steps, the reference run has ${want.probes}`);
  need(base?.epistemic === 'conformance-tested', `the status after a clean run is ${base?.epistemic}, not conformance-tested`);
  if (want.lean) need(/not this Rhai/i.test(obs.epistemicText ?? ''), `the status says "${obs.epistemicText}", not that Lean proves the model and not this Rhai`);
  else need(/conformance-tested/i.test(obs.epistemicText ?? '') && !/proved|lean proves/i.test(obs.epistemicText ?? ''), `the status says "${obs.epistemicText}": without Lean it may claim conformance testing only`);
  const edited = obs.edit;
  need(edited?.staleBeforeRun === true, 'after an edit the old result is not marked stale: a stale result is shown as new');
  need(edited?.previewFreshBeforeRun === 'false', 'after an edit the preview still claims to be fresh');
  const after = obs.editRun;
  need(after?.fresh === 'true', 'the edited script ran but its result is not marked fresh');
  need(after?.frames !== undefined && after.frames > 0 && after.stamp !== base?.stamp, `the picture did not follow the edit: ${after?.frames} steps drawn from stamp ${after?.stamp}, as before`);
  need(after?.verdict === 'violated' && (want.plantViolates ?? []).some((v) => (after.violations ?? []).includes(v)), `the oracle did not name ${(want.plantViolates ?? []).join()} (${want.editLabel ?? 'the edit'}) (${after?.violations?.join()})`);
  need(after?.epistemic === 'not-verified', `a run that violates the contract is labelled ${after?.epistemic}`);
  need(obs.draft?.saved === true, 'the edited draft was not saved in localStorage');
  need(obs.draft?.restored === 'restored' && obs.draft?.sourceEdited === true, 'the draft was not restored after a reload');
  need(obs.draft?.unchanged === true, 'restoring the draft wrote it back without an edit');
  need(obs.draft?.restoredRun === 'violated', `the restored draft, run, gave ${obs.draft?.restoredRun}: it is not the edited script`);
  need(obs.live?.fresh === 'true' && obs.live?.verdict === 'ok' && obs.live?.frames === want.probes, 'Live did not recompute the restored script by itself');
  const lie = obs.lie;
  need(lie?.own === 'passed', `the rewritten check() did not pass itself (${lie?.own})`);
  need(lie?.verdict === 'violated', 'a check() rewritten to return true made the broken variant pass the oracle');
  for (const p of want.lieViolates ?? []) need((lie?.violations ?? []).includes(p), `the oracle did not name ${p} for the broken variant`);
  const at = Math.min(2, want.probes); // a run of one step has no second
  need(obs.step?.shown === at && tells(obs.step?.caption, want.stepWord, at), `Step at ${at} shows ${obs.step?.shown} steps (${obs.step?.caption})`);
  const mute = (obs.captions ?? []).filter((c) => c.shown !== c.step || !tells(c.text, want.stepWord, c.step) || /undefined|NaN/.test(c.text));
  need(obs.captions?.length > 0 && mute.length === 0, `${mute.length} of ${obs.captions?.length ?? 0} steps are not told by their caption (step ${mute[0]?.step} shows ${mute[0]?.shown}: ${mute[0]?.text})`);
  need(obs.before?.shown === 0 && obs.before.text !== '' && obs.before.text !== obs.captions?.[0]?.text, `before the first step the caption tells step 1 (${obs.before?.text})`);
  need(obs.requestEdit?.stale === true && obs.requestEdit?.same === true, `an edited request redrew the old result (stale ${obs.requestEdit?.stale}, same picture ${obs.requestEdit?.same})`);
  need(obs.step?.hash?.includes('mode=step') && obs.step?.hash?.includes(`step=${at}`), `the URL does not hold the mode and the probe (${obs.step?.hash})`);
  need(obs.draft?.keptOnLeave === true, 'an edit made just before the page was left is not in the draft');
  need(obs.early?.early === true && obs.early.fresh === 'true' && obs.early.verdict === 'violated', `Run pressed before the panel was ready did not run the draft on its input (early ${obs.early?.early}, ${obs.early?.fresh}/${obs.early?.verdict})`);
  need(obs.draft?.discarded === true, 'discarding the draft did not clear it');
  need(obs.draft?.leftTheBrowser === false, 'a request left the browser while a draft was kept');
  const cs = obs.cases;
  need(cs?.summary === 'ok', `the reference cases do not all hold in the browser (${cs?.summary})`);
  need(cs?.cases?.length === want.cases && cs.cases.every((x) => x.state === 'ok'), `${cs?.cases?.filter((x) => x.state === 'ok').length} of ${want.cases} reference cases are shown certified, with a wrong expectation refused`);
  need(cs?.refusals?.length === want.refusals && cs.refusals.every((x) => x.state === 'ok'), `${cs?.refusals?.filter((x) => x.state === 'ok').length} of ${want.refusals} refused requests are shown refused by their precondition`);
  const ran = (cs?.used ?? []).filter((x) => x.fresh === 'true' && x.verdict === 'ok');
  need(ran.length === want.cases, `Use ran ${ran.length} of ${want.cases} reference cases in the panel, fresh and clean (${(cs?.used ?? []).filter((x) => !ran.includes(x)).map((x) => `${x.id}: ${x.fresh}/${x.verdict}`).join(', ')})`);
  need(obs.hooks?.linked === 'ok' && obs.hooks?.total === obs.hooks?.events && obs.hooks?.events > 0, `the linked hook file reported ${obs.hooks?.total} of ${obs.hooks?.events} events (${obs.hooks?.linked})`);
  need(obs.hooks?.own === '"hooked"', `the reader's own hook reported ${obs.hooks?.own}`);
  need(/takes 1 param/.test(obs.hooks?.refused ?? ''), `a hook with wrong parameters was not refused with its reason (${obs.hooks?.refused})`);
  need(obs.assist?.underlined === true, 'a hook that does not compile has no underlined error');
  need(obs.assist?.formatted === true, 'Format did not indent the hook');
  need(obs.assist?.clean === true, 'the IDE does not say that the repository\'s script has no problems');
  need(obs.hooks?.room?.source >= 100, `open hooks leave the source ${obs.hooks?.room?.source} px`);
  need(obs.hooks?.room?.cut === 0, `open hooks cut ${obs.hooks?.room?.cut} bar(s) above the source`);
  need(obs.hooks?.room?.over <= 1, `open hooks push the column ${obs.hooks?.room?.over} px over the status line`);
  need(obs.hooks?.closed === true, 'closing the hooks left them in the URL');
  need(obs.max?.filled === true && obs.max?.stillInIde === true, 'Maximise did not fill the viewport, or Escape left the IDE instead of restoring');
  return out;
}

const snap = (p) => p.evaluate(() => {
  const el = document.querySelector('[data-ide-contract]');
  const svg = el?.querySelector('[data-contract-svg]');
  return {
    fresh: el?.dataset.contractFresh, mode: el?.dataset.contractMode,
    verdict: el?.querySelector('[data-contract-verdict]')?.dataset.contractVerdict,
    violations: [...(el?.querySelectorAll('[data-violation]') ?? [])].map((x) => x.dataset.violation),
    frames: svg ? Number(svg.dataset.contractFrames) : undefined, shown: svg ? Number(svg.dataset.contractShown) : undefined,
    own: el?.querySelector('[data-contract-own-check]')?.dataset.contractOwnCheck,
    epistemic: el?.querySelector('[data-epistemic]')?.dataset.epistemic,
    previewFresh: el?.querySelector('[data-contract-preview]')?.dataset.fresh,
    stale: Boolean(el?.querySelector('[data-stale]')), stamp: svg?.dataset.stamp ?? el?.querySelector('[data-contract-preview]')?.dataset.stamp ?? '',
    caption: el?.querySelector('[data-contract-caption]')?.textContent ?? '',
  };
});

/** Wait until the panel holds a result computed from the text on screen (or the stale state). */
async function waitFresh(p, value = 'true', ms = 60000) {
  await p.waitForFunction((v) => document.querySelector('[data-ide-contract]')?.dataset.contractFresh === v
    && document.querySelector('[data-contract-verdict]')?.dataset.contractVerdict !== 'none', value, { timeout: ms });
}

const replaceSource = async (p, text) => {
  await p.locator('[data-ide-editor] .cm-content').click();
  await p.keyboard.press('ControlOrMeta+A');
  await p.keyboard.insertText(text);
};

/** The panel of this algorithm: after a change of the hash the last one's panel is still there. */
const panelReady = (p, id) => p.waitForSelector(`[data-ide-plate="${id}"] [data-ide-contract][data-contract-ready="true"]`, { timeout: 90000 });

const open = async (p, base, id, theme) => {
  await p.goto(`${base}#/ide/${enc(id)}?file=${enc(FILE(id))}${theme === 'light' ? '&theme=light' : ''}`, { waitUntil: 'load' });
  await ideArea(p, 'contract');
  await panelReady(p, id);
};

/** The lab module, held back so that a panel is on the page before its reference request is. */
const LAB_MODULE = '**/algoglyph_lab*.wasm';

/** Run pressed before the panel has its input: it waits for the input and is judged, never refused on nothing. */
async function earlyRun(p, { base, label, fail }, id, theme) {
  const where = `${label} contract ${id} early run`;
  const held = [];
  await p.route(LAB_MODULE, (r) => { held.push(r); });
  await p.goto(`${base}#/ide/${enc(id)}?file=${enc(FILE(id))}${theme === 'light' ? '&theme=light' : ''}`, { waitUntil: 'load' });
  await ideArea(p, 'contract');
  await p.click(`[data-ide-contract="${id}"] [data-contract-run]`);
  if (await p.getAttribute('[data-ide-contract]', 'data-contract-ready')) fail(where, 'the panel was ready before the lab was, so the section proves nothing');
  for (const r of held.splice(0)) await r.continue();
  await p.unroute(LAB_MODULE);
  await waitFresh(p);
  const got = await p.getAttribute('[data-contract-verdict]', 'data-contract-verdict');
  if (got === 'precondition') fail(where, 'the run was refused on an empty request instead of waiting for the panel\'s own');
}

/** Walk one contracted algorithm whole, in the dark desktop pass. */
/**
 * Seeks the trace step by step and reads each caption: a view words its events differently (a visit,
 * a semidominator, an immediate dominator), so a caption read at one step proves one wording only.
 * A long trace is read at STEPS places spread over it, its last step among them.
 */
const STEPS = 60;
async function everyCaption(p) {
  return p.evaluate((most) => {
    const slider = document.querySelector('[data-contract-step]');
    const n = Number(slider.max), at = new Set();
    for (let i = 1; i <= Math.min(n, most); i++) at.add(n <= most ? i : Math.round((i * n) / most));
    const back = slider.value, out = [];
    const seek = (v) => { slider.value = String(v); slider.dispatchEvent(new Event('input', { bubbles: true })); };
    for (const k of at) {
      seek(k);
      out.push({ step: k, shown: Number(document.querySelector('[data-contract-svg]')?.dataset.contractShown), text: document.querySelector('[data-contract-caption]')?.textContent ?? '' });
    }
    seek(back);
    return out;
  }, STEPS);
}

/** What the panel shows before the first step: the slider's left end. */
const beforeFirst = (p) => p.evaluate(() => {
  const slider = document.querySelector('[data-contract-step]'), back = slider.value;
  const seek = (v) => { slider.value = v; slider.dispatchEvent(new Event('input', { bubbles: true })); };
  seek('0');
  const at = { shown: Number(document.querySelector('[data-contract-preview]').dataset.contractShown), text: document.querySelector('[data-contract-caption]').textContent };
  seek(back);
  return at;
});

/** Empty the first field of the request, look, and put it back: the picture is still the old run's. */
const editRequest = (p) => p.evaluate(() => {
  const field = document.querySelector('[data-contract-input]'), host = document.querySelector('[data-contract-preview]');
  const back = field.value, drawn = host.innerHTML;
  const type = (v) => { field.value = v; field.dispatchEvent(new Event('input', { bubbles: true })); };
  type('');
  const seen = { stale: host.dataset.fresh === 'false', same: host.innerHTML === drawn };
  type(back);
  return seen;
});

async function walk(p, ctx, id) {
  const { base, fail } = ctx;
  const where = `${ctx.label} contract ${id}`;
  const rec = await (await fetch(`${base}sources/plates/${id}.json`)).json();
  const original = await (await fetch(new URL(rec.files[FILE(id)].url, base).href)).text();
  const outside = [];
  const onRequest = (r) => { const u = r.url(); if (!u.startsWith(base) && !/^(blob|data):/.test(u)) outside.push(u); };
  p.on('request', onRequest);
  await open(p, base, id, 'dark');
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await panelReady(p, id);
  const obs = { panel: true };
  obs.modes = await p.$$eval('[data-contract-mode-button]', (bs) => bs.map((b) => b.dataset.contractModeButton));
  await p.locator('[data-contract-evidence] summary').click();
  obs.leanText = await p.locator('[data-contract-lean]').textContent();
  obs.runtimeNote = await p.locator('[data-contract-runtime-note]').textContent();
  obs.beforeRun = await snap(p);

  // Run: the unedited script, judged by the independent oracle
  await p.click('[data-contract-run]');
  await waitFresh(p);
  obs.run = await snap(p);
  obs.epistemicText = await p.locator('[data-epistemic]').textContent();
  const probes = obs.run.frames;

  // edit the real Rhai: the package's own first broken variant (its pedagogy), with its own check() intact
  const plan = walkPlan(process.cwd(), id);
  if (!plan.walk) throw new Error(`${id}: the contract declares no walk`);
  if (!plan.lie) throw new Error(`${id}: pedagogy.exercises needs a variant that rewrites check()`);
  const linear = applyMutations(original, [plan.walk.edit]);
  await replaceSource(p, linear);
  await waitFresh(p, 'false');
  const stale = await snap(p);
  obs.edit = { staleBeforeRun: stale.stale && stale.fresh === 'false', previewFreshBeforeRun: stale.previewFresh };
  await p.keyboard.press('ControlOrMeta+Enter');
  await waitFresh(p);
  obs.editRun = await snap(p);
  if (ctx.shots) await p.screenshot({ path: `${ctx.shots}/contract-${id}-edited.png` }).catch(() => undefined);

  // Wait for this package and the exact edit. Another tab's draft is not evidence.
  const compiled = JSON.parse(readFileSync(`algorithms/${id}/contract.json`, 'utf8'));
  const key = `algoglyph:draft:${id}:v${compiled.version}`;
  const readDraft = () => p.evaluate((k) => localStorage.getItem(k), key);
  await p.waitForFunction(({ k, source }) => {
    const raw = localStorage.getItem(k);
    return raw && JSON.parse(raw).source === source;
  }, { k: key, source: linear }, { timeout: 10000 });
  const saved = await readDraft();
  obs.draft = { saved: Boolean(saved) };
  await p.reload({ waitUntil: 'load' });
  await panelReady(p, id);
  // past the delay of a save: the note that a draft was restored stays until the next edit
  await p.waitForTimeout(800);
  await p.click('[data-contract-run]');
  await waitFresh(p);
  obs.draft.restoredRun = (await snap(p)).verdict;
  const reloaded = await readDraft();
  obs.draft.restored = await p.locator('[data-contract-draft]').getAttribute('data-contract-draft');
  obs.draft.sourceEdited = Boolean(reloaded && JSON.parse(reloaded).source === linear);
  obs.draft.unchanged = reloaded === saved;

  // Live: back to the repository's script; Run is never pressed
  await p.click('[data-contract-mode-button="live"]');
  await p.click('[data-contract-reset]');
  await waitFresh(p);
  obs.live = await snap(p);

  // a broken variant with a lying check()
  await p.click('[data-contract-mode-button="run"]');
  await p.click(`[data-contract-exercise="${plan.lie.id}"]`);
  await p.click('[data-contract-run]');
  await waitFresh(p);
  obs.lie = await snap(p);

  // Step: back to the real script and the example, seek the trace the script emitted. Reset keeps
  // the input, and an exercise may have set its own, whose run can be a single step.
  await p.click('[data-contract-discard]');
  await p.click('[data-contract-mode-button="step"]');
  await p.click('[data-contract-run]');
  await waitFresh(p);
  const second = String(Math.min(2, probes));
  await p.locator('[data-contract-step]').fill(second);
  await p.waitForFunction((k) => document.querySelector('[data-contract-svg]')?.dataset.contractShown === k, second, { timeout: 10000 }).catch(() => undefined);
  const st = await snap(p);
  obs.step = { shown: st.shown, caption: st.caption, hash: await p.evaluate(() => location.hash) };
  obs.captions = await everyCaption(p);
  obs.before = await beforeFirst(p);
  obs.requestEdit = await editRequest(p);
  await ctx.axe(p, `${where} step`);
  await ctx.overflow(p, `${where} step`);

  // an edit, and the page left at once: the edit is in the draft
  const here = await p.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('algoglyph:draft:')) localStorage.removeItem(k);
    return location.hash;
  });
  await replaceSource(p, linear);
  await p.evaluate(() => { location.hash = '#/'; });
  await p.waitForFunction(() => !document.querySelector('[data-ide-contract]'), null, { timeout: 30000 });
  const left = await readDraft();
  obs.draft.keptOnLeave = Boolean(left && JSON.parse(left).source === linear);
  // back, with Run pressed the moment it is on screen, before the panel has read its example input
  await p.evaluate((h) => {
    new MutationObserver((_, o) => {
      const run = document.querySelector('[data-contract-run]');
      if (!run) return;
      o.disconnect();
      window.__early = run.closest('[data-ide-contract]').dataset.contractReady !== 'true';
      run.click();
    }).observe(document.body, { childList: true, subtree: true });
    location.hash = h;
  }, here.replace('mode=step', 'mode=run'));
  await panelReady(p, id);
  await waitFresh(p, 'true', 20000).catch(() => undefined);
  const pressed = await snap(p);
  obs.early = { early: await p.evaluate(() => window.__early), fresh: pressed.fresh, verdict: pressed.verdict };

  // discard the draft
  await replaceSource(p, linear);
  await p.waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith('algoglyph:draft:')), null, { timeout: 10000 }).catch(() => undefined);
  await p.click('[data-contract-discard]');
  obs.draft.discarded = await p.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('algoglyph:draft:')));
  obs.draft.leftTheBrowser = outside.length > 0;

  // the reference cases: certified, each with its negative control, the refused requests refused
  // by their preconditions, and each case's request run in the panel by its Use button
  await p.click('[data-contract-cases]');
  await p.waitForSelector('[data-contract-cases-summary]', { timeout: 120000 });
  obs.cases = await p.evaluate(() => ({
    summary: document.querySelector('[data-contract-cases-summary]')?.dataset.contractCasesSummary,
    cases: [...document.querySelectorAll('[data-contract-case]')].map((x) => ({ id: x.dataset.contractCase, state: x.dataset.state })),
    refusals: [...document.querySelectorAll('[data-contract-refusal]')].map((x) => ({ id: x.dataset.contractRefusal, state: x.dataset.state })),
  }));
  obs.cases.used = [];
  for (const { id: caseId } of obs.cases.cases) {
    // the click sets the input and marks the old result stale before it returns, so fresh means this case ran
    await p.click(`[data-contract-use-case="${caseId}"]`);
    await waitFresh(p).catch(() => undefined);
    const s = await snap(p);
    obs.cases.used.push({ id: caseId, fresh: s.fresh, verdict: s.verdict });
  }
  await p.click('[data-contract-reset]');

  // hooks: a link opens and runs a hook file; the reader's own text runs as typed; closing leaves the URL
  await p.evaluate(() => localStorage.clear());
  await p.goto(`${base}#/ide/${enc(id)}?file=${enc(FILE(id))}&hooks=count-events`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  const settled = () => p.waitForFunction(() => !['none', 'running'].includes(document.querySelector('[data-hooks-result]')?.dataset.hooksResult ?? 'none'), null, { timeout: 90000 });
  await settled();
  // a run that failed draws its message and no report: say the message, not a 90 s wait for the report
  const failed = p.locator('[data-hooks-result="error"]');
  if (await failed.count()) throw new Error(`the linked hook did not run: ${(await failed.textContent())?.trim()}`);
  const report = () => p.getAttribute('[data-hooks-report]', 'data-json');
  obs.hooks = { linked: await p.getAttribute('[data-hooks-result]', 'data-hooks-result'), total: JSON.parse(await report()).total };
  obs.hooks.events = Number(/^(\d+) events/.exec(await p.locator('[data-hooks-result] p').nth(1).textContent())?.[1]);
  // the source stays in view beside open hooks, and the column ends where the status line starts
  obs.hooks.room = await p.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    const source = box('[data-ide-editor]'), row = document.querySelector('[data-ide-editor]').parentElement;
    const over = Math.max(...[...row.querySelectorAll('.ag-ide-contract, .ag-ide-run')].map((e) => e.getBoundingClientRect().bottom)) - row.getBoundingClientRect().bottom;
    const cut = [...row.children].filter((e) => !e.matches('[data-ide-editor], .ag-ide-contract, .ag-ide-run') && e.clientHeight > 0 && getComputedStyle(e).overflowY !== 'visible' && e.scrollHeight > e.clientHeight + 1).length;
    return { source: Math.round(source.height), over: Math.round(over), cut };
  });
  await ctx.axe(p, `${where} hooks`);
  await ctx.overflow(p, `${where} hooks`);
  if (ctx.shots) await p.screenshot({ path: `${ctx.shots}/hooks-${id}.png` }).catch(() => undefined);
  await p.fill('[data-hooks-editor]', 'fn after(input, output) { "hooked" }');
  await p.press('[data-hooks-editor]', 'ControlOrMeta+Enter');
  await settled();
  obs.hooks.own = await report();
  await p.fill('[data-hooks-editor]', 'fn before() { 1 }');
  await p.click('[data-hooks-run]');
  await settled();
  obs.hooks.refused = await p.locator('[data-hooks-result]').textContent();
  // the assistance (rule project.rhai-is-formatted): a fault underlined in the hooks and named in the
  // IDE's status line, and Format, in both editors
  await p.fill('[data-hooks-editor]', 'fn after(input, output) {\nlet x = ;\n}');
  obs.assist = { underlined: await p.waitForSelector('[data-hooks] .ag-fault', { timeout: 20000 }).then(() => true, () => false) };
  await p.fill('[data-hooks-editor]', 'fn after(input, output) {\n1\n}');
  await p.waitForSelector('[data-hooks] .ag-fault', { state: 'detached', timeout: 20000 }).catch(() => undefined);
  await p.click('[data-hooks-format]');
  obs.assist.formatted = await p.waitForFunction(() => [...document.querySelectorAll('[data-hooks-editor] .cm-line')].some((l) => l.textContent === '    1'), null, { timeout: 20000 }).then(() => true, () => false);
  obs.assist.clean = await p.waitForSelector('[data-ide-fault="none"]', { timeout: 20000 }).then(() => true, () => false);
  await p.click('[data-hooks] > summary');
  obs.hooks.closed = await p.waitForFunction(() => !location.hash.includes('hooks='), null, { timeout: 10000 }).then(() => true, () => false);

  // Maximise, then Escape restores without leaving the IDE
  await p.click('[data-contract-max]');
  const filled = await p.evaluate(() => {
    const r = document.querySelector('[data-ide-contract]').getBoundingClientRect();
    return r.width >= innerWidth - 2 && r.height >= innerHeight - 2;
  });
  await ctx.axe(p, `${where} maximised`);
  await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await p.keyboard.press('Escape');
  const restored = await p.evaluate(() => !document.querySelector('[data-ide-contract]')?.hasAttribute('data-max'));
  obs.max = { filled, stillInIde: restored && (await p.locator('[data-ide]').count()) === 1 };
  p.off('request', onRequest);

  const file = JSON.parse(readFileSync(`algorithms/${id}/cases.json`, 'utf8'));
  const want = { cases: file.cases.length, refusals: (file.refused ?? []).length, probes, lean: Boolean(compiled.declarations.contract.formal.lean), plantViolates: [plan.walk.editViolates], editLabel: plan.walk.editLabel, stepWord: plan.walk.stepWord, lieViolates: plan.walk.lieViolates };
  for (const m of judge(obs, want)) fail(where, m);
}

/**
 * The contract section of the browser gate, over the algorithms of this part (`ids`). Each one has a
 * page of its own, closed when it is done: one page for all of them died after more than half an hour
 * and took the part's verdict with it (jobs 160348781100 and 160393333060). The log names each before
 * it is walked, so a page that dies says where. Returns the algorithms judged.
 */
export async function auditContract({ context, base, label, page, fail, axe, overflow, log, shots, theme, width, ids = contractSample() }) {
  const whole = theme === 'dark' && width >= 1024;
  const ctx = { base, label, fail, axe, overflow, shots };
  const alone = async (where, run) => {
    log(where);
    let p;
    try {
      p = await page(context, where);
      await run(p);
    } catch (e) {
      fail(where, `stopped: ${e.message.split('\n')[0]}`);
    } finally {
      await p?.close();
    }
  };
  if (ids.length) await alone(`${label} contract ${ids[0]} early run`, (p) => earlyRun(p, ctx, ids[0], theme));
  for (const id of ids) {
    await alone(`${label} contract ${id}`, async (p) => {
      if (whole) await walk(p, ctx, id);
      else {
        await open(p, base, id, theme);
        await p.click('[data-contract-run]');
        await waitFresh(p);
        await axe(p, `${label} contract ${id}`);
        await overflow(p, `${label} contract ${id}`);
      }
    });
  }
  log(`contract ${label}: ${ids.length} algorithm(s)${whole ? ' walked whole' : ''}`);
  return ids;
}
