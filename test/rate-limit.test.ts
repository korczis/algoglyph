// A production check stopped by GitHub Pages' 429 is run again; every other failure is a finding.
import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain module of the scripts
import { refusals, whileLimited } from '../scripts/lib/rate-limit.mjs';

const answer = (status: number) => ({ status: () => status, url: () => `https://h/${status}` });

describe('the refusals of a case', () => {
  it('names each refused request and tells a 429 from the rest', () => {
    const ctx = new EventEmitter();
    const r = refusals(ctx);
    ctx.emit('response', answer(200));
    expect([r.limited(), r.text()]).toEqual([false, '; no request was refused']);
    ctx.emit('response', answer(404));
    ctx.emit('requestfailed', { failure: () => ({ errorText: 'net::ERR_ABORTED' }), url: () => 'https://h/a' });
    ctx.emit('requestfailed', { failure: () => null, url: () => 'https://h/b' });
    expect([r.limited(), r.text()]).toEqual([false, '; 3 request(s) refused: 404 https://h/404, net::ERR_ABORTED https://h/a, failed https://h/b']);
    ctx.emit('response', answer(429));
    expect(r.limited()).toBe(true);
  });
});

describe('a case that may be rate limited', () => {
  /** Runs a case that answers `runs` in turn, each [failed, limited], after one earlier finding. */
  const play = async (runs: [boolean, boolean][]) => {
    const failures = ['earlier'];
    const slept: number[] = [];
    const said: string[] = [];
    let n = 0;
    await whileLimited(failures, async () => {
      const [failed, limited] = runs[n++];
      if (failed) failures.push(`run ${n}`);
      return limited;
    }, { pause: 5000, say: (m: string) => said.push(m), sleep: async (ms: number) => { slept.push(ms); } });
    return { failures, n, slept, said: said.length };
  };

  it('is run again after a pause, and its later pass counts', async () => {
    expect(await play([[true, true], [false, false]])).toEqual({ failures: ['earlier'], n: 2, slept: [5000], said: 1 });
  });
  it('is a finding when it is still refused at the last run', async () => {
    expect(await play([[true, true], [true, true], [true, true]])).toEqual({ failures: ['earlier', 'run 3'], n: 3, slept: [5000, 5000], said: 2 });
  });
  it('is not run again when it failed for another reason, or passed in spite of a 429', async () => {
    expect(await play([[true, false]])).toEqual({ failures: ['earlier', 'run 1'], n: 1, slept: [], said: 0 });
    expect(await play([[false, true]])).toEqual({ failures: ['earlier'], n: 1, slept: [], said: 0 });
  });
  it('waits for real by default', async () => {
    const failures: string[] = [];
    let n = 0;
    await whileLimited(failures, async () => { if (n++ === 0) failures.push('x'); return n === 1; }, { pause: 1 });
    expect([n, failures]).toEqual([2, []]);
  });
});
