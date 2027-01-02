// An entry's complexity line as badges on its gallery card. The catalogue writes complexity as
// prose ("n log n best, n² worst; extra space log n"), so the cases it names are read out of
// that prose: a bound per case (best, average, worst, every case) and the extra space. Whatever
// does not read as a case stays one badge with its own words, so no text is ever dropped.

export type Case = 'best' | 'average' | 'worst' | 'every' | 'space' | 'note';

export interface Badge {
  /** What the bound is for; `note` is a clause that names no case. */
  case: Case;
  /** The case's word as shown (e.g. "worst", "space"); empty for a note. */
  label: string;
  /** The bound itself, or a note's whole clause. */
  bound: string;
}

const CASES: [RegExp, Case[]][] = [
  [/^(.+?)\s+in every case$/, ['every']],
  [/^(.+?)\s+average and worst$/, ['average', 'worst']],
  [/^(.+?)\s+best and average$/, ['best', 'average']],
  [/^(.+?)\s+best$/, ['best']],
  [/^(.+?)\s+(?:on )?average$/, ['average']],
  [/^(.+?)\s+(?:in the )?worst(?: case)?$/, ['worst']],
];

const LABEL: Record<Case, string> = {
  best: 'best', average: 'average', worst: 'worst', every: 'every case', space: 'space', note: '',
};

function clause(text: string): Badge[] {
  const space = /^extra space\s+(.+)$/.exec(text);
  if (space) return [{ case: 'space', label: LABEL.space, bound: space[1] }];
  for (const [re, cases] of CASES) {
    const m = re.exec(text);
    if (m) return cases.map((c) => ({ case: c, label: LABEL[c], bound: m[1] }));
  }
  return [];
}

/** The badges of a complexity line, in the order the line names them. */
export function complexityBadges(text: string): Badge[] {
  const out: Badge[] = [];
  for (const segment of text.split(';').map((s) => s.trim()).filter(Boolean)) {
    const parts = segment.split(/,\s+/);
    const read = parts.map(clause);
    // a segment reads as cases only when every comma part does; otherwise it is one note
    if (read.every((b) => b.length)) out.push(...read.flat());
    else out.push({ case: 'note', label: '', bound: segment });
  }
  return out;
}
