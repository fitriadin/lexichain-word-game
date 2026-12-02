// Boot: parse the URL, build the round, wire input, and run the frame
// loop. A scene parameter (?scene=play&seed=7) stages a frozen screenshot
// moment; without one the game opens on the title screen with a fresh
// random board.
(function (global) {
  'use strict';

  var Lexi = global.Lexi;
  var gameState = Lexi.gameState;
  var boardApi = Lexi.board;

  function queryParams() {
    var out = {};
    var text = global.location.search.replace(/^\?/, '');
    text.split('&').forEach(function (pair) {
      if (!pair) return;
      var parts = pair.split('=');
      out[decodeURIComponent(parts[0])] = decodeURIComponent(parts[1] || '');
    });
    return out;
  }

  var params = queryParams();
  var scene = params.scene || null;
  var seed = params.seed !== undefined && params.seed !== ''
    ? (parseInt(params.seed, 10) || 7)
    : (scene ? 7 : (Date.now() % 100000) + 1);

  var state = gameState.createRound(seed);
  state.elapsed = 0;

  function playNewRound() {
    // Refill the same state object in place: input handlers captured this
    // object at attach time, so swapping in a fresh object would leave
    // clicks and keys acting on the finished round.
    var next = gameState.createRound(state.seed + 1);
    Object.keys(next).forEach(function (key) { state[key] = next[key]; });
    state.elapsed = 0;
    gameState.startRound(state);
    Lexi.render.render(state);
  }

  var hooks = {
    onPlay: playNewRound,
    onAccept: function () { /* sound is handled by input */ }
  };

  Lexi.render.init();
  Lexi.input.attach(state, hooks);

  if (scene) {
    document.body.classList.add('scene-frozen');
    Lexi.scenes.stageScene(state, scene);
  }
  Lexi.render.render(state);

  var lastFrame = null;
  var wasRequired = null;
  var wasPhase = state.phase;

  function frame(now) {
    if (lastFrame === null) lastFrame = now;
    var dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    var requiredBefore = state.requiredLetter;
    gameState.tick(state, dt);
    if (requiredBefore && !state.requiredLetter && state.phase === 'playing') {
      Lexi.sound.chainBreak();
    }
    if (wasPhase === 'playing' && state.phase === 'ended') {
      Lexi.sound.roundEndJingle();
    }
    wasPhase = state.phase;
    wasRequired = state.requiredLetter;
    Lexi.render.render(state);
    global.requestAnimationFrame(frame);
  }
  global.requestAnimationFrame(frame);

  // Small hooks for scripted playtests: read the state, trace a path,
  // submit, ask the solver, and jump the clock.
  global.__lexi = {
    get state() { return state; },
    tracePath: function (path) { state.path = path.slice(); Lexi.render.render(state); },
    submit: function () { return Lexi.input.submit(state, hooks); },
    solverWord: function () {
      return boardApi.findChainWord(state.board.letters, state.requiredLetter, state.usedWords);
    },
    acceptSolverWord: function () { return Lexi.scenes.acceptSolverWord(state); },
    setTimeLeft: function (seconds) { state.timeLeft = seconds; },
    play: playNewRound
  };
})(window);
