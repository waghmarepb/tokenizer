# Tokenizer connector

An MCP server with an interactive panel ([MCP Apps](https://modelcontextprotocol.io)):
a black strip with its own draft box. The token estimate updates as you type in the panel.

It has one tool, `open_tokenizer`, with an optional `draft` argument.

## What it can and cannot do

- The panel appears inside the conversation, when Claude calls the tool. It does **not**
  sit above Claude's message box and cannot read what you type there.
- The count is the same local heuristic the Chrome extension uses
  (`../src/estimator.js`). It is not Claude's tokenizer and its error is unmeasured. It
  covers only the text in the panel.
- **Send to chat** appears only if the app says it accepts messages from a panel. In
  Claude Desktop it puts the text in the message box with a caution notice; you review
  it and send it yourself.

## Privacy

Typing in the panel is counted inside the panel; the panel code sends nothing to the
server. Text goes further only when you press **Send to chat** (it goes to Claude), or
when you give Claude a prompt and it passes it to the tool as `draft` (it goes to this
server). The server code does not store or log drafts. A hosting provider may keep its
own request logs.

## Build and test

Needs Node.js 20 or later.

```
npm install
npm test
```

`npm test` builds `dist/panel.html` and tests the server over stdio and HTTP.

To see the panel without Claude, run `node test/host-server.js` after building and open
`http://localhost:5179/`.

## Try it in Claude Desktop (this computer only)

1. Run `npm install` and `npm run build` in this folder.
2. In Claude Desktop, open **Settings > Developer > Edit Config**.
3. Add the `tokenizer` entry under `mcpServers`, keeping any entries already there.
   Use the full path to this folder:

   ```json
   {
     "mcpServers": {
       "tokenizer": {
         "command": "node",
         "args": ["D:\\work\\pradip-web-apps\\tokenizer\\connector\\src\\stdio.js"]
       }
     }
   }
   ```

4. Quit Claude Desktop completely, reopen it, and ask: **open Tokenizer**.

## Web and desktop through one address

`claude.ai` cannot reach a server on your computer. It needs this server at a public
HTTPS address, added in Claude's connector settings as a custom connector with the URL
`https://your-host/mcp`.

```
npm run build
HOST=0.0.0.0 ALLOWED_HOSTS=your-host npm start
```

- `PORT` sets the port (default 3333). The host must provide HTTPS.
- The server imports `../src/estimator.js`, so deploy the whole repository, not just
  this folder.
- There is **no sign-in or rate limit**: anyone who knows the address can call it. The
  tool only estimates text it is given, but consider the host's limits and costs.

Hosting has not been set up or tested yet.
