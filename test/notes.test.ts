// A reading note on the page (src/core/notes.ts): the Markdown and the notation its author wrote are
// set, everything else is escaped text, and no live note, in either language, shows its marks.
import { describe, expect, it } from 'vitest';
import { ENTRIES, titleOf } from '../src/core/catalogue';
import { noteHtml } from '../src/core/notes';
// @ts-ignore -- plain ESM shared with the build
import { localeFiles } from '../scripts/lib/vite-locales.mjs';

/** A route no plate has; written in two parts, or the link check would look for the plate. */
const NOWHERE = `#/p/${'none'}`;

const html = (s: string) => noteHtml(s, (kind, key) => (kind === 'p' && key === 'dijkstra' ? 'Dijkstra' : undefined));

describe('a reading note as HTML', () => {
  it.each([
    ['plain', 'plain'],
    ['', ''],
    ['**The rules.** A cell', '<strong>The rules.</strong> A cell'],
    ['from `ca` to `a<b>`', 'from <code>ca</code> to <code>a&lt;b&gt;</code>'],
    ['read *from the run* here', 'read <em>from the run</em> here'],
    ['**Known *series*, `f`.**', '<strong>Known <em>series</em>, <code>f</code>.</strong>'],
    ['see [the paper](https://example.org/a?b=1&c=2)', 'see <a href="https://example.org/a?b=1&amp;c=2" class="link">the paper</a>'],
    ['[#/p/dijkstra](#/p/dijkstra), #/p/dijkstra', '<a href="#/p/dijkstra" class="link">Dijkstra</a>, <a href="#/p/dijkstra" class="link">Dijkstra</a>'],
    ['no such ' + NOWHERE + ' here', 'no such ' + NOWHERE + ' here'],
  ])('sets %s', (from, to) => expect(html(from)).toBe(to));

  it.each([
    ['e^(−x) and e^{iΔqX/ħ}', 'e<sup>−x</sup> and e<sup>iΔqX/ħ</sup>'],
    ['e^(2πi(hu + kv))', 'e<sup>2πi(hu + kv)</sup>'],
    ['2^32, n^1.5, 3^k; ρ^B', '2<sup>32</sup>, n<sup>1.5</sup>, 3<sup>k</sup>; ρ<sup>B</sup>'],
    ['f_s/2^A', 'f<sub>s</sub>/2<sup>A</sup>'],
    ['e^(x^2)', 'e<sup>x<sup>2</sup></sup>'],
    ['w^(2n', 'w^(2n'],
  ])('sets the notation of %s', (from, to) => expect(html(from)).toBe(to));

  it.each(['2*x*y', 'a * b * c', 'a ^ b', 'lab_sorting and algoglyph_graph_dijkstra', 'x_max'])('leaves %s as it is', (s) => expect(html(s)).toBe(s));

  it('is text for whatever else stands in it', () => {
    expect(html('<img src=x onerror=alert(1)> & "q"')).toBe('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;q&quot;');
    expect(html('[x](javascript:alert(1))')).toBe('[x](javascript:alert(1))');
    expect(html('[x](https://a"b)')).toBe('<a href="https://a&quot;b" class="link">x</a>');
  });
});

describe('the notes of every live entry', () => {
  const live = ENTRIES.filter((e) => e.status === 'live');
  const czech = new Map<string, string>();
  for (const [name, f] of localeFiles('.', 'cs') as Map<string, string>) {
    if (!name.endsWith('.json')) continue;
    for (const [en, cs] of Object.entries(JSON.parse(f) as Record<string, unknown>)) if (typeof cs === 'string') czech.set(en, cs);
  }
  /** What a reader would see as marks: outside code, or a block no note can hold. */
  const marks = (s: string) => noteHtml(s, titleOf).replace(/<code>.*?<\/code>/g, '').replace(/<[^>]+>/g, '').match(/\*\*|`|\]\(|^\s*(?:#{1,6}|[-*]|\d+\.) /m)?.[0];
  it('show no mark, in English and in Czech', () => {
    const bad: string[] = [];
    let said = 0;
    for (const e of live) for (const n of e.notes) {
      if (marks(n)) bad.push(`${e.id}: ${marks(n)}`);
      const cs = czech.get(n);
      if (cs) { said++; if (marks(cs)) bad.push(`${e.id} cs: ${marks(cs)}`); }
    }
    expect(bad).toEqual([]);
    expect(live.length).toBeGreaterThan(400);
    expect(said).toBeGreaterThan(400);
  });
  it('finds a mark left in a note', () => {
    expect(marks('a ** b')).toBe('**');
    expect(marks('```mermaid\nflowchart LR')).toBe('`');
    expect(marks('- a list')).toBe('- ');
  });
});
