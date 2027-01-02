// What a tool's input schema says about the arguments a reader types (src/ui/schema-model.ts,
// issue #55), over every schema public/capabilities.json publishes. The judge is outside the code
// under test: the real tools (the lab module, the server's own code) answer the same requests, and
// what the editor marks they refuse. Completion is proven by writing it: every name and value a
// schema offers, written where it is offered, is one the schema takes.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { Say } from '../src/core/say';
import { CapabilityHost, McpError } from '../src/core/capability-host';
import { prettyJson } from '../src/ui/json-model';
import {
  caretAt, choices, describe as inWords, edit, KEYWORDS, MAX_PROBLEMS, problems, rangeOf, readDoc, resolve, usable, type Schema,
  setIn,
} from '../src/ui/schema-model';

interface Cap { id: string; input_schema: Schema; examples: { name: string; input: unknown }[] }
const caps: Cap[] = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities;
const LAB = readFileSync('src/wasm/algoglyph_lab.wasm');
const host = new CapabilityHost(new WebAssembly.Instance(new WebAssembly.Module(LAB), {}).exports);
const of = (id: string) => caps.find((c) => c.id === id)!.input_schema;
const PLAN = of('algoglyph.workflow.plan');

/** Every schema inside a schema, itself included, as [keyword path, schema]. */
function* nodes(s: Schema): Generator<Schema> {
  yield s;
  for (const m of [s.$defs, s.properties]) for (const x of Object.values(m ?? {})) yield* nodes(x);
  for (const l of [s.oneOf, s.anyOf, s.prefixItems]) for (const x of l ?? []) yield* nodes(x);
  for (const x of [s.items, s.additionalProperties]) if (x && typeof x === 'object') yield* nodes(x);
}

/** A request with one thing changed at a time: every value by one of each kind, every field gone, a field too many. */
function* changed(v: unknown, set: (x: unknown) => unknown = (x) => x, path = '$'): Generator<[string, unknown]> {
  for (const x of [null, -1, 1.5, 'x', true, [], {}]) yield [`${path}=${JSON.stringify(x)}`, set(x)];
  if (Array.isArray(v) && v.length) yield* changed(v[0], (x) => set([x, ...v.slice(1)]), `${path}[0]`);
  else if (v && typeof v === 'object' && !Array.isArray(v)) {
    yield [`${path}+extra`, set({ ...v, extra: 1 })];
    for (const [k, x] of Object.entries(v)) {
      const { [k]: _, ...rest } = v as Record<string, unknown>;
      yield [`${path}-${k}`, set(rest)];
      yield* changed(x, (y) => set({ ...v, [k]: y }), `${path}.${k}`);
    }
  }
}
/** A request one past each bound its schema gives a number or a list. */
function* beyond(root: Schema, s: Schema, v: unknown, set: (x: unknown) => unknown = (x) => x, path = '$'): Generator<[string, unknown]> {
  const r = resolve(root, s);
  if (typeof v === 'number') {
    if (r.minimum !== undefined) yield [`${path} below ${r.minimum}`, set(r.minimum - 1)];
    if (r.maximum !== undefined) yield [`${path} above ${r.maximum}`, set(r.maximum + 1)];
  } else if (Array.isArray(v) && v.length) {
    if (r.maxItems !== undefined) yield [`${path} longer than ${r.maxItems}`, set(Array.from({ length: r.maxItems + 1 }, (_, i) => v[i % v.length]))];
    if (r.items) yield* beyond(root, r.items, v[0], (x) => set([x, ...v.slice(1)]), `${path}[0]`);
  } else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) if (r.properties?.[k]) yield* beyond(root, r.properties[k], x, (y) => set({ ...v, [k]: y }), `${path}.${k}`);
  }
}

/** The tool's refusal of a request, as its reason; null when it answers. */
const refusal = (id: string, input: unknown): string | null => {
  try {
    const r = host.call(id.replaceAll('.', '_'), input as Record<string, unknown>);
    return r.isError ? JSON.parse(r.text).error.reason as string : null;
  } catch (e) {
    // a list one past its bound can pass the size any request is read at: refused before its tool
    if (e instanceof McpError && /bytes; at most/.test(e.message)) return 'too_large';
    throw e;
  }
};

/** The editor's judgement of changed requests beside the tool's: marked though answered, and refused for the shape though unmarked. */
function compare(list: Cap[], judge: (s: Schema, v: unknown) => unknown[]) {
  const falseMarks: string[] = [], missed: string[] = [];
  let marked = 0, asked = 0;
  // the reasons a tool gives for a request of the wrong shape, as opposed to one it cannot compute
  const SHAPE = ['invalid_json', 'missing_field', 'unknown_field', 'wrong_type', 'out_of_range', 'not_an_option', 'too_many_items'];
  for (const c of list) {
    const v = c.examples[0].input;
    for (const [what, bad] of [...changed(v), ...beyond(c.input_schema, c.input_schema, v)]) {
      const marks = judge(c.input_schema, bad).length > 0;
      const reason = refusal(c.id, bad);
      asked++;
      if (marks) marked++;
      if (marks && !reason) falseMarks.push(`${c.id} ${what}`);
      if (!marks && reason && SHAPE.includes(reason)) missed.push(`${c.id} ${what}: ${reason}`);
    }
  }
  return { falseMarks, missed, marked, asked };
}

describe('every published schema', () => {
  it('is usable, and uses only the keywords the editor reads', () => {
    expect(caps.length).toBeGreaterThan(80);
    for (const c of caps) {
      expect(usable(c.input_schema), c.id).toBe(c.input_schema);
      for (const s of nodes(c.input_schema)) for (const k of Object.keys(s)) expect(KEYWORDS, `${c.id}: ${k}`).toContain(k);
    }
    // the control: a keyword nobody reads is seen
    expect(KEYWORDS).not.toContain('pattern');
  });

  it('takes every example of its tool', () => {
    for (const c of caps) for (const ex of c.examples) expect(problems(c.input_schema, ex.input), `${c.id} ${ex.name}`).toEqual([]);
  });

  // a test for each tool: one for all of them came nearer its time limit with every tool added,
  // and a radio receiver works through a signal for each request
  const totals = { tools: 0, marked: 0, asked: 0 };
  // MCP's arguments are an object; four of the tools whose every field is optional read [] as {}
  const READS_A_LIST = ['algoglyph.workflow.search', 'algoglyph.maze.generate', 'algoglyph.dsp.fm-receive', 'algoglyph.dsp.modulations'];
  it.each(caps.map((c) => [c.id, c] as const))('agrees with the real tool on every changed request to %s', (id, c) => {
    const { falseMarks, missed, marked, asked } = compare([c], problems);
    expect(missed).toEqual([]);
    expect(falseMarks).toEqual(READS_A_LIST.includes(id) ? [`${id} $=[]`] : []);
    totals.tools++; totals.marked += marked; totals.asked += asked;
  }, 180_000);

  it('has asked thousands of requests, more than it marked', () => {
    expect(totals.tools).toBe(caps.length);
    expect(totals.marked).toBeGreaterThan(2000);
    expect(totals.asked).toBeGreaterThan(totals.marked);
  });

  it('would name an editor that skips a bound, a missing field, or marks what the tool takes (negative controls)', () => {
    const list = caps.filter((c) => c.id === 'algoglyph.euclid-gcd');
    const blind = (re: RegExp) => (s: Schema, v: unknown) => problems(s, v).filter((p) => !re.test(p.message));
    expect(compare(list, blind(/at most/)).missed.length).toBeGreaterThan(0);
    expect(compare(list, blind(/lacks the field/)).missed.length).toBeGreaterThan(0);
    const strict = compare(list, () => ['refused']);
    expect(strict.falseMarks).toEqual([]);
    expect(compare(caps.filter((c) => c.id === 'algoglyph.bin-packing'), () => ['refused']).falseMarks.length).toBeGreaterThan(0);
  });

  it('offers at the start of every arguments object exactly its fields, the required first, and writes ones it takes', () => {
    for (const c of caps) {
      const doc = '{}';
      const at = caretAt(doc, 1)!;
      const offered = choices(c.input_schema, doc, at);
      const root = resolve(c.input_schema, c.input_schema);
      expect(offered.map((o) => o.label).sort(), c.id).toEqual(Object.keys(root.properties!).sort());
      const need = root.required ?? [];
      expect(offered.slice(0, need.length).map((o) => o.label).sort(), c.id).toEqual([...need].sort());
      for (const o of offered) {
        const e = edit(doc, at, o);
        const after = doc.slice(0, e.from) + e.insert + doc.slice(e.to);
        const p = resolve(c.input_schema, root.properties![o.label]);
        // a default list or object is written whole
        if (p.default !== undefined && typeof p.default === 'object' && p.default !== null) { expect(JSON.parse(after)[o.label]).toEqual(p.default); continue; }
        const there = caretAt(after, e.caret)!;
        // inside a list or an object the field started with, its own values are not the question
        if (there.kind !== 'value' || there.path.length !== 1) continue;
        const values = choices(c.input_schema, after, there);
        // a field that names its values offers each; every offered value is one the schema takes there
        if (p.default !== undefined) expect(values.map((x) => x.label), `${c.id} ${o.label}`).toContain(JSON.stringify(p.default));
        for (const x of p.enum ?? []) expect(values.map((y) => y.label)).toContain(JSON.stringify(x));
        for (const x of p.oneOf ?? []) if (x.const !== undefined) expect(values.map((y) => y.label)).toContain(JSON.stringify(x.const));
        for (const x of values) {
          const v = edit(after, there, x);
          const doc2 = after.slice(0, v.from) + v.insert + after.slice(v.to);
          expect(problems(c.input_schema, JSON.parse(doc2)).filter((q) => q.at !== 'open'), `${c.id} ${doc2}`).toEqual([]);
        }
      }
    }
  });
});

describe('problems', () => {
  const at = (s: Schema, v: unknown) => problems(s, v).map((p) => `${p.at}: ${p.message}`);
  const input = { kind: 'fixture', id: 'sample-map' };
  const intent = { goal: 'shortest_path', start: 'A', target: 'B' };

  it('names the place, what is allowed and what is there', () => {
    expect(at(PLAN, { intent: { ...intent, heuristic: 'best', compare_expansions: 'yes' }, input })).toEqual([
      'value: $.intent.heuristic must be one of "auto", "zero", "informed", not "best"',
      'value: $.intent.compare_expansions must be true or false, not "yes"',
    ]);
    expect(at(PLAN, { intent: { goal: 'shortest_path', start: 'A', to: 'B' }, input })).toEqual([
      'open: $.intent lacks the field "target"',
      'key: $.intent.to is not a field here: expected one of "compare_expansions", "goal", "heuristic", "start", "target"',
    ]);
    expect(at(PLAN, { intent, input, contract_version: -1 })).toEqual(['value: $.contract_version must be at least 0, not -1']);
    expect(at(PLAN, [])).toEqual(['value: $ must be an object, not []']);
  });

  it('judges a union by the constant its value names', () => {
    expect(at(PLAN, { intent, input: { kind: 'csv', id: 'x' } })).toEqual([
      'open: $.input lacks the field "text"', 'key: $.input.id is not a field here: expected one of "kind", "text"']);
    expect(at(PLAN, { intent, input: { kind: 'file' } })).toEqual(['value: $.input.kind must be one of "fixture", "csv", "graph", not "file"']);
    expect(at(PLAN, { intent, input: { id: 'x' } })).toEqual(['open: $.input lacks the field "kind": one of "fixture", "csv", "graph"']);
    expect(at(PLAN, { intent, input: 3 })).toEqual(['value: $.input must be an object, not 3']);
    const graph = { edges: [{ from: 'A', to: 'B', cost: 'far' }], coordinates: { A: [1, 2, 3], B: [1], C: ['x', 0] } };
    expect(at(PLAN, { intent, input: { kind: 'graph', graph } })).toEqual([
      'value: $.input.graph.edges[0].cost must be a number, not "far"', 'value: $.input.graph.coordinates.A must have at most 2 items, not 3',
      'value: $.input.graph.coordinates.B must have at least 2 items, not 1', 'value: $.input.graph.coordinates.C[0] must be a number, not "x"']);
  });

  it('reads the keywords no example above uses: enum, a lone constant, anyOf, prefixItems, a type of two', () => {
    const s: Schema = {
      type: 'object', properties: {
        mode: { type: 'string', enum: ['a', 'b'] }, one: { const: 1 }, pair: { type: 'array', prefixItems: [{ type: 'string' }], items: { type: 'integer' } },
        any: { anyOf: [{ type: 'object', properties: { n: { type: 'integer' }, m: { type: 'integer' } }, required: ['n', 'm'] }, { type: 'string' }] }, name: { type: ['string', 'null'] },
      },
    };
    expect(at(s, { mode: 'a', one: 1, pair: ['x', 1], any: 'text', name: null, more: 'is allowed' })).toEqual([]);
    expect(at(s, { mode: 'c', one: 2, pair: [1, 'x'], any: { n: 1 }, name: 4 })).toEqual([
      'value: $.mode must be one of "a", "b", not "c"', 'value: $.one must be 1, not 2',
      'value: $.pair[0] must be text, not 1', 'value: $.pair[1] must be an integer, not "x"',
      'open: $.any lacks the field "m"', 'value: $.name must be text or null, not 4']);
  });

  it('every line it can write has a Czech sentence, whatever the values in it', () => {
    const czech = new Say(parseYaml(readFileSync('catalogue/i18n/cs/texts/shared.yaml', 'utf8')).texts);
    const types = ['integer', 'object', 'array', 'string', 'number', 'boolean'];
    const lines = new Set<string>([
      ...types.flatMap((type) => [{ type }, { type: [type, 'null'] }].flatMap((s) => problems({ properties: { a: s } } as Schema, { a: type === 'object' ? 1 : {} }))).map((p) => p.message),
      ...[{ type: 'null' }, { type: ['string', 'number'] }].flatMap((s) => problems(s as Schema, {})).map((p) => p.message),
      ...problems({ properties: { b: {} }, additionalProperties: false }, { a: 1 }).map((p) => p.message),
      ...problems({ properties: { b: {}, c: {} }, additionalProperties: false }, { a: 1 }).map((p) => p.message)]);
    for (const c of caps) for (const e of c.examples.slice(0, 1)) for (const [, v] of [...changed(e.input), ...beyond(c.input_schema, c.input_schema, e.input)]) for (const p of problems(c.input_schema, v)) lines.add(p.message);
    expect(lines.size).toBeGreaterThan(200);
    expect([...lines].filter((l) => { const to = czech.say(l); return !to || /\b(?:must|lacks|field|expected|one of|items)\b/.test(to.replace(/"[^"]*"/g, '')); }).slice(0, 5)).toEqual([]);
  });

  it('stops at its limit and shortens a long value', () => {
    const edges = Array.from({ length: 50 }, () => 'x'.repeat(100));
    const found = problems(PLAN, { intent, input: { kind: 'graph', graph: { edges } } });
    expect(found).toHaveLength(MAX_PROBLEMS);
    expect(found[0].message).toMatch(/must be an object, not "x{58}…$/);
  });
});

describe('usable and resolve', () => {
  it('says when nothing can be derived', () => {
    for (const s of [undefined, null, true, 'x', [], {}, { type: 'object' }, { $ref: '#/$defs/gone' }]) expect(usable(s)).toBeNull();
    const none = { type: 'object', properties: {}, additionalProperties: false };
    expect(usable(none)).toBe(none);
    expect(usable({ $ref: '#/$defs/a', $defs: { a: { properties: {} } } })).not.toBeNull();
  });
  it('follows a reference, what stands beside it winning', () => {
    const root: Schema = { $defs: { a: { $ref: '#/$defs/b', description: 'a' }, b: { type: 'integer', description: 'b', default: 1 } } };
    expect(resolve(root, { $ref: '#/$defs/a', default: 2 })).toEqual({ type: 'integer', description: 'a', default: 2 });
    expect(inWords(root, { $ref: '#/$defs/a' })).toBe('integer');
    expect(['minimum', 'maximum'].map((k) => inWords(root, { type: 'number', [k]: 3 }))).toEqual(['number, at least 3', 'number, at most 3']);
    expect(inWords(root, { type: 'number', minimum: 1, maximum: 3 })).toBe('number, 1 to 3');
  });
});

describe('the place of a problem', () => {
  const marked = (doc: string, path: (string | number)[], where: 'value' | 'key' | 'open' = 'value') => {
    const r = rangeOf(readDoc(doc), { path, at: where });
    return doc.slice(r.from, r.to);
  };
  it('is the value, the name or the brace, in every layout, and the last of a name written twice', () => {
    const v = { a: { b: [1, { 'odd "key"': 'x, y: {z}' }] }, n: 1 };
    for (const doc of [JSON.stringify(v), prettyJson(v, 0)]) {
      expect(marked(doc, ['a', 'b', 0])).toBe('1');
      expect(marked(doc, ['a', 'b', 1, 'odd "key"'])).toBe('"x, y: {z}"');
      expect(marked(doc, ['a', 'b', 1, 'odd "key"'], 'key')).toBe('"odd \\"key\\""');
      expect(marked(doc, ['a'], 'open')).toBe('{');
      expect(JSON.parse(marked(doc, []))).toEqual(v);
    }
    expect(marked('{"n": 1, "n": "x"}', ['n'])).toBe('"x"');
    expect(marked('', ['n'])).toBe('');
  });
});

describe('completion while the text does not parse', () => {
  /** The document with `|` at the caret, completed by the choice `pick`; the result keeps the caret. */
  const type = (marked: string, pick?: string, schema: Schema = PLAN) => {
    const pos = marked.indexOf('|'), doc = marked.replace('|', '');
    const at = caretAt(doc, pos);
    if (!at) return null;
    const list = choices(schema, doc, at);
    if (!pick) return list.map((c) => c.label);
    const e = edit(doc, at, list.find((c) => c.label === pick)!);
    const out = doc.slice(0, e.from) + e.insert + doc.slice(e.to);
    return `${out.slice(0, e.caret)}|${out.slice(e.caret)}`;
  };

  it('starts an empty document, and writes a name with its colon, its comma and a start', () => {
    expect(type('|', '{}')).toBe('{|}');
    expect(type('{|}', 'intent')).toBe('{"intent": {|}}');
    expect(type('{"in|', 'input')).toBe('{"input": {|}');
    expect(type('{|"intent": {}}', 'contract_version')).toBe('{"contract_version": 1|,"intent": {}}');
    expect(type('{"intent": {} |}', 'input')).toBe('{"intent": {} , "input": {|}}');
    expect(type('{"int|": {}}', 'intent')).toBe('{"intent"|: {}}');
    expect(type('{"intent": {"goal": "x", |}}', 'heuristic')).toBe('{"intent": {"goal": "x", "heuristic": "auto"|}}');
    expect(type('{"intent": {|}}', 'start')).toBe('{"intent": {"start": "|"}}');
  });

  it('offers only the names still missing, and in a union those of the branch the value names', () => {
    expect(type('{"intent": {"goal": "x", |}}')).toEqual(['start', 'target', 'compare_expansions', 'heuristic']);
    expect(type('{"input": {"kind": "csv", |}}')).toEqual(['text']);
    expect(type('{"input": {|"kind": "graph"}}')).toEqual(['graph']);
    expect(type('{"input": {|}}')).toEqual(['kind', 'id', 'text', 'graph']);
    expect(type('{"input": {"kind": "graph", "graph": {"edges": [{|}]}}}')).toEqual(['cost', 'from', 'to']);
    expect(type('{"input": {"kind": "graph", "graph": {"edges": [{"from": "A"}, {"from": "B", |')).toEqual(['cost', 'to']);
  });

  it('offers the values a schema names, the default first and marked, a constant’s alternatives too', () => {
    expect(type('{"intent": {"heuristic": |}}')).toEqual(['"auto"', '"zero"', '"informed"']);
    expect(type('{"intent": {"heuristic": "z|"}}', '"zero"')).toBe('{"intent": {"heuristic": "zero"|}}');
    expect(type('{"intent": {"heuristic": "z|\n}}', '"zero"')).toBe('{"intent": {"heuristic": "zero"|\n}}');
    expect(type('{"intent": {"compare_expansions": tr|}}', 'true')).toBe('{"intent": {"compare_expansions": true|}}');
    expect(type('{"input": {"kind": "csv|"}}')).toEqual(['"fixture"', '"csv"', '"graph"']);
    const doc = '{"intent": {"compare_expansions": }}';
    expect(choices(PLAN, doc, caretAt(doc, 34)!).map((c) => `${c.label} ${c.detail}`)).toEqual(['false default', 'true value']);
    const wf = of('algoglyph.workflow.interpret');
    expect(type('{"start": |}', undefined, wf)).toEqual(['null']);
    expect(type('{|}', 'start', wf)).toBe('{"start": "|"}');
    const list: Schema = { properties: { modes: { type: 'array', items: { enum: ['a', 'b'] } }, only: { const: 'x' } } };
    expect(type('{"modes": ["a", |]}', undefined, list)).toEqual(['"a"', '"b"']);
    expect(type('{"modes": [|]}', '"b"', list)).toBe('{"modes": ["b"|]}');
    expect(type('{"modes": ["|"]}', '"b"', list)).toBe('{"modes": ["b"|]}');
    expect(type('{|}', 'only', list)).toBe('{"only": "x"|}');
    expect(type('{|}', 'modes', list)).toBe('{"modes": [|]}');
  });

  it('offers nothing where nothing may stand', () => {
    for (const doc of ['{}|', '"x|"', '{"intent" |}', '{"intent": {}| }', '{"a": [1 |]}', ', |', '} |']) expect(type(doc), doc).toBeNull();
    expect(type('{"unknown": |}')).toEqual([]);
    expect(type('{"unknown": {|}}')).toEqual([]);
  });
});

describe('a value set in a document', () => {
  it('leaves every other character as it was', () => {
    const big = '{"n":9007199254740993,  "a": {"b": [1,2]}}';
    expect(setIn(big, 'a.b', 3)).toBe('{"n":9007199254740993,  "a": {"b": 3}}');
    expect(setIn(big, 'a.c', [1])).toBe('{"n":9007199254740993,  "a": {"b": [1,2], "c": [1]}}');
    expect(setIn('{\n  "a": 1\n}\n', 'b.c', true)).toBe('{\n  "a": 1,\n  "b": {"c": true}\n}\n');
    expect(setIn('{"a": 1, "a": 2}', 'a', 3)).toBe('{"a": 1, "a": 3}'); // the last one counts, as in JSON.parse
    expect(setIn('{"a": null}', 'a.b', 1)).toBe('{"a": {"b": 1}}');
    for (const empty of ['', ' ', '{}', '{ }']) expect(JSON.parse(setIn(empty, 'a.b', 'x')), empty).toEqual({ a: { b: 'x' } });
  });
});
