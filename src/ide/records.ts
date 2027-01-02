// The page of each of the repository's own documents (korczis/algoglyph#55): an architecture decision, a
// project rule, a file of docs/. The build writes them (scripts/lib/records.mjs); this is the one
// place that says where a file's page lies, for the build, the linker and a document's own links.

/** The folder of the pages, and of their index. */
export const DOCS_DIR = 'docs';

const PAGES: readonly [RegExp, string][] = [
  [/^\.ai\/repo\/adrs\/(\d{4})-[^/]*\.md$/, 'adr/'],
  [/^\.ai\/repo\/rules\/project\/([^/]+)\.v\d+\.md$/, 'rules/'],
  [/^docs\/(.+?)(?:\/README)?\.md$/, ''],
];

/** The page of a repository file, relative to the site (`./docs/adr/0019/`), or null where it has none. */
export function recordHref(path: string): string | null {
  for (const [re, dir] of PAGES) {
    const m = re.exec(path);
    if (m) return `./${DOCS_DIR}/${dir}${m[1].toLowerCase()}/`;
  }
  return null;
}
