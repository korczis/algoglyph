// What a rendered document shows besides text: its diagrams (./diagrams.ts) and its formulas. The
// formulas of the repository's documents are typeset by the build into `virtual:formulas`, a chunk
// read only when a document has one. A formula the build never saw (an imported livebook's) stays its TeX.
import { renderDiagrams } from './diagrams';

let set: Promise<Record<string, string>> | null = null;

/** Put the typeset formula into every block under `root` that waits for it. */
export async function renderFormulas(root: ParentNode): Promise<void> {
  const waiting = [...root.querySelectorAll<HTMLElement>('[data-formula="pending"]')];
  if (!waiting.length) return;
  const all = await (set ??= import('virtual:formulas').then((m) => m.default)).catch(() => null);
  // not loaded (offline, or an older build's page): the TeX stays, and the next pass asks again
  if (!all) { set = null; return; }
  for (const f of waiting) {
    const mathml = Object.hasOwn(all, f.dataset.formulaTex ?? '') ? all[f.dataset.formulaTex!] : null;
    f.dataset.formula = mathml ? 'set' : 'unknown';
    if (mathml) f.querySelector('.ag-formula-math')!.innerHTML = mathml;
  }
}

/** Draw every waiting figure under `root`. */
export function renderFigures(root: ParentNode): Promise<unknown> {
  return Promise.all([renderDiagrams(root), renderFormulas(root)]);
}
