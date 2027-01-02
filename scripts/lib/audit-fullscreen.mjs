// Full screen in the browser gate: entered by the page's own key, left only while it holds. The page
// toggles it, so a key pressed while an earlier full screen is still on its way ends that one: the next
// step then found none to leave, and the rejected call took every later finding with it. Unit tests:
// test/audit-fullscreen.test.ts.

/** Press F and wait for `id` in full screen: false when it does not come within `ms`. */
export async function enterFull(p, id, ms) {
  await p.keyboard.press('f');
  return p.waitForFunction((i) => document.fullscreenElement?.id === i, id, { timeout: ms }).then(() => true, () => false);
}

/** Leave full screen; what went wrong, or null. A page that had left by itself is a finding, never a crash. */
export async function leaveFull(p, ms = 5000) {
  const was = await p.evaluate(() => (document.fullscreenElement ? document.exitFullscreen().then(() => 'left', (e) => `refused: ${e.message}`) : 'gone'));
  if (was === 'gone') return 'the page dropped out of full screen by itself';
  if (was !== 'left') return `the page did not leave full screen (${was})`;
  return p.waitForFunction(() => !document.fullscreenElement, null, { timeout: ms }).then(() => null, () => 'the page is still in full screen after leaving it');
}

/** Negative control: a page that ends its own full screen must be reported. Null when it is. */
export async function proveDropOut(p, id, ms) {
  if (!(await enterFull(p, id, ms))) return 'negative control: F did not enter full screen';
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForFunction(() => !document.fullscreenElement, null, { timeout: ms });
  return (await leaveFull(p)) ? null : 'negative control: a page that dropped out of full screen was not reported';
}
