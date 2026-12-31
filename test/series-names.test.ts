// The list of a chart's names below it (src/ui/series-names.ts): buttons that stay while the chart is
// drawn again, say whether their series is shown, and are named in the page's language.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SeriesActs, SeriesName } from '../src/ui/series-names';
import { FakeEl, stubPage } from './support/fake-page';

const name = (n: string, shown = true): SeriesName => ({ name: n, color: '#123456', shown });
/** A chart in its panel, and the list as the module of a page in `lang` makes it. */
async function page(lang: 'en' | 'cs' = 'en') {
  vi.resetModules();
  vi.doMock('../src/core/base', () => ({ LANG: lang }));
  const { seriesNames } = await import('../src/ui/series-names');
  const panel = new FakeEl('div'), chart = new FakeEl('div'), table = new FakeEl('table');
  panel.append(chart, table);
  const acts = { toggle: vi.fn(), point: vi.fn() } satisfies SeriesActs;
  const show = (...names: SeriesName[]) => { seriesNames(chart as unknown as HTMLElement, names, acts); return panel.kids[1]; };
  return { panel, chart, table, acts, show };
}

describe('the names below a chart', () => {
  beforeEach(() => { stubPage(); });
  afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock('../src/core/base'); });

  it.each([['en', 'Show or hide a series'], ['cs', 'Zobrazit nebo skrýt řadu']] as const)('are a group between the chart and its table, named in the page\'s language (%s)', async (lang, label) => {
    const { panel, chart, table, show } = await page(lang);
    const list = show(name('a'), name('b', false));
    expect(panel.kids).toEqual([chart, list, table]);
    expect([list.getAttribute('role'), list.getAttribute('aria-label')]).toEqual(['group', label]);
    expect(list.kids.map((b) => [b.tag, b.getAttribute('type'), b.textContent, b.getAttribute('aria-pressed'), b.kids[0].style.backgroundColor])).toEqual([
      ['button', 'button', 'a', 'true', '#123456'], ['button', 'button', 'b', 'false', 'transparent']]);
  });

  it('keep their buttons and take what changed, whatever the page made of the words', async () => {
    const { show } = await page();
    const [a, b] = show(name('a'), name('b')).kids;
    a.kids[1].textContent = 'á'; // a page in another language turned it
    const now = show(name('a', false), name('c'), name('d')).kids;
    expect([now[0] === a, now[1] === b, now.map((x) => x.textContent), now.map((x) => x.getAttribute('aria-pressed'))]).toEqual([true, true, ['á', 'c', 'd'], ['false', 'true', 'true']]);
    expect(show(name('a')).kids).toEqual([a]);
    show({ ...name('a'), color: '#abcdef' });
    expect(a.kids[0].style).toEqual({ borderColor: '#abcdef', backgroundColor: '#abcdef' });
  });

  it('act on the series they name now', async () => {
    const { show, acts } = await page();
    show(name('a'));
    const [b] = show(name('z')).kids;
    for (const type of ['click', 'pointerenter', 'pointerleave', 'focus', 'blur']) b.fire(type);
    expect(acts.toggle.mock.calls).toEqual([['z']]);
    expect(acts.point.mock.calls).toEqual([['z', true], ['z', false], ['z', true], ['z', false]]);
  });

  it('keep Space for themselves, which pauses the page elsewhere, and leave it every other key', async () => {
    const { show } = await page();
    const [a] = show(name('a')).kids;
    const kept = [' ', 't'].map((key) => { const e = { key, stopPropagation: vi.fn() }; a.fire('keydown', e); return e.stopPropagation.mock.calls.length; });
    expect(kept).toEqual([1, 0]);
  });

  it('are hidden with their chart, and gone when there are none', async () => {
    const { chart, table, panel, show } = await page();
    chart.seen = false;
    expect(show(name('a')).hidden).toBe(true);
    chart.seen = true;
    expect(show(name('a')).hidden).toBe(false);
    show();
    show();
    expect(panel.kids).toEqual([chart, table]);
  });
});
