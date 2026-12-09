// The wasm reader of the IDE (src/ide/wasm-abi.ts, ADR 0019): a module assembled by hand, and the
// modules the site ships, read for their exported functions and their types.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { wasmExports, watLine, watListing } from '../src/ide/wasm-abi';

const leb = (n: number): number[] => {
  const out: number[] = [];
  do {
    let b = n & 0x7f;
    n >>>= 7;
    if (n) b |= 0x80;
    out.push(b);
  } while (n);
  return out;
};
const name = (s: string) => [...leb(s.length), ...new TextEncoder().encode(s)];
const section = (id: number, body: number[]) => [id, ...leb(body.length), ...body];

/** (type (i32)->(i32)) (type ()->(f64)); imports of each kind; two defined funcs; a memory; exports. */
function module(): Uint8Array {
  const types = section(1, [2, 0x60, 1, 0x7f, 1, 0x7f, 0x60, 0, 1, 0x7c]);
  const imports = section(2, [5,
    ...name('env'), ...name('f'), 0, 0,
    ...name('env'), ...name('t'), 1, 0x70, 0, 1,
    ...name('env'), ...name('m'), 2, 1, 1, 2,
    ...name('env'), ...name('g'), 3, 0x7f, 0,
    ...name('env'), ...name('e'), 4, 0, 0]);
  const funcs = section(3, [2, 1, 0]);
  const custom = section(0, [...name('x'), 1, 2, 3]);
  const exports = section(7, [3, ...name('ag_x_run'), 0, 1, ...name('ag_x_version'), 0, 2, ...name('memory'), 2, 0]);
  return new Uint8Array([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...types, ...imports, ...funcs, ...custom, ...exports]);
}

describe('the wasm reader', () => {
  it('reads every exported function with its parameter and result types, imports counted', () => {
    expect(wasmExports(module())).toEqual([
      { name: 'ag_x_run', params: [], results: ['f64'] },
      { name: 'ag_x_version', params: ['i32'], results: ['i32'] },
    ]);
  });

  it('refuses what is not a module, a truncated one and an unknown value type', () => {
    expect(() => wasmExports(new Uint8Array([1, 2, 3, 4, 1, 0, 0, 0]))).toThrow(/not a WebAssembly module/);
    expect(() => wasmExports(new Uint8Array([0x00, 0x61, 0x73]))).toThrow(/unexpected end/);
    const bad = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...section(1, [1, 0x60, 1, 0x55, 0])]);
    expect(() => wasmExports(bad)).toThrow(/value type 0x55/);
    const notFunc = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...section(1, [1, 0x5f, 0, 0])]);
    expect(() => wasmExports(notFunc)).toThrow(/not a function type/);
    const orphan = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...section(7, [1, ...name('f'), 0, 3])]);
    expect(() => wasmExports(orphan)).toThrow(/has no type/);
    const long = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0, 1, 0x80, 0x80, 0x80, 0x80, 0x80, 0x01]);
    expect(() => wasmExports(long)).toThrow(/longer than five bytes/);
  });

  it('writes the text format line and the listing of one prefix', () => {
    expect(watLine({ name: 'ag_x_run', params: ['i32', 'f64'], results: ['i32'] }))
      .toBe('(func $ag_x_run (export "ag_x_run") (param i32 f64) (result i32))');
    expect(watLine({ name: 'ag_x_free', params: [], results: [] })).toBe('(func $ag_x_free (export "ag_x_free"))');
    const text = watListing('m.wasm', 'x', wasmExports(module()), ['crates/a/src/abi.rs']);
    expect(text).toContain(';; declared in crates/a/src/abi.rs');
    expect(text).toContain('(func $ag_x_run (export "ag_x_run") (result f64))');
    expect(text).not.toContain('memory');
  });

  it('reads the modules the site ships: the sorting ABI and the lab module', () => {
    const kernels = wasmExports(new Uint8Array(readFileSync('src/wasm/algoglyph_kernels.wasm')));
    expect(kernels.find((e) => e.name === 'ag_sort_count')).toEqual({ name: 'ag_sort_count', params: [], results: ['i32'] });
    expect(kernels.find((e) => e.name === 'ag_sort_fingerprint')?.results).toEqual(['f64']);
    const lab = wasmExports(new Uint8Array(readFileSync('src/wasm/algoglyph_lab.wasm')));
    expect(lab.map((e) => e.name)).toEqual(expect.arrayContaining(['ag_lab_input', 'ag_lab_run', 'ag_lab_output', 'ag_lab_contract']));
  });
});
