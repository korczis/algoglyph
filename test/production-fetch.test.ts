// What a check of production makes of each answer (scripts/lib/production-fetch.mjs), and what the gate
// of the site files then says (scripts/site-files-check.mjs --url), against a small server here: a page
// that is missing is told apart from one the host did not answer for this time.
import { spawn } from 'node:child_process';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { productionFile, productionReader, retryAfter } from '../scripts/lib/production-fetch.mjs';
import { judgeServed, sample, siteFiles, SITE_FILES, SITEMAP } from '../scripts/lib/site-files.mjs';

type Answer = (req: IncomingMessage, res: ServerResponse, n: number) => void;
let answer: Answer;
const asked: string[] = [];
const at: number[] = [];
const server = createServer((req, res) => {
  const path = new URL(req.url!, 'http://host').pathname.slice(1);
  asked.push(`${req.method} ${path}`);
  at.push(performance.now());
  answer(req, res, asked.filter((a) => a.endsWith(` ${path}`)).length);
});
await new Promise<void>((r) => { server.listen(0, '127.0.0.1', r); });
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
afterAll(() => { server.close(); server.closeAllConnections(); });
beforeEach(() => { asked.length = 0; at.length = 0; });

const status = (code: number, head = {}): Answer => (_req, res) => { res.writeHead(code, head).end('said'); };
const first = (n: number, bad: Answer): Answer => (req, res, k) => (k <= n ? bad : status(200))(req, res, k);
const drop: Answer = (req) => { req.socket.destroy(); };
const quick = (more = {}) => productionReader({ first: 2, ...more });

describe('one address of a deployed site', () => {
  it.each([
    ['429', status(429)], ['503', status(503)], ['a dropped connection', drop],
    ['a body that breaks off', ((_req, res) => { res.writeHead(200, { 'content-length': 99 }); res.write('half', () => res.destroy()); }) as Answer],
  ])('%s, then 200: the page is read, whole', async (_what, bad) => {
    answer = first(2, bad);
    const page = await quick()(`${base}a`);
    expect([page.status, page.missing, page.text(), asked.length]).toEqual([200, false, 'said', 3]);
  });

  it.each([404, 410])('%i is a missing page at once', async (code) => {
    answer = status(code);
    expect(await quick()(`${base}a`)).toMatchObject({ status: code, missing: true });
    expect(asked).toHaveLength(1);
  });

  it('an address never answered is an error with its status and the number of requests', async () => {
    answer = status(429);
    await expect(quick()(`${base}a`)).rejects.toThrow(new Error(`${base}a answered 429, asked 5 times`));
    expect(asked).toHaveLength(5);
    answer = status(503);
    await expect(quick({ tries: 2 })(`${base}b`)).rejects.toThrow(new Error(`${base}b answered 503, asked twice`));
    answer = drop;
    await expect(quick({ tries: 2 })(`${base}c`)).rejects.toThrow(/c could not be read \((ECONNRESET|UND_ERR_SOCKET|other side closed)\), asked twice$/);
    answer = () => undefined;
    await expect(quick({ tries: 2, patience: 50 })(`${base}d`)).rejects.toThrow(new Error(`${base}d gave no answer within 50 ms, asked twice`));
  });

  it('another refusal is neither a page nor a missing one, and is not asked for again', async () => {
    answer = status(403);
    await expect(quick()(`${base}a`)).rejects.toThrow(/a answered 403$/);
    expect(asked).toHaveLength(1);
  });

  it('the pause doubles and is never shorter than Retry-After', async () => {
    const said: string[] = [];
    answer = first(3, status(503));
    await quick({ first: 20, log: (m: string) => said.push(m) })(`${base}a`);
    expect(said.map((m) => m.replace(base, ''))).toEqual([20, 40, 80].map((ms) => `a answered 503; asked again in ${ms} ms`));
    at.length = 0;
    answer = first(1, status(429, { 'retry-after': '1' }));
    await quick()(`${base}b`);
    expect(at[1]! - at[0]!).toBeGreaterThanOrEqual(990);
  });

  it('Retry-After is seconds or a date; anything else asks for nothing', () => {
    const now = Date.parse('2027-01-01T00:00:00Z');
    expect(['7', 'Fri, 01 Jan 2027 00:00:09 GMT', 'Thu, 31 Dec 2026 00:00:00 GMT', 'soon', '', null].map((v) => retryAfter(v, now))).toEqual([7000, 9000, 0, 0, 0, 0]);
  });

  it('a wait past the bound of one pause, or of the run, ends in an error that says so', async () => {
    answer = status(429, { 'retry-after': '3600' });
    await expect(quick()(`${base}a`)).rejects.toThrow(`${base}a answered 429, asked once; the next request would have to wait 3600 s, longer than 60 s`);
    answer = status(503);
    const read = quick({ total: 7 });
    await expect(read(`${base}b`)).rejects.toThrow('b answered 503, asked 3 times; this check has already waited 0 s for its host');
    await expect(read(`${base}c`)).rejects.toThrow('c answered 503, asked once; this check has already waited');
  });

  it('a file a check needs: text or bytes, past the cache, and an error when it is missing', async () => {
    answer = (req, res) => { res.writeHead(200).end(new URL(req.url!, base).search.replace(/\d+/, 'N')); };
    const get = productionFile(base, quick());
    expect(await get('a')).toBe('?nocache=N');
    expect(new TextDecoder().decode(await get('a?b=c', 'bytes') as Uint8Array)).toBe('?b=c&nocache=N');
    answer = status(404);
    await expect(get('gone')).rejects.toThrow(/gone\?nocache=\d+ answered 404$/);
  });
});

describe('the site files of a deployed site', () => {
  const site = sample();
  const texts: Record<string, string> = siteFiles(site);
  /** The sample site as it is served, with one path answered differently. */
  const serving = (path: string, other: Answer): Answer => (req, res, n) => {
    const name = new URL(req.url!, base).pathname.slice(1);
    if (name === path) { other(req, res, n); return; }
    const file = name === '' || name.endsWith('/') ? `${name}index.html` : name;
    res.writeHead(site.files.includes(file) ? 200 : 404).end(texts[file] ?? '');
  };
  const judged = async (path: string, other: Answer) => {
    answer = serving(path, other);
    asked.length = 0;
    return (await judgeServed({ base, model: site.model, read: quick() })).findings;
  };

  it('a page that answers 429 and then 200 is no finding', async () => {
    expect(await judged('catalogue.json', first(2, status(429)))).toEqual([]);
    expect(asked.filter((a) => a === 'HEAD catalogue.json')).toHaveLength(3);
  });

  it('a page that is gone does not resolve; one never answered is named with its status instead', async () => {
    const gone = await judged('catalogue.json', status(404));
    expect(gone.length).toBeGreaterThan(0);
    for (const f of gone) expect(f).toMatch(/catalogue\.json does not resolve: no catalogue\.json$/);
    expect(asked.filter((a) => a === 'HEAD catalogue.json')).toHaveLength(1);
    expect(await judged('catalogue.json', status(503))).toEqual([`${base}catalogue.json answered 503, asked 5 times`]);
  });

  it('a site file never answered is named with its status, one that is gone as missing', async () => {
    expect(await judged(SITEMAP, status(503))).toEqual([`${base}${SITEMAP} answered 503, asked 5 times`]);
    expect(await judged(SITEMAP, status(404))).toContain(`${SITEMAP}: the build has none`);
  });

  it('the command refuses a site that answers nothing but 403, by address and status', async () => {
    answer = status(403);
    const run = spawn(process.execPath, ['scripts/site-files-check.mjs', '--url', base, '--static']);
    let said = '';
    run.stderr.on('data', (d) => { said += d; });
    const code = await new Promise((r) => { run.on('close', r); });
    expect(code).toBe(1);
    expect(said.trim().split('\n')).toEqual(SITE_FILES.map((n) => `FAIL ${base}${n} answered 403`));
  }, 120_000);
});
