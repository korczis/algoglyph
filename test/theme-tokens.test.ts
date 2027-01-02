// The semantic colours of src/styles/app.css (ADR 0055): each has a light and a dark half, a shell the
// reader set to light takes every light half back, and no markup names a colour the theme lacks.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const css = readFileSync(join(ROOT, 'src/styles/app.css'), 'utf8');
const NAME = '(?:heading|body(?:-(?:strong|muted|subtle))?|neutral-[a-z-]+|default-[a-z]+|gray(?!-))';

/** The semantic colours a block declares, by name. */
function block(opening: string): Record<string, string> {
  const at = css.indexOf(opening);
  expect(at, `${opening} is in app.css`).toBeGreaterThan(-1);
  const body = css.slice(at + opening.length, css.indexOf('\n}', at)).split('\n  }')[0]!;
  return Object.fromEntries([...body.matchAll(new RegExp(`--color-(${NAME}): ([^;]+);`, 'g'))].map((m) => [m[1]!, m[2]!]));
}

const light = block('@theme {');
const dark = block('\n  .dark {');
const shell = block("\n  [data-shell-theme='light'] {");

function sources(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(`${dir}/${e.name}`) : /\.ts$/.test(e.name) ? [`${dir}/${e.name}`] : []);
}

describe('the semantic colours', () => {
  it('have two halves, and a light shell takes every light one back', () => {
    expect(Object.keys(light).length).toBeGreaterThan(10);
    expect(Object.keys(dark)).toEqual(Object.keys(light));
    expect(shell).toEqual(light);
    for (const name of Object.keys(light)) expect(dark[name], name).not.toBe(light[name]);
  });

  it('come from the theme in every file that names one', () => {
    const use = new RegExp(`(?<![\\w-])(?:[a-z-]+:)*(?:bg|text|border|ring|divide|fill|stroke|placeholder)-(${NAME})(?![\\w-])`, 'g');
    const files = ['index.html', 'src/styles/app.css', 'scripts/lib/papers-html.mjs', 'scripts/lib/site-pages.mjs', 'scripts/lib/site-files.mjs', ...sources('src')];
    const used = files.flatMap((f) => [...readFileSync(join(ROOT, f), 'utf8').matchAll(use)].map((m) => ({ f, name: m[1]! })));
    expect(used.length).toBeGreaterThan(500);
    expect(used.filter((u) => !(u.name in light))).toEqual([]);
  });
});
