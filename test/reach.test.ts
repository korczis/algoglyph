import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserReach, LONGEST_MS, readInReach, SETTLE_MS, type Reach } from '../src/core/reach';

const URL_ = 'https://example.test/sources/plates/dijkstra.json';
const left = () => new Error('left');

/** A browser whose network and cache the test decides; its pauses take no time and are written down. */
function browser(online: boolean, held: boolean, over: Partial<Reach> = {}) {
  const events = new EventTarget();
  const state = { online, held };
  const pauses: number[] = [];
  const reach: Reach = {
    online: () => state.online,
    held: vi.fn(async () => state.held),
    events,
    fetch: vi.fn(async () => new Response('{}')),
    pause: async (ms) => { pauses.push(ms); },
    ...over,
  };
  const back = () => { state.online = true; events.dispatchEvent(new Event('online')); };
  return { state, reach, pauses, back };
}
const signal = () => new AbortController().signal;

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('readInReach', () => {
  it('reads at once with a network and asks no cache', async () => {
    const { reach, pauses } = browser(true, false);
    const waiting = vi.fn();
    expect((await readInReach(URL_, signal(), waiting, reach)).ok).toBe(true);
    expect([reach.held, waiting].map((f) => vi.mocked(f).mock.calls.length)).toEqual([0, 0]);
    expect(pauses).toEqual([]);
  });

  it('reads the copy of a file read before without a network', async () => {
    const { reach } = browser(false, true);
    const waiting = vi.fn();
    expect((await readInReach(URL_, signal(), waiting, reach)).ok).toBe(true);
    expect(reach.held).toHaveBeenCalledWith(URL_);
    expect(waiting).not.toHaveBeenCalled();
  });

  it('asks for nothing while it waits, says so once, and reads when the network has settled', async () => {
    const { reach, pauses, back } = browser(false, false);
    const waiting = vi.fn();
    const read = readInReach(URL_, signal(), waiting, reach);
    await vi.waitFor(() => expect(waiting).toHaveBeenCalledTimes(1));
    expect(reach.fetch).not.toHaveBeenCalled();
    back();
    expect((await read).ok).toBe(true);
    expect(pauses).toEqual([SETTLE_MS]);
  });

  it('waits again, saying nothing new, when the network goes while it settles', async () => {
    const b = browser(false, false, { pause: async () => { if (first) { first = false; b.state.online = false; } } });
    let first = true;
    const waiting = vi.fn();
    const read = readInReach(URL_, signal(), waiting, b.reach);
    await vi.waitFor(() => expect(waiting).toHaveBeenCalledTimes(1));
    b.back();
    await vi.waitFor(() => expect(b.reach.held).toHaveBeenCalledTimes(2));
    expect(b.reach.fetch).not.toHaveBeenCalled();
    await Promise.resolve();
    b.back();
    expect((await read).ok).toBe(true);
    expect(waiting).toHaveBeenCalledTimes(1);
  });

  it('repeats a read that fails after the wait, with pauses that double up to the longest', async () => {
    let left_ = 7;
    const { reach, pauses, back } = browser(false, false, { fetch: async () => { if (left_-- > 0) throw new TypeError('Failed to fetch'); return new Response('{}'); } });
    const waiting = vi.fn();
    const read = readInReach(URL_, signal(), waiting, reach);
    await vi.waitFor(() => expect(waiting).toHaveBeenCalled());
    back();
    expect((await read).ok).toBe(true);
    expect(pauses).toEqual([1000, 2000, 4000, 8000, 16_000, LONGEST_MS, LONGEST_MS, LONGEST_MS]);
  });

  it('fails as fetch does when it never had to wait', async () => {
    const { reach, pauses } = browser(true, false, { fetch: async () => { throw new TypeError('Failed to fetch'); } });
    await expect(readInReach(URL_, signal(), undefined, reach)).rejects.toThrow('Failed to fetch');
    expect(pauses).toEqual([]);
  });

  it('does not wait for a network that came back while the cache was asked', async () => {
    const b = browser(false, false, { held: async () => { b.state.online = true; return false; } });
    const waiting = vi.fn();
    expect((await readInReach(URL_, signal(), waiting, b.reach)).ok).toBe(true);
    expect(waiting).not.toHaveBeenCalled();
  });

  it('ends with the page that asked: before, during the look, while it says so, and between two reads', async () => {
    await expect(readInReach(URL_, AbortSignal.abort(left()), undefined, browser(true, true).reach)).rejects.toThrow('left');
    const look = new AbortController();
    await expect(readInReach(URL_, look.signal, undefined, browser(false, false, { held: async () => { look.abort(left()); return false; } }).reach)).rejects.toThrow('left');
    const said = new AbortController();
    await expect(readInReach(URL_, said.signal, () => said.abort(left()), browser(false, false).reach)).rejects.toThrow('left');
    const between = new AbortController();
    const b = browser(false, false, { fetch: async () => { between.abort(left()); throw new TypeError('Failed to fetch'); } });
    const read = readInReach(URL_, between.signal, () => queueMicrotask(b.back), b.reach);
    await expect(read).rejects.toThrow('Failed to fetch');
  });

  it('reads the browser itself: its network, its caches, its fetch and a pause that an end cuts', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(browserReach.online()).toBe(false);
    vi.stubGlobal('caches', undefined);
    expect(await browserReach.held(URL_)).toBe(false);
    vi.stubGlobal('caches', { match: async (u: string) => (u === URL_ ? new Response('{}') : undefined) });
    expect(await browserReach.held(URL_)).toBe(true);
    expect(await browserReach.held(`${URL_}x`)).toBe(false);
    vi.stubGlobal('fetch', async (u: string) => new Response(u));
    expect(await (await readInReach(URL_, signal())).text()).toBe(URL_);
    vi.useFakeTimers();
    // with a network, a request that is lost is made again, and so is one that is never answered
    vi.stubGlobal('navigator', { onLine: true });
    let asked = 0;
    vi.stubGlobal('fetch', (u: string, { signal: s }: { signal: AbortSignal }) => {
      asked++;
      if (asked === 1) return Promise.reject(new TypeError('Failed to fetch'));
      if (asked === 3) return new Promise((_, no) => { s.addEventListener('abort', () => no(s.reason as Error)); });
      return Promise.resolve(new Response(u));
    });
    const again = readInReach(URL_, signal());
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await (await again).text()).toBe(URL_);
    const heardAgain = readInReach(URL_, signal());
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await (await heardAgain).text()).toBe(URL_);
    expect(asked).toBe(4);
    const slept = browserReach.pause(SETTLE_MS, signal());
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    await slept;
    const ctl = new AbortController();
    const cut = expect(browserReach.pause(SETTLE_MS, ctl.signal)).rejects.toThrow('left');
    ctl.abort(left());
    await cut;
    expect(vi.getTimerCount()).toBe(0);
  });
});
