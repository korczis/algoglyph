// The plate in full screen (src/core/full-screen.ts): the browser's own, and the page's where that is
// missing or refused; and what the browser gate's thumb section refuses (scripts/lib/audit-phone.mjs).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { judgeFull, judgePages, judgePlate, judgeRead, judgeWords, overlaps } from '../scripts/lib/audit-phone.mjs';
import { fullScreen, inFullScreen } from '../src/core/full-screen';

class El {
  parentElement: El | null = null;
  children: El[] = [];
  readonly names = new Set<string>();
  readonly attributes = new Set<string>();
  classList = { add: (n: string) => this.names.add(n), remove: (n: string) => this.names.delete(n) };
  style: Record<string, string> = {};
  focus = vi.fn();
  requestFullscreen?: () => Promise<void>;
  add(...kids: El[]) { for (const k of kids) { k.parentElement = this; this.children.push(k); } return this; }
  hasAttribute(n: string) { return this.attributes.has(n); }
  setAttribute(n: string) { this.attributes.add(n); }
  removeAttribute(n: string) { this.attributes.delete(n); }
  closest(s: string): El | null { return this.names.has(s.slice(1)) ? this : this.parentElement?.closest(s) ?? null; }
  querySelector() { return this.children[0]; }
}

const page = () => {
  const exit = new El(), nav = new El(), closed = new El(), aside = new El(), button = new El();
  const view = new El().add(exit);
  const body = new El().add(nav, closed, new El().add(aside, view));
  closed.setAttribute('inert');
  const listeners = new Map<string, (e: unknown) => void>();
  const said = vi.fn();
  const html = new El();
  const doc = { fullscreenElement: null as El | null, activeElement: button, body, documentElement: html, exitFullscreen: vi.fn(async () => {}), dispatchEvent: said };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', { addEventListener: (t: string, f: (e: unknown) => void) => listeners.set(t, f), removeEventListener: (t: string) => listeners.delete(t) });
  return { exit, nav, closed, aside, button, view, doc, html, listeners, said, go: () => fullScreen(view as unknown as HTMLElement), full: () => inFullScreen(exit as unknown as Element) };
};

describe('the plate in full screen', () => {
  let at: ReturnType<typeof page>;
  beforeEach(() => { at = page(); });
  afterEach(() => { if (at.view.names.size) at.go(); vi.unstubAllGlobals(); });

  it('is the browser\'s where it has one, and the same press leaves it', () => {
    at.view.requestFullscreen = vi.fn(async () => {});
    at.go();
    expect(at.view.requestFullscreen).toHaveBeenCalledOnce();
    at.doc.fullscreenElement = at.view;
    expect(at.full()).toBe(true);
    at.go();
    expect(at.doc.exitFullscreen).toHaveBeenCalledOnce();
    expect(at.view.names.size).toBe(0);
  });

  it('lies over the page where the browser has none: what is behind it is out of reach until it goes', () => {
    at.go();
    expect(at.full()).toBe(true);
    expect([at.nav, at.aside, at.view, at.exit].map((e) => e.hasAttribute('inert'))).toEqual([true, true, false, false]);
    expect(at.html.style.overflow).toBe('hidden');
    expect(at.exit.focus).toHaveBeenCalledOnce();
    at.go();
    expect(at.full()).toBe(false);
    expect([at.nav, at.closed, at.aside].map((e) => e.hasAttribute('inert'))).toEqual([false, true, false]);
    expect([at.html.style.overflow, at.listeners.size]).toEqual(['', 0]);
    expect(at.button.focus).toHaveBeenCalledOnce();
    expect(at.said).toHaveBeenCalledTimes(2);
  });

  it('is the page\'s when the browser refuses, and Escape or another address leaves it', async () => {
    at.view.requestFullscreen = async () => { throw new TypeError('refused'); };
    for (const leave of [() => at.listeners.get('keydown')!({ key: 'Escape', preventDefault: () => {} }), () => at.listeners.get('hashchange')!({})]) {
      at.go();
      await Promise.resolve();
      expect(at.full()).toBe(true);
      at.listeners.get('keydown')!({ key: 'a' });
      expect(at.full()).toBe(true);
      leave();
      expect(at.full()).toBe(false);
    }
  });

  it('is nothing without a plate', () => expect(() => fullScreen(null)).not.toThrow());
});

describe('what the thumb section refuses', () => {
  const sound = { scrolled: 135, draws: false, controls: 844, pictureBottom: 457, view: 844, marks: [], stage: 200, picture: 200 };
  it('of a plate', () => {
    expect(judgePlate(sound)).toEqual([]);
    expect(judgePlate({ ...sound, scrolled: 0, draws: true })).toEqual([]);
    expect(judgePlate({ ...sound, controls: null })).toEqual(['no Parameters were found']);
    expect(judgePlate({ ...sound, scrolled: 0, controls: 1873, marks: ['**', '**'], stage: 192, picture: 183 })).toEqual([
      'a finger moved 150 px up on the picture scrolls the page by 0 px', 'the controls begin 1416 px under the picture, more than a screen of 844 px',
      'a reading note shows its Markdown: ** **', 'the stage is 192 px high and its picture 183 px']);
  });
  it('of a full screen', () => {
    const good = { entered: true, before: 200, full: 445, exit: { width: 147, height: 44 }, reached: true, left: true };
    expect(judgeFull(good, 'it')).toEqual([]);
    expect(judgeFull({ entered: false }, 'it')).toEqual(['it: the button did not lead to full screen']);
    expect(judgeFull({ ...good, full: 200, exit: undefined, left: false }, 'it')).toHaveLength(3);
    expect(judgeFull({ ...good, reached: false }, 'it')).toEqual(['it: something lies over the way out']);
  });
  it('of the pages of a phone', () => {
    const good = { search: { focused: true, found: true }, list: { height: 15_000, field: 416 }, json: 267, ide: 500, diagram: 16, paper: { title: 330, broken: [] }, view: 844 };
    expect(judgePages(good)).toEqual([]);
    expect(judgePages({ search: { focused: false }, list: { height: 1_054_784, field: 6530 }, json: 39, ide: 160, diagram: 4.2, paper: { title: 786, broken: ['edges'] }, view: 844 })).toHaveLength(8);
    expect(judgePages({ ...good, search: { focused: true, found: false } })).toEqual(['the search in the top bar finds nothing']);
  });
  it('of the words in a picture and beside it', () => {
    const word = (name: string, left: number, right: number, top = 10) => ({ name, left, right, top, bottom: top + 10 });
    expect(judgeWords({ words: [word('the cubic cell', 7, 190), word('(h, k, 0)', 206, 350)], w: 356, h: 200 })).toEqual([]);
    expect(judgeWords({ words: [word('the cubic cell', 7, 198), word('(h, k, 0)', 110, 276), word('512', 340, 362, 195)], w: 356, h: 200 })).toEqual([
      '"512" is cut at the edge of the picture', 'the picture writes "the cubic cell" and "(h, k, 0)" by 88 px']);
    expect(judgeRead([{ words: 12, px: 16, text: 'A mismatch' }, { words: 3, px: 12, text: 'a short label' }])).toEqual([]);
    expect(judgeRead([{ words: 12, px: 14, text: 'A mismatch tells' }])).toEqual(['"A mismatch tells" is read at 14 px, less than 16']);
  });
  it('of a bar', () => {
    const box = (name: string, left: number, right: number) => ({ name, left, right, top: 0, bottom: 44 });
    expect(overlaps([box('search', 214, 470), box('EN', 450, 497), box('CS', 497, 540)])).toEqual(['"search" and "EN" by 20 px']);
  });
});
