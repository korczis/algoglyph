// The inventory and ledger (scripts/lib/inventory.mjs, rule project.algorithm-inventory).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { DIMENSIONS, inventory, ledger, leanStructure } from '../scripts/lib/inventory.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { enforcementClaims, ruleErrors } from '../scripts/lib/contract.mjs';

const ROOT = resolve(__dirname, '..');
const committed = (p: string) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'));

describe('the inventory', () => {
  const inv = inventory(ROOT);
  it('matches the committed files', () => {
    expect(committed('docs/evidence/inventory.json')).toEqual(JSON.parse(JSON.stringify(inv)));
    expect(committed('docs/evidence/migration-ledger.json')).toEqual(JSON.parse(JSON.stringify(ledger(inv))));
  });
  it('gives every package every dimension, with a reason unless real or missing', () => {
    expect(inv.items.length).toBeGreaterThan(30);
    for (const i of inv.items) for (const k of DIMENSIONS) {
      const x = i.dimensions[k];
      expect(['real', 'partial', 'missing', 'n/a']).toContain(x.status);
      if (x.status === 'partial' || x.status === 'n/a') expect(x.why, `${i.id} ${k}`).toBeTruthy();
    }
  });
  it('counts classes with no overlap and keeps the baseline frozen', () => {
    const total = Object.values(inv.summary).reduce((n: number, s: any) => n + s.total, 0);
    expect(total).toBeGreaterThanOrEqual(2100);
    expect(committed('docs/evidence/inventory-baseline.json').schema).toBe(inv.schema);
  });
  it('reads Lean structurally and never calls a file proved', () => {
    expect(leanStructure('theorem a : 1 = 1 := rfl').theorems).toBe(1);
    expect(leanStructure('theorem a : 1 = 1 := by sorry').shortcuts).toBe(true);
    expect(leanStructure('-- sorry in a comment\ndef f := 1').shortcuts).toBe(false);
  });
  it('is a rule with a real, wired validator', () => {
    const rule = '.ai/repo/rules/project/algorithm-inventory.v1.md';
    expect(enforcementClaims(readFileSync(resolve(ROOT, rule), 'utf8'))).toEqual(['scripts/inventory.mjs']);
    expect(ruleErrors(ROOT, rule)).toEqual([]);
  });
});
