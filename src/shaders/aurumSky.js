import * as THREE from 'three';
import { BLACK_HOLE_GLSL } from './blackHole.glsl.js';

// Exact Abyssus Pass 3 Interstellar Gargantua black hole model ported into Aurum's apocalyptic dusk sky:
// Complete circular obsidian shadow, razor-thin horizontal glowing accretion belt slicing straight across
// the middle equator, symmetric luminous upper & lower Einstein arches, and smooth analytic anti-aliased
// photon-sphere hairline — positioned cleanly above the golden horizon & ruined skyline!
export const AURUM_BH_AZIMUTH = -0.042;
export const AURUM_BH_ELEVATION = 0.155;

export function getAurumBHWorldDir() {
  return new THREE.Vector3(
    Math.sin(AURUM_BH_AZIMUTH) * Math.cos(AURUM_BH_ELEVATION),
    Math.sin(AURUM_BH_ELEVATION),
    -Math.cos(AURUM_BH_AZIMUTH) * Math.cos(AURUM_BH_ELEVATION)
  ).normalize();
}

export const AURUM_SKY_GLSL_COMMON = /* glsl */ `
  vec3 aurumHorizonColor(vec2 dirXZ) {
    float lenXZ = length(dirXZ);
    vec2 safeXZ = (lenXZ > 0.0001) ? (dirXZ / lenXZ) : vec2(0.0, -1.0);
    float az = atan(safeXZ.x, -safeXZ.y);

    float dLeft = (az + 0.18) / 0.28;
    float dCenter = (az + 0.04) / 0.48;
    float dRight = (az - 0.18) / 0.32;

    float leftPeak = exp(-(dLeft * dLeft));
    float centerGlow = exp(-(dCenter * dCenter));
    float rightTail = exp(-(dRight * dRight));

    vec3 base = vec3(0.024, 0.010, 0.004);
    vec3 amber = vec3(0.72, 0.34, 0.075);
    vec3 cream = vec3(1.24, 0.92, 0.50);

    vec3 col = base;
    col += amber * (0.16 + 0.56 * centerGlow) * 0.52;
    col += cream * leftPeak * 0.54;
    col += vec3(0.32, 0.14, 0.032) * rightTail * 0.22;
    return col;
  }
`;

export function createAurumSky() {
  const skyScene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(2, 2);
  const uniforms = {
    uTime: { value: 0 },
    uInvProj: { value: new THREE.Matrix4() },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamForward: { value: new THREE.Vector3(0, 0, -1) },
    uHorizonRs: { value: 17.8 },
    uStretchX: { value: 1.0 },
    uLensingBoost: { value: 1.0 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vNdc;
      void main() {
        vNdc = position.xy;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform mat4 uInvProj;
      uniform vec3 uCamRight;
      uniform vec3 uCamUp;
      uniform vec3 uCamForward;
      uniform float uHorizonRs;
      uniform float uStretchX;
      uniform float uLensingBoost;
      varying vec2 vNdc;

      ${AURUM_SKY_GLSL_COMMON}
      ${BLACK_HOLE_GLSL}

      vec3 evalAurumStars(vec3 deflectedDir, float skyEl) {
        vec3 stars = vec3(0.0);
        float az = atan(deflectedDir.x, -deflectedDir.z);
        float el = asin(clamp(deflectedDir.y, -1.0, 1.0));
        vec2 skyUv = vec2(az, el);

        // Delicate gravitationally lensed pinpoint stars
        for (int l = 0; l < 2; l++) {
          float scale = (l == 0) ? 230.0 : 120.0;
          vec2 uv = skyUv * scale + float(l) * 19.3;
          vec2 id = floor(uv);
          vec2 f = fract(uv) - 0.5;
          float h = bhHash21(id + 99.1 + float(l) * 31.7);
          float th = (l == 0) ? 0.960 : 0.976;
          if (h > th) {
            vec2 pos = (vec2(bhHash21(id + 1.3), bhHash21(id + 5.7)) - 0.5) * 0.52;
            vec2 d = f - pos;
            float pt = exp(-dot(d, d) * (l == 0 ? 270.0 : 200.0));
            float tw = 0.80 + 0.20 * sin(uTime * 1.3 + h * 80.0);
            float b = pow(max((h - th) / (1.0 - th), 0.0001), 1.45);
            stars += vec3(1.0, 0.91, 0.78) * pt * b * tw * (l == 0 ? 0.36 : 0.52);
          }
        }

        // Subtle slanted drift star trails in upper dark sky
        vec2 uv2 = skyUv * 38.0;
        uv2.x -= uTime * 0.006;
        uv2.y += uTime * 0.014;
        vec2 id2 = floor(uv2);
        vec2 f2 = fract(uv2) - 0.5;
        float h2 = bhHash21(id2 + 41.7);
        if (h2 > 0.972) {
          vec2 ang = normalize(vec2(0.42, -0.91));
          vec2 jitter = (vec2(bhHash21(id2 + 3.1), bhHash21(id2 + 7.9)) - 0.5) * 0.22;
          vec2 p = f2 - jitter;
          float along = dot(p, ang);
          float across = dot(p, vec2(-ang.y, ang.x));
          float len = 0.13 + 0.15 * bhHash21(id2 + 19.3);
          float line = exp(-(across * across) * 2100.0) * smoothstep(len, 0.0, abs(along));
          float edgeFade = smoothstep(0.48, 0.28, abs(f2.x)) * smoothstep(0.48, 0.28, abs(f2.y));
          float b = 0.38 + 0.62 * ((h2 - 0.972) / 0.028);
          stars += vec3(1.0, 0.90, 0.78) * line * edgeFade * b * 0.42;
        }

        return stars * smoothstep(0.03, 0.18, skyEl);
      }

      void main() {
        vec4 viewPos = uInvProj * vec4(vNdc, -1.0, 1.0);
        vec3 viewDir = normalize(viewPos.xyz / viewPos.w);
        vec3 dir = normalize(
          uCamRight * viewDir.x +
          uCamUp * viewDir.y +
          uCamForward * (-viewDir.z)
        );

        float el = asin(clamp(dir.y, -1.0, 1.0));
        // Apocalyptic dark umber-charcoal dusk sky deepening cleanly to starry night above
        vec3 skyBg = mix(vec3(0.022, 0.011, 0.005), vec3(0.004, 0.003, 0.004), smoothstep(0.02, 0.34, el));

        vec3 bhFwd = normalize(vec3(
          sin(${AURUM_BH_AZIMUTH.toFixed(4)}) * cos(${AURUM_BH_ELEVATION.toFixed(4)}),
          sin(${AURUM_BH_ELEVATION.toFixed(4)}),
          -cos(${AURUM_BH_AZIMUTH.toFixed(4)}) * cos(${AURUM_BH_ELEVATION.toFixed(4)})
        ));
        vec3 bhRight = normalize(cross(bhFwd, vec3(0.0, 1.0, 0.0)));
        vec3 bhUp = cross(bhRight, bhFwd);

        // Gentle Gargantua roll (-0.10 rad) matching Abyssus Pass 3 elegance
        float roll = -0.10;
        float cr = cos(roll);
        float sr = sin(roll);
        vec3 rAxis = bhRight * cr + bhUp * sr;
        vec3 uAxis = -bhRight * sr + bhUp * cr;

        // Crisp true-circular Gargantua projection (never stretched or bloated)
        vec3 dCam = normalize(vec3(
          dot(dir, rAxis),
          dot(dir, uAxis),
          dot(dir, bhFwd)
        ));

        // Exact Abyssus Pass 3 near-edge-on Gargantua camera basis (+Z -> -Z so LEFT approaches cleanly!)
        float inc = 0.095;
        float ci = cos(inc);
        float si = sin(inc);
        float distBH = clamp(uHorizonRs, 6.5, 42.0) * 1.48;
        vec3 startPos = vec3(0.0, distBH * si, distBH * ci);
        vec3 startDir = normalize(vec3(
          dCam.x,
          dCam.y * ci - dCam.z * si,
          -dCam.y * si - dCam.z * ci
        ));

        vec3 accumCol;
        float trans;
        bool swallowed;
        float minR;
        vec3 outVel;

        // Exact Abyssus Pass 3 Gargantua raymarch parameters (paletteMode = 2.0)
        traceBlackHole(
          startPos, startDir, uTime,
          2.68, 11.4, 1.15, 0.04, 1.28, 1.04, 0.048, uLensingBoost, 2.0,
          accumCol, trans, swallowed, minR, outVel
        );

        // Warm golden-amber/champagne apocalyptic dusk harmony for Aurum
        accumCol *= vec3(1.06, 0.94, 0.76);

        // Continuous analytic impact parameter bScreen -> butter-smooth anti-aliased obsidian shadow
        // and delicate luminous photon-sphere hairline (ZERO stair-stepping!)
        float bScreen = length(cross(startPos, startDir));
        float bCrit = 2.598 * sqrt(max(uLensingBoost, 0.25));
        float aaWidth = max(0.042, 0.046 * (distBH / 22.5));
        float shadowEscape = smoothstep(bCrit - aaWidth * 0.4, bCrit + aaWidth * 1.1, bScreen);

        vec3 dCamOut = vec3(
          outVel.x,
          outVel.y * ci - outVel.z * si,
          -outVel.y * si - outVel.z * ci
        );
        vec3 worldDeflected = normalize(
          rAxis * dCamOut.x +
          uAxis * dCamOut.y +
          bhFwd * dCamOut.z
        );

        // Subtle warm atmospheric dark-amber halo around Gargantua + lensed stars
        float radialGlow = exp(-(bScreen * bScreen) / 56.0);
        vec3 escapedSky = skyBg + vec3(0.026, 0.015, 0.007) * radialGlow + evalAurumStars(worldDeflected, el);
        vec3 bgCol = mix(vec3(0.003, 0.0018, 0.001), escapedSky, shadowEscape);

        // Delicate anti-aliased warm champagne-gold photon-sphere hairline hugging the circular shadow
        float phCenter = bCrit + 0.055;
        float phSigma = max(0.052, aaWidth * 1.28);
        float dPh = (bScreen - phCenter) / phSigma;
        float photonHairline = exp(-(dPh * dPh));
        float softHalo = exp(-pow(max(bScreen - phCenter, 0.0001) / 0.28, 1.4)) * smoothstep(bCrit - 0.03, bCrit + 0.06, bScreen);

        float rimOcc = trans * sqrt(max(trans, 0.0001));
        accumCol += vec3(2.02, 1.74, 1.26) * photonHairline * 0.62 * rimOcc;
        accumCol += vec3(0.96, 0.68, 0.36) * softHalo * 0.14 * rimOcc;

        float outerGlow = exp(-pow(max(bScreen - 3.6, 0.0001) / 4.2, 1.6)) * shadowEscape;
        vec3 col = accumCol + trans * bgCol + vec3(0.055, 0.034, 0.016) * outerGlow * trans;

        // Smooth apocalyptic amber dusk horizon matching aurumGround seamlessly (never muddies shadow/lower arch!)
        vec3 hz = aurumHorizonColor(dir.xz);
        float horizBloom = exp(-pow(max(el, 0.0001) / 0.034, 1.45));
        float dLine = el / 0.010;
        float horizLine = exp(-(dLine * dLine));

        col += hz * horizBloom * 0.24 * mix(0.10, 1.0, shadowEscape);
        col = mix(col, hz * 1.02, horizLine * 0.68);
        if (dir.y < 0.0) {
          col = mix(col, hz, smoothstep(0.0, -0.02, dir.y));
        }

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  skyScene.add(mesh);
  return { scene: skyScene, mesh, uniforms };
}
