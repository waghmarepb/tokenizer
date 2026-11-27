// Bundles the panel into one self-contained HTML file: dist/panel.html.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

const result = await build({
  entryPoints: [here('./panel/panel.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  write: false,
  // The estimator lives outside this folder; resolve packages from here.
  nodePaths: [here('./node_modules')],
});

// A literal closing tag inside the bundle would end the inline script early.
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync(here('./panel/panel.html'), 'utf8').replace('/*PANEL_SCRIPT*/', () => script);

mkdirSync(here('./dist'), { recursive: true });
writeFileSync(here('./dist/panel.html'), html);
console.log(`dist/panel.html (${Math.round(html.length / 1024)} KB)`);
