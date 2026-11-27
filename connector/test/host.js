// Stand-in for Claude: loads the panel in a sandboxed frame and speaks the MCP Apps protocol.
import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';

const frame = document.querySelector('iframe');
window.sentMessages = [];

const theme = new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.style.colorScheme = theme;
if (theme === 'dark') document.body.style.cssText += ';background:#1a1a1a;color:#eee';

const bridge = new AppBridge(null, { name: 'mock-host', version: '1.0.0' }, { message: { text: {} } }, {
  hostContext: { theme },
});
bridge.onmessage = async (params) => {
  window.sentMessages.push(params);
  return {};
};
bridge.onsizechange = ({ height }) => {
  if (height) frame.style.height = height + 'px';
};
bridge.oninitialized = () => {
  window.panelReady = true;
  bridge.sendToolInput({ arguments: { draft: 'can we create a tool' } });
};

await bridge.connect(new PostMessageTransport(frame.contentWindow, frame.contentWindow));
frame.srcdoc = await (await fetch('/panel.html')).text();
