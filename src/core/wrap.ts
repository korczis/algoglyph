// Text on a canvas, broken at its spaces into lines that fit a width: p5 draws a long title past its
// panel and past the canvas's edge, where nothing scrolls to it.

/** The lines of `text`, each at most `width` wide by `measure`; a longer single word keeps its line. */
export function wrapLines(text: string, width: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && measure(longer) > width) { lines.push(line); line = word; } else line = longer;
  }
  lines.push(line);
  return lines;
}

/** The step from one line of text to the next, of its size. */
export const LEADING = 1.25;
