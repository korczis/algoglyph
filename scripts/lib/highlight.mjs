// The site's code block (src/ui/shell-model.ts) for pages written by the build (ADR 0040, ADR 0055):
// the block a listing has in the app, with the grammar the same file has in the editor.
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
const { fenceLang } = await import('../../src/ide/languages.ts');
const { codeBlockHtml } = await import('../../src/ui/shell-model.ts');
const { copyOnClick } = await import('../../src/ui/copy.ts');

/** The site's one code block (ADR 0055), for a page written by the build in the language `ui`. */
export const blockFor = (ui) => (text, lang, opts = {}) => codeBlockHtml(text, fenceLang(lang ?? ''), { ui, ...opts });
/** What answers the blocks' Copy on a page without the bundle. */
export const COPY_SCRIPT = `<script>(${copyOnClick})(document)</script>`;
/** A command on such a page: one line, its numbers left out. */
export const commandBlock = (text, ui = 'en') => `${blockFor(ui)(text, 'shell', { numbers: false })}${COPY_SCRIPT}`;
