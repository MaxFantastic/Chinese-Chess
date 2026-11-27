(function (global) {
  'use strict';

  const Xiangqi = (global.Xiangqi = global.Xiangqi || {});
  const STORAGE_KEY = 'moyun_xiangqi_muted';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
      try {
        this.muted = global.localStorage.getItem(STORAGE_KEY) === '1';
      } catch (e) {
        this.muted = false;
      }
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      try {
        global.localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
      } catch (e) {}
    }

    isMuted() {
      return this.muted;
    }

    playWoodClick(freqStart, freqEnd, duration, gainPeak) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    playSelect() {
      this.playWoodClick(540, 320, 0.05, 0.12);
    }

    playMove() {
      this.playWoodClick(340, 120, 0.085, 0.24);
      setTimeout(() => this.playWoodClick(720, 260, 0.04, 0.08), 10);
    }

    playCapture() {
      this.playWoodClick(280, 72, 0.14, 0.34);
      setTimeout(() => this.playWoodClick(580, 140, 0.07, 0.16), 14);
    }

    playCheck() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const freqs = [523.25, 783.99, 1046.5];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.04);
        gain.gain.setValueAtTime(0.001, now + idx * 0.04);
        gain.gain.linearRampToValueAtTime(0.14 / (idx + 1), now + idx * 0.04 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 0.45);
      });
    }

    playIllegal() {
      this.playWoodClick(150, 95, 0.1, 0.14);
    }

    playGameOver(isWin) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Chinese pentatonic notes (Gong Shang Jue Zhi Yu)
      const notes = isWin
        ? [523.25, 587.33, 659.25, 783.99, 1046.5]
        : [523.25, 440.0, 392.0, 329.63];
      notes.forEach((f, idx) => {
        const start = now + idx * 0.095;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.58);
      });
    }
  }

  Xiangqi.Sound = new SoundManager();
})(window);
