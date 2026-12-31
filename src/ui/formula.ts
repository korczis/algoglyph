// The site's one display formula (ADR 0056, rule project.formulas-are-typeset): a numbered, ruled
// block with an anchor, that scrolls on its own, and one sentence below it that says the same in
// words. The TeX is typeset by the build (scripts/lib/formulas.mjs), so no page loads a typesetter.
// Pure: the app's documents (src/ide/markdown.ts) and the papers use this markup.
import type { MarkedExtension, Tokens } from '../ide/markdown';
import { escapeHtml } from '../ide/languages';
import { codeBlockHtml } from './shell-model';

const WORD = { en: 'Formula', cs: 'Vzorec' } as const;

export interface FormulaParts {
  n: number;
  /** What is typeset, or null while it waits: then the TeX stands there as code. */
  mathml: string | null;
  tex: string;
  /** The sentence in words, as HTML. */
  words: string;
  idPrefix?: string;
  /** Where the number leads: the block itself, or null where the page has no address for it. */
  href?: string | null;
  lang?: 'en' | 'cs';
}

/** The block of one formula. */
export function formulaHtml({ n, mathml, tex, words, idPrefix = '', href, lang = 'en' }: FormulaParts): string {
  const id = `${idPrefix}eq-${n}`;
  const name = `${WORD[lang]} ${n}`;
  const number = href === null ? `<span class="ag-formula-number">(${n})</span>`
    : `<a class="ag-formula-number" href="${escapeHtml(href ?? `#${id}`)}" data-heading-link="${id}" aria-label="${name}">(${n})</a>`;
  return `<figure id="${id}" class="ag-formula" data-formula="${mathml ? 'set' : 'pending'}"${mathml ? '' : ` data-formula-tex="${escapeHtml(tex)}"`}>`
    + `<div class="ag-formula-row"><div class="ag-formula-math" role="group" tabindex="0" aria-label="${name}" translate="no">${mathml ?? codeBlockHtml(tex, 'text', { label: 'TeX', numbers: false, ui: lang })}</div>`
    + `${number}</div>`
    + `<figcaption>${words}</figcaption></figure>\n`;
}

interface FormulaToken extends Tokens.Generic { type: 'formula'; tex: string; n: number; tokens: Tokens.Generic[] }

/** Whether a token is a display formula's fence. */
export const isMath = (t: { type: string; lang?: string }): boolean => t.type === 'code' && /^math$/i.test((t.lang ?? '').trim());

/**
 * What teaches marked the block: a ```math fence and the paragraph after it are one formula. `count`
 * goes on from one part of a document to the next; `typeset` answers null for what is not typeset yet.
 */
export function formulas(opts: { count: { n: number }; typeset: (tex: string) => string | null } & Pick<FormulaParts, 'idPrefix' | 'lang'> & { href?: ((id: string) => string) | null }): MarkedExtension {
  return {
    hooks: {
      processAllTokens(tokens) {
        const all = tokens as Tokens.Generic[];
        for (let i = 0; i < all.length; i++) {
          if (!isMath(all[i])) continue;
          const next = all[i + 1]?.type === 'space' ? i + 2 : i + 1;
          const words = all[next]?.type === 'paragraph' ? all[next] : null;
          const token: FormulaToken = { type: 'formula', raw: all[i].raw, tex: String(all[i].text), n: ++opts.count.n, tokens: words?.tokens ?? [] };
          all.splice(i, words ? next - i + 1 : 1, token);
        }
        return tokens;
      },
    },
    extensions: [{
      name: 'formula',
      renderer(token) {
        const t = token as FormulaToken;
        const id = `${opts.idPrefix ?? ''}eq-${t.n}`;
        return formulaHtml({ n: t.n, tex: t.tex, mathml: opts.typeset(t.tex), words: this.parser.parseInline(t.tokens), idPrefix: opts.idPrefix, lang: opts.lang, href: opts.href === null ? null : opts.href?.(id) });
      },
    }],
  };
}
