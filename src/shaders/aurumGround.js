import * as THREE from 'three';
import { AURUM_SKY_GLSL_COMMON } from './aurumSky.js';
import { loadEmbeddedTexture } from '../textures/embeddedTextures.js';

// Shared cracked coastal highway centerline (matches GLSL aurumRoadCenterZ exactly)
export function getAurumRoadCenterZ(x) {
  const t = Math.max(0, Math.min(1, (x - 1.5) / 14.0));
  const s = t * t * (3 - 2 * t);
  return -3.6 + s * 5.2 + Math.sin(x * 0.065) * 0.55;
}

// Shared shoreline curve helper (matches GLSL aurumShoreZ exactly):
// Central golden bay laps right behind pickup truck & farmhouse, while flanking ruined towns sit on solid land.
export function getAurumShoreZ(x) {
  const bayD = (x - 3.2) / 11.5;
  const bayInlet = Math.exp(-(bayD * bayD));
  const wobble =
    Math.sin(x * 0.17 + 0.4) * 0.52 +
    Math.cos(x * 0.39 - 1.1) * 0.24 +
    Math.sin(x * 0.83 + 2.3) * 0.10;
  return -15.4 + bayInlet * 9.8 + wobble;
}

export function createAurumGround() {
  const geometry = new THREE.PlaneGeometry(3600, 3600, 1, 1);
  geometry.rotateX(-Math.PI / 2);

  const soilTex = loadEmbeddedTexture('aurumSoil', { repeatX: 1, repeatY: 1, srgb: false });
  const soilNormalTex = loadEmbeddedTexture('aurumSoilNormal', { repeatX: 1, repeatY: 1, srgb: false });
  const shoreTex = loadEmbeddedTexture('aurumShore', { repeatX: 1, repeatY: 1, srgb: false });
  const waterRippleTex = loadEmbeddedTexture('waterRipple', { repeatX: 1, repeatY: 1, srgb: false });

  const uniforms = {
    uTime: { value: 0 },
    uHousePos: { value: new THREE.Vector3(9.2, 0.0, -4.8) },
    uTruckPos: { value: new THREE.Vector3(-0.8, 0.0, -4.0) },
    uSoilTex: { value: soilTex },
    uSoilNormalTex: { value: soilNormalTex },
    uShoreTex: { value: shoreTex },
    uWaterRippleTex: { value: waterRippleTex }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uHousePos;
      uniform vec3 uTruckPos;
      uniform sampler2D uSoilTex;
      uniform sampler2D uSoilNormalTex;
      uniform sampler2D uShoreTex;
      uniform sampler2D uWaterRippleTex;
      varying vec3 vWorldPos;

      ${AURUM_SKY_GLSL_COMMON}

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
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

      // Cracked coastal highway centerline matching JS getAurumRoadCenterZ
      float aurumRoadCenterZ(float x) {
        float s = smoothstep(1.5, 15.5, x);
        return -3.6 + s * 5.2 + sin(x * 0.065) * 0.55;
      }

      // Golden bay shoreline matching JS getAurumShoreZ
      float aurumShoreZ(float x) {
        float d = (x - 3.2) / 11.5;
        float bayInlet = exp(-(d * d));
        float wobble =
          sin(x * 0.17 + 0.4) * 0.52 +
          cos(x * 0.39 - 1.1) * 0.24 +
          sin(x * 0.83 + 2.3) * 0.10;
        return -15.4 + bayInlet * 9.8 + wobble;
      }

      // Dual-scale anti-tiling sample helper
      vec3 sampleMultiScale(sampler2D tex, vec2 uv, float scaleA, float scaleB) {
        vec3 a = texture2D(tex, uv * scaleA).rgb;
        vec2 rotUv = vec2(uv.x * 0.80 - uv.y * 0.60, uv.x * 0.60 + uv.y * 0.80);
        vec3 b = texture2D(tex, rotUv * scaleB + vec2(0.37, 0.71)).rgb;
        return mix(a, b, 0.44);
      }

      // Smooth tire-rut track leading from farmyard apron up under the pickup truck wheels
      vec2 evalTireRuts(vec2 uv) {
        float curveT = smoothstep(1.2, 11.5, uv.x);
        float trackCenterZ = -4.0 + curveT * 4.4 + sin(curveT * 3.14159) * 0.55;
        float dz = uv.y - trackCenterZ;

        float dLeft = abs(dz - 0.72);
        float dRight = abs(dz + 0.72);
        float dWheel = min(dLeft, dRight);

        float rW = dWheel / 0.19;
        float bW = (dWheel - 0.24) / 0.13;
        float rutGroove = exp(-(rW * rW));
        float bermRidge = exp(-(bW * bW));

        float xMask = smoothstep(-3.0, -1.6, uv.x) * (1.0 - smoothstep(10.5, 16.5, uv.x));
        float breakUp = 0.72 + 0.28 * noise(uv * 1.4);
        return vec2(rutGroove, bermRidge) * xMask * breakUp;
      }

      void main() {
        vec3 toPoint = vWorldPos - cameraPosition;
        float dist = max(length(toPoint), 0.001);
        vec3 viewDir = toPoint / dist;
        vec3 V = -viewDir;

        float xzLen = length(toPoint.xz);
        vec2 dirXZ = (xzLen > 0.001) ? (toPoint.xz / xzLen) : vec2(0.0, -1.0);
        vec3 horizonGlow = aurumHorizonColor(dirXZ);

        vec2 uv = vWorldPos.xz;
        float shoreZ = aurumShoreZ(uv.x);
        // shoreDist > 0 on land (+Z), < 0 in golden lake (-Z)
        float shoreDist = uv.y - shoreZ;

        // Smooth shoreline transition: land -> wet mud/pebbles -> golden lake
        float seaMask = 1.0 - smoothstep(-0.35, 0.95, shoreDist);
        float altSea = smoothstep(8.0, 18.0, cameraPosition.y);
        seaMask = max(seaMask, altSea * 0.55);

        // --- 1. REAL CC0 SOIL + PEBBLE SHORE + MICRO NORMAL PERTURBATION ---
        vec3 soilRaw = sampleMultiScale(uSoilTex, uv, 0.22, 0.075);
        vec3 shoreRaw = sampleMultiScale(uShoreTex, uv, 0.28, 0.095);
        vec3 nMapA = texture2D(uSoilNormalTex, uv * 0.34).xyz * 2.0 - 1.0;
        vec3 nMapB = texture2D(uSoilNormalTex, uv * 0.11 + vec2(0.41, 0.19)).xyz * 2.0 - 1.0;
        vec2 nXY = (nMapA.xy * 0.65 + nMapB.xy * 0.35);

        float macroNoise = noise(uv * 0.42);
        float microNoise = noise(uv * 2.6);
        float nEps = 0.12;
        float pGradX = (noise((uv + vec2(nEps, 0.0)) * 1.35) - noise((uv - vec2(nEps, 0.0)) * 1.35));
        float pGradZ = (noise((uv + vec2(0.0, nEps)) * 1.35) - noise((uv - vec2(0.0, nEps)) * 1.35));

        vec2 ruts = evalTireRuts(uv);
        float rutFade = smoothstep(-0.2, 1.4, shoreDist);
        ruts *= rutFade;

        vec3 soilNormal = normalize(vec3(
          nXY.x * 0.58 + pGradX * 0.35,
          1.0,
          nXY.y * 0.58 + pGradZ * 0.35 + (ruts.y - ruts.x) * 0.45
        ));

        vec3 soilLin = pow(max(soilRaw, vec3(0.001)), vec3(1.85));
        vec3 shoreLin = pow(max(shoreRaw, vec3(0.001)), vec3(1.90));

        float pebbleZone = smoothstep(3.4, 0.2, shoreDist) * smoothstep(-0.6, 0.35, shoreDist);
        float wetness = smoothstep(1.9, -0.1, shoreDist) * smoothstep(-0.8, 0.15, shoreDist);
        float rutDamp = ruts.x * 0.55;

        vec3 earthTex = mix(soilLin, shoreLin, pebbleZone * 0.72);
        vec3 drySoilCol = earthTex * vec3(0.185, 0.088, 0.028) + vec3(0.010, 0.0038, 0.0010);
        drySoilCol *= (0.76 + 0.48 * macroNoise) * (0.86 + 0.28 * microNoise);
        drySoilCol *= (1.0 - ruts.x * 0.44 + ruts.y * 0.14);
        vec3 wetMudCol = drySoilCol * vec3(0.42, 0.36, 0.30);
        vec3 landCol = mix(drySoilCol, wetMudCol, clamp(wetness * 0.85 + rutDamp * 0.35, 0.0, 0.9));

        // --- 1B. WEATHERED CRACKED ASPHALT ROAD BLENDED THROUGH TOWN & FARMSTEAD ---
        float roadZ = aurumRoadCenterZ(uv.x);
        float roadDist = abs(uv.y - roadZ);
        float edgeBreak = (noise(uv * 0.65) - 0.5) * 0.58 + (noise(uv * 2.2) - 0.5) * 0.22;
        float roadMask = (1.0 - smoothstep(1.85, 2.55, roadDist + edgeBreak))
                       * smoothstep(0.4, 1.8, shoreDist)
                       * (1.0 - smoothstep(42.0, 56.0, abs(uv.x)));

        // Potholes & shattered asphalt patches revealing dark dirt beneath
        float pothole = smoothstep(0.68, 0.84, noise(uv * 0.58 + vec2(3.1, 7.4)))
                      * smoothstep(0.35, 0.75, noise(uv * 1.9));
        float asphaltMask = roadMask * (1.0 - pothole * 0.88);

        // Deep jagged spiderweb road cracks
        float crackFieldA = abs(noise(uv * 1.85 + nXY * 0.4) - 0.5);
        float crackFieldB = abs(noise(uv * 4.3 - vec2(uv.y * 0.6, uv.x * 0.4)) - 0.5);
        float crackLine = smoothstep(0.032, 0.006, crackFieldA) * 0.85
                        + smoothstep(0.024, 0.004, crackFieldB) * 0.55;
        crackLine = clamp(crackLine, 0.0, 1.0);

        // Dark weathered aggregate asphalt color + dusty shoulder encroachment
        vec3 asphaltBase = mix(vec3(0.024, 0.017, 0.013), vec3(0.056, 0.038, 0.026), shoreLin.r);
        asphaltBase *= (0.78 + 0.40 * microNoise);
        // Darken deep cracks & lift dust inside crevices
        asphaltBase = mix(asphaltBase, vec3(0.006, 0.003, 0.0015), crackLine * 0.85);

        // Faded chipped double-yellow center line & dusty white edge stripe
        float centerStripe = smoothstep(0.16, 0.09, abs(roadDist - 0.09));
        float dashBreak = smoothstep(0.36, 0.68, noise(vec2(uv.x * 0.72, uv.y * 1.5)));
        float yellowWear = centerStripe * dashBreak * (1.0 - crackLine * 0.8);
        asphaltBase = mix(asphaltBase, vec3(0.26, 0.145, 0.025), yellowWear * 0.68);

        float edgeStripe = smoothstep(0.11, 0.05, abs(roadDist - 1.78))
                         * smoothstep(0.42, 0.75, noise(uv * 0.85));
        asphaltBase = mix(asphaltBase, vec3(0.16, 0.12, 0.085), edgeStripe * 0.42);

        // Blend dusty shoulder drift along road margins
        float shoulderDust = smoothstep(1.15, 2.35, roadDist) * (0.45 + 0.55 * macroNoise);
        asphaltBase = mix(asphaltBase, drySoilCol * 1.12, shoulderDust * 0.55);

        // Combine soil & weathered cracked asphalt
        landCol = mix(landCol, asphaltBase, asphaltMask);
        vec3 landNormal = normalize(mix(soilNormal, normalize(vec3(nXY.x * 0.25, 1.0, nXY.y * 0.25)), asphaltMask * 0.65));

        // Relativistic warm golden backlighting across soil & cracked road micro-relief
        vec3 bhLightDir = normalize(vec3(-0.34, 0.24, -0.91));
        float ndl = clamp(dot(landNormal, bhLightDir), 0.0, 1.0);
        vec3 H_land = normalize(bhLightDir + V);
        float ndhLand = clamp(dot(landNormal, H_land), 0.0, 1.0);
        float landFres = pow(max(1.0 - clamp(dot(landNormal, V), 0.0, 1.0), 0.001), 3.6);

        landCol += horizonGlow * (0.042 + 0.090 * ndl) * smoothstep(28.0, -4.0, uv.y);
        float wetSpec = pow(max(ndhLand, 0.0001), 28.0) * 0.65 + landFres * 0.38;
        float asphaltSheen = asphaltMask * (0.14 * landFres + 0.18 * pow(max(ndhLand, 0.0001), 16.0));
        landCol += horizonGlow * (wetSpec * (wetness * 0.68 + rutDamp * 0.22) + asphaltSheen);

        // --- 2. CRISP MULTI-OCTAVE ANIMATED GOLDEN LAKE WATER RIPPLES ---
        vec2 wUv1 = vec2(uv.x * 0.055 + uTime * 0.015, uv.y * 0.14 - uTime * 0.011);
        vec2 wUv2 = vec2(uv.x * 0.16 - uTime * 0.021, uv.y * 0.42 + uTime * 0.018);
        vec2 wUv3 = vec2(uv.x * 0.38 + uTime * 0.029, uv.y * 0.96 - uTime * 0.024);

        vec3 wNor1 = texture2D(uWaterRippleTex, wUv1).xyz * 2.0 - 1.0;
        vec3 wNor2 = texture2D(uWaterRippleTex, wUv2).xyz * 2.0 - 1.0;
        vec3 wNor3 = texture2D(uWaterRippleTex, wUv3).xyz * 2.0 - 1.0;

        float swellA = noise(vec2(uv.x * 0.12 + uTime * 0.022, uv.y * 0.85 - uTime * 0.018));
        float swellB = noise(vec2(uv.x * 0.36 - uTime * 0.020 + swellA * 0.8, uv.y * 2.4 + swellA * 1.1));
        float swellC = noise(vec2(uv.x * 0.95 + uTime * 0.032, uv.y * 5.2 - uTime * 0.026));
        float farBandWeight = smoothstep(8.0, 38.0, dist);
        float wavePhase = uv.y * 4.4 + swellA * 4.8 + swellB * 2.4 - uTime * 0.32;
        float waveSlopeZ = cos(wavePhase) * (0.045 + 0.085 * farBandWeight)
                         + (swellB - 0.5) * 0.13
                         + (swellC - 0.5) * 0.07;

        float rippleDetail = smoothstep(380.0, 14.0, dist);
        vec2 ripGrad = (wNor1.xy * 0.40 + wNor2.xy * 0.36 + wNor3.xy * 0.24 * rippleDetail);

        vec3 waterN = normalize(vec3(
          ripGrad.x * 0.22 + (swellB - 0.5) * 0.06,
          1.0,
          ripGrad.y * 0.26 + waveSlopeZ * (0.42 + 0.58 * rippleDetail)
        ));

        vec3 reflDir = reflect(viewDir, waterN);
        float reflXZLen = length(reflDir.xz);
        vec2 reflXZ = (reflXZLen > 0.001) ? (reflDir.xz / reflXZLen) : dirXZ;
        vec3 reflGlow = aurumHorizonColor(reflXZ);

        float ndvWater = clamp(dot(waterN, V), 0.0, 1.0);
        float fresnelWater = 0.06 + 0.94 * pow(max(1.0 - ndvWater, 0.001), 3.4);

        float az = atan(dirXZ.x, -dirXZ.y);
        float dSpec = (az + 0.17) / 0.34;
        float specPath = exp(-(dSpec * dSpec));

        float organicRipple = (swellB - 0.5) * 0.65 + (swellC - 0.5) * 0.35 + ripGrad.y * 0.55;
        float waveBand = sin(wavePhase) * (0.20 + 0.28 * farBandWeight);
        float sheen = smoothstep(-0.32, 0.82, waveBand + organicRipple);

        vec3 H_water = normalize(normalize(vec3(-0.22, 0.14, -0.96)) + V);
        float glitter = pow(max(dot(waterN, H_water), 0.0001), 64.0) * (0.55 + 0.45 * rippleDetail);

        vec3 seaDark = vec3(0.036, 0.013, 0.0025);
        vec3 seaCol = mix(seaDark, vec3(0.26, 0.105, 0.019), 0.36 * specPath + 0.24 * sheen);
        seaCol += reflGlow * (0.28 + 0.74 * sheen) * (0.34 + 0.66 * fresnelWater) * (0.40 + 0.72 * specPath);
        seaCol += vec3(1.55, 1.12, 0.52) * glitter * (0.45 + 0.95 * specPath);

        float lapWave = sin(uv.x * 1.4 + uTime * 1.35 + swellA * 4.0) * 0.08;
        float eD = (shoreDist + lapWave) / 0.22;
        float waterEdge = exp(-(eD * eD)) * (1.0 - altSea);
        seaCol += horizonGlow * waterEdge * 0.18;

        vec3 groundCol = mix(landCol, seaCol, seaMask);

        // Dark ground contact shadows under pickup truck & farmhouse (complements real PCFSoftShadowMap!)
        vec2 dTruck = (uv - uTruckPos.xz) / vec2(2.7, 1.1);
        groundCol *= 1.0 - 0.65 * exp(-dot(dTruck, dTruck) * 1.45);

        vec2 dHouse = (uv - uHousePos.xz) / vec2(4.5, 2.7);
        groundCol *= 1.0 - 0.58 * exp(-dot(dHouse, dHouse) * 1.12);

        // Warm amber light spill on the farmyard & stepping stones in front of the farmhouse porch
        vec2 apron = (uv - (uHousePos.xz + vec2(-0.6, 2.5))) / vec2(3.9, 1.9);
        groundCol += vec3(0.94, 0.46, 0.13) * exp(-dot(apron, apron) * 1.25) * 0.34;

        // Seamless distance blend into exact sky horizon color (100% matched to aurumSky.js)
        float hb = clamp(pow(max(1.0 - exp(-dist * 0.0052), 0.0001), 0.9), 0.0, 1.0);
        vec3 finalCol = mix(groundCol, horizonGlow * 1.02, hb);

        gl_FragColor = vec4(max(finalCol, 0.0), 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0;
  return { mesh, uniforms };
}
