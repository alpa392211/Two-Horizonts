import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// Renders the geodesic black hole sky into a dedicated HalfFloat render target at 0.55x–0.75x resolution,
// then bilinearly upsamples it into the composer buffer before 3D geometry renders at full crisp resolution.
class HalfResSkyPass extends Pass {
  constructor(skyScene, camera, skyScale = 0.55) {
    super();
    this.skyScene = skyScene;
    this.camera = camera;
    this.skyScale = skyScale;
    this.needsSwap = false;
    this.clear = false;

    const w = Math.max(1, Math.floor(window.innerWidth * skyScale));
    const h = Math.max(1, Math.floor(window.innerHeight * skyScale));
    this.skyTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false
    });

    this.blitMaterial = new THREE.ShaderMaterial({
      uniforms: { tSky: { value: this.skyTarget.texture } },
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tSky;
        varying vec2 vUv;
        void main() {
          gl_FragColor = texture2D(tSky, vUv);
        }
      `
    });
    this.fsQuad = new FullScreenQuad(this.blitMaterial);
  }

  setSkyScene(skyScene) {
    this.skyScene = skyScene;
  }

  setSize(width, height) {
    const w = Math.max(1, Math.floor(width * this.skyScale));
    const h = Math.max(1, Math.floor(height * this.skyScale));
    this.skyTarget.setSize(w, h);
  }

  setSkyScale(scale, pixelWidth, pixelHeight) {
    this.skyScale = scale;
    this.setSize(pixelWidth, pixelHeight);
  }

  render(renderer, writeBuffer, readBuffer) {
    if (!this.skyScene) return;
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;

    // 1. Render expensive geodesic sky at half resolution
    renderer.setRenderTarget(this.skyTarget);
    renderer.clearColor();
    renderer.render(this.skyScene, this.camera);

    // 2. Bilinearly blit sky into the composer's active readBuffer & clear depth for 3D scene
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.clear(true, true, false);
    this.blitMaterial.uniforms.tSky.value = this.skyTarget.texture;
    this.fsQuad.render(renderer);

    renderer.autoClear = prevAutoClear;
  }

  dispose() {
    this.skyTarget.dispose();
    this.blitMaterial.dispose();
    this.fsQuad.dispose();
  }
}

// Screen-space Einstein-ring gravitational lensing applied to nearby 3D geometry around the singularity
// (runs BEFORE InteriorOverlayPass so cockpit & astronaut helmet interiors stay razor-sharp).
const SpacetimeWarpShader = {
  uniforms: {
    tDiffuse: { value: null },
    uCenter: { value: new THREE.Vector2(0.5, 0.52) },
    uRadius: { value: 0.14 },
    uStrength: { value: 0.018 },
    uAspect: { value: 16 / 9 },
    uActive: { value: 1.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uCenter;
    uniform float uRadius;
    uniform float uStrength;
    uniform float uAspect;
    uniform float uActive;
    varying vec2 vUv;

    void main() {
      if (uActive < 0.001 || uStrength < 0.0001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }

      vec2 diff = vUv - uCenter;
      vec2 scaled = vec2(diff.x * uAspect, diff.y);
      float r = length(scaled);

      float rs = max(uRadius, 0.05);
      float ringMask = smoothstep(rs * 0.65, rs * 1.18, r) * smoothstep(rs * 5.2, rs * 1.55, r);
      float deflection = (uStrength * uActive * ringMask * rs) / max(r + 0.08, 0.08);
      vec2 dir = (r > 0.0001) ? (scaled / r) : vec2(0.0);
      vec2 offset = vec2(dir.x / uAspect, dir.y) * deflection;

      float disp = deflection * 0.06;
      vec2 uvR = clamp(vUv - offset * (1.0 + disp), 0.001, 0.999);
      vec2 uvG = clamp(vUv - offset, 0.001, 0.999);
      vec2 uvB = clamp(vUv - offset * (1.0 - disp), 0.001, 0.999);

      vec3 col;
      col.r = texture2D(tDiffuse, uvR).r;
      col.g = texture2D(tDiffuse, uvG).g;
      col.b = texture2D(tDiffuse, uvB).b;

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

// Renders a 3D foreground interior (spaceship bridge OR astronaut EVA helmet/suit)
// cleanly over the bloomed/lensed world by clearing depth before drawing.
class InteriorOverlayPass extends Pass {
  constructor(interiorScene, interiorCamera) {
    super();
    this.interiorScene = interiorScene;
    this.interiorCamera = interiorCamera;
    this.enabled = false;
    this.needsSwap = false;
    this.clear = false;
  }

  render(renderer, writeBuffer, readBuffer) {
    if (!this.enabled || !this.interiorScene || !this.interiorCamera) return;
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.clearDepth();
    renderer.render(this.interiorScene, this.interiorCamera);
    renderer.autoClear = prevAutoClear;
  }
}

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFade: { value: 1.0 },
    uAspect: { value: 16 / 9 },
    uBars: { value: 0.0 },
    uGrain: { value: 0.015 },
    uVignette: { value: 0.25 },
    uAberration: { value: 0.00072 },
    uWarmth: { value: 0.0 },
    uTealShadow: { value: new THREE.Vector3(0.95, 0.99, 1.05) },
    uWarmHighlight: { value: new THREE.Vector3(1.06, 1.0, 0.90) }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uFade;
    uniform float uAspect;
    uniform float uBars;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uAberration;
    uniform float uWarmth;
    uniform vec3 uTealShadow;
    uniform vec3 uWarmHighlight;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);

      vec2 caDir = c * uAberration * (0.5 + 3.2 * r2);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + caDir).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - caDir).b;
      col = clamp(col, 0.0, 32.0);

      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float toe = smoothstep(0.0, 0.055, lum);
      col *= mix(0.86, 1.03, toe);

      float shadowAmt = 1.0 - smoothstep(0.02, 0.36, lum);
      float highAmt = smoothstep(0.42, 1.75, lum);
      col *= mix(vec3(1.0), uTealShadow, shadowAmt * 0.35);
      col *= mix(vec3(1.0), uWarmHighlight, highAmt * 0.52);
      col.r *= 1.0 + uWarmth * 0.03;
      col.b *= 1.0 - uWarmth * 0.03;

      col += vec3(1.0, 0.42, 0.14) * smoothstep(1.15, 2.8, lum) * 0.042;

      float vig = 1.0 - r2 * (uVignette * 2.1);
      col *= clamp(vig, 0.0, 1.0);

      float t24 = floor(uTime * 24.0);
      float g = hash12(gl_FragCoord.xy * 0.8 + t24 * 37.17) - 0.5;
      float grainMask = 0.25 + 0.75 * smoothstep(0.01, 0.45, lum) * (1.0 - smoothstep(1.1, 2.8, lum));
      col += g * uGrain * grainMask;

      float barH = max(0.0, (1.0 - uAspect / 2.39)) * 0.5 * uBars;
      if (vUv.y < barH || vUv.y > 1.0 - barH) col = vec3(0.0);

      col *= clamp(uFade, 0.0, 1.0);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `
};

export class PostPipeline {
  constructor(renderer, scene, skyScene, camera, spaceshipInterior = null, astronautInterior = null) {
    this.renderer = renderer;
    this.camera = camera;

    const width = window.innerWidth;
    const height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    this.skyScale = 0.75;

    const renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(width * this.dpr)),
      Math.max(1, Math.floor(height * this.dpr)),
      { type: THREE.HalfFloatType }
    );

    this.composer = new EffectComposer(renderer, renderTarget);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(width, height);

    // 1. Half-resolution HDR geodesic black-hole sky pass
    this.skyPass = new HalfResSkyPass(skyScene, camera, this.skyScale);
    this.skyPass.setSize(Math.floor(width * this.dpr), Math.floor(height * this.dpr));
    this.composer.addPass(this.skyPass);

    // 2. Full-resolution 3D scene pass composited cleanly over the upsampled sky
    this.renderPass = new RenderPass(scene, camera);
    this.renderPass.clear = false;
    this.renderPass.clearDepth = true;
    this.composer.addPass(this.renderPass);

    // 3. Subtle screen-space gravitational lensing on 3D world geometry near the singularity
    this.warpPass = new ShaderPass(SpacetimeWarpShader);
    this.warpPass.uniforms.uAspect.value = width / Math.max(1, height);
    this.composer.addPass(this.warpPass);

    // 4. HDR optical bloom
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.54, 0.88);
    this.composer.addPass(this.bloomPass);

    // 5a. Crisp post-bloom 3D spaceship observation deck overlay
    this.spaceshipPass = spaceshipInterior
      ? new InteriorOverlayPass(spaceshipInterior.scene, spaceshipInterior.camera)
      : null;
    if (this.spaceshipPass) {
      this.composer.addPass(this.spaceshipPass);
    }

    // 5b. Crisp post-bloom 3D astronaut EVA helmet & suit interior overlay
    this.astronautPass = astronautInterior
      ? new InteriorOverlayPass(astronautInterior.scene, astronautInterior.camera)
      : null;
    if (this.astronautPass) {
      this.composer.addPass(this.astronautPass);
    }

    // 6. Cinematic split-tone film grade & OutputPass
    this.gradePass = new ShaderPass(CinematicGradeShader);
    this.gradePass.uniforms.uAspect.value = width / Math.max(1, height);
    this.composer.addPass(this.gradePass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  setScene(scene, skyScene, profile) {
    this.renderPass.scene = scene;
    this.skyPass.setSkyScene(skyScene);
    const u = this.gradePass.uniforms;
    if (profile === 'aurum' || profile === 'abyssus') {
      this.bloomPass.threshold = profile === 'abyssus' ? 0.90 : 0.88;
      this.bloomPass.strength = profile === 'abyssus' ? 0.38 : 0.36;
      this.bloomPass.radius = 0.54;
      u.uWarmth.value = 0.42;
      u.uTealShadow.value.set(0.95, 0.99, 1.04);
      u.uWarmHighlight.value.set(1.07, 1.0, 0.88);
    } else {
      // Viola: crisp champagne photon ring arch with zero white mist washout
      this.bloomPass.threshold = 0.96;
      this.bloomPass.strength = 0.26;
      this.bloomPass.radius = 0.46;
      u.uWarmth.value = -0.14;
      u.uTealShadow.value.set(0.94, 0.97, 1.07);
      u.uWarmHighlight.value.set(1.04, 1.0, 0.92);
    }
  }

  setSkyScale(scale) {
    this.skyScale = scale;
    const pw = Math.floor(window.innerWidth * this.dpr);
    const ph = Math.floor(window.innerHeight * this.dpr);
    this.skyPass.setSkyScale(scale, pw, ph);
  }

  setSpaceshipEnabled(enabled) {
    if (this.spaceshipPass) {
      this.spaceshipPass.enabled = Boolean(enabled);
    }
  }

  setAstronautInteriorEnabled(enabled) {
    if (this.astronautPass) {
      this.astronautPass.enabled = Boolean(enabled);
    }
  }

  setSingularityLensing({ uv, radius, strength, active }) {
    const wu = this.warpPass.uniforms;
    if (uv) wu.uCenter.value.set(uv.x, uv.y);
    if (radius !== undefined) wu.uRadius.value = radius;
    if (strength !== undefined) wu.uStrength.value = strength;
    if (active !== undefined) wu.uActive.value = active;
  }

  setFade(fade) {
    this.gradePass.uniforms.uFade.value = fade;
  }

  setBars(amount) {
    this.gradePass.uniforms.uBars.value = amount;
  }

  setPixelRatio(dpr, width = window.innerWidth, height = window.innerHeight) {
    this.dpr = dpr;
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.skyPass.setSize(Math.floor(width * dpr), Math.floor(height * dpr));
    this.bloomPass.resolution.set(width, height);
    this.warpPass.uniforms.uAspect.value = width / Math.max(1, height);
    this.gradePass.uniforms.uAspect.value = width / Math.max(1, height);
  }

  setSize(width, height) {
    this.setPixelRatio(this.dpr, width, height);
  }

  render(elapsedTime) {
    this.gradePass.uniforms.uTime.value = elapsedTime;
    this.composer.render();
  }

  dispose() {
    this.skyPass.dispose();
    this.bloomPass.dispose();
    this.composer.dispose();
  }
}
