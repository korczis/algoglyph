// The names of a chart with more series than a legend of a few rows can hold: a list of buttons below the
// chart, each with its series' colour, which shows or hides the series; pointed at or focused, it brings
// the series forward. The chart's own element is an image to a screen reader, so the list stands beside
// it. src/core/charts.ts decides when a chart has one.
import { LANG } from '../core/base';
import { h } from '../core/dom';

export interface SeriesName { name: string; color: string; shown: boolean }
export interface SeriesActs { toggle(name: string): void; point(name: string, on: boolean): void }

interface Item { said: SeriesName; button: HTMLElement; mark: HTMLElement; text: HTMLElement }
const lists = new WeakMap<HTMLElement, { root: HTMLElement; items: Item[] }>();

const LABEL = { en: 'Show or hide a series', cs: 'Zobrazit nebo skrýt řadu' };

function add(acts: SeriesActs): Item {
  const mark = h('span', { class: 'shrink-0 w-3 h-3 border-2 rounded-full', 'aria-hidden': 'true' });
  const text = h('span', { class: 'min-w-0 break-words' });
  const item = { said: { name: '', color: '', shown: true }, mark, text } as Item;
  item.button = h('button', {
    type: 'button',
    'aria-pressed': 'true',
    class: 'btn-secondary btn-xs max-w-full text-left aria-[pressed=false]:line-through',
    onclick: () => acts.toggle(item.said.name),
    onpointerenter: () => acts.point(item.said.name, true),
    onpointerleave: () => acts.point(item.said.name, false),
    onfocus: () => acts.point(item.said.name, true),
    onblur: () => acts.point(item.said.name, false),
    // Space presses the button here; the page's own Space pauses the plate and would take the press away
    onkeydown: (e: Event) => { if ((e as KeyboardEvent).key === ' ') e.stopPropagation(); },
  }, mark, text);
  return item;
}

/**
 * Show `names` below `chart`, or no list when there are none. A chart is drawn again at each step of a
 * running plate, so the buttons stay (and one keeps its focus) and take only what changed; what was said
 * is kept here, not read back, since a page in another language turns the words of its document.
 */
export function seriesNames(chart: HTMLElement, names: SeriesName[], acts: SeriesActs): void {
  let list = lists.get(chart);
  if (!names.length) { list?.root.remove(); lists.delete(chart); return; }
  if (!list) {
    list = { root: h('div', { role: 'group', 'aria-label': LABEL[LANG], class: 'flex flex-wrap gap-2 mt-3', 'data-series-names': '' }), items: [] };
    lists.set(chart, list);
    chart.after(list.root);
  }
  const { root, items } = list;
  // a chart that is not seen (its table is) shows no names either
  root.hidden = !chart.getClientRects().length;
  while (items.length > names.length) items.pop()!.button.remove();
  while (items.length < names.length) { const item = add(acts); items.push(item); root.append(item.button); }
  names.forEach((now, i) => {
    const { said, button, mark, text } = items[i];
    if (said.name !== now.name) text.textContent = now.name;
    if (said.shown !== now.shown) button.setAttribute('aria-pressed', String(now.shown));
    if (said.shown !== now.shown || said.color !== now.color) {
      mark.style.borderColor = now.color;
      mark.style.backgroundColor = now.shown ? now.color : 'transparent';
    }
    items[i].said = now;
  });
}