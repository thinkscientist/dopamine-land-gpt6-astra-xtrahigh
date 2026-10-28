// A small, original generative soundscape. Audio starts only after a user gesture.
export class Soundscape {
  constructor() { this.enabled = false; this.world = 0; this.intensity = .55; this.step = 0; }
  async toggle() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error('Audio is unavailable in this browser.');
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0;
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.ratio.value = 6;
      this.master.connect(compressor);
      compressor.connect(this.context.destination);
      this.delay = this.context.createDelay(1);
      this.delay.delayTime.value = .38;
      const feedback = this.context.createGain();
      feedback.gain.value = .27;
      this.delay.connect(feedback);
      feedback.connect(this.delay);
      this.delay.connect(this.master);
      this.timer = setInterval(() => this.tick(), 420);
    }
    await this.context.resume();
    this.enabled = !this.enabled;
    this.master.gain.setTargetAtTime(this.enabled ? .23 : 0, this.context.currentTime, .2);
    if (this.enabled) this.chime();
    return this.enabled;
  }
  note(frequency, duration = 1.5, strength = .13, type = 'sine') {
    if (!this.enabled || !this.context || document.hidden) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const pan = this.context.createStereoPanner();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    pan.pan.value = Math.random() * 1.3 - .65;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(strength, now + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(pan);
    pan.connect(this.master);
    pan.connect(this.delay);
    oscillator.start(now);
    oscillator.stop(now + duration + .1);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); pan.disconnect(); };
  }
  tick() {
    if (!this.enabled || document.hidden) return;
    const scales = [[130.81,164.81,196,261.63,329.63,392], [146.83,174.61,220,293.66,349.23,440], [110,146.83,164.81,220,293.66,329.63]];
    const scale = scales[this.world];
    if (this.step % 4 === 0) this.note(scale[0] / 2, 2.2, .17);
    if (Math.random() < .35 + this.intensity * .6) {
      this.note(scale[(this.step * 3 + Math.floor(Math.random() * 3)) % scale.length] * 2, this.world === 2 ? 2.7 : 1.3, .08);
    }
    this.step++;
  }
  chime() {
    [1, 1.25, 1.5, 2].forEach((ratio, index) => setTimeout(() => this.note((this.world === 1 ? 293.66 : this.world === 2 ? 220 : 261.63) * ratio, 1.8, .11), index * 70));
  }
  setWorld(index) { this.world = index; this.step = 0; this.chime(); }
  suspend() { if (this.context?.state === 'running') this.context.suspend(); }
  resume() { if (this.enabled) this.context?.resume().catch(() => {}); }
  dispose() { clearInterval(this.timer); this.context?.close(); }
}
