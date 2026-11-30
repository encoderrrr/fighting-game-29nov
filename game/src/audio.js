// Ember Clash — audio.js
// All sound is synthesized with WebAudio: no audio files, no network.
// A short noise burst plus a pitched thump makes a punch; a bell is two
// detuned sines; the music is a quiet bassline loop scheduled ahead.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.musicOn = false;
    this.musicTimer = null;
    this.step = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  // A filtered noise burst of `dur` seconds at `freq` Hz.
  noise(dur, freq, gain, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt).connect(g).connect(this.ctx.destination);
    src.start(t);
  }

  tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  jab() { this.noise(0.07, 1800, 0.25); this.tone(190, 0.08, 'sine', 0.3, 0, 90); }
  kick() { this.noise(0.1, 900, 0.35); this.tone(140, 0.12, 'sine', 0.4, 0, 60); }
  special() { this.noise(0.22, 2400, 0.3); this.tone(320, 0.25, 'sawtooth', 0.18, 0, 90); this.tone(90, 0.3, 'sine', 0.5, 0, 45); }
  block() { this.tone(1200, 0.06, 'square', 0.12); this.noise(0.05, 4000, 0.12); }
  jump() { this.tone(300, 0.14, 'sine', 0.12, 0, 620); }
  ko() {
    this.tone(70, 0.5, 'sine', 0.6, 0, 32);
    this.noise(0.45, 500, 0.5);
    this.tone(1100, 0.1, 'square', 0.1, 0.05);
  }
  bell() { this.tone(880, 0.5, 'sine', 0.25); this.tone(1320, 0.4, 'sine', 0.14, 0.02); }
  roundWin() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.22, i * 0.11));
  }
  count() { this.tone(660, 0.12, 'square', 0.14); }

  toggleMusic() {
    this.ensure();
    this.musicOn = !this.musicOn;
    if (this.musicOn) this.startMusic();
    else if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
    return this.musicOn;
  }

  // A slow 8-step bassline in A minor, quiet enough to sit under the fight.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bass = [55, 0, 55, 65.4, 55, 0, 49, 58.3];
    this.step = 0;
    this.musicTimer = setInterval(() => {
      if (!this.ctx) return;
      const f = bass[this.step % bass.length];
      if (f) this.tone(f, 0.42, 'triangle', 0.10);
      if (this.step % 2 === 0) this.noise(0.03, 6000, 0.03);
      this.step++;
    }, 240);
  }
}
