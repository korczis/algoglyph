// The site's code block (src/ui/shell-model.ts) for pages written by the build (ADR 0040, ADR 0055):
// the block a listing has in the app, with the grammar the same file has in the editor.
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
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
const { fenceLang } = await import('../../src/ide/languages.ts');
const { codeBlockHtml } = await import('../../src/ui/shell-model.ts');

/** The site's one code block (ADR 0055), for a page written by the build in the language `ui`. */
export const blockFor = (ui) => (text, lang, opts = {}) => codeBlockHtml(text, fenceLang(lang ?? ''), { ui, ...opts });
// from the file, not from the function: a bundler renames and reprints a function, and the check of a
// built page (scripts/mcp-routes-check.mjs) then derives another text than the build wrote
const copy = readFileSync(new URL('../../src/ui/copy.ts', import.meta.url), 'utf8');
/** What answers the blocks' Copy on a page without the bundle. */
export const COPY_SCRIPT = `<script>(${stripTypeScriptTypes(copy.slice(copy.indexOf('function copyOnClick'))).trim()})(document)</script>`;
/** A command on such a page: one line, its numbers left out. */
export const commandBlock = (text, ui = 'en') => `${blockFor(ui)(text, 'shell', { numbers: false })}${COPY_SCRIPT}`;
