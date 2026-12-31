// The display formulas (ADR 0056): the block, the typesetting, the font and what the gate refuses.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { breakable, documents, FONT, fontCovers, formulaFindings, formulasOf, formulaTable, typeset } from '../scripts/lib/formulas.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { markdown } from '../scripts/lib/papers-html.mjs';
import { renderFigures, renderFormulas } from '../src/ide/figures';
import { renderMarkdown } from '../src/ide/markdown';
import { formulaHtml } from '../src/ui/formula';

const fence = (tex: string, words = 'One is less than two, always.') => `\`\`\`math\n${tex}\n\`\`\`\n\n${words}\n`;
const covers = fontCovers(readFileSync(FONT));

describe('the block of a formula', () => {
  it('is numbered, leads to itself, scrolls on its own and says the same in words', () => {
    const html = formulaHtml({ n: 2, tex: 'a', mathml: '<math>a</math>', words: 'in words' });
    expect(html).toContain('<figure id="eq-2" class="ag-formula" data-formula="set">');
    expect(html).toContain('role="group" tabindex="0" aria-label="Formula 2" translate="no"><math>a</math></div>');
    expect(html).toContain('href="#eq-2" data-heading-link="eq-2" aria-label="Formula 2">(2)</a>');
    expect(html).toContain('<figcaption>in words</figcaption>');
  });
  it('stands as its TeX until it is typeset, in the language of the page', () => {
    const html = formulaHtml({ n: 1, tex: 'a < b', mathml: null, words: '', lang: 'cs', idPrefix: 'p-', href: '#/ide/x?h=p-eq-1' });
    expect(html).toContain('id="p-eq-1" class="ag-formula" data-formula="pending" data-formula-tex="a &lt; b"');
    expect(html).toContain('aria-label="Vzorec 1"');
    expect(html).toContain('href="#/ide/x?h=p-eq-1"');
    expect(html).toContain('ag-shell-block');
  });
});

describe('a document with formulas', () => {
  const md = `Text.\n\n${fence('1 < 2')}\n${fence('2 < 3', 'Two is less than *three*.')}\nThe end.`;
  it('waits for them in the app, each with its sentence', () => {
    const { html } = renderMarkdown(md, { path: 'docs/x.md', anchorHref: (id) => `#/ide/x?h=${id}` });
    expect(html.match(/data-formula="pending"/g)).toHaveLength(2);
    expect(html).toContain('href="#/ide/x?h=eq-2"');
    expect(html).toContain('<figcaption>Two is less than <em>three</em>.</figcaption>');
    expect(html).toContain('<p>The end.</p>');
    expect(html).not.toContain('<p>One is less');
  });
  it('has no link on its number where the page has no address for it, as a livebook\'s prose', () => {
    const { html } = renderMarkdown(md, { path: '', idPrefix: 'prose-1-' });
    expect(html).toContain('<span class="ag-formula-number">(1)</span>');
    expect(html).not.toMatch(/href="#/);
  });
  it('is typeset on a page of the build, and the numbers go on from text to text', () => {
    const at = { up: '../../', from: 'docs/x.md', count: { n: 0 } };
    expect(markdown(md, at)).toContain('id="eq-2"');
    const next = markdown(fence('3 < 4'), at);
    expect(next).toContain('id="eq-3"');
    expect(next).toMatch(/<math display="block"[^>]*><semantics>.*<annotation encoding="application\/x-tex">3 &lt; 4<\/annotation>/s);
    expect(next).not.toContain('style=');
    // a fence nothing follows is still a block; the gate says what it lacks
    expect(markdown('```math\n1\n```', { up: '', from: 'x.md' })).toContain('<figcaption></figcaption>');
  });
});

describe('the app puts in what the build typeset', () => {
  const block = (tex: string) => {
    const math = { innerHTML: 'TeX' };
    return { dataset: { formula: 'pending', formulaTex: tex } as Record<string, string>, math, querySelector: () => math };
  };
  const root = (blocks: unknown[]) => ({ querySelectorAll: (q: string) => (q.includes('formula') ? blocks : []) }) as unknown as ParentNode;
  it('for a formula of the repository, and leaves another its TeX', async () => {
    const known = block(formulasOf(readFileSync('algorithms/dijkstra/i18n/en.md', 'utf8'))[0].tex);
    const other = block('toString');
    await renderFormulas(root([known, other]));
    expect([known.dataset.formula, other.dataset.formula]).toEqual(['set', 'unknown']);
    expect(known.math.innerHTML).toContain('<math');
    expect(other.math.innerHTML).toBe('TeX');
    await renderFormulas(root([]));
  });
  it('together with the diagrams', async () => {
    (globalThis as { document?: unknown }).document ??= { documentElement: { classList: { contains: () => false } } };
    const f = block('nothing the build saw');
    await renderFigures(root([f]));
    expect(f.dataset.formula).toBe('unknown');
  });
});

describe('a formula too wide for its block', () => {
  const pieces = (tex: string) => [...typeset(tex).matchAll(/<mrow>(.*?)<\/mrow>(?=<mrow>|<\/mrow>|<annotation)/g)].length;
  const starts = (tex: string) => typeset(tex).split('<annotation')[0];
  it('may break at a relation, and at a plus or a minus between two terms', () => {
    const html = starts('a - b = -c + (d + e) - |x - y|');
    expect(html).toContain('<semantics><mrow class="ag-formula-line"><mrow><mi>a</mi></mrow>');
    expect(html.match(/<mrow><mo form="infix">[+−]<\/mo>/g)).toHaveLength(3);
    expect(html).toMatch(/<mrow><mo>=<\/mo><mo form="prefix" stretchy="false">−<\/mo><mi>c<\/mi><\/mrow>/);
    expect(pieces('f(a + b)')).toBeLessThan(2);
    expect(starts('f(a = b)')).not.toContain('ag-formula-line');
    expect(starts('x')).not.toContain('ag-formula-line');
    expect(starts('a < b')).toContain('<mrow><mo>&lt;</mo>');
  });
  it('breaks between two statements before it breaks inside one', () => {
    const html = starts('a = 1, \\qquad b');
    expect(html.match(/class="ag-formula-line"/g)).toHaveLength(2);
    expect(html).toMatch(/<mrow><mspace[^>]*>(<\/mspace>)?<\/mrow><\/mrow><mrow><mi>b<\/mi><\/mrow><\/mrow>/);
    expect(starts('a \\qquad b').match(/class="ag-formula-line"/g)).toHaveLength(2);
  });
  it('leaves what it does not know as it is', () => {
    expect(breakable('<math><mi>x</mi></math>')).toBe('<math><mi>x</mi></math>');
  });
});

describe('the gate', () => {
  it('finds the formulas of the repository sound, and typesets each', () => {
    const docs = documents('.');
    expect(Object.keys(docs)).toContain('algorithms/dijkstra/i18n/en.md');
    expect(formulaFindings(docs, covers)).toEqual([]);
    for (const m of Object.values(formulaTable(docs))) expect(m).toContain('<math');
  });
  it('reads what the font draws from the font', () => {
    for (const c of 'x∑≤√ω𝑥') expect(covers.has(c.codePointAt(0)!), c).toBe(true);
    expect(covers.has('漢'.codePointAt(0)!)).toBe(false);
  });
  it('refuses a formula without words, one Temml does not know, one the font lacks and one inside a list', () => {
    const says = (md: string) => formulaFindings({ 'docs/x.md': md }, covers).join('\n');
    expect(says(fence('1 < 2'))).toBe('');
    expect(says(fence('1 < 2', ''))).toContain('has no sentence in words');
    expect(says(fence('\\nosuch{1}'))).toContain('is not typeset');
    expect(says(fence('\\mathfrak{A}'))).toContain('does not draw');
    expect(says('- a\n\n  ```math\n  1 < 2\n  ```\n')).toContain('stands inside a list');
    expect(() => typeset('\\nosuch{1}')).toThrow();
  });
  it('refuses a formula that is not the same in both languages, once', () => {
    const [en, cs] = ['algorithms/x/i18n/en.md', 'algorithms/x/i18n/cs.md'];
    expect(formulaFindings({ [en]: fence('1 < 2'), [cs]: fence('1 < 2', 'Jedna je menší než dvě.') }, covers)).toEqual([]);
    expect(formulaFindings({ [en]: fence('1 < 2'), [cs]: fence('1 < 3') }, covers)).toHaveLength(1);
    expect(formulaFindings({ [en]: fence('1 < 2') }, covers)).toHaveLength(1);
    expect(formulaFindings({ [cs]: fence('1 < 2') }, covers)).toHaveLength(1);
  });
});
