// The browser half of the doctrine gate (rule project.doctrine-gate, config/doctrine.yaml `browser`).
// Pages are derived from the site's own links and catalogue, never typed. On each page, in a real
// browser, in the theme and width the pass is given:
//   css-3d            no element outside a canvas has a perspective, preserve-3d or 3D transform
//   auto-motion       nothing outside a simulator canvas or live readout changes by itself
//   small-target      every control is at least 24 px square (inline text links excepted, WCAG 2.5.8)
//   unlabeled-control every visible button, input and select has an accessible name
//   dead-link         no link goes to '#', '' or javascript:
//   finger-target     on a phone, 44 px controls and 16 px fields (scripts/lib/audit-targets.mjs)
//   axe               zero WCAG 2.2 A/AA violations (target-size included)
import { showAll } from './audit-hands.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { judge as judgeTargets, kindOf, sizes } from './audit-targets.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const config = parseYaml(readFileSync(join(ROOT, 'config/doctrine.yaml'), 'utf8')).browser;

/** Runs in the page: returns { check, where }[] for the settled page. `cfg` is the browser config. */
function inspectPage({ minPx, live, quiet, settle, watch, motion }) {
  const sel = (e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/)[0]}` : ''}`;
  const visible = (e) => {
    const b = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const inLive = (e) => live.some((l) => e.closest(l));
  const out = [];
  for (const e of document.querySelectorAll('*')) {
    if (e.tagName === 'CANVAS' || inLive(e)) continue;
    const s = getComputedStyle(e);
    if (s.perspective !== 'none' || s.transformStyle === 'preserve-3d' || /matrix3d/.test(s.transform)) {
      out.push({ check: 'css-3d', where: sel(e), ancestors: ancestorSelectors(e) });
    }
  }
  const controls = 'a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=link]';
  for (const e of document.querySelectorAll(controls)) {
    if (!visible(e)) continue;
    const b = e.getBoundingClientRect();
    const inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline';
    if ((b.width < minPx - 0.5 || b.height < minPx - 0.5) && !inline) {
      out.push({ check: 'small-target', where: `${sel(e)} ${Math.round(b.width)}x${Math.round(b.height)}`, ancestors: ancestorSelectors(e) });
    }
    if (e.tagName !== 'A') {
      const named = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.title
        || e.textContent.trim() || (e.labels && e.labels.length) || e.value && e.type === 'button';
      if (!named) out.push({ check: 'unlabeled-control', where: sel(e), ancestors: ancestorSelectors(e) });
    } else if (['#', '', 'javascript:void(0)'].includes(e.getAttribute('href') ?? '')) {
      out.push({ check: 'dead-link', where: sel(e), ancestors: ancestorSelectors(e) });
    }
  }
  if (!motion) return new Promise((done) => setTimeout(() => done(out), settle));
  return new Promise((done) => {
    // two windows: a page still hydrating moves once; content that advances by itself moves in both.
    // What moved in both is watched for a third: one late burst across the first two's boundary (a
    // livebook cell becoming ready on a slow runner, run 51073939984) ends there, real motion does not
    let windowNo = 0;
    const moved = [new Map(), new Map(), new Map()];
    const finish = (found) => { obs.disconnect(); done([...out, ...found.map(([, m]) => ({ check: 'auto-motion', ...m }))]); };
    const obs = new MutationObserver((records) => {
      for (const r of records) {
        const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
        if (!t || !t.isConnected || t.tagName === 'CANVAS' || inLive(t)) continue;
        // the thumbnail renderer parks its off-screen hosts in <body> (src/core/stage.ts): a picture arriving
        if (t === document.body || (t.parentElement === document.body && t.style.left === '-10000px')) continue;
        if (r.type === 'attributes' && quiet.includes(r.attributeName)) continue;
        // the ancestors are read now: a node replaced later is detached and has none
        const key = `${sel(t)}|${ancestorSelectors(t).map((a) => a.join('')).join('>')}`;
        if (!moved[windowNo].has(key)) moved[windowNo].set(key, { where: sel(t), ancestors: ancestorSelectors(t) });
      }
    });
    setTimeout(() => {
      obs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      setTimeout(() => {
        windowNo = 1;
        setTimeout(() => {
          const suspects = [...moved[1]].filter(([k]) => moved[0].has(k));
          if (!suspects.length) { finish([]); return; }
          windowNo = 2;
          setTimeout(() => finish(suspects.filter(([k]) => moved[2].has(k))), watch / 2);
        }, watch / 2);
      }, watch / 2);
    }, settle);
  });
  function ancestorSelectors(el) {
    const a = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) a.push(n);
    return a.map((n) => n.getAttributeNames().filter((x) => x.startsWith('data-')).map((x) => `[${x}]`));
  }
}

/** Findings on the current page, minus the exemptions that name a branch in flight. */
export async function inspect(p, cfg = config) {
  const raw = await p.evaluate(inspectPage, {
    minPx: cfg.min_target_px, live: cfg.live_regions, quiet: cfg.quiet_attributes,
    settle: cfg.settle_ms, watch: cfg.watch_ms, motion: cfg.watch_ms > 0,
  });
  const findings = [];
  const exempted = [];
  for (const f of raw) {
    const ex = (cfg.exemptions ?? []).find((x) => x.checks.includes(f.check)
      && f.ancestors.some((attrs) => attrs.includes(x.selector)));
    (ex ? exempted : findings).push(ex ? { ...f, because: ex.because, fix: ex.fix } : f);
  }
  return { findings, exempted };
}

/** The routes the site's own links reach from the landing page (two link hops, plates by model). */
export async function derive(p, base, model) {
  const seen = new Set(['#/']);
  let frontier = ['#/'];
  for (let hop = 0; hop < 2; hop++) {
    const next = [];
    for (const r of frontier) {
      await p.goto(base + r, { waitUntil: 'load' });
      await p.waitForTimeout(800);
      await showAll(p, { planned: true });
      const hrefs = await p.evaluate(() => [...document.querySelectorAll('a[href^="#/"]')].map((a) => a.getAttribute('href')));
      for (const h of hrefs) {
        const k = h.split('?')[0];
        if (!seen.has(k)) { seen.add(k); next.push(k); }
      }
    }
    frontier = next.filter((r) => !r.startsWith('#/p/'));
  }
  for (const e of model.entries) if (e.status === 'live') seen.add(`#/p/${e.id}`);
  return [...seen];
}

const SELF_BAD = `<!doctype html><title>x</title><body><main>
<div id=t style="perspective:600px"><div style="transform:rotateY(20deg)">slide</div></div>
<button style="width:10px;height:10px"></button><a href="#">go</a><p id=m>0</p>
<script>setInterval(()=>{document.getElementById('m').textContent=Date.now()},300)</script></main></body>`;
const SELF_GOOD = `<!doctype html><title>x</title><body><main><button style="width:40px;height:40px" aria-label="ok">x</button>
<canvas id=c width=20 height=20></canvas><p id=h>0</p><p id=w data-thumb-wait>rendering…</p>
<script>setInterval(()=>{const w=document.getElementById('w');w.hidden=!w.hidden},200);const h=setInterval(()=>{document.getElementById('h').textContent=Date.now()},50);setTimeout(()=>clearInterval(h),1300);setInterval(()=>{const c=document.getElementById('c');c.width=c.width+0;c.getContext('2d').fillRect(0,0,5,5)},100)</script></main></body>`;

/** A page with every defect must be refused for each check, and a clean one with a live canvas and one
 *  burst of late loading across the first two windows pass. */
export async function negativeControl(context, fail) {
  const quick = { ...config, exemptions: [], settle_ms: 200, watch_ms: 1500 };
  const p = await context.newPage();
  await p.setContent(SELF_BAD);
  const bad = new Set((await inspect(p, quick)).findings.map((f) => f.check));
  for (const c of ['css-3d', 'auto-motion', 'small-target', 'unlabeled-control', 'dead-link']) {
    if (!bad.has(c)) fail('doctrine negative control', `a page with the ${c} defect was not refused`);
  }
  await p.setContent(SELF_GOOD);
  const good = (await inspect(p, quick)).findings;
  if (good.length) fail('doctrine negative control', `a clean page was refused: ${JSON.stringify(good.map((f) => f.check))}`);
  await p.close();
}

/** One route in a page of its own (a plate that crashed or leaked must not take the next route down),
 *  bounded by route_timeout_ms: a route that never settles is a finding with its name, and its page
 *  is closed, instead of a part that sits silent until its job is cut (run 49688672394). */
async function judgeRoute({ context, base, label, page, fail, axe, route, exempted, phone }) {
  const where = `${label} ${route}`;
  const p = await page(context, where);
  let timer;
  const late = new Promise((_, no) => {
    timer = setTimeout(() => no(new Error(`no verdict within ${config.route_timeout_ms} ms`)), config.route_timeout_ms);
  });
  const judge = async () => {
    await p.goto(base + route, { waitUntil: 'load' });
    // a plate and a lab are simulators: their canvas and readouts move by design, so only the static checks run
    const { findings, exempted: ex } = await inspect(p, /^#\/(p|lab)\//.test(route) ? { ...config, settle_ms: 1200, watch_ms: 0 } : config);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 1) fail(where, `horizontal overflow of ${over}px`);
    for (const f of findings) fail(where, `${f.check}: ${f.where}`);
    if (phone) for (const f of judgeTargets({ ...await sizes(p), over: 0 }, kindOf(route))) fail(where, `finger-target: ${f}`);
    for (const f of ex) exempted.set(`${f.check} ${f.fix}`, f.because);
    await axe(p, where);
  };
  try {
    await Promise.race([judge(), late]);
    return true;
  } catch (e) {
    return e.message;
  } finally {
    clearTimeout(timer);
    await p.close().catch(() => {});
  }
}

/** The doctrine pass over this part's share of the derived routes, in the context's theme and width,
 *  `workers` routes at a time. Its wall time and its slowest routes are logged, so the part count and
 *  the workers can be set from any run's log. */
export async function auditDoctrine({ context, base, label, page, fail, axe, log, routes, share, phone = false }) {
  // AUDIT_DOCTRINE_WORKERS overrides the config, to measure a machine or to judge one route at a time
  const workers = Number(process.env.AUDIT_DOCTRINE_WORKERS) || config.workers;
  const exempted = new Map();
  const mine = share(routes);
  const queue = [...mine];
  const took = [];
  const t0 = Date.now();
  const worker = async () => {
    for (let route = queue.shift(); route !== undefined; route = queue.shift()) {
      const t = Date.now();
      let got = await judgeRoute({ context, base, label, page, fail, axe, route, exempted, phone });
      // a crashed or closed page is the browser's, not the site's: once more, then it is a finding
      if (got !== true && /crash|closed|Target/i.test(got)) got = await judgeRoute({ context, base, label, page, fail, axe, route, exempted, phone });
      if (got !== true) fail(`${label} ${route}`, `doctrine pass did not finish: ${got.split('\n')[0]}`);
      took.push([Date.now() - t, route]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(workers, mine.length)) }, worker));
  const slowest = took.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([ms, r]) => `${r} ${(ms / 1000).toFixed(1)} s`).join(', ');
  log(`${label} doctrine: ${mine.length} of ${routes.length} route(s), ${workers} at a time, in ${((Date.now() - t0) / 1000).toFixed(0)} s; slowest ${slowest || 'none'}`);
  for (const [k, because] of exempted) log(`${label}: doctrine exemption ${k} (${because})`);
}
