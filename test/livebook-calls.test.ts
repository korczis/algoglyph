// What a livebook cell offers from a capability's schema (issue #55): the calls of a Rhai cell, and
// the schema a Smart Cell's request is held to, less what its bindings supply. The judge of a call is
// the lab module itself: a script written from the choices runs there.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { callAt, callChoices, functionOf, functionsOf } from '../src/livebook/calls';
import { inside } from '../src/livebook/rhai-lex';
import { cells, parse } from '../src/livebook/format';
import { bound, choices, caretAt, problems, type Schema } from '../src/ui/schema-model';

interface Cap { id: string; input_schema: Schema; examples: { input: Record<string, unknown> }[] }
const caps: Cap[] = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities;
const of = (id: string) => caps.find((c) => c.id === id)!;
/** The choices where `|` stands. */
const offered = (src: string) => callChoices(caps, src.replace('|', ''), src.indexOf('|'));
const labels = (src: string) => offered(src)?.options.map((c) => c.label) ?? null;

describe('the calls of a Rhai cell', () => {
  it('names every capability as the host registers it, each once', () => {
    const names = functionsOf(caps).map((f) => f.label);
    expect(new Set(names).size).toBe(caps.length);
    expect(names.every((n) => /^[a-z_][a-z0-9_]*$/.test(n))).toBe(true);
    expect([functionOf('algoglyph.dsp.fm-receive'), functionOf('user.square')]).toEqual(['dsp_fm_receive', 'user_square']);
    expect(functionsOf([of('algoglyph.euclid-gcd')])[0].apply).toBe('euclid_gcd(#{ })');
  });

  it('a script that names every function compiles and each name is a function of the lab', () => {
    const ex = new WebAssembly.Instance(new WebAssembly.Module(readFileSync('src/wasm/algoglyph_lab.wasm')), {}).exports as unknown as
      { memory: WebAssembly.Memory; ag_lab_input(n: number): number; ag_lab_run(n: number): number; ag_lab_output(): number };
    const ask = (req: unknown) => {
      const b = new TextEncoder().encode(JSON.stringify(req));
      const at = ex.ag_lab_input(b.length);
      new Uint8Array(ex.memory.buffer, at, b.length).set(b);
      const n = ex.ag_lab_run(b.length);
      return JSON.parse(new TextDecoder().decode(new Uint8Array(ex.memory.buffer, ex.ag_lab_output(), n)));
    };
    // called with a number, a function refuses its input; a name the lab does not know is another refusal
    const say = (name: string) => JSON.stringify(ask({ op: 'eval', script: `${name}(1)`, scope: {} }));
    expect(say('no_such_function')).toMatch(/Function not found/);
    for (const c of caps) expect(say(functionOf(c.id)), c.id).not.toMatch(/Function not found/);
  });

  it('offers exactly the fields the map lacks, the required first', () => {
    expect(labels('euclid_gcd(#{ |')?.sort()).toEqual(Object.keys(of('algoglyph.euclid-gcd').input_schema.properties!).sort());
    expect(labels('let x = 1; euclid_gcd(#{ a: [1, 2].len(), |})')).toEqual(['b']);
    expect(offered('euclid_gcd(#{ |')!.options[0]).toMatchObject({ label: 'a', apply: 'a: ' });
    for (const c of caps) {
      const names = labels(`${functionOf(c.id)}(#{ |`);
      if (c.input_schema.properties) expect([...names!].sort(), c.id).toEqual(Object.keys(c.input_schema.properties).sort());
    }
  });

  it('follows a map in a map and a list, and writes the values of a field as Rhai', () => {
    expect(labels('workflow_plan(#{ intent: #{ |')).toContain('heuristic');
    expect(labels('workflow_plan(#{ intent: #{ heuristic: |')).toContain('"zero"');
    expect(labels('pathfinding_compare(#{ grid: #{ width: 3, |')).toContain('height');
    expect(offered('workflow_plan(#{ |')!.options.find((c) => c.label === 'intent')!.apply).toBe('intent: #{ }');
    // a field that takes null takes (), Rhai's word for it
    const nullable: Cap = { id: 'algoglyph.t', examples: [], input_schema: { properties: { a: { type: ['integer', 'null'] }, l: { items: { properties: { k: { const: 1 } } } } } } };
    expect(callChoices([nullable], 't(#{ a: ', 8)!.options.map((c) => c.apply)).toEqual(['()']);
    expect(callChoices([nullable], 't(#{ l: [#{ k: 1 }, #{ ', 23)!.options.map((c) => c.apply)).toEqual(['k: 1']);
  });

  it('reads the map to its end: a field after the caret is there already, and the one at the caret is not', () => {
    expect(labels('euclid_gcd(#{ |, a: 1 })')).toEqual(['b']);
    expect(labels('pathfinding_compare(#{ grid: #{ |, height: 2 }, heuristic: "zero" })')).not.toContain('height');
    expect(labels('pathfinding_compare(#{ |grid: #{ width: 3 }, heuristic: "zero" })')).toContain('grid');
    expect(labels('pathfinding_compare(#{ |grid: #{ width: 3 }, heuristic: "zero" })')).not.toContain('heuristic');
    // a field that has its value is only renamed, the whole of its name
    expect(offered('euclid_gcd(#{ |x1: 1 })')).toMatchObject({ from: 14, to: 16, options: [{ apply: 'a' }, { apply: 'b' }] });
  });

  it('inside a text offers the values that are texts, in place of the whole of it, and nothing else', () => {
    const src = 'pathfinding_compare(#{ heuristic: "ze|ro" })';
    expect(offered(src)).toMatchObject({ from: src.indexOf('"'), to: src.lastIndexOf('"') });
    expect(labels(src)).toEqual(['"manhattan"', '"zero"']);
    expect(labels('pathfinding_compare(#{ heuristic: "ze|')).toEqual(['"manhattan"', '"zero"']);
    for (const none of ['pathfinding_compare(#{ max_trace_events: "1|" })', 'pathfinding_compare(#{ trace: "tr|" })']) expect(labels(none), none).toEqual([]);
    for (const none of ['let s = "heapsort|"', 'print("hi|")', 'euclid_gcd(#{ "a|": 1 })']) expect(labels(none), none).toBeNull();
  });

  it('knows a comment and a text by where the caret is', () => {
    const at = (src: string) => inside(src.replace('|', ''), src.indexOf('|'))?.kind ?? null;
    for (const src of ['// uses dijkstra|', '/* a |*/', '/* a|', '/*|']) expect(at(src), src).toBe('comment');
    for (const src of ['"a|"', '"a|', '"a\\"|', '`a|`', "'|x'"]) expect(at(src), src).toBe('text');
    for (const src of ['|// a', '/* a */|', '"a"|', 'a| // b', '// a\n|', "'\"'| + b"]) expect(at(src), src).toBeNull();
  });

  it('offers nothing outside an argument map', () => {
    for (const src of ['|', 'euclid_gcd(|', '#{ |', 'nothing(#{ |', 'euclid_gcd(#{ a: 1 }) |', 'euclid_gcd(#{ "a|', 'euclid_gcd(#{ /* |', 'euclid_gcd(#{ // |', 'euclid_gcd(#{ a |',
      'euclid_gcd(#{ a: f(|', 'euclid_gcd(#{ a: { |', 'let m = [#{ |', 'euclid_gcd([#{ |', 'if x { |', 'euclid_gcd(#{ a: if x { #{ |']) expect(labels(src), src).toBeNull();
    // a bracket in a comment or a text opens nothing
    expect(labels('/* ( */ let s = ")"; // {\neuclid_gcd(#{ |')).toHaveLength(2);
    expect(callAt('f(#{ "a b": 1, c: 2, ', 21)).toEqual({ name: 'f', path: [], kind: 'key', present: ['a b', 'c'] });
  });
});

describe('the schema of a Smart Cell', () => {
  const smart = readdirSync('livebooks').filter((f) => f.endsWith('.livemd'))
    .flatMap((f) => cells(parse(readFileSync(`livebooks/${f}`, 'utf8'))).map((x) => ({ f, c: x.cell }))).filter(({ c }) => c.kind === 'smart');

  it('takes every shipped request, and still refuses a field it does not know', () => {
    expect(smart.length).toBeGreaterThan(5);
    for (const { f, c } of smart) {
      const schema = bound(of(c.capability!).input_schema, c.bind ?? {});
      const value = JSON.parse(c.source);
      expect(problems(schema, value), `${f} ${c.id}`).toEqual([]);
      expect(problems(schema, { ...value, extra: 1 }).map((p) => p.message), `${f} ${c.id}`).toEqual([expect.stringContaining('$.extra is not a field here')]);
    }
    // without the bindings the same requests are incomplete, which is why they are read
    expect(smart.some(({ c }) => problems(of(c.capability!).input_schema, JSON.parse(c.source)).length)).toBe(true);
  });

  it('a bound field is not asked for, takes anything and says where it comes from', () => {
    const gcd = bound(of('algoglyph.euclid-gcd').input_schema, { a: 'numbers.a' });
    expect(problems(gcd, { a: 'x', b: 2 })).toEqual([]);
    expect(problems(gcd, {}).map((p) => p.message)).toEqual(['$ lacks the field "b"']);
    expect(choices(gcd, '{', caretAt('{', 1)!).find((c) => c.label === 'a')?.info).toBe('Comes from numbers.a: what stands here is replaced.');
  });

  it('a path reaches into an object, a reference and a union', () => {
    const s: Schema = { $defs: { G: { type: 'object', properties: { w: { type: 'integer' }, h: { type: 'integer' } }, required: ['w', 'h'] } }, properties: { g: { $ref: '#/$defs/G' } }, required: ['g'] };
    expect(problems(bound(s, { 'g.w': 'c.w' }), {}).map((p) => p.message)).toEqual(['$ lacks the field "g"']);
    expect(problems(bound(s, { 'g.w': 'c.w' }), { g: { h: 1 } })).toEqual([]);
    expect(problems(bound(s, { 'g.w': 'c.w', 'g.h': 'c.h' }), {})).toEqual([]);
    expect(bound(s, { nothing: 'c' })).toEqual(s);
    for (const k of ['oneOf', 'anyOf'] as const) {
      const u: Schema = { [k]: [{ properties: { t: { const: 1 }, v: { type: 'integer' } }, required: ['t', 'v'] }, { properties: { t: { const: 2 } }, required: ['t'] }] };
      expect(problems(bound(u, { v: 'c' }), { t: 1 })).toEqual([]);
    }
  });
});
