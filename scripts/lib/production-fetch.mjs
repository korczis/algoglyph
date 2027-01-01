// Reading a deployed site for its checks (.github/workflows/verify.yml): what is not there is told
// apart from what the host did not answer this time.
//
// Only 404 and 410 say that a file is missing, and they are believed at once. A request refused for
// its rate (429), a server's own failure (408, 425, 5xx), a dropped connection and an answer that does
// not come are asked for again, after a pause that doubles and is never shorter than the host's
// Retry-After. What still fails, like any other status, is an error that names the address and the
// status: no caller can take it for a page it saw, nor for a page that is missing.
// One of 5,039 pages of production was once reported as unresolved while it answered 200 (job 164387342857).
import { setTimeout as wait } from 'node:timers/promises';

const MISSING = [404, 410];
const AGAIN = [408, 425, 429];
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** The pause a Retry-After asks for, in ms: seconds or a date; 0 without one that can be read. */
export function retryAfter(value, now = Date.now()) {
  if (!value?.trim()) return 0;
  const ms = /^\s*\d+\s*$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  return ms > 0 ? ms : 0;
}

/**
 * A reader of one check's run. `read(url, init)` resolves to { status, missing, bytes, text() } for a
 * page that answered 2xx or that is missing, and throws for everything else. An address is asked for
 * `tries` times, with pauses from `first` ms; no single pause is longer than `longest`, and all pauses
 * of the run together not longer than `total`, so a host that is down ends the check instead of
 * holding it. One request is given up after `patience` ms.
 */
export function productionReader({ tries = 5, first = 1000, longest = 60_000, total = 300_000, patience = 60_000, log = () => undefined } = {}) {
  let waited = 0;
  return async function read(url, init = {}) {
    for (let n = 1; ; n++) {
      let said, asks = 0;
      try {
        const res = await fetch(url, { ...init, signal: AbortSignal.timeout(patience) });
        // read here: a connection can drop in the middle of a body too
        const bytes = new Uint8Array(await res.arrayBuffer());
        const missing = MISSING.includes(res.status);
        if (res.ok || missing) return { status: res.status, missing, bytes, text: () => new TextDecoder().decode(bytes) };
        said = `answered ${res.status}`;
        if (!AGAIN.includes(res.status) && res.status < 500) throw Object.assign(new Error(`${url} ${said}`), { settled: true });
        asks = retryAfter(res.headers.get('retry-after'));
      } catch (e) {
        if (e.settled) throw e;
        said = e.name === 'TimeoutError' ? `gave no answer within ${patience} ms` : `could not be read (${e.cause?.code ?? e.cause?.message ?? e.message})`;
      }
      const pause = Math.max(first * 2 ** (n - 1), asks);
      const end = (why) => new Error(`${url} ${said}, asked ${times(n)}${why}`);
      if (n >= tries) throw end('');
      if (pause > longest) throw end(`; the next request would have to wait ${Math.round(pause / 1000)} s, longer than ${longest / 1000} s`);
      if (waited + pause > total) throw end(`; this check has already waited ${Math.round(waited / 1000)} s for its host`);
      waited += pause;
      log(`${url} ${said}; asked again in ${pause} ms`);
      await wait(pause);
    }
  };
}

/** `get(path, as)` of a check that needs each file it asks for: its text or bytes, past the host's cache. */
export function productionFile(base, read = productionReader({ log: console.log })) {
  const bust = `nocache=${Date.now()}`;
  return async (path, as = 'text') => {
    const url = `${base}${path}${path.includes('?') ? '&' : '?'}${bust}`;
    const page = await read(url);
    if (page.missing) throw new Error(`${url} answered ${page.status}`);
    return as === 'bytes' ? page.bytes : page.text();
  };
}
