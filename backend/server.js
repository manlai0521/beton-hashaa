// Компьютер дээр эсвэл энгийн Node сервер дээр ажиллуулна. Vercel дээр энэ файл хэрэггүй.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { handle } from './routes.js';

const root = join(import.meta.dirname, '../frontend');
const { headers: [{ headers }] } = JSON.parse(await readFile(join(import.meta.dirname, '../vercel.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const MAX_BODY = 5 * 1024 * 1024;

export const server = createServer(async (req, res) => {
  for (const { key, value } of headers) res.setHeader(key, value);
  try {
    const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY) return res.writeHead(413).end();
        chunks.push(chunk);
      }
      url.searchParams.delete('route');
      const response = await handle(new Request(url, {
        method: req.method, headers: req.headers, body: size ? Buffer.concat(chunks) : undefined,
      }));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      return res.end(Buffer.from(await response.arrayBuffer()));
    }
    const name = ['/', '/admin'].includes(url.pathname) ? 'index.html' : normalize(decodeURIComponent(url.pathname));
    const file = await readFile(join(root, name));
    res.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'application/octet-stream' }).end(file);
  } catch (error) {
    if (!['ENOENT', 'EISDIR'].includes(error.code)) console.error(error);
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Хуудас олдсонгүй');
  }
});

const port = process.env.PORT ?? 3000;
server.listen(port, () => console.log(`http://localhost:${server.address().port}`));
