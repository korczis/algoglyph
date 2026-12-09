/** Record a new page's V8 coverage until it, its context or the browser closes (AUDIT_COVERAGE=<dir>). */
export function cover(p: unknown): Promise<void>;
