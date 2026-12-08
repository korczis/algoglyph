// The production deploy (.github/workflows/pages.yml): a running deploy is never cancelled by a
// newer push, so production converges on main even while a merge train lands one PR after another
// (on 2026-12-08 every merge cancelled the deploy before it and production stayed hours behind).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

describe('pages.yml', () => {
  const wf = parse(readFileSync('.github/workflows/pages.yml', 'utf8'));

  it('lets a running deploy finish and keeps one pending run for the newest push', () => {
    expect(wf.concurrency).toEqual({ group: 'pages', 'cancel-in-progress': false });
  });

  it('deploys on every push to main', () => {
    expect(wf.on.push.branches).toEqual(['main']);
  });
});
