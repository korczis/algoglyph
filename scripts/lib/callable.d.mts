interface FacetLike { from?: string; entries: string[] }
interface ModelLike { facets: readonly FacetLike[]; entries: readonly { id: string; status: string }[] }
export function callableFacet(model: ModelLike): FacetLike | undefined;
export function callableOf(model: ModelLike): { ids: string[]; live: number };
export function callableAt(root: string, rev: string): string[];
export function defaultBase(root: string): string;
export function callableRefusal(now: readonly string[], base: readonly string[]): string | null;
