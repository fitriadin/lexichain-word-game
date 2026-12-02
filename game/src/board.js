// Board generation and the chain solver. The guarantee this file keeps:
// the board is always playable. Generation plants a chain-feasible run of
// dictionary words as paths on the grid (each word starts with the last
// letter of the one before), refills keep a chain-valid word traceable,
// and the same solver powers the Hint button.
(function (global) {
  'use strict';

  var Lexi = global.Lexi || (global.Lexi = {});
  var dict = Lexi.dictionary;
  var tuning = Lexi.tuning;
  var SIZE = tuning.TUNING.gridSize;
  var CELLS = SIZE * SIZE;

  function rowOf(index) { return Math.floor(index / SIZE); }
  function colOf(index) { return index % SIZE; }

  // The eight neighbours of a cell, in a fixed order so every search is
  // deterministic for a given board.
  function neighbours(index) {
    var r = rowOf(index), c = colOf(index), out = [];
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        var nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) continue;
        out.push(nr * SIZE + nc);
      }
    }
    return out;
  }

  function areAdjacent(a, b) {
    return Math.abs(rowOf(a) - rowOf(b)) <= 1 && Math.abs(colOf(a) - colOf(b)) <= 1 && a !== b;
  }

  function drawLetter(rng) {
    return tuning.LETTER_POOL.charAt(rng.nextInt(tuning.LETTER_POOL.length));
  }

  // --- planting ------------------------------------------------------------
  // Lay one word onto a letter grid as a path. A cell may be reused when it
  // already holds the letter the word needs there; empty cells take the
  // letter. The search tries shuffled starts so planting varies by seed.
  function plantWord(letters, word, rng) {
    var starts = rng.shuffled(range(CELLS));
    for (var s = 0; s < starts.length; s++) {
      var path = extendPlant(letters, word, 0, starts[s], []);
      if (path) {
        for (var i = 0; i < path.length; i++) letters[path[i]] = word.charAt(i);
        return path;
      }
    }
    return null;
  }

  function extendPlant(letters, word, pos, cell, path) {
    if (path.indexOf(cell) !== -1) return null;
    var held = letters[cell];
    if (held && held !== word.charAt(pos)) return null;
    var next = path.concat(cell);
    if (pos === word.length - 1) return next;
    var options = neighbours(cell);
    // Prefer stepping onto cells that already hold the next letter: the
    // planted words then share tiles instead of fighting over them.
    options.sort(function (a, b) {
      var want = word.charAt(pos + 1);
      var scoreA = letters[a] === want ? 0 : (letters[a] ? 2 : 1);
      var scoreB = letters[b] === want ? 0 : (letters[b] ? 2 : 1);
      return scoreA - scoreB;
    });
    for (var i = 0; i < options.length; i++) {
      var found = extendPlant(letters, word, pos + 1, options[i], next);
      if (found) return found;
    }
    return null;
  }

  function range(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(i);
    return out;
  }

  // Pick a chain of dictionary words: word two starts with word one's last
  // letter, and so on. Short words plant more reliably, so candidates are
  // drawn from the three-to-five-letter words.
  function pickChainWords(rng, count) {
    var short = dict.ALL_WORDS.filter(function (w) { return w.length <= 5; });
    for (var attempt = 0; attempt < 60; attempt++) {
      var chain = [rng.pick(short)];
      var ok = true;
      for (var i = 1; i < count; i++) {
        var last = chain[i - 1].charAt(chain[i - 1].length - 1);
        var next = dict.wordsStartingWith(last).filter(function (w) {
          return w.length <= 5 && chain.indexOf(w) === -1;
        });
        if (!next.length) { ok = false; break; }
        chain.push(rng.pick(next));
      }
      if (ok) return chain;
    }
    return ['CAT', 'TOP', 'PIG', 'GUM'];
  }

  // Build a fresh board: plant the chain words, fill the rest with weighted
  // letters, then drop one gold tile and one pearl tile on plain cells.
  function generateBoard(rng) {
    var letters = new Array(CELLS).fill('');
    var planted = [];
    var chainWords = pickChainWords(rng, tuning.TUNING.plantedChainLength);
    chainWords.forEach(function (word) {
      var path = plantWord(letters, word, rng);
      if (path) planted.push({ word: word, path: path });
    });
    for (var i = 0; i < CELLS; i++) if (!letters[i]) letters[i] = drawLetter(rng);
    var kinds = new Array(CELLS).fill('plain');
    placeSpecial(kinds, rng, 'gold');
    placeSpecial(kinds, rng, 'pearl');
    return { letters: letters, kinds: kinds, planted: planted };
  }

  function placeSpecial(kinds, rng, kind) {
    var plain = [];
    kinds.forEach(function (k, i) { if (k === 'plain') plain.push(i); });
    if (plain.length) kinds[rng.pick(plain)] = kind;
  }

  // --- solver --------------------------------------------------------------
  // Find one traceable dictionary word that starts with the given letter
  // (or any letter when requiredLetter is null) and is not already used.
  // Returns { word, path } or null. Depth-first with prefix pruning; short
  // words are preferred so hints stay friendly.
  function findChainWord(letters, requiredLetter, usedWords) {
    var starts = [];
    for (var i = 0; i < CELLS; i++) {
      if (!requiredLetter || letters[i] === requiredLetter) starts.push(i);
    }
    var best = null;
    for (var s = 0; s < starts.length; s++) {
      var hit = searchFrom(letters, starts[s], '', [], usedWords);
      if (hit && (!best || hit.word.length < best.word.length)) best = hit;
      if (best && best.word.length === tuning.TUNING.minWordLength) break;
    }
    return best;
  }

  function searchFrom(letters, cell, text, path, usedWords) {
    if (path.indexOf(cell) !== -1) return null;
    var nextText = text + letters[cell];
    var nextPath = path.concat(cell);
    if (nextText.length >= tuning.TUNING.minWordLength &&
        dict.isWord(nextText) && !usedWords[nextText]) {
      return { word: nextText, path: nextPath };
    }
    if (nextText.length >= 8 || !dict.isPrefix(nextText)) return null;
    var around = neighbours(cell);
    for (var i = 0; i < around.length; i++) {
      var hit = searchFrom(letters, around[i], nextText, nextPath, usedWords);
      if (hit) return hit;
    }
    return null;
  }

  // --- refill --------------------------------------------------------------
  // After a word is accepted its tiles refill from the RNG stream. A used
  // gold or pearl respawns elsewhere so exactly one of each is in play.
  // Then the guarantee is restored: if no chain-valid word is traceable
  // for the next required letter, one is planted by overwriting a path.
  function refillBoard(board, usedPath, rng, requiredLetter, usedWords) {
    usedPath.forEach(function (cell) { board.letters[cell] = drawLetter(rng); });
    var goldGone = !board.kinds.some(function (k, i) { return k === 'gold' && usedPath.indexOf(i) === -1; });
    var pearlGone = !board.kinds.some(function (k, i) { return k === 'pearl' && usedPath.indexOf(i) === -1; });
    usedPath.forEach(function (cell) { board.kinds[cell] = 'plain'; });
    if (goldGone) placeSpecial(board.kinds, rng, 'gold');
    if (pearlGone) placeSpecial(board.kinds, rng, 'pearl');
    ensureChainWord(board, rng, requiredLetter, usedWords);
  }

  function ensureChainWord(board, rng, requiredLetter, usedWords) {
    if (findChainWord(board.letters, requiredLetter, usedWords)) return;
    var candidates = requiredLetter
      ? dict.wordsStartingWith(requiredLetter)
      : dict.ALL_WORDS;
    var usable = candidates.filter(function (w) { return w.length <= 5 && !usedWords[w]; });
    for (var attempt = 0; attempt < 24 && usable.length; attempt++) {
      var word = rng.pick(usable);
      var scratch = board.letters.slice();
      var path = plantWord(scratch, word, rng);
      if (path) {
        board.letters = scratch;
        if (findChainWord(board.letters, requiredLetter, usedWords)) return;
      }
    }
    // Last resort: stamp a short word along the top row.
    if (usable.length) {
      var fallback = usable[0];
      for (var i = 0; i < fallback.length; i++) board.letters[i] = fallback.charAt(i);
    }
  }

  var api = {
    SIZE: SIZE,
    CELLS: CELLS,
    rowOf: rowOf,
    colOf: colOf,
    neighbours: neighbours,
    areAdjacent: areAdjacent,
    drawLetter: drawLetter,
    plantWord: plantWord,
    pickChainWords: pickChainWords,
    generateBoard: generateBoard,
    findChainWord: findChainWord,
    refillBoard: refillBoard,
    ensureChainWord: ensureChainWord
  };

  Lexi.board = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
