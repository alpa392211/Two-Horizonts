// Multi-core CPU Web Worker pool simulating 16,000 luminous accretion-disk plasma grains
// orbiting Abyssus in differential Keplerian trajectories with subtle inward inspiral drift.
// Uses inline Blob URLs + Transferable Float32Arrays for file:// safety with synchronous fallback.

const WORKER_SCRIPT = /* js */ `
  let count = 0;
  let radius, angle, yNorm, speedMul, sizeArr, heatArr, seedState;
  const R_IN = 2.15;
  const R_OUT = 11.4;

  function rnd() {
    seedState = (seedState * 1664525 + 1013904223) >>> 0;
    return seedState / 4294967296;
  }

  function respawn(i, randomR) {
    const r = randomR ? (R_IN + Math.pow(rnd(), 1.45) * (R_OUT - R_IN)) : (R_OUT * (0.78 + rnd() * 0.22));
    radius[i] = r;
    angle[i] = rnd() * Math.PI * 2.0;
    // Slight vertical thickness tapering near inner edge
    yNorm[i] = (rnd() - 0.5) * 2.0 * (0.45 + 0.55 * rnd());
    speedMul[i] = 0.88 + rnd() * 0.26;
    sizeArr[i] = 0.65 + Math.pow(rnd(), 2.2) * 2.1;
    heatArr[i] = 0.35 + rnd() * 0.65;
  }

  function init(msg) {
    count = msg.count;
    seedState = (msg.seed >>> 0) || 44199;
    radius = new Float32Array(count);
    angle = new Float32Array(count);
    yNorm = new Float32Array(count);
    speedMul = new Float32Array(count);
    sizeArr = new Float32Array(count);
    heatArr = new Float32Array(count);
    for (let i = 0; i < count; i++) respawn(i, true);
  }

  function stepAndPack(dt, out) {
    for (let i = 0; i < count; i++) {
      let r = radius[i];
      // Differential Keplerian angular speed + gentle inward inspiral
      const omega = (1.95 * speedMul[i]) / Math.pow(Math.max(r, 1.4), 1.38);
      angle[i] += omega * dt;
      r -= (0.045 + 0.08 / Math.max(r, 1.5)) * dt;
      if (r < R_IN * 0.96) {
        respawn(i, false);
        r = radius[i];
      } else {
        radius[i] = r;
      }

      const a = angle[i];
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const thick = 0.09 + 0.032 * r;
      const x = ca * r;
      const y = yNorm[i] * thick;
      const z = sa * r;

      // Tangent velocity approximation for subtle Doppler brightness modulation in vertex shader
      const innerHeat = Math.max(0, Math.min(1, 1.0 - (r - R_IN) / (R_OUT - R_IN)));
      const edgeFade = Math.min(1, (r - R_IN * 0.96) / 0.45) * Math.min(1, (R_OUT - r) / 1.4);

      const o = i * 6;
      out[o + 0] = x;
      out[o + 1] = y;
      out[o + 2] = z;
      out[o + 3] = sizeArr[i] * Math.max(0, edgeFade);
      out[o + 4] = Math.min(1.0, heatArr[i] * 0.45 + innerHeat * 0.72);
      out[o + 5] = -sa; // approaching tangent component along +X/-Z viewer axis
    }
  }

  self.onmessage = function(e) {
    const msg = e.data;
    if (msg.type === 'init') {
      init(msg);
      const out = new Float32Array(count * 6);
      stepAndPack(0.016, out);
      self.postMessage({ type: 'ready', shardIndex: msg.shardIndex, buffer: out.buffer }, [out.buffer]);
    } else if (msg.type === 'step') {
      const out = new Float32Array(msg.buffer);
      stepAndPack(msg.dt, out);
      self.postMessage({ type: 'done', shardIndex: msg.shardIndex, buffer: out.buffer }, [out.buffer]);
    }
  };
`;

function createFallbackPlasma(count) {
  const R_IN = 2.15;
  const R_OUT = 11.4;
  let s = 44199;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const radius = new Float32Array(count);
  const angle = new Float32Array(count);
  const yNorm = new Float32Array(count);
  const sizeArr = new Float32Array(count);
  const heatArr = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    radius[i] = R_IN + Math.pow(rnd(), 1.45) * (R_OUT - R_IN);
    angle[i] = rnd() * Math.PI * 2;
    yNorm[i] = (rnd() - 0.5) * 2 * (0.45 + 0.55 * rnd());
    sizeArr[i] = 0.65 + Math.pow(rnd(), 2.2) * 2.1;
    heatArr[i] = 0.35 + rnd() * 0.65;
  }
  const out = new Float32Array(count * 6);
  const step = (dt) => {
    for (let i = 0; i < count; i++) {
      let r = radius[i];
      angle[i] += (1.95 / Math.pow(Math.max(r, 1.4), 1.38)) * dt;
      r -= (0.045 + 0.08 / Math.max(r, 1.5)) * dt;
      if (r < R_IN) r = R_OUT * (0.8 + rnd() * 0.2);
      radius[i] = r;
      const a = angle[i];
      const ca = Math.cos(a), sa = Math.sin(a);
      const thick = 0.09 + 0.032 * r;
      const inner = Math.max(0, Math.min(1, 1 - (r - R_IN) / (R_OUT - R_IN)));
      const fade = Math.min(1, (r - R_IN) / 0.45) * Math.min(1, (R_OUT - r) / 1.4);
      const o = i * 6;
      out[o] = ca * r;
      out[o + 1] = yNorm[i] * thick;
      out[o + 2] = sa * r;
      out[o + 3] = sizeArr[i] * Math.max(0, fade);
      out[o + 4] = Math.min(1, heatArr[i] * 0.45 + inner * 0.72);
      out[o + 5] = -sa;
    }
    return out;
  };
  step(0.016);
  return { step, out };
}

export class OrbitalPhysicsPool {
  constructor({ totalParticles = 16000, onShardData }) {
    this.totalParticles = totalParticles;
    this.onShardData = onShardData;

    const hw = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : 4;
    this.threadCount = Math.min(Math.max(hw, 2), 8);
    this.usingWorkers = false;
    this.shards = [];
    this.workerUrl = null;
    this.fallback = null;

    this._init();
  }

  _init() {
    try {
      const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
      this.workerUrl = URL.createObjectURL(blob);

      const base = Math.floor(this.totalParticles / this.threadCount);
      let offset = 0;

      for (let i = 0; i < this.threadCount; i++) {
        const count = (i === this.threadCount - 1) ? (this.totalParticles - offset) : base;
        const worker = new Worker(this.workerUrl);
        const shard = { worker, index: i, offset, count, busy: true, spareBuffer: null };

        worker.onmessage = (e) => {
          const { buffer, shardIndex } = e.data;
          const s = this.shards[shardIndex];
          if (!s) return;
          this.onShardData?.(s.offset, s.count, new Float32Array(buffer));
          s.spareBuffer = buffer;
          s.busy = false;
        };

        worker.postMessage({ type: 'init', shardIndex: i, count, seed: 51823 + i * 7919 });
        this.shards.push(shard);
        offset += count;
      }

      this.usingWorkers = true;
    } catch {
      this.usingWorkers = false;
      this.threadCount = 1;
      const fallbackCount = Math.min(this.totalParticles, 8000);
      this.fallback = createFallbackPlasma(fallbackCount);
      this.onShardData?.(0, fallbackCount, this.fallback.out);
    }
  }

  step(dt) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    if (this.usingWorkers) {
      for (const s of this.shards) {
        if (s.busy || !s.spareBuffer) continue;
        s.busy = true;
        const buf = s.spareBuffer;
        s.spareBuffer = null;
        s.worker.postMessage({ type: 'step', shardIndex: s.index, dt: safeDt, buffer: buf }, [buf]);
      }
    } else if (this.fallback) {
      const fallbackCount = Math.min(this.totalParticles, 8000);
      this.onShardData?.(0, fallbackCount, this.fallback.step(safeDt));
    }
  }

  getActiveThreads() {
    return this.threadCount;
  }

  dispose() {
    for (const s of this.shards) {
      try { s.worker.terminate(); } catch { /* ignore */ }
    }
    this.shards = [];
    if (this.workerUrl) {
      try { URL.revokeObjectURL(this.workerUrl); } catch { /* ignore */ }
      this.workerUrl = null;
    }
  }
}
