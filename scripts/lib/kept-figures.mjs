// What a translation may not change: the numbers of a text, with their signs and units, its
// mathematical signs and the names it takes from the code. The words are the translator's; a figure
// lost or altered on the way is a false statement, and no reader of one language would see it.

const SIGNS = /[=≠≤≥<>±√Σ∏∞≈·×→−∈∑∫∂|²³⁴⁵⁶⁷⁸⁹⁰¹⁻ⁿ₀₁₂α-ωΑ-Ω]/gu;
const UNIT = '%|°C|°|dB|[kMG]?Hz|[mµn]?s|[mkcnµ]?m|kg|K|Pa|eV|px|W|V|J|N|B|kB|MB|KiB|MiB';
const NUMBER = {
  en: '\\d{1,3}(?:,\\d{3})+(?!\\d)(?:\\.\\d+)?|\\d(?: 0\\d{2})(?: \\d{3})*(?!\\d)|\\d(?: \\d{3}){3,}(?!\\d)|\\d{2,3}(?: \\d{3})+(?!\\d)(?:\\.\\d+)?|\\d+(?:\\.\\d+)?',
  cs: '\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?!\\d)(?:,\\d+)?|\\d+(?:[.,]\\d+)?',
};
const plain = {
  en: (n) => n.replace(/[, ]/g, ''),
  cs: (n) => n.replace(/[ \u00a0\u202f]/g, '').replace(',', '.'),
};

/**
 * "90 %" is ninety per cent; "90% interval" is the adjective, and a noun follows it. So a tight sign
 * before the end, a full stop, a bracket or a word that is no noun lacks its space. Conjunctions
 * and commas are left alone ("80% a 90% interval").
 */
const TIGHT = /\d%(?=$|[.;:)]|\s+(?:je|jsou|byl[aoiy]?|bude|z|ze|v|ve|na|od|do|pro|při|po|s|se|u|k|za|než)(?!\p{L}))/gu;
export const tightPercents = (to) => to.replace(/`[^`]*`/g, ' ').match(TIGHT) ?? [];

/** How a small number begins when it is written as a word, in any case and gender. */
const WORDS = {
  cs: { 0: 'nul', 1: 'jed(?:n|en|in|ič)|poprvé', 2: 'dv(?:a|ě|ou|oj)|druh', 3: 'tř[ie]|troj', 4: 'čty[řr]|čtv', 5: 'pět|pát', 6: 'šest', 7: 'sedm', 8: 'osm', 9: 'devět|devít', 10: 'deset|desít', 12: 'dvanáct', 20: 'dvac', 100: 'sto' },
};

/** The figures of a text, each as often as it stands there: numbers, signs, code. */
export function figures(text, locale = 'en') {
  const found = [];
  // code, a path and a link are the same characters in every language, and their digits are no figures
  const rest = text.replace(/`[^`]*`|https?:\/\/[^\s)]+|[\w.-]+\/[\w./-]*\.\w+|\{\d+(?:\?[^}]*)?\}/g, (c) => {
    if (!c.startsWith('{')) found.push(c);
    return ' ; ';
  }).replace(/(?<=\s)-(?=\s)/g, '−')
    // the 1850s are "50. léta 19. století" in Czech: the decade and the century
    .replace(/\b(\d\d)(\d0)s\b/g, (_, century, decade) => `${decade} ${+century + 1}`)
    // "two 1s" are digits, not seconds
    .replace(/(?<![\w.,])([01])s\b/g, '$1');
  const number = new RegExp(`(?<![\\w.,)\\]])([−-]?)(${NUMBER[locale]})(?:[\\s\\u00a0\\u202f]?(${UNIT})(?![\\p{L}\\d]))?|(${NUMBER[locale]})`, 'gu');
  for (const [, sign, a, unit, b] of rest.matchAll(number)) found.push(`${sign ? '−' : ''}${plain[locale](a ?? b)}${unit ?? ''}`);
  return [...found, ...rest.match(SIGNS) ?? []];
}

/** The figures of a text its translation does not hold as often; a small number may stand there as a word. */
export function lostFigures(text, to, locale = 'cs') {
  const left = figures(to, locale);
  return figures(text).filter((f) => {
    // in Czech "2 s odchylkou" is "2 with", not two seconds
    const at = locale !== 'cs' || left.includes(f) ? left.indexOf(f) : left.indexOf(`${f}s`);
    if (at >= 0) left.splice(at, 1);
    const word = WORDS[locale]?.[f];
    return at < 0 && !(word && new RegExp(`(?<!\\p{L})(?:${word})`, 'iu').test(to));
  });
}
