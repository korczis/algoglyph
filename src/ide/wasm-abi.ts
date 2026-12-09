// The exported interface of a wasm module, read from its bytes (ADR 0019): every exported
// function's name and its parameter and result types, as the type, import, function and export
// sections declare them. Nothing here is typed by hand: the IDE's WASM tab of a plate is this
// reading of the module the build ships, never a description of it. Pure; the build
// (scripts/lib/vite-sources.mjs) and test/ide-wasm-abi.test.ts pass the bytes in.

export interface WasmExport {
  name: string;
  params: string[];
  results: string[];
}

const VALTYPES: Record<number, string> = {
  0x7f: 'i32', 0x7e: 'i64', 0x7d: 'f32', 0x7c: 'f64', 0x7b: 'v128', 0x70: 'funcref', 0x6f: 'externref',
};

class Reader {
  at = 0;
  constructor(readonly b: Uint8Array) {}
  byte(): number {
    if (this.at >= this.b.length) throw new Error('wasm: unexpected end of the module');
    return this.b[this.at++];
  }
  /** An unsigned LEB128 integer (u32 range). */
  u32(): number {
    let result = 0;
    let shift = 0;
    for (;;) {
      const x = this.byte();
      result += (x & 0x7f) * 2 ** shift;
      if (!(x & 0x80)) return result;
      shift += 7;
      if (shift >= 35) throw new Error('wasm: a LEB128 integer longer than five bytes');
    }
  }
  name(): string {
    const n = this.u32();
    const s = new TextDecoder().decode(this.b.subarray(this.at, this.at + n));
    this.at += n;
    return s;
  }
  limits(): void {
    const flag = this.u32();
    this.u32();
    if (flag & 1) this.u32();
  }
}

const valtype = (r: Reader): string => {
  const t = r.byte();
  const name = VALTYPES[t];
  if (!name) throw new Error(`wasm: value type 0x${t.toString(16)} is not known`);
  return name;
};

/** Every exported function of a module, in the order the export section lists them. */
export function wasmExports(bytes: Uint8Array): WasmExport[] {
  const r = new Reader(bytes);
  const magic = [0x00, 0x61, 0x73, 0x6d];
  for (const m of magic) if (r.byte() !== m) throw new Error('wasm: not a WebAssembly module');
  for (let i = 0; i < 4; i++) r.byte();
  const types: { params: string[]; results: string[] }[] = [];
  const funcs: number[] = [];
  const exports: { name: string; index: number }[] = [];
  while (r.at < bytes.length) {
    const id = r.byte();
    const size = r.u32();
    const end = r.at + size;
    if (id === 1) {
      for (let n = r.u32(); n > 0; n--) {
        if (r.byte() !== 0x60) throw new Error('wasm: a type that is not a function type');
        const params = Array.from({ length: r.u32() }, () => valtype(r));
        const results = Array.from({ length: r.u32() }, () => valtype(r));
        types.push({ params, results });
      }
    } else if (id === 2) {
      for (let n = r.u32(); n > 0; n--) {
        r.name();
        r.name();
        const kind = r.byte();
        if (kind === 0) funcs.push(r.u32());
        else if (kind === 1) { r.byte(); r.limits(); }
        else if (kind === 2) r.limits();
        else if (kind === 3) { r.byte(); r.byte(); }
        else { r.byte(); r.u32(); }
      }
    } else if (id === 3) {
      for (let n = r.u32(); n > 0; n--) funcs.push(r.u32());
    } else if (id === 7) {
      for (let n = r.u32(); n > 0; n--) {
        const name = r.name();
        const kind = r.byte();
        const index = r.u32();
        if (kind === 0) exports.push({ name, index });
      }
    }
    r.at = end;
  }
  return exports.map(({ name, index }) => {
    const t = types[funcs[index]];
    if (!t) throw new Error(`wasm: export ${name} names function ${index}, which has no type`);
    return { name, params: t.params, results: t.results };
  });
}

/** One export as a line of the text format, e.g. `(func $ag_x (export "ag_x") (param i32) (result i32))`. */
export function watLine(e: WasmExport): string {
  const params = e.params.length ? ` (param ${e.params.join(' ')})` : '';
  const results = e.results.length ? ` (result ${e.results.join(' ')})` : '';
  return `(func $${e.name} (export "${e.name}")${params}${results})`;
}

/**
 * The listing the IDE shows for one prefix of one module: a header that says where it was read
 * from and which Rust files declare the functions, then one line per export with that prefix.
 */
export function watListing(module: string, prefix: string, exports: readonly WasmExport[],
  declaredIn: readonly string[]): string {
  const mine = exports.filter((e) => e.name.startsWith(`ag_${prefix}_`));
  const head = [
    `;; ${module}: the exports named ag_${prefix}_*, read from the module's bytes by`,
    ';; scripts/lib/vite-sources.mjs (src/ide/wasm-abi.ts) when the site was built.',
    ...declaredIn.map((f) => `;; declared in ${f}`),
    `;; ${mine.length} function(s)`,
    '',
  ];
  return `${[...head, ...mine.map(watLine)].join('\n')}\n`;
}
