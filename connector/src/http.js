// HTTP transport. A hosted copy of this is what claude.ai would connect to.
//
// By default it listens on this computer only. For hosting, set HOST=0.0.0.0 and
// ALLOWED_HOSTS to the public hostname(s), comma separated.
import http from 'node:http';
import { createMcpHandler, localhostAllowedHostnames } from '@modelcontextprotocol/server';
import { hostHeaderValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { createServer } from './server.js';

const PORT = Number(process.env.PORT) || 3333;
const HOST = process.env.HOST || '127.0.0.1';
const allowed = process.env.ALLOWED_HOSTS
  ? process.env.ALLOWED_HOSTS.split(',').map((name) => name.trim())
  : localhostAllowedHostnames();

const isAllowedHost = hostHeaderValidation(allowed);
const handleMcp = toNodeHandler(createMcpHandler(createServer));

http
  .createServer((req, res) => {
    // Rejects unexpected Host headers (protects a local server from DNS rebinding).
    if (!isAllowedHost(req, res)) return;
    if (req.url.split('?')[0] !== '/mcp') return res.writeHead(404).end('Not found');
    handleMcp(req, res);
  })
  .listen(PORT, HOST, () => console.log(`Tokenizer connector on http://${HOST}:${PORT}/mcp`));
