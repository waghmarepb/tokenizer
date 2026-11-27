// Runs inside Claude's sandboxed frame. Typing is counted here, with no server calls.
import { App } from '@modelcontextprotocol/ext-apps';
import estimator from '../../src/estimator.js';

const REFERENCE_WINDOW = 200000;
const byId = (id) => document.getElementById(id);
const draft = byId('draft');
const format = (n) => n.toLocaleString('en-US');
let edited = false;

function update() {
  const { tokens, words, chars } = estimator.analyze(draft.value);
  const percent = (tokens / REFERENCE_WINDOW) * 100;
  byId('tokens').textContent = '~' + format(tokens);
  byId('share').textContent =
    (tokens && percent < 0.1 ? '<0.1' : Number(percent.toFixed(1))) + '% of 200k';
  byId('fill').style.width = Math.min(percent, 100) + '%';
  byId('words').textContent = format(words) + (words === 1 ? ' word' : ' words');
  byId('chars').textContent = format(chars) + (chars === 1 ? ' char' : ' chars');
  byId('copy').disabled = byId('send').disabled = !draft.value.trim();
  byId('status').textContent = '';
}

draft.addEventListener('input', () => {
  edited = true;
  update();
});

byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    byId('status').textContent = 'Copied';
  } catch {
    // The host may block the clipboard API inside the frame.
    draft.select();
    byId('status').textContent = document.execCommand('copy') ? 'Copied' : 'Selected. Press Ctrl+C or Cmd+C.';
  }
});

const app = new App({ name: 'Tokenizer', version: '0.1.0' }, {});

byId('send').addEventListener('click', async () => {
  const button = byId('send');
  button.disabled = true;
  try {
    const result = await app.sendMessage({ role: 'user', content: [{ type: 'text', text: draft.value }] });
    // Hosts may only place the text in the message box (Claude Desktop does), so
    // success does not mean it was sent.
    byId('status').textContent = result.isError
      ? 'Claude did not accept it. Use Copy.'
      : 'Passed to chat. If it is in the message box, review it and send.';
  } catch {
    byId('status').textContent = 'Could not send. Use Copy.';
  }
  button.disabled = false;
});

// Set before connecting so the first notification is not missed.
app.ontoolinput = ({ arguments: args }) => {
  // Never replace text the user has already typed.
  if (!edited && typeof args?.draft === 'string') {
    draft.value = args.draft;
    update();
  }
};

update();
app.connect().then(() => {
  // Offer "Send to chat" only where the host says it accepts messages.
  if (app.getHostCapabilities()?.message) byId('send').hidden = false;
});
