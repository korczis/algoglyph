// The lessons of the Academy, derived: every algorithm package with a compiled contract teaches one,
// from the objectives, the common misconceptions and the exercises its README declares
// (algorithms/<id>/contract.json, `declarations.pedagogy`). Nothing lists them, so a new package has
// its lesson in the build that ships it. A contract without an objective or an exercise is an error
// that names the package: a lesson with nothing to do is not shown as one.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const LESSONS_SCHEMA = 'algoglyph.lessons/v1';
export const LESSONS_FILE = 'lessons.json';

/** `{ lessons, errors, files }` of every compiled contract under `root`, by package id. */
export function loadLessons(root) {
  const dir = join(root, 'algorithms');
  const lessons = [];
  const errors = [];
  const files = [];
  for (const id of existsSync(dir) ? readdirSync(dir).sort() : []) {
    const file = join(dir, id, 'contract.json');
    if (!existsSync(file)) continue;
    files.push(file);
    const { objectives = [], misconceptions = [], exercises = [] } = JSON.parse(readFileSync(file, 'utf8')).declarations?.pedagogy ?? {};
    if (!objectives.length) errors.push(`algorithms/${id}/README.md: the contract's pedagogy states no objective`);
    if (!exercises.length) errors.push(`algorithms/${id}/README.md: the contract's pedagogy has no exercise`);
    lessons.push({
      id, objectives, misconceptions,
      exercises: exercises.map((e) => ({ id: e.id, prompt: e.prompt, breaks: e.violates ?? [] })),
    });
  }
  return { lessons, errors, files };
}

export const lessonsJson = (lessons) => `${JSON.stringify({ schema: LESSONS_SCHEMA, lessons }, null, 2)}\n`;
