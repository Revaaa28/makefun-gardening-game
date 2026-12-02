// audio.js — WebAudio synth sounds, no audio assets.
// One job: make planting, watering, harvesting and selling audible.
// The context unlocks on the first user gesture; M toggles a persisted mute.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});

  let ctx = null;
  let muted = EG.save.loadMuted();

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freqA, freqB, dur, type, gainPeak, when) {
    const ac = ensureContext();
    if (!ac || muted) return;
    const t0 = ac.currentTime + (when || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak || 0.12, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, cutoff, gainPeak) {
    const ac = ensureContext();
    if (!ac || muted) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ac.createGain();
    const t0 = ac.currentTime;
    gain.gain.setValueAtTime(gainPeak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
  }

  const sounds = {
    water() { noiseBurst(0.35, 900, 0.10); tone(700, 220, 0.35, 'sine', 0.05); },
    plant() { tone(300, 660, 0.16, 'triangle', 0.12); },
    harvest() { tone(660, 660, 0.09, 'sine', 0.12); tone(880, 880, 0.14, 'sine', 0.12, 0.09); },
    coin() { tone(950, 950, 0.07, 'square', 0.07); tone(1420, 1420, 0.12, 'square', 0.07, 0.07); },
    error() { tone(160, 110, 0.22, 'sawtooth', 0.08); },
    ready() { tone(784, 784, 0.1, 'sine', 0.11); tone(1175, 1175, 0.16, 'sine', 0.11, 0.1); },
    season() { tone(523, 523, 0.12, 'triangle', 0.11); tone(659, 659, 0.12, 'triangle', 0.11, 0.12); tone(784, 784, 0.2, 'triangle', 0.11, 0.24); },
    clear() { tone(420, 840, 0.12, 'triangle', 0.09); },
    click() { tone(500, 420, 0.05, 'sine', 0.05); },
  };

  function play(name) {
    if (muted) return;
    const fn = sounds[name];
    if (fn) fn();
  }

  function toggleMute() {
    muted = !muted;
    EG.save.saveMuted(muted);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function unlock() {
    ensureContext();
  }

  EG.audio = { play, toggleMute, isMuted, unlock };
})();
