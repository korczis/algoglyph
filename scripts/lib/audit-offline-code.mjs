// The code beside a plate, read without a network (src/ide/try.ts, issue #215), in both languages: the
// record that was never read, and a file of a read record that was never opened. Each says what it
// waits for in the reader's language, asks for nothing meanwhile and opens by itself once the network
// is back; a page left meanwhile asks for nothing any more. Part of the browser gate's `ways` section
// (scripts/lib/audit-ways.mjs), whose page has no service worker.

const WAIT = 60000;
const SAYS = {
  en: { dir: '', record: /^You are offline and this code has not been read here/, file: /^You are offline and this file has not been read here/ },
  cs: { dir: 'cs/', record: /^Jste bez sítě a tento kód tu ještě nebyl načten/, file: /^Jste bez sítě a tento soubor tu ještě nebyl načten/ },
};

export async function auditOfflineCode({ p, base, id, where, fail }) {
  const until = (fn, arg) => p.waitForFunction(fn, arg, { timeout: WAIT, polling: 100 }).then(() => true, () => false);
  const text = (s) => p.locator(s).first().textContent({ timeout: WAIT }).catch(() => '');
  const context = p.context();
  const asked = [];
  p.on('request', (r) => { if (/\/sources\/(plates|files)\/|\/algorithms\/[^?]*\.md$/.test(new URL(r.url()).pathname)) asked.push(new URL(r.url()).pathname); });
  // the browser's own word for the network, so that the files of the page itself still arrive
  await p.addInitScript(() => {
    window.__away = true;
    const real = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine').get;
    Object.defineProperty(Navigator.prototype, 'onLine', { get() { return !window.__away && real.call(this); } });
  });
  for (const [lang, { dir, record, file }] of Object.entries(SAYS)) {
    asked.length = 0;
    await p.goto(`${base}${dir}#/p/${id}`, { waitUntil: 'load' });
    // the same page in the other language is another document: this one starts unread
    const said = await text('[data-try-away]');
    if (!record.test(said)) { fail(where, `${lang}: an unread record says "${said}"`); return; }
    if (asked.length) fail(where, `${lang}: offline, the page asked for ${asked[0]}`);
    await p.evaluate(() => { window.__away = false; window.dispatchEvent(new Event('online')); });
    if (!(await until(() => document.querySelector('[data-try-shell] [data-shell]')))) { fail(where, `${lang}: the code does not open once the network is back`); return; }
    // the network is really gone, and the docs were never opened
    await context.setOffline(true);
    asked.length = 0;
    const tab = (name) => p.locator(`[data-try-shell] button[data-shell-tab="${name}"]`);
    await tab('docs').click();
    const waits = '[data-try-shell] [data-shell-away]';
    const told = await until((s) => document.querySelector(s), waits) ? await text(waits) : await text('[data-try-shell] [role="tabpanel"]:not([hidden])');
    if (!file.test(told)) fail(where, `${lang}: a file never read says "${told.slice(-80)}"`);
    // asked for again while it waits, it is still one read
    await tab('source').click();
    await tab('docs').click();
    if (asked.length) fail(where, `${lang}: offline, a tab asked for ${asked[0]}`);
    await context.setOffline(false);
    if (!(await until((s) => document.querySelector('[data-try-shell] [data-shell-doc]') && ![...document.querySelectorAll(s)].some((n) => n.offsetParent), waits))) fail(where, `${lang}: the file does not open once the network is back`);
    const docs = asked.filter((u) => u.endsWith('.md'));
    if (docs.length !== 1) fail(where, `${lang}: the file was read ${docs.length} times`);
  }
  // a page left while its record waits: nothing is asked for once the network is back
  await p.goto(`${base}?left#/p/${id}`, { waitUntil: 'load' });
  if (!(await until(() => document.querySelector('[data-try-away]')))) { fail(where, 'the page to leave does not wait'); return; }
  await p.evaluate(() => { location.hash = '#/'; });
  if (!(await until(() => !document.querySelector('[data-try-away]')))) fail(where, 'the message stays on the page the reader went to');
  asked.length = 0;
  // longer than the pause after which a read is made (SETTLE_MS, src/core/reach.ts)
  await p.evaluate(() => { window.__away = false; window.dispatchEvent(new Event('online')); return new Promise((r) => setTimeout(r, 2500)); });
  if (asked.some((u) => u.includes(`/plates/${id}.json`))) fail(where, 'a page that was left still reads its record');
  // with a network, a file that cannot be read is named: only the lack of one is waited out
  await p.route('**/sources/files/**/*.md', (r) => r.abort());
  await p.evaluate((h) => { location.hash = h; }, `#/p/${id}`);
  await p.locator('[data-try-shell] button[data-shell-tab="docs"]').click({ timeout: WAIT });
  if (!(await until(() => /could not read \S+\.md: /.test(document.querySelector('[data-try-shell] [role="tabpanel"]:not([hidden])')?.textContent ?? '')))) fail(where, 'a file that cannot be read is not named');
  // a shell closed while a tab waits: the tab's file is not read for a page that is gone
  await p.evaluate(() => { window.__away = true; });
  await p.locator('[data-try-shell] button[data-shell-tab="source"]').click();
  if (!(await until(() => document.querySelector('[data-try-shell] [data-shell-away]')))) fail(where, 'the tab to leave does not wait');
  await p.evaluate(() => { location.hash = '#/'; });
  if (!(await until(() => !document.querySelector('[data-shell-away]')))) fail(where, 'the shell stays on the page the reader went to');
  asked.length = 0;
  await p.evaluate(() => { window.__away = false; window.dispatchEvent(new Event('online')); return new Promise((r) => setTimeout(r, 2500)); });
  if (asked.some((u) => u.endsWith('.rhai'))) fail(where, 'a shell that was closed still reads its file');
}
