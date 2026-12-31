import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('./src/', import.meta.url);
const types = {
  'index.html': 'text/html; charset=utf-8',
  'style.css': 'text/css; charset=utf-8',
  'app.js': 'text/javascript; charset=utf-8',
  'model.js': 'text/javascript; charset=utf-8',
  'store.js': 'text/javascript; charset=utf-8',
  'icons.js': 'text/javascript; charset=utf-8',
  'tasks.js': 'text/javascript; charset=utf-8',
  'library.js': 'text/javascript; charset=utf-8',
  'sw.js': 'text/javascript; charset=utf-8',
  'nunito.woff2': 'font/woff2',
  'font-license.txt': 'text/plain; charset=utf-8',
  'manifest.webmanifest': 'application/manifest+json',
  'icon.svg': 'image/svg+xml',
};
const port = Number(process.env.PORT ?? 4174);

createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!['GET', 'HEAD'].includes(request.method) || !Object.hasOwn(types, file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL(file, root));
    response.writeHead(200, { 'Content-Type': types[file], 'Cache-Control': 'no-cache' });
    response.end(request.method === 'GET' ? data : undefined);
  } catch {
    response.writeHead(500).end('Could not load My Lists.');
  }
}).listen(port, '127.0.0.1', () => console.log(`My Lists is running at http://localhost:${port}`));
