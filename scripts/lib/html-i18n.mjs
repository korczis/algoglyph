// The site's page in a second language, derived from index.html (rule project.bilingual-site). The
// English page is the source and its texts are the keys, as in gettext: a changed English text has no
// translation any more, and the gate names it. Three kinds of text are read: text between tags, the
// attributes a reader meets, and the prose literals inside Alpine expressions; an element marked
// translate="no" is left alone. Pure text in, text out.

const ATTRS = new Set(['aria-label', 'placeholder', 'title', 'alt', 'data-label']);
const RAW = new Set(['script', 'style', 'svg', 'code', 'kbd']);
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: '\u00a0' })[e]);
const encode = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Text a reader reads: it holds a word, not only a symbol, a number or a unit. */
const worded = (s) => /\p{L}{2,}/u.test(s);
/** A literal of an expression that is prose and not an identifier: a space, a capital or a sentence mark; '. Space runs it' goes on after a name, './x' is a path. */
export const prose = (s) => worded(s) && !/^[#/]|^\.\S|^https?:|[{}=<>]|--|^[a-z]+-[a-z-]+$|^\$/.test(s.trim()) && (/\s/.test(s) || /^[A-Z][a-z]/.test(s));

const TOKEN = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>/g;
const ATTR = /([:@\w.-]+)="([^"]*)"/g;
const LITERAL = /'((?:[^'\\]|\\.)*)'/g;

/**
 * The page with every text passed through `say(text, kind)`; what it returns replaces the text, and
 * undefined leaves it. Leading and trailing space of a text is kept, inside an expression too.
 */
export function mapHtml(html, say) {
  let out = ''; let at = 0; let raw = '';
  const put = (text, kind, wrap) => {
    const key = norm(decode(text));
    if (!worded(key)) return text;
    const to = say(key, kind);
    return to === undefined ? text : (/^\s*/.exec(text)[0] + wrap(to) + /\s*$/.exec(text)[0]);
  };
  const expression = (v) => v.replace(LITERAL, (all, lit) => {
    const plain = lit.replace(/\\'/g, "'");
    if (!prose(decode(plain))) return all;
    const to = put(plain, 'literal', (t) => encode(t).replace(/'/g, "\\'").replace(/"/g, '&quot;'));
    // left as it was, the literal keeps its own escapes
    return to === plain ? all : `'${to}'`;
  });
  for (const m of html.matchAll(TOKEN)) {
    const text = html.slice(at, m.index);
    out += raw ? text : put(text, 'text', encode);
    at = m.index + m[0].length;
    const name = /^<\/?([a-zA-Z][\w-]*)/.exec(m[0])?.[1].toLowerCase();
    let tag = m[0];
    // the head's own prose: what a search result and a shared link show
    if (name === 'meta' && /(name|property)="(description|og:title|og:description|og:image:alt|twitter:title|twitter:description|twitter:image:alt)"/.test(tag)) {
      tag = tag.replace(/content="([^"]*)"/, (_, v) => `content="${put(v, 'meta', (t) => encode(t).replace(/"/g, '&quot;'))}"`);
    } else if (name && !tag.startsWith('</') && !raw) {
      tag = tag.replace(ATTR, (all, a, v) => {
        if (ATTRS.has(a)) return `${a}="${put(v, 'attribute', (t) => encode(t).replace(/"/g, '&quot;'))}"`;
        if (/^(x-text|x-for|x-html|:(aria-label|title|placeholder|alt))$/.test(a)) return `${a}="${expression(v)}"`;
        return all;
      });
    }
    out += tag;
    // translate="no": a value the build fills in (a version, a name), the same in every language
    if (name && (RAW.has(name) || raw === name || (!raw && / translate="no"/.test(tag)))) {
      if (tag.startsWith('</')) { if (raw === name) raw = ''; } else if (!raw && !tag.endsWith('/>')) raw = name;
    }
  }
  return out + (raw ? html.slice(at) : put(html.slice(at), 'text', encode));
}

/** Every text of the page a reader can meet, in order, once: Map text -> its kinds. */
export function texts(html) {
  const found = new Map();
  mapHtml(html, (t, kind) => { found.set(t, (found.get(t) ?? new Set()).add(kind)); return undefined; });
  return found;
}
