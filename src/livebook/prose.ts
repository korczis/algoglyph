// A livebook's prose, through the one Markdown renderer (src/ide/markdown.ts by src/ui/shell.ts
// renderDoc, ADR 0024): tables, highlighted fences, Mermaid, and every name that has a page linked,
// as in the IDE. A livebook may come from anyone, so it is rendered `untrusted`: raw HTML is text, a
// link leads only to http(s) or to a route of this site, and no image is fetched. It is a part of a
// document, so it has no front matter.
import codeDocs from 'virtual:code-docs';
import { CATALOGUE } from '../core/catalogue';
import { h } from '../core/dom';
import { paragraphs } from '../core/say';
import { linker, nameIndex, type Name } from '../ide/links';
import { NAMES_FILE_PATH } from '../ide/model';
import { siteBase } from '../mcp/card';
import { renderFigures } from '../ide/figures';
import { renderDoc } from '../ui/shell';

const ids = CATALOGUE.entries.map((e) => e.id);
const index = (n: { tools?: string[]; adrs?: []; rules?: [] }): Name[] => nameIndex({
  entries: CATALOGUE.entries, tools: n.tools ?? [...new Set(Object.values(codeDocs.tools).flat())], adrs: n.adrs ?? [], rules: n.rules ?? [],
});
/** The names with a page: those the bundle knows at once, all of them when the names file is read. */
let names = index({});
let read: Promise<void> | null = null;
let whole = false;
let blocks = 0;

export function prose(md: string): HTMLElement {
  const box = h('div', { class: 'ag-markdown', 'data-book-prose': 'first' });
  const idPrefix = `prose-${++blocks}-`;
  const render = () => {
    box.innerHTML = renderDoc(paragraphs(md), { path: '', untrusted: true, fragment: true, idPrefix, linker: linker(names, { ids }) }).html;
    void renderFigures(box);
    if (whole) box.dataset.bookProse = 'linked';
  };
  render();
  if (whole) return box;
  read ??= fetch(`${siteBase()}${NAMES_FILE_PATH}`).then((r) => r.json()).then((n) => { names = index(n); whole = true; }).catch(() => { read = null; });
  void read.then(() => { if (whole) render(); });
  return box;
}
