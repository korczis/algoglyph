// The browser gate's install section (scripts/audit-ui.mjs --only install): in a real browser, at
// the width and theme it is given, the home page's install card and the workflow screen show the
// install channel's line for the site they were served from (installLine, src/mcp/manifest.ts),
// each copy button puts exactly that line on the clipboard and says so, a refused clipboard
// selects the line for the reader instead, and the files the line installs are served with the
// digests their manifest names. axe and overflow on the card.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { installLine, MANIFEST_FILE, MCP_DIR, uninstallLine } from '../../src/mcp/manifest.ts';

const clipboard = (p) => p.evaluate(() => navigator.clipboard.readText());

export async function auditInstall({ context, base, label, page, fail, axe, overflow, log, dist }) {
  const where = `${label} install`;
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const p = await page(context, where);
  try {
    await p.goto(base);
    await p.waitForSelector('[data-install-line]');
    const want = installLine(base);
    if ((await p.inputValue('#install-line')) !== want) fail(where, `the card shows "${await p.inputValue('#install-line')}", not "${want}"`);
    if ((await p.inputValue('#install-uninstall')) !== uninstallLine(base)) fail(where, 'the card shows another uninstall line');
    await p.click('[data-install-copy="line"]');
    // the button and the status say Copied together, for COPIED_MS (2 s): both are read in the same
    // moment, before the clipboard, so a slow machine does not read a status already cleared
    // (run 49795624218 read "" after the button had said Copied)
    const said = await p.waitForFunction(() => {
      const label = document.querySelector('[data-install-copy="line"]')?.getAttribute('aria-label');
      return label === 'Copied' ? { status: document.querySelector('[data-install] [role="status"]')?.textContent?.trim() ?? '' } : null;
    }, null, { timeout: 10000 }).then((h) => h.jsonValue()).catch(() => null);
    if (!said) fail(where, 'the copy button does not say Copied');
    else if (said.status !== 'Copied to the clipboard') fail(where, `the status says "${said.status}"`);
    if ((await clipboard(p)) !== want) fail(where, `the clipboard holds "${await clipboard(p)}", not the line`);
    await axe(p, where);
    await overflow(p, where);
    await p.click('[data-install-copy="uninstall"]');
    if ((await clipboard(p)) !== uninstallLine(base)) fail(where, 'the uninstall button did not copy the uninstall line');
    // a refused clipboard: the line is selected, so the reader copies it with the keyboard
    await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); });
    await p.click('[data-install-copy="line"]');
    const selected = await p.evaluate(() => {
      const i = document.getElementById('install-line');
      return document.activeElement === i && i.selectionStart === 0 && i.selectionEnd === i.value.length;
    });
    if (!selected) fail(where, 'a refused copy does not select the line');

    // the app page: the workflow screen offers the same line
    await p.goto(`${base}#/workflow`);
    await p.waitForSelector('[data-wf-install]');
    if ((await p.inputValue('[data-wf-install]')) !== want) fail(where, 'the workflow screen shows another line');
    await p.click('[data-wf-install-copy]');
    if ((await p.textContent('[data-wf-install-copy]')) !== 'Select and copy') fail(where, 'the workflow copy button hides a refused copy');
    await p.reload();
    await p.waitForSelector('[data-wf-install]');
    await p.click('[data-wf-install-copy]');
    await p.waitForFunction(() => document.querySelector('[data-wf-install-copy]')?.textContent === 'Copied', null, { timeout: 10000 })
      .catch(() => fail(where, 'the workflow copy button does not say Copied'));
    if ((await clipboard(p)) !== want) fail(where, 'the workflow copy button did not copy the line');

    // what the line downloads is what this build serves, with the manifest's digests
    const script = await (await p.request.get(`${base}install.sh`)).text();
    if (!script.startsWith('#!/bin/sh')) fail(where, 'install.sh is not served');
    const manifest = await (await p.request.get(`${base}${MCP_DIR}/${MANIFEST_FILE}`)).json();
    for (const f of manifest.files) {
      const sha = createHash('sha256').update(readFileSync(join(dist, f.url))).digest('hex');
      if (sha !== f.sha256) fail(where, `${f.url}: the build serves ${sha}, the manifest names ${f.sha256}`);
    }
    log(`${where}: the line, both copy buttons and ${manifest.files.length} manifest files checked`);
  } catch (e) {
    fail(where, `stopped: ${e.message.split('\n')[0]}`);
  }
  await p.close();
}
