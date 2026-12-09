// The entry of the bundle the site installs (dist/mcp/algoglyph-mcp.mjs): the program in host.ts.
import { main } from './host';

main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
