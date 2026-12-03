import {
  AmbientProfile,
  AmbientScene,
  getAmbientProfile,
  getAmbientSceneKey,
} from '../chemistry/soundProfiles';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private _muted = false;

  private desiredScene: AmbientScene | null = null;
  private activeProfile: AmbientProfile | null = null;
  private activeSceneKey = '';

  private masterGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private padGainNode: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private unlockListenersBound = false;
  private hasUserGesture = false;

  get muted(): boolean {
    return this._muted;
  }

  set muted(value: boolean) {
    this.setMuted(value);
  }

  setMuted(value: boolean): void {
    this._muted = value;
    if (value) {
      this.stopAmbientNodes();
    } else if (this.desiredScene) {
      this.startOrUpdateAmbient();
    }
  }

  private bindUnlockListeners(): void {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;

    const unlock = () => {
      this.hasUserGesture = true;
      if (this._muted) return;
      const ctx = this.ensureContext(true);
      if (ctx && this.desiredScene && this.stepTimer === null) {
        this.startOrUpdateAmbient();
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(fromUserGesture = false): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    if (fromUserGesture) {
      this.hasUserGesture = true;
    }
    this.bindUnlockListeners();
    if (!this.hasUserGesture) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setAmbientScene(scene: AmbientScene): void {
    const key = getAmbientSceneKey(scene);
    const profile = getAmbientProfile(scene);
    this.desiredScene = scene;
    this.activeProfile = profile;

    if (typeof window === 'undefined') {
      this.activeSceneKey = key;
      return;
    }

    this.bindUnlockListeners();
    if (key === this.activeSceneKey && this.stepTimer !== null) {
      return;
    }
    this.activeSceneKey = key;

    if (!this._muted && this.hasUserGesture) {
      this.startOrUpdateAmbient();
    }
  }

  getCurrentAmbientProfile(): AmbientProfile | null {
    return this.activeProfile;
  }

  isAmbientPlaying(): boolean {
    return !this._muted && this.stepTimer !== null;
  }

  stopAmbient(): void {
    this.desiredScene = null;
    this.activeProfile = null;
    this.activeSceneKey = '';
    this.stopAmbientNodes();
  }

  private stopAmbientNodes(): void {
    if (this.stepTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.padOscs.length > 0) {
      for (const osc of this.padOscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already-stopped oscillators
        }
      }
      this.padOscs = [];
    }
    if (this.padGainNode) {
      try {
        this.padGainNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.padGainNode = null;
    }
    if (this.ambientFilter) {
      try {
        this.ambientFilter.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.ambientFilter = null;
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.masterGain = null;
    }
  }

  private startOrUpdateAmbient(): void {
    const profile = this.activeProfile;
    if (!profile || this._muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopAmbientNodes();

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.85, now + 0.35);
    master.connect(ctx.destination);
    this.masterGain = master;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.filterCutoffHz, now);
    filter.Q.setValueAtTime(1.1, now);
    filter.connect(master);
    this.ambientFilter = filter;

    // Sustained warm harmonic pad
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(profile.padGain, now);
    padGain.connect(filter);
    this.padGainNode = padGain;

    this.padOscs = profile.padFreqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = profile.padWave;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1) * 4, now);
      osc.connect(padGain);
      osc.start(now);
      return osc;
    });

    // Sequencer tick for bass & analytical/heroic arpeggio
    this.stepIndex = 0;
    const stepMs = Math.max(
      95,
      Math.round((60_000 / profile.tempoBpm) / profile.stepSubdivision)
    );

    this.stepTimer = window.setInterval(() => {
      if (this._muted || !this.ctx || !this.ambientFilter || !this.activeProfile) return;
      if (this.ctx.state === 'suspended') return;
      this.triggerAmbientStep(this.activeProfile);
    }, stepMs);
  }

  private triggerAmbientStep(profile: AmbientProfile): void {
    const ctx = this.ctx;
    const dest = this.ambientFilter;
    if (!ctx || !dest) return;

    const step = this.stepIndex % 16;
    this.stepIndex = (this.stepIndex + 1) % 16;
    const now = ctx.currentTime;
    const stepSec = 60 / profile.tempoBpm / profile.stepSubdivision;

    const bassFreq = profile.bassPattern[step];
    if (bassFreq && profile.bassGain > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = profile.bassWave;
      osc.frequency.setValueAtTime(bassFreq, now);
      if (profile.heartbeatPulse) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(42, bassFreq * 0.65), now + 0.1);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(profile.bassGain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(
        0.0005,
        now + Math.max(0.085, stepSec * (profile.heartbeatPulse ? 0.72 : 0.95))
      );
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + Math.max(0.11, stepSec));
    }

    const leadFreq = profile.leadPattern[step];
    if (leadFreq && profile.leadGain > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = profile.leadWave;
      osc.frequency.setValueAtTime(leadFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(profile.leadGain, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + Math.max(0.14, stepSec * 1.25));
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + Math.max(0.16, stepSec * 1.35));
    }

    const harmonyFreq = profile.harmonyPattern[step];
    if (harmonyFreq && profile.harmonyGain > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(harmonyFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(profile.harmonyGain, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + Math.max(0.15, stepSec * 1.4));
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + Math.max(0.17, stepSec * 1.5));
    }
  }

  playClick(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.05);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playDrop(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const jitter = 0.94 + Math.random() * 0.12;
    osc.frequency.setValueAtTime(420 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(920 * jitter, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playSuccess(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.08, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.24);
    });
  }

  playError(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.18);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playVictory(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.1, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.36);
    });
  }
}

export const soundEngine = new SoundEngine();
