// Local, approximate token estimate. This is a heuristic, not Claude's tokenizer.
(function (root) {
  // One alternative per kind of text; order matters.
  const PIECES =
    /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])|(\p{Script=Latin}+)|((?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Latin}])[\p{L}\p{M}])+)|(\p{N}+)|(\n+)|([ \t\r]+)|(\p{Extended_Pictographic})|([\s\S])/gu;

  function estimateTokens(text) {
    let tokens = 0;
    for (const m of (text || '').matchAll(PIECES)) {
      const [, cjk, latin, otherLetters, digits, newlines, spaces, emoji, symbol] = m;
      if (cjk) tokens += 1;
      else if (latin) tokens += Math.ceil(latin.length / 7);
      else if (otherLetters) tokens += Math.ceil(otherLetters.length / 2);
      else if (digits) tokens += Math.ceil(digits.length / 3);
      else if (newlines) tokens += 1;
      // A single space joins the next word; longer runs (indentation) cost extra.
      else if (spaces) tokens += spaces.length > 1 ? Math.ceil(spaces.length / 4) : 0;
      else if (emoji) tokens += 2;
      else if (symbol) tokens += 1;
    }
    return tokens;
  }

  function analyze(text) {
    const value = text || '';
    const trimmed = value.trim();
    return {
      tokens: trimmed ? estimateTokens(trimmed) : 0,
      words: trimmed ? trimmed.split(/\s+/).length : 0,
      chars: Array.from(trimmed).length,
    };
  }

  const api = { estimateTokens, analyze };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TokenizerEstimator = api;
})(globalThis);
