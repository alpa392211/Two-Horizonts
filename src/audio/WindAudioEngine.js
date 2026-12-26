import { WIND_AUDIO_BASE64 } from './windAudioData.js';

function base64DataUrlToArrayBuffer(dataUrl) {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function createNoiseWindFallbackBuffer(ctx) {
  const duration = 6.0;
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      const pink = b0 + b1 + b2 + white * 0.015;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = (pink * 0.45 + lastOut * 2.2) * 0.32;
    }
    const fadeLen = Math.floor(sampleRate * 0.5);
    for (let i = 0; i < fadeLen; i++) {
      const t = i / fadeLen;
      const tail = data[length - fadeLen + i];
      data[i] = data[i] * t + tail * (1 - t);
    }
  }
  return buffer;
}

export class WindAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.lowpassFilter = null;
    this.lowShelfFilter = null;
    this.gustFilter = null;
    this.gustGain = null;
    this.panner = null;
    this.sourceA = null;
    this.sourceB = null;
    this.audioBuffer = null;

    this.isMuted = false;
    this.isUnlocked = false;
    this.isStarting = false;
    this.onStateChange = null;

    this._currentGain = 0.0;
    this._currentCutoff = 920.0;
    this._currentShelf = 0.0;
    this._currentGustGain = 0.14;
    this._currentGustFreq = 520.0;
  }

  async unlock() {
    if (this.isUnlocked || this.isStarting) return;
    this.isStarting = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});

      if (!this.audioBuffer) {
        try {
          const ab = base64DataUrlToArrayBuffer(WIND_AUDIO_BASE64);
          this.audioBuffer = await this.ctx.decodeAudioData(ab);
        } catch {
          this.audioBuffer = createNoiseWindFallbackBuffer(this.ctx);
        }
      }

      this._buildGraph();
      this.isUnlocked = true;
      this.onStateChange?.({ muted: this.isMuted, unlocked: true });
    } catch {
      // ignore
    } finally {
      this.isStarting = false;
    }
  }

  _buildGraph() {
    if (this.sourceA) return;
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0;

    this.lowpassFilter = ctx.createBiquadFilter();
    this.lowpassFilter.type = 'lowpass';
    this.lowpassFilter.frequency.value = 920;
    this.lowpassFilter.Q.value = 0.65;

    this.lowShelfFilter = ctx.createBiquadFilter();
    this.lowShelfFilter.type = 'lowshelf';
    this.lowShelfFilter.frequency.value = 90;
    this.lowShelfFilter.gain.value = 0;

    this.gustFilter = ctx.createBiquadFilter();
    this.gustFilter.type = 'bandpass';
    this.gustFilter.frequency.value = 520;
    this.gustFilter.Q.value = 0.85;

    this.gustGain = ctx.createGain();
    this.gustGain.gain.value = 0.16;

    this.panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    this.sourceA = ctx.createBufferSource();
    this.sourceA.buffer = this.audioBuffer;
    this.sourceA.loop = true;
    this.sourceA.playbackRate.value = 0.93;

    this.sourceB = ctx.createBufferSource();
    this.sourceB.buffer = this.audioBuffer;
    this.sourceB.loop = true;
    this.sourceB.playbackRate.value = 1.06;

    const layerAGain = ctx.createGain();
    layerAGain.gain.value = 0.62;
    const layerBGain = ctx.createGain();
    layerBGain.gain.value = 0.48;

    this.sourceA.connect(layerAGain);
    this.sourceB.connect(layerBGain);
    layerAGain.connect(this.lowpassFilter);
    layerBGain.connect(this.lowpassFilter);
    layerAGain.connect(this.gustFilter);

    this.lowpassFilter.connect(this.lowShelfFilter);
    this.gustFilter.connect(this.gustGain);
    this.gustGain.connect(this.lowShelfFilter);

    if (this.panner) {
      this.lowShelfFilter.connect(this.panner);
      this.panner.connect(this.masterGain);
    } else {
      this.lowShelfFilter.connect(this.masterGain);
    }
    this.masterGain.connect(ctx.destination);

    const offsetB = Math.min(4.7, Math.max(0, (this.audioBuffer.duration || 6) * 0.41));
    this.sourceA.start(0, 0);
    this.sourceB.start(0, offsetB);
  }

  toggleMute() {
    if (!this.isUnlocked) {
      this.isMuted = false;
      this.unlock();
      this.onStateChange?.({ muted: false, unlocked: this.isUnlocked });
      return false;
    }
    this.isMuted = !this.isMuted;
    if (this.ctx && this.ctx.state === 'suspended' && !this.isMuted) {
      this.ctx.resume().catch(() => {});
    }
    this.onStateChange?.({ muted: this.isMuted, unlocked: this.isUnlocked });
    return this.isMuted;
  }

  update({ dt, elapsed, sceneId, perspective, seatedInCab = false, horizonRs = 17.8, isPaused = false }) {
    if (!this.isUnlocked || !this.ctx || !this.masterGain) return;

    const gustWaveA = Math.sin(elapsed * 0.27) * 0.5 + 0.5;
    const gustWaveB = Math.sin(elapsed * 0.61 + 1.9) * 0.5 + 0.5;
    const gust = 0.68 + 0.32 * (gustWaveA * 0.65 + gustWaveB * 0.35);
    const prox = Math.max(0, Math.min(1, 1 - (horizonRs - 8.5) / 26.0));

    let targetGain = 0.40;
    let targetCutoff = 920;
    let targetShelf = 1.0;
    let targetGustFreq = 460 + gust * 220;
    let targetGustGain = 0.14;

    if (sceneId === 'aurum') {
      targetGain = (0.36 + prox * 0.14) * gust;
      targetCutoff = 840 + gust * 260 + prox * 200;
      targetShelf = 1.5 + prox * 2.0;
      targetGustFreq = 420 + gust * 260;
      targetGustGain = 0.16;
      if (seatedInCab) {
        // Warm pickup cab muffle (still open to the prairie wind)
        targetCutoff = 520 + gust * 140;
        targetShelf = 3.2;
        targetGain *= 0.84;
      }
    } else if (sceneId === 'viola') {
      targetGain = (0.30 + prox * 0.12) * gust;
      targetCutoff = 1180 + gust * 340;
      targetShelf = 0.5;
      targetGustFreq = 620 + gust * 310;
      targetGustGain = 0.14;
      if (perspective === 'firstperson') {
        // Astronaut helmet visor acoustic muffle
        targetCutoff = 440 + gust * 90;
        targetShelf = 4.2;
        targetGain *= 0.78;
      }
    } else {
      // Abyssus: vast, distant, low cosmic wind
      targetGain = (0.28 + prox * 0.22) * (0.76 + 0.24 * gust);
      targetCutoff = 500 + prox * 280 + gust * 120;
      targetShelf = 4.5 + prox * 2.5;
      targetGustFreq = 320 + gust * 160;
      targetGustGain = 0.15;
    }

    if (perspective === 'spaceship') {
      // Armored pressurized hull muffle
      targetCutoff = 260 + prox * 60;
      targetShelf = Math.max(targetShelf, 5.2);
      targetGain *= 0.84;
      targetGustGain *= 0.45;
    }

    if (isPaused) targetGain *= 0.12;
    if (this.isMuted) targetGain = 0.0;

    const damp = 1 - Math.exp(-3.2 * Math.min(dt, 0.1));
    this._currentGain += (targetGain - this._currentGain) * damp;
    this._currentCutoff += (targetCutoff - this._currentCutoff) * damp;
    this._currentShelf += (targetShelf - this._currentShelf) * damp;
    this._currentGustFreq += (targetGustFreq - this._currentGustFreq) * damp;
    this._currentGustGain += (targetGustGain - this._currentGustGain) * damp;

    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this._currentGain, now, 0.06);
    this.lowpassFilter.frequency.setTargetAtTime(Math.max(120, Math.min(6000, this._currentCutoff)), now, 0.08);
    this.lowShelfFilter.gain.setTargetAtTime(this._currentShelf, now, 0.12);
    this.gustFilter.frequency.setTargetAtTime(this._currentGustFreq, now, 0.12);
    this.gustGain.gain.setTargetAtTime(this._currentGustGain, now, 0.1);

    this.sourceA.playbackRate.setTargetAtTime(0.90 + Math.sin(elapsed * 0.13) * 0.05 + prox * 0.05, now, 0.2);
    this.sourceB.playbackRate.setTargetAtTime(1.03 + Math.cos(elapsed * 0.17) * 0.06 + prox * 0.06, now, 0.2);
    if (this.panner) {
      this.panner.pan.setTargetAtTime(Math.sin(elapsed * 0.19) * 0.20, now, 0.25);
    }
  }

  dispose() {
    try {
      this.sourceA?.stop();
      this.sourceB?.stop();
      this.ctx?.close();
    } catch { /* ignore */ }
  }
}
