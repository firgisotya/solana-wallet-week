import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { handle } from './digest.mjs';

const types = new Map([['/', 'text/html'], ['/app.js', 'text/javascript'], ['/style.css', 'text/css']]);
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/wallet') {
    const result = await handle(new Request(url, { method: req.method }));
    res.writeHead(result.status, Object.fromEntries(result.headers));
    return res.end(await result.text());
  }
  const type = types.get(url.pathname);
  if (!type) return res.writeHead(404).end();
  const path = url.pathname === '/' ? '/index.html' : url.pathname;
  try {
    const body = await readFile(new URL('./public' + path, import.meta.url));
    res.writeHead(200, { 'content-type': type + '; charset=utf-8' }).end(body);
  } catch {
    res.writeHead(500).end();
  }
}).listen(Number(process.env.PORT || 4182), '127.0.0.1', () => console.log('Wallet Week listening on port ' + (process.env.PORT || 4182)));
