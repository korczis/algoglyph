// What a phone keeps behind a press and a wide page shows at once, opened the way a reader opens it.
// Every browser section that needs one of these uses it from here, at any width.

/** Press `what` when it is on the page and shown; whether it was. */
async function pressed(what) {
  if (!(await what.isVisible().catch(() => false))) return false;
  await what.click();
  return true;
}

/** The whole of a list (index.html, data-browse-more); `planned` asks for the entries without a plate too. */
export async function showAll(p, { planned = false } = {}) {
  if (planned) await pressed(p.locator('[data-status-choice="all"][aria-pressed="false"]'));
  await pressed(p.locator('[data-more="all"]'));
}

/** Every JSON view's mode: the top bar's select, or the menu's on a phone. */
export async function globalJsonMode(p, mode) {
  if (await p.locator('#json-mode').isVisible()) { await p.selectOption('#json-mode', mode); return; }
  await p.click('[data-drawer-toggle="sidebar"]');
  await p.selectOption('#json-mode-menu', mode);
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.querySelector('#sidebar').getBoundingClientRect().right <= 0, null, { timeout: 5000 });
}

/** A JSON view's second row (its search, folds and copies), which a phone keeps under More. */
export const jsonMore = (p, view) => pressed(p.locator(`${view} [data-json-act="more"][aria-expanded="false"]`));

/** One of a JSON view's own actions. */
export async function jsonAct(p, view, act) {
  await jsonMore(p, view);
  await p.click(`${view} [data-json-act="${act}"]`);
}

/** The IDE's area, once the page has it; every area is on the page from 1024 px up. */
export async function ideArea(p, area) {
  if (p.viewportSize().width < 1024) await p.click(`[data-ide-area="${area}"]`);
}
