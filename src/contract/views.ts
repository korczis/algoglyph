// Contract views, keyed by trace adapter id (ADR 0032). The contract panel asks for the view of
// `contract.registry.adapter`; every file in src/contract/views/ exports `ADAPTER` and `view` and
// is found by the glob below, so a new algorithm's picture is one new file and no edit here. An
// adapter with no view of its own gets the generic trace table, never a wrong picture.
export interface ContractView {
  /** SVG or HTML of numbers and fixed words only: nothing a script returns may become markup. */
  svg(input: unknown, frames: readonly unknown[], upto: number): string;
  /** `word` is the contract's own name for one step of its trace (contract.walk.stepWord). */
  caption(frames: readonly unknown[], at: number, mode: string, word?: string): string;
}

const esc = (v: unknown): string => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The fallback: the frames the adapter produced, as a table of their fields. */
export const genericView: ContractView = {
  svg(_input, frames, upto) {
    const shown = frames.slice(0, Math.max(0, Math.min(upto, frames.length))) as Record<string, unknown>[];
    if (!shown.length) return '<p data-contract-generic-trace>No steps yet.</p>';
    const cols = [...new Set(shown.flatMap((f) => Object.keys(f)))];
    const row = (f: Record<string, unknown>) => `<tr class="border-b border-gray-200 dark:border-gray-700">${cols.map((c) => `<td class="px-3 py-1 font-mono">${esc(f[c] ?? '')}</td>`).join('')}</tr>`;
    return `<div class="overflow-x-auto" tabindex="0" role="region" aria-label="The trace, step by step"><table data-contract-generic-trace class="w-full text-left text-xs text-gray-900 dark:text-gray-200"><thead class="bg-gray-50 text-gray-700 dark:bg-gray-700 dark:text-gray-300"><tr>${cols.map((c) => `<th scope="col" class="px-3 py-1">${esc(c)}</th>`).join('')}</tr></thead><tbody>${shown.map(row).join('')}</tbody></table></div>`;
  },
  // in Step the caption names the step shown, in the contract's own word for one (a Placement, an
  // Iterate): it said only the trace's length, so a reader stepping saw no step named, and the
  // browser gate's contract walk refused it for four contracts (run 49760828709)
  caption: (frames, at, mode, word = 'Step') => (mode === 'step'
    ? `${word} ${Math.max(0, Math.min(at, frames.length))} of ${frames.length} in the trace the script emitted.`
    : `${frames.length} step${frames.length === 1 ? '' : 's'} in the trace the script emitted.`),
};

const modules = import.meta.glob<{ ADAPTER: string; view: ContractView }>('./views/*.ts', { eager: true });
export const VIEWS: Record<string, ContractView> = Object.fromEntries(
  Object.values(modules).map((m) => [m.ADAPTER, m.view]));

export const viewFor = (adapter: string): ContractView => VIEWS[adapter] ?? genericView;

/** The picture and its caption, or why there is none: an edited script can emit rows a view cannot
 * read, and a view that throws would leave the picture of an earlier run standing. */
export function drawn(view: ContractView, run: { input: unknown; frames: readonly unknown[]; frameError: string | null }, upto: number, at: number, mode: string, word?: string): { svg: string; caption: string } | { error: string } {
  if (run.frameError) return { error: run.frameError };
  try { return { svg: view.svg(run.input, run.frames, upto), caption: captionOf(view, run.frames, at, mode, word) }; } catch (e) { return { error: e instanceof Error ? e.message : String(e) }; }
}

/** The caption of the picture drawn. Before the first step the picture is empty, and many views tell
 * step 1 there: such a view is asked what it says of a run without steps. */
export function captionOf(view: ContractView, frames: readonly unknown[], at: number, mode: string, word?: string): string {
  const told = view.caption(frames, at, mode, word);
  if (mode !== 'step' || at > 0 || !frames.length || told !== view.caption(frames, 1, mode, word)) return told;
  return view.caption([], 0, mode, word);
}
