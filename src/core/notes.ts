// A reading note as HTML: the Markdown its author wrote (strong, emphasis, code, a link) and the
// notation of a formula in a line, `e^(−x)` and `f_s`, set as one. The page's notes come with the
// first load, so this is the inline half alone, without the documents' renderer and its grammars
// (src/ide/markdown.ts); a display formula or a fence is a document's (test/notes.test.ts refuses one
// in a note). Everything else is text, escaped here. Pure.

/** The title of a route's page (`p`, `c` or `lab` and its key), or undefined where none is. */
export type TitleOf = (kind: string, key: string) => string | undefined;

const ESCAPE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ESCAPE[c]);

const ROUTE = String.raw`#\/(?:p|c|lab)\/[a-z0-9](?:[a-z0-9/-]*[a-z0-9])?`;
/** What is not plain text, in the order it is looked for at one place. */
const MARK = new RegExp([
  '`(?<code>[^`]+)`',
  String.raw`\[(?<label>[^\]]+)\]\((?<href>#\/[^)\s]+|https:\/\/[^)\s]+)\)`,
  String.raw`\*\*(?<strong>(?=\S)[\s\S]*?\S)\*\*`,
  // no sign of a product: 2*x*y and a * b stay
  String.raw`(?<![\p{L}\p{N}*])\*(?<em>(?=[^\s*])[^*]*[^\s*])\*(?![\p{L}\p{N}*])`,
  `(?<route>${ROUTE})`,
  String.raw`(?<=\S)\^(?<up>[({]|[−+-]?(?:\p{N}+(?:\.\p{N}+)?|\p{L}))`,
  String.raw`(?<=(?<![\p{L}\p{N}_])\p{L}|\^\p{L})_(?<down>\{|\p{L}(?![\p{L}\p{N}_]))`,
].join('|'), 'gu');

const PAIR: Record<string, string> = { '(': ')', '{': '}' };

/** Where the bracket opened at `at` closes, or -1. */
function closing(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    if (text[i] === text[at]) depth++;
    else if (text[i] === PAIR[text[at]] && --depth === 0) return i;
  }
  return -1;
}

/** A note, whole and in the page's language, as HTML. A route takes its page's title; one that leads nowhere stays text. */
export function noteHtml(text: string, titleOf: TitleOf): string {
  let out = '';
  let at = 0;
  const link = (href: string, inner: string) => `<a href="${esc(href)}" class="link">${inner}</a>`;
  const routed = (route: string) => {
    const [, kind, key] = /^#\/(p|c|lab)\/(.+)$/.exec(route) ?? [];
    return kind ? titleOf(kind, key) : undefined;
  };
  MARK.lastIndex = 0;
  for (let m = MARK.exec(text); m; m = MARK.exec(text)) {
    const g = m.groups as Record<string, string | undefined>;
    let end = m.index + m[0].length;
    let html: string | undefined;
    if (g.code) html = `<code>${esc(g.code)}</code>`;
    else if (g.label) html = link(g.href!, esc(routed(g.label) ?? g.label));
    else if (g.strong) html = `<strong>${noteHtml(g.strong, titleOf)}</strong>`;
    else if (g.em) html = `<em>${noteHtml(g.em, titleOf)}</em>`;
    else if (g.route) { const title = routed(g.route); html = title && link(g.route, esc(title)); }
    else {
      const tag = g.up ? 'sup' : 'sub';
      const of = (g.up ?? g.down)!;
      const close = PAIR[of] ? closing(text, end - 1) : 0;
      if (close > 0) { html = `<${tag}>${noteHtml(text.slice(end, close), titleOf)}</${tag}>`; end = close + 1; }
      else if (close === 0) html = `<${tag}>${esc(of)}</${tag}>`;
    }
    if (html === undefined) continue;
    out += esc(text.slice(at, m.index)) + html;
    at = end;
    MARK.lastIndex = end; // the call for the inside has moved it
  }
  return out + esc(text.slice(at));
}
