// Markdown, rendered (ADR 0019; korczis/algoglyph#55): one renderer (marked) for every document the site
// shows a reader — a plate's docs in the IDE and in the terminal shell — with each code block the
// shell's own block (src/ui/shell-model.ts codeBlockHtml, ADR 0024), highlighted by the IDE's
// grammars (src/ide/languages.ts), headings with anchors, front matter shown as YAML, links into
// the site followed inside the page, relative links opened on GitHub, raw HTML shown as text, and
// every name that has a page linked (src/ide/links.ts), and each Mermaid fence a diagram that
// src/ide/diagrams.ts draws (its source kept as the shell's block until it is drawn), as is each
// derived figure (a plate's relations, relationsDiagram). Pure: test/ide-links.test.ts.
import { Marked, type Tokens } from 'marked';
import { codeBlockHtml } from '../ui/shell-model';
import { LANG } from '../core/base';
import { formulas } from '../ui/formula';
import { markAlone } from './alone';
import { escapeHtml, fenceLang } from './languages';
import { anchor, resolveDocLink, type Linker } from './links';

/** For what teaches the renderer a block of its own (src/ui/formula.ts). */
export type { MarkedExtension, Tokens } from 'marked';

export interface Heading { depth: number; text: string; id: string }

export interface Rendered {
  html: string;
  headings: Heading[];
  /** The YAML front matter, when the document opens with one. */
  front: string | null;
}

export interface RenderOptions {
  /** The document's repository path: relative links resolve against it. */
  path: string;
  linker?: Linker;
  /** Where a heading's anchor leads (the IDE's route with the heading), by the heading's id. */
  anchorHref?: (id: string) => string;
  /**
   * The document may come from anyone (an imported livebook): a link leads only to http(s) or to a
   * route of this site, and an image is its alternative text, since fetching it would tell its host
   * who reads.
   */
  untrusted?: boolean;
  /** The text is a part of a document (a livebook's prose): a rule it opens with is a rule, not front matter. */
  fragment?: boolean;
  /** What every heading's id starts with, where a page shows several documents. */
  idPrefix?: string;
  /** The language of the page around the document: its blocks' Copy is said in it. */
  ui?: 'en' | 'cs';
  /** A formula as MathML, where the page is written by the build, which has the typesetter. */
  typeset?: (tex: string) => string | null;
}

/** A heading's id: lower case, words joined by dashes, unique within the document. */
export function slugger(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text) => {
    const base = text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-') || 'section';
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  };
}

/** The front matter and the body of a document. */
export function splitFront(md: string): { front: string | null; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(md);
  return m ? { front: m[1], body: md.slice(m[0].length) } : { front: null, body: md };
}

const plain = (tokens: readonly Tokens.Generic[] | undefined): string => (tokens ?? [])
  .map((t) => ('tokens' in t && t.tokens ? plain(t.tokens as Tokens.Generic[]) : (t as { text?: string }).text ?? '')).join('');

/** A Markdown document as HTML, its headings and its front matter. */
export function renderMarkdown(md: string, opts: RenderOptions): Rendered {
  const { front, body } = opts.fragment ? { front: null, body: md } : splitFront(md);
  const headings: Heading[] = [];
  const slug = slugger();
  // the text of a link is the author's link: a name in it is not linked again
  let inLink = false;
  const marked = new Marked({ gfm: true, async: false });
  marked.use({
    renderer: {
      heading(this: { parser: { parseInline(t: unknown[]): string } }, { tokens, depth }: Tokens.Heading) {
        const text = plain(tokens as Tokens.Generic[]);
        const id = `${opts.idPrefix ?? ''}${slug(text)}`;
        headings.push({ depth, text, id });
        const link = opts.anchorHref
          ? ` <a class="ag-anchor" href="${escapeHtml(opts.anchorHref(id))}" data-heading-link="${id}" aria-label="Link to ${escapeHtml(text)}">#</a>` : '';
        return `<h${depth} id="${id}" data-heading="${id}">${this.parser.parseInline(tokens)}${link}</h${depth}>\n`;
      },
      code({ text, lang }: Tokens.Code) {
        return /^mermaid\b/i.test((lang ?? '').trim()) ? diagramHtml(text, { ui: opts.ui }) : codeBlockHtml(text, fenceLang(lang ?? ''), { ui: opts.ui });
      },
      codespan({ text }: Tokens.Codespan) {
        // marked hands the span over as written: an entity in code is text
        const n = inLink ? null : opts.linker?.code(text);
        const code = `<code>${escapeHtml(text)}</code>`;
        return n ? anchor(n, code) : code;
      },
      link(this: { parser: { parseInline(t: unknown[]): string } }, { href, title, tokens }: Tokens.Link) {
        if (opts.untrusted && !/^(https?:\/\/|#\/)/i.test(href)) return this.parser.parseInline(tokens);
        const to = resolveDocLink(href, opts.path);
        const t = title ? ` title="${escapeHtml(title)}"` : '';
        const ext = to.external ? ' target="_blank" rel="noopener"' : '';
        inLink = true;
        const inner = this.parser.parseInline(tokens);
        inLink = false;
        return `<a href="${escapeHtml(to.href)}"${t}${ext} data-doc-link>${inner}</a>`;
      },
      image({ href, title, text }: Tokens.Image) {
        // marked's own image, except that no address in a document from anyone is fetched
        return opts.untrusted ? escapeHtml(text)
          : `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${title ? ` title="${escapeHtml(title)}"` : ''}>`;
      },
      text(this: { parser: { parseInline(t: unknown[]): string } }, token: Tokens.Text | Tokens.Escape) {
        if ('tokens' in token && token.tokens) return this.parser.parseInline(token.tokens);
        if (token.type === 'escape' || ('escaped' in token && token.escaped)) return escapeHtml(token.text);
        return opts.linker && !inLink ? opts.linker.text(token.text) : escapeHtml(token.text);
      },
      html({ text }: Tokens.HTML | Tokens.Tag) {
        // a comment is a note to the tools (a derived region's markers, ADR 0021), not text
        if (/^\s*<!--[\s\S]*?-->\s*$/.test(text)) return '';
        return escapeHtml(text);
      },
      table(this: { parser: { parseInline(t: unknown[]): string } }, token: Tokens.Table) {
        const cell = (c: Tokens.TableCell, tag: 'th' | 'td') => {
          const align = c.align ? ` style="text-align:${c.align}"` : '';
          return `<${tag}${align}>${this.parser.parseInline(c.tokens)}</${tag}>`;
        };
        const head = `<tr>${token.header.map((c) => cell(c, 'th')).join('')}</tr>`;
        const rows = token.rows.map((r) => `<tr>${r.map((c) => cell(c, 'td')).join('')}</tr>`).join('');
        return `<div class="ag-table" tabindex="0"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>\n`;
      },
    },
  });
  // the app loads no typesetter: src/ide/figures.ts puts in what the build typeset
  marked.use(formulas({ count: { n: 0 }, typeset: opts.typeset ?? (() => null), idPrefix: opts.idPrefix, lang: opts.ui ?? LANG, href: opts.anchorHref ?? null }));
  const html = markAlone(marked.parse(body) as string);
  return { html, headings, front };
}

/**
 * A Mermaid diagram's figure, waiting for src/ide/diagrams.ts to draw it: its source in
 * `data-mermaid-source` and, until it is drawn (or when it does not parse), shown as the shell's
 * block; `links` maps a node's id to the page it leads to.
 */
export function diagramHtml(src: string, opts: { label?: string; links?: Record<string, string>; caption?: string; ui?: 'en' | 'cs' } = {}): string {
  const links = opts.links ? ` data-mermaid-links="${escapeHtml(JSON.stringify(opts.links))}"` : '';
  const caption = opts.caption ? `<figcaption class="ag-mermaid-caption">${escapeHtml(opts.caption)}</figcaption>` : '';
  return `<figure class="ag-mermaid" data-mermaid="pending" data-mermaid-source="${escapeHtml(src)}"${links}>`
    + `${codeBlockHtml(src, 'text', { label: opts.label ?? 'Mermaid', ui: opts.ui })}${caption}</figure>\n`;
}

/** One of a plate's typed relations (catalogue `links`): the relation, and the plate it leads to. */
export interface Relation { to: string; relation: string; title: string }

/** A label inside Mermaid's quotes: its quote and its entity sign written as Mermaid's entity codes. */
const label = (s: string) => `"${s.replace(/[#"]/g, (c) => `#${c.charCodeAt(0)};`)}"`;

/**
 * A derived figure: a plate and its typed relations as a Mermaid flowchart, each related plate a
 * node that leads to its page (`links`), each edge named by its relation.
 */
export function relationsDiagram(self: { id: string; title: string }, rels: readonly Relation[]): { src: string; links: Record<string, string> } {
  const links: Record<string, string> = {};
  const lines = ['flowchart LR', `  p0[${label(self.title)}]`];
  rels.forEach((r, i) => {
    lines.push(`  p0 -->|${label(r.relation)}| n${i}[${label(r.title)}]`);
    links[`n${i}`] = `#/p/${r.to}`;
  });
  return { src: lines.join('\n'), links };
}
