export function readOwed(root: string): { owed: Record<string, string[]>; exempt: Record<string, Record<string, string>> } | null;
