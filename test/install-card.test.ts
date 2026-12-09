// install-card: the install channel's line where people read it. The page derives it from the URL
// it was served from (src/mcp/card.ts), the README from the site's URL (scripts/build-readme.mjs),
// so on the published site the two are the same line; the copy button reports a refusal.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COPIED_MS, copyText, installCard, siteBase } from '../src/mcp/card';
import { INSTALL_SCRIPT, installLine, NODE_MAJOR, uninstallLine } from '../src/mcp/manifest';
import { SITE } from '../src/core/site';
import { SITE as FLOW_SITE } from '../src/flow/cli';

describe('install card', () => {
  it('names the directory the page was served from, whatever route it shows', () => {
    expect(siteBase({ baseURI: 'https://korczis.github.io/algoglyph/#/p/pathfinding-compare' })).toBe(SITE);
    expect(siteBase({ baseURI: 'https://korczis.github.io/algoglyph/index.html?x=1' })).toBe(SITE);
    expect(siteBase({ baseURI: 'http://localhost:4173/' })).toBe('http://localhost:4173/');
  });

  it('gives the published site the README line', () => {
    const card = installCard(SITE);
    expect(card).toEqual({ line: installLine(SITE), uninstall: uninstallLine(SITE), script: `${SITE}${INSTALL_SCRIPT}`,
      node: NODE_MAJOR, copied: '' });
    const readme = readFileSync('README.md', 'utf8');
    expect(readme).toContain(`\`\`\`sh\n${card.line}\n\`\`\``);
    expect(readme).toContain(`\`\`\`sh\n${card.uninstall}\n\`\`\``);
    expect(FLOW_SITE).toBe(SITE);
    expect(COPIED_MS).toBeGreaterThan(0);
  });

  it('copies through the clipboard and reports a refusal or a missing clipboard', async () => {
    const got: string[] = [];
    expect(await copyText('a', { writeText: async (t) => { got.push(t); } })).toBe(true);
    expect(got).toEqual(['a']);
    expect(await copyText('b', { writeText: async () => { throw new Error('denied'); } })).toBe(false);
    expect(await copyText('c', undefined)).toBe(false);
  });
});
