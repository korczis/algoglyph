// Mermaid diagrams, drawn (ADR 0019; korczis/algoglyph#55): every figure the Markdown renderer
// (src/ide/markdown.ts diagramHtml) left waiting is drawn by Mermaid, loaded only when a document
// has one, in the page's theme, with `securityLevel: 'strict'` (a label is text, a click runs
// nothing); a node the figure links (a derived figure's related plate) becomes a link to its page.
// A diagram that does not parse, or that Mermaid cannot draw, stays its source, in the shell's block,
// and says so. No diagram loads a file of another host: the page's Content-Security-Policy
// (index.html) refuses it, however the source spells it (scripts/lib/audit-book.mjs auditReach). The
// browser gate's ide section (scripts/lib/audit-docs.mjs) refuses a figure left undrawn.
type Mermaid = typeof import('mermaid').default;

const SVG_NS = 'http://www.w3.org/2000/svg';
let lib: Promise<Mermaid> | null = null;
let seq = 0;
/** One pass at a time: the theme is Mermaid's one setting, and a pass asked for meanwhile sees its own. */
let queue: Promise<void> = Promise.resolve();

/**
 * Draw every waiting Mermaid figure under `root`, and draw again each one drawn in the other theme
 * (the page's `dark` class decides).
 */
export function renderDiagrams(root: ParentNode): Promise<void> {
  queue = queue.then(() => draw(root));
  return queue;
}

/** Mermaid's own grey behind an edge's words leaves them under 4.5:1 in the dark theme (WCAG 1.4.3). */
const DARK = { edgeLabelBackground: '#374151' };

async function draw(root: ParentNode): Promise<void> {
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'default';
  const figs = [...root.querySelectorAll<HTMLElement>(`[data-mermaid="pending"], [data-mermaid="drawn"]:not([data-mermaid-theme="${theme}"])`)];
  if (!figs.length) return;
  for (const f of figs) f.dataset.mermaid = 'drawing';
  const mermaid = await (lib ??= import('mermaid').then((m) => m.default)).catch(() => null);
  if (!mermaid) {
    // not loaded (offline, or an older build's page): the sources stay, and the next pass asks again
    lib = null;
    for (const f of figs) f.dataset.mermaid = 'pending';
    return;
  }
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true, theme, themeVariables: theme === 'dark' ? DARK : {} });
  for (const fig of figs) {
    const src = fig.dataset.mermaidSource ?? '';
    let svg: string;
    try {
      if (!(await mermaid.parse(src, { suppressErrors: true }))) { undrawn(fig, 'unparsed', 'does not parse'); continue; }
      ({ svg } = await mermaid.render(`ag-mermaid-${++seq}`, laidOut(src, fig.clientWidth)));
    } catch {
      undrawn(fig, 'failed', 'cannot be drawn');
      continue;
    }
    const caption = fig.querySelector('figcaption.ag-mermaid-caption');
    fig.innerHTML = scrolled(svg);
    if (caption) fig.append(caption);
    linkNodes(fig, JSON.parse(fig.dataset.mermaidLinks ?? '{}') as Record<string, string>);
    fig.dataset.mermaidTheme = theme;
    fig.dataset.mermaid = 'drawn';
  }
}

/** Below this width a flow from left to right is laid out from top to bottom: its boxes keep their size. */
const NARROW = 640;
/** The source as it is laid out in `width` px (0 or nothing: not shown yet, so as it is written). */
export const laidOut = (src: string, width?: number): string => (width && width < NARROW ? src.replace(/^(\s*(?:flowchart|graph)[ \t]+)(?:LR|RL)\b/m, '$1TB') : src);

/** A drawing in its own sideways scroll, which knows how wide it was drawn: it shrinks to its column only as far as its words stay readable (app.css .ag-diagram). */
export function scrolled(svg: string): string {
  const wide = /\bviewBox="[-\d.]+ [-\d.]+ ([\d.]+) /.exec(svg)?.[1];
  return wide ? `<div class="ag-diagram" tabindex="0" style="--drawn: ${wide}px">${svg}</div>` : svg;
}

/** A diagram that is not drawn: its source stays, and the figure says why. */
function undrawn(fig: HTMLElement, state: 'unparsed' | 'failed', why: string): void {
  fig.dataset.mermaid = state;
  const note = document.createElement('p');
  note.className = 'text-xs text-red-700 dark:text-red-400';
  note.setAttribute('role', 'note');
  note.textContent = `This Mermaid diagram ${why}, so it is shown as its source.`;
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
