window.GameSFX = {
  ctx: null,
  muted: false,
  noiseBuf: null,

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        const sr = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, sr * 0.2, sr);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  shoot(combo = 1) {
    this.unlock();
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Сухой низкий удар (панч)
    const osc = this.ctx.createOscillator();
    const gOsc = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 + Math.min(8, combo) * 12, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.085);
    gOsc.gain.setValueAtTime(0.32, now);
    gOsc.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gOsc); gOsc.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.095);

    // 2. Хлёсткий шумовой щелчок затвора/разряда
    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1400, now);
      flt.Q.value = 1.2;
      const gNoise = this.ctx.createGain();
      gNoise.gain.setValueAtTime(0.24, now);
      gNoise.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      src.connect(flt); flt.connect(gNoise); gNoise.connect(this.ctx.destination);
      src.start(now); src.stop(now + 0.07);
    }
  },

  bonus() {
    this.unlock();
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [520, 780].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      g.gain.setValueAtTime(0.16, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.14);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(now + idx * 0.06); osc.stop(now + idx * 0.06 + 0.15);
    });
  },

  zero() {
    this.unlock();
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(48, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.24);
  },

  empty() {
    this.unlock();
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.035);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.045);
  },

  reload(durSec = 2.0) {
    this.unlock();
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + durSec * 0.95);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + durSec);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + durSec);
  }
};
