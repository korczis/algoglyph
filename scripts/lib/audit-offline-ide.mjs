// The IDE of a plate (#/ide/<plate>, src/ide/page.ts), read without a network, in both languages: a
// record never read, and a file of a read record never opened. Each says what it waits for in the
// reader's language, is asked for once the network is back and not before, and then opens by itself;
// no tab shows another file's text or an empty one under its name meanwhile. With a network, a file
// that cannot be read is named, until another file is opened. Part of the browser gate's `ways`
// section (scripts/lib/audit-ways.mjs), whose page has no service worker.

const WAIT = 60000;
// longer than the pause after which a read is made (SETTLE_MS, src/core/reach.ts)
const SETTLED = 2500;
const SAYS = {
  en: { dir: '', record: /^You are offline and this code has not been read here/, file: /^You are offline and this file has not been read here/ },
  cs: { dir: 'cs/', record: /^Jste bez sítě a tento kód tu ještě nebyl načten/, file: /^Jste bez sítě a tento soubor tu ještě nebyl načten/ },
};
const AWAY = '[data-ide-away]:not(.hidden)';
const PANES = '[data-ide-editor],[data-ide-preview],[data-ide-json]';

export async function auditOfflineIde({ p, base, id, other, where, fail }) {
  const until = (fn, arg) => p.waitForFunction(fn, arg, { timeout: WAIT, polling: 100 }).then(() => true, () => false);
  const told = async () => (await until((s) => document.querySelector(s), AWAY) ? p.locator(AWAY).textContent() : p.locator('[data-ide-error-notice]').textContent({ timeout: WAIT }).catch(() => ''));
  const network = (there) => p.evaluate((on) => { window.__away = !on; if (on) window.dispatchEvent(new Event('online')); }, there);
  const loaded = (path) => until((f) => document.querySelector('[data-ide]')?.dataset.ideLoaded === f && !document.querySelector('[data-ide-away]:not(.hidden)'), path);
  const panes = () => p.$$eval(PANES, (all) => all.filter((n) => n.offsetParent).length);
  const file = (path) => p.locator(`[data-ide-file="${path}"]`);
  const asked = [];
  p.on('request', (r) => { const at = new URL(r.url()).pathname; if (/\/sources\/(plates|files)\//.test(at)) asked.push(at); });
  // the browser's own word for the network, so that the files of the page itself still arrive
  await p.addInitScript(() => {
    window.__away = true;
    const real = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine').get;
    Object.defineProperty(Navigator.prototype, 'onLine', { get() { return !window.__away && real.call(this); } });
  });
  // the network goes again as soon as the record is read, before any file is asked for
  let goes = false;
  await p.route('**/sources/plates/*.json', async (r) => { const answer = await r.fetch(); if (goes) await network(false); await r.fulfill({ response: answer }); });

  for (const [lang, { dir, record, file: unread }] of Object.entries(SAYS)) {
    goes = true;
    asked.length = 0;
    await p.goto(`${base}${dir}#/ide/${id}`, { waitUntil: 'load' });
    const first = await told();
    if (!record.test(first)) { fail(where, `${lang}: the IDE of an unread plate says "${first}"`); return; }
    if (asked.length) fail(where, `${lang}: offline, the IDE asked for ${asked[0]}`);
    await network(true);
    if (!(await until(() => document.querySelector('[data-ide][data-ide-ready]')))) { fail(where, `${lang}: the IDE does not open once the network is back`); return; }
    // the record is there and its files are not: neither the document nor the script beside it
    const waits = await told();
    if (!unread.test(waits)) fail(where, `${lang}: an unread document says "${waits}"`);
    if (await panes()) fail(where, `${lang}: a file never read shows an editor`);
    const files = () => asked.filter((u) => u.includes('/files/'));
    if (files().length) fail(where, `${lang}: offline, a file was asked for: ${files()[0]}`);
    const [script] = await p.$$eval('[data-ide-file$=".rhai"]', (all) => all.map((n) => n.dataset.ideFile));
    await file(script).click();
    const code = await told();
    if (!unread.test(code)) fail(where, `${lang}: an unread script says "${code}"`);
    goes = false;
    await network(true);
    if (!(await loaded(script))) fail(where, `${lang}: the script does not open once the network is back`);
    if (!(await until(() => document.querySelector('[data-ide-contract-host]')?.children.length))) fail(where, `${lang}: the script's contract does not open once the network is back`);
    if (!(await p.locator('[data-ide-editor]').innerText()).includes('fn ')) fail(where, `${lang}: the script's tab is empty`);
    const reads = files().filter((u) => u.endsWith('.rhai'));
    if (reads.length !== 1) fail(where, `${lang}: the script was read ${reads.length} times`);

    // a file waits while another is read: its message goes with it, and comes back with it
    const second = await p.$$eval('[data-ide-file$=".toml"],[data-ide-file$=".ts"]', (all) => all[0]?.dataset.ideFile);
    await network(false);
    asked.length = 0;
    await file(second).click();
    const held = await told();
    if (!unread.test(held)) fail(where, `${lang}: a file opened later says "${held}"`);
    const beside = await p.evaluate(() => [document.querySelector('[data-ide-integrity]')?.dataset.ideIntegrity, document.querySelectorAll('[data-ide-outline] li').length]);
    if (beside.join() !== 'pending,0') fail(where, `${lang}: beside a file that waits stand the checksum and outline of another: ${beside}`);
    await file(script).click();
    if (!(await loaded(script)) || !(await p.locator('[data-ide-editor]').innerText()).includes('fn ')) fail(where, `${lang}: a file that was read does not open beside one that waits`);
    await file(second).click();
    if (!unread.test(await told())) fail(where, `${lang}: a file shown again no longer says that it waits`);
    if (files().length) fail(where, `${lang}: offline, a file was asked for: ${files()[0]}`);
    await network(true);
    if (!(await loaded(second))) fail(where, `${lang}: a file shown twice does not open once the network is back`);
    if (files().length !== 1) fail(where, `${lang}: a file shown twice was read ${files().length} times`);
    if ((await p.locator('[data-ide-editor]').innerText()).includes('fn run')) fail(where, `${lang}: the file shows the script's text`);
  }

  // closed while it waits, a file takes its message with it; left, the IDE asks for nothing more
  const unopened = await p.$$eval('[data-ide-file]', (all) => all.map((n) => n.dataset.ideFile).filter((f) => f.endsWith('.lean')));
  await network(false);
  await file(unopened[0]).click();
  if (!(await until((s) => document.querySelector(s), AWAY))) fail(where, 'the file to close does not wait');
  for (let open = await p.locator('[data-ide-tab-close]').count(); open; open--) await p.locator('[data-ide-tab-close]').last().click();
  if (!(await until((s) => !document.querySelector(s), AWAY))) fail(where, 'the message stays when its file is closed');
  await file(unopened[1] ?? unopened[0]).click();
  await p.evaluate(() => { location.hash = '#/'; });
  if (!(await until(() => !document.querySelector('[data-ide]')))) fail(where, 'the IDE stays on the page the reader went to');
  asked.length = 0;
  await network(true);
  await p.waitForTimeout(SETTLED);
  if (asked.length) fail(where, `an IDE that was left still reads ${asked[0]}`);

  // with a network, what cannot be read is named: only the lack of one is waited out
  await p.route('**/sources/files/**/*.lean', (r) => r.abort());
  await p.evaluate((h) => { location.hash = h; }, `#/ide/${id}`);
  await file(unopened[0]).click({ timeout: WAIT });
  const notice = '[data-ide-error-notice]:not(.hidden)';
  if (!(await until((s) => /^Could not read \S+\.lean: /.test(document.querySelector(s)?.textContent ?? ''), notice))) fail(where, 'a file that cannot be read is not named');
  const [script] = await p.$$eval('[data-ide-file$=".rhai"]', (all) => all.map((n) => n.dataset.ideFile));
  await file(script).click();
  if (!(await until((s) => !document.querySelector(s), notice))) fail(where, 'the error of one file stays over the next');

  const named = (pattern) => until(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent ?? ''), [notice, pattern]);
  const visit = async (plate) => {
    await p.evaluate(() => { location.hash = '#/'; });
    await until(() => !document.querySelector('[data-ide]'));
    await p.evaluate((h) => { location.hash = h; }, `#/ide/${plate}`);
  };
  // another plate from here on: what the page has read once it does not ask for again
  await p.route(`**/sources/plates/${other}.json`, (r) => r.abort());
  await visit(other);
  if (!(await named(`^No sources for ${other}: `))) fail(where, 'a plate whose record cannot be read is not named');
  await p.unroute(`**/sources/plates/${other}.json`);
  // one lost answer costs nothing
  let lost = 0;
  await p.route('**/sources/files/**/*.rhai', (r) => (lost++ ? r.continue() : r.abort()));
  const ready = '[data-ide-contract][data-contract-ready="true"]';
  await visit(other);
  if (!(await until((s) => document.querySelector(s), ready))) fail(where, 'the contract does not open after one lost answer');
  if (lost !== 2) fail(where, `a script whose first answer was lost was asked for ${lost} times`);

  // a contract that cannot be read is named, and read with the script's tab again; the page loads
  // itself once for a part of it that is gone (reloadOnStaleChunk), now with its network
  await p.addInitScript(() => { window.__away = false; });
  await p.route('**/assets/contract-*.js', (r) => r.abort());
  await p.reload({ waitUntil: 'load' });
  if (!(await named('^Could not read \\S+/contract\\.json: '))) { fail(where, 'a contract that cannot be read is not named'); return; }
  await p.unroute('**/assets/contract-*.js');
  await p.locator('[data-ide-file$=".rhai"]').first().click();
  if (!(await until((s) => document.querySelector(s), ready))) fail(where, 'the contract does not come with the script opened again');
}
