// Rule project.nothing-moves-unprompted (ADR 0029): the site's own UI, as written in index.html,
// src/main.ts, src/ui, src/landing and the stylesheets, has no carousel, no timer that advances
// content, and no CSS perspective or yaw on content. A plate's own WebGL scene (src/plates) is its
// model, not page UI, and is not scanned. The browser half is the gate's landing section.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

const UI = ['index.html', 'src/main.ts', ...walk('src/ui'), ...walk('src/landing'), ...walk('src/styles')]
  .filter((f) => /\.(ts|css|html)$/.test(f));

/** Comment-free text: what the browser is given. */
const code = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '')
  .replace(/^\s*\/\/.*$/gm, '');

describe('the UI doctrine (ADR 0029)', () => {
  it('scans the page UI', () => {
    expect(UI.length).toBeGreaterThanOrEqual(8);
    expect(UI).toContain('src/ui/wing-gallery.ts');
  });

  it('has no carousel, no auto-advancing content and no 3D tilt on page UI', () => {
    const banned = [
      [/aria-roledescription|data-carousel|autoplay/i, 'a carousel or autoplay'],
      [/\bsetInterval\s*\(/, 'a repeating timer (content must not advance on its own)'],
      [/\brotate[XY]\s*\(|\bperspective(-origin)?\s*[:(]|\.style\.perspective|preserve-3d/, 'a CSS perspective or yaw'],
    ] as const;
    const found = UI.flatMap((f) => banned.filter(([re]) => re.test(code(f))).map(([, why]) => `${f}: ${why}`));
    expect(found).toEqual([]);
  });

  it('shows no wing summary behind an ellipsis on the landing gallery', () => {
    const html = code('index.html');
    const gallery = html.slice(html.indexOf('data-landing-wings'), html.indexOf('data-mcp-section'));
    expect(gallery.length).toBeGreaterThan(500);
    expect(gallery).not.toMatch(/line-clamp|truncate|text-ellipsis/);
  });
});
