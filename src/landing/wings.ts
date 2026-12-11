// What the landing's wing gallery shows (index.html data-wing-gallery, src/ui/wing-gallery.ts,
// ADR 0029), derived from the catalogue: every wing, in the catalogue's order, with its live and
// planned counts and its featured plate. Nothing is listed by hand and nothing is a stock picture.

/** What a card needs from a catalogue entry. */
export interface WingEntry {
  id: string;
  title: string;
  summary: string;
  status: 'live' | 'planned';
  path: string[];
  capability: string | null;
}

/** What a card needs from a taxonomy root: its key, title, summary and counts. */
export interface WingNode {
  key: string;
  title: string;
  summary: string;
  live: number;
  planned: number;
}

/** The plate a wing's card runs and links. */
export interface Featured {
  id: string;
  title: string;
  /** The capability the plate computes with: the same tool runs in Claude Code. */
  capability: string | null;
  /** The MCP tools that cover the plate (virtual:code-docs); empty when none does yet. */
  tools: string[];
}

export interface WingCard {
  key: string;
  title: string;
  summary: string;
  live: number;
  planned: number;
  total: number;
  /** The live share in whole percent, for the progress bar. */
  percent: number;
  /** The wing's plate, or null when nothing in the wing is live yet. */
  featured: Featured | null;
}

/** A fraction's share in whole percent: 0 for an empty wing. */
export function share(live: number, total: number): number {
  return total > 0 ? Math.round((100 * live) / total) : 0;
}

/**
 * One card per wing, in the wings' order. A wing's plate is the first of its live entries that
 * computes with a capability (so the card can say it also runs in Claude Code), else its first
 * live entry; a wing with nothing live still has its card, without a plate.
 */
export function wingCards(entries: WingEntry[], wings: WingNode[], tools: Record<string, string[]> = {}): WingCard[] {
  return wings.map((w) => {
    const live = entries.filter((e) => e.status === 'live' && e.path[0] === w.key);
    const e = live.find((x) => x.capability) ?? live[0];
    const total = w.live + w.planned;
    return {
      key: w.key, title: w.title, summary: w.summary, live: w.live, planned: w.planned, total,
      percent: share(w.live, total),
      featured: e ? { id: e.id, title: e.title, capability: e.capability, tools: tools[e.id] ?? [] } : null,
    };
  });
}

/**
 * The hero's plates: the `n` wings with the most live plates that have a plate, most first (the
 * wings' order breaks a tie), so the picture the reader meets first is the fullest wing's own.
 */
export function heroCards(cards: WingCard[], n = 4): WingCard[] {
  return cards.map((c, i) => ({ c, i })).filter(({ c }) => c.featured)
    .sort((a, b) => b.c.live - a.c.live || a.i - b.i).slice(0, n).map(({ c }) => c);
}

/**
 * The card an arrow key moves to, in a grid `cols` wide of `n` cards: left and right step by one,
 * up and down by a row, and nothing wraps past an end (the reader stays where they are).
 */
export function moveCard(i: number, key: string, cols: number, n: number): number {
  const d = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1
    : key === 'ArrowUp' ? -cols : key === 'ArrowDown' ? cols : key === 'Home' ? -i : key === 'End' ? n : 0;
  return Math.min(n - 1, Math.max(0, i + d));
}

/** The home page's address with a wing's full view open (and `#/` with none). */
export const wingHref = (key: string): string => (key ? `#/?wing=${encodeURIComponent(key)}` : '#/');
