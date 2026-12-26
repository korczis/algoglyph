// The Euclid package through the real compiled lab module (ADR 0015): the independent oracle is
// deliberately trial division for small values, not the package's remainder loop or its own check.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CapabilityHost } from '../../../src/core/capability-host';

const WASM = readFileSync('src/wasm/algoglyph_lab.wasm');
const host = () => new CapabilityHost(new WebAssembly.Instance(new WebAssembly.Module(WASM), {}).exports);
const CAPABILITY = 'algoglyph.euclid-gcd';
const TOOL = 'algoglyph_euclid-gcd';

type Step = { a: number; b: number; q: number; r: number };
type Result = { gcd: number; divisions: number; steps: Step[] };

function bruteGcd(a: number, b: number): number {
  let answer = 1;
  for (let d = 1; d <= Math.min(a, b); d++) if (a % d === 0 && b % d === 0) answer = d;
  return answer;
}

function invoke(a: number, b: number): Result {
  const result = host().call(TOOL, { a, b });
  expect(result.isError).toBe(false);
  return result.structuredContent as Result;
}

describe('Euclid GCD as a canonical algorithm capability', () => {
  it('is discovered from the package and exposes its derived bounded contract', () => {
    const h = host();
    const tool = h.tools().find((candidate) => candidate.name === TOOL);
    expect(tool).toBeDefined();
    expect(tool!.inputSchema).toMatchObject({
      type: 'object', additionalProperties: false,
      properties: { a: { type: 'integer', minimum: 1, maximum: 1_000_000_000_000 },
        b: { type: 'integer', minimum: 1, maximum: 1_000_000_000_000 } },
    });
    const manifest = JSON.parse(readFileSync('public/capabilities.json', 'utf8'));
    const capability = manifest.capabilities.find((cap: { id: string }) => cap.id === CAPABILITY);
    expect(capability).toMatchObject({
      id: CAPABILITY, contract_version: 1,
      cell: { origin: { kind: 'rhai', entry: 'euclid-gcd', check: true } },
    });
    expect(capability.examples[0]).toMatchObject({ input: { a: 1071, b: 462 } });
  });

  it('returns a real division trace whose rows certify the reference answer', () => {
    const result = invoke(1071, 462);
    expect(result).toEqual({
      gcd: 21, divisions: 3,
      steps: [
        { a: 1071, b: 462, q: 2, r: 147 },
        { a: 462, b: 147, q: 3, r: 21 },
        { a: 147, b: 21, q: 7, r: 0 },
      ],
    });
    expect(result.steps).toHaveLength(result.divisions);
    for (let i = 0; i < result.steps.length; i++) {
      const step = result.steps[i];
      expect(step.a).toBe(step.q * step.b + step.r);
      expect(step.r).toBeGreaterThanOrEqual(0);
      expect(step.r).toBeLessThan(step.b);
      if (i + 1 < result.steps.length) expect([result.steps[i + 1].a, result.steps[i + 1].b]).toEqual([step.b, step.r]);
    }
    expect(result.steps.at(-1)!.r).toBe(0);
    expect(result.steps.at(-1)!.b).toBe(result.gcd);
  });

  it('agrees with an independent trial-division oracle across small positive inputs', () => {
    const h = host();
    for (let a = 1; a <= 20; a++) {
      for (let b = 1; b <= 20; b++) {
        const answer = h.call(TOOL, { a, b });
        expect(answer.isError, `${a}, ${b}: ${answer.text}`).toBe(false);
        const result = answer.structuredContent as Result;
        expect(result.gcd, `gcd(${a}, ${b})`).toBe(bruteGcd(a, b));
        expect(result.steps).toHaveLength(result.divisions);
      }
    }
  });

  it('refuses invalid contracts before they reach the algorithm', () => {
    const h = host();
    for (const [input, field, reason] of [
      [{ a: 0, b: 5 }, 'a', 'out_of_range'],
      [{ a: 5, b: 1_000_000_000_001 }, 'b', 'out_of_range'],
      [{ a: 5.5, b: 5 }, 'a', 'wrong_type'],
      [{ a: 5, b: 5, c: 1 }, 'c', 'unknown_field'],
    ] as const) {
      const response = h.call(TOOL, input);
      expect(response.isError).toBe(true);
      expect(response.structuredContent).toBeUndefined();
      expect(JSON.parse(response.text).error).toMatchObject({ field, reason });
    }
  });
});
