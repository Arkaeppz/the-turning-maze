// audio.js — small synthesized sounds, no files, no network.
// A step is a soft stone tap, a wrong turn is a deep grinding turn,
// a gem is a bright chime, the exit is a low bell that lands.
'use strict';

const Sound = (() => {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }
  function noise(dur, gain, lowpass) {
    const ac = ensure();
    if (!ac) return;
    const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ac.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start();
  }
  return {
    step() { noise(0.05, 0.05, 900); },
    bump() { tone(90, 0.09, 'sine', 0.12, 60); },
    turn() { noise(0.55, 0.16, 320); tone(64, 0.55, 'triangle', 0.14, 42); },
    fall(cells) { tone(300 + cells * 40, 0.18, 'sine', 0.06, 140); },
    gem() { tone(1180, 0.16, 'sine', 0.09); setTimeout(() => tone(1560, 0.2, 'sine', 0.07), 70); },
    key() { tone(880, 0.14, 'triangle', 0.1); setTimeout(() => tone(1320, 0.22, 'triangle', 0.1), 90); },
    gate() { noise(0.4, 0.12, 500); tone(110, 0.4, 'triangle', 0.1, 80); },
    finish() {
      [392, 523, 659, 784].forEach((f, i) =>
        setTimeout(() => tone(f, 0.5, 'triangle', 0.11), i * 130));
    },
  };
})();
