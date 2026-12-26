import * as THREE from 'three';
import { getAurumShoreZ } from './aurumGround.js';

function createGrassBladeGeometry() {
  const positions = [];
  const uvs = [];
  const indices = [];

  const segments = 4;
  const baseWidth = 0.042;
  const bladeHeight = 0.36;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = t * bladeHeight;
    const halfW = baseWidth * (1.0 - Math.pow(t, 1.35)) * 0.5;
    const bendZ = t * t * 0.08;

    if (i === segments) {
      positions.push(0, y, bendZ);
      uvs.push(0.5, t);
    } else {
      positions.push(-halfW, y, bendZ);
      uvs.push(0.0, t);
      positions.push(halfW, y, bendZ);
      uvs.push(1.0, t);
    }
  }

  for (let i = 0; i < segments - 1; i++) {
    const r0 = i * 2;
    const r1 = (i + 1) * 2;
    indices.push(r0, r0 + 1, r1);
    indices.push(r0 + 1, r1 + 1, r1);
  }
  const topBase = (segments - 1) * 2;
  const tipIdx = segments * 2;
  indices.push(topBase, topBase + 1, tipIdx);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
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

export function createAurumGrass() {
  const group = new THREE.Group();
  const count = 48000;
  const baseGeo = createGrassBladeGeometry();

  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;

  const offsets = new Float32Array(count * 3);
  const scales = new Float32Array(count * 3);
  const yaws = new Float32Array(count);

  const rand = mulberry32(133742);
  let placed = 0;
  let attempts = 0;

  while (placed < count && attempts < count * 6) {
    attempts++;
    const rx = (rand() - 0.5) * 2.0;
    const x = rx * 52.0;
    const zBias = Math.pow(rand(), 0.78);
    const z = -4.2 + zBias * 60.0;

    // Respect organic curving shoreline so blades stop naturally at the damp pebble bank
    const shoreZ = getAurumShoreZ(x);
    if (z < shoreZ + 0.95) continue;

    // Keep farmstead apron directly under pickup truck & farmhouse clear
    const dTruck = Math.hypot((x + 0.8) / 3.25, (z + 3.6) / 1.85);
    const dHouse = Math.hypot((x - 9.2) / 5.4, (z + 3.8) / 2.4);
    if (dTruck < 1.0 || dHouse < 1.0) continue;

    // Gently clear the stepping-stone path leading out from the farmhouse porch steps
    // Path runs from (8.37, -2.47) to (6.2, +1.85)
    if (x > 5.4 && x < 9.2 && z > -2.8 && z < 2.3) {
      const tPath = Math.max(0, Math.min(1, (z + 2.47) / 4.32));
      const pathX = 8.37 - tPath * 2.15 + Math.sin(tPath * Math.PI) * 0.25;
      if (Math.abs(x - pathX) < 0.62 && rand() < 0.84) continue;
    }

    // Lightly thin grass along the compacted pickup tire ruts in the farmyard
    if (x > -2.6 && x < 12.5 && z < 2.2) {
      const curveT = Math.max(0, Math.min(1, (x - 1.2) / 10.3));
      const smoothT = curveT * curveT * (3 - 2 * curveT);
      const trackZ = -4.0 + smoothT * 4.4 + Math.sin(smoothT * Math.PI) * 0.55;
      const dWheel = Math.min(Math.abs(z - (trackZ + 0.72)), Math.abs(z - (trackZ - 0.72)));
      if (dWheel < 0.24 && rand() < 0.78) continue;
    }

    offsets[placed * 3 + 0] = x;
    offsets[placed * 3 + 1] = 0.0;
    offsets[placed * 3 + 2] = z;

    // Slightly shorter grass right near the damp shoreline & yard edge, fuller in foreground meadow
    const shoreFactor = Math.min(1.0, Math.max(0.45, (z - shoreZ - 0.7) / 2.6));
    const heightScale = (0.65 + rand() * 0.82) * shoreFactor;
    const widthScale = 0.80 + rand() * 0.55;
    const phase = rand() * Math.PI * 2.0;

    scales[placed * 3 + 0] = widthScale;
    scales[placed * 3 + 1] = heightScale;
    scales[placed * 3 + 2] = phase;
    yaws[placed] = rand() * Math.PI * 2.0;
    placed++;
  }

  instGeo.instanceCount = placed;
  instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 3));
  instGeo.setAttribute('aYaw', new THREE.InstancedBufferAttribute(yaws, 1));
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 22), 78);

  const uniforms = {
    uTime: { value: 0 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec3 aScale;
      attribute float aYaw;

      uniform float uTime;

      varying float vHeight;
      varying float vTipGlow;
      varying float vTone;
      varying vec3 vWorldPos;

      void main() {
        vHeight = uv.y;
        vTone = 0.5 + 0.5 * sin(aScale.z * 3.1 + aOffset.x * 0.19);

        float c = cos(aYaw);
        float s = sin(aYaw);

        vec3 local = position;
        local.x *= aScale.x;
        local.y *= aScale.y;

        vec3 rotated = vec3(
          local.x * c - local.z * s,
          local.y,
          local.x * s + local.z * c
        );

        float gustWave = sin(uTime * 0.95 + aOffset.x * 0.14 - aOffset.z * 0.09);
        float gustA = sin(uTime * 1.25 + aOffset.x * 0.24 + aOffset.z * 0.17 + aScale.z);
        float gustB = cos(uTime * 2.3 - aOffset.x * 0.45 + aOffset.z * 0.33);
        float sway = (gustA * 0.11 + gustB * 0.045 + gustWave * 0.055) * (uv.y * uv.y);

        rotated.x += sway;
        rotated.z += sway * 0.42;

        vec3 worldPos = rotated + aOffset;
        vWorldPos = worldPos;
        vTipGlow = smoothstep(0.25, 1.0, uv.y) * (0.65 + 0.35 * sin(aScale.z));

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      varying float vHeight;
      varying float vTipGlow;
      varying float vTone;
      varying vec3 vWorldPos;

      void main() {
        // Dark velvet umber meadow with warm backlit amber & subtle dry-straw tips
        vec3 rootCol = vec3(0.006, 0.002, 0.0005);
        vec3 midCol = mix(vec3(0.026, 0.010, 0.0018), vec3(0.038, 0.014, 0.0028), vTone);
        vec3 tipCol = mix(vec3(0.108, 0.046, 0.0085), vec3(0.142, 0.064, 0.013), vTone);
        vec3 sunRim = vec3(0.32, 0.142, 0.030);

        float dAz = (vWorldPos.x + 1.5) / 18.0;
        float azBoost = exp(-(dAz * dAz));
        vec3 col = mix(rootCol, midCol, smoothstep(0.08, 0.62, vHeight));
        col = mix(col, tipCol, smoothstep(0.50, 0.96, vHeight));
        float hPow = vHeight * vHeight;
        col += sunRim * hPow * (0.20 + 0.40 * azBoost) * vTipGlow;

        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float distFade = smoothstep(64.0, 22.0, dist);
        float altFade = 1.0 - smoothstep(4.2, 10.5, cameraPosition.y);
        float alpha = distFade * altFade;
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(max(col, 0.0), alpha);
      }
    `
  });

  const grassMesh = new THREE.Mesh(instGeo, material);
  grassMesh.frustumCulled = false;
  group.add(grassMesh);

  // Subtle golden ground dew / drifting amber ember glints across the meadow (matches close-up video)
  const glintCount = 2000;
  const gPos = new Float32Array(glintCount * 3);
  const gMeta = new Float32Array(glintCount * 2);
  for (let i = 0; i < glintCount; i++) {
    gPos[i * 3 + 0] = (rand() - 0.5) * 76.0;
    gPos[i * 3 + 1] = 0.08 + rand() * 0.48;
    gPos[i * 3 + 2] = -2.2 + Math.pow(rand(), 0.72) * 52.0;
    gMeta[i * 2 + 0] = 0.7 + rand() * 1.4;
    gMeta[i * 2 + 1] = rand() * Math.PI * 2.0;
  }
  const glintGeo = new THREE.BufferGeometry();
  glintGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  glintGeo.setAttribute('aMeta', new THREE.BufferAttribute(gMeta, 2));

  const glintUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2.0) }
  };

  const glintMat = new THREE.ShaderMaterial({
    uniforms: glintUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vPulse;

      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.7 + aMeta.y) * 0.06;
        p.y += cos(uTime * 0.9 + aMeta.y) * 0.03;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 0.5);
        gl_PointSize = clamp((aMeta.x * 11.0 * uPixelRatio) / dist, 1.2, 5.5);
        float w = 0.5 + 0.5 * sin(uTime * 1.6 + aMeta.y * 4.3);
        float fade = smoothstep(54.0, 12.0, dist) * (1.0 - smoothstep(4.0, 9.5, cameraPosition.y));
        vPulse = (0.28 + 0.72 * w * w) * fade;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vPulse;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float soft = exp(-r2 * 24.0);
        gl_FragColor = vec4(vec3(1.45, 0.95, 0.42) * soft * vPulse, soft * vPulse);
      }
    `
  });

  const glints = new THREE.Points(glintGeo, glintMat);
  glints.frustumCulled = false;
  group.add(glints);

  return { mesh: group, uniforms, glintUniforms };
}
