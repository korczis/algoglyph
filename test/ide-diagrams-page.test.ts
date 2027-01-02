// The script of a static page with a diagram (src/ide/diagrams-page.ts): it draws the page's figures at
// once and again when the theme changes. The real page is opened by scripts/papers.mjs --dist.
import { expect, it, vi } from 'vitest';

it('draws the page, and draws it again when its theme changes', async () => {
  const draw = vi.fn(async () => {});
  vi.doMock('../src/ide/diagrams', () => ({ renderDiagrams: draw }));
  let changed = () => {};
  const observe = vi.fn();
  const doc = { documentElement: {} };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('MutationObserver', class { observe = observe; constructor(f: () => void) { changed = f; } });
  await import('../src/ide/diagrams-page');
  expect(draw).toHaveBeenCalledExactlyOnceWith(doc);
  expect(observe).toHaveBeenCalledWith(doc.documentElement, { attributeFilter: ['class'] });
  changed();
  expect(draw).toHaveBeenCalledTimes(2);
});
