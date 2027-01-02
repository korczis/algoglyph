// Which links of a rendered document stand alone (src/ide/alone.ts).
import { describe, expect, it } from 'vitest';
import { markAlone } from '../src/ide/alone';
import { renderMarkdown } from '../src/ide/markdown';
// @ts-expect-error -- plain ESM shared with the node tooling
import { markdown } from '../scripts/lib/papers-html.mjs';

describe('a link that is all its block says', () => {
  it('is marked in a cell, an item and a paragraph, and beside another link', () => {
    expect(markAlone('<td><a href="#/a">x</a></td>')).toBe('<td><a class="link-alone" href="#/a">x</a></td>');
    expect(markAlone('<p><a href="#/a">one</a> · <a href="#/b">two</a></p>').match(/link-alone/g)).toHaveLength(2);
    expect(markAlone('<li><a href="#/a">x</a><ul><li>words here</li></ul></li>')).toContain('<li><a class="link-alone"');
  });
  it('is not when words stand beside it, nor when it has a class of its own', () => {
    for (const html of ['<p>See <a href="#/a">x</a>.</p>', '<li>no link</li>', '<td><a class="own" href="#/a">x</a></td>']) expect(markAlone(html)).toBe(html);
  });
  it('is marked by both renderers', () => {
    const md = '| A |\n|---|\n| [x](#/p/heapsort) |\n\nWords and [y](#/p/heapsort).';
    for (const html of [renderMarkdown(md, { path: 'docs/x.md' }).html, markdown(md, { up: '../../', from: 'docs/x.md' })]) {
      expect(html.match(/link-alone/g)).toHaveLength(1);
    }
  });
});
