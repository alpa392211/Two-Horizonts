import * as THREE from 'three';
import { BLACK_HOLE_GLSL } from './blackHole.glsl.js';

// Interstellar Gargantua inspired pure-space Kerr black hole:
// - Silky luminous creamy-white/pale-champagne inner disk transitioning outward into delicate
//   warm golden-amber & smoky charcoal-slate wispy outer clouds
// - Near-edge-on horizontal equatorial accretion belt slicing cleanly across the middle equator
//   with symmetric luminous upper AND lower circular Einstein arches
// - Continuous analytic anti-aliased photon-sphere hairline + crisp dark ISCO gap (zero stair-stepping!)
// - Gentle -0.08 rad roll tilt & deep velvety dark charcoal-obsidian space with delicate distant stars
export function createAbyssusSky() {
  const skyScene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(2, 2);
  const uniforms = {
    uTime: { value: 0 },
    uInvProj: { value: new THREE.Matrix4() },
    uCamPos: { value: new THREE.Vector3(0, 2.0, 22.5) },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamForward: { value: new THREE.Vector3(0, 0, -1) },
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
      uniform vec3 uCamPos;
      uniform vec3 uCamRight;
      uniform vec3 uCamUp;
      uniform vec3 uCamForward;
      uniform float uLensingBoost;
      varying vec2 vNdc;

      ${BLACK_HOLE_GLSL}

      vec3 evalDeepSpace(vec3 deflectedDir, float bScreen) {
        float az = atan(deflectedDir.x, -deflectedDir.z);
        float el = asin(clamp(deflectedDir.y, -1.0, 1.0));
        vec2 skyUv = vec2(az, el);

        // Deep velvety charcoal-obsidian space with a very soft subtle dark-slate halo near Gargantua
        float radialGlow = exp(-(bScreen * bScreen) / 56.0);
        vec3 col = mix(vec3(0.005, 0.0055, 0.007), vec3(0.022, 0.022, 0.026), radialGlow);

        // Delicate faint distant dust band
        float bandCoord = (el + az * 0.18 - 0.04) / 0.28;
        float galactic = exp(-(bandCoord * bandCoord));
        float fineDust = bhFbm(skyUv * 7.5 - vec2(0.7, 2.2));
        col += vec3(0.012, 0.013, 0.018) * galactic * fineDust;

        // Delicate pinpoint gravitationally lensed distant stars
        for (int l = 0; l < 2; l++) {
          float scale = (l == 0) ? 240.0 : 120.0;
          vec2 uv = skyUv * scale + float(l) * 23.7;
          vec2 id = floor(uv);
          vec2 f = fract(uv) - 0.5;
          float h = bhHash21(id + float(l) * 41.3);
          float th = (l == 0) ? 0.962 : 0.978;
          if (h > th) {
            vec2 pos = (vec2(bhHash21(id + 1.3), bhHash21(id + 5.7)) - 0.5) * 0.54;
            vec2 d = f - pos;
            float pt = exp(-dot(d, d) * (l == 0 ? 290.0 : 210.0));
            float tw = 0.84 + 0.16 * sin(uTime * 1.2 + h * 80.0);
            float b = pow(max((h - th) / (1.0 - th), 0.0001), 1.45);
            vec3 sCol = mix(vec3(0.84, 0.88, 0.96), vec3(1.0, 0.92, 0.80), bhHash21(id + 12.1));
            col += sCol * pt * b * tw * (l == 0 ? 0.34 : 0.48);
          }
        }

        return col;
      }

      void main() {
        vec4 viewPos = uInvProj * vec4(vNdc, -1.0, 1.0);
        vec3 viewDir = normalize(viewPos.xyz / viewPos.w);
        vec3 dir = normalize(
          uCamRight * viewDir.x +
          uCamUp * viewDir.y +
          uCamForward * (-viewDir.z)
        );

        // Gentle -0.08 rad disk roll (matches AbyssusScene.js plasmaPoints.rotation.z = -0.08)
        float cr = cos(0.08);
        float sr = sin(0.08);
        vec3 localCam = vec3(
          uCamPos.x * cr - uCamPos.y * sr,
          uCamPos.x * sr + uCamPos.y * cr,
          uCamPos.z
        );
        vec3 localDir = vec3(
          dir.x * cr - dir.y * sr,
          dir.x * sr + dir.y * cr,
          dir.z
        );

        vec3 accumCol;
        float trans;
        bool swallowed;
        float minR;
        vec3 outVel;

        // Interstellar Gargantua parameters:
        // rIn = 2.68 (clean dark ISCO gap outside photon hairline), rOut = 11.4 (long smoky tapering wings),
        // dopplerPow = 1.08 (graceful slight left brilliance with balanced upper & lower Einstein arches),
        // kerrA = 0.04 (near-circular shadow aligned cleanly with analytic anti-aliased photon hairline),
        // diskThick = 0.048 (crisp thin horizontal equatorial belt).
        traceBlackHole(
          localCam, localDir, uTime,
          2.68, 11.4, 1.08, 0.04, 1.28, 1.06, 0.048, uLensingBoost, 2.0,
          accumCol, trans, swallowed, minR, outVel
        );

        // Continuous analytic impact parameter bScreen -> 100% smooth anti-aliased shadow edge &
        // delicate photon-sphere hairline (ZERO pixel stair-stepping at any resolution or orbit angle!)
        float bScreen = length(cross(localCam, localDir));
        float bCrit = 2.598 * sqrt(max(uLensingBoost, 0.25));
        float aaWidth = max(0.042, 0.046 * (length(uCamPos) / 22.5));
        float shadowEscape = smoothstep(bCrit - aaWidth * 0.4, bCrit + aaWidth * 1.1, bScreen);

        // Rotate deflected ray back to world frame for consistent starfield background
        vec3 worldOutVel = vec3(
          outVel.x * cr + outVel.y * sr,
          -outVel.x * sr + outVel.y * cr,
          outVel.z
        );

        vec3 spaceBg = evalDeepSpace(worldOutVel, bScreen);
        // Pure deep velvety obsidian-black event horizon interior
        vec3 bgCol = mix(vec3(0.002, 0.002, 0.0025), spaceBg, shadowEscape);

        // Crisp, smooth, anti-aliased creamy-white photon-sphere hairline hugging the dark shadow
        // with a clean dark ISCO gap separating it from the blazing upper & lower arches.
        float phCenter = bCrit + 0.055;
        float phSigma = max(0.052, aaWidth * 1.28);
        float dPh = (bScreen - phCenter) / phSigma;
        float photonHairline = exp(-(dPh * dPh));
        // Subtle soft luminous halo hugging outside the photon sphere (occluded cleanly behind foreground belt)
        float softHalo = exp(-pow(max(bScreen - phCenter, 0.0001) / 0.28, 1.4)) * smoothstep(bCrit - 0.03, bCrit + 0.06, bScreen);

        // Foreground equatorial belt naturally occludes the hairline via trans^1.6
        float rimOcc = trans * sqrt(max(trans, 0.0001));
        accumCol += vec3(1.92, 1.80, 1.56) * photonHairline * 0.62 * rimOcc;
        accumCol += vec3(0.88, 0.72, 0.52) * softHalo * 0.14 * rimOcc;

        // Subtle smoky warm atmospheric bloom right around the outer disk silhouette
        float outerGlow = exp(-pow(max(bScreen - 3.6, 0.0001) / 4.2, 1.6)) * shadowEscape;
        vec3 col = accumCol + trans * bgCol + vec3(0.045, 0.038, 0.032) * outerGlow * trans;

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  skyScene.add(mesh);
  return { scene: skyScene, mesh, uniforms };
}
