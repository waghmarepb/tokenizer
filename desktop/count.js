// Local helper for overlay.ps1. Reads one base64 (UTF-8) draft per line on stdin and
// answers with one JSON line of counts. It uses the shared estimator and stores nothing.
const readline = require('node:readline');
const { analyze } = require('../src/estimator.js');

readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const text = Buffer.from(line.trim(), 'base64').toString('utf8');
  process.stdout.write(JSON.stringify(analyze(text)) + '\n');
});
