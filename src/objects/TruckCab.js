import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 2D tileable value-noise + fBm helper (zero circular polka-dot blobs!)
function createNoiseGrid(gridSize, rand) {
  const g = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < g.length; i++) g[i] = rand();
  return g;
}

function sampleTileNoise(grid, gridSize, u, v) {
  const x = ((u % 1) + 1) % 1 * gridSize;
  const y = ((v % 1) + 1) % 1 * gridSize;
  const x0 = Math.floor(x) % gridSize;
  const y0 = Math.floor(y) % gridSize;
  const x1 = (x0 + 1) % gridSize;
  const y1 = (y0 + 1) % gridSize;
  const fx = x - Math.floor(x);
  const fy = y - Math.floor(y);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = grid[y0 * gridSize + x0];
  const n10 = grid[y0 * gridSize + x1];
  const n01 = grid[y1 * gridSize + x0];
  const n11 = grid[y1 * gridSize + x1];
  return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
}

// Procedural sun-baked cracked vintage leather/vinyl PBR maps (continuous fBm micro-grain + hairline cracks, zero polka dots)
function createCrackedVinylTextures() {
  const size = 256;
  const rand = mulberry32(4109);
  const g1 = createNoiseGrid(8, rand);
  const g2 = createNoiseGrid(20, rand);
  const g3 = createNoiseGrid(56, rand);

  const cCan = document.createElement('canvas');
  cCan.width = size;
  cCan.height = size;
  const ctx = cCan.getContext('2d');
  const cImg = ctx.createImageData(size, size);

  const bCan = document.createElement('canvas');
  bCan.width = size;
  bCan.height = size;
  const bCtx = bCan.getContext('2d');
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const mottle = sampleTileNoise(g1, 8, u, v) * 0.55 + sampleTileNoise(g2, 20, u, v) * 0.45;
      const pebble = sampleTileNoise(g3, 56, u, v);
      const grain = (rand() - 0.5) * 0.08;

      const shade = 0.72 + mottle * 0.34 + pebble * 0.14 + grain;
      const idx = (y * size + x) * 4;
      cImg.data[idx + 0] = Math.min(255, Math.max(0, Math.round(38 * shade)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(22 * shade)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(13 * shade)));
      cImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(112 + pebble * 46 + (mottle - 0.5) * 18)));
      bImg.data[idx + 0] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Subtle fine sun-baked hairline leather creases & cracks
  for (let c = 0; c < 26; c++) {
    let x = rand() * size;
    let y = rand() * size;
    let ang = rand() * Math.PI * 2;
    const segs = 5 + Math.floor(rand() * 8);

    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(x, y);
    bCtx.moveTo(x, y);

    for (let s = 0; s < segs; s++) {
      ang += (rand() - 0.5) * 0.85;
      const step = 5 + rand() * 11;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }

    ctx.strokeStyle = 'rgba(72, 46, 28, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(8, 4, 2, 0.72)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    bCtx.strokeStyle = '#282828';
    bCtx.lineWidth = 1.3;
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cCan);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  return { map, bumpMap };
}

// Fine woven fabric headliner texture (subtle mottled dust, zero blobs/stripes)
function createHeadlinerTexture() {
  const size = 256;
  const rand = mulberry32(2841);
  const g1 = createNoiseGrid(8, rand);
  const g2 = createNoiseGrid(24, rand);

  const can = document.createElement('canvas');
  can.width = size;
  can.height = size;
  const ctx = can.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const soft = sampleTileNoise(g1, 8, u, v) * 0.65 + sampleTileNoise(g2, 24, u, v) * 0.35;
      const weave = ((x & 1) ^ (y & 1)) ? 0.04 : -0.04;
      const s = 0.76 + soft * 0.28 + weave;
      const idx = (y * size + x) * 4;
      img.data[idx + 0] = Math.round(30 * s);
      img.data[idx + 1] = Math.round(19 * s);
      img.data[idx + 2] = Math.round(12 * s);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(can);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Procedural weathered cab steel with continuous fBm rust patina & fine scratches (zero oval polka dots)
function createChippedRustMetalTextures() {
  const size = 256;
  const rand = mulberry32(9277);
  const g1 = createNoiseGrid(6, rand);
  const g2 = createNoiseGrid(18, rand);
  const g3 = createNoiseGrid(44, rand);

  const cCan = document.createElement('canvas');
  cCan.width = size;
  cCan.height = size;
  const ctx = cCan.getContext('2d');
  const cImg = ctx.createImageData(size, size);

  const bCan = document.createElement('canvas');
  bCan.width = size;
  bCan.height = size;
  const bCtx = bCan.getContext('2d');
  const bImg = bCtx.createImageData(size, size);

  const rCan = document.createElement('canvas');
  rCan.width = size;
  rCan.height = size;
  const rCtx = rCan.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const fbm = sampleTileNoise(g1, 6, u, v) * 0.52
                + sampleTileNoise(g2, 18, u, v) * 0.32
                + sampleTileNoise(g3, 44, u, v) * 0.16;
      const rustMask = Math.max(0, Math.min(1, (fbm - 0.54) * 3.2));
      const wearMask = Math.max(0, Math.min(1, (0.36 - fbm) * 2.8));

      // Blend dark espresso-steel base -> oxidized dark rust -> subtle worn bare metal
      const rCol = 34 * (1 - rustMask) + 64 * rustMask + wearMask * 14;
      const gCol = 21 * (1 - rustMask) + 28 * rustMask + wearMask * 12;
      const bCol = 14 * (1 - rustMask) + 14 * rustMask + wearMask * 10;

      const idx = (y * size + x) * 4;
      cImg.data[idx + 0] = Math.min(255, Math.max(0, Math.round(rCol)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(gCol)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(bCol)));
      cImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(136 - rustMask * 44 + (fbm - 0.5) * 28)));
      bImg.data[idx + 0] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rv = Math.min(255, Math.max(0, Math.round(168 + rustMask * 68 - wearMask * 38)));
      rImg.data[idx + 0] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Fine subtle brushed micro-scratches
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 8 + rand() * 34;
    const ang = (rand() - 0.5) * 0.30;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(92, 74, 56, 0.14)' : 'rgba(10, 6, 4, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(72, 72, 72, 0.30)';
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cCan);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  return { map, bumpMap, roughnessMap };
}

function createWeatheredWoodTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#3f200e';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.14) * 10 + Math.cos(y * 0.05) * 8;
    const r = Math.min(255, Math.max(0, 56 + wave));
    const g = Math.min(255, Math.max(0, 28 + wave * 0.5));
    const b = Math.min(255, Math.max(0, 12 + wave * 0.25));
    ctx.fillStyle = `rgba(${r | 0}, ${g | 0}, ${b | 0}, 0.55)`;
    ctx.fillRect(0, y, size, 2);
  }
  // Fine sun-dried lacquer crazing lines
  ctx.strokeStyle = 'rgba(14, 7, 3, 0.45)';
  ctx.lineWidth = 1;
  for (let x = 24; x < size; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.sin(x) * 8, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Individual high-detail circular analog gauge dial texture with aged warm patina & scratches
function createAnalogDialTexture(label, needleFrac, redZoneStart = 0.8) {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.45;

  ctx.fillStyle = '#090503';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  grad.addColorStop(0.0, 'rgba(255, 186, 84, 0.28)');
  grad.addColorStop(0.75, 'rgba(175, 86, 22, 0.14)');
  grad.addColorStop(1.0, 'rgba(14, 7, 3, 0.96)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Outer warm rim ring
  ctx.strokeStyle = 'rgba(255, 184, 88, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
  ctx.stroke();

  // Tick marks
  const startAng = Math.PI * 0.76;
  const sweep = Math.PI * 1.48;
  for (let i = 0; i <= 12; i++) {
    const f = i / 12;
    const a = startAng + f * sweep;
    ctx.strokeStyle = f >= redZoneStart ? 'rgba(255, 92, 42, 0.85)' : 'rgba(255, 214, 138, 0.82)';
    ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20));
    ctx.lineTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
    ctx.stroke();
  }

  // Dial label
  ctx.fillStyle = 'rgba(255, 198, 118, 0.78)';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r * 0.50);

  // Glowing vintage amber needle
  const na = startAng + needleFrac * sweep;
  ctx.strokeStyle = '#ff9432';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * 12, cy - Math.sin(na) * 12);
  ctx.lineTo(cx + Math.cos(na) * (r - 18), cy + Math.sin(na) * (r - 18));
  ctx.stroke();

  ctx.fillStyle = '#ffd59c';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  // Subtle dusty glass micro-scratch across dial lens
  ctx.strokeStyle = 'rgba(255, 232, 195, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy - 28);
  ctx.lineTo(cx + 36, cy + 12);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadioTexture() {
  const w = 256, h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#120a05';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255, 178, 86, 0.58)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = '#ffb85c';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('AM  88.5', 18, 39);
  ctx.strokeStyle = 'rgba(255, 200, 120, 0.45)';
  for (let x = 132; x < 238; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x, x % 20 === 0 ? 46 : 36);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ff5c28';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(168, 12);
  ctx.lineTo(168, 52);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Weathered windshield glass shader: subtle translucent dust contrast + ultra-thin razor-sharp corner fracture
function createWeatheredWindshieldMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 41.23);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float sdSeg(vec2 p, vec2 a, vec2 b) {
        vec2 pa = p - a;
        vec2 ba = b - a;
        float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
        return length(pa - ba * h);
      }

      void main() {
        // vUv.x: 0 = driver (+Z) -> 1 = passenger (-Z); vUv.y: 0 = bottom cowl -> 1 = top roof
        float n1 = noise(vUv * 16.0);
        float n2 = noise(vUv * 48.0);
        float grimeNoise = n1 * 0.65 + n2 * 0.35;

        // 1. Subtle warm dusty grime along perimeter edges & bottom wiper cowl
        float edgeX = smoothstep(0.36, 0.50, abs(vUv.x - 0.5));
        float edgeTop = smoothstep(0.80, 1.0, vUv.y);
        float edgeBot = smoothstep(0.22, 0.0, vUv.y);
        float perimeterDust = clamp(edgeX * 0.50 + edgeTop * 0.42 + edgeBot * 0.65, 0.0, 1.0);
        perimeterDust *= (0.55 + 0.55 * grimeNoise);

        // 2. Ultra-subtle wiper sweep dust contrast (opacity <= 0.14, zero bright white stripes)
        vec2 p1 = vec2(vUv.x - 0.28, (vUv.y + 0.08) * 0.62);
        vec2 p2 = vec2(vUv.x - 0.72, (vUv.y + 0.08) * 0.62);
        float r1 = length(p1);
        float r2 = length(p2);
        float a1 = (r1 - 0.50) / 0.012;
        float a2 = (r2 - 0.48) / 0.012;
        float arcEdge1 = exp(-(a1 * a1)) * smoothstep(0.06, 0.28, vUv.y);
        float arcEdge2 = exp(-(a2 * a2)) * smoothstep(0.06, 0.28, vUv.y);
        float outsideSweep = smoothstep(0.47, 0.55, min(r1, r2));
        float wiperDust = (arcEdge1 + arcEdge2) * 0.042 + outsideSweep * 0.068 * grimeNoise;

        // 3. Razor-thin straight crystalline fracture lines tucked in far upper-right passenger corner
        vec2 cp = vec2((vUv.x - 0.875) * 2.1, vUv.y - 0.835);
        vec2 o = vec2(0.0, 0.0);

        // Straight jagged glass fracture rays radiating from impact point
        float d = 1.0;
        vec2 rA1 = vec2(-0.065, -0.028); vec2 rA2 = vec2(-0.155, -0.052);
        vec2 rB1 = vec2(-0.048, -0.068); vec2 rB2 = vec2(-0.098, -0.158);
        vec2 rC1 = vec2(-0.012, -0.072); vec2 rC2 = vec2( 0.018, -0.145);
        vec2 rD1 = vec2( 0.058, -0.045); vec2 rD2 = vec2( 0.128, -0.088);
        vec2 rE1 = vec2(-0.052,  0.048); vec2 rE2 = vec2(-0.115,  0.095);
        vec2 rF1 = vec2( 0.042,  0.055); vec2 rF2 = vec2( 0.095,  0.112);

        d = min(d, sdSeg(cp, o, rA1)); d = min(d, sdSeg(cp, rA1, rA2));
        d = min(d, sdSeg(cp, o, rB1)); d = min(d, sdSeg(cp, rB1, rB2));
        d = min(d, sdSeg(cp, o, rC1)); d = min(d, sdSeg(cp, rC1, rC2));
        d = min(d, sdSeg(cp, o, rD1)); d = min(d, sdSeg(cp, rD1, rD2));
        d = min(d, sdSeg(cp, o, rE1)); d = min(d, sdSeg(cp, rE1, rE2));
        d = min(d, sdSeg(cp, o, rF1)); d = min(d, sdSeg(cp, rF1, rF2));

        // Crisp polygonal web cross-fractures connecting adjacent rays
        d = min(d, sdSeg(cp, rA1 * 0.72, rB1 * 0.72));
        d = min(d, sdSeg(cp, rB1 * 0.72, rC1 * 0.75));
        d = min(d, sdSeg(cp, rC1 * 0.75, rD1 * 0.70));
        d = min(d, sdSeg(cp, rA1 * 0.78, rE1 * 0.74));
        d = min(d, sdSeg(cp, rE1 * 0.74, rF1 * 0.72));

        // Razor-thin 1-2px crystalline glass hairline + tiny pinpoint chip core
        float hairline = smoothstep(0.0032, 0.0007, d) * smoothstep(0.22, 0.02, length(cp));
        float chipCore = exp(-length(cp) * 95.0) * 0.55;
        float spiderCrack = clamp(hairline + chipCore, 0.0, 1.0);

        vec3 dustCol = vec3(0.32, 0.21, 0.12);
        vec3 crackCol = vec3(0.84, 0.68, 0.44);

        float dustAlpha = clamp(perimeterDust * 0.14 + wiperDust, 0.0, 0.14);
        float crackAlpha = spiderCrack * 0.36;
        float totalAlpha = clamp(dustAlpha + crackAlpha, 0.0, 0.42);

        vec3 col = mix(dustCol, crackCol, clamp(crackAlpha / max(totalAlpha, 0.001), 0.0, 1.0));
        gl_FragColor = vec4(col, totalAlpha);
      }
    `
  });
}

// Subtle dust-rimmed side window glass (crystal clear center so Gargantua & ruined town shine through)
function createSideWindowDustMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 41.23);
        return fract(p.x * p.y);
      }
      void main() {
        float ex = smoothstep(0.36, 0.50, abs(vUv.x - 0.5));
        float ey = smoothstep(0.36, 0.50, abs(vUv.y - 0.5));
        float grime = clamp(ex * 0.65 + ey * 0.70, 0.0, 1.0);
        float speck = 0.75 + 0.25 * hash21(floor(vUv * 64.0));
        gl_FragColor = vec4(vec3(0.46, 0.30, 0.16), grime * speck * 0.24);
      }
    `
  });
}

export function createTruckCab() {
  const group = new THREE.Group();
  group.visible = false;

  const vinylTex = createCrackedVinylTextures();
  const metalTex = createChippedRustMetalTextures();
  const woodTex = createWeatheredWoodTexture();
  const headlinerTex = createHeadlinerTexture();

  const crackedVinylMat = new THREE.MeshStandardMaterial({
    map: vinylTex.map,
    bumpMap: vinylTex.bumpMap,
    bumpScale: 0.009,
    color: 0xb8967c,
    roughness: 0.88,
    metalness: 0.04
  });

  const darkDashVinylMat = new THREE.MeshStandardMaterial({
    map: vinylTex.map,
    bumpMap: vinylTex.bumpMap,
    bumpScale: 0.010,
    color: 0x866b56,
    roughness: 0.88,
    metalness: 0.04
  });

  const headlinerMat = new THREE.MeshStandardMaterial({
    map: headlinerTex,
    color: 0x9c826b,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.BackSide
  });

  const chippedMetalMat = new THREE.MeshStandardMaterial({
    map: metalTex.map,
    bumpMap: metalTex.bumpMap,
    bumpScale: 0.010,
    roughnessMap: metalTex.roughnessMap,
    color: 0x98785e,
    roughness: 0.74,
    metalness: 0.34
  });

  const woodTrimMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0xb67f52,
    roughness: 0.50,
    metalness: 0.10
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    map: metalTex.map,
    color: 0xb89166,
    roughness: 0.24,
    metalness: 0.90
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x140d09,
    roughness: 0.92,
    metalness: 0.04
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc89a4c,
    roughness: 0.32,
    metalness: 0.88
  });

  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0x422a16,
    roughness: 0.08,
    metalness: 0.94
  });

  const width = 1.44;

  // ------------------------------------------------------------------
  // 1. Curved Sculpted Vintage Dashboard Cowl & Arched Instrument Binnacle
  //    (Smooth curved ExtrudeGeometry profile — zero boxy flat slabs!)
  // ------------------------------------------------------------------
  const dashProfile = new THREE.Shape();
  dashProfile.moveTo(-0.96, 0.73);
  dashProfile.lineTo(-0.62, 0.72);
  dashProfile.quadraticCurveTo(-0.52, 0.78, -0.52, 0.90);
  dashProfile.quadraticCurveTo(-0.50, 1.03, -0.58, 1.075);
  dashProfile.quadraticCurveTo(-0.74, 1.105, -0.96, 1.06);
  dashProfile.closePath();

  const dashGeo = new THREE.ExtrudeGeometry(dashProfile, {
    depth: width - 0.04,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 5,
    curveSegments: 24
  });
  dashGeo.translate(0, 0, -(width - 0.04) * 0.5);
  const dashBody = new THREE.Mesh(dashGeo, chippedMetalMat);
  group.add(dashBody);

  // Softly rolled sun-baked cracked-leather upper dash pad arching across the cowl
  const padProfile = new THREE.Shape();
  padProfile.moveTo(-0.95, 1.035);
  padProfile.quadraticCurveTo(-0.72, 1.115, -0.535, 1.065);
  padProfile.quadraticCurveTo(-0.50, 1.045, -0.515, 1.015);
  padProfile.quadraticCurveTo(-0.70, 1.045, -0.95, 1.01);
  padProfile.closePath();

  const padGeo = new THREE.ExtrudeGeometry(padProfile, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 5,
    curveSegments: 24
  });
  padGeo.translate(0, 0, -width * 0.5);
  const dashPad = new THREE.Mesh(padGeo, darkDashVinylMat);
  group.add(dashPad);

  // Sculpted arched instrument binnacle brow curving cleanly over the 4 analog gauge pods (+Z driver side)
  const binnacleShape = new THREE.Shape();
  binnacleShape.moveTo(-0.24, 0.0);
  binnacleShape.bezierCurveTo(-0.23, 0.14, -0.14, 0.185, 0.0, 0.19);
  binnacleShape.bezierCurveTo(0.14, 0.185, 0.23, 0.14, 0.24, 0.0);
  binnacleShape.lineTo(0.20, 0.0);
  binnacleShape.bezierCurveTo(0.18, 0.11, 0.11, 0.145, 0.0, 0.15);
  binnacleShape.bezierCurveTo(-0.11, 0.145, -0.18, 0.11, -0.20, 0.0);
  binnacleShape.closePath();

  const binnacleGeo = new THREE.ExtrudeGeometry(binnacleShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 4,
    curveSegments: 24
  });
  binnacleGeo.rotateY(Math.PI / 2);
  const binnacleHood = new THREE.Mesh(binnacleGeo, darkDashVinylMat);
  binnacleHood.position.set(-0.63, 0.90, 0.36);
  group.add(binnacleHood);

  // Recessed instrument cluster backing plate
  const podBacking = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.44, 16), rubberMat);
  podBacking.rotation.x = Math.PI / 2;
  podBacking.scale.set(0.32, 1.0, 1.0);
  podBacking.position.set(-0.56, 0.97, 0.36);
  group.add(podBacking);

  // 4 Deeply Recessed Cylindrical Chrome-Bezel Analog Instrument Pods
  const dialSpecs = [
    { z: 0.51, y: 0.965, r: 0.044, label: 'TEMP', frac: 0.54, red: 0.80 },
    { z: 0.41, y: 0.980, r: 0.056, label: 'MPH',  frac: 0.06, red: 0.85 },
    { z: 0.29, y: 0.980, r: 0.054, label: 'RPM',  frac: 0.26, red: 0.78 },
    { z: 0.19, y: 0.965, r: 0.042, label: 'FUEL', frac: 0.34, red: 0.90 }
  ];
  const podGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffd7a0,
    roughness: 0.16,
    metalness: 0.2,
    transparent: true,
    opacity: 0.18
  });

  for (const d of dialSpecs) {
    // Deep recessed dark metal housing sleeve
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r * 1.04, 0.055, 24, 1, true), rubberMat);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.set(-0.545, d.y, d.z);
    group.add(sleeve);

    // Beveled weathered chrome bezel ring
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.0075, 12, 28), chromeMat);
    bezel.rotation.y = Math.PI / 2;
    bezel.position.set(-0.518, d.y, d.z);
    group.add(bezel);

    // Glowing vintage analog dial face recessed inside the pod
    const dialTex = createAnalogDialTexture(d.label, d.frac, d.red);
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(d.r - 0.004, 24),
      new THREE.MeshBasicMaterial({ map: dialTex, color: new THREE.Color(1.08, 0.90, 0.66) })
    );
    dialFace.rotation.y = Math.PI / 2;
    dialFace.position.set(-0.548, d.y, d.z);
    group.add(dialFace);

    // Subtle scratched glass lens cover
    const lens = new THREE.Mesh(new THREE.CircleGeometry(d.r - 0.003, 20), podGlassMat);
    lens.rotation.y = Math.PI / 2;
    lens.position.set(-0.522, d.y, d.z);
    group.add(lens);
  }

  // Curved weathered walnut accent molding strip curving along dash face
  const woodMolding = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, width - 0.18, 8, 12), woodTrimMat);
  woodMolding.rotation.x = Math.PI / 2;
  woodMolding.scale.set(0.55, 1.0, 1.0);
  woodMolding.position.set(-0.522, 0.84, 0);
  group.add(woodMolding);

  // Vintage glowing AM radio recessed in sculpted center chrome bezel + knurled rotary knobs
  const radioBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.25, 14), chromeMat);
  radioBezel.rotation.x = Math.PI / 2;
  radioBezel.scale.set(0.32, 1.0, 0.85);
  radioBezel.position.set(-0.525, 0.91, -0.04);
  group.add(radioBezel);

  const radioFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.058),
    new THREE.MeshBasicMaterial({ map: createRadioTexture(), color: new THREE.Color(1.0, 0.86, 0.66) })
  );
  radioFace.position.set(-0.511, 0.91, -0.04);
  radioFace.rotation.y = Math.PI / 2;
  group.add(radioFace);

  for (const kz of [-0.185, 0.105]) {
    const knobBase = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.020, 0.018, 16), chromeMat);
    knobBase.rotation.z = Math.PI / 2;
    knobBase.position.set(-0.516, 0.91, kz);
    group.add(knobBase);

    const knobCap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.018, 16), rubberMat);
    knobCap.rotation.z = Math.PI / 2;
    knobCap.position.set(-0.504, 0.91, kz);
    group.add(knobCap);
  }

  // Contoured passenger-side glovebox door panel + rounded chrome push-button latch (-Z)
  const gloveDoor = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 8, 14), chippedMetalMat);
  gloveDoor.rotation.x = Math.PI / 2;
  gloveDoor.scale.set(0.24, 1.0, 1.0);
  gloveDoor.position.set(-0.522, 0.92, -0.44);
  group.add(gloveDoor);

  const gloveLatch = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.055, 6, 10), chromeMat);
  gloveLatch.rotation.x = Math.PI / 2;
  gloveLatch.position.set(-0.506, 0.96, -0.44);
  group.add(gloveLatch);

  // ------------------------------------------------------------------
  // 2. Sculpted Deep-Dish Steering Wheel, Weathered Column, Stalk & Ignition Key
  // ------------------------------------------------------------------
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-0.41, 1.045, 0.36);
  wheelGroup.rotation.z = -0.34;
  wheelGroup.rotation.y = Math.PI / 2;

  // Main contoured vintage steering rim
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.0165, 16, 44), darkDashVinylMat);
  wheelGroup.add(wheelRim);

  // Weathered leather/cloth grip wrap rings around left & right grip arcs
  for (const side of [-1, 1]) {
    for (let w = -3; w <= 3; w++) {
      const ang = (side > 0 ? 0 : Math.PI) + w * 0.11;
      const wrapRing = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.0038, 8, 14), crackedVinylMat);
      wrapRing.position.set(Math.cos(ang) * 0.185, Math.sin(ang) * 0.185, 0);
      wrapRing.rotation.set(Math.PI / 2, ang + 0.18, 0);
      wheelGroup.add(wrapRing);
    }
  }

  // Deep-dish curved chrome spokes angling smoothly back to the contoured horn hub
  for (const ang of [Math.PI * 0.5, -Math.PI * 0.14, Math.PI * 1.14]) {
    const spokeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.042, Math.sin(ang) * 0.042, -0.046),
      new THREE.Vector3(Math.cos(ang) * 0.115, Math.sin(ang) * 0.115, -0.026),
      new THREE.Vector3(Math.cos(ang) * 0.178, Math.sin(ang) * 0.178, -0.002)
    ]);
    const spoke = new THREE.Mesh(new THREE.TubeGeometry(spokeCurve, 14, 0.0095, 10, false), chromeMat);
    wheelGroup.add(spoke);
  }

  // Contoured vintage dish horn hub & weathered chrome center cap
  const hornBell = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.055, 24), chippedMetalMat);
  hornBell.rotation.x = Math.PI / 2;
  hornBell.position.z = -0.044;
  wheelGroup.add(hornBell);

  const hornRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.006, 10, 24), chromeMat);
  hornRing.position.z = -0.018;
  wheelGroup.add(hornRing);

  const hornBadge = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 12), chromeMat);
  hornBadge.scale.set(1.0, 1.0, 0.36);
  hornBadge.position.z = -0.014;
  wheelGroup.add(hornBadge);
  group.add(wheelGroup);

  // Tapered weathered steering column & curved collar shroud
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.36, 18), chippedMetalMat);
  column.position.set(-0.56, 0.99, 0.36);
  column.rotation.z = Math.PI / 2 - 0.34;
  group.add(column);

  const colShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.085, 18), darkDashVinylMat);
  colShroud.position.set(-0.49, 1.015, 0.36);
  colShroud.rotation.z = Math.PI / 2 - 0.34;
  group.add(colShroud);

  // Turn-signal lever stalk protruding left (+Z) from steering column
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, 1.02, 0.39),
    new THREE.Vector3(-0.47, 1.03, 0.47),
    new THREE.Vector3(-0.46, 1.04, 0.53)
  ]);
  const stalk = new THREE.Mesh(new THREE.TubeGeometry(stalkCurve, 12, 0.0045, 8, false), chromeMat);
  group.add(stalk);
  const stalkTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.024, 6, 10), rubberMat);
  stalkTip.rotation.x = Math.PI / 2;
  stalkTip.position.set(-0.46, 1.04, 0.545);
  group.add(stalkTip);

  // Ignition cylinder + brass key & dangling weathered leather fob on lower-right of column
  const ignCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.028, 14), chromeMat);
  ignCyl.rotation.z = Math.PI / 2;
  ignCyl.position.set(-0.505, 0.96, 0.275);
  group.add(ignCyl);

  const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.004), brassMat);
  keyBlade.position.set(-0.486, 0.96, 0.275);
  group.add(keyBlade);

  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.010, 0.0022, 6, 14), chromeMat);
  keyRing.position.set(-0.474, 0.948, 0.275);
  group.add(keyRing);

  const keyFob = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.032, 6, 10), crackedVinylMat);
  keyFob.scale.set(0.35, 1.0, 0.85);
  keyFob.position.set(-0.474, 0.916, 0.275);
  keyFob.rotation.z = 0.08;
  group.add(keyFob);

  // ------------------------------------------------------------------
  // 3. Curved Floor Transmission Tunnel, Ribbed Rubber Shifter Boot & Pedals
  // ------------------------------------------------------------------
  const tunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.18, 0.86, 20, 1, false, 0, Math.PI),
    darkDashVinylMat
  );
  tunnel.rotation.z = Math.PI / 2;
  tunnel.position.set(-0.46, 0.56, 0.06);
  group.add(tunnel);

  // Ribbed rubber accordion shifter boot (LatheGeometry)
  const bootPts = [
    new THREE.Vector2(0.068, 0.00),
    new THREE.Vector2(0.060, 0.018),
    new THREE.Vector2(0.052, 0.028),
    new THREE.Vector2(0.056, 0.042),
    new THREE.Vector2(0.044, 0.056),
    new THREE.Vector2(0.047, 0.070),
    new THREE.Vector2(0.032, 0.084),
    new THREE.Vector2(0.034, 0.098),
    new THREE.Vector2(0.018, 0.116)
  ];
  const shifterBoot = new THREE.Mesh(new THREE.LatheGeometry(bootPts, 20), rubberMat);
  shifterBoot.position.set(-0.37, 0.69, 0.07);
  group.add(shifterBoot);

  const bootRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.007, 10, 22), chromeMat);
  bootRing.rotation.x = Math.PI / 2;
  bootRing.position.set(-0.37, 0.695, 0.07);
  group.add(bootRing);

  // Curved vintage chrome floor gear shifter + worn bakelite knob
  const shiftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.37, 0.78, 0.07),
    new THREE.Vector3(-0.35, 0.87, 0.08),
    new THREE.Vector3(-0.31, 0.96, 0.09)
  ]);
  const shiftStick = new THREE.Mesh(new THREE.TubeGeometry(shiftCurve, 14, 0.0085, 10, false), chromeMat);
  group.add(shiftStick);

  const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 14), darkDashVinylMat);
  shiftKnob.scale.set(1.0, 0.90, 1.0);
  shiftKnob.position.set(-0.31, 0.972, 0.09);
  group.add(shiftKnob);

  // 3 contoured rubber-padded pedals on curved steel arms
  for (const pz of [0.47, 0.35, 0.23]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.18, 8), chippedMetalMat);
    arm.position.set(-0.74, 0.72, pz);
    arm.rotation.z = 0.38;
    group.add(arm);

    const pad = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.032, 6, 10), rubberMat);
    pad.scale.set(0.38, 1.0, 1.0);
    pad.position.set(-0.71, 0.64, pz);
    pad.rotation.z = 0.45;
    group.add(pad);
  }

  // ------------------------------------------------------------------
  // 4. Contoured Rounded Bench Seat with Pleated Stitched Upholstery Bolsters
  // ------------------------------------------------------------------
  const seatW = width - 0.10;
  const seatBaseShape = new THREE.Shape();
  seatBaseShape.moveTo(-0.24, 0.60);
  seatBaseShape.quadraticCurveTo(-0.29, 0.68, -0.22, 0.755);
  seatBaseShape.quadraticCurveTo(0.02, 0.765, 0.24, 0.725);
  seatBaseShape.quadraticCurveTo(0.29, 0.68, 0.24, 0.60);
  seatBaseShape.closePath();

  const seatBaseGeo = new THREE.ExtrudeGeometry(seatBaseShape, {
    depth: seatW,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 5,
    curveSegments: 20
  });
  seatBaseGeo.translate(0, 0, -seatW * 0.5);
  group.add(new THREE.Mesh(seatBaseGeo, crackedVinylMat));

  // Ergonomic curved lumbar backrest
  const backShape = new THREE.Shape();
  backShape.moveTo(0.18, 0.72);
  backShape.quadraticCurveTo(0.14, 0.94, 0.21, 1.18);
  backShape.quadraticCurveTo(0.26, 1.24, 0.31, 1.18);
  backShape.quadraticCurveTo(0.35, 0.96, 0.31, 0.72);
  backShape.closePath();

  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: seatW,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 5,
    curveSegments: 20
  });
  backGeo.translate(0, 0, -seatW * 0.5);
  group.add(new THREE.Mesh(backGeo, crackedVinylMat));

  // Pleated stitched upholstery ribs across seat cushion & backrest
  const pleatCount = 8;
  for (let i = 0; i < pleatCount; i++) {
    const pz = -seatW * 0.43 + (i / (pleatCount - 1)) * (seatW * 0.86);
    const cushPleat = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.36, 6, 12), crackedVinylMat);
    cushPleat.rotation.z = Math.PI / 2 - 0.05;
    cushPleat.scale.set(0.45, 1.0, 1.15);
    cushPleat.position.set(-0.01, 0.752, pz);
    group.add(cushPleat);

    const backPleat = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.34, 6, 12), crackedVinylMat);
    backPleat.rotation.z = -0.14;
    backPleat.scale.set(0.42, 1.0, 1.15);
    backPleat.position.set(0.182, 0.96, pz);
    group.add(backPleat);
  }

  // Front rounded knee-roll bolster
  const frontBolster = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, seatW - 0.06, 8, 16), darkDashVinylMat);
  frontBolster.rotation.x = Math.PI / 2;
  frontBolster.position.set(-0.23, 0.70, 0);
  group.add(frontBolster);

  // ------------------------------------------------------------------
  // 5. Curved Inner Door Cards, Padded Armrests, Rounded A-Pillars & Headliner
  // ------------------------------------------------------------------
  for (const sideSign of [-1, 1]) {
    const zWall = sideSign * (width * 0.5 + 0.015);

    // Sculpted beveled inner door card (not a flat box!)
    const cardShape = new THREE.Shape();
    cardShape.moveTo(-0.74, 0.58);
    cardShape.lineTo(0.36, 0.58);
    cardShape.quadraticCurveTo(0.42, 0.80, 0.36, 1.01);
    cardShape.lineTo(-0.74, 1.01);
    cardShape.quadraticCurveTo(-0.80, 0.80, -0.74, 0.58);
    cardShape.closePath();

    const cardGeo = new THREE.ExtrudeGeometry(cardShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 4
    });
    cardGeo.translate(0, 0, -0.018);
    const doorCard = new THREE.Mesh(cardGeo, chippedMetalMat);
    doorCard.position.set(0, 0, zWall);
    group.add(doorCard);

    // Upholstered cracked-vinyl center door insert
    const doorInsert = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.72, 8, 14), crackedVinylMat);
    doorInsert.rotation.z = Math.PI / 2;
    doorInsert.scale.set(1.0, 1.0, 0.22);
    doorInsert.position.set(-0.18, 0.79, zWall - sideSign * 0.022);
    group.add(doorInsert);

    // Rounded rolled metal window sill (catches chipped paint & golden rim light)
    const sill = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 1.08, 8, 14), chippedMetalMat);
    sill.rotation.z = Math.PI / 2;
    sill.position.set(-0.18, 1.015, zWall - sideSign * 0.008);
    group.add(sill);

    // Sculpted rounded padded vinyl armrest
    const armrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.28, 8, 14), darkDashVinylMat);
    armrest.rotation.z = Math.PI / 2;
    armrest.scale.set(0.85, 1.0, 1.15);
    armrest.position.set(-0.14, 0.885, zWall - sideSign * 0.048);
    group.add(armrest);

    // Vintage curved chrome window crank with round bakelite knob
    const crankArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.078, 6, 10), chromeMat);
    crankArm.rotation.z = Math.PI / 2 + 0.25;
    crankArm.position.set(-0.36, 0.855, zWall - sideSign * 0.038);
    group.add(crankArm);

    const crankKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.024, 12), rubberMat);
    crankKnob.rotation.x = Math.PI / 2;
    crankKnob.position.set(-0.40, 0.866, zWall - sideSign * 0.052);
    group.add(crankKnob);

    // Curved inner door pull latch
    const doorPull = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.095, 6, 10), chromeMat);
    doorPull.rotation.z = Math.PI / 2;
    doorPull.position.set(-0.42, 0.96, zWall - sideSign * 0.035);
    group.add(doorPull);

    // Rounded organic curved A-pillar inner trim hugging the sloped windshield
    const pillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.92, 1.02, sideSign * (width * 0.5 - 0.02)),
      new THREE.Vector3(-0.80, 1.26, sideSign * (width * 0.5 - 0.04)),
      new THREE.Vector3(-0.66, 1.49, sideSign * (width * 0.5 - 0.07))
    ]);
    const pillarTrim = new THREE.Mesh(new THREE.TubeGeometry(pillarCurve, 16, 0.034, 12, false), chippedMetalMat);
    group.add(pillarTrim);

    // Curved overhead roof header rail above side window
    const roofRail = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.96, 8, 12), chippedMetalMat);
    roofRail.rotation.z = Math.PI / 2;
    roofRail.position.set(-0.16, 1.495, sideSign * (width * 0.5 - 0.055));
    group.add(roofRail);

    // Rounded pillowed padded sun visors
    const visor = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.32, 8, 14), crackedVinylMat);
    visor.rotation.x = Math.PI / 2;
    visor.scale.set(0.34, 1.0, 1.25);
    visor.position.set(-0.61, 1.475, sideSign * 0.35);
    visor.rotation.z = -0.26;
    group.add(visor);

    // Subtle dust-rimmed side window glass pane (crystal clear center!)
    const sideGlassPane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 0.47),
      createSideWindowDustMaterial()
    );
    sideGlassPane.position.set(-0.17, 1.26, sideSign * (width * 0.5 + 0.01));
    group.add(sideGlassPane);
  }

  // Curved gently domed vintage roof headliner (fine woven cloth texture, zero stretched blobs!)
  const headlinerArch = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.2, 1.08, 24, 1, true, Math.PI * 0.445, Math.PI * 0.11),
    headlinerMat
  );
  headlinerArch.rotation.z = Math.PI / 2;
  headlinerArch.position.set(-0.14, -2.655, 0);
  group.add(headlinerArch);

  // Curved front windshield header brow trim
  const headerBrow = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, width - 0.16, 8, 14), chippedMetalMat);
  headerBrow.rotation.x = Math.PI / 2;
  headerBrow.position.set(-0.65, 1.505, 0);
  group.add(headerBrow);

  // Overhead vintage oval dome light housing & frosted warm lens
  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 10, 22), chromeMat);
  domeRing.rotation.x = Math.PI / 2;
  domeRing.scale.set(1.25, 0.85, 1.0);
  domeRing.position.set(-0.18, 1.525, 0);
  group.add(domeRing);

  const domeLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 0.78, 0.42), transparent: true, opacity: 0.72 })
  );
  domeLens.rotation.x = Math.PI;
  domeLens.scale.set(1.20, 0.36, 0.80);
  domeLens.position.set(-0.18, 1.528, 0);
  group.add(domeLens);

  // ------------------------------------------------------------------
  // 6. Rounded Rearview Mirror + Gently Swaying Vintage Charm Tag
  // ------------------------------------------------------------------
  const mirrorStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.64, 1.50, 0),
    new THREE.Vector3(-0.61, 1.46, 0),
    new THREE.Vector3(-0.58, 1.425, 0)
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(mirrorStemCurve, 10, 0.0065, 8, false), chromeMat));

  const mirrorHousing = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.17, 8, 14), chippedMetalMat);
  mirrorHousing.rotation.x = Math.PI / 2;
  mirrorHousing.scale.set(0.45, 1.0, 1.0);
  mirrorHousing.position.set(-0.585, 1.42, 0);
  group.add(mirrorHousing);

  const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.050), mirrorGlassMat);
  mirrorFace.position.set(-0.569, 1.42, 0);
  mirrorFace.rotation.y = Math.PI / 2;
  group.add(mirrorFace);

  const mirrorCharm = new THREE.Group();
  mirrorCharm.position.set(-0.576, 1.388, 0);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.09, 6), chromeMat);
  cord.position.set(0, -0.045, 0);
  mirrorCharm.add(cord);
  const tag = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), woodTrimMat);
  tag.scale.set(0.45, 1.15, 0.85);
  tag.position.set(0, -0.095, 0);
  mirrorCharm.add(tag);
  group.add(mirrorCharm);

  // ------------------------------------------------------------------
  // 7. Weathered Windshield Glass Overlay (Dusty Edges + Wiper Arcs + Upper-Right Crack)
  // ------------------------------------------------------------------
  const windshieldOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.14, 0.62),
    createWeatheredWindshieldMaterial()
  );
  // Positioned flush inside the sloped front windshield (-X) facing back into the cab
  windshieldOverlay.position.set(-0.785, 1.285, 0);
  windshieldOverlay.rotation.order = 'ZYX';
  windshieldOverlay.rotation.y = Math.PI / 2;
  windshieldOverlay.rotation.z = -0.52;
  group.add(windshieldOverlay);

  // ------------------------------------------------------------------
  // 8. Golden Sunbeam Dust Motes & Warm Singularity Cabin Lighting
  // ------------------------------------------------------------------
  const mCount = 52;
  const mPos = new Float32Array(mCount * 3);
  for (let i = 0; i < mCount; i++) {
    mPos[i * 3 + 0] = -0.62 + Math.random() * 0.82;
    mPos[i * 3 + 1] = 0.86 + Math.random() * 0.60;
    mPos[i * 3 + 2] = (Math.random() - 0.5) * 1.15;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffd699,
    size: 0.015,
    transparent: true,
    opacity: 0.40,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const dust = new THREE.Points(moteGeo, dustMat);
  group.add(dust);

  // Soft golden singularity rim-light spilling inside through passenger window (-Z) without harsh dash hotspot
  const bhCabLight = new THREE.PointLight(0xffb454, 1.65, 4.4, 1.55);
  bhCabLight.position.set(-0.36, 1.38, -1.18);
  group.add(bhCabLight);

  const dashGlow = new THREE.PointLight(0xff922e, 0.72, 1.45, 1.9);
  dashGlow.position.set(-0.44, 0.99, 0.36);
  group.add(dashGlow);

  // Enable shadow receiving on interior cab surfaces
  group.traverse((obj) => {
    if (obj.isMesh && !obj.material.transparent) {
      obj.receiveShadow = true;
    }
  });

  return { group, mirrorCharm, dust };
}
