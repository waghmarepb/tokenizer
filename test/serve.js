// Minimal static server for the mock page. Serves only the files it needs.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILES = {
  '/test/mock.html': 'text/html',
  '/src/estimator.js': 'text/javascript',
  '/src/content.js': 'text/javascript',
};

http
  .createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (!Object.hasOwn(FILES, url)) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': FILES[url] + '; charset=utf-8' });
    fs.createReadStream(path.join(ROOT, url)).pipe(res);
  })
  .listen(5178, '127.0.0.1', () => console.log('http://localhost:5178/test/mock.html'));
