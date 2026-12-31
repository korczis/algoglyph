// The phone half of the one-control rule (project.one-control-one-code-block, ADR 0055): at 390 px
// every control takes a finger, a field's text does not make iOS zoom, and no page scrolls sideways.
//
// A control is what a reader can press or type in: a link with an address, a button, a select, a
// textarea, a visible input, a summary, an editable text and an element with a pressable role. Its
// target is the largest of its own box, the box of its label (a check, a toggle, a file) and the box
// of an absolutely placed ::before or ::after of it (a card's link that covers the card, a port of
// the flow studio). It is judged where a reader can reach it: painted, larger than 1 px, inside the
// page's width, in no aria-hidden or inert part. The size is 44 px each way (43.5 for rounding).
//
// One exemption, WCAG 2.5.8's own: a link in a sentence. It is one when it is drawn as text (an inline
// box without padding, border or ground) and the block around it holds words outside every control. A
// link that stands alone in a block is no word of a sentence, so it is judged.
//
// Every route the doctrine section walks is judged in that walk; the `targets` section adds what that
// walk does not open: one page of every kind in Czech, one of every kind of static page, and on each
// what folds or slides open. A kind is an address with its ids left out; none is typed here.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const config = parseYaml(readFileSync(join(ROOT, 'config/doctrine.yaml'), 'utf8')).targets;

/** Runs in the page: `{ judged, own, small, text, over }`; `own` are the controls outside the site's frame; `small` and `text` are `{ role, size, says }`. */
function measure({ minPx, textPx, page }) {
  const CONTROL = 'a[href], button, select, textarea, summary, input:not([type=hidden]), [contenteditable=true], [role=button], [role=tab], [role=link], [role=switch], [role=menuitem]';
  const TYPED = 'select, textarea, [contenteditable=true]:not([aria-readonly=true]), input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=button], [type=submit], [type=color])';
  const role = (e) => `${e.tagName.toLowerCase()}${[...e.classList].filter((c) => !c.includes(':')).slice(0, 2).map((c) => `.${c}`).join('')}`;
  const drawn = (r) => r.width > 1 && r.height > 1 && r.right > 0 && r.left < page;
  const asText = (e) => {
    const s = getComputedStyle(e);
    return s.display.startsWith('inline') && s.display !== 'inline-flex' && [s.paddingTop, s.paddingLeft, s.borderTopWidth].every((x) => parseFloat(x) === 0)
      && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor);
  };
  const inSentence = (e) => {
    if (!e.matches('a, button') || !asText(e)) return false;
    let block = e.parentElement;
    while (block && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
    if (!block) return false;
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let words = '';
    while (walk.nextNode()) {
      const up = walk.currentNode.parentElement;
      if (!up.closest(CONTROL) && up.checkVisibility()) words += ` ${walk.currentNode.data}`;
    }
    return /\p{L}{2,}/u.test(words);
  };
  const boxes = (e) => {
    const own = e.getBoundingClientRect();
    const scale = e.offsetWidth ? own.width / e.offsetWidth : 1;
    const out = [own];
    if (e.matches('input[type=checkbox], input[type=radio], input[type=file]')) for (const l of e.labels ?? []) out.push(l.getBoundingClientRect());
    for (const at of ['::before', '::after']) {
      const s = getComputedStyle(e, at);
      if (s.content !== 'none' && s.position === 'absolute') out.push({ width: parseFloat(s.width) * scale, height: parseFloat(s.height) * scale, left: own.left, right: own.right });
    }
    return out;
  };
  const small = []; const text = []; let judged = 0; let own = 0;
  for (const e of document.querySelectorAll(CONTROL)) {
    if (e.closest('[aria-hidden=true], [inert]') || !e.checkVisibility({ visibilityProperty: true })) continue;
    const seen = boxes(e).filter(drawn);
    if (!seen.length) continue;
    const says = (e.getAttribute('aria-label') || e.textContent.trim() || e.id || e.getAttribute('name') || '').replace(/\s+/g, ' ').slice(0, 40);
    if (e.matches(TYPED) && parseFloat(getComputedStyle(e).fontSize) < textPx) text.push({ role: role(e), size: getComputedStyle(e).fontSize, says });
    if (inSentence(e)) continue;
    judged += 1;
    if (!e.closest('nav, #sidebar, footer')) own += 1;
    const width = Math.max(...seen.map((r) => r.width)); const height = Math.max(...seen.map((r) => r.height));
    if (width < minPx - 0.5 || height < minPx - 0.5) small.push({ role: role(e), size: `${Math.round(width)}x${Math.round(height)}`, says });
  }
  return { judged, own, small, text, over: document.documentElement.scrollWidth - page };
}

export const sizes = (p, cfg = config) => p.evaluate(measure, { minPx: cfg.min_px, textPx: cfg.min_text_px, page: p.viewportSize().width });

/** Wait until the page has the controls it will have: the same number three times, and some of its own. */
async function settled(p) {
  let last = -1;
  let same = 0;
  for (let i = 0; i < config.settle_tries; i++) {
    await p.waitForTimeout(config.settle_ms);
    const { judged, own } = await sizes(p);
    const loading = await p.locator('[aria-busy="true"]:visible').count();
    same = own && judged === last && !loading ? same + 1 : 0;
    // a long page adds its cards in steps, and a busy machine can take a second between two
    if (same === 2) return;
    last = judged;
  }
  throw new Error(`its controls still change after ${config.settle_tries * config.settle_ms} ms`);
}

/** An address with its ids left out: `#/p/dijkstra?seed=1` is `#/p/*`, `papers/quicksort/` is `papers/*`. */
export function kindOf(route) {
  const [first, ...rest] = route.split('?')[0].replace(/^#\//, '').split('/').filter(Boolean);
  const path = [first ?? '', ...rest.map(() => '*')].join('/');
  return route.startsWith('#/') ? `#/${path}` : path;
}

/** The first route of every kind, in the order given. */
export function onePerKind(routes) {
  const by = new Map();
  for (const r of routes) if (!by.has(kindOf(r))) by.set(kindOf(r), r);
  return [...by.values()];
}

/** What a page's measurement refuses, one line a finding, the list's allowance taken off; `used` learns which entries matched. */
export function judge({ small, text, over }, kind, allowed = config.allowed, used = new Set()) {
  const out = [];
  const byRole = new Map();
  for (const s of small) byRole.set(s.role, [...(byRole.get(s.role) ?? []), s]);
  for (const [role, found] of byRole) {
    const entry = allowed.find((a) => a.kind === kind && a.role === role);
    if (entry) used.add(entry);
    if (found.length > (entry?.max ?? 0)) out.push(`${found.length} ${role} under 44 px${entry ? `, and the list allows ${entry.max}` : ''}: ${found.slice(0, 3).map((f) => `${f.size} "${f.says}"`).join(', ')}`);
  }
  for (const t of text) out.push(`${t.role} types at ${t.size}, under 16 px: "${t.says}"`);
  if (over > 1) out.push(`the page scrolls sideways by ${over} px`);
  return out;
}

/** What opens on a page, by the attribute that says so: a drawer, a pane, a menu. */
const OPENERS = 'button[aria-expanded="false"][aria-controls]:not([data-copy]), [data-drawer-toggle], [data-flow-pane-toggle], [data-flow-share]';

/**
 * One page: as it arrives, with every fold open, and with each drawer, pane and menu open in turn.
 * `frame` holds what has been opened of the site's own frame (the navbar and the sidebar), which is the
 * same on every page of a language and is opened once.
 * What it pressed goes to `pressed`; a control it could not press, or that says it stays closed, is a finding.
 */
export async function judgePage(p, where, kind, { fail, used, full, frame = new Set(), pressed = [] }) {
  await settled(p);
  const said = new Set();
  let judged = 0;
  const look = async (state) => {
    const m = await sizes(p);
    judged = Math.max(judged, m.judged);
    for (const f of judge(m, kind, config.allowed, used)) if (!said.has(f)) { said.add(f); fail(`${where}${state}`, f); }
  };
  await look('');
  if (!judged) fail(where, 'no control was found, so nothing was judged');
  if (!full) return judged;
  await p.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
  await look(' unfolded');
  // the elements themselves: a place in the list of what is closed moves on with each one that stays open
  for (const b of await p.locator(OPENERS).elementHandles()) {
    if (!(await b.isVisible().catch(() => false))) continue;
    const [name, shared, away] = await b.evaluate((e) => [(e.getAttribute('aria-label') || e.textContent).trim(),
      Boolean(e.closest('nav.fixed, #sidebar')), Boolean(e.closest('[inert]')) || e.getBoundingClientRect().right <= 0]);
    if (shared && frame.has(name)) continue;
    if (shared) frame.add(name);
    const refused = (e) => /element is inert|intercepts pointer events|not visible|outside of the viewport/.exec(e.message)?.[0] ?? e.message.split('\n')[0];
    const press = (what) => what.click({ timeout: 5000 }).then(() => p.waitForTimeout(400)).then(() => true, (e) => { fail(where, `"${name}" could not be pressed: ${refused(e)}`); return false; });
    // what stands in the closed drawer is reached by opening it; it is inert from the moment it closes,
    // while its place still slides
    if (away && !(await press(p.locator('[data-drawer-toggle]')))) continue;
    if (!(await press(b))) continue;
    pressed.push(name);
    if (await b.evaluate((e) => e.isConnected && e.getAttribute('aria-expanded') === 'false')) fail(where, `"${name}" was pressed and says it is still closed`);
    await look(` with "${name}" open`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
  }
  return judged;
}

const BAD = `<!doctype html><meta name=viewport content="width=device-width"><style>a,button{font:14px sans-serif}</style><body style="margin:0">
<button class=low style="width:80px;height:28px">low</button><button class=thin style="width:20px;height:60px">x</button>
<h3><a class=alone href="#/x">A title that is a link</a></h3><p>Words <a class=pill href="#/x" style="padding:2px;background:#eee">chip</a> around</p>
<input class=typed style="height:44px;width:200px;font-size:14px"><label style="display:block;height:20px;width:60px"><input class=check type=checkbox></label>
<div style="width:900px">wide</div></body>`;
const GOOD = `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><button style="width:44px;height:44px">ok</button>
<p>A sentence with <a href="#/x">a link</a> in it.</p><input style="height:44px;width:200px;font-size:16px;box-sizing:border-box">
<label style="display:block;height:44px;width:80px"><input type=checkbox> on</label>
<div style="position:relative;height:90px"><a href="#/x" class=cover>card</a></div><style>.cover::after{content:'';position:absolute;inset:0}</style>
<button hidden>gone</button><a href="#/x" style="position:absolute;left:-300px">drawer</a></body>`;

/** Folds that Escape leaves open, one that nothing can press and one that does not open. */
const FOLDS = `<!doctype html><meta name=viewport content="width=device-width"><style>button{display:block;width:80px;height:44px}</style><body style="margin:0">
${['a', 'b', 'c'].map((n) => `<button aria-expanded="false" aria-controls="x" onclick="this.setAttribute('aria-expanded', 'true')">${n}</button>`).join('')}
<button aria-expanded="false" aria-controls="x">dead</button><div style="position:relative"><button aria-expanded="false" aria-controls="x">covered</button>
<div style="position:absolute;inset:0"></div></div></body>`;

/** The page with every defect is refused for each, and the sound one for none. */
export async function targetsControl(context, fail) {
  const p = await context.newPage();
  await p.setContent(BAD);
  const bad = judge(await sizes(p), 'planted', []).join('\n');
  for (const [what, re] of [['a low button', /button\.low under/], ['a narrow button', /button\.thin under/], ['a link alone in its block', /a\.alone under/],
    ['a chip between words', /a\.pill under/], ['a small check', /input\.check under/], ['a field at 14 px', /input\.typed types at 14px/], ['a sideways scroll', /scrolls sideways/]]) {
    if (!re.test(bad)) fail('targets negative control', `${what} was not refused`);
  }
  await p.setContent(GOOD);
  const said = [];
  const pressed = [];
  const good = judge(await sizes(p), 'planted', []);
  if (good.length) fail('targets negative control', `a sound page was refused: ${good.join('; ')}`);
  await p.setContent(FOLDS);
  await judgePage(p, 'folds', 'planted', { fail: (_, what) => said.push(what), used: new Set(), full: true, pressed });
  if (pressed.join() !== 'a,b,c,dead') fail('targets negative control', `of the folds a, b, c and dead it pressed ${pressed.join() || 'none'}`);
  for (const [what, re] of [['a fold under a cover', /"covered" could not be pressed/], ['a fold that stays closed', /"dead" was pressed and says it is still closed/]]) if (!said.some((s) => re.test(s))) fail('targets negative control', `${what} was not refused`);
  if (said.length !== 2) fail('targets negative control', `the folds were refused for ${said.join('; ')}`);
  await p.close();
}

/** The static pages of the build, from its sitemap: the papers, the blog, the shared pages. */
export async function staticPages(base) {
  const xml = await fetch(`${base}sitemap.xml`).then((r) => (r.ok ? r.text() : ''));
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const root = locs.reduce((a, b) => (b.length < a.length ? b : a), locs[0] ?? '');
  return locs.map((l) => l.slice(root.length)).filter((l) => l && l !== 'cs/');
}

/** The section: Czech and the static pages by kind, every page with what opens on it. */
/**
 * One route of every kind the site's own links reach from the home page, however far: a page of each
 * kind is read for its links, so a kind nothing typed here names is found and judged.
 */
export async function kindRoutes(p, base) {
  const found = new Map([['#/', '#/']]);
  for (const [, route] of found) {
    await p.goto(base + route, { waitUntil: 'load' });
    await settled(p);
    const links = await p.evaluate(() => [...document.querySelectorAll('a[href^="#/"]')].map((a) => a.getAttribute('href').split('?')[0]));
    for (const l of links) if (!found.has(kindOf(l))) found.set(kindOf(l), l);
  }
  return [...found.values()];
}

export async function auditTargets({ context, base, label, page, fail, log }) {
  const began = Date.now();
  await targetsControl(context, fail);
  const reader = await page(context, `${label} kinds`);
  const app = await kindRoutes(reader, base);
  await reader.close();
  const statics = onePerKind(await staticPages(base));
  if (!statics.length) fail(label, 'the build\'s sitemap lists no static page, so none was judged');
  const used = new Set();
  const all = [...app.flatMap((r) => [r, `cs/${r}`]), ...statics];
  let judged = 0;
  const pressed = [];
  // one frame a language: its words differ, so its widths do
  const frames = { en: new Set(), cs: new Set() };
  const left = [...all];
  const slow = [];
  const worker = async () => {
    for (let path = left.shift(); path !== undefined; path = left.shift()) {
      const t0 = Date.now();
      const where = `${label} ${path}`;
      const p = await page(context, where);
      try {
        await p.goto(base + path, { waitUntil: 'load' });
        const kind = kindOf(path.replace(/^cs\/(?=#)/, ''));
        const here = await judgePage(p, where, kind, { fail, used, full: true, frame: frames[path.startsWith('cs/') ? 'cs' : 'en'], pressed });
        // added after the wait: `judged += await` would lose what the other workers added meanwhile
        judged += here;
      } catch (e) {
        fail(where, `not judged: ${e.message.split('\n')[0]}`);
      } finally {
        await p.close().catch(() => {});
        slow.push([Date.now() - t0, path]);
      }
    }
  };
  await Promise.all(Array.from({ length: config.pages_at_once }, worker));
  for (const a of config.allowed) if (!used.has(a)) fail(label, `the list allows ${a.max} ${a.role} on ${a.kind}, and none is there: remove the entry`);
  log(`${label} targets: ${pressed.length} openers pressed: ${[...new Set(pressed)].join(', ')}`);
  log(`${label} targets: ${judged} controls on ${all.length} pages of ${app.length + statics.length} kinds, ${config.pages_at_once} at a time, in ${((Date.now() - began) / 1000).toFixed(0)} s; slowest ${slow.sort((a, b) => b[0] - a[0]).slice(0, 4).map(([ms, r]) => `${r} ${(ms / 1000).toFixed(0)} s`).join(', ')}`);
}
