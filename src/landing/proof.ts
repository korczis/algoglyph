// The home page's proof: what is checked, counted where it is computed (rule
// project.derived-facts). The capability, plate and lab counts come from the catalogue; the test
// files are counted by the build (vite.config.ts, __ALGOGLYPH_TEST_FILES__); the commit is the one
// the site was built from, the same revision.txt the deploy is verified against.
declare const __ALGOGLYPH_TEST_FILES__: number | undefined;
declare const __ALGOGLYPH_REVISION__: string | undefined;

export const REPO = 'https://github.com/korczis/algoglyph';

export interface ProofCard {
  key: string;
  value: string;
  label: string;
  detail: string;
  href: string;
}

export interface ProofInput {
  capabilities: number;
  live: number;
  labs: number;
  /** Test files the build counted; null when the build did not count them. */
  tests: number | null;
  /** The commit the site was built from, or null. */
  revision: string | null;
  /** Where the tools card leads: the capabilities manifest the tools are listed from. */
  toolsHref: string;
}

/** The build's own facts, as the bundle carries them. */
export function built(): Pick<ProofInput, 'tests' | 'revision'> {
  const tests = typeof __ALGOGLYPH_TEST_FILES__ === 'number' ? __ALGOGLYPH_TEST_FILES__ : null;
  const rev = typeof __ALGOGLYPH_REVISION__ === 'string' && /^[0-9a-f]{40}$/.test(__ALGOGLYPH_REVISION__)
    ? __ALGOGLYPH_REVISION__ : null;
  return { tests, revision: rev };
}

export function proofCards(p: ProofInput): ProofCard[] {
  const cards: ProofCard[] = [
    { key: 'tools', value: String(p.capabilities), label: 'MCP tools',
      detail: 'one per capability, the same in Claude Code, the browser and Rust', href: p.toolsHref },
    { key: 'live', value: String(p.live), label: 'Live plates',
      detail: 'each runs its own code in your browser', href: '#/collection?status=live' },
    { key: 'labs', value: String(p.labs), label: 'Labs', detail: 'algorithms raced side by side', href: '#/collection?status=all' },
  ];
  if (p.tests !== null) {
    cards.push({ key: 'tests', value: String(p.tests), label: 'Test files',
      detail: 'run on every commit before anything deploys', href: `${REPO}/tree/main/test` });
  }
  if (p.revision) {
    cards.push({ key: 'revision', value: p.revision.slice(0, 7), label: 'Built from commit',
      detail: 'production serves it in revision.txt, verified after each deploy', href: `${REPO}/commit/${p.revision}` });
  }
  return cards;
}
