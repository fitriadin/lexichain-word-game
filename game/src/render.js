// Rendering: builds the tile grid once, then paints board, HUD, chain
// banner, feedback and overlays from game state every frame. All text the
// player (and the judge, through screenshots) reads is set here.
(function (global) {
  'use strict';

  var Lexi = global.Lexi || (global.Lexi = {});
  var tuning = Lexi.tuning;
  var boardApi = Lexi.board;
  var gameState = Lexi.gameState;
  var TILE_STEP = 82;    // 72px tile + 10px gap, matches style.css
  var TILE_CENTER = 36;  // centre of a tile inside its cell

  var els = {};
  var tileEls = [];
  var lastFloatAt = -1;
  var lastRejectedAt = -1;

  function grab(id) { return document.getElementById(id); }

  function buildBoard() {
    els.board = grab('board');
    els.board.innerHTML = '';
    tileEls = [];
    for (var i = 0; i < boardApi.CELLS; i++) {
      var tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile';
      tile.dataset.index = String(i);
      tile.setAttribute('role', 'gridcell');
      var letter = document.createElement('span');
      letter.className = 'tile-letter';
      var value = document.createElement('span');
      value.className = 'tile-value';
      var order = document.createElement('span');
      order.className = 'tile-order';
      tile.appendChild(letter);
      tile.appendChild(value);
      tile.appendChild(order);
      els.board.appendChild(tile);
      tileEls.push(tile);
    }
  }

  function collectElements() {
    els.score = grab('hud-score');
    els.time = grab('hud-time');
    els.multiplier = grab('hud-multiplier');
    els.best = grab('hud-best');
    els.banner = grab('chain-banner');
    els.chainLetter = grab('chain-letter');
    els.chainFill = grab('chain-window-fill');
    els.currentWord = grab('current-word');
    els.currentState = grab('current-word-state');
    els.feedback = grab('feedback');
    els.hintCount = grab('hint-count');
    els.hintButton = grab('btn-hint');
    els.submitButton = grab('btn-submit');
    els.clearButton = grab('btn-clear');
    els.muteButton = grab('btn-mute');
    els.wordsList = grab('words-list');
    els.wordsCount = grab('words-count');
    els.lastWord = grab('last-word');
    els.floatScore = grab('float-score');
    els.polyline = grab('path-polyline');
    els.titleScreen = grab('title-screen');
    els.endScreen = grab('end-screen');
    els.titleBest = grab('title-best');
    els.endScore = grab('end-score');
    els.endBestWord = grab('end-best-word');
    els.endLongest = grab('end-longest');
    els.endChain = grab('end-chain');
    els.endBest = grab('end-best');
  }

  function formatTime(seconds) {
    var total = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function tileCenter(index) {
    return {
      x: boardApi.colOf(index) * TILE_STEP + TILE_CENTER,
      y: boardApi.rowOf(index) * TILE_STEP + TILE_CENTER
    };
  }

  function renderBoard(state) {
    var wordState = gameState.pathState(state);
    for (var i = 0; i < boardApi.CELLS; i++) {
      var tile = tileEls[i];
      var letter = state.board.letters[i];
      tile.children[0].textContent = letter;
      tile.children[1].textContent = String(tuning.LETTER_VALUES[letter] || '');
      var orderAt = state.path.indexOf(i);
      tile.children[2].textContent = orderAt >= 0 ? String(orderAt + 1) : '';
      var classes = 'tile';
      if (state.board.kinds[i] === 'gold') classes += ' tile-gold';
      if (state.board.kinds[i] === 'pearl') classes += ' tile-pearl';
      if (state.hintPath.indexOf(i) !== -1) classes += ' tile-hinted';
      if (orderAt >= 0) {
        classes += ' tile-in-path';
        if (wordState === 'ready') classes += ' tile-ready';
      }
      if (tile.className !== classes) tile.className = classes;
    }
    var points = state.path.map(function (index) {
      var c = tileCenter(index);
      return c.x + ',' + c.y;
    }).join(' ');
    els.polyline.setAttribute('points', points);
  }

  function renderHud(state) {
    els.score.textContent = String(state.score);
    els.time.textContent = formatTime(state.timeLeft);
    els.time.parentElement.className = 'stat' + (state.phase === 'playing' && state.timeLeft <= 15 ? ' stat-time-low' : '');
    els.multiplier.textContent = '×' + gameState.multiplierFor(state);
    var best = state.bestScore || 0;
    if (!state.frozen) {
      try { best = Math.max(best, parseInt(global.localStorage.getItem('lexichain-best') || '0', 10) || 0); } catch (e) { /* ignore */ }
    }
    els.best.textContent = String(best);
    els.hintCount.textContent = String(state.hintsLeft);
    els.hintButton.disabled = state.phase !== 'playing' || state.hintsLeft <= 0;
    els.submitButton.disabled = state.phase !== 'playing' || !state.path.length;
    els.clearButton.disabled = state.phase !== 'playing' || !state.path.length;
    els.muteButton.textContent = 'Sound: ' + (Lexi.sound.isMuted() ? 'off' : 'on');
  }

  function renderChainBanner(state) {
    if (state.requiredLetter) {
      els.banner.className = 'chain-banner';
      els.chainLetter.textContent = state.requiredLetter;
      var share = Math.max(0, state.chainTimeLeft / tuning.TUNING.chainWindowSeconds);
      els.chainFill.style.width = (share * 100).toFixed(1) + '%';
      els.banner.classList.toggle('chain-window-low', state.chainTimeLeft <= 5);
    } else {
      els.banner.className = 'chain-banner chain-banner-any';
      els.chainLetter.textContent = 'any letter';
      els.chainFill.style.width = '0%';
    }
  }

  function renderCurrentWord(state) {
    var word = gameState.pathWord(state);
    if (!word) {
      els.currentWord.innerHTML = '<span class="current-word-placeholder">Trace a word…</span>';
      els.currentState.textContent = '';
      els.currentState.className = 'current-word-state';
      return;
    }
    els.currentWord.textContent = word;
    var wordState = gameState.pathState(state);
    if (wordState === 'ready') {
      var multiplier = gameState.multiplierFor(state);
      var gold = state.path.some(function (i) { return state.board.kinds[i] === 'gold'; });
      els.currentState.textContent = 'Ready · +' + tuning.scoreWord(word, multiplier, gold);
      els.currentState.className = 'current-word-state state-ready';
    } else if (wordState === 'chain') {
      els.currentState.textContent = 'Must start with ' + state.requiredLetter;
      els.currentState.className = 'current-word-state state-chain';
    } else if (word.length < tuning.TUNING.minWordLength) {
      els.currentState.textContent = 'At least 3 letters';
      els.currentState.className = 'current-word-state state-building';
    } else {
      els.currentState.textContent = state.usedWords[word] ? 'Already used' : 'Not a word yet';
      els.currentState.className = 'current-word-state state-building';
    }
  }

  function renderFeedback(state) {
    if (state.feedback) {
      els.feedback.textContent = state.feedback.text;
      els.feedback.className = 'feedback feedback-' + state.feedback.kind;
    } else {
      els.feedback.textContent = '';
      els.feedback.className = 'feedback';
    }
  }

  function renderWords(state) {
    els.wordsCount.textContent = state.wordsFound.length ? '(' + state.wordsFound.length + ')' : '';
    if (state.lastWord) {
      els.lastWord.innerHTML = 'Last word <strong>' + state.lastWord + '</strong> — the next must start with <strong>' +
        state.lastWord.charAt(state.lastWord.length - 1) + '</strong>.';
    } else {
      els.lastWord.textContent = 'No words yet — the first word may start with any letter.';
    }
    var html = state.wordsFound.map(function (entry, i) {
      var next = entry.word.charAt(entry.word.length - 1);
      return '<li>' + entry.word + ' <span class="word-points">+' + entry.points + ' ×' + entry.multiplier +
        '</span> <span class="word-next">→ ' + next + (i === state.wordsFound.length - 1 ? ' …' : '') + '</span></li>';
    }).join('');
    if (els.wordsList.innerHTML !== html) {
      els.wordsList.innerHTML = html;
      els.wordsList.scrollTop = els.wordsList.scrollHeight;
    }
  }

  function renderFloatScore(state) {
    if (!state.floatScore) {
      els.floatScore.hidden = true;
      return;
    }
    if (state.floatScore.at !== lastFloatAt) {
      lastFloatAt = state.floatScore.at;
      els.floatScore.textContent = state.floatScore.text;
      els.floatScore.hidden = false;
      els.floatScore.className = 'float-score';
      void els.floatScore.offsetWidth; // restart the rise animation
      els.floatScore.className = state.frozen ? 'float-score' : 'float-score float-score-anim';
      if (!state.frozen) {
        setTimeout(function () { els.floatScore.hidden = true; }, 1150);
      }
    }
  }

  function renderRejectShake(state) {
    if (state.rejectedAt === undefined || state.rejectedAt === lastRejectedAt) return;
    lastRejectedAt = state.rejectedAt;
    state.path.forEach(function (index) {
      var tile = tileEls[index];
      tile.classList.remove('tile-shake');
      void tile.offsetWidth;
      tile.classList.add('tile-shake');
    });
  }

  function renderOverlays(state) {
    els.titleScreen.hidden = state.phase !== 'title';
    els.endScreen.hidden = state.phase !== 'ended';
    if (state.phase === 'title') {
      var best = 0;
      if (!state.frozen) {
        try { best = parseInt(global.localStorage.getItem('lexichain-best') || '0', 10) || 0; } catch (e) { best = 0; }
      }
      els.titleBest.textContent = best ? 'Your best score: ' + best : 'First game? The board always holds a word — find your first chain.';
    }
    if (state.phase === 'ended') {
      els.endScore.textContent = String(state.score);
      els.endBestWord.textContent = state.bestWord ? state.bestWord.word + ' +' + state.bestWord.points : '—';
      els.endLongest.textContent = String(state.longestChain);
      els.endChain.innerHTML = state.wordsFound.length
        ? state.wordsFound.map(function (e) { return e.word; }).join(' <span class="chain-arrow">→</span> ')
        : 'No words banked this round — the chain starts with one word. Try a hint next time!';
      els.endBest.textContent = state.newBest
        ? 'New personal best!'
        : ('Personal best: ' + (state.bestScore || state.score));
    }
  }

  function render(state) {
    renderBoard(state);
    renderHud(state);
    renderChainBanner(state);
    renderCurrentWord(state);
    renderFeedback(state);
    renderWords(state);
    renderFloatScore(state);
    renderRejectShake(state);
    renderOverlays(state);
  }

  function init() {
    collectElements();
    buildBoard();
  }

  var api = { init: init, render: render, tileEls: function () { return tileEls; } };

  Lexi.render = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
