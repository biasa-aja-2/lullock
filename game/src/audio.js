// Lullock's sound, made fresh in code: a soft synth pad and a gentle chime, both
// through the Web Audio API, no audio files. The pad hums low and warm; each
// settled ring plays one soft chime and the pad's volume eases down a notch with
// the dimming, so the night quiets as it darkens. Nothing here ever plays loud.
import { VOLUME_STEPS } from './config.js';

export function createAudio() {
  let context = null;
  let padGain = null;
  let started = false;

  /** Start the pad. Call from a user gesture; browsers stay silent until then. */
  function start() {
    if (started) return;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      context = new Ctor();
      padGain = context.createGain();
      padGain.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.connect(padGain);
      padGain.connect(context.destination);
      // Two slow, detuned triangle voices a fifth apart, plus a low sine root.
      const voices = [
        { type: 'triangle', freq: 110, gain: 0.5 },
        { type: 'triangle', freq: 164.81, gain: 0.32 },
        { type: 'sine', freq: 55, gain: 0.5 },
      ];
      for (const voice of voices) {
        const osc = context.createOscillator();
        osc.type = voice.type;
        osc.frequency.value = voice.freq;
        const g = context.createGain();
        g.gain.value = voice.gain;
        osc.connect(g);
        g.connect(filter);
        osc.start();
      }
      // A slow swell in and out, so the hum itself breathes.
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 0.25;
      lfo.connect(lfoGain);
      lfoGain.connect(padGain.gain);
      lfo.start();
      padGain.gain.linearRampToValueAtTime(VOLUME_STEPS[0] * 0.4, context.currentTime + 4);
      started = true;
    } catch {
      context = null;
    }
  }

  /** Ease the pad toward the volume for `settledCount` settled rings. */
  function setLevel(settledCount) {
    if (!context || !padGain) return;
    try {
      const target = VOLUME_STEPS[Math.min(settledCount, VOLUME_STEPS.length - 1)] * 0.4;
      padGain.gain.cancelScheduledValues(context.currentTime);
      padGain.gain.setValueAtTime(Math.max(padGain.gain.value, 0.001), context.currentTime);
      padGain.gain.linearRampToValueAtTime(Math.max(target, 0.001), context.currentTime + 3);
    } catch {
      // Sound is garnish: a failed fade never stops the game.
    }
  }

  /** One soft chime: a high sine struck once, fading over three slow seconds. */
  function chime() {
    if (!context) return;
    try {
      const now = context.currentTime;
      for (const [freq, at, vol] of [[523.25, 0, 0.12], [659.25, 0.25, 0.09], [783.99, 0.55, 0.06]]) {
        const osc = context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = context.createGain();
        g.gain.setValueAtTime(0, now + at);
        g.gain.linearRampToValueAtTime(vol, now + at + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + at + 3);
        osc.connect(g);
        g.connect(context.destination);
        osc.start(now + at);
        osc.stop(now + at + 3.1);
      }
    } catch {
      // A missed chime is fine; the ring still settled.
    }
  }

  return { start, setLevel, chime };
}
