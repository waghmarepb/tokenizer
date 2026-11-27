// Serves the mock host page on this computer: node test/host-server.js (after npm run build).
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('./host.js', import.meta.url))],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  write: false,
});

const page = `<!doctype html><meta charset="utf-8"><title>Tokenizer mock host</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<body style="max-width:680px;margin:40px auto;padding:0 12px;font:15px system-ui">
<p>Mock Claude host</p>
<iframe sandbox="allow-scripts" style="width:100%;height:240px;border:0" title="Tokenizer panel"></iframe>
<script type="module" src="/host.js"></script>`;

const routes = {
  '/': ['text/html', () => page],
  '/host.js': ['text/javascript', () => bundle.outputFiles[0].text],
  '/panel.html': ['text/html', () => readFileSync(new URL('../dist/panel.html', import.meta.url))],
};

http
  .createServer((req, res) => {
    const url = req.url.split('?')[0];
    const route = Object.hasOwn(routes, url) ? routes[url] : null;
    if (!route) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': route[0] + '; charset=utf-8' }).end(route[1]());
  })
  .listen(5179, '127.0.0.1', () => console.log('http://localhost:5179/'));
