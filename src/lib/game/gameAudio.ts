/**
 * Lightweight zero-asset Web Audio API synthesizer for Pretty Piggies: The Game.
 * Produces delicate luxury chimes, sparkle bursts, and tier-unlock chords without
 * loading any external audio files (100% CSP 'self' & offline safe).
 */

class PrettyPiggiesSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    gainPeak: number,
    type: OscillatorType = 'sine',
    delaySec = 0
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime + delaySec;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  public playCatch(combo: number, isVip = false): void {
    // Rising rose-gold pentatonic chime scale
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const base = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];
    this.playTone(base, 0.22, 0.075, 'triangle', 0);
    this.playTone(base * 1.5, 0.28, 0.045, 'sine', 0.045);
    if (isVip) {
      this.playTone(base * 2, 0.34, 0.055, 'sine', 0.09);
    }
  }

  public playSparkleBurst(): void {
    this.playTone(698.46, 0.16, 0.075, 'sine', 0);
    this.playTone(987.77, 0.22, 0.07, 'triangle', 0.04);
    this.playTone(1318.5, 0.34, 0.065, 'sine', 0.08);
    this.playTone(1567.98, 0.38, 0.05, 'sine', 0.12);
  }

  public playBombZap(): void {
    this.playTone(880, 0.09, 0.065, 'sawtooth', 0);
    this.playTone(1318.5, 0.18, 0.055, 'triangle', 0.04);
  }

  public playBombSplat(): void {
    this.playTone(190, 0.24, 0.09, 'sawtooth', 0);
    this.playTone(125, 0.32, 0.085, 'triangle', 0.06);
  }

  public playSwishHoop(): void {
    this.playTone(1046.5, 0.18, 0.055, 'sine', 0);
    this.playTone(1318.5, 0.24, 0.05, 'sine', 0.05);
  }

  public playBumperPing(): void {
    this.playTone(740, 0.12, 0.05, 'triangle', 0);
    this.playTone(1108.7, 0.14, 0.04, 'sine', 0.025);
  }

  public playComboFever(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.32, 0.06, 'triangle', idx * 0.045);
    });
  }

  public playCountdownTick(finalSecond = false): void {
    this.playTone(finalSecond ? 987.77 : 659.25, 0.09, 0.045, 'triangle', 0);
  }

  public playTapPop(): void {
    this.playTone(440, 0.09, 0.035, 'sine', 0);
    this.playTone(660, 0.1, 0.025, 'sine', 0.02);
  }

  public playTierUnlock(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      this.playTone(f, 0.42, 0.06, 'triangle', idx * 0.065);
    });
  }

  public playRoundEnd(): void {
    this.playTone(659.25, 0.26, 0.06, 'triangle', 0);
    this.playTone(783.99, 0.28, 0.06, 'triangle', 0.08);
    this.playTone(1046.5, 0.45, 0.07, 'sine', 0.16);
  }
}

export const gameSound = new PrettyPiggiesSoundEngine();
