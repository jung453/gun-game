// Procedural Web Audio API Sound Engine (zero external audio files needed)
(function (global) {
  "use strict";

  const Apex = (global.Apex = global.Apex || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.volume = 0.7;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume();
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Reusable 1.5s white noise buffer
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    setVolume(v) {
      this.volume = v;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
      }
    }

    playNoise(duration, filterType, freqStart, freqEnd, gainVal, delay = 0) {
      if (!this.ctx || !this.noiseBuffer) return;
      const t = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
      }

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(t);
      src.stop(t + duration);
    }

    playTone(type, freqStart, freqEnd, duration, gainVal, delay = 0) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
      }

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + duration);
    }

    playShoot(weaponId) {
      this.init();
      if (!this.ctx) return;

      if (weaponId === "ar") {
        this.playTone("sawtooth", 170, 48, 0.09, 0.34);
        this.playNoise(0.11, "bandpass", 2200, 450, 0.42);
        this.playNoise(0.04, "highpass", 3500, 2000, 0.2, 0.015);
      } else if (weaponId === "shotgun") {
        this.playTone("triangle", 130, 32, 0.22, 0.55);
        this.playNoise(0.28, "lowpass", 2800, 260, 0.65);
        // Pump rack sound shortly after shot
        this.playNoise(0.05, "bandpass", 1800, 900, 0.14, 0.28);
        this.playNoise(0.05, "bandpass", 2400, 1200, 0.16, 0.38);
      } else if (weaponId === "sniper") {
        this.playTone("sawtooth", 950, 80, 0.24, 0.32);
        this.playTone("sine", 160, 34, 0.35, 0.5);
        this.playNoise(0.32, "bandpass", 4200, 320, 0.55);
      } else if (weaponId === "pistol") {
        this.playTone("triangle", 220, 62, 0.08, 0.32);
        this.playNoise(0.085, "bandpass", 2800, 650, 0.35);
      } else if (weaponId === "smg") {
        this.playTone("square", 320, 95, 0.055, 0.2);
        this.playNoise(0.06, "bandpass", 3200, 900, 0.28);
      }
    }

    playHitmarker(isHeadshot) {
      this.init();
      if (!this.ctx) return;
      if (isHeadshot) {
        this.playTone("sine", 1320, 1760, 0.08, 0.24);
        this.playTone("triangle", 2200, 2640, 0.09, 0.2, 0.02);
      } else {
        this.playTone("triangle", 760, 420, 0.045, 0.16);
      }
    }

    playKill() {
      this.init();
      if (!this.ctx) return;
      this.playTone("sine", 520, 880, 0.12, 0.18);
      this.playTone("sine", 880, 1180, 0.14, 0.14, 0.05);
    }

    playReload() {
      this.init();
      if (!this.ctx) return;
      this.playNoise(0.05, "bandpass", 1500, 800, 0.16, 0.04);
      this.playTone("square", 240, 180, 0.05, 0.09, 0.05);
      this.playNoise(0.06, "bandpass", 2100, 1100, 0.18, 0.45);
      this.playTone("triangle", 320, 480, 0.06, 0.12, 0.46);
    }

    playEmptyClick() {
      this.init();
      if (!this.ctx) return;
      this.playTone("square", 950, 600, 0.025, 0.1);
    }

    playFootstep() {
      if (!this.ctx) return;
      this.playNoise(0.05, "lowpass", 360, 140, 0.08);
    }

    playJump() {
      this.init();
      if (!this.ctx) return;
      this.playNoise(0.08, "bandpass", 500, 900, 0.12);
    }

    playDash() {
      this.init();
      if (!this.ctx) return;
      this.playNoise(0.18, "bandpass", 1600, 350, 0.22);
      this.playTone("sine", 240, 110, 0.15, 0.15);
    }

    playExplosion() {
      this.init();
      if (!this.ctx) return;
      this.playTone("sine", 110, 22, 0.55, 0.7);
      this.playNoise(0.65, "lowpass", 1600, 110, 0.72);
    }

    playDamageTaken() {
      this.init();
      if (!this.ctx) return;
      this.playTone("sawtooth", 140, 55, 0.14, 0.25);
      this.playNoise(0.1, "lowpass", 900, 220, 0.22);
    }

    playWaveBanner() {
      this.init();
      if (!this.ctx) return;
      this.playTone("sawtooth", 220, 440, 0.25, 0.12);
      this.playTone("triangle", 440, 660, 0.3, 0.14, 0.12);
    }
  }

  Apex.Sound = new SoundEngine();
})(window);
