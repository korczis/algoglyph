// The texts TypeScript declares, in the page's language (rule project.bilingual-site, ADR 0057). A
// text is keyed by its English, as in gettext, and looked up where it is shown, never where it is
// declared: a label is an identifier too. `{0}` in a key stands for a value the code fills in; its
// translation says where the value goes, `{0}`, and may choose a form by it, `{0?krok|kroky|kroků}`.
// A key `Input@port` is the text "Input" where the page says data-say="port"; it is English there even
// where its letters are another text's Czech ("Body": a rigid one, or points). Pure: no DOM here;
// src/core/say-page.ts holds the page and the canvas to it.

/** Key (English) -> translation. */
export type Texts = Record<string, string>;

const ONE_NUMBER = /^[-−+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:e[-+]?\d+)?$/i;
/** A number that stands alone, with a sign before it or a unit after it; "§3.3" is a section, no number. */
const READOUT = /^([^\p{L}\d§]{0,3})([-−+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:e[-+]?\d+)?)(\s?(?:[\p{L}%°µ/²³·]{0,3}|dBFS|m?rad\/s|[pn]A\/m²|V\/cm|J\/mol|cm⁻³))$/iu;
const MARKED = /^([✓✗✔✘●○•▶▸→:]+ |[\w.-]+(?:\/[\w.-]+)+: |\d+: )(.+)$/su;
/** A title with a tool's name after it, "Shortest path (algoglyph_graph_dijkstra)", or an arrow: "Quality ↑". */
const NAMED = /^(.+)( \([a-z]+_[\w-]+\)| \(algoglyph\.[\w.-]+(?: v\d+)?\)| [↑↓])$/su;
/** A number and another in brackets: "16,814,752 (5,248,094)". */
const PAIR = /^(\d[\d,.]*) \((\d[\d,.]*)( %)?\)$/;
/** A label and how many of its times are done: "Two stations 1/2", "4 trains 1/4". */
const DONE_OF = /^(.*\p{L}{2}.*) (\d+\/\d+)$/u;
/** One part of a list of values by name: "Quality 0.400, Coverage 0.200". */
const VALUED = /^(\p{L}[\p{L} -]*) ([-−+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)$/u;
const HOLE = /\{(\d+)(?:\?([^}]*))?\}/g;
/** Fewer letters of its own than this, and a key's values must be numbers: "{0} of {1}" is no pattern for prose. */
const OWN_LETTERS = 8;
/** Short keys whose holes hold words all the same: a label with a colon ("Used in: {0}") and a claim ("{0} minus {1}"). */
/** Forms the pages write around a name, too short to be a pattern for prose: their holes hold any name, a work's title too. */
const FORMS = new Set(['{0}: show as', '{0}: search keys and values', 'Star {0}', 'add wins: {0}', 'refused, {0}', 'refused, {0}: {1}', 'Close {0}', 'Block {0} ({1})', 'in:{0}', 'out:{0}', 'insert {0}', 'search {0}', 'leaf {0} ({1})', '{0}, every seed of {1}', '{0} {1}: holds, {2}', '{0} {1}: gap, {2}', '{0}: {1} of {2} live', '{0}: {1} of {2} hold',
  '{0}: {1} against {2}.', '{0} {1}, line {2}', '{0}: {1} walked', '{0}: natural', '{0}: equal', 'length {0}: {1}', 'Input {0} of {1} ({2}), {3}', 'Output {0} of {1} ({2}), {3}']);
const LABELLED = /^\p{Lu}[\p{L} ]+: \{0\}$|^\{0\} (?:minus|within ±) ?\{1\}$|^\{0\} engine$/u;
/** Two names and a word between them: a claim (src/core/claims.ts), a step of a run, a series. It is split only where each name in it is known. */
const CLAIM = /^\{0\} minus \{1\}(?: (?:below|above) \{2\})?$|^\{0\} within ±\{1\}$|^\{0\} \(number \{1\}\)$|^\{0\} of \{1\}: \{2\}$|^(?:Hit|Miss|Pages|Directory), \{0\}$|^\{0\}, at this load$|^Swing of \{0\}$|^\{0\} \(\{1\}\)$/u;
/** A key that names a source: its hole holds a citation, whose title stays in its own language and is as long as it is. */
const CITING = /^Reference[\p{L} ]*(?:\([\p{L} ]+\))?: \{0\}$/u;
const CACHE = 4000;
/** A value of this many letters with English words in it is prose, not what a label names. */
const SENTENCE = 60;
/** Letters no English text has: the page's own Czech is not missing. */
const CZECH = /[ěščřžýůťďňáéíóú]/i;

/** Text a reader reads as words, not only a symbol, a number or a variable's letter. */
export const worded = (s: string): boolean => /\p{L}{2,}/u.test(s);
export const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim();
const letters = (s: string) => (s.replace(HOLE, '').match(/\p{L}/gu) ?? []).length;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** An English number written the Czech way: a decimal comma, and a hard space between thousands. */
export const czechNumber = (s: string): string => s.replace(/,/g, '\u00a0').replace('.', ',');

/** The form of a word after the value: one, two to four, the rest; a fourth form for a fraction. */
export function form(value: string, forms: string[]): string {
  const n = Math.abs(Number(value.replace(/,/g, '').replace('−', '-')));
  if (!Number.isInteger(n)) return forms[3] ?? forms[1] ?? forms[0];
  return forms[n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2] ?? forms[forms.length - 1];
}

/** Whether `s` reads as English: its function words, none of which a Czech sentence has. */
export const english = (s: string): boolean =>
  /\b(the|and|is|are|of|for|with|by|from|each|every|not|its|per|or|as|that|this|when|than|which|your|an|it|in|be|was|were|has|have|at|into|where)\b/i.test(s)
  && !CZECH.test(s);

/** A decimal comma that reads as a comma between thousands: "1,000" is 1.000 in Czech and a thousand in English. */
const UNSURE = /\d,\d{3}(?!\d)/;
/** The words of a text without its numbers. */
const frame = (s: string): string => s.replace(/[\d.,;\s]+/g, '');
/** Numbers in the text are taken out for its shape, `loose` is the key's; null where a hole touches a digit and the shape cannot tell. */
const digits = (s: string): string => s.replace(/\d+/g, '#');
interface Pattern { match: RegExp; loose: RegExp | null; numbers: boolean; to: string; own: number; signs: number; room: number; cited: boolean; claim: boolean }

export class Say {
  private readonly exact = new Map<string, string>();
  private patterns: Pattern[] = [];
  /** A text with its numbers taken out -> the patterns it may follow, in their order: a readout changes every frame, its words do not. */
  private readonly shapes = new Map<string, Pattern[]>();
  private readonly outputs = new Set<string>();
  /** Lines and beginnings of a text already looked up: no text of their own, so not missing. */
  private readonly parts = new Set<string>();
  /** Texts asked for and not found: where each was shown. What the browser gate reads. */
  readonly missing = new Map<string, string>();

  constructor(texts: Texts = {}) { this.add(texts); }

  /** One more table (a wing's, a screen's). What was missing before may be known now. */
  add(texts: Texts): void {
    for (const [key, to] of Object.entries(texts)) {
      if (/\{\d+\}/.test(key)) {
        const own = letters(key);
        const named = FORMS.has(key);
        const labelled = named || LABELLED.test(key);
        const numbers = own < OWN_LETTERS && !labelled;
        const holes: string[] = [];
        const source = escape(key).replace(/\\\{(\d+)\\\}/g, (_, i: string) => { holes.push(i); return `(?<v${holes.length - 1}>.+?)`; });
        // the holes of a key are numbered as they come (scripts/lib/say.mjs), so the group's place is its number
        const cited = CITING.test(key);
        const loose = /\d\{|\}\d/.test(key) ? null : new RegExp(`^${key.split(/\{\d+\}/).map((x) => escape(digits(x))).join('.+?')}$`, 'u');
        this.patterns.push({ match: new RegExp(`^${source}$`, 'u'), loose, numbers, to, own, signs: key.replace(HOLE, '').length, room: cited || named ? Infinity : labelled ? SENTENCE : 2 * own, cited, claim: CLAIM.test(key) });
      } else {
        this.exact.set(key, to);
        this.outputs.add(to);
      }
    }
    // a claim is split before its words are read as prose; "{0} ({1})" has no words of its own, so it is the last guess
    const first = (p: Pattern) => Number(p.claim && p.own > 0);
    this.patterns.sort((a, b) => first(b) - first(a) || b.own - a.own || b.signs - a.signs);
    this.shapes.clear();
    this.missing.clear();
  }

  /** What the lookup wrote itself: asked for again, it is neither missing nor translated twice. A text the place has a translation of its own for is English. */
  wrote(text: string, context?: string): boolean { return this.outputs.has(text) && !(context && this.exact.has(`${text}@${context}`)); }

  /** A line or a beginning of what was looked up. */
  part(text: string): string {
    if (this.parts.size > CACHE) this.parts.clear();
    this.parts.add(text);
    return text;
  }

  /** Whether `to`, said for `text`, could be an English text of its own: the same words round "1,000". */
  unsure(text: string, to: string): boolean { return UNSURE.test(to) && frame(text) === frame(to); }

  /** Remembers `text` as the lookup's own, unless a page may show the same letters in English (`from` is what it was said for). */
  private note(text: string, from = ''): string {
    if (from && this.unsure(from, text)) return text;
    if (this.outputs.size > CACHE + this.exact.size) { this.outputs.clear(); for (const t of this.exact.values()) this.outputs.add(t); }
    this.outputs.add(text);
    return text;
  }

  /** The text's own translation, where a table that came later has one: a pattern was only a guess. */
  own(text: string, context?: string): string | undefined {
    const at = (t: string) => (context && this.exact.get(`${t}@${context}`)) || this.exact.get(t);
    const plain = at(text);
    if (plain !== undefined || !/^\p{Lu}\p{Ll}{2}/u.test(text)) return plain;
    const low = at(text[0].toLowerCase() + text.slice(1)); // a label a heading begins with a capital
    return low && low[0].toUpperCase() + low.slice(1);
  }

  /** "rounds" on an axis for the declared "Rounds". Only on a canvas: in a page a lower-case word may be a field of a contract. */
  private lower(text: string): string | undefined {
    const to = /^\p{Ll}{2}/u.test(text) ? this.exact.get(text[0].toUpperCase() + text.slice(1)) : undefined;
    return to && to[0].toLowerCase() + to.slice(1);
  }

  /** The value of a hole: a number in the page's notation, a declared word translated, data as it is. */
  private value(v: string): string {
    if (ONE_NUMBER.test(v)) return czechNumber(v);
    const alone = READOUT.exec(v);
    return (alone && !worded(alone[3]) ? undefined : this.find(v) ?? this.valued(v)) ?? (alone ? `${alone[1]}${czechNumber(alone[2])}${alone[3]}` : v);
  }

  /** A label and its number, as a lab joins its readouts: "Sample mean 1.0373". */
  private valued(text: string): string | undefined {
    const m = VALUED.exec(text) ?? DONE_OF.exec(text);
    const name = m && m[1].length > 2 ? this.find(m[1]) : undefined;
    return m && name !== undefined ? `${name} ${czechNumber(m[2])}` : undefined;
  }

  private find(text: string, context?: string): string | undefined {
    const plain = this.own(text, context);
    if (plain !== undefined) return plain;
    const shape = digits(text);
    let may = this.shapes.get(shape);
    if (may === undefined) {
      may = this.patterns.filter((x) => !x.loose || x.loose.test(shape));
      if (this.shapes.size > CACHE) this.shapes.clear();
      this.shapes.set(shape, may);
    }
    // the shape only narrows the search: whether a pattern fits depends on the values, so each text is judged itself
    const p = may.find((x) => {
      const m = x.match.exec(text);
      // prose with more letters than the key has room for fits no hole: "between {0} and {1}" is not
      // what a paragraph with both words says; one word, a path that ends in ".from", is no prose
      return m && m.slice(1).every((v) => (x.claim ? !worded(v) || this.find(v) !== undefined : (x.cited || !v.includes(' · ') || !(worded(v) || /\d/.test(v))) // a dot joins texts of their own; "c · x" is a product
        && (x.numbers ? !worded(v) : v.length < x.room || !v.includes(' ') || !english(v))));
    });
    const m = p?.match.exec(text);
    if (!p || !m) return undefined;
    const values = m.slice(1);
    return p.to.replace(HOLE, (_, i: string, forms?: string) => (forms === undefined
      ? (p.cited ? values[Number(i)] : this.value(values[Number(i)] ?? '')) : form(values[Number(i)] ?? '', forms.split('|'))));
  }

  /**
   * `text` in the page's language, or undefined where there is none and it stays as it is. A number
   * alone gets the language's notation. `where` names the place for the record of what is missing, '' for no record.
   */
  say(text: string, where = 'dom', context?: string): string | undefined {
    if (this.wrote(text, context)) return undefined;
    const pair = PAIR.exec(text);
    if (pair) return this.note(`${czechNumber(pair[1])} (${czechNumber(pair[2])}${pair[3] ? '\u00a0%' : ''})`, text);
    const list = text.split(', ').map((p) => VALUED.exec(p)); // a semicolon between: the comma is the decimal's
    const name = (s: string) => this.find(s) ?? (s.length === 1 ? s : undefined); // a quantity's letter is its name
    if (list.length > 1 && list.every((m) => m && name(m[1]) !== undefined)) return this.note(list.map((m) => `${name(m![1])} ${czechNumber(m![2])}`).join('; '), text);
    if (!worded(text) || READOUT.test(text)) {
      const m = READOUT.exec(text);
      if (!m) return undefined;
      const counted = worded(m[3]) ? this.find(text) : undefined; // "5 bin": a word after the number has its forms
      if (counted !== undefined) return this.note(counted, text);
      const to = `${m[1]}${czechNumber(m[2])}${m[3] === '%' ? '\u00a0%' : m[3]}`; // 90 %: ninety per cent
      return to === text ? undefined : this.note(to, text);
    }
    const whole = this.find(text, context) ?? (where === 'canvas' ? this.lower(text) : undefined);
    if (whole !== undefined) return this.note(whole, text);
    // badges and titles are joined with a dot between: each part is a text of its own
    if (text.includes(' · ')) {
      const parts = text.split(' · ');
      const to = parts.map((p) => this.say(p, where, context) ?? p).join(' · ');
      return to === text ? undefined : this.note(to, text);
    }
    const mark = MARKED.exec(text); // a tick, a bullet, a file's path or a step's number before the text is no part of it
    if (mark) {
      const to = this.say(mark[2], where, context);
      return to === undefined ? undefined : this.note(mark[1] + to, text);
    }
    const named = NAMED.exec(text); // nor is a tool's name, which no language translates
    if (named) {
      const to = this.say(named[1], where, context);
      return to === undefined ? undefined : this.note(to + named[2], text);
    }
    const one = this.valued(text);
    if (one !== undefined) return this.note(one, text);
    if (where && this.missing.size < CACHE && !CZECH.test(text) && !this.parts.has(text)) this.missing.set(text, where);
    return undefined;
  }
}

/** The page's lookup, once src/core/say-page.ts has set it; an English page has none. */
let page: Say | null = null;
export const setPage = (s: Say | null): void => { page = s; };
/** While p5 draws or measures a text it was given in the page's language, the canvas under it takes the words as they are. */
let inP5 = 0;
export const drawnByP5 = (): boolean => inP5 > 0;
/** What `draw` puts on the canvas is a plate's data, a name or a code, and no text of the site: it is drawn as it is and is not missing. */
export function verbatim<T>(draw: () => T): T {
  inP5 += 1;
  try { return draw(); } finally { inP5 -= 1; }
}
/** p5's part, from src/core/p5.ts: p5 breaks a text given a width into lines before it draws them: the words are looked up before that. */
export function holdP5(proto: { text: unknown; textWidth: unknown }): void {
  const say = page;
  if (!say) return;
  for (const name of ['text', 'textWidth'] as const) {
    const was = proto[name] as (this: unknown, t: unknown, ...rest: unknown[]) => unknown;
    proto[name] = function (this: unknown, t: unknown, ...rest: unknown[]) {
      if (typeof t !== 'string') return was.call(this, t, ...rest); // a number is turned where the canvas draws it
      const to = inP5 ? t : say.say(tidy(t), 'canvas') ?? t;
      inP5 += 1;
      try { return was.call(this, to, ...rest); } finally { inP5 -= 1; }
    };
  }
}

/** For code that must know the words before it draws them, to break or to measure a line. "1.000" stays: the canvas turns it, and only once. */
export const said = (text: string): string => {
  if (inP5) return text;
  const to = page?.say(text, 'canvas');
  return to === undefined || page?.unsure(text, to) ? text : to;
};
/** Markdown, paragraph by paragraph, before it is drawn: inline code would break a paragraph into pieces. One nobody translated is left to the page's own lookup, piece by piece. */
export const paragraphs = (md: string): string => md.split(/(\n{2,})/).map((p) => page?.say(tidy(p), '') ?? p).join('');
/** A line or a beginning of a text that was looked up as a whole: measured and drawn, it is no text that is missing. */
export const part = (text: string): string => page?.part(text) ?? text;

/** `text` in the page's language, cut from its end until `fits` holds, with `tail` where it was cut; `least` letters stay. */
export function cut(text: string, fits: (s: string) => boolean, tail = '', least = 1): string {
  const whole = said(text);
  if (whole.length <= least || fits(whole)) return whole;
  let t = whole.slice(0, -1);
  while (t.length > least && !fits(part(`${t}${tail}`))) t = t.slice(0, -1);
  return part(`${t.trimEnd()}${tail}`);
}

const SCREEN: Record<string, string[]> = {
  browse: ['browse', 'summaries'],
  flow: ['flow', 'ide', 'plates', 'summaries'], book: ['book', 'flow', 'ide', 'plates', 'summaries'], workflow: ['workflow'], mcp: ['mcp', 'ide'],
  ide: ['ide', 'plates', 'summaries'], graph: ['ide'], sources: ['sources'], coverage: ['coverage'], plate: ['plates', 'ide'], lab: ['plates'], figure: ['plates'],
};
/** The tables a route needs (scripts/lib/say.mjs areaOf names them): its screen's, and its algorithm's or its lab's own (`p/<id>`, `l/<id>`, scripts/lib/plate-texts.mjs). */
export const areasOf = (view: string, home = false, id = ''): string[] =>
  [...(view === 'browse' && home ? ['home', 'browse', 'summaries'] : SCREEN[view] ?? []), ...(id ? [`${view === 'lab' ? 'l' : 'p'}/${id}`] : [])];
