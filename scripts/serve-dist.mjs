#!/usr/bin/env node
// A built site on a free port of 127.0.0.1, as Pages serves it: a file, a directory's index.html,
// else 404; anything but GET and HEAD is 405.
//
//   node scripts/serve-dist.mjs [<dir>]     prints the address on one line and serves until stopped
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

/** Serves `dir`; answers `{ server, base }`, `base` ending in a slash. */
export async function serveDist(dir) {
  const root = resolve(dir);
  const server = createServer((req, res) => {
    const refuse = (code) => res.writeHead(code, { 'content-type': 'text/html' }).end(`<html>${code}</html>`);
    if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(405);
    let path;
    try { path = decodeURIComponent((req.url ?? '/').split('?')[0]); } catch { return refuse(400); }
    let file = normalize(join(root, path));
    if (file !== root && !file.startsWith(root + sep)) return refuse(404);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) return refuse(404);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    if (req.method === 'HEAD') return res.end();
    return createReadStream(file).pipe(res);
  });
  // A caller may hold this process longer than Node's 5 s idle limit; the next fetch would then reuse
  // a connection the server had closed (ECONNRESET).
  server.keepAliveTimeout = 0;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, base: `http://127.0.0.1:${server.address().port}/` };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { base } = await serveDist(process.argv[2] ?? 'dist');
  console.log(base);
}
