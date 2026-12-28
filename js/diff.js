// Exact Word-level Steno Copy Checking Engine — Jodhana Steno Classes
// Formula (matches reference portal 100%):
//   Marks = ((Total Words - Incorrect) / Total Words) * 100  (2 decimal places)
//   Incorrect = wrong (substituted) + omitted (skipped) + extra (extra typed)
// Strict mode (default ON): preserves punctuation ( , । . ; : ? ! - ), matras, anusvara (ं), chandrabindu (ँ), and nukta (़)
window.StenoDiff = (function () {
  function normalizeToken(w, opts) {
    const strictPunct = !opts || opts.strictPunctuation !== false;
    let s = (w || '').normalize('NFC').trim();
    if (!strictPunct) {
      s = s.replace(/[।,.;:!?'"“”‘’()[\]{}–—-]/g, '');
    }
    return s;
  }

  // Tokenize text into words while tracking paragraph breaks (`\n`)
  function tokenizeWithParas(text) {
    const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    const tokens = [];
    lines.forEach((line, lineIdx) => {
      const words = line.replace(/[ \t]+/g, ' ').trim().split(' ').filter(Boolean);
      words.forEach((w, wi) => {
        tokens.push({ word: w, isParaBreak: wi === 0 && lineIdx > 0 && tokens.length > 0 });
      });
    });
    return tokens;
  }

  function tokenize(text) {
    return tokenizeWithParas(text).map((t) => t.word);
  }

  function countWords(text) {
    return tokenize(text).length;
  }

  // Optimal LCS word alignment with prefix/suffix trimming
  function alignTokens(refItems, hypTokens, opts) {
    const refTokens = refItems.map((x) => x.word);
    const refNorm = refTokens.map((w) => normalizeToken(w, opts));
    const hypNorm = hypTokens.map((w) => normalizeToken(w, opts));

    let start = 0;
    while (
      start < refNorm.length &&
      start < hypNorm.length &&
      refNorm[start] === hypNorm[start]
    ) {
      start++;
    }

    let refEnd = refNorm.length;
    let hypEnd = hypNorm.length;
    while (
      refEnd > start &&
      hypEnd > start &&
      refNorm[refEnd - 1] === hypNorm[hypEnd - 1]
    ) {
      refEnd--;
      hypEnd--;
    }

    const head = [];
    for (let i = 0; i < start; i++) {
      head.push({
        type: 'correct',
        ref: refTokens[i],
        hyp: hypTokens[i],
        para: refItems[i].isParaBreak,
      });
    }

    const tail = [];
    for (let i = 0; i < refNorm.length - refEnd; i++) {
      tail.push({
        type: 'correct',
        ref: refTokens[refEnd + i],
        hyp: hypTokens[hypEnd + i],
        para: refItems[refEnd + i].isParaBreak,
      });
    }

    const rItems = refItems.slice(start, refEnd);
    const hSlice = hypTokens.slice(start, hypEnd);
    const rn = refNorm.slice(start, refEnd);
    const hn = hypNorm.slice(start, hypEnd);

    const n = rn.length;
    const m = hn.length;

    let rawOps = [];

    // Greedy fallback for extraordinarily large passages (>1800x1800)
    if (n * m > 3200000) {
      let i = 0, j = 0;
      while (i < n || j < m) {
        if (i < n && j < m && rn[i] === hn[j]) {
          rawOps.push({ type: 'correct', ref: rItems[i].word, hyp: hSlice[j], para: rItems[i].isParaBreak });
          i++; j++;
        } else {
          let foundR = -1, foundH = -1;
          for (let d = 1; d <= 6; d++) {
            if (foundR === -1 && i + d < n && j < m && rn[i + d] === hn[j]) foundR = d;
            if (foundH === -1 && j + d < m && i < n && rn[i] === hn[j + d]) foundH = d;
          }
          if (foundR !== -1 && (foundH === -1 || foundR <= foundH)) {
            for (let k = 0; k < foundR; k++) rawOps.push({ type: 'omitted', ref: rItems[i + k].word, hyp: '', para: rItems[i + k].isParaBreak });
            i += foundR;
          } else if (foundH !== -1) {
            for (let k = 0; k < foundH; k++) rawOps.push({ type: 'extra', ref: '', hyp: hSlice[j + k], para: false });
            j += foundH;
          } else if (i < n && j < m) {
            rawOps.push({ type: 'wrong', ref: rItems[i].word, hyp: hSlice[j], para: rItems[i].isParaBreak });
            i++; j++;
          } else if (i < n) {
            rawOps.push({ type: 'omitted', ref: rItems[i].word, hyp: '', para: rItems[i].isParaBreak });
            i++;
          } else {
            rawOps.push({ type: 'extra', ref: '', hyp: hSlice[j], para: false });
            j++;
          }
        }
      }
      return head.concat(rawOps, tail);
    }

    // Standard LCS DP using Uint16Array rows
    const dp = new Array(n + 1);
    for (let i = 0; i <= n; i++) dp[i] = new Uint16Array(m + 1);

    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (rn[i] === hn[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          const a = dp[i + 1][j];
          const b = dp[i][j + 1];
          dp[i][j] = a >= b ? a : b;
        }
      }
    }

    let i = 0, j = 0;
    while (i < n && j < m) {
      if (rn[i] === hn[j]) {
        rawOps.push({ type: 'correct', ref: rItems[i].word, hyp: hSlice[j], para: rItems[i].isParaBreak });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        rawOps.push({ type: 'omitted', ref: rItems[i].word, hyp: '', para: rItems[i].isParaBreak });
        i++;
      } else {
        rawOps.push({ type: 'extra', ref: '', hyp: hSlice[j], para: false });
        j++;
      }
    }
    while (i < n) {
      rawOps.push({ type: 'omitted', ref: rItems[i].word, hyp: '', para: rItems[i].isParaBreak });
      i++;
    }
    while (j < m) {
      rawOps.push({ type: 'extra', ref: '', hyp: hSlice[j], para: false });
      j++;
    }

    // Pair adjacent omitted + extra runs into clean 'wrong' (red-strikethrough + green-correct) pairs
    const mid = [];
    for (let k = 0; k < rawOps.length; k++) {
      if (rawOps[k].type === 'omitted') {
        const omits = [];
        const extras = [];
        while (k < rawOps.length && rawOps[k].type === 'omitted') {
          omits.push(rawOps[k]);
          k++;
        }
        while (k < rawOps.length && rawOps[k].type === 'extra') {
          extras.push(rawOps[k]);
          k++;
        }
        k--;
        const pairs = Math.min(omits.length, extras.length);
        for (let p = 0; p < pairs; p++) {
          mid.push({ type: 'wrong', ref: omits[p].ref, hyp: extras[p].hyp, para: omits[p].para });
        }
        for (let p = pairs; p < omits.length; p++) {
          mid.push({ type: 'omitted', ref: omits[p].ref, hyp: '', para: omits[p].para });
        }
        for (let p = pairs; p < extras.length; p++) {
          mid.push({ type: 'extra', ref: '', hyp: extras[p].hyp, para: false });
        }
      } else {
        mid.push(rawOps[k]);
      }
    }

    return head.concat(mid, tail);
  }

  function evaluate(masterText, typedText, opts) {
    const refItems = tokenizeWithParas(masterText);
    const hypTokens = tokenize(typedText);
    const ops = alignTokens(refItems, hypTokens, opts);

    let correct = 0;
    let wrong = 0;
    let omitted = 0;
    let extra = 0;

    for (const op of ops) {
      if (op.type === 'correct') correct++;
      else if (op.type === 'wrong') wrong++;
      else if (op.type === 'omitted') omitted++;
      else if (op.type === 'extra') extra++;
    }

    const totalWords = refItems.length;
    const totalTyped = hypTokens.length;
    const incorrect = wrong + omitted + extra;

    // Exact Formula from Reference Copy Checking Portal:
    //   Marks = ((Total - Incorrect) / Total) * 100
    const rawMarks = totalWords > 0 ? ((totalWords - incorrect) / totalWords) * 100 : 0;
    const marks = Number(Math.max(0, Math.min(100, rawMarks)).toFixed(2));

    return {
      totalWords,
      totalTyped,
      correct,
      wrong,
      omitted,
      extra,
      incorrect,
      marks,
      ops,
    };
  }

  return { tokenize, tokenizeWithParas, countWords, evaluate };
})();
