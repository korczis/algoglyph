// The verdict on a chart's words (scripts/lib/audit-chart-words.mjs), whose browser half runs in the
// layout section of scripts/audit-ui.mjs with negative controls of its own.
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM of the browser gate
import { judgeWords } from '../scripts/lib/audit-chart-words.mjs';

const text = (t: string, more = {}) => ({ text: t, out: 0, cut: 0, ...more });
const button = (t: string, more = {}) => ({ text: t, width: 120, height: 44, cut: false, pressed: 'true', ...more });
const judge = (texts: unknown[], names: unknown[] = [], series: string[] = [], phone = true): string[] => judgeWords({ texts, names, series }, phone);

describe('the words of a chart', () => {
  it('pass when each series is named on the chart, on lines of its own, or below it', () => {
    expect(judge([text('n'), text('smoothed by a'), text('filter')], [button('Heapsort')], ['smoothed by a filter', 'Heapsort'])).toEqual([]);
  });

  it('are refused as the sorting lab had them: a paged legend that cuts a name and hides the rest', () => {
    const wrong = judge([text('Bitonic sort'), text('Block merge sort', { cut: 7 }), text('1/12')], [], ['Bitonic sort', 'Block merge sort', 'Heapsort']);
    expect(wrong).toEqual(['the legend is paged (1/12)', 'the legend cuts 1 name(s): "Block merge sort" by 7 px', '1 series named neither on the chart nor below it: Heapsort']);
  });

  it('are refused past the edge, once', () => {
    expect(judge([text('angle', { out: 9, cut: 9 })])).toEqual(['the chart cuts 1 text(s) at its edge: "angle" by 9 px']);
  });

  it('are refused below the chart when a name is cut, says no state, or is too small for a finger', () => {
    expect(judge([], [button('a', { cut: true })])[0]).toMatch(/"a" 120x44/);
    expect(judge([], [button('a', { pressed: null })]).length).toBe(1);
    expect(judge([], [button('a', { height: 30 })]).length).toBe(1);
    expect(judge([], [button('a', { height: 30 })], [], false)).toEqual([]);
  });
});
