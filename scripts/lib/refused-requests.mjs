// A contracted package shows requests its preconditions refuse: `refused` in its cases.json, each
// with the precondition it breaks (issue #56, rule project.algorithm-contract). The packages that
// have none are listed in config/without-refused-requests.txt, and the list only shrinks:
//
//   a package without refused requests must be listed, so a new one brings at least one;
//   a listed package that has them now is stale (npm run contract takes it out);
//   an id the base commit did not list is refused. One of a package not in the tree yet may stay.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { idsOf, listed, prune } from './refusals.mjs';

export const WITHOUT = 'config/without-refused-requests.txt';

/** Each package with a cases.json and how many requests it refuses. */
export function refusedCounts(root) {
  const out = new Map();
  for (const id of readdirSync(join(root, 'algorithms')).sort()) {
    const file = join(root, 'algorithms', id, 'cases.json');
    if (existsSync(file)) out.set(id, (JSON.parse(readFileSync(file, 'utf8')).refused ?? []).length);
  }
  return out;
}

/** The listed packages that have refused requests now. */
export const broughtOne = (list, counts) => list.filter((id) => (counts.get(id) ?? 0) > 0);

/**
 * What is wrong with the list.
 * @param {Map<string, number>} counts package -> refused requests
 * @param {string[]} list the ids the list holds
 * @param {string[] | null} base the ids it held at the base commit; null when it was not there
 */
export function judgeWithout(counts, list, base = null) {
  const has = new Set(list);
  return [
    ...[...counts].filter(([id, n]) => !n && !has.has(id)).map(([id]) => `algorithms/${id}/cases.json has no refused request: give at least one, with the precondition it breaks`),
    ...broughtOne(list, counts).map((id) => `${WITHOUT}: ${id} has refused requests now; run npm run contract`),
    ...list.filter((id, i) => list.indexOf(id) !== i).map((id) => `${WITHOUT}: ${id} stands twice`),
    ...(base ? list.filter((id) => !base.includes(id)).map((id) => `${WITHOUT}: ${id} was added; the list only shrinks`) : []),
  ];
}

/** The list at a commit, or null when the commit does not have it. An unknown commit throws. */
export function listAt(root, rev) {
  const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (git('cat-file', '-e', `${rev}^{commit}`).status) throw new Error(`no commit ${rev}`);
  const r = git('show', `${rev}:${WITHOUT}`);
  return r.status ? null : idsOf(r.stdout);
}

export const withoutErrors = (root, rev = null) => judgeWithout(refusedCounts(root), listed(root, WITHOUT), rev ? listAt(root, rev) : null);

/** Takes the packages that brought a refused request out of the list; says which. */
export const shrinkWithout = (root) => prune(root, WITHOUT, broughtOne(listed(root, WITHOUT), refusedCounts(root)));

/** The list with one planted defect each, and the refusal each must draw. */
export function withoutControls(root) {
  const counts = refusedCounts(root), list = listed(root, WITHOUT), has = [...counts].find(([, n]) => n)[0];
  return [
    ['the committed list passes', judgeWithout(counts, list, list), null],
    ['a new package without a refused request', judgeWithout(new Map([...counts, ['planted-package', 0]]), list, list), 'algorithms/planted-package/cases.json has no refused request'],
    ['a new package that lists itself', judgeWithout(new Map([...counts, ['planted-package', 0]]), [...list, 'planted-package'], list), 'planted-package was added'],
    ['a listed package that has refused requests', judgeWithout(counts, [...list, has], [...list, has]), `${has} has refused requests now`],
  ].map(([name, errors, want]) => ({ name, errors, refused: want === null ? !errors.length : errors.some((e) => e.includes(want)) }));
}
