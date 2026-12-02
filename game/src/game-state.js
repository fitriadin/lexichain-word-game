// Round state: the clock, the chain, scoring and word validation. This
// module owns the rules of Lexichain; rendering and input only read and
// poke it. Every rejection carries its exact reason so the player always
// learns why a word did not count.
(function (global) {
  'use strict';

  var Lexi = global.Lexi || (global.Lexi = {});
  var dict = Lexi.dictionary;
  var tuning = Lexi.tuning;
  var boardApi = Lexi.board;
  var T = tuning.TUNING;

  function createRound(seed) {
    var rng = Lexi.random.makeRng(seed);
    var board = boardApi.generateBoard(rng);
    return {
      seed: seed,
      rng: rng,
      board: board,
      phase: 'title',           // title | playing | ended
      score: 0,
      timeLeft: T.roundSeconds,
      chainTimeLeft: 0,         // seconds left in the chain window
      requiredLetter: null,     // null: the next word may start anywhere
      chainCount: 0,            // words accepted in the current chain
      longestChain: 0,
      hintsLeft: T.hintsPerRound,
      path: [],                 // tile indexes of the word being traced
      hintPath: [],
      wordsFound: [],           // { word, points, multiplier } in play order
      usedWords: {},
      bestWord: null,           // { word, points }
      lastWord: null,
      feedback: null,           // { kind: 'good'|'bad'|'info', text }
      floatScore: null,         // { text, at } for the floating score popup
      frozen: false             // screenshot scenes freeze the clock
    };
  }

  function multiplierFor(state) {
    return Math.min(state.chainCount + 1, T.maxMultiplier);
  }

  function pathWord(state) {
    return state.path.map(function (i) { return state.board.letters[i]; }).join('');
  }

  // Why the traced word would be rejected right now, or null when it would
  // be accepted. The checks run cheapest-first and the wording matches the
  // rules panel word for word.
  function rejectionReason(state) {
    var word = pathWord(state);
    if (word.length < T.minWordLength) return 'At least 3 letters';
    if (state.requiredLetter && word.charAt(0) !== state.requiredLetter) {
      return 'Must start with ' + state.requiredLetter;
    }
    if (state.usedWords[word]) return 'Already used this round';
    if (!dict.isWord(word)) return 'Not in the dictionary';
    return null;
  }

  // Live state of the traced word for the HUD: 'ready' when it would be
  // accepted, 'chain' when it breaks the chain rule, else 'building'.
  function pathState(state) {
    var word = pathWord(state);
    if (!word) return 'empty';
    if (state.requiredLetter && word.charAt(0) !== state.requiredLetter) return 'chain';
    if (word.length >= T.minWordLength && dict.isWord(word) && !state.usedWords[word]) return 'ready';
    return 'building';
  }

  function startRound(state) {
    state.phase = 'playing';
    state.score = 0;
    state.timeLeft = T.roundSeconds;
    state.chainTimeLeft = 0;
    state.requiredLetter = null;
    state.chainCount = 0;
    state.longestChain = 0;
    state.hintsLeft = T.hintsPerRound;
    state.path = [];
    state.hintPath = [];
    state.wordsFound = [];
    state.usedWords = {};
    state.bestWord = null;
    state.lastWord = null;
    state.feedback = { kind: 'info', text: 'Trace a word of 3+ letters. Any start letter goes first!' };
    state.floatScore = null;
  }

  function endRound(state) {
    state.phase = 'ended';
    state.path = [];
    state.hintPath = [];
    state.feedback = null;
    state.floatScore = null;
    if (state.frozen) {
      // Screenshot scenes must render identically on every machine, so the
      // recap never depends on a stored personal best.
      state.newBest = true;
      state.bestScore = state.score;
      return;
    }
    var best = 0;
    try { best = parseInt(global.localStorage.getItem('lexichain-best') || '0', 10) || 0; } catch (e) { best = 0; }
    if (state.score > best) {
      try { global.localStorage.setItem('lexichain-best', String(state.score)); } catch (e) { /* private mode */ }
      state.newBest = true;
    } else {
      state.newBest = false;
    }
    state.bestScore = Math.max(best, state.score);
  }

  // Submit the traced word. Returns true when accepted. Acceptance grows
  // the chain: the next word must start with this word's last letter, the
  // multiplier steps up, and the chain window refreshes.
  function submitPath(state) {
    if (state.phase !== 'playing' || !state.path.length) return false;
    var word = pathWord(state);
    var reason = rejectionReason(state);
    if (reason) {
      state.feedback = { kind: 'bad', text: word + ' — ' + reason };
      state.rejectedAt = state.elapsed || 0;
      return false;
    }
    var multiplier = multiplierFor(state);
    var usedGold = state.path.some(function (i) { return state.board.kinds[i] === 'gold'; });
    var usedPearl = state.path.some(function (i) { return state.board.kinds[i] === 'pearl'; });
    var points = tuning.scoreWord(word, multiplier, usedGold);
    state.score += points;
    if (usedPearl) state.timeLeft += T.pearlBonusSeconds;
    state.usedWords[word] = true;
    state.wordsFound.push({ word: word, points: points, multiplier: multiplier });
    if (!state.bestWord || points > state.bestWord.points) {
      state.bestWord = { word: word, points: points };
    }
    state.lastWord = word;
    state.chainCount += 1;
    if (state.chainCount > state.longestChain) state.longestChain = state.chainCount;
    state.requiredLetter = word.charAt(word.length - 1);
    state.chainTimeLeft = T.chainWindowSeconds;
    state.floatScore = { text: '+' + points + ' ×' + multiplier, at: state.elapsed || 0 };
    state.feedback = {
      kind: 'good',
      text: word + ' +' + points + (usedGold ? ' (gold ×2)' : '') +
        (usedPearl ? ' (+5s pearl)' : '') + ' — next starts with ' + state.requiredLetter
    };
    var usedPath = state.path.slice();
    state.path = [];
    state.hintPath = [];
    boardApi.refillBoard(state.board, usedPath, state.rng, state.requiredLetter, state.usedWords);
    return true;
  }

  function useHint(state) {
    if (state.phase !== 'playing' || state.hintsLeft <= 0) return null;
    var hit = boardApi.findChainWord(state.board.letters, state.requiredLetter, state.usedWords);
    if (!hit) return null;
    state.hintsLeft -= 1;
    state.hintPath = hit.path.slice();
    state.path = [];
    state.feedback = { kind: 'info', text: 'Hint: trace ' + hit.word + ' — the glowing tiles spell it.' };
    return hit;
  }

  // Advance the clocks. When the chain window lapses the chain breaks: the
  // next word may start with any letter and the multiplier restarts at ×1.
  function tick(state, dtSeconds) {
    if (state.phase !== 'playing' || state.frozen) return;
    state.elapsed = (state.elapsed || 0) + dtSeconds;
    state.timeLeft -= dtSeconds;
    if (state.requiredLetter) {
      state.chainTimeLeft -= dtSeconds;
      if (state.chainTimeLeft <= 0) {
        state.requiredLetter = null;
        state.chainCount = 0;
        state.chainTimeLeft = 0;
        state.feedback = { kind: 'info', text: 'Chain window closed — the next word may start with any letter.' };
      }
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endRound(state);
    }
  }

  var api = {
    createRound: createRound,
    multiplierFor: multiplierFor,
    pathWord: pathWord,
    rejectionReason: rejectionReason,
    pathState: pathState,
    startRound: startRound,
    endRound: endRound,
    submitPath: submitPath,
    useHint: useHint,
    tick: tick
  };

  Lexi.gameState = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
