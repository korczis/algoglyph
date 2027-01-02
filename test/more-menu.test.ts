// The More menu's keys (src/ui/more-menu.ts, ADR 0055) and the verdict on a phone's plate page
// (scripts/lib/audit-plate-page.mjs), whose browser half runs in the layout section of scripts/audit-ui.mjs.
import { describe, expect, it, vi } from 'vitest';
import { itemAfter, moreMenu } from '../src/ui/more-menu';
// @ts-expect-error -- plain ESM of the browser gate
import { judgeRows } from '../scripts/lib/audit-plate-page.mjs';

describe('a key in the menu', () => {
  it('walks the items round, and goes to either end', () => {
    expect([itemAfter('ArrowDown', -1, 3), itemAfter('ArrowDown', 2, 3), itemAfter('ArrowUp', 0, 3), itemAfter('ArrowUp', -1, 3), itemAfter('ArrowUp', 2, 3)]).toEqual([0, 0, 2, 2, 1]);
    expect([itemAfter('Home', 2, 3), itemAfter('End', 0, 3), itemAfter('x', 0, 3), itemAfter('End', 0, 0)]).toEqual([0, 2, null, null]);
  });
});

/** The component on a page of three items, one of them hidden. */
function menu() {
  const page = { activeElement: null as unknown };
  const item = (seen: boolean) => { const e = { offsetParent: seen ? {} : null, focus: () => { page.activeElement = e; } }; return e; };
  const items = [item(true), item(false), item(true)];
  const button = { focus: () => { page.activeElement = button; } };
  vi.stubGlobal('document', page);
  const m = Object.assign(moreMenu(), { $root: { querySelectorAll: () => items, querySelector: () => button } as unknown as HTMLElement, $nextTick: (f: () => void) => f() });
  const press = (key: string) => { const e = { key, stopPropagation: vi.fn(), preventDefault: vi.fn() }; m.key(e as unknown as KeyboardEvent); return e; };
  return { m, press, page, first: items[0], last: items[2], button };
}

describe('More', () => {
  it('opens at its first item, walks what is shown, and closes back to its button', () => {
    const { m, press, page, first, last, button } = menu();
    m.show();
    expect([m.open, page.activeElement]).toEqual([true, first]);
    press('ArrowDown');
    expect(page.activeElement).toBe(last);
    const other = press(' ');
    expect([other.preventDefault.mock.calls.length, other.stopPropagation.mock.calls.length]).toEqual([0, 1]);
    press('Escape');
    expect([m.open, page.activeElement]).toEqual([false, button]);
    vi.unstubAllGlobals();
  });

  it('follows a link by Space, which would scroll the page, and leaves a button\'s Space to the browser', () => {
    const { m, press, page, first, last } = menu();
    const link = Object.assign(last, { tagName: 'A', click: vi.fn() });
    m.show();
    expect([press(' ').preventDefault.mock.calls.length, page.activeElement === first]).toEqual([0, true]);
    press('End');
    expect([press(' ').preventDefault.mock.calls.length, link.click.mock.calls.length]).toEqual([1, 1]);
    vi.unstubAllGlobals();
  });

  it('gives the focus once the menu is seen, frames after it opened, and not after it closed again', () => {
    const { m, page, first, last } = menu();
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    for (const i of [first, last]) i.offsetParent = null;
    m.show();
    frames.shift()!();
    expect([page.activeElement, frames.length]).toEqual([null, 1]);
    first.offsetParent = {};
    frames.shift()!();
    expect([page.activeElement, frames.length]).toEqual([first, 0]);
    first.offsetParent = null;
    m.show();
    m.open = false;
    frames.shift()!();
    expect(frames).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('opens from its button by the arrows, and Tab leaves it closed without taking the focus', () => {
    const { m, press, page, first, last } = menu();
    press('ArrowUp');
    expect([m.open, page.activeElement]).toEqual([true, last]);
    expect(press('Tab').stopPropagation).not.toHaveBeenCalled();
    expect([m.open, page.activeElement]).toEqual([false, last]);
    m.close();
    press('ArrowDown');
    expect(page.activeElement).toBe(first);
    vi.unstubAllGlobals();
  });
});

describe('a phone\'s plate page', () => {
  it('is refused for a second row, a low picture, a sideways scroll and no control', () => {
    expect(judgeRows({ controls: 6, rows: 1, gap: 16, over: 0 })).toEqual([]);
    expect(judgeRows({ controls: 11, rows: 4, gap: 60, over: 12 })).toHaveLength(3);
    expect(judgeRows({ controls: 0, rows: 0, gap: 0, over: 0 })).toEqual(['no control stands above the picture']);
  });
});
