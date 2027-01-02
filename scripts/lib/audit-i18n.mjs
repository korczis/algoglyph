// The browser gate's i18n section (scripts/audit-ui.mjs --only i18n, rule
// project.bilingual-algorithm-docs): every package with bilingual documents, in a real browser, the
// way a reader uses it. In the dark desktop pass each is walked whole:
//   - a deep link with lang=en opens the English document (its root says lang="en");
//   - the reader changes the input, chooses Step, runs and moves to probe 2;
//   - switching to Czech shows the Czech document (lang="cs", the Czech title, no English summary:
//     a fallback is not a translation) while the same IDE stays mounted with the same algorithm,
//     the same input, the same mode, the same probe and the same fresh result, and the URL holds
//     lang=cs beside mode=step&step=2;
//   - switching back to English restores the English document with the state still in place;
//   - a link that names only lang=cs, followed inside the open IDE, switches the same way;
//   - a reload of the Czech link opens the Czech document again, in Step mode.
// The other passes open the Czech document (both themes, 390 and 1440 px) for axe and overflow.
// `judge` is pure: test/i18n-audit.test.ts proves it refuses doctored observations.
import { readFileSync } from 'node:fs';
import { judge as judgeModel, optedIn } from './i18n.mjs';

const enc = encodeURIComponent;
const DOC = (id, l) => `algorithms/${id}/i18n/README.${l}.md`;

/** What the repository says each locale's document shows: its title and its summary. */
export function expected(root, id) {
  if (!optedIn(root).includes(id)) return null;
  const { model } = judgeModel(root, id);
  if (!model) return null;
  const pick = (l) => ({ title: model.locales[l].units.get('title'), summary: model.locales[l].units.get('summary') });
  return { en: pick('en'), cs: pick('cs') };
}

/** How the contract panel's field shows a value: a list of numbers comma-separated, a record as JSON. */
const fieldText = (v) => (Array.isArray(v) && v.every((x) => typeof x === 'number') ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v));

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Judge one walk. `obs.before` is the state just before the switch, `obs.cs` and `obs.en` after
 * switching to Czech and back, `obs.deep` the first English deep link, `obs.reload` the Czech link
 * reloaded. Returns the failures; empty when the switch kept everything it must.
 */
export function judge(obs, want) {
  const out = [];
  const need = (ok, msg) => { if (!ok) out.push(msg); };
  need(obs.deep?.lang === 'en' && obs.deep?.title === want.en.title, `lang=en opened ${obs.deep?.lang} "${obs.deep?.title}", not the English document`);
  const b = obs.before ?? {};
  need(b.mode === 'step' && b.step === 2 && b.fresh === 'true', `the state before the switch is not a fresh run at probe 2 in Step (${b.mode}, ${b.step}, ${b.fresh})`);
  for (const [l, s] of [['cs', obs.cs], ['en', obs.en]]) {
    const w = want[l];
    need(s?.lang === l, `after switching to ${l} the document says lang="${s?.lang}"`);
    need(s?.title === w.title, `after switching to ${l} the title is "${s?.title}", not "${w.title}"`);
    need(s?.file?.endsWith(`README.${l}.md`), `after switching to ${l} the IDE shows ${s?.file}`);
    if (l !== 'en') need(!s?.text?.includes(want.en.summary), `the ${l} document shows the English summary: a fallback, not a translation`);
    need(s?.pressed === l, `the switch marks ${s?.pressed} as the language, not ${l}`);
    need(s?.sameIde === true, `switching to ${l} remounted the IDE: the run state did not survive, it was rebuilt`);
    need(s?.algorithm === b.algorithm, `switching to ${l} changed the algorithm from ${b.algorithm} to ${s?.algorithm}`);
    need(same(s?.inputs, b.inputs), `switching to ${l} changed the input: ${JSON.stringify(b.inputs)} became ${JSON.stringify(s?.inputs)}`);
    need(s?.mode === b.mode && s?.step === b.step, `switching to ${l} moved the execution from ${b.mode} ${b.step} to ${s?.mode} ${s?.step}`);
    need(s?.fresh === 'true' && s?.shown === b.shown, `switching to ${l} lost the result (${s?.fresh}, ${s?.shown} of ${b.shown} probes shown)`);
    need(s?.hash?.includes(`lang=${l}`) && s?.hash?.includes('mode=step') && s?.hash?.includes('step=2'), `the URL after switching to ${l} does not hold the language and the step (${s?.hash})`);
  }
  const u = obs.viaUrl ?? {};
  need(u.lang === 'cs' && u.title === want.cs.title && u.sameIde === true && u.mode === b.mode && u.step === b.step && same(u.inputs, b.inputs),
    `a link naming lang=cs inside the IDE showed ${u.lang} "${u.title}" (same IDE ${u.sameIde}, ${u.mode} ${u.step})`);
  need(obs.reload?.lang === 'cs' && obs.reload?.title === want.cs.title && obs.reload?.mode === 'step', `a reload of the Czech link shows ${obs.reload?.lang} "${obs.reload?.title}" in ${obs.reload?.mode}`);
  return out;
}

const snap = (p) => p.evaluate(() => {
  const ide = document.querySelector('[data-ide]');
  const c = document.querySelector('[data-ide-contract]');
  const pre = document.querySelector('[data-ide-preview]');
  const svg = c?.querySelector('[data-contract-svg]');
  return {
    sameIde: Boolean(ide) && ide === window.__i18nIde && c === window.__i18nContract,
    algorithm: ide?.dataset.idePlate, file: ide?.dataset.ideLoaded,
    lang: pre?.querySelector('[data-ide-doc]')?.getAttribute('lang'), title: pre?.querySelector('h1')?.textContent?.replace(/#$/, '').trim(), text: pre?.textContent ?? '',
    pressed: document.querySelector('[data-ide-lang][aria-pressed="true"]')?.dataset.ideLang,
    inputs: Object.fromEntries([...(c?.querySelectorAll('[data-contract-input]') ?? [])].map((x) => [x.dataset.contractInput, x.value])),
    mode: c?.dataset.contractMode, step: Number(c?.querySelector('[data-contract-step]')?.value ?? -1),
    fresh: c?.dataset.contractFresh, shown: svg ? Number(svg.dataset.contractShown) : undefined,
    hash: location.hash,
  };
});

// the IDE of THIS package: after a hash route from another package's IDE, the old one is in the page until the new one mounts
const ready = (p, id) => p.waitForSelector(`[data-ide][data-ide-plate="${id}"] [data-ide-contract][data-contract-ready="true"]`, { timeout: 90000 });
const docIn = (p, l) => p.waitForFunction((x) => document.querySelector('[data-ide-preview] [data-ide-doc]')?.getAttribute('lang') === x, l, { timeout: 30000 });

/** Every button the IDE put on the page since the last call had its name when it appeared. */
async function namedButtons(p, fail, where) {
  const empty = await p.evaluate(() => { const b = window.__emptyButtons; window.__emptyButtons = []; return b; });
  if (empty.length) fail(where, `${empty.length} button(s) appeared without a name: ${empty[0]}`);
}

async function walk(p, ctx, id, want) {
  const { base, fail } = ctx;
  const where = `${ctx.label} i18n ${id}`;
  await p.goto(`${base}#/ide/${enc(id)}?lang=en`, { waitUntil: 'load' });
  await ready(p, id);
  await docIn(p, 'en');
  await p.evaluate(() => { window.__i18nIde = document.querySelector('[data-ide]'); window.__i18nContract = document.querySelector('[data-ide-contract]'); });
  const obs = { deep: await snap(p) };
  // the reader's own experiment: another request, Step, a run, step 2. The request is the last
  // reference case's first number beside the default's other fields; when that run has no step 2
  // (bin-packing: capacity 1 beside the default's larger sizes is refused, run 49795624218 read
  // "step, 0"), a whole reference case, the last first, which the contract accepts by construction
  const cases = JSON.parse(readFileSync(`algorithms/${id}/cases.json`, 'utf8')).cases;
  const last = cases.at(-1).input;
  const field = Object.keys(last).find((k) => typeof last[k] === 'number') ?? Object.keys(last)[0];
  for (const request of [{ [field]: last[field] }, ...cases.map((c) => c.input).reverse()]) {
    for (const [k, v] of Object.entries(request)) {
      const box = p.locator(`[data-contract-input="${k}"]`);
      if (await box.count()) await box.fill(fieldText(v));
    }
    await p.click('[data-contract-mode-button="step"]');
    await p.click('[data-contract-run]');
    await p.waitForFunction(() => document.querySelector('[data-ide-contract]')?.dataset.contractFresh === 'true', null, { timeout: 60000 });
    const frames = await p.evaluate(() => Number(document.querySelector('[data-contract-svg]')?.dataset.contractFrames ?? 0));
    if (frames >= 2) break;
  }
  await p.locator('[data-contract-step]').fill('2');
  await p.waitForFunction(() => document.querySelector('[data-contract-svg]')?.dataset.contractShown === '2', null, { timeout: 10000 }).catch(() => undefined);
  obs.before = await snap(p);
  await p.click('[data-ide-lang="cs"]');
  await docIn(p, 'cs');
  obs.cs = await snap(p);
  await ctx.axe(p, `${where} cs`);
  await ctx.overflow(p, `${where} cs`);
  if (ctx.shots) await p.screenshot({ path: `${ctx.shots}/i18n-${id}-cs.png` }).catch(() => undefined);
  await p.click('[data-ide-lang="en"]');
  await docIn(p, 'en');
  obs.en = await snap(p);
  // a link inside the open IDE that names only the language
  await p.evaluate((x) => { location.hash = `#/ide/${x}?lang=cs&mode=step&step=2`; }, enc(id));
  await docIn(p, 'cs');
  obs.viaUrl = await snap(p);
  // the Czech link, reloaded: the language and the mode come back from the URL alone
  await p.goto(`${base}#/ide/${enc(id)}?file=${enc(DOC(id, 'cs'))}&lang=cs&mode=step`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  await ready(p, id);
  await docIn(p, 'cs');
  obs.reload = await snap(p);
  await namedButtons(p, fail, where);
  for (const m of judge(obs, want)) fail(where, m);
}

/** The i18n section of the browser gate, over the packages of this part (`ids`). Each one has a page
 *  of its own: one page that walked all 132 packages ran for 25 minutes until its tab crashed, and
 *  the crash was then counted against every package after it. */
export async function auditI18n({ context, base, label, page, fail, axe, overflow, log, shots, theme, width, root = process.cwd(), ids = optedIn(root) }) {
  const whole = theme === 'dark' && width >= 1024;
  const ctx = { base, label, fail, axe, overflow, shots };
  // an editor has its accessible name when it appears, not only once its file has loaded: axe may
  // look in between, and so may a screen reader. A button of the IDE too: the status line's stood empty until
  // the script was analysed, which only a slow machine showed
  const watchNames = () => {
    window.__unnamed = 0;
    window.__emptyButtons = [];
    new MutationObserver((records) => {
      for (const n of records.flatMap((r) => [...r.addedNodes])) {
        for (const e of n.querySelectorAll?.('.cm-content') ?? []) if (!e.getAttribute('aria-label')) window.__unnamed++;
        for (const b of n.querySelectorAll?.('button') ?? []) {
          const named = b.textContent.trim() || b.title || b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') || b.querySelector('img[alt], svg title');
          if (!named && b.closest('[data-ide]') && !b.closest('[hidden], .hidden')) window.__emptyButtons.push(b.outerHTML.slice(0, 120));
        }
      }
    }).observe(document, { childList: true, subtree: true });
  };
  for (const id of ids) {
    let p;
    try {
      const want = expected(root, id);
      if (!want) { fail(`${label} i18n ${id}`, `the model of ${id} is not whole: node scripts/i18n.mjs names the defects`); continue; }
      p = await page(context, `${label} i18n ${id}`);
      await p.addInitScript(watchNames);
      if (whole) await walk(p, ctx, id, want);
      else {
        await p.goto(`${base}#/ide/${enc(id)}?lang=cs${theme === 'light' ? '&theme=light' : ''}`, { waitUntil: 'load' });
        await docIn(p, 'cs');
        // every editor on the page has its accessible name before axe looks (the previous route's editors are gone, the new one is named)
        await p.waitForFunction(() => [...document.querySelectorAll('.cm-content')].every((e) => e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')), null, { timeout: 30000 });
        const unnamed = await p.evaluate(() => { const n = window.__unnamed; window.__unnamed = 0; return n; });
        if (unnamed) fail(`${label} i18n ${id}`, `${unnamed} editor(s) appeared without an accessible name`);
        await namedButtons(p, fail, `${label} i18n ${id}`);
        await axe(p, `${label} i18n ${id} cs`);
        await overflow(p, `${label} i18n ${id} cs`);
      }
    } catch (e) {
      fail(`${label} i18n ${id}`, `stopped: ${e.message.split('\n')[0]}`);
    } finally {
      await p?.close();
    }
  }
  log(`i18n ${label}: ${ids.length} package(s)${whole ? ' walked whole, both languages' : ''}`);
  return ids;
}
