import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import api from '../api/receipt.mjs';

const port = Number(process.env.PORT || 3000);
const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/ocr.js': ['ocr.js', 'text/javascript; charset=utf-8'],
  '/receipt-import.js': ['receipt-import.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

const server = createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, 'http://localhost:' + port);
    if (url.pathname === '/api/receipt') {
      const body = ['GET', 'HEAD'].includes(incoming.method) ? undefined : incoming;
      const response = await api.fetch(new Request(url, {
        method: incoming.method, headers: incoming.headers, body, ...(body ? { duplex: 'half' } : {}),
      }));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const ocrAsset = url.pathname.match(/^\/ocr-assets\/(tesseract\.esm\.min\.js|worker\.min\.js|tesseract-core-(?:simd-)?lstm\.wasm\.js|(?:kor|eng)\.traineddata\.gz)$/);
    const file = files[url.pathname] || (ocrAsset && [
      'ocr-assets/' + ocrAsset[1],
      ocrAsset[1].endsWith('.js') ? 'text/javascript; charset=utf-8' : 'application/gzip',
    ]);
    if (!file) { outgoing.writeHead(404).end(); return; }
    const bytes = await readFile(new URL('../public/' + file[0], import.meta.url));
    outgoing.writeHead(200, { 'Content-Type': file[1] }).end(bytes);
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
  }
});
server.listen(port, '127.0.0.1', () => process.stdout.write('http://localhost:' + port + '\n'));
