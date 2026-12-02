// A tiny seeded random generator (mulberry32). Every board, refill and
// screenshot scene draws from one of these streams, so a seed always
// rebuilds the same game: seed 7 renders byte-identical screenshots.
(function (global) {
  'use strict';

  function makeRng(seed) {
    var state = (seed >>> 0) || 1;
    function nextFloat() {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      nextFloat: nextFloat,
      // Whole number in [0, bound).
      nextInt: function (bound) { return Math.floor(nextFloat() * bound); },
      // One item from a list.
      pick: function (list) { return list[Math.floor(nextFloat() * list.length)]; },
      // A shuffled copy; the input list is left alone.
      shuffled: function (list) {
        var copy = list.slice();
        for (var i = copy.length - 1; i > 0; i--) {
          var j = Math.floor(nextFloat() * (i + 1));
          var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
        }
        return copy;
      }
    };
  }

  var api = { makeRng: makeRng };

  global.Lexi = global.Lexi || {};
  global.Lexi.random = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
