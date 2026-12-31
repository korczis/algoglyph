// The page's single-key shortcuts (Space, ".", R, the arrows) yield to the element that has the focus
// when it takes the key itself: Space presses a button, an arrow moves a slider.

/** What a reader types into takes every key. */
const TYPED = 'input, select, textarea, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="searchbox"], [role="combobox"], [role="spinbutton"]';
/** What Space activates. A plain link is not here: Enter follows it, and Space has no work on it. */
const PRESSED = 'button, summary, audio[controls], video[controls], [role="button"], [role="switch"], [role="checkbox"]';
/** What Space activates and the arrows, Home and End move in. */
const MOVED = '[role="slider"], [role="tab"], [role="radio"], [role="option"], [role="listbox"], [role="treeitem"], [role="application"], '
  + '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';
const MOVES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];

/** Whether `at`, the element with the focus, takes `key` (a KeyboardEvent's `key`) itself. */
export function takesKey(at: Element | null, key: string): boolean {
  if (!at) return false;
  if (at.closest(TYPED)) return true;
  if (key === ' ' || key === 'Enter') return Boolean(at.closest(`${PRESSED}, ${MOVED}`));
  if (!MOVES.includes(key)) return false;
  // a box that takes the focus to be scrolled is scrolled by the arrows
  return Boolean(at.closest(MOVED)) || (at.matches('[tabindex]') && at.scrollWidth > at.clientWidth + 1);
}

/** Whether a key press is the page's to answer: no modifier, not answered yet, and not the focused element's. */
export const pageKey = (e: KeyboardEvent): boolean =>
  !e.metaKey && !e.ctrlKey && !e.altKey && !e.defaultPrevented && !takesKey(e.target as Element | null, e.key);
