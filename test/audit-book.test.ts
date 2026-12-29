// What the browser gate waits for before it judges a livebook (scripts/lib/audit-book.mjs). Going
// from one livebook to the next loads no page: the last document stands until the next one is drawn,
// and for a moment there is none. The gate once judged either of the two (run 52134725474, shard 3).
import { readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { bookShown, bookTitle, proseLinked } from '../scripts/lib/audit-book.mjs';

const page = (title: string | null, prose: string[]) => vi.stubGlobal('document', {
  querySelector: (s: string) => (s === '#book-title' ? (title === null ? null : { textContent: title }) : prose.length ? {} : null),
  querySelectorAll: () => prose.map((bookProse) => ({ dataset: { bookProse } })),
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('the livebook the gate judges', () => {
  it('is the one it went to, not the last one', () => {
    page('Count a sort', ['linked']);
    expect(bookShown('Count a sort')).toBe(true);
    expect(bookShown('Verify the Pathfinding Laboratory')).toBe(false);
  });

  it('is not a page with no document, or one with no prose yet', () => {
    page(null, []);
    expect(bookShown('Count a sort')).toBe(false);
    page('Count a sort', []);
    expect(bookShown('Count a sort')).toBe(false);
  });

  it('is linked when every block is, and a page with no prose is not linked', () => {
    page('Count a sort', ['linked', 'linked']);
    expect(proseLinked()).toBe(true);
    page('Count a sort', ['linked', 'first']);
    expect(proseLinked()).toBe(false);
    page(null, []);
    expect(proseLinked()).toBe(false);
  });

  it('is told apart by its title', () => {
    const titles = readdirSync('livebooks').filter((f) => f.endsWith('.livemd')).map((f) => bookTitle(f.slice(0, -7)));
    expect(titles.length).toBeGreaterThan(1);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
