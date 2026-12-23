// Which comparison labs (catalogue/labs.yaml) an outside caller can run, and why the others
// cannot (ADR 0038, rule project.capability-coverage). Everything is read from data somebody else
// owns: a lab's live entries from the catalogue, its tool from the registry (a capability whose
// `cell.origin.lab` names the lab), an entry's kernel from its algorithm folder, the sorting
// sidecar or config/callable-labs.yaml.
//
//   labsData       what the runtime's labs run, crates/algoglyph-runtime/data/labs.json
//   judgeLabs      each lab with a tool, or with the reason it has none
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const CONFIG = 'config/callable-labs.yaml';
export const DATA = 'crates/algoglyph-runtime/data/labs.json';
const MANIFEST = 'crates/algoglyph-kernels/src/sorting/kernels.json';

/** The live entries of a lab, in the catalogue's order. */
export const liveMembers = (model, lab) => model.entries.filter((e) => e.status === 'live' && (e.labs ?? []).includes(lab));

const hasPackage = (root, id) => existsSync(join(root, 'algorithms', id, 'algorithm.rhai'));

/** The live entries of a lab whose only kernel is TypeScript: no Rhai package, no compiled kernel. */
export const typescriptOnly = (root, model, lab) => liveMembers(model, lab)
  .filter((e) => !hasPackage(root, e.id) && !model.sidecar?.[e.id]).map((e) => e.id);

/** The served capability of each lab: lab id -> capability ids, from the registry's own origins. */
export function labTools(labs, capabilities) {
  const tools = new Map(labs.map((l) => [l.id, []]));
  const errors = [];
  for (const c of capabilities) {
    const lab = c.cell?.origin?.lab;
    if (lab === undefined) continue;
    if (tools.has(lab)) tools.get(lab).push(c.id);
    else errors.push(`${c.id}: its origin names the lab ${lab}, which catalogue/labs.yaml does not hold`);
  }
  return { tools, errors };
}

/**
 * The data the runtime's labs run on, and what is wrong with it: every callable lab with every one
 * of its live entries and the kernel that stands for it.
 */
export function labsData(root, model, config) {
  const errors = [];
  const kernels = new Map(JSON.parse(readFileSync(join(root, MANIFEST), 'utf8')).kernels.map((k) => [k.id, k]));
  const labs = Object.entries(config.labs).flatMap(([id, c]) => {
    const lab = model.labs.find((l) => l.id === id);
    if (!lab) { errors.push(`${CONFIG}: ${id} is not a lab of catalogue/labs.yaml`); return []; }
    const live = liveMembers(model, id);
    const named = c.kernels ?? {};
    for (const e of Object.keys(named)) if (!live.some((x) => x.id === e)) errors.push(`${CONFIG}: ${id} names ${e}, which is not a live entry of the lab`);
    const members = live.flatMap((e) => {
      const base = { entry: e.id, title: e.title };
      if (c.packages) {
        if (hasPackage(root, e.id)) return [{ ...base, kernel: e.id, ...(c.differs ? { differs: c.differs } : {}) }];
        errors.push(`${id}: ${e.id} has no algorithms/${e.id}/algorithm.rhai`);
        return [];
      }
      const own = model.sidecar?.[e.id];
      const k = named[e.id] ?? (own ? { kernel: own.kernel } : undefined);
      if (!k) { errors.push(`${id}: no compiled kernel stands for ${e.id}; name one in ${CONFIG}`); return []; }
      if (own && named[e.id]) errors.push(`${CONFIG}: ${id} names a kernel for ${e.id}, which its sidecar already does`);
      const m = kernels.get(k.kernel);
      if (!m) errors.push(`${id}: ${e.id} names the kernel ${k.kernel}, which ${MANIFEST} does not hold`);
      for (const o of Object.keys(k.options ?? {})) if (m && !m.options.includes(o)) errors.push(`${id}: ${e.id} sets ${o}, which the kernel ${k.kernel} does not read`);
      return [{ ...base, kernel: k.kernel, ...(k.options ? { options: k.options } : {}), ...(k.differs ? { differs: k.differs } : {}) }];
    });
    return [{ id, title: lab.title, members }];
  });
  return { data: { generator: 'node scripts/labs.mjs', labs }, errors };
}

const REASON = /^TypeScript only: ([a-z0-9-]+(?:, [a-z0-9-]+)*)\. \S/;

/**
 * What is wrong with the reasons: a lab with neither a tool nor a reason, a reason for a lab that
 * has a tool or is gone, and a reason whose list of TypeScript-only entries is not the measured one.
 * @param {{ id: string }[]} labs
 * @param {Map<string, string[]>} tools
 * @param {Map<string, string>} reasons
 * @param {(lab: string) => string[]} only the lab's TypeScript-only live entries
 */
export function judgeLabs(labs, tools, reasons, only) {
  const out = [];
  for (const { id } of labs) {
    const reason = reasons.get(id);
    const has = tools.get(id) ?? [];
    if (has.length) { if (reason) out.push(`stale reason for the lab ${id}: it has a tool now (${has.join(', ')})`); continue; }
    if (!reason) { out.push(`the lab ${id} has no MCP tool and no reason`); continue; }
    const m = REASON.exec(reason);
    const want = only(id);
    if (!m) out.push(`the reason of the lab ${id} is not "TypeScript only: <entry>, <entry>. <why>"`);
    else if (m[1].split(', ').sort().join() !== [...want].sort().join()) out.push(`stale reason for the lab ${id}: it lists ${m[1]}, and the entries with no package or compiled kernel are ${want.join(', ') || 'none'}`);
  }
  for (const id of reasons.keys()) if (!labs.some((l) => l.id === id)) out.push(`stale reason for the lab ${id}: catalogue/labs.yaml does not hold it`);
  return out;
}
