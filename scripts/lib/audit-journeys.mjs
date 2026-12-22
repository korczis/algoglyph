// The browser gate's journeys section (scripts/audit-ui.mjs --only journeys): every card under
// "Where to start" on the landing is walked as a reader walks it. The cards are read from the page
// ([data-journey]), so a fourth journey is judged the day it appears and none is named here.
// For each card: the keyboard (desktop) or a press (phone) leads somewhere the reader can see, that
// place offers a next step of its own, and the card's plain link, opened in a tab of its own, leads
// past the landing too. A planted page with a dead card, a card that leads to an empty page and a
// card whose link only reopens the landing must each be refused.

/** Where the reader is now: the address, the headings in view and the links that lead on. */
function state() {
  const main = document.querySelector('main') ?? document.body;
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    return el.checkVisibility() && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  };
  const shown = [...main.querySelectorAll('h1, h2, h3')].filter((h) => seen(h) && h.textContent.trim());
  const next = [...main.querySelectorAll('a[href], button:not([disabled])')]
    .filter((a) => a.checkVisibility() && !a.matches('[data-journey]') && a.getAttribute('href') !== location.hash);
  return {
    route: location.hash.split('?')[0].replace(/^#\/?$/, ''),
    scroll: Math.round(scrollY),
    headings: shown.map((h) => h.textContent.trim().replace(/\s+/g, ' ').slice(0, 60)),
    next: next.length,
    landing: !!main.querySelector('[data-journeys]')?.checkVisibility(),
  };
}

/** What a journey's two ends say is wrong with it. */
export function judge(before, after, direct, back) {
  const out = [];
  if (!moved(before, after)) out.push('leads nowhere: the address and the view stayed as they were');
  else if (!after.headings.length) out.push(`leads to ${after.route || 'the landing'}, which shows no heading`);
  else if (!after.next) out.push(`leads to ${after.route || 'the landing'}, which offers no next step`);
  if (direct.landing || !direct.headings.length) out.push('its link, opened in a tab of its own, does not lead past the landing');
  if (back && (!back.landing || (before.scroll > 400 && back.scroll < 40))) out.push('Back does not return to where the card was on the landing');
  return out;
}

/** Reads a page until `done` holds and two readings agree; a page that never gets there is judged as
 *  it stands after `ms`. A livebook loads its code first, so its heading comes a second late. */
async function settled(p, done, ms = 8000) {
  let last = '';
  for (const end = Date.now() + ms; ;) {
    const now = await p.evaluate(state);
    const text = JSON.stringify(now);
    if ((text === last && done(now)) || Date.now() > end) return now;
    last = text;
    await p.waitForTimeout(150);
  }
}
const moved = (a, b) => a.route !== b.route || Math.abs(a.scroll - b.scroll) > 40;

async function walk(p, base, key, press) {
  const card = () => p.locator(`[data-journey="${key}"]`);
  await p.goto(base, { waitUntil: 'load' });
  await card().waitFor();
  const href = await card().getAttribute('href');
  await card().scrollIntoViewIfNeeded();
  const before = await settled(p, (s) => s.landing);
  if (press) await card().click();
  else { await card().focus(); await p.keyboard.press('Enter'); }
  const after = await settled(p, (s) => moved(before, s) && s.headings.length > 0);
  let back;
  if (after.route !== before.route) {
    await p.goBack();
    back = await settled(p, (s) => s.landing && (before.scroll <= 400 || s.scroll >= 40));
  }
  const tab = await p.context().newPage();
  try {
    await tab.goto(new URL(href || '#', base).href, { waitUntil: 'load' });
    return judge(before, after, await settled(tab, (s) => !s.landing && s.headings.length > 0), back);
  } finally {
    await tab.close();
  }
}

const card = (key, href, extra = '') => `<a href="${href}" data-journey="${key}" ${extra}>${key}</a>`;
const PLANTED = `<!doctype html><title>x</title><main><div data-journeys><h2>Start</h2>
${card('dead', '#', 'onclick="return false"')}${card('empty', '#/empty')}${card('loop', '#/loop')}${card('good', '#/good')}</div></main>
<script>const home = document.querySelector('main').innerHTML;
function show() { const m = document.querySelector('main');
  if (location.hash === '#/empty') m.innerHTML = '<p>nothing</p>';
  else if (location.hash === '#/good' || (location.hash === '#/loop' && sessionStorage.walked)) m.innerHTML = '<h1>There</h1><a href="#/next">next</a>';
  else m.innerHTML = home; }
addEventListener('click', () => { sessionStorage.walked = '1'; }, true); addEventListener('hashchange', show); show();</script>`;

/** The planted page: three broken journeys refused, each for its own reason, and a good one passed. */
export async function journeysControl(context, fail) {
  const url = 'https://journeys.invalid/';
  const route = (r) => r.fulfill({ contentType: 'text/html', body: PLANTED });
  await context.route(`${url}**`, route);
  const p = await context.newPage();
  try {
    for (const [key, want] of [['dead', 'leads nowhere'], ['empty', 'shows no heading'], ['loop', 'past the landing'], ['good', null]]) {
      const found = (await walk(p, url, key, true)).join('; ');
      if (want ? !found.includes(want) : found) fail('journeys negative control', `${key}: ${found || 'not refused'}`);
    }
  } finally {
    await p.close();
    await context.unroute(`${url}**`, route);
  }
}

export async function auditJourneys({ context, base, label, page, fail, log, width }) {
  const p = await page(context, `${label} journeys`);
  try {
    await p.goto(base, { waitUntil: 'load' });
    await p.locator('[data-journey]').first().waitFor();
    const keys = await p.locator('[data-journey]').evaluateAll((all) => all.map((a) => a.dataset.journey));
    if (keys.length < 2 || new Set(keys).size !== keys.length) fail(`${label} journeys`, `the landing's journeys are ${keys.join(', ') || 'missing'}`);
    for (const key of keys) {
      const where = `${label} journey ${key}`;
      log(where);
      for (const problem of await walk(p, base, key, width < 768)) fail(where, problem);
    }
  } finally {
    await p.close();
  }
}
