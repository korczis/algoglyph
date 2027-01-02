export interface FolderTool { id: string; via: 'origin.path' | 'catalogue'; evidence: string }
export interface CapabilityLike { id: string; catalogue?: string[]; cell?: { origin?: { kind?: string; path?: string; lab?: string } } }
export function folderTools(folders: readonly string[], capabilities: readonly CapabilityLike[], declared?: Map<string, string>):
  { tools: Map<string, FolderTool[]>; errors: string[] };
export function parseReasons(text: string): { reasons: Map<string, string>; errors: string[] };
export function judgeFolders(folders: readonly string[], tools: Map<string, FolderTool[]>, reasons: Map<string, string>): {
  covered: string[];
  uncovered: { folder: string; reason: string | null }[];
  missing: string[];
  stale: { folder: string; why: string }[];
};
export function overCeilings(columns: readonly string[], gaps: Record<string, readonly string[]>, ceilings: Record<string, { max: number }>): string[];
export function toolName(id: string): string;
export function toolTargets(c: CapabilityLike): { id: string; via: 'origin.path' | 'catalogue'; evidence: string }[];
export function entryTools(ids: readonly string[], capabilities: readonly CapabilityLike[]): Map<string, string[]>;
export const OWES_PACKAGE: string;
export function withOwed(reasons: Map<string, string>, folders: string[], tools: Map<string, unknown[]>, owed: Record<string, string[]>): Map<string, string>;
export function judgeTools(capabilities: readonly CapabilityLike[], entries: ReadonlySet<string>, written: Map<string, string>, derived?: Map<string, string>): string[];
export function labReasons(capabilities: readonly CapabilityLike[], entriesOf: (lab: string) => string[]): Map<string, string>;
