import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { serveDist } from '../scripts/serve-dist.mjs';

const top = mkdtempSync(join(tmpdir(), 'serve-dist-'));
let site: Awaited<ReturnType<typeof serveDist>>;
beforeAll(async () => {
  mkdirSync(join(top, 'dist/docs'), { recursive: true });
  mkdirSync(join(top, 'dist-other'));
  writeFileSync(join(top, 'dist-other/secret.txt'), 'outside');
  writeFileSync(join(top, 'dist/index.html'), 'home');
  writeFileSync(join(top, 'dist/docs/index.html'), 'docs');
  writeFileSync(join(top, 'dist/data.bin'), 'x');
  site = await serveDist(join(top, 'dist'));
});
afterAll(() => { site.server.close(); site.server.closeAllConnections(); rmSync(top, { recursive: true }); });

/** A path as written: fetch would tidy the dots away before sending it. */
const raw = (path: string) => new Promise<number | undefined>((done, fail) => {
  request(site.base, { path }, (r) => { r.resume(); done(r.statusCode); }).on('error', fail).end();
});

test('a file, a folder and a miss are answered as Pages answers them', async () => {
  expect(await (await fetch(site.base)).text()).toBe('home');
  const docs = await fetch(`${site.base}docs/?q=1`);
  expect([docs.status, docs.headers.get('content-type'), await docs.text()]).toEqual([200, 'text/html; charset=utf-8', 'docs']);
  expect((await fetch(`${site.base}data.bin`)).headers.get('content-type')).toBe('application/octet-stream');
  expect((await fetch(`${site.base}none`)).status).toBe(404);
  const head = await fetch(site.base, { method: 'HEAD' });
  expect([head.status, await head.text()]).toEqual([200, '']);
});

test('a write, a broken address and a way out of the folder are refused', async () => {
  expect((await fetch(site.base, { method: 'POST', body: '{}' })).status).toBe(405);
  expect(await raw('/%zz')).toBe(400);
  expect(await raw('/../dist-other/secret.txt')).toBe(404);
  expect(await raw('/%2e%2e/dist-other/secret.txt')).toBe(404);
});
