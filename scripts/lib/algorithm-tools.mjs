// Which served MCP tool belongs to each algorithm folder: the `mcp-tool` column of the capability
// coverage matrix (rule project.capability-coverage, scripts/capability-matrix.mjs). The link is
// read from data the registry and the folder already own, never from a similarity of names:
//
//   Rhai  the capability's `cell.origin.path` is algorithms/<folder>/algorithm.rhai
//   Rust  the capability's `catalogue` lists the folder's id (cell.origin names only its crate)
//
// A folder's README may name its capability in its front matter (`capability:`); when it does, the
// registry must agree, so a link stated on one side only is refused. Every registry capability is
// a served MCP tool: tools/list is the registry (crates/algoglyph-cli/tests/capabilities.rs).
//
// A folder with no tool carries a written reason, one line per folder in the reasons file:
//   <folder>: <reason>
// or owes its Rhai package on the completeness list (`withOwed`, ADR 0042).
// A missing reason, a reason for a folder that now has a tool and a reason for a folder that no
// longer exists are all refused.

const RHAI_PATH = /^algorithms\/([^/]+)\/algorithm\.rhai$/;

/** The name a served capability has as an MCP tool: its id with every dot an underscore. */
export const toolName = (id) => id.replaceAll('.', '_');

/**
 * The catalogue ids one capability belongs to, read from the registry's own data: a Rhai package's
 * folder (its `cell.origin.path`), a Rust kernel's `catalogue`. A Rhai origin.path of another shape
 * belongs to nothing (`folderTools` refuses it).
 * @param {object} c a capability of the registry
 * @returns {{ id: string, via: 'origin.path' | 'catalogue', evidence: string }[]}
 */
export function toolTargets(c) {
  const o = c.cell?.origin ?? {};
  if (o.kind === 'rhai') {
    const m = RHAI_PATH.exec(o.path ?? '');
    return m ? [{ id: m[1], via: 'origin.path', evidence: o.path }] : [];
  }
  return (c.catalogue ?? []).map((id) => ({ id, via: 'catalogue', evidence: `algorithms/${id}/README.md` }));
}

/**
 * The served tools of each catalogue entry named in `ids`, by the same link as the folders': the
 * members of the derived facet `served-tools` (catalogue/facets.yaml, scripts/lib/catalogue.mjs).
 * @param {string[]} ids the entries that may hold a tool (the live ones)
 * @param {object[]} capabilities the registry
 * @returns {Map<string, string[]>} entry id -> its tool names, only for entries with one
 */
export function entryTools(ids, capabilities) {
  const known = new Set(ids);
  const out = new Map();
  for (const c of capabilities) {
    for (const t of toolTargets(c)) {
      if (!known.has(t.id)) continue;
      const list = out.get(t.id) ?? [];
      if (!list.includes(toolName(c.id))) list.push(toolName(c.id));
      out.set(t.id, list);
    }
  }
  return out;
}

/**
 * The tools of every folder, and the errors of the links.
 * @param {string[]} folders the directories under algorithms/
 * @param {object[]} capabilities the registry (public/capabilities.json `capabilities`)
 * @param {Map<string, string>} declared folder -> the capability its README names
 */
export function folderTools(folders, capabilities, declared = new Map()) {
  const known = new Set(folders);
  const tools = new Map(folders.map((f) => [f, []]));
  const errors = [];
  for (const c of capabilities) {
    const o = c.cell?.origin ?? {};
    const targets = toolTargets(c);
    if (o.kind === 'rhai' && !targets.length) {
      errors.push(`${c.id}: its Rhai origin.path ${JSON.stringify(o.path)} is not algorithms/<folder>/algorithm.rhai`);
    }
    for (const t of targets) {
      if (known.has(t.id)) tools.get(t.id).push({ id: c.id, via: t.via, evidence: t.evidence });
      else if (t.via === 'origin.path') errors.push(`${c.id}: its origin.path names ${o.path}, and algorithms/${t.id}/ does not exist`);
    }
  }
  for (const [folder, capId] of declared) {
    if (!known.has(folder)) continue;
    if (!capabilities.some((c) => c.id === capId)) {
      errors.push(`algorithms/${folder}/README.md names capability ${capId}, which the registry does not serve`);
    } else if (!tools.get(folder).some((t) => t.id === capId)) {
      errors.push(`algorithms/${folder}/README.md names capability ${capId}, whose origin.path or catalogue does not name ${folder}`);
    }
  }
  return { tools, errors };
}

/** The reasons file: `<folder>: <reason>` per line (a tool's file names capabilities); `#` starts a comment. */
export function parseReasons(text) {
  const reasons = new Map();
  const errors = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const m = /^([a-z0-9][a-z0-9.-]*):\s+(\S.*)$/.exec(line);
    if (!m) errors.push(`line ${i + 1}: not "<folder>: <reason>": ${line}`);
    else if (reasons.has(m[1])) errors.push(`line ${i + 1}: ${m[1]} has a second reason`);
    else reasons.set(m[1], m[2]);
  });
  return { reasons, errors };
}

/** The reason of a folder that owes its package and has no reason of its own (ADR 0042). */
export const OWES_PACKAGE = 'owes its Rhai package (config/algorithm-completeness.yaml)';

/**
 * The written reasons, and for a folder with neither a tool nor one of them the reason that the
 * completeness list gives: it owes its Rhai package. That list only shrinks and a new algorithm is
 * never on it, so a new folder without a tool is still refused.
 */
export const withOwed = (reasons, folders, tools, owed) => new Map([
  ...reasons,
  ...folders.filter((f) => !reasons.has(f) && !(tools.get(f) ?? []).length && (owed[f] ?? []).includes('rhai')).map((f) => [f, OWES_PACKAGE]),
]);

/**
 * Each folder judged: covered by a tool, or uncovered with its reason; the folders with no tool
 * and no reason (missing) and the reasons that no longer apply (stale).
 */
export function judgeFolders(folders, tools, reasons) {
  const known = new Set(folders);
  const covered = folders.filter((f) => (tools.get(f) ?? []).length > 0);
  const uncovered = folders.filter((f) => (tools.get(f) ?? []).length === 0).map((f) => ({ folder: f, reason: reasons.get(f) ?? null }));
  const missing = uncovered.filter((u) => u.reason === null).map((u) => u.folder);
  const stale = [...reasons.keys()].flatMap((f) => !known.has(f) ? [{ folder: f, why: `algorithms/${f}/ does not exist` }]
    : covered.includes(f) ? [{ folder: f, why: `it has a tool now (${tools.get(f).map((t) => t.id).join(', ')})` }] : []);
  return { covered, uncovered, missing, stale };
}

/**
 * The reason of each tool that runs a whole lab: derived, never written, because how many of the
 * lab's entries can be called alone changes with the registry. It names the count still owed.
 * @param {object[]} capabilities the registry
 * @param {(lab: string) => string[]} entriesOf the live entries of a lab
 * @returns {Map<string, string>} capability -> reason
 */
export function labReasons(capabilities, entriesOf) {
  const served = new Set(capabilities.flatMap((c) => toolTargets(c).map((t) => t.id)));
  return new Map(capabilities.filter((c) => c.cell?.origin?.lab && !toolTargets(c).length).map((c) => {
    const all = entriesOf(c.cell.origin.lab), own = all.filter((id) => served.has(id)).length;
    return [c.id, `runs every live entry of the lab ${c.cell.origin.lab} beside the others (cell.origin.lab); with a tool of its own: ${own} of ${all.length}, owed: ${all.length - own}`];
  }));
}

/**
 * What is wrong with the tools' side of the link: a tool that names an entry the catalogue does not
 * have, a tool that names none and has no written reason, and a reason that no longer applies.
 * @param {object[]} capabilities the registry
 * @param {Set<string>} entries the ids of the catalogue
 * @param {Map<string, string>} written capability -> why it belongs to no entry, as the file says
 * @param {Map<string, string>} derived the same of the labs' tools, which the file may not restate
 */
export function judgeTools(capabilities, entries, written, derived = new Map()) {
  const out = [...written.keys()].filter((id) => derived.has(id)).map((id) => `stale reason for ${id}: it runs a lab, and its reason is derived`);
  const reasons = new Map([...written, ...derived]);
  const served = new Map(capabilities.map((c) => [c.id, toolTargets(c).map((t) => t.id)]));
  for (const [id, of] of served) {
    for (const e of of) if (!entries.has(e)) out.push(`${id} names the entry ${e}, which the catalogue does not have`);
    if (!of.length && !reasons.has(id)) out.push(`${id} names no catalogue entry and has no reason`);
  }
  for (const id of reasons.keys()) {
    if (!served.has(id)) out.push(`stale reason for ${id}: it is not served`);
    else if (served.get(id).length) out.push(`stale reason for ${id}: it names ${served.get(id).join(', ')} now`);
  }
  return out;
}

/** The columns whose gaps exceed their ceiling. */
export const overCeilings = (columns, gaps, ceilings) => columns.filter((c) => gaps[c].length > ceilings[c].max);
