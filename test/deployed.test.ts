// The at-finish gate (fleet.done-means-deployed-and-verified, .ai/repo/ci/gates.yaml): the pure
// decision in scripts/lib/deployed.mjs over every branch, three mutants of it that this table must
// refuse, and scripts/deployed.mjs itself run end to end offline: a bare local remote, a local
// HTTP server standing in for production's revision.txt, and a fake `gh` on PATH.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  classifyChecks,
  classifyRun,
  combineRuns,
  decide,
  EXIT,
  siteFromRemote,
  VERIFY_JOB,
  type Facts,
} from '../scripts/lib/deployed.mjs';

const H = 'a'.repeat(40);
const S = 'b'.repeat(40);
const done: Facts = { head: H, onTrunk: true, served: S, contained: true, verify: 'success', tests: 'success' };

// [name, facts, expected exit, a word the verdict must carry]
const TABLE: [string, Facts, number, string][] = [
  ['done', done, EXIT.DONE, 'ok:'],
  ['trunk unreadable', { ...done, onTrunk: null }, EXIT.CANNOT_TELL, 'origin/main'],
  ['not on trunk', { ...done, onTrunk: false }, EXIT.NOT_YET, 'not on origin/main'],
  ['revision unreadable', { ...done, served: null }, EXIT.CANNOT_TELL, 'revision.txt'],
  ['served commit unknown here', { ...done, contained: null }, EXIT.CANNOT_TELL, 'does not have'],
  ['served build lacks the head', { ...done, contained: false }, EXIT.NOT_YET, 'does not contain'],
  ['forge unreadable', { ...done, verify: null }, EXIT.CANNOT_TELL, 'could not be read'],
  ['forge unreadable for tests', { ...done, tests: null }, EXIT.CANNOT_TELL, 'could not be read'],
  ['verify queued', { ...done, verify: 'pending' }, EXIT.NOT_YET, 'Verify production'],
  ['verify cancelled', { ...done, verify: 'failed' }, EXIT.NOT_YET, 'cancelled'],
  ['verify never ran', { ...done, verify: 'none' }, EXIT.NOT_YET, 'has no run'],
  ['tests failed', { ...done, tests: 'failed' }, EXIT.NOT_YET, 'required checks'],
  ['tests never ran', { ...done, tests: 'none' }, EXIT.NOT_YET, 'no merged pull request'],
];

describe('the at-finish decision', () => {
  it.each(TABLE)('%s', (_name, facts, code, word) => {
    const v = decide(facts);
    expect(v.code).toBe(code);
    expect(v.lines.join('\n')).toContain(word);
    // majordomus reads the reason of a 10 from the first line that starts with FAIL
    if (code === EXIT.NOT_YET) expect(v.lines[0]).toMatch(/^FAIL: /);
    if (code !== EXIT.NOT_YET) expect(v.lines.some((l) => l.startsWith('FAIL'))).toBe(false);
  });

  it('names both missing verdicts when both are missing', () => {
    const v = decide({ ...done, verify: 'pending', tests: 'failed' });
    expect(v.lines.filter((l) => l.startsWith('FAIL'))).toHaveLength(2);
  });

  // Negative controls: each mutant is a plausible wrong gate; the table must refuse every one.
  const mutants: [string, (f: Facts) => { code: number }][] = [
    ['equality instead of containment', (f) => decide({ ...f, contained: f.served === f.head })],
    ['verification ignored', (f) => decide({ ...f, verify: f.verify === null ? null : 'success' })],
    ['required checks ignored', (f) => decide({ ...f, tests: f.tests === null ? null : 'success' })],
    ['cannot tell read as done', (f) => {
      const v = decide(f);
      return { code: v.code === EXIT.CANNOT_TELL ? EXIT.DONE : v.code };
    }],
  ];
  it.each(mutants)('refuses the mutant: %s', (_name, mutant) => {
    const caught = TABLE.filter(([, facts, code]) => mutant(facts).code !== code);
    expect(caught.length).toBeGreaterThan(0);
  });
});

describe('reading the forge', () => {
  const job = (name: string, status: string, conclusion: string | null) => ({ name, status, conclusion });
  it('classifies one run by the jobs that match', () => {
    expect(classifyRun([job('Deploy', 'completed', 'success')], VERIFY_JOB)).toBe('none');
    expect(classifyRun([job('Verify production / Verify production', 'queued', null)], VERIFY_JOB)).toBe('pending');
    expect(classifyRun([job('Verify / Verify production', 'completed', 'cancelled')], VERIFY_JOB)).toBe('failed');
    expect(classifyRun([job('Verify / Verify production', 'completed', 'success')], VERIFY_JOB)).toBe('success');
    expect(classifyRun([job('Verify / Verify production', 'completed', 'success'), job('Verify production / Verify production', 'completed', 'failure')], VERIFY_JOB)).toBe('failed');
  });
  it('combines runs: one complete success is enough, a cancelled run is no verdict', () => {
    const V = 'Verify / Verify production';
    const ok = [job(V, 'completed', 'success')];
    const cancelled = [job(V, 'completed', 'cancelled')];
    const going = [job(V, 'in_progress', null)];
    expect(combineRuns(null, VERIFY_JOB)).toBeNull();
    expect(combineRuns([], VERIFY_JOB)).toBe('none');
    expect(combineRuns([cancelled, ok], VERIFY_JOB)).toBe('success');
    expect(combineRuns([cancelled, going], VERIFY_JOB)).toBe('pending');
    expect(combineRuns([cancelled], VERIFY_JOB)).toBe('failed');
    expect(combineRuns([[job('Deploy', 'completed', 'success')]], VERIFY_JOB)).toBe('none');
  });
  it('classifies the required checks of the pull request', () => {
    const c = (bucket: string) => ({ name: 'x', bucket });
    expect(classifyChecks(null)).toBeNull();
    expect(classifyChecks([])).toBe('none');
    expect(classifyChecks([c('pass'), c('skipping')])).toBe('success');
    expect(classifyChecks([c('pass'), c('pending')])).toBe('pending');
    expect(classifyChecks([c('pending'), c('cancel')])).toBe('failed');
    expect(classifyChecks([c('fail'), c('pass')])).toBe('failed');
  });
  it('derives the site and repository from a GitHub remote', () => {
    expect(siteFromRemote('git@github.com:korczis/algoglyph.git')).toEqual({ repo: 'korczis/algoglyph', site: 'https://korczis.github.io/algoglyph/' });
    expect(siteFromRemote('https://github.com/Korczis/algoglyph')).toEqual({ repo: 'Korczis/algoglyph', site: 'https://korczis.github.io/algoglyph/' });
    expect(siteFromRemote('/tmp/some/bare.git')).toBeNull();
  });
});

describe('scripts/deployed.mjs end to end, offline', () => {
  const SCRIPT = join(process.cwd(), 'scripts/deployed.mjs');
  let dir: string;
  let server: Server;
  let site = '';
  let revision = '';
  // git in a hook of a linked worktree exports GIT_DIR; a scratch repository must not inherit it
  const env = { ...process.env };
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_PREFIX']) delete env[k];
  const sh = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, env, encoding: 'utf8' }).trim();

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'deployed-'));
    sh(dir, 'init', '--quiet', '--bare', '-b', 'main', 'origin.git');
    sh(dir, 'clone', '--quiet', join(dir, 'origin.git'), 'work');
    const work = join(dir, 'work');
    sh(work, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '--allow-empty', '-m', 'one');
    sh(work, 'push', '--quiet', 'origin', 'HEAD:main');
    revision = sh(work, 'rev-parse', 'HEAD');
    server = createServer((req, res) => {
      if (req.url?.startsWith('/revision.txt') && revision !== 'missing') res.end(`${revision}\n`);
      else res.writeHead(404).end();
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address() as { port: number };
    site = `http://127.0.0.1:${port}/`;
    // a fake gh (written then copied, so it is never executed while open for writing):
    // `run list` prints runs.json, `api .../pulls` pulls.json, `api .../jobs` jobs.json,
    // `pr checks` checks.json
    writeFileSync(
      join(dir, 'gh.src'),
      [
        '#!/bin/sh',
        'case "$1 $2" in',
        '  "run list") cat "$FAKE/runs.json" ;;',
        '  "pr checks") cat "$FAKE/checks.json" ;;',
        '  *) case "$2" in *pulls) cat "$FAKE/pulls.json" ;; *) cat "$FAKE/jobs.json" ;; esac ;;',
        'esac',
        '',
      ].join('\n'),
    );
    execFileSync('mkdir', [join(dir, 'bin')]);
    execFileSync('cp', [join(dir, 'gh.src'), join(dir, 'bin', 'gh')]);
    execFileSync('chmod', ['+x', join(dir, 'bin', 'gh')]);
  });
  afterAll(() => {
    server?.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const pass = [{ name: 'Validate and build', bucket: 'pass' }];
  const merged = [{ number: 7, merged_at: '2026-12-10T00:00:00Z', base: { ref: 'main' } }];
  const run = (jobs: object[] | null, extra: string[] = [], checks: object[] = pass, pulls: object[] | string = merged, flags = ['--site', site, '--repo', 'o/r']) => {
    writeFileSync(join(dir, 'runs.json'), JSON.stringify(jobs === null ? 'not json' : [{ databaseId: 1 }]));
    writeFileSync(join(dir, 'jobs.json'), jobs === null ? '{' : JSON.stringify({ jobs }));
    writeFileSync(join(dir, 'pulls.json'), typeof pulls === 'string' ? pulls : JSON.stringify(pulls));
    writeFileSync(join(dir, 'checks.json'), JSON.stringify(checks));
    // async: the fake production server lives in this process, so a sync spawn would block it
    const child = spawn(process.execPath, [SCRIPT, ...flags, ...extra], {
      cwd: join(dir, 'work'),
      env: { ...env, FAKE: dir, PATH: `${join(dir, 'bin')}:${env.PATH}` },
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    return new Promise<{ code: number | null; out: string }>((resolve) => child.on('close', (code) => resolve({ code, out })));
  };
  const green = [
    { name: 'Deploy', status: 'completed', conclusion: 'success' },
    { name: 'Verify / Verify production', status: 'completed', conclusion: 'success' },
  ];

  it('exits 0 when the head is on main, served and verified', async () => {
    const r = await run(green);
    expect(r.out).toContain('ok:');
    expect(r.code).toBe(0);
  });
  it('exits 10 while Verify production is queued', async () => {
    const r = await run([green[0], { name: 'Verify / Verify production', status: 'queued', conclusion: null }]);
    expect(r.code).toBe(10);
    expect(r.out).toMatch(/^FAIL: Verify production/m);
  });
  it('exits 10 when a required check of the pull request failed', async () => {
    const r = await run(green, [], [...pass, { name: 'Lean 4 proofs', bucket: 'fail' }]);
    expect(r.code).toBe(10);
    expect(r.out).toMatch(/^FAIL: the required checks/m);
  });
  it('exits 10 when no merged pull request brought the head to main', async () => {
    const r = await run(green, [], pass, [{ number: 8, merged_at: null, base: { ref: 'main' } }]);
    expect(r.code).toBe(10);
    expect(r.out).toContain('no merged pull request');
  });
  it('exits 12 when the pull request of the head cannot be read', async () => {
    const r = await run(green, [], pass, 'not json');
    expect(r.code).toBe(12);
  });
  it('exits 12 when production cannot be reached', async () => {
    const r = await run(green, [], pass, merged, ['--site', 'http://127.0.0.1:9/', '--repo', 'o/r']);
    expect(r.code).toBe(12);
    expect(r.out).toContain('revision.txt');
  });
  it('exits 12 when no site is given and origin is not on GitHub', async () => {
    const r = await run(green, [], pass, merged, []);
    expect(r.code).toBe(12);
    expect(r.out).toContain('revision.txt');
  });
  it('exits 12 when the forge cannot be read', async () => {
    expect((await run(null)).code).toBe(12);
  });
  it('exits 10 for a head that is not on main', async () => {
    const work = join(dir, 'work');
    sh(work, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '--allow-empty', '-m', 'local only');
    const r = await run(green);
    sh(work, 'reset', '--quiet', '--hard', 'origin/main');
    expect(r.code).toBe(10);
    expect(r.out).toContain('not on origin/main');
  });
  it('exits 10 when production serves an older build than the head', async () => {
    const work = join(dir, 'work');
    const old = revision;
    sh(work, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '--allow-empty', '-m', 'two');
    sh(work, 'push', '--quiet', 'origin', 'HEAD:main');
    const r = await run(green);
    revision = sh(work, 'rev-parse', 'HEAD');
    expect(old).not.toBe(revision);
    expect(r.code).toBe(10);
    expect(r.out).toContain('does not contain');
  });
  it('exits 12 when production serves a commit this clone cannot fetch', async () => {
    const real = revision;
    revision = 'c'.repeat(40);
    const r = await run(green);
    revision = real;
    expect(r.code).toBe(12);
  });
  it('exits 12 when revision.txt is missing', async () => {
    const real = revision;
    revision = 'missing';
    const r = await run(green);
    revision = real;
    expect(r.code).toBe(12);
    expect(r.out).toContain('revision.txt');
  });
  it('accepts --head for a commit other than HEAD', async () => {
    const r = await run(green, ['--head', revision]);
    expect(r.code).toBe(0);
  });
});
