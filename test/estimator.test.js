const test = require('node:test');
const assert = require('node:assert');
const { estimateTokens, analyze } = require('../src/estimator.js');

test('empty or blank drafts are zero', () => {
  for (const text of ['', '   \n\n ', undefined]) {
    assert.deepStrictEqual(analyze(text), { tokens: 0, words: 0, chars: 0 });
  }
});

test('short English words count once each', () => {
  assert.strictEqual(estimateTokens('can we create a tool'), 5);
});

test('long words, digits and punctuation add tokens', () => {
  assert.strictEqual(estimateTokens('internationalization'), 3);
  assert.strictEqual(estimateTokens('1234567'), 3);
  assert.strictEqual(estimateTokens('a, b.'), 4);
});

test('non-Latin text is counted', () => {
  assert.strictEqual(estimateTokens('你好世界'), 4);
  assert.ok(estimateTokens('नमस्ते दुनिया') >= 4);
});

test('words and characters are reported', () => {
  const result = analyze('  hello there 👋 ');
  assert.strictEqual(result.words, 3);
  assert.strictEqual(result.chars, 13);
  assert.strictEqual(result.tokens, 4);
});

test('more text never lowers the estimate', () => {
  const base = 'function add(a, b) {\n    return a + b;\n}';
  assert.ok(estimateTokens(base + '\n' + base) > estimateTokens(base));
});
