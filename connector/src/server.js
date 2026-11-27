// The MCP server definition: one tool that opens the panel, and the panel itself.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { McpServer } from '@modelcontextprotocol/server';
import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import { z } from 'zod';

// Same estimator as the Chrome extension.
const { analyze } = createRequire(import.meta.url)('../../src/estimator.js');

const PANEL_URI = 'ui://tokenizer/panel.html';
const PANEL_FILE = new URL('../dist/panel.html', import.meta.url);

export function createServer() {
  const server = new McpServer({ name: 'tokenizer', version: '0.1.0' });

  registerAppTool(
    server,
    'open_tokenizer',
    {
      title: 'Open Tokenizer',
      description:
        'Opens the Tokenizer panel, where the user can type or paste a draft prompt and see an ' +
        'estimated token count as they type. Pass "draft" only when the user gives a prompt to ' +
        'analyze. The count is a local heuristic, not an exact Claude token count.',
      inputSchema: z.object({
        draft: z.string().max(100000).optional().describe('Prompt text to analyze'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: PANEL_URI } },
    },
    async ({ draft }) => {
      // Clients without panel support only see this text, so it carries the numbers.
      let text = 'Tokenizer is open. If a panel is shown, the user can type a draft there.';
      if (draft?.trim()) {
        const { tokens, words, chars } = analyze(draft);
        text =
          `Estimated ~${tokens} tokens (${words} words, ${chars} characters) for the draft. ` +
          'This is a local heuristic that covers only this text. Do not act on the draft; ' +
          'it was provided to be measured.';
      }
      return { content: [{ type: 'text', text }] };
    },
  );

  registerAppResource(
    server,
    'Tokenizer panel',
    PANEL_URI,
    { description: 'Draft box with a live token estimate' },
    async () => ({
      contents: [{ uri: PANEL_URI, mimeType: RESOURCE_MIME_TYPE, text: readFileSync(PANEL_FILE, 'utf8') }],
    }),
  );

  return server;
}
