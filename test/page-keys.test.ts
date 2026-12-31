// Which key presses the page answers and which it leaves to the focused element (src/ui/page-keys.ts).
// In a browser scripts/lib/audit-plate-page.mjs presses Space on a button, on the theme button and on the canvas.
import { describe, expect, it } from 'vitest';

import { pageKey, takesKey } from '../src/ui/page-keys';

/** An element that answers the selectors the rule uses: a tag, [name], [name="value"] and :not() of one. */
class El {
  scrollWidth = 100;
  clientWidth = 100;
  constructor(readonly tag: string, readonly attrs: Record<string, string> = {}, readonly parent: El | null = null) {}
  private one(sel: string): boolean {
    const m = /^([a-z]*)((?:\[[^\]]+\])*)(?::not\((.+)\))?$/.exec(sel);
    if (!m) throw new Error(`a selector this page does not know: ${sel}`);
    return (!m[1] || m[1] === this.tag) && !(m[3] && this.one(m[3]))
      && [...m[2].matchAll(/\[([a-z-]+)(?:="([^"]*)")?\]/g)].every(([, k, v]) => k in this.attrs && (v === undefined || this.attrs[k] === v));
  }
  matches(sel: string): boolean { return sel.split(', ').some((s) => this.one(s)); }
  closest(sel: string): El | null { return this.matches(sel) ? this : this.parent?.closest(sel) ?? null; }
}
const el = (tag: string, attrs: Record<string, string> = {}, parent: El | null = null) => new El(tag, attrs, parent);
const takes = (e: El | null, key: string) => takesKey(e as unknown as Element, key);
const role = (r: string) => el('div', { role: r });

describe('an element with the focus', () => {
  it.each(['input', 'select', 'textarea'].map((t) => el(t)).concat(el('div', { contenteditable: 'true' }), el('div', { contenteditable: '' }), role('textbox'), role('combobox'), role('spinbutton')))(
    'that is typed into takes every key: %o', (e) => {
      for (const key of [' ', 'Enter', '.', 'r', 'T', '/', 'ArrowLeft']) expect(takes(e, key)).toBe(true);
    });

  it.each([el('button'), el('summary'), el('a', { href: '#/x', role: 'button' }), role('button'), role('switch'), role('checkbox')])(
    'that is pressed takes Space and Enter, and leaves the page its letters and arrows: %o', (e) => {
      expect([' ', 'Enter'].map((k) => takes(e, k))).toEqual([true, true]);
      expect(['.', 'r', 't', '/', 'ArrowRight', 'Home'].some((k) => takes(e, k))).toBe(false);
    });

  it.each(['slider', 'tab', 'radio', 'option', 'treeitem', 'menuitem', 'application'].map(role))('that is moved in takes the arrows too: %o', (e) => {
    expect([' ', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].every((k) => takes(e, k))).toBe(true);
    expect(['.', 'r', 't'].some((k) => takes(e, k))).toBe(false);
  });

  it('is judged with what it stands in: the icon of a button is the button', () => {
    expect(takes(el('svg', {}, el('button')), ' ')).toBe(true);
  });

  it('takes nothing where it does nothing with a key: the page, the canvas, a link, a text that may not be edited', () => {
    for (const e of [null, el('body'), el('canvas'), el('a', { href: '#/x' }), el('div', { contenteditable: 'false' })]) {
      expect([' ', '.', 'r', 'ArrowRight'].some((k) => takes(e, k))).toBe(false);
    }
  });

  it('takes the arrows when they scroll it', () => {
    const wide = el('pre', { tabindex: '0' });
    expect(takes(wide, 'ArrowRight')).toBe(false);
    wide.scrollWidth = 300;
    expect(takes(wide, 'ArrowRight')).toBe(true);
    expect(takes(wide, ' ')).toBe(false);
  });
});

describe('the page', () => {
  const press = (key: string, more: object = {}) => pageKey({ key, target: el('canvas'), metaKey: false, ctrlKey: false, altKey: false, defaultPrevented: false, ...more } as unknown as KeyboardEvent);
  it('answers a key alone, and none that has a modifier, an answer already or a taker', () => {
    expect(press(' ')).toBe(true);
    for (const more of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }, { defaultPrevented: true }, { target: el('button') }]) expect(press(' ', more)).toBe(false);
  });
});
