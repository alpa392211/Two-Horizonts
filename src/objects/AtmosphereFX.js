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

// 3D curved leaf / petal geometry (organic tapered diamond with natural mid-rib arch)
function createCurvedLeafGeometry() {
  const positions = new Float32Array([
    // base stem tip
    0.0,   0.0,   -0.065,
    // left mid wing (slightly cupped up)
   -0.036, 0.012, -0.005,
    // center rib arch
    0.0,   0.004,  0.000,
    // right mid wing
    0.036, 0.012, -0.005,
    // upper left lobe
   -0.024, 0.008,  0.042,
    // upper right lobe
    0.024, 0.008,  0.042,
    // pointed apex (slightly curled down)
    0.0,  -0.008,  0.082
  ]);

  const uvs = new Float32Array([
    0.5, 0.0,
    0.0, 0.45,
    0.5, 0.48,
    1.0, 0.45,
    0.15, 0.78,
    0.85, 0.78,
    0.5, 1.0
  ]);

  const indices = [
    0, 1, 2,
    0, 2, 3,
    1, 4, 2,
    2, 5, 3,
    4, 6, 2,
    2, 6, 5
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Slender arched wind-streak ribbon geometry
function createWindRibbonGeometry() {
  const segs = 10;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = (t - 0.5) * 3.8;
    const yWave = Math.sin(t * Math.PI * 2.0) * 0.09;
    const zWave = Math.cos(t * Math.PI * 1.5) * 0.07;
    const halfW = 0.042 * Math.sin(t * Math.PI);

    positions.push(x, yWave - halfW, zWave);
    uvs.push(t, 0.0);
    positions.push(x, yWave + halfW, zWave);
    uvs.push(t, 1.0);
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 2;
    const r1 = (i + 1) * 2;
    indices.push(r0, r0 + 1, r1);
    indices.push(r0 + 1, r1 + 1, r1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Rich GPU-animated Atmosphere FX for Aurum & Viola:
 * - Swirling dirt & dust plumes skimming across streets and terrain
 * - Silky translucent wind-gust streaks whipping horizontally
 * - Instanced 3D tumbling dry leaves/ash (aurum) or twilight leaves/petals (viola)
 *
 * @param {'aurum' | 'viola'} mode
 */
export function createAtmosphereFX(mode = 'aurum') {
  const isAurum = mode === 'aurum';
  const group = new THREE.Group();
  const rand = mulberry32(isAurum ? 908172 : 341892);

  // =========================================================================
  // 1. SWIRLING DIRT & DUST PLUMES (tierra / ground haze puffs)
  // =========================================================================
  const dustCount = isAurum ? 175 : 110;
  const dustBase = new Float32Array(dustCount * 3);
  const dustMeta = new Float32Array(dustCount * 4);

  for (let i = 0; i < dustCount; i++) {
    if (isAurum) {
      dustBase[i * 3 + 0] = (rand() - 0.5) * 68.0;
      dustBase[i * 3 + 1] = 0.25 + Math.pow(rand(), 1.5) * 2.5;
      dustBase[i * 3 + 2] = -12.0 + rand() * 48.0;
      dustMeta[i * 4 + 0] = 2.6 + rand() * 4.2;     // puff size
      dustMeta[i * 4 + 1] = rand() * Math.PI * 2.0; // phase
      dustMeta[i * 4 + 2] = 0.6 + rand() * 0.9;     // drift speed
      dustMeta[i * 4 + 3] = rand();                 // warm dust vs smoky ash tint
    } else {
      const r = 2.4 + Math.pow(rand(), 0.9) * 26.0;
      const a = rand() * Math.PI * 2.0;
      dustBase[i * 3 + 0] = Math.cos(a) * r;
      dustBase[i * 3 + 1] = 0.20 + Math.pow(rand(), 1.6) * 1.85;
      dustBase[i * 3 + 2] = Math.sin(a) * r;
      dustMeta[i * 4 + 0] = 2.0 + rand() * 3.2;
      dustMeta[i * 4 + 1] = rand() * Math.PI * 2.0;
      dustMeta[i * 4 + 2] = 0.35 + rand() * 0.55;
      dustMeta[i * 4 + 3] = rand();
    }
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustBase, 3));
  dustGeo.setAttribute('aMeta', new THREE.BufferAttribute(dustMeta, 4));

  const dustUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2.0) },
    uSpanX: { value: isAurum ? 70.0 : 54.0 },
    uColorA: { value: isAurum ? new THREE.Color(0x8e572b) : new THREE.Color(0x563c88) },
    uColorB: { value: isAurum ? new THREE.Color(0xc88a4a) : new THREE.Color(0x9d84b8) },
    uOpacity: { value: isAurum ? 0.165 : 0.105 }
  };

  const dustMat = new THREE.ShaderMaterial({
    uniforms: dustUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSpanX;

      varying float vAlpha;
      varying float vPhase;
      varying float vTint;

      void main() {
        vec3 p = position;
        float size = aMeta.x;
        float phase = aMeta.y;
        float spd = aMeta.z;

        // Continuous cross-wind drift wrapping cleanly across the valley
        float halfSpan = uSpanX * 0.5;
        float drift = mod(p.x + halfSpan + uTime * (1.85 * spd), uSpanX) - halfSpan;
        p.x = drift;
        p.y += sin(uTime * 0.65 * spd + phase) * 0.28 + 0.12 * sin(drift * 0.18 + phase);
        p.z += cos(uTime * 0.45 * spd + phase * 1.4) * 0.65;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 0.5);
        gl_PointSize = clamp((size * 265.0 * uPixelRatio) / dist, 10.0, 145.0);

        float edgeX = smoothstep(halfSpan, halfSpan - 9.0, abs(drift));
        float nearFade = smoothstep(2.2, 6.8, dist);
        float farFade = smoothstep(68.0, 18.0, dist);
        float altFade = 1.0 - smoothstep(10.0, 22.0, cameraPosition.y);
        float billow = 0.65 + 0.35 * sin(uTime * 0.8 + phase * 2.1);

        vAlpha = edgeX * nearFade * farFade * altFade * billow;
        vPhase = phase + uTime * 0.18 * spd;
        vTint = aMeta.w;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;

      varying float vAlpha;
      varying float vPhase;
      varying float vTint;

      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;

        // Soft billowing cloud silhouette using rotated harmonic lobes
        float c = cos(vPhase);
        float s = sin(vPhase);
        vec2 rd = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
        float wisp = 0.72 + 0.28 * sin(rd.x * 11.0 + vPhase) * cos(rd.y * 9.5 - vPhase * 0.7);
        float radial = exp(-r2 * 13.5) * smoothstep(0.25, 0.04, r2);
        float a = radial * wisp * vAlpha * uOpacity;
        if (a < 0.003) discard;

        vec3 col = mix(uColorA, uColorB, vTint);
        gl_FragColor = vec4(col, a);
      }
    `
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  // =========================================================================
  // 2. SILKY VISIBLE WIND-GUST STREAKS (viento)
  // =========================================================================
  const streakCount = isAurum ? 52 : 36;
  const ribbonBase = createWindRibbonGeometry();
  const streakGeo = new THREE.InstancedBufferGeometry();
  streakGeo.index = ribbonBase.index;
  streakGeo.attributes.position = ribbonBase.attributes.position;
  streakGeo.attributes.uv = ribbonBase.attributes.uv;

  const sOffsets = new Float32Array(streakCount * 3);
  const sMeta = new Float32Array(streakCount * 4);

  for (let i = 0; i < streakCount; i++) {
    if (isAurum) {
      sOffsets[i * 3 + 0] = (rand() - 0.5) * 58.0;
      sOffsets[i * 3 + 1] = 0.55 + rand() * 4.4;
      sOffsets[i * 3 + 2] = -10.0 + rand() * 44.0;
    } else {
      sOffsets[i * 3 + 0] = (rand() - 0.5) * 34.0;
      sOffsets[i * 3 + 1] = 0.35 + rand() * 2.8;
      sOffsets[i * 3 + 2] = -14.0 + rand() * 26.0;
    }
    sMeta[i * 4 + 0] = 0.75 + rand() * 1.15;     // length scale
    sMeta[i * 4 + 1] = rand() * Math.PI * 2.0;   // phase
    sMeta[i * 4 + 2] = 0.75 + rand() * 0.85;     // gust speed
    sMeta[i * 4 + 3] = (rand() - 0.5) * 0.24;    // subtle yaw angle
  }

  streakGeo.instanceCount = streakCount;
  streakGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(sOffsets, 3));
  streakGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(sMeta, 4));
  streakGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 4), 60);

  const streakUniforms = {
    uTime: { value: 0 },
    uSpanX: { value: isAurum ? 62.0 : 38.0 },
    uStreakCol: { value: isAurum ? new THREE.Color(0xffc982) : new THREE.Color(0xdcc8ff) },
    uStrength: { value: isAurum ? 0.22 : 0.14 }
  };

  const streakMat = new THREE.ShaderMaterial({
    uniforms: streakUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uSpanX;

      varying vec2 vUv;
      varying float vFade;

      void main() {
        vUv = uv;
        float lenScale = aMeta.x;
        float phase = aMeta.y;
        float spd = aMeta.z;
        float yaw = aMeta.w;

        vec3 loc = position;
        loc.x *= lenScale;
        // Flowing ribbon undulation along wind trajectory
        loc.y += sin(uv.x * 6.2831 - uTime * 4.2 * spd + phase) * 0.085;
        loc.z += cos(uv.x * 4.5 - uTime * 3.1 * spd + phase) * 0.055;

        float cy = cos(yaw);
        float sy = sin(yaw);
        vec3 rot = vec3(loc.x * cy - loc.z * sy, loc.y, loc.x * sy + loc.z * cy);

        float halfSpan = uSpanX * 0.5;
        float windX = mod(aOffset.x + halfSpan + uTime * (6.2 * spd), uSpanX) - halfSpan;
        vec3 wp = rot + vec3(
          windX,
          aOffset.y + sin(uTime * 1.1 + phase) * 0.24,
          aOffset.z + cos(uTime * 0.7 + phase) * 0.45
        );

        float dist = length(wp - cameraPosition);
        float pulse = smoothstep(0.18, 0.85, 0.5 + 0.5 * sin(uTime * 1.35 * spd + phase * 1.7));
        float edgeX = smoothstep(halfSpan, halfSpan - 7.0, abs(windX));
        float distFade = smoothstep(2.0, 5.5, dist) * smoothstep(58.0, 16.0, dist);
        float altFade = 1.0 - smoothstep(10.0, 22.0, cameraPosition.y);

        vFade = pulse * edgeX * distFade * altFade;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uStreakCol;
      uniform float uStrength;

      varying vec2 vUv;
      varying float vFade;

      void main() {
        float along = sin(vUv.x * 3.14159);
        float across = sin(vUv.y * 3.14159);
        float core = (along * along) * (across * across);
        float a = core * vFade * uStrength;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uStreakCol * a, a);
      }
    `
  });

  const streakMesh = new THREE.Mesh(streakGeo, streakMat);
  streakMesh.frustumCulled = false;
  group.add(streakMesh);

  // =========================================================================
  // 3. INSTANCED 3D TUMBLING LEAVES & ASH / PETALS (hojas)
  // =========================================================================
  const leafCount = isAurum ? 1400 : 1100;
  const leafBase = createCurvedLeafGeometry();
  const leafGeo = new THREE.InstancedBufferGeometry();
  leafGeo.index = leafBase.index;
  leafGeo.attributes.position = leafBase.attributes.position;
  leafGeo.attributes.normal = leafBase.attributes.normal;
  leafGeo.attributes.uv = leafBase.attributes.uv;

  const lOffsets = new Float32Array(leafCount * 3);
  const lMeta = new Float32Array(leafCount * 4);

  for (let i = 0; i < leafCount; i++) {
    if (isAurum) {
      lOffsets[i * 3 + 0] = (rand() - 0.5) * 62.0;
      lOffsets[i * 3 + 1] = 0.25 + rand() * 5.8;
      lOffsets[i * 3 + 2] = -10.0 + rand() * 50.0;
    } else {
      const r = 1.2 + Math.pow(rand(), 0.85) * 26.0;
      const a = rand() * Math.PI * 2.0;
      lOffsets[i * 3 + 0] = Math.cos(a) * r;
      lOffsets[i * 3 + 1] = 0.20 + rand() * 4.2;
      lOffsets[i * 3 + 2] = Math.sin(a) * r;
    }
    lMeta[i * 4 + 0] = (isAurum ? 0.85 : 0.65) + rand() * 1.15; // scale
    lMeta[i * 4 + 1] = rand() * Math.PI * 2.0;                  // phase
    lMeta[i * 4 + 2] = 0.60 + rand() * 0.95;                    // tumble/wind speed
    lMeta[i * 4 + 3] = rand();                                  // color variant
  }

  leafGeo.instanceCount = leafCount;
  leafGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(lOffsets, 3));
  leafGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(lMeta, 4));
  leafGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.5, 8), 64);

  const leafUniforms = {
    uTime: { value: 0 },
    uSpanX: { value: isAurum ? 64.0 : 48.0 },
    uIsAurum: { value: isAurum ? 1.0 : 0.0 }
  };

  const leafMat = new THREE.ShaderMaterial({
    uniforms: leafUniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uSpanX;
      uniform float uIsAurum;

      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vTone;
      varying float vAlpha;

      void main() {
        float sc = aMeta.x;
        float phase = aMeta.y;
        float spd = aMeta.z;
        vTone = aMeta.w;

        // Multi-axis chaotic leaf flutter & spin
        float rx = uTime * (2.2 * spd) + phase * 1.7;
        float ry = uTime * (1.7 * spd) + phase * 2.3;
        float rz = uTime * (2.6 * spd) + phase * 1.1;

        float cx = cos(rx), sx = sin(rx);
        float cy = cos(ry), sy = sin(ry);
        float cz = cos(rz), sz = sin(rz);

        vec3 p = position * sc;
        // Rotate X -> Y -> Z
        vec3 p1 = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
        vec3 p2 = vec3(p1.x * cy + p1.z * sy, p1.y, -p1.x * sy + p1.z * cy);
        vec3 p3 = vec3(p2.x * cz - p2.y * sz, p2.x * sz + p2.y * cz, p2.z);

        vec3 n1 = vec3(normal.x, normal.y * cx - normal.z * sx, normal.y * sx + normal.z * cx);
        vec3 n2 = vec3(n1.x * cy + n1.z * sy, n1.y, -n1.x * sy + n1.z * cy);
        vec3 n3 = vec3(n2.x * cz - n2.y * sz, n2.x * sz + n2.y * cz, n2.z);

        float halfSpan = uSpanX * 0.5;
        float windSpeed = mix(1.35, 3.35, uIsAurum) * spd;
        float gust = sin(uTime * 0.9 + aOffset.z * 0.14 + phase) * 1.15;
        float wx = mod(aOffset.x + halfSpan + uTime * windSpeed + gust, uSpanX) - halfSpan;

        float maxH = mix(4.3, 6.0, uIsAurum);
        float fallRate = mix(-0.12, 0.24, uIsAurum) * spd; // aurum leaves tumble down/across, viola petals gently lift
        float wy = 0.22 + mod(aOffset.y - uTime * fallRate + sin(uTime * 1.4 * spd + phase) * 0.45, maxH);
        float wz = aOffset.z + cos(uTime * 0.85 * spd + phase * 1.5) * 1.1;

        vec3 wp = p3 + vec3(wx, wy, wz);
        vWorldPos = wp;
        vNormalW = normalize(n3);

        float dist = length(wp - cameraPosition);
        float nearFade = smoothstep(0.55, 1.55, dist);
        float farFade = smoothstep(56.0, 22.0, dist);
        float edgeX = smoothstep(halfSpan, halfSpan - 6.0, abs(wx));
        float altFade = 1.0 - smoothstep(9.0, 20.0, cameraPosition.y);

        vAlpha = nearFade * farFade * edgeX * altFade;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uIsAurum;

      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vTone;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.03) discard;
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 lightDir = normalize(mix(vec3(0.0, 0.26, -1.0), vec3(-0.30, 0.24, -0.92), uIsAurum));

        float lit = abs(dot(N, lightDir));
        float fresnel = pow(max(1.0 - abs(dot(N, V)), 0.001), 2.2);

        vec3 col;
        if (uIsAurum > 0.5) {
          // Dry autumn rust, scorched umber, amber-ochre leaves & glowing charred ash flecks
          vec3 darkAsh = vec3(0.035, 0.018, 0.008);
          vec3 russet = vec3(0.24, 0.085, 0.020);
          vec3 dryGold = vec3(0.46, 0.22, 0.055);
          col = mix(darkAsh, russet, smoothstep(0.10, 0.58, vTone));
          col = mix(col, dryGold, smoothstep(0.58, 0.96, vTone));
          col = col * (0.45 + 0.85 * lit) + vec3(0.95, 0.52, 0.16) * fresnel * 0.45;
          // Rare glowing ember-ash flake
          float ember = smoothstep(0.95, 0.995, vTone);
          col += vec3(1.55, 0.68, 0.16) * ember * 0.85;
        } else {
          // Royal-violet, twilight-lavender & luminous champagne-gold drifting petals/leaves
          vec3 deepViolet = vec3(0.16, 0.08, 0.36);
          vec3 lavender = vec3(0.38, 0.26, 0.68);
          vec3 champagne = vec3(0.92, 0.80, 0.62);
          col = mix(deepViolet, lavender, smoothstep(0.05, 0.62, vTone));
          col = mix(col, champagne, smoothstep(0.65, 0.96, vTone));
          col = col * (0.55 + 0.70 * lit) + vec3(0.96, 0.86, 0.76) * fresnel * 0.38;
        }

        gl_FragColor = vec4(max(col, 0.0), vAlpha);
      }
    `
  });

  const leafMesh = new THREE.Mesh(leafGeo, leafMat);
  leafMesh.frustumCulled = false;
  group.add(leafMesh);

  return {
    group,
    update(elapsed, camera, pixelRatio) {
      const pr = pixelRatio || Math.min(window.devicePixelRatio || 1, 2.0);
      dustUniforms.uTime.value = elapsed;
      dustUniforms.uPixelRatio.value = pr;
      streakUniforms.uTime.value = elapsed;
      leafUniforms.uTime.value = elapsed;
    }
  };
}
