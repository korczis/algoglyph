// What a session keeps in this browser (IndexedDB, database `algoglyph-livebook`): results by
// fingerprint, so a reopened document shows what is still valid as cached; and local drafts of
// documents. Stored results stay within RESULTS_LIMIT, least recently used out first; a draft is
// never removed to make room (ADR 0036). Nothing here enters a link or a shared document. Without IndexedDB (a private window
// may refuse it) everything works the same and nothing is kept.
import type { Cache, Result } from './session';

const DB = 'algoglyph-livebook';
// Still 1. A second version would wait for every open tab of an older build to close, and that
// tab could not open the database again, its drafts included. What eviction needs is kept beside
// the results instead, under keys an older build never asks for (USE).
const VERSION = 1;
const STORES = ['results', 'drafts'] as const;
type StoreName = typeof STORES[number];

/** The most the stored results may take, in bytes of their JSON text: 50 MB (ADR 0036). */
export const RESULTS_LIMIT = 50_000_000;

/** One stored result's size and last use, kept in `results` under `use:<fingerprint>`. */
export interface Use { fp: string; size: number; used: number }
const USE = 'use:';
/** Every key that starts with USE (';' is the character after ':'). */
const uses = () => IDBKeyRange.bound(USE, 'use;', false, true);

/** The fingerprints to remove, least recently used first, until the rest fit in `limit`. `keep`,
 * the result being written, is never one of them, whatever the clock says. */
export function evict(stored: Use[], limit: number, keep?: string): string[] {
  let total = stored.reduce((n, u) => n + u.size, 0);
  const out: string[] = [];
  for (const u of [...stored].sort((a, b) => a.used - b.used || (a.fp < b.fp ? -1 : 1))) {
    if (total <= limit) break;
    if (u.fp === keep) continue;
    total -= u.size;
    out.push(u.fp);
  }
  return out;
}

export const sizeOf = (r: unknown): number => new Blob([JSON.stringify(r)]).size;

let last = 0;
/** The time of a use: never the same twice in a tab, so two uses always have an order. */
const now = () => (last = Math.max(last + 1, Date.now()));

let opened: Promise<IDBDatabase | null> | null = null;

function db(): Promise<IDBDatabase | null> {
  opened ??= new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
  return opened;
}

const ask = <T>(req: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

/** One transaction on one store. It never rejects: a store that fails or is full is a store that
 * kept nothing. `kept` says the transaction committed; a full disk is often only refused then. */
async function tx<T>(store: StoreName, mode: IDBTransactionMode, work: (s: IDBObjectStore) => Promise<T>): Promise<{ value?: T; kept: boolean }> {
  const d = await db();
  if (!d) return { kept: false };
  try {
    const t = d.transaction(store, mode);
    const end = new Promise<boolean>((resolve) => {
      t.oncomplete = () => resolve(true);
      t.onabort = () => resolve(false);
    });
    const value = await work(t.objectStore(store));
    return { value, kept: await end };
  } catch {
    return { kept: false };
  }
}

/** Results by fingerprint, in IndexedDB. */
export const idbCache: Cache = {
  async get(fp) {
    const read = await tx('results', 'readwrite', async (s) => {
      const r = await ask<Result | undefined>(s.get(fp));
      if (!r) return undefined;
      // a read is a use; when it cannot be written down, the result is still the answer
      const u = await ask<Use | undefined>(s.get(USE + fp));
      s.put({ fp, size: u?.size ?? sizeOf(r), used: now() } satisfies Use, USE + fp);
      return r;
    });
    return read.value;
  },
  async put(fp, r) {
    // drafts are in a store this transaction does not open: eviction cannot reach one
    await tx('results', 'readwrite', async (s) => {
      const size = sizeOf(r);
      // it would push out every other result and still not fit
      if (size > RESULTS_LIMIT) return;
      s.put(r, fp);
      s.put({ fp, size, used: now() } satisfies Use, USE + fp);
      const stored = await ask<Use[]>(s.getAll(uses()));
      const known = new Set(stored.map((u) => u.fp));
      for (const key of await ask(s.getAllKeys()) as string[]) {
        if (key.startsWith(USE) || known.has(key)) continue;
        // kept by a build that wrote no size: measured once, and first to go, its last use unknown
        const u: Use = { fp: key, size: sizeOf(await ask(s.get(key))), used: 0 };
        s.put(u, USE + key);
        stored.push(u);
      }
      for (const old of evict(stored, RESULTS_LIMIT, fp)) {
        s.delete(old);
        s.delete(USE + old);
      }
    });
  },
};

export interface Draft { key: string; text: string; saved: string; title: string }

/** The last write asked for each draft: an earlier one that failed is not tried again over it. */
const turns = new Map<string, number>();
const turn = (key: string) => {
  const n = (turns.get(key) ?? 0) + 1;
  turns.set(key, n);
  return n;
};

/** Keep a draft. When the store refuses it (full), the stored results give way, since they can be
 * computed again, and it is tried once more. False: this browser does not hold the draft. */
export async function saveDraft(d: Draft): Promise<boolean> {
  const mine = turn(d.key);
  const write = async () => (await tx('drafts', 'readwrite', (s) => ask(s.put(d, d.key)))).kept;
  if (await write()) return true;
  await tx('results', 'readwrite', (s) => ask(s.clear()));
  const later = () => turns.get(d.key) !== mine;
  return later() || await write() || later();
}

export async function loadDraft(key: string): Promise<Draft | undefined> {
  return (await tx('drafts', 'readonly', (s) => ask<Draft | undefined>(s.get(key)))).value;
}

export async function drafts(): Promise<Draft[]> {
  return (await tx('drafts', 'readonly', (s) => ask<Draft[]>(s.getAll()))).value ?? [];
}

export async function dropDraft(key: string): Promise<void> {
  turn(key);
  await tx('drafts', 'readwrite', (s) => ask(s.delete(key)));
}

/** A cache in memory, for tests and for a browser without IndexedDB. */
export function memoryCache(): Cache & { map: Map<string, Result> } {
  const map = new Map<string, Result>();
  return { map, async get(fp) { return map.get(fp); }, async put(fp, r) { map.set(fp, r); } };
}
