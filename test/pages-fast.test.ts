// The fast deploy's concurrency and its newest-only guard, read from the workflow file and run
// as the shell it is. On 2026-12-09 a whole-workflow group held 83b5b7df behind a3e78245's
// production check, and hosted runs finishing out of order could deploy an older commit.
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const flow = parse(readFileSync('.github/workflows/pages-fast.yml', 'utf8'));
const deploy = flow.jobs.deploy;
const guard = deploy.steps.find((s: { id?: string }) => s.id === 'newest');

// Runs the guard with a stand-in curl answering `head` (or failing), as GitHub would run it.
function runGuard(head: string | null, sha = 'a'.repeat(40)): string {
  const dir = mkdtempSync(join(tmpdir(), 'pages-fast-'));
  const curl = join(dir, 'curl');
  writeFileSync(curl, head === null ? '#!/bin/sh\nexit 22\n' : `#!/bin/sh\nprintf '%s' '${head}'\n`);
  chmodSync(curl, 0o755);
  const out = join(dir, 'out');
  writeFileSync(out, '');
  execFileSync('bash', ['-e', '-c', guard.run], {
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      GITHUB_SHA: sha,
      GITHUB_OUTPUT: out,
      GITHUB_API_URL: 'https://api.github.com',
      GITHUB_REPOSITORY: 'owner/repo',
      GH_TOKEN: 'token',
    },
    stdio: ['ignore', 'ignore', 'ignore'],
  });
  return readFileSync(out, 'utf8').trim();
}

describe('pages-fast.yml concurrency', () => {
  it('holds no group over the whole workflow, so a verify never blocks the next deploy', () => {
    expect(flow.concurrency).toBeUndefined();
    expect(flow.jobs.verify.concurrency).toBeUndefined();
  });

  it('runs one deploy at a time and never cancels a running one', () => {
    expect(deploy.concurrency.group).toBe('pages-fast-deploy');
    expect(deploy.concurrency['cancel-in-progress']).toBe(false);
  });
});

describe('pages-fast.yml newest-only deploy', () => {
  it('guards the deploy and the served check, and verifies only what it deployed', () => {
    const names = deploy.steps.map((s: { name: string }) => s.name);
    expect(names[0]).toBe('Only the newest commit on main deploys');
    for (const step of deploy.steps.slice(1)) {
      expect(step.if).toBe("steps.newest.outputs.newest == 'true'");
    }
    expect(deploy.outputs.deployed).toBe('${{ steps.newest.outputs.newest }}');
    expect(flow.jobs.verify.if).toBe("needs.deploy.outputs.deployed == 'true'");
  });

  it('deploys when its commit is the head of main', () => {
    expect(runGuard('a'.repeat(40))).toBe('newest=true');
  });

  it('deploys nothing when main has moved on, so production is never rolled back', () => {
    expect(runGuard('b'.repeat(40))).toBe('newest=false');
  });

  it('deploys when the head cannot be read, rather than leave production behind', () => {
    expect(runGuard(null)).toBe('newest=true');
  });
});
