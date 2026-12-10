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
// A missing reason, a reason for a folder that now has a tool and a reason for a folder that no
// longer exists are all refused.

const RHAI_PATH = /^algorithms\/([^/]+)\/algorithm\.rhai$/;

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
    if (o.kind === 'rhai') {
      const m = RHAI_PATH.exec(o.path ?? '');
      if (!m) errors.push(`${c.id}: its Rhai origin.path ${JSON.stringify(o.path)} is not algorithms/<folder>/algorithm.rhai`);
      else if (!known.has(m[1])) errors.push(`${c.id}: its origin.path names ${o.path}, and algorithms/${m[1]}/ does not exist`);
      else tools.get(m[1]).push({ id: c.id, via: 'origin.path', evidence: o.path });
    } else {
      for (const id of c.catalogue ?? []) {
        if (known.has(id)) tools.get(id).push({ id: c.id, via: 'catalogue', evidence: `algorithms/${id}/README.md` });
      }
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

/** The reasons file: `<folder>: <reason>` per line; `#` starts a comment. */
export function parseReasons(text) {
  const reasons = new Map();
  const errors = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const m = /^([a-z0-9][a-z0-9-]*):\s+(\S.*)$/.exec(line);
    if (!m) errors.push(`line ${i + 1}: not "<folder>: <reason>": ${line}`);
    else if (reasons.has(m[1])) errors.push(`line ${i + 1}: ${m[1]} has a second reason`);
    else reasons.set(m[1], m[2]);
  });
  return { reasons, errors };
}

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

/** The columns whose gaps exceed their ceiling. */
export const overCeilings = (columns, gaps, ceilings) => columns.filter((c) => gaps[c].length > ceilings[c].max);
