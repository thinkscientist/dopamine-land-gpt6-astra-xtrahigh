// Short, unpitched air puffs for direct interactions. No background playback.
export class SoundEffects {
  enabled = false;
  intensity = .55;
  world = 0;

  async toggle() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      this.context = new Context();
      const rate = this.context.sampleRate;
      this.noise = this.context.createBuffer(1, Math.ceil(rate * .35), rate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (this.enabled) {
      this.enabled = false;
      this.suspend();
    } else {
      await this.context.resume();
      this.enabled = true;
      this.puff();
    }
    return this.enabled;
  }

  puff(large = false) {
    if (!this.enabled || document.hidden) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const duration = large ? .18 + this.intensity * .15 : .09;
    this.source?.stop();
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = -4;
    filter.frequency.value = [3600, 1800, 900][this.world];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.19, now + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(now);
    source.stop(now + duration);
    this.source = source;
  }

  setWorld(index) {
    this.world = index;
    this.puff();
  }

  suspend() {
    this.source?.stop();
    this.context?.suspend().catch(() => {});
  }

  resume() {
    if (this.enabled) this.context.resume().catch(() => {});
  }
}
