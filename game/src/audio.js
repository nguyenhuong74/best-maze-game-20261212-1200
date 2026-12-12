// Lantern Labyrinth — sound, synthesized, no audio files.
// One job: tiny WebAudio bleeps for steps, pickups, doors, the warden and
// the win fanfare. Nothing loads over the network; the first user gesture
// unlocks the AudioContext.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  step() { this._tone(190, 0.05, 'triangle', 0.03); }
  bump() { this._tone(90, 0.09, 'square', 0.05, 0, 60); }
  key() { this._tone(660, 0.12, 'sine', 0.09); this._tone(990, 0.18, 'sine', 0.09, 0.09); }
  oil() { this._tone(520, 0.1, 'sine', 0.07, 0, 780); }
  door() { this._tone(240, 0.16, 'triangle', 0.09, 0, 120); this._tone(360, 0.2, 'triangle', 0.07, 0.12); }
  locked() { this._tone(140, 0.12, 'square', 0.06); this._tone(110, 0.14, 'square', 0.06, 0.11); }
  compass() { this._tone(880, 0.08, 'sine', 0.06); this._tone(1174, 0.12, 'sine', 0.06, 0.07); }
  warden() { this._tone(220, 0.3, 'sawtooth', 0.1, 0, 55); }
  levelClear() {
    [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.22, 'sine', 0.09, i * 0.11));
  }
  win() {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this._tone(f, 0.3, 'triangle', 0.09, i * 0.13));
  }
}
