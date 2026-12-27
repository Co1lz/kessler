/**
 * KESSLER — Procedural Web Audio Synthesizer
 * Synthesizes zero-G RCS thrusters, tether winches, kinetic pulse fire,
 * explosive vacuum decompression, hull groans, and re-entry plasma rumble.
 */
class KesslerAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.noiseBuffer = null;
    this.ambientNodes = null;
    this.lastThrusterAt = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.42;
    this.master.connect(this.ctx.destination);

    // Pre-build 2s white-noise buffer for thrusters, plasma, and vacuum vents
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  startAmbient() {
    this.init();
    if (!this.ctx || this.ambientNodes) return;

    const now = this.ctx.currentTime;
    // Deep orbital hull sub-drone
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(46, now);

    const oscFilter = this.ctx.createBiquadFilter();
    oscFilter.type = 'lowpass';
    oscFilter.frequency.setValueAtTime(110, now);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.14, now);

    // Atmospheric re-entry plasma rumble layer (scales up as altitude drops)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(140, now);
    noiseFilter.Q.setValueAtTime(0.9, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.03, now);

    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(this.master);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.master);

    osc.start(now);
    noise.start(now);

    this.ambientNodes = { osc, oscFilter, oscGain, noise, noiseFilter, noiseGain };
  }

  updateAmbient(heatRatio) {
    // heatRatio: 0.0 (calm high orbit) -> 1.0 (critical atmospheric breakup)
    if (!this.ambientNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, heatRatio));
    this.ambientNodes.osc.frequency.setTargetAtTime(46 + clamped * 26, now, 0.2);
    this.ambientNodes.oscFilter.frequency.setTargetAtTime(110 + clamped * 210, now, 0.2);
    this.ambientNodes.noiseFilter.frequency.setTargetAtTime(140 + clamped * 380, now, 0.2);
    this.ambientNodes.noiseGain.gain.setTargetAtTime(0.03 + clamped * 0.24, now, 0.2);
  }

  stopAmbient() {
    if (!this.ambientNodes) return;
    try {
      this.ambientNodes.osc.stop();
      this.ambientNodes.noise.stop();
    } catch (_) {}
    this.ambientNodes = null;
  }

  playThruster() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastThrusterAt < 0.085) return;
    this.lastThrusterAt = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 0.8, 0.09);
  }

  playPulseShot(isEnemy = false) {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = isEnemy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isEnemy ? 520 : 780, now);
    osc.frequency.exponentialRampToValueAtTime(isEnemy ? 110 : 135, now + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isEnemy ? 0.14 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playTether() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playMagBoots(engaged) {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(engaged ? 150 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(engaged ? 72 : 130, now + 0.09);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playDecompression() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Sharp glass fracture crack
    const crack = this.ctx.createOscillator();
    crack.type = 'sawtooth';
    crack.frequency.setValueAtTime(2100, now);
    crack.frequency.exponentialRampToValueAtTime(290, now + 0.08);

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.32, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    crack.connect(crackGain);
    crackGain.connect(this.master);
    crack.start(now);
    crack.stop(now + 0.1);

    // 2. Explosive vacuum suction roar sweeping down into muffled outer-space silence
    const roar = this.ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 1.45);

    const roarGain = this.ctx.createGain();
    roarGain.gain.setValueAtTime(0.45, now);
    roarGain.gain.exponentialRampToValueAtTime(0.002, now + 1.5);

    roar.connect(filter);
    filter.connect(roarGain);
    roarGain.connect(this.master);
    roar.start(now, 0, 1.55);
  }

  playVaultUnlock() {
    this.init();
    if (!this.ctx || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = this.ctx.currentTime + idx * 0.065;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playLoot() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [698.46, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.05;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  playHit() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playAlarm() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.linearRampToValueAtTime(440, now + 0.24);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.27);
  }
}

window.kesslerAudio = new KesslerAudio();
