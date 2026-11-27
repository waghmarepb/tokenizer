// Starts the real server over both transports and talks to it as an MCP client.
import test from 'node:test';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

async function checkServer(client) {
  const { tools } = await client.listTools();
  assert.deepStrictEqual(tools.map((t) => t.name), ['open_tokenizer']);
  const [tool] = tools;
  assert.strictEqual(tool.title, 'Open Tokenizer');
  assert.strictEqual(tool.annotations.readOnlyHint, true);

  const { contents } = await client.readResource({ uri: tool._meta.ui.resourceUri });
  assert.strictEqual(contents[0].mimeType, 'text/html;profile=mcp-app');
  assert.ok(contents[0].text.includes('id="draft"'));
  assert.ok(!contents[0].text.includes('/*PANEL_SCRIPT*/'));

  const empty = await client.callTool({ name: 'open_tokenizer', arguments: {} });
  assert.match(empty.content[0].text, /Tokenizer is open/);

  const measured = await client.callTool({ name: 'open_tokenizer', arguments: { draft: 'can we create a tool' } });
  assert.match(measured.content[0].text, /~5 tokens \(5 words, 20 characters\)/);
}

test('works over stdio', async () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path('../src/stdio.js')] }));
  try {
    await checkServer(client);
  } finally {
    await client.close();
  }
});

test('works over HTTP and rejects unknown Host headers', async () => {
  const port = 3399;
  const child = spawn(process.execPath, [path('../src/http.js')], { env: { ...process.env, PORT: String(port) } });
  try {
    await new Promise((resolve, reject) => {
      child.stdout.once('data', resolve);
      child.once('exit', (code) => reject(new Error('server exited: ' + code)));
    });
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`)));
    await checkServer(client);
    await client.close();

    const status = await new Promise((resolve, reject) => {
      http
        .request({ host: '127.0.0.1', port, path: '/mcp', method: 'POST', headers: { Host: 'other.example' } }, (res) => {
          res.resume();
          resolve(res.statusCode);
        })
        .on('error', reject)
        .end();
    });
    assert.strictEqual(status, 403);
  } finally {
    child.kill();
  }
});
