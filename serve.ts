// Ember Clash — local dev server.
//
// Serves game/ on http://localhost:8080 so the game can be played without
// a build step: `node serve.ts` (or `node serve.ts 9000` for another port).
// Standard library only. It answers the handful of content types a static
// browser game needs and refuses any request that would climb out of game/.
// A development convenience, not a production server.
import { createReadStream } from 'node:fs';
import { statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname } from 'node:path';
import { join } from 'node:path';
import { resolve } from 'node:path';
import { sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(fileURLToPath(new URL('./game', import.meta.url)));

function contentType(file: string): string {
  switch (extname(file)) {
    case '.html': return 'text/html; charset=utf-8';
    case '.js': case '.mjs': return 'text/javascript; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    case '.json': return 'application/json; charset=utf-8';
    case '.png': return 'image/png';
    case '.jpg': case '.jpeg': return 'image/jpeg';
    default: return 'application/octet-stream';
  }
}

function notFound(res: ServerResponse): void {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('not found\n');
}

function handle(req: IncomingMessage, res: ServerResponse): void {
  const rawPath = new URL(req.url ?? '/', 'http://localhost').pathname;
  const wanted = rawPath === '/' ? '/index.html' : rawPath;
  const file = resolve(join(gameRoot, wanted));
  const inside = file === gameRoot || file.startsWith(gameRoot + sep);
  if (!inside) { notFound(res); return; }
  let size = -1;
  try { size = statSync(file).size; } catch { notFound(res); return; }
  if (size < 0) { notFound(res); return; }
  res.writeHead(200, { 'Content-Type': contentType(file), 'Content-Length': size });
  createReadStream(file).pipe(res);
}

const portArg = Number(process.argv[2] ?? process.env.PORT ?? 8080);
const port = Number.isInteger(portArg) && portArg > 0 && portArg < 65536 ? portArg : 8080;
createServer(handle).listen(port, () => {
  console.log(`Ember Clash at http://localhost:${port}`);
});
