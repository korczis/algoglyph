// The "callable N of M" figure (issue #56, rule project.capability-coverage) and the gate that
// refuses its fall.
//
//   M  the live entries of the catalogue
//   N  those whose own computation a served MCP tool answers: the tool is the entry's own Rhai
//      package (`cell.origin.path`) or a compiled kernel whose `catalogue` names the entry. A lab's
//      tool that also runs the entry beside others, and a tool with a similar name, do not count.
//
// N is the size of the derived facet `served-tools` (catalogue/facets.yaml, computed by loadFacets
// through entryTools), the same members #/try-mcp lists; nothing here counts them a second way. The
// gate's floor is not typed either: it is the same link read from the commit the change starts from.
import { spawnSync } from 'node:child_process';
import { parse } from 'yaml';
import { entryTools, toolTargets } from './algorithm-tools.mjs';

const REGISTRY = 'public/capabilities.json';

/** The facet that holds the callable entries. */
export const callableFacet = (model) => model.facets.find((f) => f.from === 'served-tools');

/** N's members and M of a loaded catalogue. */
export function callableOf(model) {
  return { ids: callableFacet(model)?.entries ?? [], live: model.entries.filter((e) => e.status === 'live').length };
}

const git = (root, ...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });

/** The status an entry's front matter declares; null when the text has none. */
function statusOf(text) {
  const front = /^---\n([\s\S]*?)\n---/.exec(text ?? '')?.[1];
  return front ? parse(front)?.status ?? null : null;
}

/**
 * The callable entries at a commit, read from git by the same link (entryTools): the registry's
 * targets whose entry (its folder's README, ADR 0021, or its file under catalogue/entries/) is live there.
 * Throws when the commit or its registry cannot be read, so a missing base never passes.
 */
export function callableAt(root, rev) {
  const show = (path) => { const r = git(root, 'show', `${rev}:${path}`); return r.status === 0 ? r.stdout : null; };
  const registry = show(REGISTRY);
  if (registry === null) throw new Error(`${rev}:${REGISTRY} cannot be read`);
  const { capabilities } = JSON.parse(registry);
  const targets = [...new Set(capabilities.flatMap((c) => toolTargets(c).map((t) => t.id)))];
  const live = targets.filter((id) => [`algorithms/${id}/README.md`, `catalogue/entries/${id}.md`]
    .some((p) => statusOf(show(p)) === 'live'));
  return [...entryTools(live, capabilities).keys()];
}

/** The commit a local change starts from: its merge base with origin/main, or HEAD's first parent on main itself. */
export function defaultBase(root) {
  const rev = (...args) => { const r = git(root, ...args); return r.status === 0 ? r.stdout.trim() : null; };
  const head = rev('rev-parse', 'HEAD');
  const base = rev('merge-base', 'HEAD', 'origin/main');
  const found = base && base !== head ? base : rev('rev-parse', '--verify', '--quiet', 'HEAD^1');
  if (!found) throw new Error('no base commit (no origin/main and no parent); name one with --base <rev>');
  return found;
}

/** The refusal when fewer live entries are callable than at the base, naming those that were lost; or null. */
export function callableRefusal(now, base) {
  if (now.length >= base.length) return null;
  const lost = base.filter((id) => !now.includes(id));
  return `callable over MCP fell from ${base.length} to ${now.length}: no tool, or no longer live: ${lost.join(', ')}`;
}
