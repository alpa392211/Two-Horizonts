import * as THREE from 'three';
import { createAurumSky, getAurumBHWorldDir } from '../shaders/aurumSky.js';
import { createAurumGround, getAurumShoreZ } from '../shaders/aurumGround.js';
import { createAurumGrass } from '../shaders/aurumGrass.js';
import { createFarmhouse } from '../objects/Farmhouse.js';
import { createPickupTruck } from '../objects/PickupTruck.js';
import { createTruckCab } from '../objects/TruckCab.js';
import { createRuinedEnvironment } from '../objects/RuinedEnvironment.js';
import { createAtmosphereFX } from '../objects/AtmosphereFX.js';
import { loadEmbeddedTexture } from '../textures/embeddedTextures.js';

const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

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

function enableSolidShadows(root, cast = true, receive = true) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    const mat = child.material;
    const isTranslucentOrGlow = mat && (mat.transparent || mat.isMeshBasicMaterial);
    if (!isTranslucentOrGlow) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function createReedBladeGeometry() {
  const positions = [];
  const uvs = [];
  const indices = [];
  const segs = 5;
  const baseW = 0.032;
  const height = 1.0;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * height;
    const w = baseW * (1.0 - Math.pow(t, 1.45)) * 0.5;
    const arch = t * t * 0.14;
    if (i === segs) {
      positions.push(0, y, arch);
      uvs.push(0.5, t);
    } else {
      positions.push(-w, y, arch);
      uvs.push(0.0, t);
      positions.push(w, y, arch);
      uvs.push(1.0, t);
    }
  }
  for (let i = 0; i < segs - 1; i++) {
    const r0 = i * 2;
    const r1 = (i + 1) * 2;
    indices.push(r0, r0 + 1, r1);
    indices.push(r0 + 1, r1 + 1, r1);
  }
  indices.push((segs - 1) * 2, (segs - 1) * 2 + 1, segs * 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createLakesideReeds() {
  const rand = mulberry32(449911);
  const baseGeo = createReedBladeGeometry();
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;

  // Natural clusters hugging the curving golden bay edges (keeps center silhouette uncluttered)
  const clusterCenters = [
    { x: -10.4, count: 42, spread: 1.35, hMin: 0.72, hMax: 1.32 },
    { x: -8.2,  count: 38, spread: 1.10, hMin: 0.65, hMax: 1.18 },
    { x: -6.1,  count: 28, spread: 0.85, hMin: 0.55, hMax: 0.98 },
    { x: 13.6,  count: 34, spread: 1.00, hMin: 0.65, hMax: 1.18 },
    { x: 16.4,  count: 46, spread: 1.30, hMin: 0.75, hMax: 1.36 },
    { x: 19.6,  count: 40, spread: 1.45, hMin: 0.78, hMax: 1.40 }
  ];

  let total = 0;
  for (const c of clusterCenters) total += c.count;

  const offsets = new Float32Array(total * 3);
  const scales = new Float32Array(total * 3);
  const yaws = new Float32Array(total);
  let idx = 0;

  for (const c of clusterCenters) {
    for (let i = 0; i < c.count; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.pow(rand(), 0.7) * c.spread;
      const x = c.x + Math.cos(ang) * rad;
      const shoreZ = getAurumShoreZ(x);
      const z = shoreZ + 0.15 + Math.sin(ang) * (rad * 0.42) + (rand() - 0.5) * 0.45;

      offsets[idx * 3 + 0] = x;
      offsets[idx * 3 + 1] = -0.04;
      offsets[idx * 3 + 2] = z;

      scales[idx * 3 + 0] = 0.85 + rand() * 0.65;
      scales[idx * 3 + 1] = c.hMin + rand() * (c.hMax - c.hMin);
      scales[idx * 3 + 2] = rand() * Math.PI * 2;
      yaws[idx] = rand() * Math.PI * 2;
      idx++;
    }
  }

  instGeo.instanceCount = idx;
  instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 3));
  instGeo.setAttribute('aYaw', new THREE.InstancedBufferAttribute(yaws, 1));
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(4, 0.6, -9), 28);

  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec3 aScale;
      attribute float aYaw;
      uniform float uTime;
      varying float vH;
      varying float vSeed;
      varying vec3 vWorldPos;

      void main() {
        vH = uv.y;
        vSeed = aScale.z;
        float c = cos(aYaw);
        float s = sin(aYaw);

        vec3 loc = position;
        loc.x *= aScale.x;
        loc.y *= aScale.y;

        vec3 rot = vec3(loc.x * c - loc.z * s, loc.y, loc.x * s + loc.z * c);
        float sway = sin(uTime * 1.15 + aOffset.x * 0.32 + aScale.z) * 0.16
                   + cos(uTime * 2.05 - aOffset.x * 0.55) * 0.05;
        rot.x += sway * (uv.y * uv.y);
        rot.z += sway * 0.45 * (uv.y * uv.y);

        vec3 wp = rot + aOffset;
        vWorldPos = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vH;
      varying float vSeed;
      varying vec3 vWorldPos;

      void main() {
        vec3 baseCol = vec3(0.012, 0.005, 0.0012);
        vec3 midCol = vec3(0.044, 0.020, 0.0045);
        vec3 tipCol = vec3(0.185, 0.088, 0.020);

        vec3 col = mix(baseCol, midCol, smoothstep(0.05, 0.55, vH));
        col = mix(col, tipCol, smoothstep(0.58, 0.98, vH));

        float rim = smoothstep(0.35, 1.0, vH) * (0.55 + 0.45 * sin(vSeed * 2.1));
        col += vec3(0.42, 0.20, 0.045) * rim * 0.58;

        float altFade = 1.0 - smoothstep(5.5, 12.5, cameraPosition.y);
        if (altFade < 0.02) discard;
        gl_FragColor = vec4(max(col, 0.0), altFade);
      }
    `
  });

  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function createSculptedRockGeo(radius, seed) {
  const rand = mulberry32(seed);
  const geo = new THREE.DodecahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.80 + 0.36 * Math.sin(vx * 7.3 + seed) * Math.cos(vz * 6.1 - seed * 0.5) + (rand() - 0.5) * 0.08;
    pos.setXYZ(i, vx * n * 1.15, vy * n * 0.62, vz * n * 1.05);
  }
  geo.computeVertexNormals();
  return geo;
}

export class AurumScene {
  constructor() {
    this.id = 'aurum';
    this.scene = new THREE.Scene();

    // Dedicated sky scene rendered at half-resolution by HalfResSkyPass
    this.sky = createAurumSky();

    this.ground = createAurumGround();
    this.scene.add(this.ground.mesh);

    // Lightweight dynamic shadow catcher hovering right above aurumGround (receives real PCFSoftShadowMap!)
    const shadowCatcherGeo = new THREE.PlaneGeometry(150, 150);
    shadowCatcherGeo.rotateX(-Math.PI / 2);
    const shadowCatcherMat = new THREE.ShadowMaterial({
      color: 0x090300,
      opacity: 0.48,
      transparent: true,
      depthWrite: false
    });
    this.shadowCatcher = new THREE.Mesh(shadowCatcherGeo, shadowCatcherMat);
    this.shadowCatcher.position.set(0, 0.015, 2);
    this.shadowCatcher.receiveShadow = true;
    this.scene.add(this.shadowCatcher);

    this.grass = createAurumGrass();
    this.scene.add(this.grass.mesh);

    // Vintage pickup truck facing left (-X) with weathered cab & interior
    const truckParts = createPickupTruck();
    this.truck = truckParts.group;
    this.truckExteriorGlass = truckParts.exteriorGlassGroup;
    this.truckCabBodyParts = truckParts.cabBodyParts;
    this.truck.position.set(-0.8, 0.0, -4.0);
    enableSolidShadows(this.truck, true, true);
    this.scene.add(this.truck);

    this.truckCab = createTruckCab();
    this.truck.add(this.truckCab.group);

    // Farmhouse & porch dog + animated lantern, weathervane, chimney smoke
    const fh = createFarmhouse();
    this.farmhouse = fh.group;
    this.dogTail = fh.tailPivot;
    this.lanternPivot = fh.lanternPivot;
    this.vanePivot = fh.vanePivot;
    this.smokePuffs = fh.smokePuffs;
    this.smokeBaseY = fh.peakY + 0.96;
    this.smokeBaseZ = fh.ridgeZ;
    this.farmhouse.position.set(9.2, 0.0, -4.8);
    this.farmhouse.rotation.y = -0.44;
    enableSolidShadows(this.farmhouse, true, true);
    this.scene.add(this.farmhouse);

    // Heavily destroyed post-apocalyptic town ruins, cracked street debris, dead trees & ruined skyline
    this.ruins = createRuinedEnvironment();
    this.scene.add(this.ruins.group);

    // Embedded CC0 PBR textures for rustic farmyard wood & weathered stone details
    const woodTex = loadEmbeddedTexture('weatheredWood', { repeatX: 2.0, repeatY: 1.0, srgb: true });
    const stoneTex = loadEmbeddedTexture('mossStone', { repeatX: 1.2, repeatY: 1.2, srgb: true });

    const yardDetailsGroup = new THREE.Group();

    // Weathered split-rail wooden farm fence flanking left & right edges
    const fenceMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x4a2915,
      roughness: 0.88,
      metalness: 0.04
    });
    const addFenceRun = (xStart, xEnd, zPos, posts) => {
      const len = xEnd - xStart;
      for (let i = 0; i <= posts; i++) {
        const px = xStart + (len * i) / posts;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.11), fenceMat);
        post.position.set(px, 0.46, zPos + Math.sin(i * 1.9) * 0.05);
        post.rotation.z = Math.sin(i * 2.7) * 0.08;
        yardDetailsGroup.add(post);
      }
      for (const ry of [0.36, 0.72]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.065, 0.055), fenceMat);
        rail.position.set((xStart + xEnd) * 0.5, ry, zPos);
        yardDetailsGroup.add(rail);
      }
    };
    addFenceRun(-22.0, -7.8, -0.4, 5);
    addFenceRun(13.8, 25.0, -1.8, 4);

    // Rustic leaning mailbox near the farm track
    const mbGroup = new THREE.Group();
    const mbPost = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.18, 0.10), fenceMat);
    mbPost.position.set(0, 0.58, 0);
    mbGroup.add(mbPost);
    const mbBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.24), new THREE.MeshStandardMaterial({ color: 0x2b1d15, roughness: 0.55, metalness: 0.58 }));
    mbBox.position.set(0, 1.22, 0);
    mbGroup.add(mbBox);
    const mbFlag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.02), new THREE.MeshBasicMaterial({ color: 0xc23820 }));
    mbFlag.position.set(-0.08, 1.32, 0.13);
    mbGroup.add(mbFlag);
    mbGroup.position.set(-5.8, 0.0, -0.8);
    mbGroup.rotation.z = -0.10;
    yardDetailsGroup.add(mbGroup);

    // Weathered stepping stones leading from farmhouse porch steps out to the cracked road
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x5c412b,
      roughness: 0.86,
      metalness: 0.05
    });
    const wetRockMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x3b281a,
      roughness: 0.42,
      metalness: 0.12
    });
    const steppingStones = [
      { x: 8.20, z: -2.02, rx: 0.54, rz: 0.36, rot: -0.40 },
      { x: 7.90, z: -1.35, rx: 0.48, rz: 0.34, rot: -0.32 },
      { x: 7.56, z: -0.68, rx: 0.56, rz: 0.38, rot: -0.52 },
      { x: 7.26, z:  0.02, rx: 0.46, rz: 0.32, rot: -0.25 },
      { x: 6.90, z:  0.66, rx: 0.52, rz: 0.36, rot: -0.44 },
      { x: 6.52, z:  1.28, rx: 0.45, rz: 0.30, rot: -0.20 },
      { x: 6.18, z:  1.86, rx: 0.42, rz: 0.28, rot: -0.38 }
    ];
    for (let i = 0; i < steppingStones.length; i++) {
      const st = steppingStones[i];
      const flagGeo = new THREE.CylinderGeometry(st.rx * 0.88, st.rx, 0.07, 7);
      flagGeo.scale(1.0, 1.0, st.rz / st.rx);
      const slab = new THREE.Mesh(flagGeo, stoneMat);
      slab.position.set(st.x, 0.022, st.z);
      slab.rotation.y = st.rot;
      slab.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.02;
      yardDetailsGroup.add(slab);
    }

    // Small shoreline rocks & pebble clusters along the curving golden bay edge
    const rockRand = mulberry32(882144);
    const rockGeos = [
      createSculptedRockGeo(0.24, 101),
      createSculptedRockGeo(0.17, 202),
      createSculptedRockGeo(0.12, 303)
    ];
    const shoreRockAnchors = [-10.6, -8.5, -6.2, -4.8, 13.4, 15.2, 17.4, 19.6];
    for (const ax of shoreRockAnchors) {
      const clusterSize = 2 + Math.floor(rockRand() * 3);
      for (let k = 0; k < clusterSize; k++) {
        const rx = ax + (rockRand() - 0.5) * 1.35;
        const shoreZ = getAurumShoreZ(rx);
        const rz = shoreZ + (rockRand() - 0.35) * 0.95;
        const gIdx = Math.floor(rockRand() * rockGeos.length);
        const isWet = rz < shoreZ + 0.32;
        const rock = new THREE.Mesh(rockGeos[gIdx], isWet ? wetRockMat : stoneMat);
        const sc = 0.72 + rockRand() * 0.85;
        rock.scale.set(sc, sc * (0.75 + rockRand() * 0.35), sc);
        rock.position.set(rx, 0.035 * sc, rz);
        rock.rotation.set((rockRand() - 0.5) * 0.25, rockRand() * Math.PI * 2, (rockRand() - 0.5) * 0.25);
        yardDetailsGroup.add(rock);
      }
    }

    // Stacked firewood & weathered chopping stump tucked beside farmhouse right porch
    const woodAccentGroup = new THREE.Group();
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.44, 10), fenceMat);
    stump.position.set(0.0, 0.22, 0.0);
    woodAccentGroup.add(stump);

    const logGeo = new THREE.CylinderGeometry(0.055, 0.060, 0.56, 7);
    logGeo.rotateZ(Math.PI / 2);
    const logRows = [
      { y: 0.06, n: 4, zBase: -0.22 },
      { y: 0.15, n: 3, zBase: -0.17 },
      { y: 0.24, n: 2, zBase: -0.12 }
    ];
    for (const row of logRows) {
      for (let l = 0; l < row.n; l++) {
        const log = new THREE.Mesh(logGeo, fenceMat);
        log.position.set(0.58, row.y, row.zBase + l * 0.115);
        log.rotation.y = (l % 2 === 0 ? 0.03 : -0.04);
        woodAccentGroup.add(log);
      }
    }
    woodAccentGroup.position.set(12.35, 0.0, -3.75);
    woodAccentGroup.rotation.y = -0.44;
    yardDetailsGroup.add(woodAccentGroup);

    const mbStone = new THREE.Mesh(rockGeos[1], stoneMat);
    mbStone.position.set(-5.62, 0.06, -0.65);
    mbStone.scale.set(1.0, 0.72, 0.85);
    yardDetailsGroup.add(mbStone);

    enableSolidShadows(yardDetailsGroup, true, true);
    this.yardDetailsGroup = yardDetailsGroup;
    this.scene.add(yardDetailsGroup);

    // Tall swaying lakeside reeds flanking the bay edges
    this.reeds = createLakesideReeds();
    this.scene.add(this.reeds.mesh);

    // Swirling dirt/dust plumes, wind streaks & 3D tumbling autumn leaves/ash
    this.atmosphere = createAtmosphereFX('aurum');
    this.scene.add(this.atmosphere.group);

    // Subtle wind-blown golden meadow pollen motes
    const pCount = 260;
    const pPos = new Float32Array(pCount * 3);
    const pPhase = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3 + 0] = (Math.random() - 0.5) * 42;
      pPos[i * 3 + 1] = 0.4 + Math.random() * 4.5;
      pPos[i * 3 + 2] = -3.0 + Math.random() * 24;
      pPhase[i] = Math.random() * Math.PI * 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    this.pollenBase = pPos.slice();
    this.pollenPhase = pPhase;
    this.pollenPoints = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xffd084, size: 0.055, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.scene.add(this.pollenPoints);

    // Relativistic golden backlighting from Gargantua (-Z, slightly left) with real-time dynamic shadows
    const rimLight = new THREE.DirectionalLight(0xffb454, 4.4);
    rimLight.position.set(-16, 14, -42);
    rimLight.castShadow = true;
    rimLight.shadow.mapSize.set(1024, 1024);
    rimLight.shadow.camera.near = 4;
    rimLight.shadow.camera.far = 115;
    rimLight.shadow.camera.left = -36;
    rimLight.shadow.camera.right = 36;
    rimLight.shadow.camera.top = 36;
    rimLight.shadow.camera.bottom = -36;
    rimLight.shadow.bias = -0.0005;
    rimLight.shadow.normalBias = 0.025;
    this.scene.add(rimLight);
    this.sunLight = rimLight;

    const hemiLight = new THREE.HemisphereLight(0xb86222, 0x381908, 1.55);
    this.scene.add(hemiLight);

    const frontBounce = new THREE.DirectionalLight(0xe68b3e, 0.95);
    frontBounce.position.set(-10, 8, 22);
    this.scene.add(frontBounce);

    // Register cullable groups & conservative occluders for OcclusionCuller
    this._cullableGroups = [
      ...this.ruins.cullGroups,
      {
        object: this.farmhouse,
        center: new THREE.Vector3(9.2, 2.4, -4.8),
        radius: 5.8,
        isOccluder: true,
        maxDist: 180
      },
      {
        object: this.yardDetailsGroup,
        center: new THREE.Vector3(2.0, 0.6, -1.5),
        radius: 26.0,
        isOccluder: false,
        maxDist: 135
      },
      {
        object: this.reeds.mesh,
        center: new THREE.Vector3(4.0, 0.6, -9.0),
        radius: 24.0,
        isOccluder: false,
        maxDist: 120
      }
    ];

    this.uHome = Math.log(49 / 23) / Math.log(108 / 23);
    this.bhWorldDir = getAurumBHWorldDir();
    this.glowColor = new THREE.Color(0xffb354);
  }

  getCullableGroups() {
    return this._cullableGroups;
  }

  getMeta() {
    return {
      id: 'aurum',
      title: 'Aurum',
      subtitle: 'The last farm before the event horizon',
      homeFocalMm: 49,
      ticks: [23, 26, 34, 49, 75, 108]
    };
  }

  getSingularityWorldDirection() {
    return this.bhWorldDir.clone();
  }

  getGlowColor() {
    return this.glowColor;
  }

  getFirstPersonRig() {
    // Truck sits at (-0.8, 0, -4.0) facing -X; driver sits on +Z looking out windshield (-X) & passenger window (-Z)
    return {
      kind: 'truck-cab',
      label: 'TRUCK CAB',
      seatPos: new THREE.Vector3(-0.88, 1.28, -3.64),
      exitPos: new THREE.Vector3(-0.88, 1.72, -1.65),
      // Yaw around +0.82 looks diagonally forward-right: steering wheel/dash on left, blazing singularity ahead!
      initialYaw: 0.82,
      initialPitch: 0.08,
      walkSpeed: 6.2,
      minY: 1.65,
      maxY: 22.0
    };
  }

  // SPACESHIP removed from Aurum (available exclusively in Abyssus)
  getSpaceshipAnchor() {
    return null;
  }

  computeCameraPose(u) {
    let alt;
    let camX;
    let camZ;
    let targetX;
    let horizonFrac;
    const targetZ = -4.4;
    let horizonRs;

    if (u <= this.uHome) {
      const s = Math.max(0, Math.min(1, (this.uHome - u) / this.uHome));
      alt = 2.09 + 27.91 * Math.pow(s, 2.45);
      const lift = smoothstep(0, 1, s);
      camX = THREE.MathUtils.lerp(1.4, 0.8, lift);
      camZ = THREE.MathUtils.lerp(56.0, 70.0, lift);
      targetX = THREE.MathUtils.lerp(0.8, 1.2, lift);
      horizonFrac = THREE.MathUtils.lerp(0.56, 0.12, lift);
      horizonRs = 17.8 + 0.2 * Math.pow(s, 1.6);
    } else {
      const t = Math.max(0, Math.min(1, (u - this.uHome) / (1 - this.uHome)));
      const zoom = smoothstep(0, 1, t);
      alt = THREE.MathUtils.lerp(2.09, 1.90, zoom);
      camX = THREE.MathUtils.lerp(1.4, 2.2, zoom);
      camZ = THREE.MathUtils.lerp(56.0, 32.8, zoom);
      targetX = THREE.MathUtils.lerp(0.8, 4.3, zoom);
      horizonFrac = THREE.MathUtils.lerp(0.56, 0.42, zoom);
      horizonRs = 17.8;
    }

    const focalMm = 23 * Math.exp(Math.log(108 / 23) * u);
    const pitchTan = horizonFrac * (12 / focalMm);
    const dist = Math.abs(camZ - targetZ);
    const targetY = alt + pitchTan * dist;

    return {
      position: new THREE.Vector3(camX, alt, camZ),
      target: new THREE.Vector3(targetX, targetY, targetZ),
      altitude: alt,
      horizonRs
    };
  }

  update(elapsed, camera, options = {}) {
    const pixelRatio = options.pixelRatio || Math.min(window.devicePixelRatio || 1, 2.0);
    const seatedInCab = Boolean(options.seatedInCab);
    this.truckCab.group.visible = seatedInCab;
    this.truckExteriorGlass.visible = !seatedInCab;
    this.truckCabBodyParts.visible = !seatedInCab;

    this.sky.uniforms.uTime.value = elapsed;
    this.ground.uniforms.uTime.value = elapsed;
    this.grass.uniforms.uTime.value = elapsed;
    this.grass.glintUniforms.uTime.value = elapsed;
    this.grass.glintUniforms.uPixelRatio.value = pixelRatio;
    if (this.reeds) this.reeds.uniforms.uTime.value = elapsed;
    if (this.ruins) this.ruins.update(elapsed);
    if (this.atmosphere) this.atmosphere.update(elapsed, camera, pixelRatio);

    const zDelta = (options.perspective === 'firstperson' && !seatedInCab)
      ? (camera.position.z - 56.0) * 0.14
      : 0.0;
    const baseRs = options.horizonRs || 17.8;
    const effectiveRs = THREE.MathUtils.clamp(baseRs + zDelta, 8.5, 32.0);
    this.sky.uniforms.uHorizonRs.value = effectiveRs;
    this.sky.uniforms.uLensingBoost.value = options.lensingBoost ?? 1.0;

    if (this.dogTail) this.dogTail.rotation.y = Math.sin(elapsed * 3.1) * 0.14;
    if (this.lanternPivot) this.lanternPivot.rotation.z = Math.sin(elapsed * 1.45) * 0.08;
    if (this.vanePivot) this.vanePivot.rotation.y = Math.sin(elapsed * 0.35) * 0.45 + 0.5;
    if (this.truckCab.mirrorCharm && seatedInCab) {
      this.truckCab.mirrorCharm.rotation.z = Math.sin(elapsed * 1.8) * 0.06;
    }
    if (this.smokePuffs) {
      for (const s of this.smokePuffs) {
        const life = (elapsed * 0.22 + s.phase) % 1.0;
        s.mesh.position.set(0.75 + life * 1.85, this.smokeBaseY + life * 2.25, this.smokeBaseZ - life * 0.35);
        s.mesh.scale.setScalar(0.65 + life * 1.8);
        s.mesh.material.opacity = Math.sin(life * Math.PI) * 0.14;
      }
    }
    if (this.pollenPoints && this.pollenBase) {
      const posAttr = this.pollenPoints.geometry.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i < this.pollenPhase.length; i++) {
        const ph = this.pollenPhase[i];
        arr[i * 3 + 0] = this.pollenBase[i * 3 + 0] + Math.sin(elapsed * 0.55 + ph) * 0.9;
        arr[i * 3 + 1] = this.pollenBase[i * 3 + 1] + Math.cos(elapsed * 0.42 + ph * 1.3) * 0.35;
      }
      posAttr.needsUpdate = true;
    }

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
