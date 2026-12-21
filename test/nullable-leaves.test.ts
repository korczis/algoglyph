// The runtime describes a result's leaf as its type or null where an example's output holds null
// there, and as its bare type elsewhere (describe(), crates/algoglyph-runtime/src/script.rs). Every
// reader of the output schema takes a nullable leaf as its type: a typed DAG port (src/contract/_node.mjs) fits an input of that type, and the derived locale
// pages (scripts/lib/i18n.mjs) name the type, not "integer,null".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkGraph, graph, nodeDescriptor } from '../src/contract/_node.mjs';

const caps = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities as { id: string; output_schema: { properties: Record<string, { type: unknown }> } }[];
const euclid = caps.find((c) => c.id === 'algoglyph.euclid-gcd')!;
const dijkstra = caps.find((c) => c.id === 'algoglyph.dijkstra')!;
const contract = JSON.parse(readFileSync('algorithms/euclid-gcd/contract.json', 'utf8'));

describe('a nullable result leaf', () => {
  it('is the type or null where an example holds null, and the bare type where none does', () => {
    expect(dijkstra.output_schema.properties.cost.type).toEqual(['number', 'null']);
    expect(euclid.output_schema.properties.gcd.type).toBe('integer');
  });
  it('types a DAG output port as its type, which fits an input of that type', async () => {
    const nullable = { ...euclid, output_schema: { properties: { ...euclid.output_schema.properties, gcd: { type: ['integer', 'null'] } } } };
    const d = await nodeDescriptor(nullable, contract);
    expect(d.outputs.find((o: { port: string }) => o.port === 'gcd').type).toBe('integer');
    const nodes = [{ id: 'n1', type: d.type, params: { a: 1071, b: 462 } }, { id: 'n2', type: d.type, params: { b: 21 } }];
    const g = await graph(nodes, [{ from: { node: 'n1', port: 'gcd' }, to: { node: 'n2', port: 'a' } }]);
    expect(checkGraph(g, { [d.type]: d })).toEqual([]);
  });
  it('types a null-only leaf as null and a leaf of several types by them all', async () => {
    const cap = { ...euclid, output_schema: { properties: { gone: { type: ['null'] }, either: { type: ['integer', 'string', 'null'] } } } };
    const d = await nodeDescriptor(cap, contract);
    expect(d.outputs).toEqual([{ port: 'gone', type: 'null' }, { port: 'either', type: 'integer|string' }]);
  });
  it('is named by its type in both derived locale pages', () => {
    expect(readFileSync('algorithms/dijkstra/i18n/README.en.md', 'utf8')).toMatch(/\| `cost` \| number \|/);
    expect(readFileSync('algorithms/dijkstra/i18n/README.cs.md', 'utf8')).toMatch(/\| `cost` \| číslo \|/);
    for (const l of ['en', 'cs']) expect(readFileSync(`algorithms/dijkstra/i18n/README.${l}.md`, 'utf8')).not.toMatch(/number,null/);
  });
});
