export const POSES: (number | null)[];
export const MAX_ERROR: number;
export function armPlates(root?: string): string[];
export function judgeAngles(read: (number | null | undefined)[], poses?: (number | null)[]): string[];
export function judgeRequests(sent: { method: string; url: string }[], base: string, files: string[]): string[];
export function auditArm(opts: Record<string, unknown>): Promise<void>;
