// A deployed site behind GitHub Pages refuses an address that asks too often with 429. That says
// nothing about the site, so a case it stopped is run again after a pause; a case that failed for
// any other reason is a finding at once, and one still refused after the last run is one too.
const PAUSE_MS = 60_000;

/** The requests refused while a case ran in `ctx`, its service worker's included (Playwright reports
 * them on the context): without them a stopped case names a timeout and not its cause. */
export function refusals(ctx) {
  const seen = [];
  let limited = false;
  ctx.on('response', (r) => {
    if (r.status() === 429) limited = true;
    if (r.status() >= 400) seen.push(`${r.status()} ${r.url()}`);
  });
  ctx.on('requestfailed', (r) => seen.push(`${r.failure()?.errorText ?? 'failed'} ${r.url()}`));
  return {
    limited: () => limited,
    text: () => (seen.length ? `; ${seen.length} request(s) refused: ${seen.slice(0, 5).join(', ')}` : '; no request was refused'),
  };
}

/** Runs `run`, which adds its findings to `failures` and answers whether a request got 429. */
export async function whileLimited(failures, run, { tries = 3, pause = PAUSE_MS, say = () => {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const before = failures.length;
  for (let n = 1; ; n++) {
    const limited = await run();
    if (!limited || failures.length === before || n === tries) return;
    say(`answered 429 (too many requests), run ${n} of ${tries}; again in ${pause / 1000} s`);
    failures.length = before;
    await sleep(pause);
  }
}
