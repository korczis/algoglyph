// What the Rhai editors share (ADR 0040): the range of a fault, a signature, the answers of the real
// lab module, and the highlighter that colours a function as a function.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { highlightToHtml } from '../src/ide/languages';
import { analyse, faultRange, signature } from '../src/ide/rhai-assist';
import { labOf } from '../src/livebook/lab';

const { instance } = await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {}) as unknown as WebAssembly.WebAssemblyInstantiatedSource;
const lab = labOf(instance);
const ask = async (r: Parameters<typeof lab>[0]) => lab(r);

describe('the analysis', () => {
  it('formats, lists functions with their comments, and runs nothing', async () => {
    const a = (await analyse(ask, '// Forever.\nfn f(a, b) {\nloop {}\n}\nf(1, 2)'))!;
    expect(a).toEqual({ fault: null, functions: [{ name: 'f', params: ['a', 'b'], line: 2, doc: 'Forever.' }], formatted: '// Forever.\nfn f(a, b) {\n    loop {}\n}\nf(1, 2)\n' });
    expect(signature(a.functions[0])).toBe('f(a, b)');
  });
  it('names the place of the first error, and formats nothing then', async () => {
    const source = 'let a = 1;\nlet b = ;\n';
    const a = (await analyse(ask, source))!;
    expect(a.formatted).toBeNull();
    expect(source.slice(...Object.values(faultRange(source, a.fault!)) as [number, number])).toBe(';');
  });
  it('is null when the lab cannot answer', async () => {
    expect(await analyse(async () => ({ ok: false, error: { code: 'cancelled', reason: 'x', field: null, message: '' } }), '')).toBeNull();
  });
});

describe('the range of a fault', () => {
  const at = (s: string, line: number, column: number) => { const r = faultRange(s, { line, column, message: '' }); return [r.from, r.to]; };
  it('covers the word, and stays inside the text', () => {
    expect(at('ab\ncde f', 2, 1)).toEqual([3, 6]);
    expect(at('ab', 1, 9)).toEqual([1, 2]);
    expect(at('ab', 7, 1)).toEqual([0, 2]);
    expect(at('', 1, 1)).toEqual([0, 0]);
  });
});

describe('the highlighter', () => {
  it('colours a function that is defined or called, and not a variable', () => {
    const html = highlightToHtml('fn on_event(e) { total(e) }', 'rhai');
    expect(html).toContain('<span class="tok-variableName tok-function">on_event</span>');
    expect(html).toContain('<span class="tok-variableName tok-function">total</span>');
    expect(html).toContain('<span class="tok-variableName">e</span>');
  });
});
