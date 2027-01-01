// What the build writes beside the bundle goes where the build goes: `vite build --outDir` used to put
// revision.txt and the certified labs' data into dist/ of the working tree, over another build's.
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import config from '../vite.config';
import { PUBLISHED } from '../scripts/lib/certified-labs-data.mjs';

const root = mkdtempSync(join(tmpdir(), 'algoglyph-out-'));
afterAll(() => rmSync(root, { recursive: true }));
const plugins = ((config as { plugins: unknown[] }).plugins.flat(9) as Plugin[]);
const call = (hook: unknown, ...args: unknown[]) => (hook as ((...a: unknown[]) => void) | undefined)?.(...args);
const written = (f: string) => (existsSync(f) ? statSync(f).mtimeMs : null);

describe('a build with another output folder', () => {
  it.each([['algoglyph-revision', 'revision.txt', /^(dev|[0-9a-f]{40})\n$/], ['algoglyph-certified', PUBLISHED, /^\{.*\}\n$/]])('%s writes %s there and leaves dist/ alone', (name, file, text) => {
    const plugin = plugins.find((p) => p.name === name)!, before = written(join('dist', file));
    call(plugin.configResolved, { root, build: { outDir: 'elsewhere' } });
    call(plugin.closeBundle);
    expect(readFileSync(join(root, 'elsewhere', file), 'utf8')).toMatch(text);
    expect(written(join('dist', file))).toBe(before);
  });
});
