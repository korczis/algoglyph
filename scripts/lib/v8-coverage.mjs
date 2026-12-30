// V8 block coverage of the browser gate's pages (scripts/audit-ui.mjs), for scripts/coverage.mjs.
// AUDIT_COVERAGE=<dir> turns it on: every page the gate opens records which bytes of the site's
// own scripts ran, from its first navigation to its close (its context's or the browser's
// close counts), and the union over every page is written once, as intervals per script, to
// <dir>/v8-<pid>-<random>.json: CI's shards run on machines of their own whose process ids can
// be the same, and their files meet in one folder. Without AUDIT_COVERAGE nothing is recorded and
// nothing is slower.
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { executed, union } from './coverage-core.mjs';

const DIR = process.env.AUDIT_COVERAGE ? resolve(process.env.AUDIT_COVERAGE) : '';
const FILE = `v8-${process.pid}-${randomUUID().slice(0, 8)}.json`;
// how long the profiler may take to hand over a page's coverage: a page whose main thread does not
// yield never answers, and Playwright gives stopJSCoverage no timeout of its own (issue #112)
const TAKE_MS = Number(process.env.AUDIT_COVERAGE_TAKE_MS ?? 60000);
const HUNG = Symbol('hung');
const open = new Set();
const ran = new Map();
const wrapped = new WeakMap();

/** The script's path inside the site (assets/<chunk>.js), or null for anything not the site's own. */
const own = (url) => {
  try {
    const m = /\/(assets\/[^/?#]+\.js)$/.exec(new URL(url).pathname);
    return m ? m[1] : null;
  } catch {
    return null;
  }
};

/** Adds what the page ran since its coverage started to the union; false once the page is gone. */
async function take(p) {
  let entries = [];
  let timer;
  const late = new Promise((res) => { timer = setTimeout(() => res(HUNG), TAKE_MS); });
  try {
    const got = await Promise.race([p.coverage.stopJSCoverage(), late]);
    if (got === HUNG) {
      // the page's main thread never yielded to the profiler: name it, drop its coverage and let
      // the gate go on, instead of holding the shard to the job's 90-minute limit (issue #112)
      let url = '';
      try { url = p.url(); } catch { /* closed */ }
      console.log(`audit-ui: coverage: ${url} did not answer the profiler within ${TAKE_MS} ms; its coverage is dropped (issue #112)`);
      return false;
    }
    entries = got;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
  for (const e of entries) {
    const key = own(e.url);
    if (!key || !e.source) continue;
    ran.set(key, union(ran.get(key) ?? [], executed(e.source.length, e.functions)));
  }
  return true;
}

async function stop(p) {
  if (!open.delete(p)) return;
  await take(p);
}

// A reload, or a navigation to another document, drops what the old document ran (V8 forgets
// its scripts, and the coverage taken at the close would hold the last document only), so the
// page's coverage is taken, and started again, before every navigation the gate makes that can
// replace the document. A move to another #fragment of the same page keeps the document.
const sameDocument = (from, to) => {
  try {
    const [a, b] = [new URL(from), new URL(to, from)];
    return a.hash !== '' && b.hash !== '' && a.href.split('#')[0] === b.href.split('#')[0];
  } catch {
    return false;
  }
};
/** Takes what the page ran so far, for a check that times the navigation itself and so makes it unwrapped. */
export async function flush(p) {
  if (!open.has(p)) return;
  if (!(await take(p))) { open.delete(p); return; }
  await p.coverage.startJSCoverage({ resetOnNavigation: false });
}

function before(target, name, first) {
  if (typeof target?.[name] !== 'function') return;
  const names = wrapped.get(target) ?? new Set();
  if (names.has(name)) return;
  wrapped.set(target, names.add(name));
  const original = target[name].bind(target);
  target[name] = async (...args) => { await first(...args); return original(...args); };
}

function write() {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(join(DIR, FILE), JSON.stringify({ scripts: Object.fromEntries(ran) }));
}

/** Record a new page's coverage until it, its context or the browser closes. */
export async function cover(p) {
  if (!DIR) return;
  await p.coverage.startJSCoverage({ resetOnNavigation: false });
  open.add(p);
  before(p, 'close', () => stop(p));
  before(p, 'goto', (url) => (sameDocument(p.url(), url) ? undefined : flush(p)));
  for (const name of ['reload', 'goBack', 'goForward']) before(p, name, () => flush(p));
  const context = p.context();
  before(context, 'close', () => Promise.all(context.pages().map(stop)));
  before(context.browser(), 'close', async () => { await Promise.all([...open].map(stop)); write(); });
}
