// Holds a page that is not English to the lookup (src/core/say.ts): every text that comes into the
// document and every text drawn on a canvas goes through it, so a plate, an engine or a screen
// declares its texts in English and needs nothing else. An English page never loads this module.
// Left alone: what a reader wrote, code, and whatever says translate="no" (data, names, titles of
// works). A text without a translation stays in English and says so (lang="en"), for a screen reader.
import { BASE, LANG } from './base';
import { readInReach } from './reach';
import { drawnByP5, english, Say, setPage, tidy, type Texts, worded } from './say';

const LEAVE = 'script,style,noscript,template,code,pre,kbd,samp,textarea,[contenteditable="true"],.cm-editor,[translate="no"],[lang="en"]:not([data-say-en])';
const ATTRIBUTES = ['aria-label', 'aria-description', 'aria-roledescription', 'title', 'placeholder', 'alt', 'label'];

interface Kept { en: string; out: string; hit: boolean }

const contextOf = (el: Element | null) => el?.closest<HTMLElement>('[data-say]')?.dataset.say;

/** What `now` becomes; `kept` is what this place held before, so its own output is never read again. */
export function turned(say: Say, now: string, kept?: Kept, context?: string): Kept | undefined {
  const mine = kept?.out === now ? kept : undefined;
  const en = mine?.en ?? now;
  const key = tidy(en);
  // what a pattern made of a text gives way once a table that knows more of its words is here
  if (!mine?.hit && (!key || say.wrote(key, context))) return undefined;
  const to = (mine?.hit ? say.own(key, context) : undefined) ?? say.say(key, 'dom', context);
  if (to === undefined) return mine?.hit ? mine : { en, out: now, hit: false };
  const out = `${/^\s*/.exec(en)![0]}${to}${/\s*$/.exec(en)![0]}`;
  return mine?.hit && mine.out === out ? mine : { en, out, hit: true };
}

/** The document's side: translates what is there and what comes, until `stop`. */
export function holdPage(say: Say, root: HTMLElement): { again: () => void; stop: () => void } {
  const texts = new WeakMap<Text, Kept>();
  const attributes = new WeakMap<Element, Map<string, Kept>>();

  const turn = (now: string, kept: Kept | undefined, el: Element | null) => turned(say, now, kept, contextOf(el));
  const text = (node: Text) => {
    const el = node.parentElement;
    const kept = turn(node.data, texts.get(node), el);
    if (!kept) return;
    texts.set(node, kept);
    if (node.data !== kept.out) node.data = kept.out;
    const key = tidy(kept.en);
    if (!el || !worded(key)) return;
    if (!kept.hit && english(key)) {
      if (!el.hasAttribute('lang')) { el.setAttribute('lang', 'en'); el.setAttribute('data-say-en', ''); }
    } else if (el.hasAttribute('data-say-en')) { el.removeAttribute('lang'); el.removeAttribute('data-say-en'); }
  };
  const attribute = (el: Element, name: string) => {
    const now = el.getAttribute(name);
    if (now === null) return;
    const mine = attributes.get(el) ?? new Map<string, Kept>();
    const kept = turn(now, mine.get(name), el);
    if (!kept) return;
    attributes.set(el, mine.set(name, kept));
    if (now !== kept.out) el.setAttribute(name, kept.out);
  };
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) { text(node as Text); return; }
    if (node.nodeType !== Node.ELEMENT_NODE || (node as Element).matches(LEAVE)) return;
    for (const a of ATTRIBUTES) attribute(node as Element, a);
    for (const c of [...node.childNodes]) walk(c);
  };
  const own = (el: Element | null) => !!el && root.contains(el) && !el.closest(LEAVE);

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') { for (const n of r.addedNodes) if (n.isConnected && own(n.parentElement)) walk(n); }
      else if (r.type === 'characterData') { if (own(r.target.parentElement)) text(r.target as Text); }
      else if (own(r.target as Element)) attribute(r.target as Element, r.attributeName!);
    }
    observer.takeRecords(); // its own changes
  });
  const start = () => observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  walk(root);
  start();
  return {
    again: () => { walk(root); observer.takeRecords(); },
    stop: () => observer.disconnect(),
  };
}

type Draws = Pick<CanvasRenderingContext2D, 'fillText' | 'strokeText' | 'measureText'>;
/** A canvas's side: the text drawn and the text measured are the same words. */
export function holdCanvas(say: Say, proto: Draws): void {
  for (const name of ['fillText', 'strokeText', 'measureText'] as const) {
    const was = proto[name] as (this: Draws, t: string, ...rest: number[]) => unknown;
    (proto as unknown as Record<string, unknown>)[name] = function (this: Draws, t: string, ...rest: number[]) {
      return was.call(this, (drawnByP5() ? undefined : say.say(tidy(String(t)), 'canvas')) ?? t, ...rest);
    };
  }
}
const page = globalThis as { __ALGOGLYPH_TEXTS__?: Texts; __ALGOGLYPH_SAY__?: Say };
let held: { say: Say; again: () => void } | null = null;
const asked = new Map<string, Promise<void>>();
let tell: (summaries: Record<string, string>) => void = () => undefined;

/** What one file of texts holds: all summaries by id, or a table; an algorithm's own brings its summary under `@summary`. */
export function take(area: string, table: Texts, say: Say, give: (summaries: Record<string, string>) => void): void {
  if (area === 'summaries') { give(table); return; }
  const { '@summary': own, ...texts } = table;
  say.add(texts);
  if (own) give({ [area.slice(2)]: own });
}

/** Set up the page's lookup with the shared table, which the page loaded before the app. */
export function holdAll(texts: Texts = page.__ALGOGLYPH_TEXTS__ ?? {}, summaries = tell): Say {
  tell = summaries;
  const say = new Say(texts);
  setPage(say);
  page.__ALGOGLYPH_SAY__ = say; // the browser gate reads what is missing
  for (const c of [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D]) if (c) holdCanvas(say, c.prototype);
  held = { say, again: holdPage(say, document.documentElement).again };
  return say;
}

/** The pause before a table is read again, after both requests of one read (ASKS, reach.ts) said nothing about it (a 503, a cut connection). */
export const AGAIN_MS = [1600];
/** A table is wanted as long as its page is open. */
const OPEN = new AbortController().signal;
async function table(area: string, pauses: readonly number[]): Promise<Texts | undefined> {
  try {
    // a table this browser never read waits for the network; asked for without one, it is an error in the console
    const r = await readInReach(`${BASE}${LANG}/texts/${area}.json`, OPEN);
    if (r.status === 404) return undefined; // an area without a table of its own
    if (!r.ok) throw new Error(`${r.status}`);
    return await r.json() as Texts;
  } catch (e) {
    if (!pauses.length) throw e;
    await new Promise((done) => { setTimeout(done, pauses[0]); });
    return table(area, pauses.slice(1));
  }
}

/**
 * The table of a screen or of one algorithm, once; the page shows its words as soon as it is here.
 * The pauses have a name: `areas.map(loadTexts)` passes an index, which once stood for them.
 */
export function loadTexts(area: string, { pauses = AGAIN_MS }: { pauses?: readonly number[] } = {}): Promise<void> {
  let job = asked.get(area);
  if (!job) {
    job = table(area, pauses).then((texts) => {
      if (texts && held) { take(area, texts, held.say, tell); held.again(); }
    }).catch(() => { asked.delete(area); }); // English, and asked for again with the next visit
    asked.set(area, job);
  }
  return job;
}
