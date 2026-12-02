// Input: pointer path tracing (click and drag), keyboard play, and the
// buttons. The path rules mirror the board rules: tiles must touch, a tile
// joins a word once, stepping back over the previous tile shortens the
// path, and pressing the last tile again submits the word.
(function (global) {
  'use strict';

  var Lexi = global.Lexi || (global.Lexi = {});
  var boardApi = Lexi.board;
  var gameState = Lexi.gameState;
  var sound = Lexi.sound;

  var dragging = false;
  var pressedLastTile = -1; // last path tile pressed, submits on release

  function tileIndexOf(event) {
    var tile = event.target.closest ? event.target.closest('.tile') : null;
    return tile ? parseInt(tile.dataset.index, 10) : -1;
  }

  function extendPath(state, index) {
    var path = state.path;
    if (!path.length) {
      path.push(index);
      sound.tileTick(0);
      return;
    }
    var last = path[path.length - 1];
    if (index === last) return;
    if (path.length >= 2 && index === path[path.length - 2]) {
      path.pop(); // drag back over the previous tile to shorten the word
      sound.tileTick(path.length);
      return;
    }
    if (path.indexOf(index) !== -1) return;
    if (boardApi.areAdjacent(last, index)) {
      path.push(index);
      sound.tileTick(path.length);
    }
  }

  function truncatePath(state, index) {
    var at = state.path.indexOf(index);
    if (at === -1) return false;
    state.path = state.path.slice(0, at + 1);
    sound.tileTick(at);
    return true;
  }

  function submit(state, hooks) {
    var before = state.wordsFound.length;
    var accepted = gameState.submitPath(state);
    if (accepted) {
      var entry = state.wordsFound[state.wordsFound.length - 1];
      sound.acceptChime(entry.multiplier);
      hooks.onAccept && hooks.onAccept(entry);
    } else if (state.path.length) {
      sound.rejectBuzz();
    }
    return state.wordsFound.length > before;
  }

  function attachPointer(state, hooks) {
    var board = document.getElementById('board');
    board.addEventListener('pointerdown', function (event) {
      if (state.phase !== 'playing') return;
      var index = tileIndexOf(event);
      if (index < 0) return;
      event.preventDefault();
      state.hintPath = [];
      var path = state.path;
      pressedLastTile = -1;
      if (path.length && index === path[path.length - 1]) {
        pressedLastTile = index; // a second press on the last tile submits
        return;
      }
      if (path.indexOf(index) !== -1) {
        truncatePath(state, index);
        dragging = true;
        return;
      }
      if (path.length && !boardApi.areAdjacent(path[path.length - 1], index)) {
        state.path = [index]; // start a fresh word from this tile
        sound.tileTick(0);
        dragging = true;
        return;
      }
      extendPath(state, index);
      dragging = true;
    });
    board.addEventListener('pointerover', function (event) {
      if (!dragging || state.phase !== 'playing') return;
      var index = tileIndexOf(event);
      if (index < 0) return;
      pressedLastTile = -1;
      extendPath(state, index);
    });
    global.addEventListener('pointerup', function () {
      if (pressedLastTile >= 0 && state.phase === 'playing' &&
          state.path[state.path.length - 1] === pressedLastTile) {
        submit(state, hooks);
      }
      pressedLastTile = -1;
      dragging = false;
    });
  }

  function typeLetter(state, letter) {
    var path = state.path;
    if (!path.length) {
      var at = state.board.letters.indexOf(letter);
      if (at !== -1) { path.push(at); sound.tileTick(0); }
      return;
    }
    var last = path[path.length - 1];
    var around = boardApi.neighbours(last);
    for (var i = 0; i < around.length; i++) {
      if (state.board.letters[around[i]] === letter && path.indexOf(around[i]) === -1) {
        path.push(around[i]);
        sound.tileTick(path.length);
        return;
      }
    }
  }

  function attachKeyboard(state, hooks) {
    global.addEventListener('keydown', function (event) {
      if (state.phase === 'title' && (event.key === 'Enter' || event.key === ' ')) {
        hooks.onPlay && hooks.onPlay();
        return;
      }
      if (state.phase === 'ended' && event.key === 'Enter') {
        hooks.onPlay && hooks.onPlay();
        return;
      }
      if (state.phase !== 'playing') return;
      if (event.key === 'Enter') { submit(state, hooks); return; }
      if (event.key === 'Backspace') {
        event.preventDefault();
        state.path.pop();
        sound.tileTick(state.path.length);
        return;
      }
      if (event.key === 'Escape') { state.path = []; state.hintPath = []; return; }
      if (/^[a-zA-Z]$/.test(event.key)) {
        state.hintPath = [];
        typeLetter(state, event.key.toUpperCase());
      }
    });
  }

  function attachButtons(state, hooks) {
    document.getElementById('btn-submit').addEventListener('click', function () { submit(state, hooks); });
    document.getElementById('btn-clear').addEventListener('click', function () {
      state.path = [];
      state.hintPath = [];
    });
    document.getElementById('btn-hint').addEventListener('click', function () {
      var hit = gameState.useHint(state);
      if (hit) sound.tileTick(2);
    });
    document.getElementById('btn-mute').addEventListener('click', function () {
      sound.setMuted(!sound.isMuted());
    });
    document.getElementById('btn-play').addEventListener('click', function () { hooks.onPlay && hooks.onPlay(); });
    document.getElementById('btn-again').addEventListener('click', function () { hooks.onPlay && hooks.onPlay(); });
  }

  function attach(state, hooks) {
    attachPointer(state, hooks);
    attachKeyboard(state, hooks);
    attachButtons(state, hooks);
  }

  var api = { attach: attach, submit: submit, extendPath: extendPath };

  Lexi.input = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
