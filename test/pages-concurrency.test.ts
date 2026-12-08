// The Pages workflow's concurrency, read from the workflow file itself: a merge waits for the
// running deploy instead of cancelling it. With cancel-in-progress, merges arriving faster than
// one run finishes cancel every deploy in turn and production never moves (2026-12-08).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const pages = parse(readFileSync('.github/workflows/pages.yml', 'utf8'));

describe('pages.yml concurrency', () => {
  it('runs every deploy in one group, so two never race to publish', () => {
    expect(pages.concurrency.group).toBe('pages');
  });

  it('never cancels a running deploy, so frequent merges cannot starve production', () => {
    expect(pages.concurrency['cancel-in-progress']).toBe(false);
  });

  it('deploys on every push to main', () => {
    expect(pages.on.push.branches).toEqual(['main']);
  });
});
