// Mermaid's figures drawn in order (src/ide/diagrams.ts): a diagram that throws stops no other, a
// theme changed while one is drawn is followed, and a library that did not load is asked for again.
// Mermaid is a stand-in here; the real one is drawn by the browser gate (scripts/lib/audit-book.mjs).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const page = { dark: false, load: true, during: (_src: string) => {} };
const theme = { now: '' };
vi.mock('mermaid', () => ({
  get default() {
    if (!page.load) throw new Error('no network');
    return {
      initialize: (o: { theme: string }) => { theme.now = o.theme; },
      parse: async (src: string) => src !== 'unparsed',
      render: async (_id: string, src: string) => {
        page.during(src);
        await Promise.resolve();
        if (src === 'throws') throw new Error('the image did not load');
        return { svg: `<svg>${src} ${theme.now}</svg>` };
      },
    };
  },
}));

interface Fig { dataset: Record<string, string>; innerHTML: string; notes: string[]; querySelector(): null; append(n: { textContent: string }): void }
const fig = (src: string): Fig => ({
  dataset: { mermaid: 'pending', mermaidSource: src }, innerHTML: src, notes: [], querySelector: () => null,
  append(n) { this.notes.push(n.textContent); },
});
/** What renderDiagrams selects: the waiting figures, and those drawn in the other theme. */
const root = (figs: Fig[]) => ({
  querySelectorAll: (s: string) => figs.filter((f) => f.dataset.mermaid === 'pending' || (f.dataset.mermaid === 'drawn' && !s.includes(`"${f.dataset.mermaidTheme}"`))),
}) as unknown as ParentNode;

let renderDiagrams: typeof import('../src/ide/diagrams').renderDiagrams;
beforeEach(async () => {
  Object.assign(page, { dark: false, load: true, during: () => {} });
  vi.stubGlobal('document', {
    documentElement: { classList: { contains: () => page.dark } },
    createElement: () => ({ setAttribute() {} }),
  });
  vi.resetModules();
  ({ renderDiagrams } = await import('../src/ide/diagrams'));
});

describe('renderDiagrams', () => {
  it('keeps the source of a diagram that throws or does not parse, says so, and draws the rest', async () => {
    const figs = ['throws', 'unparsed', 'good'].map(fig);
    await renderDiagrams(root(figs));
    expect(figs.map((f) => f.dataset.mermaid)).toEqual(['failed', 'unparsed', 'drawn']);
    expect(figs.map((f) => f.innerHTML)).toEqual(['throws', 'unparsed', '<svg>good default</svg>']);
    expect(figs.map((f) => f.notes)).toEqual([
      ['This Mermaid diagram cannot be drawn, so it is shown as its source.'],
      ['This Mermaid diagram does not parse, so it is shown as its source.'], []]);
  });

  it('follows a theme changed while a figure is being drawn', async () => {
    const figs = ['a', 'b'].map(fig);
    let second: Promise<void> | undefined;
    page.during = () => { page.dark = true; second ??= renderDiagrams(root(figs)); };
    await renderDiagrams(root(figs));
    await second;
    expect(figs.map((f) => f.innerHTML)).toEqual(['<svg>a dark</svg>', '<svg>b dark</svg>']);
  });

  it('leaves the figures waiting when Mermaid does not load, and draws them the next time', async () => {
    const figs = [fig('a')];
    page.load = false;
    await renderDiagrams(root(figs));
    expect([figs[0].dataset.mermaid, figs[0].innerHTML]).toEqual(['pending', 'a']);
    page.load = true;
    await renderDiagrams(root(figs));
    expect(figs[0].dataset.mermaid).toBe('drawn');
  });
});
