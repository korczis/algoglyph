// The IDE's own highlighter for pages written by the build (ADR 0040): one grammar per language, so
// a listing in a paper has the colours the same file has in the editor.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// the bundler resolves './x' to './x.ts'; Node, which runs the paper gate, needs to be told
registerHooks?.({
  resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && context.parentURL?.endsWith('.ts')) {
      const url = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(fileURLToPath(url))) return next(url.href, context);
    }
    return next(specifier, context);
  },
});
const { fenceLang, highlightToHtml } = await import('../../src/ide/languages.ts');

/** A block of code: highlighted, scrolling on its own, reachable by keyboard (WCAG 2.1.1). */
export const codeBlock = (text, lang) => `<div class="ag-editor"><pre tabindex="0" data-lang="${fenceLang(lang ?? '')}"><code>${highlightToHtml(text, fenceLang(lang ?? ''))}</code></pre></div>\n`;
