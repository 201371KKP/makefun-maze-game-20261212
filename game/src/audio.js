/* Synthesised WebAudio sound effects. No audio files, no network.
   The context is created lazily on the first user gesture. */
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return false;
    this.ctx = new Factory();
    return true;
  }

  tone(freq, seconds, type, gain, slideTo, delay) {
    if (this.muted || !this.ensure()) return;
    const start = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(gain || 0.08, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  step() { this.tone(210, 0.07, 'triangle', 0.025, 160); }
  bump() { this.tone(95, 0.12, 'square', 0.04, 70); }
  crystal() { this.tone(1175, 0.16, 'sine', 0.07); this.tone(1760, 0.22, 'sine', 0.05, null, 0.06); }
  key() { [659, 880, 1319].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.08, null, i * 0.09)); }
  spike() { this.tone(320, 0.28, 'sawtooth', 0.07, 90); }
  locked() { this.tone(196, 0.18, 'square', 0.05); this.tone(185, 0.24, 'square', 0.05, null, 0.14); }
  level() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.08, null, i * 0.11)); }
  win() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.09, null, i * 0.13)); }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
