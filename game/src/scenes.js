// Deterministic screenshot scenes. ?scene=title|play|combo|end with a fixed
// seed stages the exact moments the screenshots show: the title card, a
// round mid-chain with a word half-traced, a ×3 combo just banked with its
// floating score, and the round-end recap. The clock is frozen in scenes
// so repeated renders are identical.
(function (global) {
  'use strict';

  var Lexi = global.Lexi || (global.Lexi = {});
  var boardApi = Lexi.board;
  var gameState = Lexi.gameState;

  // Accept the solver's chain word, preferring a longer one when the board
  // offers it: short finds are set aside and the search retried.
  function acceptSolverWord(state) {
    var aside = {};
    Object.keys(state.usedWords).forEach(function (w) { aside[w] = true; });
    var hit = boardApi.findChainWord(state.board.letters, state.requiredLetter, aside);
    for (var tries = 0; hit && hit.word.length < 4 && tries < 10; tries++) {
      aside[hit.word] = true;
      var longer = boardApi.findChainWord(state.board.letters, state.requiredLetter, aside);
      if (!longer) break;
      hit = longer;
    }
    if (!hit) return null;
    state.path = hit.path.slice();
    return gameState.submitPath(state) ? hit : null;
  }

  function traceSolverPrefix(state, tiles) {
    var hit = boardApi.findChainWord(state.board.letters, state.requiredLetter, state.usedWords);
    if (hit) state.path = hit.path.slice(0, Math.min(tiles, hit.path.length));
    return hit;
  }

  function stageTitle(state) {
    state.phase = 'title';
    state.frozen = true;
  }

  function stagePlay(state) {
    gameState.startRound(state);
    acceptSolverWord(state);
    traceSolverPrefix(state, 99); // the whole next word, ready to submit
    state.timeLeft = 83;
    state.chainTimeLeft = 14;
    state.floatScore = null;
    state.frozen = true;
  }

  function stageCombo(state) {
    gameState.startRound(state);
    acceptSolverWord(state);
    acceptSolverWord(state);
    acceptSolverWord(state);
    traceSolverPrefix(state, 99); // the whole next word, ready to submit
    state.timeLeft = 64;
    state.chainTimeLeft = 17;
    state.frozen = true;
  }

  function stageEnd(state) {
    gameState.startRound(state);
    for (var i = 0; i < 5; i++) acceptSolverWord(state);
    state.timeLeft = 0;
    state.frozen = true; // freeze first: the recap must not read stored bests
    gameState.endRound(state);
  }

  function stageScene(state, scene) {
    if (scene === 'play') stagePlay(state);
    else if (scene === 'combo') stageCombo(state);
    else if (scene === 'end') stageEnd(state);
    else stageTitle(state);
  }

  var api = {
    stageScene: stageScene,
    acceptSolverWord: acceptSolverWord,
    traceSolverPrefix: traceSolverPrefix
  };

  Lexi.scenes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
