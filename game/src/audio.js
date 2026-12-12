// Tiny WebAudio synth: every sound is generated, no audio files to load.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    if (typeof window === "undefined") return; // headless logic tests have no audio
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur = 0.12, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step(sprinting) { this.tone(sprinting ? 150 : 118, 0.05, "triangle", 0.035, 80); }
  coin() { this.tone(1320, 0.09, "sine", 0.12); this.tone(1760, 0.14, "sine", 0.1, null, 0.06); }
  key() { [660, 880, 1100, 1470].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.14, null, i * 0.09)); }
  oil() { this.tone(520, 0.18, "sine", 0.12, 780); }
  trap() { this.tone(220, 0.22, "sawtooth", 0.12, 90); }
  hit() { this.tone(180, 0.3, "square", 0.14, 60); this.tone(90, 0.34, "sine", 0.18, 45, 0.02); }
  locked() { this.tone(196, 0.16, "square", 0.09); this.tone(185, 0.2, "square", 0.09, null, 0.14); }
  portal() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.34, "sine", 0.13, null, i * 0.1)); }
  levelClear() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.15, null, i * 0.12)); }
  gameOver() { [330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.42, "triangle", 0.15, null, i * 0.22)); }
  victory() { [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.36, "triangle", 0.15, null, i * 0.14)); }
  click() { this.tone(880, 0.06, "sine", 0.07, 660); }
  sentryNear() { this.tone(98, 0.2, "sine", 0.1, 82); }
}
