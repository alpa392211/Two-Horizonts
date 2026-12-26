import * as THREE from 'three';
import { BLACK_HOLE_GLSL } from './blackHole.glsl.js';

// Exact Abyssus Pass 3 Interstellar Gargantua black hole model ported into Viola's twilight plum-violet sky:
// Complete circular obsidian shadow, razor-thin horizontal glowing accretion belt slicing straight across
// the middle equator, symmetric luminous upper & lower Einstein arches, and smooth analytic anti-aliased
// photon-sphere hairline — positioned cleanly above the violet meadow horizon so 100% of Gargantua is visible!
export const VIOLA_BH_ELEVATION = 0.125;

export function getViolaBHWorldDir() {
  return new THREE.Vector3(0, Math.sin(VIOLA_BH_ELEVATION), -Math.cos(VIOLA_BH_ELEVATION)).normalize();
}

// Balanced twilight plum-champagne horizon mist matching violaMeadow.js seamlessly (zero white washout!)
export const VIOLA_SKY_GLSL_COMMON = /* glsl */ `
  vec3 violaHorizonColor(vec2 dirXZ) {
    float lenXZ = length(dirXZ);
    vec2 safeXZ = (lenXZ > 0.0001) ? (dirXZ / lenXZ) : vec2(0.0, -1.0);
    float az = atan(safeXZ.x, -safeXZ.y);
    float dAz = az / 0.62;
    float centerBoost = exp(-(dAz * dAz));
    vec3 mistBase = vec3(0.20, 0.16, 0.28);
    vec3 creamGlow = vec3(0.68, 0.60, 0.58);
    return mix(mistBase, creamGlow, 0.34 + 0.66 * centerBoost);
  }
`;

export function createViolaSky() {
  const skyScene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(2, 2);
  const uniforms = {
    uTime: { value: 0 },
    uInvProj: { value: new THREE.Matrix4() },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamForward: { value: new THREE.Vector3(0, 0, -1) },
    uHorizonRs: { value: 33.6 },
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
      uniform float uLensingBoost;
      varying vec2 vNdc;

      ${VIOLA_SKY_GLSL_COMMON}
      ${BLACK_HOLE_GLSL}

      vec3 evalViolaStars(vec3 deflectedDir, float skyEl) {
        vec3 stars = vec3(0.0);
        float az = atan(deflectedDir.x, -deflectedDir.z);
        float el = asin(clamp(deflectedDir.y, -1.0, 1.0));
        vec2 skyUv = vec2(az, el);

        for (int l = 0; l < 2; l++) {
          float scale = (l == 0) ? 225.0 : 120.0;
          vec2 uv = skyUv * scale + float(l) * 17.4;
          vec2 id = floor(uv);
          vec2 f = fract(uv) - 0.5;
          float h = bhHash21(id + 14.2 + float(l) * 29.1);
          float th = (l == 0) ? 0.960 : 0.976;
          if (h > th) {
            vec2 spos = (vec2(bhHash21(id + 2.1), bhHash21(id + 8.3)) - 0.5) * 0.52;
            vec2 d = f - spos;
            float pt = exp(-dot(d, d) * (l == 0 ? 250.0 : 185.0));
            float tw = 0.82 + 0.18 * sin(uTime * 1.15 + h * 74.0);
            float b = pow(max((h - th) / (1.0 - th), 0.0001), 1.4);
            vec3 sCol = mix(vec3(0.84, 0.84, 0.98), vec3(1.0, 0.94, 0.86), bhHash21(id + 11.7));
            stars += sCol * pt * b * tw * (l == 0 ? 0.34 : 0.48);
          }
        }
        return stars * smoothstep(0.04, 0.18, skyEl);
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

        // Rich twilight plum-indigo sky so Gargantua's cool champagne-ivory arches glow majestically
        vec3 zenithCol = vec3(0.018, 0.014, 0.042);
        vec3 midSkyCol = vec3(0.048, 0.038, 0.080);
        vec3 hazeCol   = vec3(0.140, 0.112, 0.165);

        vec3 skyBg = mix(hazeCol, midSkyCol, smoothstep(0.015, 0.17, el));
        skyBg = mix(skyBg, zenithCol, smoothstep(0.15, 0.48, el));

        float bhEl = ${VIOLA_BH_ELEVATION.toFixed(4)};
        vec3 bhFwd = normalize(vec3(0.0, sin(bhEl), -cos(bhEl)));
        vec3 bhRight = vec3(1.0, 0.0, 0.0);
        vec3 bhUp = cross(bhRight, bhFwd);

        // Subtle Gargantua roll (-0.04 rad) harmonizing gracefully with Viola's serene symmetry
        float roll = -0.04;
        float cr = cos(roll);
        float sr = sin(roll);
        vec3 rAxis = bhRight * cr + bhUp * sr;
        vec3 uAxis = -bhRight * sr + bhUp * cr;

        vec3 dCam = normalize(vec3(
          dot(dir, rAxis),
          dot(dir, uAxis),
          dot(dir, bhFwd)
        ));

        // Exact Abyssus Pass 3 near-edge-on Gargantua camera basis (+Z -> -Z)
        // Sized cleanly at 1.16x uHorizonRs (~39.0 Rs at home 57mm) so ALL of Gargantua
        // (upper arch, horizontal equatorial belt, circular obsidian shadow, AND lower arch)
        // floats completely uncropped between the twilight zenith and the violet meadow horizon!
        float inc = 0.088;
        float ci = cos(inc);
        float si = sin(inc);
        float distBH = clamp(uHorizonRs * 1.16, 16.0, 54.0);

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
          2.68, 11.4, 0.90, 0.04, 1.18, 0.96, 0.048, uLensingBoost, 2.0,
          accumCol, trans, swallowed, minR, outVel
        );

        // Cool champagne-ivory & subtle twilight lavender kiss harmonizing with Viola's meadow
        accumCol *= vec3(0.95, 0.92, 1.04);

        // Continuous analytic impact parameter bScreen -> butter-smooth anti-aliased obsidian shadow
        // and delicate luminous photon-sphere hairline (ZERO stair-stepping!)
        float bScreen = length(cross(startPos, startDir));
        float bCrit = 2.598 * sqrt(max(uLensingBoost, 0.25));
        float aaWidth = max(0.044, 0.046 * (distBH / 22.5));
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

        // Subtle twilight plum-lavender atmospheric halo around Gargantua + deflected stars
        float radialGlow = exp(-(bScreen * bScreen) / 56.0);
        vec3 escapedSky = skyBg + vec3(0.022, 0.018, 0.036) * radialGlow + evalViolaStars(worldDeflected, el);
        vec3 bgCol = mix(vec3(0.008, 0.006, 0.014), escapedSky, shadowEscape);

        // Delicate anti-aliased cool champagne-ivory photon-sphere hairline hugging the circular shadow
        float phCenter = bCrit + 0.055;
        float phSigma = max(0.054, aaWidth * 1.28);
        float dPh = (bScreen - phCenter) / phSigma;
        float photonHairline = exp(-(dPh * dPh));
        float softHalo = exp(-pow(max(bScreen - phCenter, 0.0001) / 0.28, 1.4)) * smoothstep(bCrit - 0.03, bCrit + 0.06, bScreen);

        float rimOcc = trans * sqrt(max(trans, 0.0001));
        accumCol += vec3(1.78, 1.66, 1.56) * photonHairline * 0.56 * rimOcc;
        accumCol += vec3(0.84, 0.72, 0.78) * softHalo * 0.14 * rimOcc;

        float outerGlow = exp(-pow(max(bScreen - 3.6, 0.0001) / 4.2, 1.6)) * shadowEscape;
        vec3 col = accumCol + trans * bgCol + vec3(0.044, 0.036, 0.052) * outerGlow * trans;

        // Soft twilight dusk horizon haze blending seamlessly into violaMeadow.js (ZERO white washout!)
        vec3 horizonBase = violaHorizonColor(dir.xz);
        float horizMist = exp(-pow(max(el, 0.0001) / 0.024, 1.5));
        col = mix(col, horizonBase, clamp(horizMist * 0.42 * shadowEscape, 0.0, 0.46));
        col = mix(col, horizonBase, smoothstep(0.008, -0.012, el));

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  skyScene.add(mesh);
  return { scene: skyScene, mesh, uniforms };
}
