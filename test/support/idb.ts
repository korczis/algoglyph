// A small IndexedDB for src/livebook/store.ts in Node: two object stores, transactions that commit
// once nothing is pending and roll back when a request fails, and a disk that can refuse a write.
// The real one is driven by the browser gate (scripts/lib/audit-book.mjs).
type Row = [string, unknown];
interface Range { lower: string; upper: string }
class Req { result: unknown; error: unknown; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void }

export class FakeIdb {
  stores: Record<string, Map<string, unknown>> = {};
  /** The stores each transaction opened, in order. */
  opened: string[] = [];
  /** Says whether the disk refuses this write. */
  refuses: (store: string, key: string) => boolean = () => false;
  versions: number[] = [];

  open(_name: string, version: number): Req {
    this.versions.push(version);
    const req = new Req();
    const fresh = Object.keys(this.stores).length === 0;
    req.result = {
      objectStoreNames: { contains: (s: string) => s in this.stores },
      createObjectStore: (s: string) => { this.stores[s] = new Map(); },
      transaction: (s: string, mode: string) => this.begin(s, mode),
    };
    setTimeout(() => { if (fresh) req.onupgradeneeded?.(); req.onsuccess?.(); });
    return req;
  }

  private begin(name: string, mode: string) {
    this.opened.push(`${name}:${mode}`);
    const rows = this.stores[name];
    const before = new Map(rows);
    const queue: { req: Req; run: () => unknown }[] = [];
    const t: { oncomplete?: () => void; onabort?: () => void; objectStore: () => unknown } = { objectStore: () => store };
    const next = () => {
      const q = queue.shift();
      if (!q) return t.oncomplete?.();
      try {
        q.req.result = q.run();
        q.req.onsuccess?.();
      } catch (e) {
        rows.clear();
        for (const [k, v] of before) rows.set(k, v);
        for (const x of [q, ...queue]) { x.req.error = e; x.req.onerror?.(); }
        return t.onabort?.();
      }
      setTimeout(next);
    };
    setTimeout(next);
    const req = (run: () => unknown) => { const r = new Req(); queue.push({ req: r, run }); return r; };
    const sorted = (range?: Range): Row[] => [...rows].filter(([k]) => !range || (k >= range.lower && k < range.upper)).sort(([a], [b]) => (a < b ? -1 : 1));
    const store = {
      get: (k: string) => req(() => rows.get(k)),
      getAll: (range?: Range) => req(() => sorted(range).map(([, v]) => v)),
      getAllKeys: () => req(() => sorted().map(([k]) => k)),
      put: (v: unknown, k: string) => req(() => { if (this.refuses(name, k)) throw new Error('QuotaExceededError'); rows.set(k, v); }),
      delete: (k: string) => req(() => { rows.delete(k); }),
      clear: () => req(() => { rows.clear(); }),
    };
    return t;
  }
}

export const FakeKeyRange = { bound: (lower: string, upper: string): Range => ({ lower, upper }) };
