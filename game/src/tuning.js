// Lexichain tuning: letter values, round timings, scoring steps and the
// frequency-weighted letter pool the board draws from. One place to balance
// the game without touching its rules.
(function (global) {
  'use strict';

  // Scrabble-style letter values, shown small on every tile.
  var LETTER_VALUES = {
    A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
    M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
    Y: 4, Z: 10
  };

  // How often each letter is drawn when a tile refills. Vowels and the
  // chain-friendly consonants (S, T, R, N, L, D) dominate so a chain rarely
  // dead-ends; the rare letters still show up for their points.
  var LETTER_POOL =
    'EEEEEEEEEEEE' + 'AAAAAAAAA' + 'IIIIIIIII' + 'OOOOOOOO' +
    'NNNNNN' + 'RRRRRR' + 'TTTTTT' + 'LLLL' + 'SSSS' + 'UUUU' +
    'DDDD' + 'GGG' + 'BB' + 'CC' + 'MM' + 'PP' + 'FF' + 'HH' +
    'VV' + 'WW' + 'YY' + 'K' + 'J' + 'X' + 'Q' + 'Z';

  var TUNING = {
    gridSize: 5,             // 5x5 board
    roundSeconds: 120,       // one round lasts two minutes
    chainWindowSeconds: 20,  // keep the chain alive: score again within 20s
    maxMultiplier: 5,        // chain multiplier caps at x5
    minWordLength: 3,        // words need at least three letters
    hintsPerRound: 3,        // the Hint button works three times a round
    pearlBonusSeconds: 5,    // a pearl tile adds five seconds to the clock
    goldFactor: 2,           // a gold tile doubles the word's score
    plantedChainLength: 4    // generation plants at least four chain words
  };

  // Longer words earn a length bonus on top of their letter values.
  function lengthBonus(wordLength) {
    if (wordLength >= 6) return 3;
    if (wordLength === 5) return 2;
    if (wordLength === 4) return 1.5;
    return 1;
  }

  // The points one accepted word earns: letter values, times the length
  // bonus, times the chain multiplier, doubled when a gold tile took part.
  function scoreWord(word, multiplier, usedGold) {
    var letters = 0;
    for (var i = 0; i < word.length; i++) letters += LETTER_VALUES[word[i]] || 0;
    var total = letters * lengthBonus(word.length) * multiplier;
    if (usedGold) total *= TUNING.goldFactor;
    return Math.round(total);
  }

  var api = {
    LETTER_VALUES: LETTER_VALUES,
    LETTER_POOL: LETTER_POOL,
    TUNING: TUNING,
    lengthBonus: lengthBonus,
    scoreWord: scoreWord
  };

  global.Lexi = global.Lexi || {};
  global.Lexi.tuning = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
