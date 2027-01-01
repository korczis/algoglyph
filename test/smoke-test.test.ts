// The first step of "Verify production" (.github/workflows/verify.yml), run as it stands there against
// the page of this commit. It named the whole title once, and the change of the title (#216) turned
// every deployment red although the site was fine.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';

type Step = { name?: string; run?: string };
const jobs = parse(readFileSync('.github/workflows/verify.yml', 'utf8')).jobs as Record<string, { steps: Step[] }>;
const steps = Object.values(jobs).flatMap((j) => j.steps).filter((s) => s.name === 'Smoke test');
const page = `${readFileSync('index.html', 'utf8')}<script src="assets/index-AbC_1-x.js"></script>`;

let close = () => {};
afterEach(() => close());

/** The step's exit code and output against a server of the given files; a path not named answers 404. */
async function smoke(files: Record<string, string>): Promise<{ code: number; out: string }> {
  const server = createServer((q, r) => {
    const body = files[(q.url ?? '/').slice(1)];
    r.writeHead(body === undefined ? 404 : 200).end(body ?? '');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  close = () => { server.closeAllConnections(); server.close(); };
  const env = { ...process.env, BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` };
  return new Promise((done) => {
    execFile('bash', ['-e', '-c', steps[0]!.run!], { env }, (e, out) => done({ code: e ? Number(e.code) : 0, out }));
  });
}

const good = { '': page, 'favicon.svg': '<svg/>', 'revision.txt': 'a', 'assets/index-AbC_1-x.js': '' };

describe('the smoke test of production', () => {
  it('is one step of the workflow', () => { expect(steps).toHaveLength(1); });

  it('passes on the page of this commit, whatever its title says after the name', async () => {
    expect(await smoke(good)).toMatchObject({ code: 0 });
    const renamed = page.replace(/<title>[^<]*<\/title>/, '<title>algoglyph: other words</title>');
    expect(await smoke({ ...good, '': renamed })).toMatchObject({ code: 0 });
  });

  it('refuses another page and says so', async () => {
    const r = await smoke({ ...good, '': page.replace(/<title>[^<]*<\/title>/, '<title>Site not found</title>') });
    expect(r.code).toBe(1);
    expect(r.out).toContain('no page of algoglyph at');
  });

  it('refuses a page without its script, and a script or a file that is not served', async () => {
    expect((await smoke({ ...good, '': page.replace(/assets\/index-AbC_1-x\.js/, '') })).code).toBe(1);
    for (const gone of ['assets/index-AbC_1-x.js', 'favicon.svg', 'revision.txt']) {
      const { [gone]: _, ...rest } = good as Record<string, string>;
      expect((await smoke(rest)).code, gone).toBe(1);
    }
  });
});
