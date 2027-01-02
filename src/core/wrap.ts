// Text on a canvas, broken at its spaces into lines that fit a width: p5 draws a long title past its
// panel and past the canvas's edge, where nothing scrolls to it.

import { part, said } from './say';

/** The lines of `text`, each at most `width` wide by `measure`; a longer single word keeps its line. The
 *  text is looked up first: a translation is broken where its own spaces are. */
export function wrapLines(text: string, width: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  const whole = said(text);
  for (const word of whole.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (longer !== whole) part(longer);
    if (line && measure(longer) > width) { lines.push(line); line = part(word); } else line = longer;
  }
  lines.push(line);
  return lines;
}

/** The step from one line of text to the next, of its size. */
export const LEADING = 1.25;
