// The Node entry of the certified MCP answers (ADR 0026, rule project.mcp-answers-certified):
// every export of the import-free scripts/lib/mcp-certificates-core.mjs, with UNCERTIFIED
// completed by the sorting decisions public/capabilities.json implies. A browser imports the core
// and calls sortingCandidates() on the manifest it fetched.
import { readFileSync } from 'node:fs';
import { UNCERTIFIED, sortingCandidates } from './mcp-certificates-core.mjs';

const manifest = JSON.parse(readFileSync(new URL('../../public/capabilities.json', import.meta.url), 'utf8'));
Object.assign(UNCERTIFIED, sortingCandidates(manifest.capabilities));

export * from './mcp-certificates-core.mjs';
