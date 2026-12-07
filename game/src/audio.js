// Starlight Survey — synthesised WebAudio sounds. No audio files: every
// sound is an oscillator or filtered noise built at runtime. All calls are
// safe before the audio context exists (headless, or before first input).
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.enabled = true;
  }

  // Create the context on the first user gesture (browsers require it).
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
      // Engine hum: a low sawtooth whose gain follows thrust.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 52;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  // Toggle all sound on/off (N key). Returns the new state.
  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.32 : 0;
    return this.enabled;
  }

  // 0..1: how hard the engine is working this frame.
  setThrust(level) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(level * 0.16, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(52 + level * 46, t, 0.08);
  }

  _tone(freq, dur, type, vol, when = 0) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch { /* audio is cosmetic; never break the game */ }
  }

  _noise(dur, vol, freq) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = vol;
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t);
    } catch { /* cosmetic */ }
  }

  // Scan sweep finishing: two rising pings.
  scanPing() {
    this._tone(880, 0.35, 'sine', 0.5);
    this._tone(1318, 0.5, 'sine', 0.4, 0.12);
  }

  // Mining tick: a short metallic clink.
  mineClink() {
    this._tone(2093, 0.08, 'triangle', 0.25);
    this._noise(0.05, 0.12, 3200);
  }

  // Docking chime: a warm major triad.
  dockChime() {
    this._tone(523, 0.4, 'sine', 0.4);
    this._tone(659, 0.4, 'sine', 0.35, 0.09);
    this._tone(784, 0.6, 'sine', 0.35, 0.18);
  }

  // Hull hit: a dull thud.
  thud() {
    this._noise(0.18, 0.5, 180);
    this._tone(90, 0.22, 'sine', 0.5);
  }

  // Solar flare alarm: two low warning tones.
  alarm() {
    this._tone(440, 0.3, 'square', 0.18);
    this._tone(440, 0.3, 'square', 0.18, 0.35);
  }

  // Mission complete fanfare.
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.5, 'sine', 0.4, i * 0.12));
  }
}
