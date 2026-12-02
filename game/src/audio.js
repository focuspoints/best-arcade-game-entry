// Procedural WebAudio sound synthesizer for NEON BLOOM (zero external audio files).

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = 0.28;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) {
      master.gain.setValueAtTime(muted ? 0 : 0.28, ctx.currentTime);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function playTone({
    type = 'sine',
    freqStart = 440,
    freqEnd = 220,
    duration = 0.12,
    gain = 0.2,
    delay = 0,
  }) {
    const audio = ensureContext();
    if (!audio || !master) return;
    const t0 = audio.currentTime + delay;
    const t1 = t0 + duration;

    const osc = audio.createOscillator();
    const env = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t1);

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.012, duration * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, t1);

    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t1 + 0.01);
  }

  function playNoise({ duration = 0.16, gain = 0.22, cutoff = 1200, delay = 0 }) {
    const audio = ensureContext();
    if (!audio || !master) return;
    const sampleCount = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = audio.createBufferSource();
    src.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;

    const env = audio.createGain();
    const t0 = audio.currentTime + delay;
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(t0);
    src.stop(t0 + duration + 0.01);
  }

  function playShoot(isRapid = false) {
    playTone({
      type: isRapid ? 'sawtooth' : 'triangle',
      freqStart: isRapid ? 960 : 760,
      freqEnd: isRapid ? 340 : 250,
      duration: isRapid ? 0.055 : 0.075,
      gain: isRapid ? 0.14 : 0.17,
    });
  }

  function playHit() {
    playTone({
      type: 'square',
      freqStart: 420,
      freqEnd: 180,
      duration: 0.055,
      gain: 0.12,
    });
  }

  function playSporePop(multiplier = 1, closeRange = false) {
    const base = 260 + Math.min(10, multiplier) * 42;
    playTone({
      type: 'triangle',
      freqStart: base,
      freqEnd: base * (closeRange ? 1.85 : 1.35),
      duration: 0.11,
      gain: closeRange ? 0.22 : 0.16,
    });
    if (closeRange) {
      playTone({
        type: 'sine',
        freqStart: base * 1.5,
        freqEnd: base * 2.4,
        duration: 0.14,
        gain: 0.16,
        delay: 0.03,
      });
    }
    playNoise({ duration: 0.09, gain: 0.14, cutoff: 1900 });
  }

  function playPickup(kind) {
    const notes = kind === 'bomb' ? [330, 495, 660] : kind === 'shield' ? [392, 523, 784] : [440, 660, 880];
    notes.forEach((n, idx) => {
      playTone({
        type: 'sine',
        freqStart: n,
        freqEnd: n * 1.15,
        duration: 0.12,
        gain: 0.18,
        delay: idx * 0.045,
      });
    });
  }

  function playBomb() {
    playNoise({ duration: 0.42, gain: 0.35, cutoff: 950 });
    playTone({
      type: 'sawtooth',
      freqStart: 220,
      freqEnd: 42,
      duration: 0.45,
      gain: 0.3,
    });
  }

  function playShieldBreak() {
    playTone({
      type: 'sawtooth',
      freqStart: 780,
      freqEnd: 210,
      duration: 0.24,
      gain: 0.24,
    });
    playNoise({ duration: 0.18, gain: 0.2, cutoff: 2600 });
  }

  function playPlayerHit() {
    playNoise({ duration: 0.28, gain: 0.32, cutoff: 700 });
    playTone({
      type: 'sawtooth',
      freqStart: 210,
      freqEnd: 55,
      duration: 0.3,
      gain: 0.28,
    });
  }

  function playWaveStart(isBoss = false) {
    const chord = isBoss ? [146.8, 174.6, 220, 293.6] : [261.6, 329.6, 392, 523.2];
    chord.forEach((freq, i) => {
      playTone({
        type: isBoss ? 'sawtooth' : 'triangle',
        freqStart: freq,
        freqEnd: freq * (isBoss ? 0.96 : 1.03),
        duration: isBoss ? 0.38 : 0.22,
        gain: isBoss ? 0.17 : 0.14,
        delay: i * 0.06,
      });
    });
  }

  function playWaveClear() {
    [392, 493.9, 587.3, 784].forEach((freq, i) => {
      playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.04,
        duration: 0.18,
        gain: 0.16,
        delay: i * 0.055,
      });
    });
  }

  function playBossDefeat() {
    playNoise({ duration: 0.65, gain: 0.38, cutoff: 1400 });
    [523.2, 659.2, 784, 1046.5].forEach((freq, i) => {
      playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.12,
        duration: 0.28,
        gain: 0.2,
        delay: 0.08 + i * 0.075,
      });
    });
  }

  function playGameOver() {
    [311.1, 277.2, 233.1, 174.6].forEach((freq, i) => {
      playTone({
        type: 'sawtooth',
        freqStart: freq,
        freqEnd: freq * 0.88,
        duration: 0.28,
        gain: 0.18,
        delay: i * 0.11,
      });
    });
  }

  return {
    unlock: ensureContext,
    toggleMute,
    isMuted,
    playShoot,
    playHit,
    playSporePop,
    playPickup,
    playBomb,
    playShieldBreak,
    playPlayerHit,
    playWaveStart,
    playWaveClear,
    playBossDefeat,
    playGameOver,
  };
}
