// Where each name leads (ADR 0019; korczis/algoglyph#55): a plate's code-and-docs bar (its MCP tool, its
// rendered docs, its IDE) and the links a rendered document gets for every name that has a page
// (a plate by its title or id, an MCP tool by its name or capability id, an ADR by its number, a
// project rule by its id). Every target is derived from the catalogue, the build's code-and-docs
// facts (virtual:code-docs, scripts/lib/vite-sources.mjs) and the names file
// (sources/names.json); nothing is listed here. Pure: test/ide-links.test.ts passes fixtures.
import { escapeHtml } from './languages';
import { recordHref } from './records';

/** The repository on GitHub, where a document's relative link to a file without a page opens. */
export const REPO = 'https://github.com/korczis/algoglyph/blob/main/';
/** The published site: a link into it is followed inside the page (its hash route). */
export const SITE = 'https://korczis.github.io/algoglyph/';

/** What the build knows of each plate before any fetch (virtual:code-docs). */
export interface CodeDocsFacts {
  /** The MCP tools covering a plate, by plate id; a plate no tool covers is absent. */
  tools: Record<string, string[]>;
  /** A plate's docs file when it is not its catalogue entry (the README of its Rhai package). */
  docs: Record<string, string>;
  /** A plate's Rhai package, when one computes it: the plate page's "try it" shell (ADR 0024). */
  rhai?: Record<string, string>;
  /** The plates with a paper (ADR 0041): the page papers/<id>/ of the build. */
  papers?: readonly string[];
  /** The MCP tool of each comparison lab one runs, and the written reason of each lab without one (ADR 0038). */
  labs?: { tools: Record<string, string[]>; reasons: Record<string, string> };
}

export interface BarLink {
  /** `mcp-none`: no tool covers the plate yet, said plainly and linked nowhere. */
  kind: 'mcp' | 'mcp-none' | 'paper' | 'docs' | 'ide';
  label: string;
  /** '' for `mcp-none`, which is a statement, not a link. */
  href: string;
  title: string;
}

/** What a plate no MCP tool covers says instead of a link: the gap is shown, never hidden. */
export const NO_TOOL = 'Not callable via MCP yet';

/** The file a plate's Docs link renders: its package README, else its catalogue entry. */
export const docsFile = (id: string, facts: CodeDocsFacts): string => facts.docs[id] ?? `catalogue/entries/${id}.md`;

/** The IDE's route for a plate, optionally opened on one file. */
export function ideHref(id: string, file?: string): string {
  return `#/ide/${encodeURIComponent(id)}${file ? `?file=${encodeURIComponent(file)}` : ''}`;
}

/** A contracted algorithm's paper, a static page of the build. */
export const paperHref = (id: string): string => `./papers/${encodeURIComponent(id)}/`;

/** The #/mcp page opened on one tool (src/mcp-routes/page.ts reads `tool`). */
export const toolHref = (name: string): string => `#/mcp?tool=${encodeURIComponent(name)}`;

const mcpLinks = (tools: readonly string[]): BarLink[] => tools.map((t) => ({
  kind: 'mcp', label: tools.length > 1 ? `MCP: ${t}` : 'MCP tool', href: toolHref(t), title: `Call the MCP tool ${t} on #/mcp`,
}));

/**
 * A live plate's bar: one MCP link per tool that covers it (or the plain statement that none
 * does yet), its docs and its IDE.
 */
export function codeDocsBar(id: string, facts: CodeDocsFacts): BarLink[] {
  const tools = facts.tools[id] ?? [];
  const docs = docsFile(id, facts);
  const mcp: BarLink[] = tools.length
    ? mcpLinks(tools)
    : [{ kind: 'mcp-none', label: NO_TOOL, href: '', title: 'No MCP tool computes this plate yet: it can be seen and run here, not called' }];
  return [
    ...mcp,
    ...(facts.papers?.includes(id) ? [{ kind: 'paper' as const, label: 'Paper', href: paperHref(id), title: 'Read its paper: definitions, theorems with their Lean statements, evaluation and references' }] : []),
    { kind: 'docs', label: 'Docs', href: ideHref(id, docs), title: `Read ${docs}, rendered` },
    { kind: 'ide', label: 'Code', href: ideHref(id), title: 'Open the plate\'s sources in the IDE' },
  ];
}

/** A comparison lab's bar: its MCP tool, or the plain statement that none runs it, with the reason. */
export function labBar(id: string, facts: CodeDocsFacts): BarLink[] {
  const tools = facts.labs?.tools[id] ?? [];
  return tools.length ? mcpLinks(tools)
    : [{ kind: 'mcp-none', label: NO_TOOL, href: '', title: facts.labs?.reasons[id] ?? 'No MCP tool runs this lab yet' }];
}

export interface Name {
  text: string;
  href: string;
  title: string;
  kind: 'plate' | 'tool' | 'adr' | 'rule';
}

export interface NameSources {
  entries: readonly { id: string; title: string; summary?: string }[];
  /** MCP tool names (algoglyph_x); their capability ids (algoglyph.x) are named too. */
  tools: readonly string[];
  adrs: readonly { n: string; title: string; path: string }[];
  rules: readonly { id: string; title: string; path: string }[];
}

/** Every name that has a page, with where it leads. */
export function nameIndex(src: NameSources): Name[] {
  const out: Name[] = [];
  for (const e of src.entries) {
    out.push({ text: e.title, href: `#/p/${e.id}`, title: e.summary || e.title, kind: 'plate' });
  }
  for (const t of src.tools) {
    out.push({ text: t, href: toolHref(t), title: `The MCP tool ${t}`, kind: 'tool' });
    out.push({ text: t.replace(/^algoglyph_/, 'algoglyph.').replaceAll('_', '.'), href: toolHref(t), title: `The capability behind the MCP tool ${t}`, kind: 'tool' });
  }
  for (const a of src.adrs) {
    out.push({ text: `ADR ${a.n}`, href: recordHref(a.path) ?? `${REPO}${a.path}`, title: a.title, kind: 'adr' });
  }
  for (const r of src.rules) out.push({ text: r.id, href: recordHref(r.path) ?? `${REPO}${r.path}`, title: r.title, kind: 'rule' });
  return out;
}

const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What a word is made of: a name inside a longer word, Czech or not, is no name. */
const WORD = '\\wÀ-ž';

export interface Linker {
  /** Plain text as HTML, each name's first occurrence a link. */
  text(raw: string): string;
  /** The page a code span's exact text names (a plate id, a tool, a rule), or null. */
  code(raw: string): Name | null;
}

/**
 * A linker over `names` for one document: longest name first, whole words only, case kept, each
 * name linked once, and never `self` (the page the document is about), nor a shorter name inside its own.
 */
export function linker(names: readonly Name[], opts: { self?: string; ids?: readonly string[] } = {}): Linker {
  const usable = names.filter((n) => n.text.length > 1);
  const byText = new Map(usable.map((n) => [n.text, n]));
  const ids = new Map((opts.ids ?? []).map((id) => [id, `#/p/${id}`]));
  const sorted = [...byText.keys()].sort((a, b) => b.length - a.length);
  const re = sorted.length ? new RegExp(`(?<![${WORD}.-])(${sorted.map(reEscape).join('|')})(?![${WORD}-]|\\.[${WORD}])`, 'g') : null;
  const done = new Set<string>();
  return {
    text(raw) {
      if (!re) return escapeHtml(raw);
      let html = '';
      let at = 0;
      for (const m of raw.matchAll(re)) {
        const n = byText.get(m[1])!;
        if (n.href === opts.self || done.has(n.href)) continue;
        done.add(n.href);
        html += escapeHtml(raw.slice(at, m.index));
        html += anchor(n, escapeHtml(m[1]));
        at = m.index! + m[1].length;
      }
      return html + escapeHtml(raw.slice(at));
    },
    code(raw) {
      const n = byText.get(raw);
      if (n && n.kind !== 'plate') return n.href === opts.self ? null : n;
      const href = ids.get(raw);
      return href && href !== opts.self ? { text: raw, href, title: `The plate ${raw}`, kind: 'plate' } : null;
    },
  };
}

/** An anchor for a name; a link that leaves the site opens in a new tab. */
export function anchor(n: Pick<Name, 'href' | 'title' | 'kind'>, inner: string): string {
  const out = /^https?:/.test(n.href);
  return `<a href="${escapeHtml(n.href)}" title="${escapeHtml(n.title)}" data-name-link="${n.kind}"${out ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>`;
}

/**
 * Where a document's own link leads: a link into the published site becomes the site's hash
 * route, a relative one the file's own page (src/ide/records.ts) or the file on GitHub (resolved
 * against the document's path), an anchor stays, and anything else is kept as written.
 */
export function resolveDocLink(href: string, docPath: string): { href: string; external: boolean } {
  if (href.startsWith(SITE)) {
    const rest = href.slice(SITE.length);
    // a page of its own, which each language has under its root, and a file: neither is a screen of the app
    if (/^(?:docs|papers|blog)\//.test(rest)) return { href: `./${rest}`, external: false };
    if (/^(?:cs|api)\/|^[^#?]+\.[a-z]+$/.test(rest)) return { href, external: false };
    return { href: rest.startsWith('#') ? rest : `#/${rest}`.replace(/^#\/#/, '#'), external: false };
  }
  // a file of the repository by its full address is the file, and may have a page here
  const own = href.startsWith(REPO) ? recordHref(href.slice(REPO.length).split('#')[0]) : null;
  if (own) return { href: `${own}${/#.*$/.exec(href)?.[0] ?? ''}`, external: false };
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return { href, external: /^https?:/i.test(href) };
  if (href.startsWith('#')) return { href, external: false };
  const dir = docPath.split('/').slice(0, -1);
  for (const part of href.split('/')) {
    if (part === '..') dir.pop();
    else if (part !== '.' && part !== '') dir.push(part);
  }
  const [path, anchor] = dir.join('/').split('#');
  const page = recordHref(path);
  return page ? { href: `${page}${anchor ? `#${anchor}` : ''}`, external: false } : { href: `${REPO}${dir.join('/')}`, external: true };
}
