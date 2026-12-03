// WebAudio synth only: engine hum pitched to speed, checkpoint blip,
// boost whoosh and a short finish fanfare. No audio files, no network.
export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  setSpeed(speed, maxSpeed) {
    if (!this.ctx || this.muted) return;
    const frac = Math.min(1, Math.abs(speed) / maxSpeed);
    this.engineOsc.frequency.value = 55 + frac * 165;
    this.engineGain.gain.value = 0.02 + frac * 0.05;
  }

  blip(freq = 880, dur = 0.08, vol = 0.12) {
    if (!this.ctx || this.muted) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  }

  boost() { this.blip(300, 0.25, 0.15); this.blip(600, 0.2, 0.1); }
  checkpoint() { this.blip(990, 0.07, 0.1); }
  finish() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.blip(f, 0.22, 0.14), i * 130);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
