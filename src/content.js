// Draws the token strip just above the claude.ai message box.
// Everything runs in the page: the draft is never stored or sent anywhere.
(function () {
  const { analyze } = globalThis.TokenizerEstimator;

  // Reference size for the bar. Real context limits depend on model and plan.
  const REFERENCE_WINDOW = 200000;

  // Strip size, and its gap above the message box, in pixels.
  const HEIGHT = 28;
  const GAP = 6;
  const RESERVED = HEIGHT + GAP;

  // claude.ai's markup can change; these are tried in order.
  const EDITOR_SELECTORS = [
    '[data-testid="chat-input"]',
    'div.ProseMirror[contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
  ];

  const host = document.createElement('div');
  host.id = 'tokenizer-strip';
  // A fixed overlay avoids inserting nodes into the page's own layout.
  host.style.cssText = 'position:fixed;z-index:40;display:none;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      .strip {
        display: flex; align-items: center; gap: 10px; height: ${HEIGHT}px;
        padding: 0 12px; box-sizing: border-box; overflow: hidden;
        background: #17171c; color: #8b8b96; border: 1px solid #2c2c35;
        border-radius: 8px; white-space: nowrap;
        font: 11px/1 ui-monospace, Consolas, monospace;
      }
      .dot { width: 6px; height: 6px; border-radius: 50%; background: #4cc3ff; flex: none; }
      .name { color: #fff; }
      /* Not Georgia: its low digits make 0 look like the letter o. */
      .tokens { color: #fff; font: italic 15px/1 Cambria, "Times New Roman", serif; font-variant-numeric: lining-nums; }
      .bar { flex: 1; min-width: 24px; height: 3px; background: #33333d; border-radius: 2px; }
      .fill { height: 100%; width: 0; background: #3b6cff; border-radius: 2px; }
      @container (max-width: 480px) { .extra { display: none; } }
      .wrap { container-type: inline-size; }
    </style>
    <div class="wrap">
      <div class="strip" title="Local estimate of your typed draft only. Excludes chat history, attachments, system instructions and the reply.">
        <span class="dot"></span><span class="name">tokenizer</span><span>DRAFT</span>
        <span class="tokens">~0</span><span>tokens</span>
        <span class="bar"><div class="fill"></div></span>
        <span class="extra share">0% of 200k</span>
        <span class="extra words">0 words</span>
        <span class="extra chars">0 chars</span>
      </div>
    </div>`;
  const part = (name) => shadow.querySelector('.' + name);

  function isVisible(el) {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  }

  function findEditor() {
    for (const selector of EDITOR_SELECTORS) {
      const el = [...document.querySelectorAll(selector)].find(isVisible);
      if (el) return el;
    }
    return null;
  }

  // The rounded card around the editor: the nearest ancestor with rounded
  // corners and a visible edge. Falls back to the editor itself.
  function findCard(editor) {
    let el = editor.parentElement;
    for (let depth = 0; el && el !== document.body && depth < 8; depth++, el = el.parentElement) {
      const style = getComputedStyle(el);
      const rounded = parseFloat(style.borderTopLeftRadius) >= 8;
      const edged = parseFloat(style.borderTopWidth) > 0 || style.boxShadow !== 'none';
      if (rounded && edged) return el;
    }
    return editor;
  }

  // innerText adds blank lines between paragraphs, so walk the nodes instead.
  function readDraft(editor) {
    let text = '';
    (function walk(node) {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          text += child.textContent;
        } else if (child.nodeName === 'BR') {
          if (!child.classList.contains('ProseMirror-trailingBreak')) text += '\n';
        } else {
          if (/^(P|DIV|LI|PRE|H[1-6]|BLOCKQUOTE)$/.test(child.nodeName) && text && !text.endsWith('\n')) {
            text += '\n';
          }
          walk(child);
        }
      }
    })(editor);
    return text;
  }

  const format = (n) => n.toLocaleString('en-US');
  let lastDraft = null;

  function render() {
    const editor = findEditor();
    if (!editor) {
      host.style.display = 'none';
      return;
    }
    if (!host.isConnected) document.documentElement.appendChild(host);

    const draft = readDraft(editor);
    if (draft !== lastDraft) {
      lastDraft = draft;
      const { tokens, words, chars } = analyze(draft);
      const percent = (tokens / REFERENCE_WINDOW) * 100;
      part('tokens').textContent = '~' + format(tokens);
      part('share').textContent =
        (tokens && percent < 0.1 ? '<0.1' : Number(percent.toFixed(1))) + '% of 200k';
      part('fill').style.width = Math.min(percent, 100) + '%';
      part('words').textContent = format(words) + (words === 1 ? ' word' : ' words');
      part('chars').textContent = format(chars) + (chars === 1 ? ' char' : ' chars');
    }

    const card = findCard(editor);
    // Reserve room so the strip does not cover the content above the box.
    if (card.style.marginTop !== RESERVED + 'px') card.style.marginTop = RESERVED + 'px';
    const box = card.getBoundingClientRect();
    const top = box.top - RESERVED;
    host.style.display = top < 0 ? 'none' : 'block';
    host.style.left = box.left + 'px';
    host.style.top = top + 'px';
    host.style.width = box.width + 'px';
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  }

  new MutationObserver(schedule).observe(document.body, {
    subtree: true, childList: true, characterData: true,
  });
  document.addEventListener('input', schedule, true);
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, true);
  // Catches layout changes that fire none of the above, such as a sidebar toggle.
  setInterval(schedule, 500);
  schedule();
})();
