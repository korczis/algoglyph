// V8 block coverage of the browser gate's pages (scripts/audit-ui.mjs), for scripts/coverage.mjs.
// AUDIT_COVERAGE=<dir> turns it on: every page the gate opens records which bytes of the site's
// own scripts ran, from its first navigation to its close (its context's or the browser's
// close counts), and the union over every page is written once, as intervals per script, to
// <dir>/v8-<pid>.json. Without AUDIT_COVERAGE nothing is recorded and nothing is slower.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { executed, union } from './coverage-core.mjs';

const DIR = process.env.AUDIT_COVERAGE ? resolve(process.env.AUDIT_COVERAGE) : '';
const open = new Set();
const ran = new Map();
const wrapped = new WeakSet();

/** The script's path inside the site (assets/<chunk>.js), or null for anything not the site's own. */
const own = (url) => {
  try {
    const m = /\/(assets\/[^/?#]+\.js)$/.exec(new URL(url).pathname);
    return m ? m[1] : null;
  } catch {
    return null;
  }
};

async function stop(p) {
  if (!open.delete(p)) return;
  let entries = [];
  try { entries = await p.coverage.stopJSCoverage(); } catch { return; }
  for (const e of entries) {
    const key = own(e.url);
    if (!key || !e.source) continue;
    ran.set(key, union(ran.get(key) ?? [], executed(e.source.length, e.functions)));
  }
}

function before(target, name, first) {
  if (!target || wrapped.has(target)) return;
  wrapped.add(target);
  const original = target[name].bind(target);
  target[name] = async (...args) => { await first(); return original(...args); };
}

function write() {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(join(DIR, `v8-${process.pid}.json`), JSON.stringify({ scripts: Object.fromEntries(ran) }));
}

/** Record a new page's coverage until it, its context or the browser closes. */
export async function cover(p) {
  if (!DIR) return;
  await p.coverage.startJSCoverage({ resetOnNavigation: false });
  open.add(p);
  before(p, 'close', () => stop(p));
  const context = p.context();
  before(context, 'close', () => Promise.all(context.pages().map(stop)));
  before(context.browser(), 'close', async () => { await Promise.all([...open].map(stop)); write(); });
}
