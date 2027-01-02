// The links of a plate's code and docs (src/ide/links.ts, src/ide/markdown.ts, ADR 0019): the bar
// derived per plate, every name that has a page linked, and Markdown rendered with them.
import { describe, expect, it } from 'vitest';
import {
  anchor, codeDocsBar, docsFile, ideHref, labBar, linker, nameIndex, NO_TOOL, REPO, resolveDocLink, SITE, toolHref,
} from '../src/ide/links';
import { diagramHtml, relationsDiagram, renderMarkdown, slugger, splitFront } from '../src/ide/markdown';
import { docNames, PLANTED } from '../scripts/lib/audit-docs.mjs';

const facts = { tools: { quicksort: ['algoglyph_quicksort'], dijkstra: ['algoglyph_graph_dijkstra', 'algoglyph_dijkstra'] }, docs: { quicksort: 'algorithms/quicksort/README.md' } };

describe('the code-and-docs bar', () => {
  it('links a plate\'s one tool, its README and its IDE', () => {
    expect(codeDocsBar('quicksort', facts)).toEqual([
      { kind: 'mcp', label: 'MCP tool', href: '#/mcp?tool=algoglyph_quicksort', title: 'Call the MCP tool algoglyph_quicksort on #/mcp' },
      { kind: 'docs', label: 'Docs', href: '#/ide/quicksort?file=algorithms%2Fquicksort%2FREADME.md', title: 'Read algorithms/quicksort/README.md, rendered' },
      { kind: 'ide', label: 'Code', href: '#/ide/quicksort', title: 'Open the plate\'s sources in the IDE' },
    ]);
  });

  it('links the paper of a plate that has one', () => {
    const paper = codeDocsBar('quicksort', { ...facts, papers: ['quicksort'] }).filter((l) => l.kind === 'paper');
    expect(paper).toEqual([{ kind: 'paper', label: 'Paper', href: './papers/quicksort/', title: expect.stringContaining('theorems') }]);
    expect(codeDocsBar('dijkstra', { ...facts, papers: ['quicksort'] }).map((l) => l.kind)).not.toContain('paper');
  });

  it('names each tool when several cover a plate, and its catalogue entry when it has no README', () => {
    const bar = codeDocsBar('dijkstra', facts);
    expect(bar.map((l) => l.label)).toEqual(['MCP: algoglyph_graph_dijkstra', 'MCP: algoglyph_dijkstra', 'Docs', 'Code']);
    expect(bar[2].href).toBe(ideHref('dijkstra', 'catalogue/entries/dijkstra.md'));
    expect(docsFile('dijkstra', facts)).toBe('catalogue/entries/dijkstra.md');
  });

  it('says plainly that no tool covers a plate, as a statement and not a link', () => {
    const [none] = codeDocsBar('mandelbrot', facts);
    expect(none).toEqual({ kind: 'mcp-none', label: NO_TOOL, href: '', title: expect.stringContaining('No MCP tool') });
    expect(NO_TOOL).toBe('Not callable via MCP yet');
  });

  it('links a comparison lab\'s tool with the same component, or states the reason it has none', () => {
    const withLabs = { ...facts, labs: { tools: { sorting: ['algoglyph_lab_sorting'] }, reasons: { 'shapes-lab': 'TypeScript only: quickhull.' } } };
    expect(labBar('sorting', withLabs)).toEqual([
      { kind: 'mcp', label: 'MCP tool', href: '#/mcp?tool=algoglyph_lab_sorting', title: 'Call the MCP tool algoglyph_lab_sorting on #/mcp' }]);
    expect(labBar('shapes-lab', withLabs)).toEqual([{ kind: 'mcp-none', label: NO_TOOL, href: '', title: 'TypeScript only: quickhull.' }]);
    expect(labBar('shapes-lab', facts)[0].title).toBe('No MCP tool runs this lab yet');
  });

  it('encodes what it puts in a route', () => {
    expect(toolHref('a b')).toBe('#/mcp?tool=a%20b');
    expect(ideHref('x/y')).toBe('#/ide/x%2Fy');
  });
});

const names = nameIndex({
  entries: [{ id: 'quicksort', title: 'Quicksort', summary: 'Sort by partitioning' }, { id: 'binary-heap', title: 'Heap' }, { id: 'heapsort', title: 'Heapsort' }],
  tools: ['algoglyph_graph_dijkstra'],
  adrs: [{ n: '0019', title: 'Code and docs', path: '.ai/repo/adrs/0019-x.md' }],
  rules: [{ id: 'project.plate-code-and-docs', title: 'Bar', path: '.ai/repo/rules/project/p.v1.md' }],
});

describe('the names that have a page', () => {
  it('indexes plates, tools and their capability ids, ADRs and rules', () => {
    expect(names.map((n) => [n.text, n.kind])).toEqual([
      ['Quicksort', 'plate'], ['Heap', 'plate'], ['Heapsort', 'plate'],
      ['algoglyph_graph_dijkstra', 'tool'], ['algoglyph.graph.dijkstra', 'tool'],
      ['ADR 0019', 'adr'], ['project.plate-code-and-docs', 'rule'],
    ]);
    expect(names[0]).toMatchObject({ href: '#/p/quicksort', title: 'Sort by partitioning' });
    expect(names[1].title).toBe('Heap');
    expect(names[5].href).toBe('./docs/adr/0019/');
  });

  it('links the first whole-word occurrence of each name, longest first, never the page itself', () => {
    const l = linker(names, { self: '#/p/quicksort', ids: ['quicksort', 'binary-heap'] });
    const html = l.text('Quicksort beats Heapsort; Heapsort and Heap differ (ADR 0019). Heaps <no>.');
    expect(html).not.toContain('#/p/quicksort');
    expect(html.match(/#\/p\/heapsort/g)).toHaveLength(1);
    expect(html).toContain('<a href="#/p/binary-heap" title="Heap" data-name-link="plate">Heap</a> differ');
    expect(html).toContain('<a href="./docs/adr/0019/"');
    expect(html).toContain('Heaps &lt;no&gt;.');
    expect(linker([]).text('<a>')).toBe('&lt;a&gt;');
    // a Czech letter is part of a word, and a shorter name inside the page's own is not linked
    expect(linker(names).text('Heapář, řHeap')).toBe('Heapář, řHeap');
    const own = nameIndex({ entries: [{ id: 'bst-search-insert', title: 'Binary search tree' }, { id: 'binary-search', title: 'Binary search' }], tools: ['algoglyph_bst'], adrs: [], rules: [] });
    expect(linker(own, { self: '#/p/bst-search-insert' }).text('Binary search tree')).toBe('Binary search tree');
    expect(linker(own, { self: toolHref('algoglyph_bst') }).code('algoglyph_bst')).toBeNull();
  });

  it('links a code span that is exactly a tool, a rule or a plate id', () => {
    const l = linker(names, { self: '#/p/quicksort', ids: ['quicksort', 'binary-heap'] });
    expect(l.code('algoglyph.graph.dijkstra')?.href).toBe('#/mcp?tool=algoglyph_graph_dijkstra');
    expect(l.code('binary-heap')).toEqual({ text: 'binary-heap', href: '#/p/binary-heap', title: 'The plate binary-heap', kind: 'plate' });
    expect(l.code('quicksort')).toBeNull();
    expect(l.code('Heapsort')).toBeNull();
    expect(l.code('nothing')).toBeNull();
  });

  it('writes an anchor that opens a new tab only when it leaves the site', () => {
    expect(anchor({ href: '#/p/quicksort', title: 'a "x"', kind: 'plate' }, 'X')).toBe('<a href="#/p/quicksort" title="a &quot;x&quot;" data-name-link="plate">X</a>');
    expect(anchor({ href: 'https://e.org', title: 't', kind: 'adr' }, 'E')).toContain('target="_blank"');
  });

  it('resolves a document\'s own links: the site to its routes, relative files to GitHub', () => {
    expect(resolveDocLink(`${SITE}#/p/binary-heap`, 'a/b.md')).toEqual({ href: '#/p/binary-heap', external: false });
    expect(resolveDocLink(`${SITE}mcp`, 'a/b.md')).toEqual({ href: '#/mcp', external: false });
    // a page that is a file of the site is opened, not looked up as a screen of the app
    for (const page of ['docs/adr/0019/', 'docs/architecture/#offline', 'papers/heapsort/', 'blog/']) expect(resolveDocLink(`${SITE}${page}`, 'a/b.md')).toEqual({ href: `./${page}`, external: false });
    for (const file of ['cs/docs/', 'api/index.json', 'llms.txt']) expect(resolveDocLink(`${SITE}${file}`, 'a/b.md')).toEqual({ href: `${SITE}${file}`, external: false });
    expect(resolveDocLink('https://e.org/x', 'a/b.md')).toEqual({ href: 'https://e.org/x', external: true });
    expect(resolveDocLink('mailto:x@y', 'a/b.md')).toEqual({ href: 'mailto:x@y', external: false });
    expect(resolveDocLink('#run-it', 'a/b.md')).toEqual({ href: '#run-it', external: false });
    expect(resolveDocLink('../c/./d.rhai', 'algorithms/q/README.md')).toEqual({ href: `${REPO}algorithms/c/d.rhai`, external: true });
  });
});

describe('Markdown, rendered', () => {
  const doc = [
    '---', 'title: Quicksort', '---',
    '# Quicksort', '', 'Uses Heap and `binary-heap` and `algoglyph.graph.dijkstra`; see [the plate](https://korczis.github.io/algoglyph/#/p/binary-heap), [rhai](algorithm.rhai "the script").',
    '', '## Run it', '', '```rhai', 'fn run(i) { i }', '```', '', '## Run it', '', '<script>alert(1)</script>', '',
    '| a | b |', '|:--|--:|', '| `x` | **y** |', '', 'Escaped \\*star\\*.', '',
    '```', 'plain <b>', '```',
  ].join('\n');
  const l = linker(names, { self: '#/p/quicksort', ids: ['binary-heap'] });
  const r = renderMarkdown(doc, { path: 'algorithms/quicksort/README.md', linker: l, anchorHref: (id) => `#/ide/quicksort?h=${id}` });

  it('keeps the front matter apart and records each heading with a unique id', () => {
    expect(r.front).toBe('title: Quicksort');
    expect(r.headings).toEqual([
      { depth: 1, text: 'Quicksort', id: 'quicksort' }, { depth: 2, text: 'Run it', id: 'run-it' }, { depth: 2, text: 'Run it', id: 'run-it-1' },
    ]);
    expect(r.html).toContain('<h2 id="run-it-1" data-heading="run-it-1">Run it <a class="ag-anchor" href="#/ide/quicksort?h=run-it-1"');
  });

  it('highlights code blocks with the editor\'s grammars and escapes raw HTML', () => {
    // each fence is the terminal shell's block (src/ui/shell-model.ts), highlighted, one span a line
    expect(r.html).toContain('<pre class="ag-shell-code" tabindex="0" data-code-lang="rhai" data-shell-numbers><code><span class="ag-shell-line"><span class="tok-keyword">fn</span>');
    expect(r.html).toContain('data-code-lang="text" data-shell-numbers><code><span class="ag-shell-line">plain &lt;b&gt;');
    expect(r.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(r.html).not.toContain('<script>');
  });

  it('links names, code spans and the document\'s own links', () => {
    expect(r.html).toContain('data-name-link="plate">Heap</a>');
    expect(r.html).toContain('<a href="#/p/binary-heap" title="The plate binary-heap" data-name-link="plate"><code>binary-heap</code></a>');
    expect(r.html).toContain('data-name-link="tool"><code>algoglyph.graph.dijkstra</code></a>');
    expect(r.html).toContain('<a href="#/p/binary-heap" data-doc-link>the plate</a>');
    expect(r.html).toContain(`<a href="${REPO}algorithms/quicksort/algorithm.rhai" title="the script" target="_blank" rel="noopener" data-doc-link>rhai</a>`);
  });

  it('leaves the text of a link the author\'s own: no name in it is linked again', () => {
    const md = '[Heapsort on Wikipedia](https://en.wikipedia.org/wiki/Heapsort) and [`binary-heap`](x.md), then Heapsort and `binary-heap`.';
    const { html } = renderMarkdown(md, { path: 'a.md', linker: linker(names, { ids: ['binary-heap'] }) });
    expect(html).toContain('<a href="https://en.wikipedia.org/wiki/Heapsort" target="_blank" rel="noopener" data-doc-link>Heapsort on Wikipedia</a>');
    expect(html).toContain(`<a href="${REPO}x.md" target="_blank" rel="noopener" data-doc-link><code>binary-heap</code></a>`);
    // the first mention outside a link still leads to the page
    expect(html).toContain('then <a href="#/p/heapsort"');
    expect(html).toContain('<a href="#/p/binary-heap" title="The plate binary-heap" data-name-link="plate"><code>binary-heap</code></a>.');
  });

  it('shows a code span as it was written, an entity included, and never as markup', () => {
    const code = (md: string) => renderMarkdown(md, { path: 'a.md', linker: linker(names) }).html;
    expect(code('`&lt;b&gt;`')).toBe('<p><code>&amp;lt;b&amp;gt;</code></p>\n');
    expect(code('`<b>`')).toBe('<p><code>&lt;b&gt;</code></p>\n');
    expect(code('`&amp;lt;img src=x onerror=y&amp;gt; "q"`')).toBe('<p><code>&amp;amp;lt;img src=x onerror=y&amp;amp;gt; &quot;q&quot;</code></p>\n');
  });

  it('reads no front matter in a part of a document', () => {
    const md = '---\n\nIntro text\n\n---\n\nmore';
    const part = renderMarkdown(md, { path: '', fragment: true });
    expect(part.front).toBeNull();
    expect(part.html).toBe('<hr>\n<p>Intro text</p>\n<hr>\n<p>more</p>\n');
    expect(renderMarkdown(md, { path: '' }).front).toBe('\nIntro text\n');
  });

  it('wraps a table so it scrolls on its own, with its alignment, and keeps escapes literal', () => {
    expect(r.html).toContain('<div class="ag-table" tabindex="0"><table><thead><tr><th style="text-align:left">a</th><th style="text-align:right">b</th>');
    expect(r.html).toContain('<td style="text-align:left"><code>x</code></td><td style="text-align:right"><strong>y</strong></td>');
    expect(r.html).toContain('Escaped *star*.');
  });

  it('renders without a linker or anchors, and a document without front matter', () => {
    const plain = renderMarkdown('# A\n\nB & C', { path: 'x.md' });
    expect(plain.front).toBeNull();
    expect(plain.html).toBe('<h1 id="a" data-heading="a">A</h1>\n<p>B &amp; C</p>\n');
  });

  it('slugs headings and splits front matter', () => {
    const s = slugger();
    expect([s('Héllo, World!'), s('Héllo, World!'), s('!!!')]).toEqual(['hello-world', 'hello-world-1', 'section']);
    expect(splitFront('---\r\na: 1\r\n---\r\nbody')).toEqual({ front: 'a: 1', body: 'body' });
    expect(splitFront('no front')).toEqual({ front: null, body: 'no front' });
  });
});

describe('Mermaid diagrams and derived figures (korczis/algoglyph#55)', () => {
  it('turns a mermaid fence into a figure waiting to be drawn, its source kept as the shell\'s block', () => {
    const r = renderMarkdown('# A\n\n```mermaid\nflowchart LR\n  a["x & <y>"] --> b\n```\n', { path: 'x.md' });
    expect(r.html).toContain('<figure class="ag-mermaid" data-mermaid="pending" data-mermaid-source="flowchart LR\n  a[&quot;x &amp; &lt;y&gt;&quot;] --&gt; b">');
    expect(r.html).toContain('<span class="ag-shell-label">Mermaid</span>');
    expect(r.html).not.toContain('data-code-lang="text" data-shell-numbers><code><span class="ag-shell-line">flowchart LR</span>\n</code>');
    // any other fence is still a highlighted block
    expect(renderMarkdown('```Mermaid-js\nx\n```', { path: 'x.md' }).html).toContain('data-mermaid="pending"');
    expect(renderMarkdown('```mermaids\nx\n```', { path: 'x.md' }).html).not.toContain('data-mermaid');
  });

  it('writes a figure\'s links and caption, escaped', () => {
    const html = diagramHtml('flowchart LR\n  n0', { label: 'Derived', links: { n0: '#/p/heapsort' }, caption: 'A & "B"' });
    expect(html).toContain('data-mermaid-links="{&quot;n0&quot;:&quot;#/p/heapsort&quot;}"');
    expect(html).toContain('<span class="ag-shell-label">Derived</span>');
    expect(html).toContain('<figcaption class="ag-mermaid-caption">A &amp; &quot;B&quot;</figcaption></figure>');
    expect(diagramHtml('x')).not.toContain('data-mermaid-links');
  });

  it('renders a document from anyone without its script, its foreign links or its images', () => {
    const md = '### A [b](javascript:alert(1))\n\n[c](../x.md) [d](#/p/quicksort) [e](https://example.org/) <img src=x onerror=y>\n\n![a "pixel"](https://example.org/p.png)\n';
    const { html, headings } = renderMarkdown(md, { path: '', untrusted: true, idPrefix: 'prose-1-' });
    expect(headings[0].id).toBe('prose-1-a-b');
    expect([...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])).toEqual(['#/p/quicksort', 'https://example.org/']);
    expect(html).not.toMatch(/<img|javascript:/);
    expect(html).toContain('a &quot;pixel&quot;');
    expect(html).toContain('&lt;img src=x onerror=y&gt;');
    // the repository's own documents keep theirs
    const own = renderMarkdown('![a](p.png "t") ![b](q.png) [c](x.md)', { path: 'docs/y.md' }).html;
    expect(own).toContain('<img src="p.png" alt="a" title="t">');
    expect(own).toContain('<img src="q.png" alt="b">');
    expect(own).toContain('href="./docs/x/"');
  });

  it('derives a plate\'s relations as a flowchart, each related plate a node linked to its page', () => {
    const d = relationsDiagram({ id: 'quicksort', title: 'Quick "sort" #1' }, [
      { to: 'heapsort', relation: 'compared with', title: 'Heapsort' },
      { to: 'mergesort-top-down', relation: 'variant of', title: 'Merge sort' },
    ]);
    expect(d.src).toBe([
      'flowchart LR', '  p0["Quick #34;sort#34; #35;1"]',
      '  p0 -->|"compared with"| n0["Heapsort"]', '  p0 -->|"variant of"| n1["Merge sort"]',
    ].join('\n'));
    expect(d.links).toEqual({ n0: '#/p/heapsort', n1: '#/p/mergesort-top-down' });
    expect(relationsDiagram({ id: 'a', title: 'A' }, [])).toEqual({ src: 'flowchart LR\n  p0["A"]', links: {} });
  });

  it('gives the browser gate\'s document judge the IDE\'s own names', () => {
    const src = {
      entries: [{ id: 'quicksort', title: 'Quicksort' }, { id: 'x', title: 'X' }],
      tools: ['algoglyph_quicksort'],
      adrs: [{ n: '0019', title: 'Code and docs', path: '.ai/repo/adrs/0019-x.md' }],
      rules: [{ id: 'project.plate-code-and-docs', title: 'Bar', path: '.ai/repo/rules/project/plate-code-and-docs.v1.md' }],
    };
    const ide = nameIndex(src).filter((n) => n.text.length > 1).map((n) => ({ text: n.text, href: n.href, ...(n.kind === 'tool' || n.kind === 'rule' ? { code: true } : {}) }));
    expect(docNames(src)).toEqual(ide);
    // every check of the judge has its planted page, so none goes unproven
    expect([...new Set(PLANTED.map((t) => t.check))].sort()).toEqual(['diagram', 'formula', 'raw-markdown', 'unlinked-name']);
  });
});
