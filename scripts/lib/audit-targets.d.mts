export interface Small { role: string; size: string; says: string }
export interface Allowed { kind: string; role: string; max: number; because: string }
export const config: { min_px: number; min_text_px: number; settle_ms: number; allowed: Allowed[] };
export function kindOf(route: string): string;
export function onePerKind(routes: readonly string[]): string[];
export function sizes(p: import('playwright-core').Page, cfg?: { min_px: number; min_text_px: number }): Promise<{ judged: number; own: number; small: Small[]; text: Small[]; over: number }>;
export function judge(m: { small: Small[]; text: Small[]; over: number }, kind: string, allowed?: readonly Allowed[], used?: Set<Allowed>): string[];
