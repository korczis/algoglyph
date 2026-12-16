// Mermaid diagrams, drawn (ADR 0019; korczis/algoglyph#55): every figure the Markdown renderer
// (src/ide/markdown.ts diagramHtml) left waiting is drawn by Mermaid, loaded only when a document
// has one, in the page's theme, with `securityLevel: 'strict'` (a label is text, a click runs
// nothing); a node the figure links (a derived figure's related plate) becomes a link to its page.
// A diagram that does not parse stays its source, in the shell's block, and says so. The browser
// gate's ide section (scripts/lib/audit-docs.mjs) refuses a figure left undrawn.
type Mermaid = typeof import('mermaid').default;

const SVG_NS = 'http://www.w3.org/2000/svg';
let lib: Promise<Mermaid> | null = null;
let seq = 0;

/**
 * Draw every waiting Mermaid figure under `root`, and draw again each one drawn in the other theme
 * (the page's `dark` class decides).
 */
export async function renderDiagrams(root: ParentNode): Promise<void> {
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'default';
  const figs = [...root.querySelectorAll<HTMLElement>(`[data-mermaid="pending"], [data-mermaid="drawn"]:not([data-mermaid-theme="${theme}"])`)];
  if (!figs.length) return;
  for (const f of figs) f.dataset.mermaid = 'drawing';
  const mermaid = await (lib ??= import('mermaid').then((m) => m.default));
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme });
  for (const fig of figs) {
    const src = fig.dataset.mermaidSource ?? '';
    if (!(await mermaid.parse(src, { suppressErrors: true }))) { unparsed(fig); continue; }
    const { svg } = await mermaid.render(`ag-mermaid-${++seq}`, src);
    const caption = fig.querySelector('figcaption.ag-mermaid-caption');
    fig.innerHTML = svg;
    if (caption) fig.append(caption);
    linkNodes(fig, JSON.parse(fig.dataset.mermaidLinks ?? '{}') as Record<string, string>);
    fig.dataset.mermaidTheme = theme;
    fig.dataset.mermaid = 'drawn';
  }
}

/** A diagram that does not parse: its source stays, and the figure says why it is not drawn. */
function unparsed(fig: HTMLElement): void {
  fig.dataset.mermaid = 'unparsed';
  const note = document.createElement('p');
  note.className = 'text-xs text-red-700 dark:text-red-400';
  note.setAttribute('role', 'note');
  note.textContent = 'This Mermaid diagram does not parse, so it is shown as its source.';
  fig.append(note);
}

/** Each node the figure links, wrapped in an SVG link to its page. */
function linkNodes(fig: HTMLElement, links: Record<string, string>): void {
  for (const [id, href] of Object.entries(links)) {
    // a flowchart node is <g class="node" id="<svg id>-flowchart-<node id>-<n>">
    const re = new RegExp(`-flowchart-${id.replace(/[^\w]/g, '\\$&')}-\\d+$`);
    const node = [...fig.querySelectorAll<SVGGElement>('g.node')].find((g) => re.test(g.id));
    if (!node) continue;
    const a = document.createElementNS(SVG_NS, 'a');
    a.setAttribute('href', href);
    a.setAttribute('data-name-link', 'plate');
    a.setAttribute('aria-label', node.textContent?.trim() || href);
    node.replaceWith(a);
    a.append(node);
  }
}
