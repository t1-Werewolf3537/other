window.GameSFX = {
  ctx: null,
  muted: false,

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  tone(freq, endFreq, dur, type = 'sine', vol = 0.16) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  },

  shoot(combo = 1) {
    this.unlock();
    const base = 520 + combo * 55;
    this.tone(base, 140, 0.14, 'sawtooth', 0.14);
    this.tone(base * 1.5, 280, 0.09, 'sine', 0.12);
  },

  bonus() {
    this.unlock();
    this.tone(580, 1180, 0.22, 'triangle', 0.18);
  },

  zero() {
    this.unlock();
    this.tone(170, 55, 0.28, 'sawtooth', 0.2);
  },

  empty() {
    this.unlock();
    this.tone(900, 300, 0.04, 'square', 0.08);
  },

  reload() {
    this.unlock();
    this.tone(180, 640, 0.95, 'sine', 0.12);
  }
};
