// The browser gate's home and collection navigation (scripts/audit-ui.mjs --only collection): in a
// real browser, at the width and theme it is given, Home is the sidebar's first link and is the
// current page at #/, where the landing's hero is shown; Collection opens #/collection, the whole
// collection's gallery (every catalogued entry, no hero) and is then the current page; Home brings
// the hero back; G opens #/collection. On a phone the sidebar is a drawer, opened by its button as
// a reader opens it.
// axe and overflow on #/collection.

import { showAll } from './audit-hands.mjs';
/** The sidebar's links in order, with the one marked current. */
const sidebar = (p) => p.locator('#sidebar a[href]').evaluateAll((els) => els.map((a) => ({
  href: a.getAttribute('href'), home: a.hasAttribute('data-nav-home'), current: a.getAttribute('aria-current'),
})));

/** A click on a sidebar link, through the drawer when the sidebar is one (below lg). */
async function viaSidebar(p, selector, desktop) {
  if (!desktop) {
    await p.click('[data-drawer-toggle="sidebar"]');
    await p.locator(selector).waitFor({ state: 'visible' });
    // the drawer slides in: wait until its link is inside the screen before the click
    await p.waitForFunction((s) => {
      const r = document.querySelector(s)?.getBoundingClientRect();
      return r && r.left >= 0 && r.right <= innerWidth;
    }, selector, { timeout: 30000 });
  }
  await p.click(selector);
}

export async function auditHome({ context, base, label, page, fail, axe, overflow, log, shots, theme, width, total, liveCount }) {
  const where = `${label} home`;
  const desktop = width >= 1024;
  const p = await page(context, where);
  try {
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForSelector('[data-landing-hero]');
    const links = await sidebar(p);
    if (!links[0]?.home || links[0].href !== '#/') fail(where, `the sidebar's first link is ${JSON.stringify(links[0])}, not Home (#/)`);
    if (links[0]?.current !== 'page') fail(where, 'Home is not the current page at #/');
    if (links.filter((l) => l.current === 'page').length !== 1) fail(where, `${links.filter((l) => l.current === 'page').length} sidebar links are current at #/`);

    await viaSidebar(p, '[data-nav-collection]', desktop);
    const there = await p.waitForFunction(() => location.hash === '#/collection', null, { timeout: 30000 }).then(() => true, () => false);
    if (!there) fail(where, `Collection opened ${await p.evaluate(() => location.hash)}, not #/collection`);
    await p.waitForFunction(() => document.querySelector('#browse-title')?.textContent === 'Collection', null, { timeout: 30000 })
      .catch(() => fail(where, '#/collection is not titled Collection'));
    if (await p.locator('[data-landing-hero]').count()) fail(where, '#/collection shows the landing hero');
    const first = await p.locator('main [data-gallery-card]').count();
    if (first > 24) fail(where, `#/collection opens with ${first} entries drawn, more than a page of 24`);
    await showAll(p, { planned: true });
    const cards = await p.locator('main [data-gallery-card]').evaluateAll((els) => els.filter((el) => el.checkVisibility()).length);
    if (cards !== total) fail(where, `#/collection shows ${cards} card(s), not the ${total} catalogued`);
    const thumbs = await p.locator('main [data-gallery-card] [data-thumb]').count();
    if (thumbs !== liveCount) fail(where, `#/collection draws ${thumbs} live card(s), not the ${liveCount} live entries`);
    const now = await sidebar(p);
    if (now.find((l) => l.href === '#/collection')?.current !== 'page') fail(where, 'Collection is not the current page at #/collection');
    if (now.find((l) => l.home)?.current === 'page') fail(where, 'Home is still current at #/collection');
    await axe(p, `${where} #/collection`);
    await overflow(p, `${where} #/collection`);
    if (shots) await p.screenshot({ path: `${shots}/collection-route-${theme}-${width}.png` });

    await viaSidebar(p, '[data-nav-home]', desktop);
    const back = await p.waitForSelector('[data-landing-hero]', { timeout: 30000 }).then(() => true, () => false);
    if (!back) fail(where, 'Home did not bring the hero back');
    if ((await sidebar(p))[0]?.current !== 'page') fail(where, 'Home is not current after it is clicked');
    // G, the collection's key, opens it from anywhere outside a form control
    await p.locator('[data-landing-hero] h1').click();
    await p.keyboard.press('KeyG');
    await p.waitForFunction(() => location.hash === '#/collection', null, { timeout: 30000 })
      .catch(() => fail(where, 'G did not open #/collection'));
    log(`${where}: Home first and current at #/, #/collection lists ${cards} entries (${thumbs} live) without the hero, Home returns, G opens it`);
  } catch (e) {
    fail(where, `stopped: ${e.message.split('\n')[0]}`);
  }
  await p.close();
}
