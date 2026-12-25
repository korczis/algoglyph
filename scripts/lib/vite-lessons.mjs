// `import lessons from 'virtual:lessons'`: the Academy's lessons, derived from every package's
// contract (scripts/lib/lessons.mjs), and the same data as lessons.json in the build. A package
// whose contract teaches nothing fails the build by name.
import { LESSONS_FILE, lessonsJson, loadLessons } from './lessons.mjs';

const ID = 'virtual:lessons';
const RESOLVED = `\0${ID}`;

export function lessons() {
  let root = process.cwd();
  return {
    name: 'algoglyph-lessons',
    configResolved(config) { root = config.root; },
    resolveId(id) { return id === ID ? RESOLVED : null; },
    load(id) {
      if (id !== RESOLVED) return null;
      const { lessons: list, errors, files } = loadLessons(root);
      for (const f of files) this.addWatchFile(f);
      if (errors.length) this.error(`lessons: ${errors.length} error(s)\n  ${errors.join('\n  ')}`);
      return `export default ${JSON.stringify(list)};`;
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: LESSONS_FILE, source: lessonsJson(loadLessons(root).lessons) });
    },
  };
}
