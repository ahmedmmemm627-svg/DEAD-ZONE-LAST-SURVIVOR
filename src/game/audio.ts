import { WeaponId } from './types';

export class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientRunning = false;
  private ambientTimer: number | null = null;
  private musicStep = 0;

  private masterVol = 0.8;
  private sfxVol = 0.9;
  private musicVol = 0.45;
  private muted = false;
  private inCombat = false;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();

    this.sfxGain.connect(this.masterGain);
    this.musicGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 1.5s white/pink noise buffer for gunshots, wind, and footsteps
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22;
    }

    this.applyVolumes();
    this.startAmbientAndMusic();
  }

  public updateSettings(master: number, sfx: number, music: number, muted: boolean): void {
    this.masterVol = master;
    this.sfxVol = sfx;
    this.musicVol = music;
    this.muted = muted;
    this.applyVolumes();
  }

  public setCombatIntensity(active: boolean): void {
    this.inCombat = active;
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.05);
  }

  private startAmbientAndMusic(): void {
    if (this.ambientRunning || !this.ctx || !this.musicGain || !this.noiseBuffer) return;
    this.ambientRunning = true;

    // Subtle military wind / radio static ambient bed
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.09;

    wind.connect(filter);
    filter.connect(windGain);
    windGain.connect(this.musicGain);
    wind.start();

    // Procedural dark cinematic tension sequencer (D minor tactical pulse)
    const bassNotes = [73.42, 73.42, 87.31, 65.41, 73.42, 73.42, 98.0, 82.41]; // D2, F2, C2, G2, E2
    const padNotes = [146.83, 174.61, 220.0, 207.65];

    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.muted) return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % 8;
      this.musicStep++;

      // Low tactical sub-pulse
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      osc.type = this.inCombat ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(bassNotes[step], now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(this.inCombat ? 320 : 190, now);

      const amp = this.inCombat ? 0.14 : 0.07;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.45);

      // Slow atmospheric pad every 4 steps
      if (step % 4 === 0) {
        const padOsc = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        padOsc.type = 'sine';
        padOsc.frequency.setValueAtTime(padNotes[(this.musicStep / 4) % padNotes.length | 0], now);
        padGain.gain.setValueAtTime(0.001, now);
        padGain.gain.linearRampToValueAtTime(this.inCombat ? 0.05 : 0.03, now + 0.6);
        padGain.gain.linearRampToValueAtTime(0.001, now + 1.85);
        padOsc.connect(padGain);
        padGain.connect(this.musicGain);
        padOsc.start(now);
        padOsc.stop(now + 1.9);
      }
    }, 480);
  }

  public playGunshot(weaponId: WeaponId, distanceScale = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1, distanceScale));

    // Noise burst (gunpowder crack)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const nGain = this.ctx.createGain();

    // Mechanical low punch
    const punch = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();

    let dur = 0.18;
    if (weaponId === 'assault') {
      filter.frequency.setValueAtTime(1450, now);
      filter.Q.value = 0.8;
      nGain.gain.setValueAtTime(0.42 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(170, now);
      punch.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      pGain.gain.setValueAtTime(0.45 * vol, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      dur = 0.18;
    } else if (weaponId === 'smg') {
      filter.frequency.setValueAtTime(2100, now);
      filter.Q.value = 1.0;
      nGain.gain.setValueAtTime(0.3 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      punch.type = 'sine';
      punch.frequency.setValueAtTime(210, now);
      punch.frequency.exponentialRampToValueAtTime(75, now + 0.06);
      pGain.gain.setValueAtTime(0.32 * vol, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      dur = 0.12;
    } else if (weaponId === 'shotgun') {
      filter.frequency.setValueAtTime(850, now);
      filter.Q.value = 0.5;
      nGain.gain.setValueAtTime(0.68 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      punch.type = 'sawtooth';
      punch.frequency.setValueAtTime(125, now);
      punch.frequency.exponentialRampToValueAtTime(32, now + 0.18);
      pGain.gain.setValueAtTime(0.65 * vol, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      dur = 0.36;
    } else {
      // Sniper crack + tail
      filter.frequency.setValueAtTime(1750, now);
      filter.Q.value = 0.6;
      nGain.gain.setValueAtTime(0.75 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      punch.type = 'sawtooth';
      punch.frequency.setValueAtTime(240, now);
      punch.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      pGain.gain.setValueAtTime(0.7 * vol, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      dur = 0.48;
    }

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);

    punch.connect(pGain);
    pGain.connect(this.sfxGain);

    noise.start(now);
    noise.stop(now + dur);
    punch.start(now);
    punch.stop(now + dur);
  }

  public playReload(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Two mechanical metallic clicks
    for (const [offset, freq] of [
      [0, 520],
      [0.32, 740],
      [0.85, 920],
    ]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, now + offset + 0.04);
      g.gain.setValueAtTime(0.12, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    }
  }

  public playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = sprinting ? 480 : 340;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.16 : 0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 0.4, 0.1);
  }

  public playHitmarker(headshot: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1650 : 1080, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2200 : 720, now + 0.06);
    g.gain.setValueAtTime(headshot ? 0.24 : 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playPlayerDamage(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const [offset, freq] of [
      [0, 587.33],
      [0.08, 880],
    ]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      g.gain.setValueAtTime(0.18, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.16);
    }
  }

  public playMissionComplete(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440.0, 587.33]; // D major triumph
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      g.gain.setValueAtTime(0.001, now + idx * 0.08);
      g.gain.linearRampToValueAtTime(0.16, now + idx * 0.08 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.9);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.95);
    });
  }

  public dispose(): void {
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.ambientRunning = false;
  }
}
