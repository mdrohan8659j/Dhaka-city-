import { VehicleSpec, WeatherType } from './types';

/**
 * 100% procedural Web Audio synthesizer for Real Dhaka City.
 * Zero external audio URLs or 404s. Respects mute toggle & browser autoplay rules.
 */
export class DhakaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private musicTimer = 0;
  private ambientTimer = 0;
  private muted = false;
  private initialized = false;
  private cineChordStep = 0;
  private isCinematicPlaying = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      // Persistent subtle engine oscillator
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      // Continuous filtered noise bed for rain/wind
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      this.rainSource = this.ctx.createBufferSource();
      this.rainSource.buffer = noiseBuf;
      this.rainSource.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1150;
      rainFilter.Q.value = 0.6;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      this.rainSource.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      this.rainSource.start();

      this.initialized = true;
    } catch {
      // Headless or blocked audio context
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setCinematicMode(active: boolean): void {
    this.isCinematicPlaying = active;
    if (active) {
      this.musicTimer = 0;
      this.cineChordStep = 0;
    }
  }

  public update(dt: number, inVehicle: boolean, speedRatio: number, weather: WeatherType, sceneIndex: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // Engine hum
    if (this.engineGain && this.engineOsc) {
      const targetGain = inVehicle && !this.isCinematicPlaying ? 0.14 + speedRatio * 0.12 : 0;
      const targetFreq = 48 + speedRatio * 105;
      this.engineGain.gain.setTargetAtTime(targetGain, t, 0.08);
      this.engineOsc.frequency.setTargetAtTime(targetFreq, t, 0.08);
    }

    // Weather ambience bed
    if (this.rainGain) {
      let targetRain = 0.012; // soft city wind
      if (weather === 'light_rain') targetRain = 0.09;
      else if (weather === 'heavy_rain') targetRain = 0.18;
      else if (weather === 'thunderstorm') targetRain = 0.24;
      else if (weather === 'fog') targetRain = 0.03;
      this.rainGain.gain.setTargetAtTime(targetRain, t, 0.3);
    }

    // Cinematic Tamil action-family orchestral chord loop
    if (this.isCinematicPlaying) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        this.playCinematicBeat(sceneIndex, this.cineChordStep++);
        this.musicTimer = sceneIndex === 3 || sceneIndex === 5 ? 1.8 : 2.6;
      }
    } else {
      // Ambient Dhaka city horns / rickshaw bells
      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        this.ambientTimer = 6 + Math.random() * 9;
        if (Math.random() < 0.45) this.playRickshawBell(0.05);
        else this.playHorn('car', 410 + Math.random() * 90, 0.045);
      }
    }
  }

  private playCinematicBeat(sceneIndex: number, step: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // South Asian harmonic minor chord roots (D minor / Bhairav inspired)
    const progressions = [
      [146.83, 174.61, 220.0], // Dm
      [130.81, 164.81, 196.0], // C
      [116.54, 146.83, 174.61], // Bb
      [110.0, 138.59, 164.81], // A major (dramatic South Asian resolve)
    ];
    const chord = progressions[step % progressions.length];
    const dur = sceneIndex === 3 ? 1.9 : 2.7;

    // Warm string pad
    chord.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const filt = this.ctx!.createBiquadFilter();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq;
      filt.type = 'lowpass';
      filt.frequency.value = sceneIndex === 3 || sceneIndex === 6 ? 1100 : 620;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(sceneIndex === 3 ? 0.075 : 0.045, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    });

    // Dramatic bass timpani / hero entry drum hit
    if (sceneIndex === 3 || sceneIndex === 4 || sceneIndex === 5 || sceneIndex === 6) {
      this.playImpact(0.28, 86, 36);
    }
  }

  public playImpact(volume = 0.25, startFreq = 120, endFreq = 36): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.28);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playHorn(type: VehicleSpec['hornType'], freq = 420, volume = 0.16): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (type === 'bell') {
      this.playRickshawBell(volume);
      return;
    }
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = type === 'bus' ? 'sawtooth' : 'square';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(type === 'siren' ? freq * 1.32 : freq * 1.25, now);
    if (type === 'siren') {
      osc1.frequency.linearRampToValueAtTime(freq * 1.35, now + 0.28);
      osc1.frequency.linearRampToValueAtTime(freq, now + 0.55);
    }

    filt.type = 'lowpass';
    filt.frequency.value = type === 'bus' ? 800 : 1400;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    const dur = type === 'siren' ? 0.55 : type === 'bus' ? 0.42 : 0.24;
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(filt);
    osc2.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
  }

  public playRickshawBell(volume = 0.14): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const start = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2150 + i * 160, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.2);
    }
  }

  public playFootstep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const pitch = 95 + (Math.random() - 0.5) * 20;
    this.playImpact(0.04, pitch, 48);
  }

  public playThunder(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playImpact(0.32, 72, 24);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, now + 0.1);
    osc.frequency.linearRampToValueAtTime(26, now + 1.5);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 120;
    gain.gain.setValueAtTime(0.14, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now + 0.1);
    osc.stop(now + 1.9);
  }

  public playChime(type: 'ui' | 'cash' | 'mission'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes =
      type === 'ui'
        ? [520]
        : type === 'cash'
        ? [659.25, 880]
        : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      const start = now + idx * 0.08;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, start);
      gain.gain.setValueAtTime(type === 'ui' ? 0.06 : 0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + (type === 'mission' ? 0.55 : 0.2));
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.rainSource?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
  }
}
