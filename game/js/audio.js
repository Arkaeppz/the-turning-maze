// audio.js — every sound is a WebAudio oscillator; no files, no network.
//
// Short blips for steps, a low rumble when the world turns, a slide-whistle
// fall, a bright arpeggio for the key and the finish. The context is created
// on the first user gesture (browser autoplay rules) and every call is safe
// before that: silence, never an exception.
(function () {
  'use strict';
  var TM = (window.TM = window.TM || {});
  var ctx = null, master = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (TM.muted || !ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  TM.sound = {
    unlock: function () { ensure(); },
    step: function () { tone(520 + Math.random() * 60, 0.07, 'triangle', 0.25); },
    bump: function () { tone(140, 0.12, 'square', 0.18, 90); },
    chalk: function () { tone(900, 0.05, 'triangle', 0.2, 1400); },
    warn: function () { tone(740, 0.09, 'sine', 0.3); tone(740, 0.09, 'sine', 0.3, null, 0.11); },
    turn: function () {
      // The world grinding a quarter-turn: low saw sweeping down, then up.
      tone(90, 0.5, 'sawtooth', 0.35, 55);
      tone(180, 0.5, 'triangle', 0.25, 320);
    },
    fall: function (cells) {
      tone(900, 0.12 + cells * 0.05, 'sine', 0.3, 240);
    },
    land: function () { tone(110, 0.16, 'sine', 0.55, 55); },
    key: function () {
      [880, 1174, 1568].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.4, null, i * 0.09); });
    },
    gem: function () { tone(1318, 0.14, 'triangle', 0.4, 1760); },
    gate: function () { tone(392, 0.3, 'triangle', 0.4, 784); },
    denied: function () { tone(220, 0.14, 'square', 0.2, 180); },
    win: function () {
      [523, 659, 784, 1046, 1318].forEach(function (f, i) {
        tone(f, 0.28, 'triangle', 0.45, null, i * 0.11);
      });
    },
  };
})();
