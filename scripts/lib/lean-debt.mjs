// The Lean debt is paid by whoever changes the algorithm (rule project.lean-debt-is-paid).
// config/algorithm-completeness.yaml lists the algorithms that still owe a proof; nothing in it
// makes the list shorter. This judges one change against its base: an algorithm whose method or
// picture the change touches may not go on owing `lean`, and no algorithm may start to owe it.
import { parse } from 'yaml';

export const OWED = 'config/algorithm-completeness.yaml';

/** The algorithms a completeness list says owe a proof. */
export function owingLean(text) {
  const owed = parse(text ?? '')?.owed ?? {};
  return new Set(Object.keys(owed).filter((id) => owed[id].includes('lean')));
}

/** The algorithm a path belongs to when the path is its method or its plate, else null. */
export function methodOf(path) {
  return /^algorithms\/([^/]+)\/(?:algorithm\.rhai|cases\.json|plate\/.+)$/.exec(path)?.[1] ?? null;
}

/** What a change is refused for: the lists before and after it, and the paths it touches. */
export function judgeDebt(before, after, paths) {
  const was = owingLean(before);
  const now = owingLean(after);
  const touched = new Set(paths.map(methodOf).filter(Boolean));
  const errors = [];
  for (const id of [...now].sort()) {
    if (!was.has(id)) errors.push(`${id} is put on the list of those that owe a Lean proof; the list only shrinks`);
    else if (touched.has(id)) errors.push(`${id} is changed and still owes algorithms/${id}/algorithm.lean; prove it in this change`);
  }
  return { errors, owing: now.size, paid: [...was].filter((id) => !now.has(id)).sort() };
}
