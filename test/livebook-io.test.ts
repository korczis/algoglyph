// The livebook's edges: gist references and reads (pinned revision, digest, size, raw files) and
// the worker client (answers by id, cancel, a trap ending the worker, a worker error, what it says of its
// start), and the manifest read before the lab has started.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { digestText, fetchGist, gistRoute, MAX_BYTES, parseGistRef } from '../src/livebook/gist';
import { START_MS, workerClient, type LabState } from '../src/livebook/client';
import { buildManifest, staticManifest } from '../src/livebook/manifest';

const ID = 'aa11bb22cc33dd44ee55ff6677889900';
const REV = '0123456789abcdef0123456789abcdef01234567';

describe('gist references', () => {
  it('reads an id, a page address with or without a revision, and an API address', () => {
    expect(parseGistRef(ID)).toEqual({ id: ID });
    expect(parseGistRef(`https://gist.github.com/someone/${ID}`)).toEqual({ id: ID });
    expect(parseGistRef(`https://gist.github.com/someone/${ID}/${REV}`)).toEqual({ id: ID, revision: REV });
    expect(parseGistRef(`https://api.github.com/gists/${ID}/${REV}`)).toEqual({ id: ID, revision: REV });
    expect(parseGistRef('https://example.com/x')).toBeNull();
    expect(parseGistRef('not a gist')).toBeNull();
    expect(gistRoute({ id: ID, revision: REV, digest: 'sha256:00' })).toBe(`#/book/gist/${ID}/${REV}?digest=sha256:00`);
  });
});

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('reading a gist', () => {
  it('pins the latest revision when none is named, and digests the text it read', async () => {
    const text = '# doc\n';
    const urls: string[] = [];
    const g = await fetchGist({ id: ID }, async (u) => {
      urls.push(u);
      return reply({ id: ID, owner: { login: 'someone' }, history: [{ version: REV }], files: { 'a.txt': { filename: 'a.txt', content: 'x' }, 'd.livemd': { filename: 'd.livemd', content: text, size: 6 } } });
    });
    expect(urls).toEqual([`https://api.github.com/gists/${ID}`]);
    expect(g).toMatchObject({ revision: REV, file: 'd.livemd', text, digest: digestText(text), owner: 'someone' });
  });

  it('reads a truncated file whole from its raw address', async () => {
    const g = await fetchGist({ id: ID, revision: REV }, async (u) => (u.startsWith('https://api')
      ? reply({ id: ID, files: { 'd.livemd': { filename: 'd.livemd', content: 'part', truncated: true, raw_url: 'https://raw/x', size: 10 } } })
      : new Response('whole text')));
    expect(g.text).toBe('whole text');
    expect(g.revision).toBe(REV);
  });

  it('refuses a missing gist, a gist with no document, and one that is too large', async () => {
    await expect(fetchGist({ id: ID }, async () => reply({}, 404))).rejects.toThrow(/no such public gist/);
    await expect(fetchGist({ id: ID, revision: REV }, async () => reply({ files: { 'a.py': { filename: 'a.py', content: '' } } }))).rejects.toThrow(/no \.livemd/);
    await expect(fetchGist({ id: ID, revision: REV }, async () => reply({ files: { 'd.livemd': { filename: 'd.livemd', content: '', size: MAX_BYTES + 1 } } }))).rejects.toThrow(/at most/);
    await expect(fetchGist({ id: ID }, async () => reply({ files: { 'd.livemd': { filename: 'd.livemd', content: 'x' } } }))).rejects.toThrow(/no revision/);
  });
});

/** A stand-in for the browser's Worker: answers what the test tells it to. */
class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onerror: ((ev: { preventDefault(): void }) => void) | null = null;
  posted: { id: number }[] = [];
  terminated = false;
  constructor() { FakeWorker.made.push(this); }
  postMessage(m: { id: number }) { this.posted.push(m); }
  terminate() { this.terminated = true; }
  answer(data: unknown) { this.onmessage?.({ data }); }
}

describe('the worker client', () => {
  afterEach(() => { vi.unstubAllGlobals(); FakeWorker.made = []; });

  it('answers each request by its id, and a fresh worker follows a cancel', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const c = workerClient();
    const a = c.ask({ op: 'manifest' });
    const b = c.ask({ op: 'views', value: 1 });
    const w = FakeWorker.made[0];
    w.answer({ id: w.posted[1].id, envelope: { ok: true, result: 'b' } });
    w.answer({ id: w.posted[0].id, envelope: { ok: true, result: 'a' } });
    expect(await a).toEqual({ ok: true, result: 'a' });
    expect(await b).toEqual({ ok: true, result: 'b' });
    expect(c.asked).toBe(2);
    const pending = c.ask({ op: 'manifest' });
    c.cancel();
    expect(await pending).toMatchObject({ ok: false, error: { code: 'cancelled', reason: 'cancelled' } });
    expect(w.terminated).toBe(true);
    void c.ask({ op: 'manifest' });
    expect(FakeWorker.made.length).toBe(2);
    c.close();
  });

  it('ends a worker whose module trapped, and answers what waited with lab_failed', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const c = workerClient();
    const first = c.ask({ op: 'eval', script: 'x' });
    const second = c.ask({ op: 'manifest' });
    const w = FakeWorker.made[0];
    w.answer({ id: w.posted[0].id, failed: 'RuntimeError: unreachable', trap: true });
    expect(await first).toMatchObject({ ok: false, error: { reason: 'lab_failed' } });
    expect(await second).toMatchObject({ ok: false, error: { reason: 'lab_failed' } });
    expect(w.terminated).toBe(true);
  });

  it('replaces a worker whose script never runs once, with what it was asked, and then gives up', async () => {
    vi.useFakeTimers();
    const { c, said, worker } = watched();
    const first = c.ask({ op: 'manifest' });
    const asked = worker().posted;
    await vi.advanceTimersByTimeAsync(START_MS);
    expect(FakeWorker.made.map((w) => w.terminated)).toEqual([true, false]);
    expect(worker().posted).toEqual(asked);
    // one that runs may take its time
    worker().answer({ up: true });
    await vi.advanceTimersByTimeAsync(10 * START_MS);
    expect(FakeWorker.made.length).toBe(2);
    expect(c.asked).toBe(0);
    worker().answer({ id: asked[0].id, envelope: { ok: true, result: 'late' } });
    expect(await first).toEqual({ ok: true, result: 'late' });
    c.close();
    const second = c.ask({ op: 'manifest' });
    await vi.advanceTimersByTimeAsync(2 * START_MS);
    expect(await second).toMatchObject({ ok: false, error: { reason: 'lab_failed', message: 'the lab did not load; evaluate again' } });
    expect(said).toEqual([['starting', ''], ['ready', ''], ['starting', ''], ['failed', 'its worker did not load']]);
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  it('turns a worker error into a lab_failed answer, never an unhandled one', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const c = workerClient();
    const p = c.ask({ op: 'manifest' });
    let prevented = false;
    FakeWorker.made[0].onerror?.({ preventDefault: () => { prevented = true; } });
    expect(await p).toMatchObject({ ok: false, error: { reason: 'lab_failed' } });
    expect(prevented).toBe(true);
  });

  /** A client, every state it said, and its newest worker. */
  const watched = () => {
    vi.stubGlobal('Worker', FakeWorker);
    const said: [LabState, string][] = [];
    const c = workerClient((state, why) => said.push([state, why]));
    return { c, said, worker: () => FakeWorker.made[FakeWorker.made.length - 1] };
  };

  it('says it is starting, then ready with the first answer, and starts one worker for both', async () => {
    const { c, said, worker } = watched();
    const up = c.ready();
    expect(c.ready()).toBe(up);
    void c.ask({ op: 'manifest' });
    expect(FakeWorker.made.length).toBe(1);
    expect(worker().posted.length).toBe(2);
    expect(said).toEqual([['starting', '']]);
    worker().answer({ id: worker().posted[0].id, envelope: { ok: true, result: [] } });
    worker().answer({ id: worker().posted[1].id, envelope: { ok: true, result: {} } });
    expect(await up).toEqual({ ok: true, result: [] });
    expect(said).toEqual([['starting', ''], ['ready', '']]);
    // a lab that has answered did start, whatever ends it later
    c.cancel();
    expect(said.length).toBe(2);
  });

  it('says why a start failed or was cancelled, and the next ready() starts a fresh worker', async () => {
    const { c, said, worker } = watched();
    const first = c.ready();
    worker().answer({ id: worker().posted[0].id, failed: 'bad module', trap: true });
    expect(await first).toMatchObject({ ok: false, error: { reason: 'lab_failed' } });
    const second = c.ready();
    worker().onerror?.({ preventDefault: () => undefined });
    expect(await second).toMatchObject({ ok: false, error: { reason: 'lab_failed' } });
    const third = c.ready();
    c.cancel();
    expect(await third).toMatchObject({ ok: false, error: { code: 'cancelled' } });
    // with no worker there is no start to end
    c.cancel();
    expect(FakeWorker.made.length).toBe(3);
    expect(said).toEqual([['starting', ''], ['failed', 'bad module'], ['starting', ''], ['failed', 'its worker did not load'], ['starting', ''], ['stopped', '']]);
  });
});

describe('the manifest read before the lab has started', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const text = readFileSync('public/capabilities.json', 'utf8');
  const serve = (body: string, status = 200) => vi.stubGlobal('fetch', async () => new Response(body, { status }));

  it('is the served file when that is this build\'s, byte for byte', async () => {
    serve(text);
    expect(await buildManifest()).toEqual(JSON.parse(text));
    expect(await staticManifest()).toEqual(JSON.parse(text));
  });

  it('is left to the lab when another build\'s is served, or none', async () => {
    serve(`${text} `);
    expect(await buildManifest()).toBeNull();
    serve('gone', 404);
    expect(await buildManifest()).toBeNull();
    await expect(staticManifest()).rejects.toThrow('capabilities.json: 404');
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    expect(await buildManifest()).toBeNull();
  });
});
