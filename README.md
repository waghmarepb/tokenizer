# Tokenizer

A Chrome extension that shows a black strip above the message box on claude.ai with an
estimated token count for the draft you are typing.

There is also a [Claude connector](connector/README.md): a panel with its own draft box
that opens inside a Claude conversation.

## Install

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose this folder.
4. Reload any open claude.ai tab.

After changing the code, click the extension's reload button, then reload the tab.

## What the number means

- It is a **local heuristic**, not Claude's tokenizer. Treat it as a rough guide; its
  error has not been measured against real token counts.
- It covers **only the text in the message box**. Chat history, attachments (including
  long pastes that claude.ai turns into attachments), system instructions and the reply
  are not counted.
- The bar compares the draft with a fixed 200k reference. Real limits depend on the
  model and plan.

## Privacy

The extension runs only on `https://claude.ai/*`, asks for no other permissions, and
does not store or send your draft.

## Develop

```
node --test test/estimator.test.js
```

`test/mock.html` is a stand-in chat page for checking the strip without signing in.
Serve this folder with `node test/serve.js` and open
`http://localhost:5178/test/mock.html`.
