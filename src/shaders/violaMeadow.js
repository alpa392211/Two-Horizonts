import * as THREE from 'three';
import { VIOLA_SKY_GLSL_COMMON } from './violaSky.js';
import { loadEmbeddedTexture } from '../textures/embeddedTextures.js';

function smoothstepJS(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Gentle organic rolling terrain undulation:
// - Strictly level (0.0) under the astronaut at (0, 0)
// - Soft natural hills (+/- 0.22m) across the foreground & midground meadow
// - Smoothly levels back to 0.0 in the far distance so the horizon blends seamlessly with violaSky.js
export function getViolaTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const centerMask = smoothstepJS(0.95, 3.8, r);
  const farFade = 1.0 - smoothstepJS(32.0, 68.0, r);
  const h =
    Math.sin(x * 0.16 + 0.45) * Math.cos(z * 0.14 - 0.35) * 0.16 +
    Math.sin(x * 0.29 - z * 0.25 + 1.15) * 0.075 +
    Math.cos(x * 0.085 + z * 0.105 - 0.6) * 0.095;
  return h * centerMask * farFade;
}

function createFlowerBlossomGeometry() {
  // Compact rounded cupped 6-petal floret cluster + short dark stem
  const positions = [];
  const colors = [];
  const indices = [];

  const stemH = 0.125;
  const stemR = 0.008;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    positions.push(Math.cos(a) * stemR, 0.0, Math.sin(a) * stemR);
    colors.push(0.0, 0.0, 0.0);
    positions.push(Math.cos(a) * stemR * 0.7, stemH, Math.sin(a) * stemR * 0.7);
    colors.push(0.15, 0.15, 0.15);
  }
  for (let i = 0; i < 3; i++) {
    const n = (i + 1) % 3;
    const b0 = i * 2;
    const t0 = i * 2 + 1;
    const b1 = n * 2;
    const t1 = n * 2 + 1;
    indices.push(b0, b1, t0);
    indices.push(b1, t1, t0);
  }

  // Cupped rounded 6-lobe flower head (wide gentle bowl, soft silhouette)
  const baseVertex = positions.length / 3;
  positions.push(0, stemH - 0.005, 0);
  colors.push(0.2, 0.2, 0.2);

  const petals = 6;
  const petalR = 0.052;
  const petalH = 0.040;
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * Math.PI * 2;
    const aMid = ((i + 0.5) / petals) * Math.PI * 2;

    const rInner = petalR * 0.68;
    const rOuter = petalR * 0.98;

    positions.push(Math.cos(a0) * rInner, stemH + petalH * 0.58, Math.sin(a0) * rInner);
    colors.push(0.62, 0.62, 0.62);

    positions.push(Math.cos(aMid) * rOuter, stemH + petalH, Math.sin(aMid) * rOuter);
    colors.push(1.0, 1.0, 1.0);

    const vIdx0 = baseVertex + 1 + i * 2;
    const vTip = baseVertex + 1 + i * 2 + 1;
    const vNext = baseVertex + 1 + ((i + 1) % petals) * 2;

    indices.push(baseVertex, vIdx0, vTip);
    indices.push(baseVertex, vTip, vNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aShade', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createMossyStoneBaseGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const warp =
      0.84 +
      0.16 * Math.sin(vx * 3.7 + vz * 2.9) +
      0.10 * Math.cos(vy * 4.3 - vx * 2.5);
    // Flattened natural river/meadow stone silhouette
    const yScale = vy > 0 ? 0.54 : 0.36;
    pos.setXYZ(i, vx * warp * 1.12, vy * warp * yScale, vz * warp * 0.96);
  }
  geo.computeVertexNormals();
  return geo;
}

function createAdaptiveUndulatingGroundGeometry() {
  // Single seamless 128x128 mesh non-linearly concentrated in the 0..55m meadow and stretching out to +/-1800m
  const segs = 128;
  const geo = new THREE.PlaneGeometry(2, 2, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const nz = pos.getZ(i);
    const sx = Math.sign(nx) * Math.pow(Math.abs(nx), 2.55) * 1800.0;
    const sz = Math.sign(nz) * Math.pow(Math.abs(nz), 2.55) * 1800.0;
    const y = getViolaTerrainHeight(sx, sz);
    pos.setXYZ(i, sx, y, sz);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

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

export function createViolaMeadow() {
  const group = new THREE.Group();
  const rand = mulberry32(773311);

  // Embedded CC0 PBR textures: dark mossy forest loam + lichen mossy stone
  const loamTex = loadEmbeddedTexture('violaLoam', { repeatX: 1, repeatY: 1, srgb: false });
  const mossStoneTex = loadEmbeddedTexture('mossStone', { repeatX: 1, repeatY: 1, srgb: false });

  // 1. Seamless Undulating Mossy Loam & Violet Undergrowth Terrain Plane
  const groundGeo = createAdaptiveUndulatingGroundGeometry();
  const groundUniforms = {
    uTime: { value: 0 },
    uLoamTex: { value: loamTex }
  };

  const groundMat = new THREE.ShaderMaterial({
    uniforms: groundUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform sampler2D uLoamTex;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      ${VIOLA_SKY_GLSL_COMMON}

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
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

      void main() {
        vec3 toPt = vWorldPos - cameraPosition;
        float dist = max(length(toPt), 0.001);
        float xzLen = length(toPt.xz);
        vec2 dirXZ = (xzLen > 0.001) ? (toPt.xz / xzLen) : vec2(0.0, -1.0);

        vec2 uv = vWorldPos.xz;

        // Dual-scale anti-tiling sample of real CC0 dark forest loam & undergrowth
        vec3 loamA = texture2D(uLoamTex, uv * 0.26).rgb;
        vec2 rotUv = vec2(uv.x * 0.78 - uv.y * 0.62, uv.x * 0.62 + uv.y * 0.78);
        vec3 loamB = texture2D(uLoamTex, rotUv * 0.095 + vec2(0.31, 0.67)).rgb;
        vec3 loamRaw = mix(loamA, loamB, 0.42);
        float loamLum = dot(loamRaw, vec3(0.299, 0.587, 0.114));
        float mossSprig = clamp((loamRaw.g - loamRaw.r * 0.85) * 3.5, 0.0, 1.0);

        float wave = noise(uv * 0.14 + vec2(uTime * 0.045, -uTime * 0.025));
        float stippleA = noise(uv * 3.1);
        float stippleB = noise(uv * 9.2);
        float blossomDots = smoothstep(0.58, 0.90, stippleB) * 0.48 + stippleA * 0.34;

        // Deep moist mossy loam undergrowth graded into Viola's twilight plum-indigo palette
        vec3 deepLoam = vec3(0.011, 0.008, 0.026) + vec3(0.028, 0.024, 0.068) * pow(max(loamLum, 0.001), 1.35);
        vec3 darkMoss = vec3(0.016, 0.024, 0.042);
        vec3 midViolet = vec3(0.048, 0.026, 0.125);
        vec3 amethystPatch = vec3(0.088, 0.042, 0.182);
        vec3 brightPetal = vec3(0.145, 0.092, 0.305);
        vec3 glintGold = vec3(0.98, 0.88, 0.66);

        vec3 soilBase = mix(deepLoam, darkMoss, mossSprig * 0.65);
        vec3 meadowTone = mix(midViolet, amethystPatch, noise(uv * 0.09 + 4.1));
        vec3 col = mix(soilBase, meadowTone, 0.32 + 0.52 * wave);
        col = mix(col, brightPetal, blossomDots * 0.78);

        // Gentle terrain contour shading catching champagne-ivory disk backlight (-Z, +Y)
        vec3 N = normalize(vNormalW);
        vec3 lightDir = normalize(vec3(0.0, 0.28, -1.0));
        float slopeLight = clamp(dot(N, lightDir) * 0.5 + 0.5, 0.0, 1.0);
        col *= 0.82 + 0.36 * slopeLight;
        col += vec3(0.24, 0.19, 0.32) * (slopeLight * slopeLight * slopeLight) * 0.14 * smoothstep(70.0, 4.0, dist);

        // Occasional distant golden dew/pollen sparkle dots across the meadow floor
        float sparkle = smoothstep(0.905, 0.985, noise(uv * 11.5 + wave * 2.0));
        col += glintGold * sparkle * 0.30 * smoothstep(140.0, 8.0, dist);

        // Seamless atmospheric horizon haze blend matching violaSky.js
        vec3 horizonMist = violaHorizonColor(dirXZ);
        float fogDist = clamp(1.0 - exp(-dist * 0.0082), 0.0, 1.0);
        vec3 midHaze = mix(vec3(0.105, 0.075, 0.215), horizonMist, smoothstep(0.28, 0.94, fogDist));
        col = mix(col, midHaze, fogDist);

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `
  });

  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  group.add(groundMesh);

  // 2. Small Dark Mossy Stones Peeking Naturally Among the Violet Blossoms
  const stoneCount = 84;
  const stoneData = [];
  let sAttempts = 0;
  while (stoneData.length < stoneCount && sAttempts < stoneCount * 12) {
    sAttempts++;
    const r = 1.65 + Math.pow(rand(), 1.25) * 28.0;
    const a = rand() * Math.PI * 2.0;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;

    // Keep astronaut feet & immediate camera foreground corridor cleanly clear
    if (Math.abs(x) < 1.15 && z > -0.8 && z < 4.8) continue;

    // Avoid overlapping existing stones
    let tooClose = false;
    for (let j = 0; j < stoneData.length; j++) {
      const dx = x - stoneData[j].x;
      const dz = z - stoneData[j].z;
      if (dx * dx + dz * dz < 1.1) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const sc = 0.14 + Math.pow(rand(), 1.6) * 0.24;
    stoneData.push({
      x,
      y: getViolaTerrainHeight(x, z),
      z,
      scale: sc,
      yaw: rand() * Math.PI * 2.0,
      tilt: (rand() - 0.5) * 0.24
    });
  }

  const stoneBaseGeo = createMossyStoneBaseGeometry();
  const stoneInstGeo = new THREE.InstancedBufferGeometry();
  stoneInstGeo.index = stoneBaseGeo.index;
  stoneInstGeo.attributes.position = stoneBaseGeo.attributes.position;
  stoneInstGeo.attributes.normal = stoneBaseGeo.attributes.normal;
  stoneInstGeo.attributes.uv = stoneBaseGeo.attributes.uv;

  const stoneOffsets = new Float32Array(stoneData.length * 3);
  const stoneMeta = new Float32Array(stoneData.length * 3);
  for (let i = 0; i < stoneData.length; i++) {
    const st = stoneData[i];
    stoneOffsets[i * 3 + 0] = st.x;
    stoneOffsets[i * 3 + 1] = st.y + st.scale * 0.14;
    stoneOffsets[i * 3 + 2] = st.z;
    stoneMeta[i * 3 + 0] = st.scale;
    stoneMeta[i * 3 + 1] = st.yaw;
    stoneMeta[i * 3 + 2] = st.tilt;
  }
  stoneInstGeo.instanceCount = stoneData.length;
  stoneInstGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(stoneOffsets, 3));
  stoneInstGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(stoneMeta, 3));
  stoneInstGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 40);

  const stoneMat = new THREE.ShaderMaterial({
    uniforms: {
      uStoneTex: { value: mossStoneTex }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec3 aMeta;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec2 vStoneUv;

      void main() {
        float sc = aMeta.x;
        float yaw = aMeta.y;
        float tilt = aMeta.z;

        float cy = cos(yaw);
        float sy = sin(yaw);
        float ct = cos(tilt);
        float st = sin(tilt);

        vec3 p = position * sc;
        // Subtle pitch tilt + yaw rotation
        vec3 pT = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);
        vec3 pR = vec3(pT.x * cy - pT.z * sy, pT.y, pT.x * sy + pT.z * cy);

        vec3 nT = vec3(normal.x, normal.y * ct - normal.z * st, normal.y * st + normal.z * ct);
        vec3 nR = vec3(nT.x * cy - nT.z * sy, nT.y, nT.x * sy + nT.z * cy);

        vec3 wp = pR + aOffset;
        vWorldPos = wp;
        vNormalW = normalize(nR);
        vStoneUv = position.xz * 1.15 + vec2(yaw * 0.15, sc);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uStoneTex;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec2 vStoneUv;

      ${VIOLA_SKY_GLSL_COMMON}

      void main() {
        vec3 toPt = vWorldPos - cameraPosition;
        float dist = max(length(toPt), 0.001);
        vec3 V = normalize(-toPt);
        vec3 N = normalize(vNormalW);
        vec3 lightDir = normalize(vec3(0.0, 0.28, -1.0));

        vec3 texRaw = texture2D(uStoneTex, vStoneUv).rgb;
        float lum = dot(texRaw, vec3(0.299, 0.587, 0.114));
        float mossMask = clamp((texRaw.g - texRaw.r * 0.92) * 4.2, 0.0, 1.0) * smoothstep(0.15, 0.85, N.y);

        // Dark volcanic-plum slate stone with velvety twilight moss on upper faces
        vec3 darkSlate = vec3(0.022, 0.018, 0.038) + vec3(0.048, 0.040, 0.075) * lum;
        vec3 twilightMoss = vec3(0.028, 0.044, 0.068) + vec3(0.042, 0.036, 0.088) * lum;
        vec3 baseCol = mix(darkSlate, twilightMoss, mossMask * 0.78);

        float ndl = clamp(dot(N, lightDir), 0.0, 1.0);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 0.001), 3.4);

        // Subtle champagne-ivory rim catchlight from the singularity arch
        vec3 col = baseCol * (0.68 + 0.52 * ndl);
        col += vec3(0.78, 0.70, 0.68) * fresnel * (0.14 + 0.16 * smoothstep(0.0, 0.8, N.y));

        float xzLen = length(toPt.xz);
        vec2 dirXZ = (xzLen > 0.001) ? (toPt.xz / xzLen) : vec2(0.0, -1.0);
        vec3 horizonMist = violaHorizonColor(dirXZ);
        float fogDist = clamp(1.0 - exp(-dist * 0.0082), 0.0, 1.0);
        vec3 midHaze = mix(vec3(0.105, 0.075, 0.215), horizonMist, smoothstep(0.28, 0.94, fogDist));
        col = mix(col, midHaze, fogDist);

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `
  });

  const stoneMesh = new THREE.Mesh(stoneInstGeo, stoneMat);
  stoneMesh.frustumCulled = false;
  group.add(stoneMesh);

  // 3. Instanced 3D Violet Flower Blossoms (~72,000 florets seated smoothly on the undulating terrain)
  const flowerCount = 72000;
  const flowerBase = createFlowerBlossomGeometry();
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = flowerBase.index;
  instGeo.attributes.position = flowerBase.attributes.position;
  instGeo.attributes.normal = flowerBase.attributes.normal;
  instGeo.attributes.aShade = flowerBase.attributes.aShade;

  const offsets = new Float32Array(flowerCount * 3);
  const props = new Float32Array(flowerCount * 4);

  let placed = 0;
  let attempts = 0;

  while (placed < flowerCount && attempts < flowerCount * 3) {
    attempts++;
    const u = rand();
    const radius = 0.44 + Math.pow(u, 1.5) * 46.0;
    const angle = rand() * Math.PI * 2.0;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (z > 22.0 && rand() < 0.45) continue;

    // Part blossoms cleanly around the core of each mossy stone so stones peek naturally through
    if (radius < 30.5) {
      let insideStone = false;
      for (let s = 0; s < stoneData.length; s++) {
        const st = stoneData[s];
        const dx = x - st.x;
        const dz = z - st.z;
        const rKeep = st.scale * 0.85;
        if (dx * dx + dz * dz < rKeep * rKeep) {
          insideStone = true;
          break;
        }
      }
      if (insideStone) continue;
    }

    const groundY = getViolaTerrainHeight(x, z);
    offsets[placed * 3 + 0] = x;
    offsets[placed * 3 + 1] = groundY - 0.014;
    offsets[placed * 3 + 2] = z;

    props[placed * 4 + 0] = 0.78 + rand() * 0.76;
    props[placed * 4 + 1] = rand() * Math.PI * 2.0;
    props[placed * 4 + 2] = rand();
    props[placed * 4 + 3] = rand() * Math.PI * 2.0;
    placed++;
  }

  instGeo.instanceCount = placed;
  instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  instGeo.setAttribute('aProp', new THREE.InstancedBufferAttribute(props, 4));
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 56);

  const flowerUniforms = {
    uTime: { value: 0 }
  };

  const flowerMat = new THREE.ShaderMaterial({
    uniforms: flowerUniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aProp;
      attribute vec3 aShade;

      uniform float uTime;

      varying float vShade;
      varying float vHue;
      varying float vPatch;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vShade = aShade.x;
        vHue = aProp.z;
        vPatch = 0.5 + 0.5 * sin(aOffset.x * 0.24 + 0.6) * cos(aOffset.z * 0.21 - 0.4);

        float scale = aProp.x;
        float yaw = aProp.y;
        float phase = aProp.w;

        float c = cos(yaw);
        float s = sin(yaw);
        vec3 local = position * scale;

        vec3 rot = vec3(
          local.x * c - local.z * s,
          local.y,
          local.x * s + local.z * c
        );

        vec3 nRot = vec3(
          normal.x * c - normal.z * s,
          normal.y,
          normal.x * s + normal.z * c
        );

        float heightNorm = clamp(local.y / 0.18, 0.0, 1.0);
        float gust = sin(uTime * 0.85 + aOffset.x * 0.18 - aOffset.z * 0.14) * 0.016;
        float wind = sin(uTime * 1.1 + aOffset.x * 0.35 + aOffset.z * 0.28 + phase) * 0.028
                   + cos(uTime * 1.9 - aOffset.x * 0.52) * 0.012 + gust;
        rot.x += wind * heightNorm;
        rot.z += wind * 0.55 * heightNorm;

        vec3 wp = rot + aOffset;
        vWorldPos = wp;
        vNormalW = normalize(nRot);

        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      varying float vShade;
      varying float vHue;
      varying float vPatch;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      ${VIOLA_SKY_GLSL_COMMON}

      void main() {
        vec3 toPt = vWorldPos - cameraPosition;
        float dist = max(length(toPt), 0.001);

        vec3 viewDir = normalize(-toPt);
        vec3 N = normalize(vNormalW);
        vec3 lightDir = normalize(vec3(0.0, 0.24, -1.0));

        // Rich multi-tone royal-violet, deep-amethyst, and twilight-lavender blossom palette
        vec3 stemCol = vec3(0.012, 0.008, 0.030);
        vec3 royalViolet = vec3(0.056, 0.028, 0.165);
        vec3 deepAmethyst = vec3(0.110, 0.044, 0.215);
        vec3 twilightIndigo = vec3(0.042, 0.032, 0.148);

        vec3 petalCore = mix(royalViolet, deepAmethyst, smoothstep(0.15, 0.85, vHue));
        petalCore = mix(petalCore, twilightIndigo, vPatch * 0.36);

        vec3 rimLavender = vec3(0.248, 0.175, 0.455);
        vec3 rimAmethyst = vec3(0.285, 0.145, 0.435);
        vec3 petalRim = mix(rimLavender, rimAmethyst, vHue * 0.65 + vPatch * 0.35);

        vec3 baseCol = mix(stemCol, petalCore, smoothstep(0.14, 0.62, vShade));
        baseCol = mix(baseCol, petalRim, smoothstep(0.62, 1.0, vShade));

        // Delicate champagne rim-light & translucent petal catchlight from the disk arch
        float ndv = abs(dot(N, viewDir));
        float fresnelBase = max(1.0 - clamp(ndv, 0.0, 1.0), 0.001);
        float fresnel = pow(fresnelBase, 2.6);
        float backSpec = pow(max(dot(reflect(-lightDir, N), viewDir), 0.001), 5.0);
        float sss = pow(max(dot(viewDir, -lightDir) * 0.5 + 0.5, 0.0001), 2.5) * 0.08;

        vec3 rimGlow = vec3(0.92, 0.83, 0.74) * (fresnel * 0.26 + backSpec * 0.16 + sss) * smoothstep(0.42, 1.0, vShade);
        vec3 col = baseCol + rimGlow;

        float xzLen = length(toPt.xz);
        vec2 dirXZ = (xzLen > 0.001) ? (toPt.xz / xzLen) : vec2(0.0, -1.0);
        vec3 horizonMist = violaHorizonColor(dirXZ);
        float fogDist = clamp(1.0 - exp(-dist * 0.0082), 0.0, 1.0);
        vec3 midHaze = mix(vec3(0.105, 0.075, 0.215), horizonMist, smoothstep(0.28, 0.94, fogDist));
        col = mix(col, midHaze, fogDist);

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `
  });

  const flowerMesh = new THREE.Mesh(instGeo, flowerMat);
  flowerMesh.frustumCulled = false;
  group.add(flowerMesh);

  // 4. Crisp Golden-White Dewdrop Sparkle Glints seated smoothly across the undulating violet carpet
  const sparkleCount = 5600;
  const sPos = new Float32Array(sparkleCount * 3);
  const sMeta = new Float32Array(sparkleCount * 3);

  for (let i = 0; i < sparkleCount; i++) {
    const r = 0.8 + Math.pow(rand(), 1.3) * 44.0;
    const a = rand() * Math.PI * 2.0;
    const sx = Math.cos(a) * r;
    const sz = Math.sin(a) * r;
    sPos[i * 3 + 0] = sx;
    sPos[i * 3 + 1] = getViolaTerrainHeight(sx, sz) + 0.155 + rand() * 0.13;
    sPos[i * 3 + 2] = sz;
    sMeta[i * 3 + 0] = 0.8 + rand() * 1.45;
    sMeta[i * 3 + 1] = rand() * Math.PI * 2.0;
    sMeta[i * 3 + 2] = rand(); // gold vs warm-ivory tint
  }

  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sparkleGeo.setAttribute('aMeta', new THREE.BufferAttribute(sMeta, 3));

  const sparkleUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) }
  };

  const sparkleMat = new THREE.ShaderMaterial({
    uniforms: sparkleUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vPulse;
      varying float vTint;

      void main() {
        vec3 pos = position;
        pos.x += sin(uTime * 0.9 + aMeta.y) * 0.035;
        pos.y += cos(uTime * 1.2 + aMeta.y) * 0.02;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(-mvPosition.z, 0.5);
        gl_PointSize = clamp((aMeta.x * 13.5 * uPixelRatio) / dist, 1.5, 7.8);

        float sWave = 0.5 + 0.5 * sin(uTime * 1.85 + aMeta.y * 5.0);
        float twinkle = 0.32 + 0.68 * (sWave * sWave);
        float distFade = smoothstep(44.0, 10.0, dist) * smoothstep(0.6, 1.6, dist);
        vPulse = twinkle * distFade;
        vTint = aMeta.z;

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vPulse;
      varying float vTint;

      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float soft = exp(-r2 * 22.0);
        float star = exp(-abs(d.x) * 18.0) * exp(-abs(d.y) * 5.5) + exp(-abs(d.y) * 18.0) * exp(-abs(d.x) * 5.5);
        float glow = soft + star * 0.16;
        vec3 goldDew = vec3(1.52, 1.28, 0.78);
        vec3 ivoryDew = vec3(1.38, 1.32, 1.18);
        vec3 col = mix(goldDew, ivoryDew, vTint) * glow * vPulse;
        gl_FragColor = vec4(col, clamp(glow * vPulse, 0.0, 1.0));
      }
    `
  });

  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  sparkles.frustumCulled = false;
  group.add(sparkles);

  return {
    group,
    update(elapsed, pixelRatio) {
      groundUniforms.uTime.value = elapsed;
      flowerUniforms.uTime.value = elapsed;
      sparkleUniforms.uTime.value = elapsed;
      sparkleUniforms.uPixelRatio.value = pixelRatio;
    }
  };
}
