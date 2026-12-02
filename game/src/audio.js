// audio.js — every sound is synthesized with WebAudio. No audio files, no network.
// Created lazily on the first user gesture; every call is safe before that.

export class AudioBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.16;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() { this._tone(720, 0.07, 'square', 0.25, 340); }
  // The bounce ping climbs in pitch with each bounce: the ear hears the bank shot.
  bounce(n) { this._tone(420 + n * 130, 0.09, 'sine', 0.3, 520 + n * 130); }
  explode() { this._noise(0.28, 0.5, 900); this._tone(160, 0.22, 'sawtooth', 0.22, 50); }
  hit() { this._tone(110, 0.3, 'sawtooth', 0.4, 45); this._noise(0.2, 0.35, 500); }
  wave() { this._tone(392, 0.12, 'triangle', 0.3); setTimeout(() => this._tone(523, 0.16, 'triangle', 0.3), 120); }
  pickup() { [660, 880, 1320].forEach((f, i) => setTimeout(() => this._tone(f, 0.1, 'sine', 0.28), i * 70)); }
  click() { this._tone(880, 0.05, 'square', 0.18); }
  gameOver() { [392, 311, 233].forEach((f, i) => setTimeout(() => this._tone(f, 0.25, 'triangle', 0.3), i * 160)); }
}
