// Original eight-note phrases. The plucked accompaniment and the lead share
// a musical clock, independent of the render frame rate.
const CHORDS = [
  [48, 60, 64, 67, 71], [43, 59, 62, 67, 69], [45, 57, 60, 64, 67], [41, 57, 60, 65, 69],
  [50, 57, 62, 65, 69], [52, 59, 64, 67, 71], [41, 57, 60, 64, 65], [43, 55, 59, 62, 67],
  [48, 60, 64, 67, 72], [47, 59, 62, 67, 71], [45, 60, 64, 67, 69], [43, 59, 62, 64, 67],
  [41, 57, 60, 65, 69], [40, 55, 60, 64, 67], [43, 55, 59, 62, 67], [48, 55, 60, 64, 67]
];
const MELODY = [
  [76, 0, 79, 0, 83, 81, 79, 0], [74, 0, 0, 71, 74, 0, 0, 0],
  [72, 0, 76, 0, 79, 76, 74, 0], [72, 0, 0, 0, 69, 0, 0, 72],
  [74, 0, 77, 0, 81, 0, 77, 0], [76, 0, 79, 0, 83, 0, 79, 0],
  [81, 0, 0, 79, 77, 0, 76, 0], [74, 0, 0, 0, 0, 0, 72, 74],
  [76, 0, 0, 79, 84, 0, 83, 0], [79, 0, 74, 0, 71, 0, 0, 0],
  [69, 0, 72, 0, 76, 0, 0, 79], [74, 0, 0, 0, 0, 0, 71, 72],
  [77, 0, 79, 81, 0, 0, 77, 0], [76, 0, 72, 0, 67, 0, 0, 0],
  [69, 0, 71, 0, 74, 0, 71, 0], [72, 0, 0, 0, 0, 0, 0, 0]
];
const ARPEGGIO = [1, 2, 3, 2, 4, 3, 2, 3];
const midi = note => 440 * 2 ** ((note - 69) / 12);

export class Soundtrack {
  constructor() {
    this.beat = 0;
    this.next = 0;
    this.zone = 0;
  }

  unlock(prefs) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || this.unavailable) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (!this.ctx) {
      try {
        const ctx = this.ctx = new Audio();
        this.music = ctx.createGain();
        this.sfx = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.ratio.value = 5;
        limiter.connect(ctx.destination);
        this.music.connect(limiter);
        this.sfx.connect(limiter);
        this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.8), ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.settings(prefs);
      } catch {
        this.unavailable = true;
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  settings(prefs, quiet = false) {
    this.prefs = prefs;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(prefs.music ? (quiet ? 0.15 : 0.53) : 0, t, 0.045);
    this.sfx.gain.setTargetAtTime(prefs.sound ? 0.84 : 0, t, 0.015);
  }

  suspend() {
    if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
  }

  tone(bus, time, frequency, duration, volume, type = 'sine', glide = 1, attack = 0.008) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, time);
    if (glide !== 1) osc.frequency.exponentialRampToValueAtTime(frequency * glide, time + duration * 0.8);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(time);
    osc.stop(time + duration + 0.025);
  }

  breeze(bus, time, duration, volume, from, to) {
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    source.buffer = this.noise;
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(from, time);
    filter.frequency.exponentialRampToValueAtTime(to, time + duration);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + duration * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    source.start(time);
    source.stop(time + duration);
  }

  tick(zone) {
    this.zone = zone;
    if (!this.ctx || this.ctx.state !== 'running' || !this.prefs.music) return;
    const time = this.ctx.currentTime;
    if (this.next < time) this.next = time + 0.025;
    const seconds = 30 / [109, 106, 94, 102][zone];
    while (this.next < time + 0.14) {
      this.musicStep(this.next, seconds);
      this.beat++;
      this.next += seconds;
    }
  }

  musicStep(time, duration) {
    const bar = Math.floor(this.beat / 8) % CHORDS.length;
    const eighth = this.beat % 8;
    const variation = Math.floor(this.beat / 128) % 3;
    const transpose = [2, 5, 0, 7][this.zone];
    const chord = CHORDS[bar];
    const note = n => midi(n + transpose);
    const melody = MELODY[bar][eighth];
    const airy = this.zone > 1;
    const t = time + (eighth % 2 ? duration * 0.064 : 0);
    if (eighth === 0 || eighth === 4) {
      this.tone(this.music, t, note(chord[0] - 12), 1.16, 0.13, 'sine', 1, 0.018);
      if (airy) {
        for (const key of chord.slice(1, 4)) this.tone(this.music, t, note(key), 1.9, 0.026, 'sine', 1, 0.27);
      }
    }
    if (!airy && eighth % 4 === 2) this.breeze(this.music, t, 0.17, 0.033, 5100, 2500);
    const string = note(chord[ARPEGGIO[eighth]]);
    this.tone(this.music, t, string, 0.62, eighth % 2 ? 0.041 : 0.068, 'triangle');
    if (melody && (variation !== 2 || (bar % 4 < 2 && eighth % 2 === 0))) {
      const f = note(melody - (variation === 1 ? 12 : 0));
      this.tone(this.music, t, f, 0.95, 0.102, 'sine', 1, 0.016);
      this.tone(this.music, t, f * 2.005, 0.29, 0.02);
      this.tone(this.music, t + 0.15, f, 0.75, 0.012);
    }
  }

  play(name, value = 0) {
    if (!this.ctx || !this.prefs.sound) return;
    const t = this.ctx.currentTime;
    const pitch = [2, 5, 0, 7][this.zone];
    const notes = (sequence, gap = 0.072, volume = 0.119) => {
      sequence.forEach((n, i) => {
        const f = midi(n + pitch);
        this.tone(this.sfx, t + gap * i, f, 0.36, volume);
        this.tone(this.sfx, t + gap * i, f * 2, 0.2, volume * 0.17);
      });
    };
    switch (name) {
      case 'tap':
        this.tone(this.sfx, t, 473, 0.11, 0.105, 'sine', 1.42);
        break;
      case 'jump':
        this.tone(this.sfx, t, 237, 0.167, 0.13, 'sine', 2.07);
        this.tone(this.sfx, t, 123, 0.109, 0.128, 'triangle', 0.54);
        break;
      case 'spring':
        this.tone(this.sfx, t, 152, 0.38, 0.19, 'triangle', 5.2);
        this.breeze(this.sfx, t, 0.47, 0.135, 760, 3200);
        break;
      case 'rock': this.breeze(this.sfx, t, 0.22, 0.25, 1550, 280); break;
      case 'perfect': notes([72, 76, 79].slice(0, value), 0.059); break;
      case 'star': notes([83, 88], 0.054, 0.076); break;
      case 'letter': notes([72, 76, 83], 0.075); break;
      case 'shield':
      case 'magnet':
      case 'claim': notes([76, 79, 84, 88]); break;
      case 'start': notes([60, 67, 72, 76], 0.08); break;
      case 'tick': this.tone(this.sfx, t, midi(84 + pitch), 0.085, 0.078); break;
      case 'finish': notes([72, 76, 79, 84], 0.095); break;
      case 'launch':
        notes([60, 64, 67, 72, 76, 79, 84, 88], 0.061);
        this.breeze(this.sfx, t, 1.72, 0.255, 380, 2800);
        break;
      case 'express': notes([81, 84, 88, 93], 0.043, 0.11); break;
      case 'stomp':
      case 'shieldBreak': this.breeze(this.sfx, t, 0.35, 0.24, 3300, 190); break;
      case 'world':
      case 'delivery': notes([79, 84, 88, 91], 0.088); break;
      case 'end':
        this.tone(this.sfx, t, 480, 0.48, 0.136, 'triangle', 0.23);
        break;
      case 'best': notes([67, 72, 76, 79, 84], 0.103); break;
    }
  }
}
