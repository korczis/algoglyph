// The browser gate's live-input section (scripts/audit-ui.mjs --only live, korczis/algoglyph#71):
// every live entry tagged `live-input`, opened with Input set to the reader's pointer, is driven by
// real pointer moves and real keys. Before a move it waits for the pointer; at rest and in a move
// it measures jitter and lag from the moves it was given; a press gives the picture the keyboard,
// the arrows then nudge min_cutoff and beta, and never reach the shell's previous and next plate;
// nothing of the pointer leaves the page (no request but a GET to the site's own origin).
const readout = (p, label) => p.locator(`#main dl [data-readout="${label}"] dd`).textContent({ timeout: 5000 }).then((t) => t?.trim() ?? '', () => '');

export async function auditLiveInput({ context, base, label, page, fail, axe, overflow, log, entries, desktop }) {
  for (const e of entries) {
    const where = `${label} live ${e.id}`;
    const p = await page(context, where);
    try {
      await p.goto(`${base}#/p/${e.id}?input=pointer&noise=8&min_cutoff=1&beta=0.007`, { waitUntil: 'load' });
      const canvas = p.locator('#stage canvas');
      await canvas.waitFor();
      await canvas.scrollIntoViewIfNeeded();
      const until = (test, arg, ms = 15000) => p.waitForFunction(test, arg, { timeout: ms, polling: 100 }).then(() => true, () => false);
      const said = (l, test) => until(([sel, src]) => new RegExp(src).test(document.querySelector(sel)?.textContent ?? ''), [`#main dl [data-readout="${l}"] dd`, test.source]);
      if (!await said('Input', /waiting for the pointer/)) fail(where, `before a move the plate does not wait for the pointer (Input: "${await readout(p, 'Input')}")`);
      const sent = [];
      const origin = new URL(base).origin;
      p.on('request', (r) => { if (r.method() !== 'GET' || new URL(r.url()).origin !== origin) sent.push(`${r.method()} ${r.url()}`); });
      const box = await canvas.boundingBox();
      const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
      // rest 2.5 s (a second of warm-up, a second to settle, half a second measured), then a move
      // across the picture and back, one step a frame
      await p.mouse.move(...at(0.3, 0.5));
      await p.waitForTimeout(2500);
      for (let k = 0; k <= 90; k++) {
        const u = k <= 45 ? k / 45 : (90 - k) / 45;
        await p.mouse.move(...at(0.3 + 0.4 * u, 0.5 - 0.2 * u));
        await p.waitForTimeout(16);
      }
      if (!await said('Lag on moves', /^\d+\.\d ms$/)) fail(where, `a move read no lag ("${await readout(p, 'Lag on moves')}")`);
      if (!await said('Jitter kept', /^\d+\.\d %$/)) fail(where, `a rest read no jitter kept ("${await readout(p, 'Jitter kept')}")`);
      const samples = Number(await readout(p, 'Samples'));
      if (!(samples > 60)) fail(where, `only ${samples} samples after 4 s of pointer`);
      if (await readout(p, 'Input') !== 'your pointer, live') fail(where, `Input reads "${await readout(p, 'Input')}"`);

      // the keyboard: a press on the picture gives it the keys
      const route = await p.evaluate(() => location.hash.split('?')[0]);
      await canvas.click({ position: { x: box.width * 0.5, y: box.height * 0.5 } });
      if (!await p.evaluate(() => document.activeElement === document.querySelector('#stage canvas'))) fail(where, 'a press did not give the picture the keyboard');
      await p.keyboard.press('ArrowUp');
      await p.keyboard.press('ArrowUp');
      await p.keyboard.press('ArrowRight');
      const value = (key) => p.evaluate((k) => document.getElementById(`param-${k}`)?.value, key);
      if (await value('min_cutoff') !== '1.2') fail(where, `Up twice set min_cutoff to ${await value('min_cutoff')}, not 1.2`);
      if (await value('beta') !== '0.008') fail(where, `Right set beta to ${await value('beta')}, not 0.008`);
      if (!await until((s) => location.hash.includes(s), 'min_cutoff=1.2')) fail(where, `the address does not carry the nudged cutoff: ${await p.evaluate(() => location.hash)}`);
      await p.keyboard.press('ArrowLeft');
      await p.keyboard.press('ArrowDown');
      if (await value('beta') !== '0.007' || await value('min_cutoff') !== '1.1') fail(where, 'Left and Down did not step back');
      const now = await p.evaluate(() => location.hash.split('?')[0]);
      if (now !== route) fail(where, `an arrow on the picture left the plate: ${route} became ${now}`);
      if (sent.length) fail(where, `the pointer left the page: ${sent.slice(0, 3).join(', ')}`);
      if (desktop) await axe(p, where);
      await overflow(p, where);
      log(`${where}: ${samples} samples, lag ${await readout(p, 'Lag on moves')}, jitter kept ${await readout(p, 'Jitter kept')}`);
    } catch (err) {
      fail(where, `stopped: ${err.message.split('\n')[0]}`);
    }
    await p.close();
  }
}
