// Elements enough for src/core/dom.ts: a tree of them, their attributes and listeners.
import { vi } from 'vitest';

export class FakeEl {
  kids: FakeEl[] = [];
  parent: FakeEl | null = null;
  style: Record<string, string> = {};
  className = '';
  hidden = false;
  seen = true;
  private readonly attributes = new Map<string, string>();
  private readonly listeners = new Map<string, (e?: unknown) => void>();
  private own = '';
  constructor(readonly tag: string) {}
  get textContent(): string { return this.own + this.kids.map((k) => k.textContent).join(''); }
  set textContent(t: string) { this.own = t; }
  setAttribute(k: string, v: string) { this.attributes.set(k, v); }
  getAttribute(k: string) { return this.attributes.get(k) ?? null; }
  addEventListener(type: string, f: (e?: unknown) => void) { this.listeners.set(type, f); }
  fire(type: string, e?: unknown) { this.listeners.get(type)!(e); }
  append(...kids: FakeEl[]) { for (const k of kids) { k.parent = this; this.kids.push(k); } }
  after(e: FakeEl) { e.parent = this.parent; this.parent!.kids.splice(this.parent!.kids.indexOf(this) + 1, 0, e); }
  remove() { this.parent?.kids.splice(this.parent.kids.indexOf(this), 1); this.parent = null; }
  /** No canvas: ECharts then measures its text by its own table of widths. */
  getContext() { return null; }
  getClientRects() { return this.seen ? [{}] : []; }
}

/** A document that makes them; `vi.unstubAllGlobals()` takes it away. */
export const stubPage = () => vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });
