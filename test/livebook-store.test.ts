// What a livebook keeps in the browser (ADR 0036): results within RESULTS_LIMIT, least recently
// used out first, a draft never. The policy alone, then the store on a small IndexedDB; the browser
// gate's `book` section (scripts/lib/audit-book.mjs) drives the same on Chromium's.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { evict, RESULTS_LIMIT, sizeOf, type Use } from '../src/livebook/store';
import type { Result } from '../src/livebook/session';
import { FakeIdb, FakeKeyRange } from './support/idb';

const use = (fp: string, size: number, used: number): Use => ({ fp, size, used });

describe('the eviction policy', () => {
  it('removes the least recently used first, and no more than it must', () => {
    const stored = [use('new', 40, 9), use('old', 40, 1), use('mid', 40, 5)];
    expect(evict(stored, 100)).toEqual(['old']);
    expect(evict(stored, 79)).toEqual(['old', 'mid']);
    expect(stored.map((u) => u.fp)).toEqual(['new', 'old', 'mid']);
  });

  it('keeps everything at exactly the bound, and evicts one byte past it', () => {
    const stored = [use('a', 60, 1), use('b', 40, 2)];
    expect(evict(stored, 100)).toEqual([]);
    expect(evict(stored, 99)).toEqual(['a']);
    expect(evict([], 0)).toEqual([]);
  });

  it('never removes the result being written, even when the clock was set back', () => {
    expect(evict([use('later', 60, 100), use('written', 60, 1)], 100, 'written')).toEqual(['later']);
  });

  it('orders results with the same last use by fingerprint', () => {
    expect(evict([use('c', 10, 0), use('a', 10, 0), use('b', 10, 0)], 10)).toEqual(['a', 'b']);
  });

  it('is 50 MB, counted in bytes of text rather than characters', () => {
    expect(RESULTS_LIMIT).toBe(50_000_000);
    expect(sizeOf('é')).toBe(4);
  });
});

describe('the store', () => {
  let idb: FakeIdb;
  let store: typeof import('../src/livebook/store');
  const MB = 1_000_000;
  const result = (fp: string, bytes = 10) => ({ fp, value: 'x'.repeat(bytes) }) as unknown as Result;
  const kept = () => [...idb.stores.results.keys()].filter((k) => !k.startsWith('use:')).sort();
  const draft = (text: string, key = 'new') => ({ key, text, saved: '2026-12-22', title: 'T' });

  beforeEach(async () => {
    idb = new FakeIdb();
    vi.stubGlobal('indexedDB', idb);
    vi.stubGlobal('IDBKeyRange', FakeKeyRange);
    vi.resetModules();
    store = await import('../src/livebook/store');
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('evicts on the write that passes the bound, and a read counts as a use', async () => {
    for (const fp of ['a', 'b', 'c', 'd']) await store.idbCache.put(fp, result(fp, 12 * MB));
    expect(kept()).toEqual(['a', 'b', 'c', 'd']);
    expect((await store.idbCache.get('a'))!.fp).toBe('a');
    await store.idbCache.put('e', result('e', 12 * MB));
    expect(kept()).toEqual(['a', 'c', 'd', 'e']);
    expect([...idb.stores.results.keys()].filter((k) => k.startsWith('use:')).sort()).toEqual(['use:a', 'use:c', 'use:d', 'use:e']);
    expect(await store.idbCache.get('b')).toBeUndefined();
  });

  it('never removes a draft, nor counts one', async () => {
    const big = draft('d'.repeat(60 * MB));
    expect(await store.saveDraft(big)).toBe(true);
    idb.opened = [];
    for (const fp of ['a', 'b', 'c']) await store.idbCache.put(fp, result(fp, 20 * MB));
    expect(kept()).toEqual(['b', 'c']);
    expect(await store.loadDraft('new')).toEqual(big);
    expect(idb.opened.filter((t) => t !== 'results:readwrite')).toEqual(['drafts:readonly']);
  });

  it('reads results an older build kept, and sends them out first', async () => {
    idb.stores = { drafts: new Map([['new', draft('mine')]]), results: new Map([['old1', result('old1', 20 * MB)], ['old2', result('old2', 20 * MB)], ['old3', result('old3', 5 * MB)]]) };
    // reading one gives it a use, so it is no longer among the first to go
    expect((await store.idbCache.get('old1'))!.fp).toBe('old1');
    await store.idbCache.put('new', result('new', 20 * MB));
    expect(kept()).toEqual(['new', 'old1', 'old3']);
    expect(idb.stores.results.get('use:old3')).toMatchObject({ used: 0, size: sizeOf(result('old3', 5 * MB)) });
    expect(await store.drafts()).toEqual([draft('mine')]);
    // the version older builds open: a higher one would lock them, and their drafts, out
    expect(idb.versions).toEqual([1]);
  });

  it('does not keep a result bigger than the bound, and removes nothing for it', async () => {
    await store.idbCache.put('small', result('small'));
    await store.idbCache.put('huge', result('huge', RESULTS_LIMIT));
    expect(kept()).toEqual(['small']);
  });

  it('answers a run when the store refuses a result or the note of a use', async () => {
    await store.idbCache.put('a', result('a'));
    idb.refuses = (s) => s === 'results';
    await store.idbCache.put('b', result('b'));
    expect(kept()).toEqual(['a']);
    expect((await store.idbCache.get('a'))!.fp).toBe('a');
  });

  it('gives the stored results up for a draft the full store refused', async () => {
    await store.idbCache.put('a', result('a'));
    idb.refuses = (s) => s === 'drafts' && idb.stores.results.size > 0;
    expect(await store.saveDraft(draft('mine'))).toBe(true);
    expect(kept()).toEqual([]);
    expect((await store.loadDraft('new'))!.text).toBe('mine');
  });

  it('says when a draft could not be kept, and keeps the one it had', async () => {
    await store.saveDraft(draft('first'));
    idb.refuses = (s) => s === 'drafts';
    expect(await store.saveDraft(draft('second'))).toBe(false);
    expect((await store.loadDraft('new'))!.text).toBe('first');
  });

  it('does not write a refused draft again over a later one, or after it was dropped', async () => {
    let refused = 0;
    idb.refuses = (s) => s === 'drafts' && refused++ === 0;
    const first = store.saveDraft(draft('first'));
    const second = store.saveDraft(draft('second'));
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect((await store.loadDraft('new'))!.text).toBe('second');
    refused = 0;
    const third = store.saveDraft(draft('third'));
    await Promise.all([third, store.dropDraft('new')]);
    expect(await store.loadDraft('new')).toBeUndefined();
  });

  it('works with no IndexedDB, and says that a draft is not kept', async () => {
    vi.stubGlobal('indexedDB', undefined);
    vi.resetModules();
    const none = await import('../src/livebook/store');
    await none.idbCache.put('a', result('a'));
    expect(await none.idbCache.get('a')).toBeUndefined();
    expect(await none.saveDraft(draft('x'))).toBe(false);
    expect(await none.drafts()).toEqual([]);
  });
});
