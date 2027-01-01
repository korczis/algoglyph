// What a page went through, for a check that gives up on it: its uncaught errors, its console errors,
// the requests that failed and those still without an answer, and what `state` reads off the page. A
// timeout alone names the thing waited for and nothing about why it did not come.

/** How long a page that no longer answers may hold the report. */
const ANSWER_MS = 10_000;

/** Listens to `p` from now on; `says(state)` is one line per thing seen. `state` runs in the page. */
export function witness(p) {
  const errors = [], console = [], failed = [], pending = new Map();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.push(m.text()); });
  p.on('request', (r) => pending.set(r, Date.now()));
  p.on('requestfinished', (r) => pending.delete(r));
  p.on('requestfailed', (r) => { pending.delete(r); failed.push(`${r.url()} (${r.failure()?.errorText ?? 'no reason given'})`); });
  return {
    errors,
    async says(state, wait = ANSWER_MS) {
      let timer;
      const late = new Promise((done) => { timer = setTimeout(() => done(`no answer within ${wait} ms: its main thread is busy`), wait); });
      const shows = await Promise.race([p.evaluate(state).then((v) => JSON.stringify(v), (e) => `not readable: ${e.message.split('\n')[0]}`), late]);
      clearTimeout(timer);
      const list = (name, all) => `${name}: ${all.length ? all.join(' | ') : 'none'}`;
      return [
        list('page errors', errors), list('console errors', console), list('failed requests', failed),
        list('requests without an answer', [...pending].map(([r, at]) => `${r.url()} (${Date.now() - at} ms)`)),
        `the page shows: ${shows}`,
      ];
    },
  };
}
