/** Record a new page's V8 coverage until it, its context or the browser closes (AUDIT_COVERAGE=<dir>). */
export function cover(p: unknown): Promise<void>;
/** Take a page's V8 coverage now and start again, for a navigation the page makes itself. */
export function flushCoverage(p: unknown): Promise<void>;
