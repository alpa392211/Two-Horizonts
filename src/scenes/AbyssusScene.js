import * as THREE from 'three';
import { createAbyssusSky } from '../shaders/abyssusSky.js';
import { OrbitalPhysicsPool } from '../workers/orbitalPhysicsPool.js';

const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export class AbyssusScene {
  constructor() {
    this.id = 'abyssus';
    this.scene = new THREE.Scene();

    this.sky = createAbyssusSky();

    // Multi-core CPU Web Worker pool for 16,000 luminous Gargantua orbital plasma grains
    // (silky creamy-white/champagne inner glow & smoky warm-amber outer mist, properly occluded behind BH shadow).
    this.particleCount = 16000;
    this.pPositions = new Float32Array(this.particleCount * 3);
    this.pProps = new Float32Array(this.particleCount * 3); // [size, heat, dopplerSign]

    this.pGeo = new THREE.BufferGeometry();
    this.attrPos = new THREE.BufferAttribute(this.pPositions, 3);
    this.attrPos.setUsage(THREE.DynamicDrawUsage);
    this.attrProp = new THREE.BufferAttribute(this.pProps, 3);
    this.attrProp.setUsage(THREE.DynamicDrawUsage);

    this.pGeo.setAttribute('position', this.attrPos);
    this.pGeo.setAttribute('aProp', this.attrProp);

    this.pUniforms = {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2.0) }
    };

    const pMat = new THREE.ShaderMaterial({
      uniforms: this.pUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aProp;
        uniform float uPixelRatio;
        varying float vHeat;
        varying float vAlpha;
        varying float vApproach;
        varying float vRadial;
        void main() {
          // Thin out vertical spread so grains hug the silky Gargantua equatorial plane
          vec3 localPos = vec3(position.x, position.y * 0.45, position.z);
          vec4 wp = modelMatrix * vec4(localPos, 1.0);
          vec4 mv = viewMatrix * wp;
          float dist = max(-mv.z, 1.5);

          // Match Gargantua ISCO dark gap (r >= 2.68)
          float rFromOrigin = length(localPos);
          float occ = smoothstep(2.55, 3.05, rFromOrigin);

          // Occlude plasma grains that lie BEHIND the circular black hole shadow along the camera ray
          // (prevents any speckly dots from bleeding through the obsidian event horizon!)
          vec3 toP = wp.xyz - cameraPosition;
          float pDist = max(length(toP), 0.001);
          vec3 rayDir = toP / pDist;
          float camDist = max(length(cameraPosition), 0.001);
          float bGrain = length(cross(cameraPosition, rayDir));
          float tAlong = dot(toP, -cameraPosition / camDist);
          float outsideShadow = smoothstep(2.62, 2.95, bGrain);
          float inFrontOfBH = smoothstep(camDist + 0.6, camDist - 1.4, tAlong);
          float bhVis = max(outsideShadow, inFrontOfBH);

          // Gentle subtle left-side Doppler brilliance (balanced Gargantua feel, never harsh red/blue split)
          float approach = clamp(0.5 - wp.x / 16.0, 0.0, 1.0);
          float dop = 0.72 + 0.46 * approach;
          gl_PointSize = clamp((aProp.x * 16.5 * uPixelRatio) / dist, 1.0, 3.8);
          vHeat = aProp.y;
          vApproach = approach;
          vRadial = clamp((rFromOrigin - 2.68) / 8.6, 0.0, 1.0);
          vAlpha = 0.19 * occ * bhVis * dop * smoothstep(0.0, 0.3, aProp.x);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying float vHeat;
        varying float vAlpha;
        varying float vApproach;
        varying float vRadial;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          if (r2 > 0.25) discard;
          float soft = exp(-r2 * 18.0);
          // Silky creamy-white / pale-champagne inner disk -> smoky warm-amber outer mist
          vec3 innerCream  = vec3(1.85, 1.76, 1.56);
          vec3 midGold     = vec3(1.42, 1.04, 0.62);
          vec3 outerSmoky  = vec3(0.58, 0.44, 0.34);
          vec3 col = mix(innerCream, midGold, smoothstep(0.08, 0.52, vRadial));
          col = mix(col, outerSmoky, smoothstep(0.46, 0.96, vRadial));
          // Subtle pale-ivory lift on approaching inner grains
          col = mix(col, vec3(2.02, 1.98, 1.90), smoothstep(0.55, 1.0, vApproach) * vHeat * (1.0 - vRadial) * 0.45);
          gl_FragColor = vec4(col * soft * vAlpha, soft * vAlpha);
        }
      `
    });

    this.plasmaPoints = new THREE.Points(this.pGeo, pMat);
    this.plasmaPoints.frustumCulled = false;
    // Match abyssusSky.js gentle -0.08 rad Gargantua tilt
    this.plasmaPoints.rotation.z = -0.08;
    this.scene.add(this.plasmaPoints);

    this._dirty = false;
    this.physicsPool = new OrbitalPhysicsPool({
      totalParticles: this.particleCount,
      onShardData: (offset, count, data) => {
        for (let i = 0; i < count; i++) {
          const src = i * 6;
          const dst = (offset + i) * 3;
          this.pPositions[dst + 0] = data[src + 0];
          this.pPositions[dst + 1] = data[src + 1];
          this.pPositions[dst + 2] = data[src + 2];
          this.pProps[dst + 0] = data[src + 3];
          this.pProps[dst + 1] = data[src + 4];
          this.pProps[dst + 2] = data[src + 5];
        }
        this._dirty = true;
      }
    });

    if (!this.physicsPool.usingWorkers) {
      this.pGeo.setDrawRange(0, Math.min(this.particleCount, 8000));
    }

    this.uHome = Math.log(42 / 23) / Math.log(108 / 23);
    this.glowColor = new THREE.Color(0xffe6c2);
    this._lastElapsed = 0;
  }

  getMeta() {
    return {
      id: 'abyssus',
      title: 'Abyssus',
      subtitle: 'The singularity suspended in deep space',
      homeFocalMm: 42,
      ticks: [23, 28, 42, 60, 82, 108]
    };
  }

  getSingularityWorldDirection(camera) {
    return camera.position.clone().negate().normalize();
  }

  getGlowColor() {
    return this.glowColor;
  }

  getActiveThreads() {
    return this.physicsPool.getActiveThreads();
  }

  // No ground/vehicle first-person rig in Abyssus (ORBIT + SPACESHIP only, per user request)
  getFirstPersonRig() {
    return null;
  }

  getSpaceshipAnchor() {
    // Frames Gargantua majestically slightly upper-center above the Ranger forward prow
    return {
      position: new THREE.Vector3(-1.4, 2.0, 20.5),
      target: new THREE.Vector3(0.0, -0.45, 0.0),
      focalMm: 38,
      altitude: 20.6,
      horizonRs: 20.6
    };
  }

  computeCameraPose(u) {
    // Smooth distance zoom from 29.0 Rs (wide) down to 10.5 Rs (close approach); home 42mm sits ~22.5 Rs.
    // Near-edge-on elevation (0.088 rad ~5 deg) slices the luminous equatorial belt straight across the
    // middle of the dark shadow with symmetric luminous upper & lower circular Einstein arches!
    const zoom = smoothstep(0, 1, u);
    const radius = THREE.MathUtils.lerp(29.0, 10.5, zoom);
    const elevation = 0.088;
    return {
      position: new THREE.Vector3(0, radius * Math.sin(elevation), radius * Math.cos(elevation)),
      target: new THREE.Vector3(0, 0, 0),
      altitude: radius,
      horizonRs: radius
    };
  }

  update(elapsed, camera, options = {}) {
    const dt = Math.max(0.001, Math.min(0.05, elapsed - this._lastElapsed || 0.016));
    this._lastElapsed = elapsed;

    this.physicsPool.step(dt);
    if (this._dirty) {
      this.attrPos.needsUpdate = true;
      this.attrProp.needsUpdate = true;
      this._dirty = false;
    }

    this.pUniforms.uPixelRatio.value = options.pixelRatio || Math.min(window.devicePixelRatio || 1, 2.0);
    this.sky.uniforms.uTime.value = elapsed;
    this.sky.uniforms.uLensingBoost.value = options.lensingBoost ?? 1.0;

    this.sky.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
    this.sky.uniforms.uCamPos.value.copy(camera.position);
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    this.sky.uniforms.uCamRight.value.set(e[0], e[1], e[2]).normalize();
    this.sky.uniforms.uCamUp.value.set(e[4], e[5], e[6]).normalize();
    this.sky.uniforms.uCamForward.value.set(-e[8], -e[9], -e[10]).normalize();

    return {
      horizonRs: camera.position.length()
    };
  }

  dispose() {
    this.physicsPool.dispose();
  }
}
