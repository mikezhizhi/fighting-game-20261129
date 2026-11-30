// Sound, synthesized live with WebAudio: no audio files, nothing to download.
// A thump for a punch, a metallic tick for a block, a low boom for a KO, a bell
// for the round. Created on the first user gesture, so browsers allow it.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, endFreq, duration, type, gain) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function noise(duration, gain, lowpass) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    source.start();
  }

  return {
    /** Call on any key or click so the browser unlocks audio. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    punch() {
      noise(0.09, 0.5, 900);
      tone(180, 60, 0.1, 'sine', 0.5);
    },
    kick() {
      noise(0.12, 0.55, 700);
      tone(140, 45, 0.14, 'sine', 0.55);
    },
    block() {
      tone(1200, 900, 0.06, 'square', 0.12);
      noise(0.04, 0.2, 4000);
    },
    special() {
      tone(300, 900, 0.25, 'sawtooth', 0.18);
      noise(0.25, 0.25, 2500);
    },
    ko() {
      tone(220, 30, 0.7, 'sine', 0.7);
      noise(0.5, 0.5, 500);
    },
    bell() {
      tone(880, 880, 0.5, 'sine', 0.25);
      tone(1320, 1320, 0.4, 'sine', 0.12);
    },
    select() {
      tone(660, 660, 0.08, 'square', 0.1);
    },
  };
}
