// Synthesized sound effects with the Web Audio API: no audio files, no
// network. A tile tick while tracing, an accept chime that climbs with the
// chain multiplier, a low buzz for rejections, and a short round-end
// jingle. The mute toggle is remembered between visits.
(function (global) {
  'use strict';

  var Lexi = global.Lexi || (global.Lexi = {});
  var context = null;
  var muted = false;
  try { muted = global.localStorage.getItem('lexichain-muted') === '1'; } catch (e) { muted = false; }

  function ensureContext() {
    if (context) return context;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
    return context;
  }

  function tone(freq, startIn, length, type, volume) {
    var ctx = ensureContext();
    if (!ctx || muted) return;
    if (ctx.state === 'suspended') ctx.resume();
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var t0 = ctx.currentTime + startIn;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + length + 0.02);
  }

  function tileTick(step) { tone(520 + step * 40, 0, 0.07, 'triangle', 0.08); }

  function acceptChime(multiplier) {
    var base = 523.25; // C5; the arpeggio climbs a step per multiplier
    var notes = [1, 1.25, 1.5, 2];
    notes.forEach(function (ratio, i) {
      tone(base * ratio * Math.pow(2, (multiplier - 1) / 12), i * 0.055, 0.22, 'sine', 0.12);
    });
  }

  function rejectBuzz() { tone(138, 0, 0.2, 'sawtooth', 0.07); }

  function chainBreak() { tone(392, 0, 0.12, 'sine', 0.08); tone(311, 0.1, 0.18, 'sine', 0.08); }

  function roundEndJingle() {
    [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, i) {
      tone(freq, i * 0.11, 0.3, 'sine', 0.11);
    });
  }

  function setMuted(value) {
    muted = !!value;
    try { global.localStorage.setItem('lexichain-muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  function isMuted() { return muted; }

  var api = {
    tileTick: tileTick,
    acceptChime: acceptChime,
    rejectBuzz: rejectBuzz,
    chainBreak: chainBreak,
    roundEndJingle: roundEndJingle,
    setMuted: setMuted,
    isMuted: isMuted
  };

  Lexi.sound = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
