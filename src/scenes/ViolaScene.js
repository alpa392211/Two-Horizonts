import * as THREE from 'three';
import { createViolaSky, getViolaBHWorldDir } from '../shaders/violaSky.js';
import { createViolaMeadow, getViolaTerrainHeight } from '../shaders/violaMeadow.js';
import { createAstronaut } from '../objects/Astronaut.js';
import { createForegroundBokeh } from '../objects/ForegroundBokeh.js';
import { createAtmosphereFX } from '../objects/AtmosphereFX.js';

const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

function createTerrainShadowCatcher() {
  const geo = new THREE.PlaneGeometry(36, 36, 32, 32);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getViolaTerrainHeight(x, z) + 0.018);
  }
  geo.computeVertexNormals();
  const mat = new THREE.ShadowMaterial({
    color: 0x050212,
    opacity: 0.44,
    transparent: true,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function createDriftingPetals() {
  const count = 680;
  const positions = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4);

  let seed = 515253;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const r = 1.1 + Math.pow(rand(), 0.85) * 24.0;
    const a = rand() * Math.PI * 2.0;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const baseY = getViolaTerrainHeight(x, z);

    positions[i * 3 + 0] = x;
    positions[i * 3 + 1] = baseY + 0.22 + rand() * 3.8;
    positions[i * 3 + 2] = z;

    meta[i * 4 + 0] = 0.75 + rand() * 1.45;
    meta[i * 4 + 1] = rand() * Math.PI * 2.0;
    meta[i * 4 + 2] = rand();
    meta[i * 4 + 3] = 0.65 + rand() * 0.9;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2.0) }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;

      varying float vTone;
      varying float vAngle;
      varying float vAlpha;

      void main() {
        float phase = aMeta.y;
        float speed = aMeta.w;

        vec3 p = position;
        float cycle = mod(p.y + uTime * 0.14 * speed + phase * 0.4, 4.1);
        p.y = 0.22 + cycle;
        p.x += sin(uTime * 0.52 * speed + phase) * 0.58 + cos(uTime * 0.28 + phase * 1.7) * 0.25;
        p.z += cos(uTime * 0.44 * speed + phase * 1.3) * 0.42;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 0.5);
        gl_PointSize = clamp((aMeta.x * 16.0 * uPixelRatio) / dist, 2.0, 11.5);

        float heightFade = smoothstep(0.22, 0.75, p.y) * smoothstep(4.25, 3.0, p.y);
        float distFade = smoothstep(32.0, 8.0, dist) * smoothstep(0.65, 1.8, dist);
        float flutter = 0.55 + 0.45 * sin(uTime * 2.1 * speed + phase * 3.0);

        vTone = aMeta.z;
        vAngle = uTime * 1.25 * speed + phase * 2.0;
        vAlpha = heightFade * distFade * flutter * 0.62;

        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vTone;
      varying float vAngle;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float ca = cos(vAngle);
        float sa = sin(vAngle);
        vec2 r = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);

        vec2 petal = vec2(r.x * 1.55, r.y * 0.92);
        float d2 = dot(petal, petal);
        if (d2 > 0.24) discard;
        float mask = smoothstep(0.24, 0.03, d2);

        vec3 violetPetal = vec3(0.66, 0.44, 1.18);
        vec3 lavenderPetal = vec3(0.84, 0.66, 1.24);
        vec3 champagnePetal = vec3(1.26, 1.08, 0.78);

        vec3 col = mix(violetPetal, lavenderPetal, smoothstep(0.0, 0.62, vTone));
        col = mix(col, champagnePetal, smoothstep(0.58, 1.0, vTone));

        float a = mask * vAlpha;
        gl_FragColor = vec4(col * a, a);
      }
    `
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, uniforms };
}

export class ViolaScene {
  constructor() {
    this.id = 'viola';
    this.scene = new THREE.Scene();

    // Dedicated sky scene rendered at half-resolution by HalfResSkyPass
    this.sky = createViolaSky();

    this.meadow = createViolaMeadow();
    this.scene.add(this.meadow.group);

    // Terrain-conforming dynamic shadow catcher over the undulating violet meadow
    this.shadowCatcher = createTerrainShadowCatcher();
    this.scene.add(this.shadowCatcher);

    this.astronaut = createAstronaut();
    this.astronaut.group.position.set(0, 0, 0);
    this.astronaut.group.traverse((child) => {
      if (child.isMesh && !(child.material && child.material.isMeshBasicMaterial)) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    this.scene.add(this.astronaut.group);

    this.bokeh = createForegroundBokeh();
    this.scene.add(this.bokeh.group);

    // Drifting luminous violet & champagne petals + wind streaks & 3D tumbling leaves
    this.petals = createDriftingPetals();
    this.scene.add(this.petals.points);

    this.atmosphere = createAtmosphereFX('viola');
    this.scene.add(this.atmosphere.group);

    // Main singularity directional backlight with dynamic shadows
    const diskBacklight = new THREE.DirectionalLight(0xfff1dc, 4.6);
    diskBacklight.position.set(0, 8.5, -28);
    diskBacklight.castShadow = true;
    diskBacklight.shadow.mapSize.set(1024, 1024);
    diskBacklight.shadow.camera.near = 2;
    diskBacklight.shadow.camera.far = 70;
    diskBacklight.shadow.camera.left = -16;
    diskBacklight.shadow.camera.right = 16;
    diskBacklight.shadow.camera.top = 16;
    diskBacklight.shadow.camera.bottom = -16;
    diskBacklight.shadow.bias = -0.0005;
    diskBacklight.shadow.normalBias = 0.02;
    this.scene.add(diskBacklight);

    const rimLeft = new THREE.DirectionalLight(0xefe4ff, 1.85);
    rimLeft.position.set(-14, 7, -12);
    this.scene.add(rimLeft);

    const rimRight = new THREE.DirectionalLight(0xefe4ff, 1.85);
    rimRight.position.set(14, 7, -12);
    this.scene.add(rimRight);

    const hemiLight = new THREE.HemisphereLight(0x7c708e, 0x261d46, 1.25);
    this.scene.add(hemiLight);

    // Register cullable groups for OcclusionCuller
    this._cullableGroups = [
      {
        object: this.petals.points,
        center: new THREE.Vector3(0, 2.0, 0),
        radius: 28.0,
        isOccluder: false,
        maxDist: 90
      },
      {
        object: this.atmosphere.group,
        center: new THREE.Vector3(0, 2.0, 0),
        radius: 32.0,
        isOccluder: false,
        maxDist: 95
      }
    ];

    this.uHome = Math.log(57 / 23) / Math.log(108 / 23);
    this.bhWorldDir = getViolaBHWorldDir();
    this.glowColor = new THREE.Color(0xe6d6ff);
  }

  getCullableGroups() {
    return this._cullableGroups;
  }

  getMeta() {
    return {
      id: 'viola',
      title: 'Viola',
      subtitle: 'A violet field beneath the arc of the disk',
      homeFocalMm: 57,
      ticks: [23, 28, 38, 57, 78, 108]
    };
  }

  getSingularityWorldDirection() {
    return this.bhWorldDir.clone();
  }

  getGlowColor() {
    return this.glowColor;
  }

  getFirstPersonRig() {
    return {
      kind: 'astronaut',
      label: 'ASTRONAUT',
      eye: new THREE.Vector3(0, 1.02, 0.01),
      initialYaw: 0.0,
      initialPitch: 0.03,
      walkSpeed: 3.1,
      minY: 0.96,
      maxY: 1.4
    };
  }

  // SPACESHIP removed from Viola (available exclusively in Abyssus)
  getSpaceshipAnchor() {
    return null;
  }

  computeCameraPose(u) {
    let alt;
    let camZ;
    let targetY;
    let targetZ;

    if (u <= this.uHome) {
      const s = Math.max(0, Math.min(1, (this.uHome - u) / this.uHome));
      alt = 1.13 + 21.0 * Math.pow(s, 2.05);
      const lift = smoothstep(0, 1, s);
      camZ = THREE.MathUtils.lerp(3.85, 34.0, Math.pow(s, 1.35));
      targetY = THREE.MathUtils.lerp(1.52, 4.6, lift);
      targetZ = THREE.MathUtils.lerp(-10.0, -14.0, lift);
    } else {
      const t = Math.max(0, Math.min(1, (u - this.uHome) / (1 - this.uHome)));
      alt = 1.13 - 0.22 * Math.pow(t, 0.75);
      const zoom = smoothstep(0, 1, t);
      camZ = THREE.MathUtils.lerp(3.85, 2.42, zoom);
      targetY = THREE.MathUtils.lerp(1.52, 0.98, zoom);
      targetZ = THREE.MathUtils.lerp(-10.0, -6.0, zoom);
    }

    return {
      position: new THREE.Vector3(0, alt, camZ),
      target: new THREE.Vector3(0, targetY, targetZ),
      altitude: alt,
      horizonRs: 33.6
    };
  }

  update(elapsed, camera, options = {}) {
    const pixelRatio = options.pixelRatio || Math.min(window.devicePixelRatio || 1, 2.0);
    const inAstronaut = options.perspective === 'firstperson';

    // Hide the astronaut body & bokeh flowers when looking out from inside the helmet visor
    this.astronaut.group.visible = !inAstronaut;
    if (!inAstronaut) this.astronaut.update(elapsed);

    if (options.perspective && options.perspective !== 'orbit') {
      this.bokeh.group.visible = false;
    } else {
      this.bokeh.update(elapsed, camera);
    }

    this.sky.uniforms.uTime.value = elapsed;
    this.meadow.update(elapsed, pixelRatio);

    if (this.petals) {
      this.petals.uniforms.uTime.value = elapsed;
      this.petals.uniforms.uPixelRatio.value = pixelRatio;
    }
    if (this.atmosphere) {
      this.atmosphere.update(elapsed, camera, pixelRatio);
    }

    const zDelta = inAstronaut ? (camera.position.z - 0.01) * 0.16 : 0.0;
    const effectiveRs = THREE.MathUtils.clamp((options.horizonRs || 33.6) + zDelta, 15.0, 44.0);
    this.sky.uniforms.uHorizonRs.value = effectiveRs;
    this.sky.uniforms.uLensingBoost.value = options.lensingBoost ?? 1.0;

    this.sky.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    this.sky.uniforms.uCamRight.value.set(e[0], e[1], e[2]).normalize();
    this.sky.uniforms.uCamUp.value.set(e[4], e[5], e[6]).normalize();
    this.sky.uniforms.uCamForward.value.set(-e[8], -e[9], -e[10]).normalize();

    return {
      horizonRs: effectiveRs
    };
  }
}
