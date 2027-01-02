// The Czech index of the MCP routes (mcp/ under cs/, ADR 0057) takes its tools' titles and
// descriptions from the packages and the tables. Apart from vite-mcp-routes.mjs, because
// scripts/mcp-routes-check.mjs runs under plain node, which cannot load that module's lab host.
import { loadCatalogue } from './catalogue.mjs';
import { toolWords } from './say.mjs';
import { readLocale } from './site-i18n.mjs';

/** The Czech of a tool's title or description; undefined where there is none. */
export const czechWords = (root = process.cwd()) =>
  toolWords(root, 'cs', readLocale(root, 'cs'), loadCatalogue(root, { code: false }).model);
