// Every sound Driftstone Isle makes, synthesised on the spot with WebAudio: no files, no samples,
// just short envelopes of tone and filtered noise. The context is created on the first click, as
// browsers require, and every call is a no-op until then (or if audio is unavailable).

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      ctx = new AudioContextClass();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function ready() {
    return Boolean(ctx && master && !muted);
  }

  /** A pitched blip gliding from `from` to `to`; `when` delays it within its own sound. */
  function tone({ from, to = from, dur = 0.15, type = 'sine', gain = 0.16, when = 0, attack = 0.005 }) {
    if (!ready()) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  /** A band of noise, the sound of grit and stone. */
  function grit({ dur = 0.14, gain = 0.14, freq = 900, q = 1.2, when = 0 }) {
    if (!ready()) return;
    const start = ctx.currentTime + when;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    source.connect(filter).connect(amp).connect(master);
    source.start(start);
    source.stop(start + dur + 0.02);
  }

  const api = {
    unlock,
    setMuted(value) { muted = Boolean(value); },
    mine() {
      grit({ dur: 0.11, gain: 0.16, freq: 700, when: 0 });
      tone({ from: 150, to: 90, dur: 0.1, type: 'triangle', gain: 0.07 });
    },
    place() {
      tone({ from: 260, to: 180, dur: 0.09, type: 'triangle', gain: 0.11 });
      grit({ dur: 0.05, gain: 0.05, freq: 1800 });
    },
    step() {
      grit({ dur: 0.055, gain: 0.025, freq: 420 + Math.random() * 160, q: 2 });
    },
    crystal() {
      [523, 659, 784, 1046].forEach((freq, i) => tone({ from: freq, dur: 0.5, type: 'triangle', gain: 0.11, when: i * 0.075 }));
      tone({ from: 1568, to: 2093, dur: 0.7, type: 'sine', gain: 0.05, when: 0.2 });
    },
    heart() {
      tone({ from: 392, to: 587, dur: 0.22, type: 'sine', gain: 0.12 });
      tone({ from: 784, to: 1175, dur: 0.28, type: 'triangle', gain: 0.06, when: 0.08 });
    },
    grow() {
      for (let i = 0; i < 6; i += 1) tone({ from: 220 + i * 70, to: 320 + i * 90, dur: 0.22, type: 'sine', gain: 0.05, when: i * 0.11 });
    },
    crumble() {
      grit({ dur: 0.9, gain: 0.2, freq: 160, q: 0.6 });
      tone({ from: 74, to: 34, dur: 1.1, type: 'sawtooth', gain: 0.12 });
    },
    win() {
      [523, 659, 784, 1046, 1318].forEach((freq, i) => tone({ from: freq, dur: 0.55, type: 'triangle', gain: 0.12, when: i * 0.11 }));
      tone({ from: 1046, to: 1568, dur: 1.2, type: 'sine', gain: 0.05, when: 0.55 });
    },
    lose() {
      tone({ from: 330, to: 90, dur: 1.1, type: 'sawtooth', gain: 0.13 });
      tone({ from: 220, to: 60, dur: 1.3, type: 'triangle', gain: 0.08, when: 0.08 });
      grit({ dur: 0.8, gain: 0.1, freq: 220 });
    },
  };

  return api;
}
