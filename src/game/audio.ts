class RetroAudio {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensure(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainVal = 0.08,
    delay = 0
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playSlash() {
    this.tone(360, 110, 0.09, 'sawtooth', 0.07);
  }

  playBow() {
    this.tone(540, 220, 0.08, 'triangle', 0.075);
  }

  playCast() {
    this.tone(420, 780, 0.14, 'sine', 0.08);
    this.tone(620, 320, 0.12, 'triangle', 0.05, 0.04);
  }

  playHit(isCrit = false) {
    if (isCrit) {
      this.tone(240, 90, 0.12, 'sawtooth', 0.1);
      this.tone(880, 1240, 0.1, 'square', 0.06, 0.02);
    } else {
      this.tone(180, 75, 0.07, 'square', 0.065);
    }
  }

  playPlayerHurt() {
    this.tone(150, 58, 0.16, 'sawtooth', 0.09);
  }

  playGather() {
    this.tone(480, 620, 0.07, 'triangle', 0.06);
  }

  playPickup() {
    this.tone(587, 880, 0.09, 'square', 0.05);
  }

  playPotion() {
    this.tone(340, 680, 0.16, 'sine', 0.075);
    this.tone(520, 920, 0.14, 'sine', 0.05, 0.08);
  }

  playLevelUp() {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.16, 'square', 0.065, i * 0.08);
    });
  }

  playQuestComplete() {
    this.tone(523, 523, 0.12, 'triangle', 0.08, 0);
    this.tone(659, 659, 0.12, 'triangle', 0.08, 0.1);
    this.tone(784, 1046, 0.24, 'triangle', 0.09, 0.2);
  }

  playBossRoar() {
    this.tone(110, 42, 0.42, 'sawtooth', 0.12);
    this.tone(85, 36, 0.45, 'square', 0.07, 0.05);
  }

  playVictory() {
    const fanfare = [523, 659, 784, 1046, 784, 1046];
    fanfare.forEach((n, i) => {
      this.tone(n, n, 0.18, 'square', 0.07, i * 0.11);
    });
  }
}

export const sfx = new RetroAudio();
