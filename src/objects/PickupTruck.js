import * as THREE from 'three';
import { loadEmbeddedTexture } from '../textures/embeddedTextures.js';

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

function createNoiseGrid(gridSize, rand) {
  const g = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < g.length; i++) g[i] = rand();
  return g;
}

function sampleTileNoise(grid, gridSize, u, v) {
  const x = ((u % 1) + 1) % 1 * gridSize;
  const y = ((v % 1) + 1) % 1 * gridSize;
  const x0 = Math.floor(x) % gridSize;
  const y0 = Math.floor(y) % gridSize;
  const x1 = (x0 + 1) % gridSize;
  const y1 = (y0 + 1) % gridSize;
  const fx = x - Math.floor(x);
  const fy = y - Math.floor(y);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = grid[y0 * gridSize + x0];
  const n10 = grid[y0 * gridSize + x1];
  const n01 = grid[y1 * gridSize + x0];
  const n11 = grid[y1 * gridSize + x1];
  return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
}

// Weathered exterior body patina: continuous fBm rust/dust mottling & fine scratches (zero oval polka dots)
function createExteriorTruckTextures() {
  const size = 256;
  const rand = mulberry32(6143);
  const g1 = createNoiseGrid(6, rand);
  const g2 = createNoiseGrid(18, rand);
  const g3 = createNoiseGrid(44, rand);

  const cCan = document.createElement('canvas');
  cCan.width = size;
  cCan.height = size;
  const ctx = cCan.getContext('2d');
  const cImg = ctx.createImageData(size, size);

  const rCan = document.createElement('canvas');
  rCan.width = size;
  rCan.height = size;
  const rCtx = rCan.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const lowerDust = Math.max(0, (v - 0.52) / 0.48);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const fbm = sampleTileNoise(g1, 6, u, v) * 0.50
                + sampleTileNoise(g2, 18, u, v) * 0.34
                + sampleTileNoise(g3, 44, u, v) * 0.16;
      const rust = Math.max(0, Math.min(1, (fbm - 0.56) * 2.8));

      const r = 20 + rust * 34 + lowerDust * 18;
      const g = 11 + rust * 14 + lowerDust * 11;
      const b = 7 + rust * 6 + lowerDust * 6;

      const idx = (y * size + x) * 4;
      cImg.data[idx + 0] = Math.min(255, Math.round(r));
      cImg.data[idx + 1] = Math.min(255, Math.round(g));
      cImg.data[idx + 2] = Math.min(255, Math.round(b));
      cImg.data[idx + 3] = 255;

      const rv = Math.min(255, Math.round(115 + rust * 96 + lowerDust * 54));
      rImg.data[idx + 0] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Fine horizontal brush/branch scratches along fenders
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 44;
    ctx.strokeStyle = 'rgba(84, 58, 38, 0.16)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rand() - 0.5) * 4);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(cCan);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { map, roughnessMap };
}

function createTruckBodySideShape() {
  const s = new THREE.Shape();

  const frontX = -2.28;
  const rearX = 2.26;
  const bottomY = 0.34;
  const beltY = 1.04;
  const hoodY = 1.01;

  const fAxle = -1.42;
  const rAxle = 1.38;
  const archR = 0.45;

  s.moveTo(frontX, bottomY + 0.04);
  s.lineTo(fAxle - archR, bottomY);
  s.absarc(fAxle, 0.39, archR, Math.PI, 0, true);
  s.lineTo(rAxle - archR, bottomY);
  s.absarc(rAxle, 0.39, archR, Math.PI, 0, true);
  s.lineTo(rearX, bottomY + 0.06);
  s.lineTo(rearX, beltY);
  s.lineTo(0.44, beltY);
  s.lineTo(0.44, hoodY);
  s.lineTo(-0.96, hoodY);
  s.quadraticCurveTo(-1.68, hoodY + 0.015, frontX + 0.06, hoodY - 0.04);
  s.quadraticCurveTo(frontX, hoodY - 0.08, frontX, hoodY - 0.16);
  s.closePath();

  return s;
}

function createWheel(tireMat, rimMat, hubRingMat, chromeMat) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.25, 28), tireMat);
  tire.rotation.x = Math.PI / 2;
  wheel.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.265, 22), rimMat);
  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.016, 10, 28), hubRingMat);
  ring.position.z = 0.132;
  wheel.add(ring);

  const ringBack = ring.clone();
  ringBack.position.z = -0.132;
  wheel.add(ringBack);

  // 5-lug nut ring detail on both outer & inner faces
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.295, 6), chromeMat);
    lug.rotation.x = Math.PI / 2;
    lug.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0);
    wheel.add(lug);
  }

  const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.30, 16), rimMat);
  centerCap.rotation.x = Math.PI / 2;
  wheel.add(centerCap);

  return wheel;
}

export function createPickupTruck() {
  const group = new THREE.Group();
  const exteriorGlassGroup = new THREE.Group();
  const cabBodyParts = new THREE.Group();

  const patina = createExteriorTruckTextures();
  const weatheredWoodTex = loadEmbeddedTexture('weatheredWood', { repeatX: 2.0, repeatY: 1.0, srgb: true });

  const bodyMat = new THREE.MeshStandardMaterial({
    map: patina.map,
    roughnessMap: patina.roughnessMap,
    color: 0x6a442e,
    roughness: 0.44,
    metalness: 0.56
  });
  const darkUnderMat = new THREE.MeshStandardMaterial({ color: 0x050201, roughness: 0.84, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x090402, roughness: 0.14, metalness: 0.84 });
  const chromeTrimMat = new THREE.MeshStandardMaterial({
    map: patina.map,
    color: 0x9c744c,
    roughness: 0.26,
    metalness: 0.90
  });
  const woodBedMat = new THREE.MeshStandardMaterial({
    map: weatheredWoodTex,
    color: 0x4c2916,
    roughness: 0.86,
    metalness: 0.05
  });
  const tarpMat = new THREE.MeshStandardMaterial({ color: 0x241811, roughness: 0.92, metalness: 0.04 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0604, roughness: 0.88, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x180e08, roughness: 0.44, metalness: 0.68 });
  const hubRingMat = new THREE.MeshStandardMaterial({ color: 0xb88f62, roughness: 0.22, metalness: 0.92 });

  const headlightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.98, 0.62) });
  const markerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 0.56, 0.12) });
  const taillightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 0.14, 0.06) });

  const width = 1.66;
  const wallT = 0.12;

  const sideShape = createTruckBodySideShape();
  const sideGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: wallT,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 3
  });

  const leftSide = new THREE.Mesh(sideGeo, bodyMat);
  leftSide.position.z = width * 0.5 - wallT;
  group.add(leftSide);

  const rightSide = new THREE.Mesh(sideGeo, bodyMat);
  rightSide.position.z = -width * 0.5;
  group.add(rightSide);

  // Gently crowned vintage hood (softens boxy front silhouette!)
  const hoodProfile = new THREE.Shape();
  hoodProfile.moveTo(-2.26, 0.56);
  hoodProfile.lineTo(-0.94, 0.56);
  hoodProfile.lineTo(-0.94, 1.02);
  hoodProfile.quadraticCurveTo(-1.62, 1.055, -2.20, 0.995);
  hoodProfile.quadraticCurveTo(-2.28, 0.96, -2.27, 0.86);
  hoodProfile.closePath();

  const hoodGeo = new THREE.ExtrudeGeometry(hoodProfile, {
    depth: width - wallT * 1.5,
    bevelEnabled: true,
    bevelThickness: 0.030,
    bevelSize: 0.024,
    bevelSegments: 4,
    curveSegments: 18
  });
  hoodGeo.translate(0, 0, -(width - wallT * 1.5) * 0.5);
  const hoodCore = new THREE.Mesh(hoodGeo, bodyMat);
  group.add(hoodCore);

  // Contoured hood center chrome spear
  const hoodSpear = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 1.04, 6, 10), chromeTrimMat);
  hoodSpear.rotation.z = Math.PI / 2 - 0.025;
  hoodSpear.position.set(-1.58, 1.042, 0);
  group.add(hoodSpear);

  // Front chrome radiator grille slats
  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.30, width * 0.56), darkUnderMat);
  grilleFrame.position.set(-2.27, 0.72, 0);
  group.add(grilleFrame);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, width * 0.52), chromeTrimMat);
    slat.position.set(-2.285, 0.62 + i * 0.068, 0);
    group.add(slat);
  }

  // Twin vintage round headlights, chrome bezels, amber marker lights, taillights & rounded A-pillars
  for (const s of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 10, 22), chromeTrimMat);
    bezel.rotation.y = Math.PI / 2;
    bezel.position.set(-2.29, 0.76, s * 0.60);
    group.add(bezel);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.098, 18), headlightMat);
    lens.rotation.y = -Math.PI / 2;
    lens.position.set(-2.295, 0.76, s * 0.60);
    group.add(lens);

    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.10), markerMat);
    marker.position.set(-2.28, 0.58, s * 0.62);
    group.add(marker);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.075), taillightMat);
    tail.position.set(2.265, 0.76, s * 0.72);
    group.add(tail);

    // Side beltline chrome molding strip
    const strip = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.022, 0.025), chromeTrimMat);
    strip.position.set(-0.02, 0.87, s * (width * 0.5 + 0.015));
    group.add(strip);

    // Door handle
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.14, 6, 10), chromeTrimMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.18, 0.94, s * (width * 0.5 + 0.028));
    group.add(handle);

    // Side mirror
    const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.14, 8), bodyMat);
    mirrorStem.rotation.x = Math.PI / 2;
    mirrorStem.position.set(-0.78, 1.11, s * (width * 0.5 + 0.05));
    group.add(mirrorStem);
    const mirrorHead = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.055, 6, 10), chromeTrimMat);
    mirrorHead.scale.set(0.55, 1.0, 1.0);
    mirrorHead.position.set(-0.77, 1.15, s * (width * 0.5 + 0.12));
    group.add(mirrorHead);

    // Smoothly contoured sloped A-pillar
    const aPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.64, 8, 12), bodyMat);
    aPillar.position.set(-0.80, 1.30, s * (width * 0.5 - 0.11));
    aPillar.rotation.z = -0.52;
    group.add(aPillar);
  }

  // Slender whip radio antenna on front-right fender (-Z)
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.008, 0.88, 6), chromeTrimMat);
  antenna.position.set(-1.12, 1.44, -width * 0.5 + 0.08);
  antenna.rotation.z = -0.06;
  group.add(antenna);

  // Rear exhaust tailpipe under bumper
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.42, 10), chromeTrimMat);
  exhaust.rotation.z = Math.PI / 2;
  exhaust.position.set(2.22, 0.31, 0.48);
  group.add(exhaust);

  // Cargo bed wooden planks + rolled canvas tarp & weathered wooden supply crate
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.14, width - wallT * 1.4), darkUnderMat);
  bedFloor.position.set(1.34, 0.62, 0);
  group.add(bedFloor);

  for (let p = 0; p < 6; p++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.025, 0.19), woodBedMat);
    plank.position.set(1.34, 0.70, -0.55 + p * 0.22);
    group.add(plank);
  }

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.66), woodBedMat);
  crate.position.set(0.84, 0.92, -0.26);
  crate.rotation.y = 0.08;
  group.add(crate);

  const tarp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.96, 12), tarpMat);
  tarp.rotation.x = Math.PI / 2;
  tarp.rotation.z = 0.05;
  tarp.position.set(1.56, 0.87, 0.10);
  group.add(tarp);

  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, width - 0.06), bodyMat);
  tailgate.position.set(2.21, 0.83, 0);
  group.add(tailgate);

  const frameRail = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.14, 0.72), darkUnderMat);
  frameRail.position.set(0.0, 0.43, 0);
  group.add(frameRail);

  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.10, width - 0.12), darkUnderMat);
  cabFloor.position.set(-0.24, 0.54, 0);
  group.add(cabFloor);

  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.46, width - 0.06), bodyMat);
  cabBase.position.set(-0.26, 0.78, 0);
  cabBodyParts.add(cabBase);
  group.add(cabBodyParts);

  // Gently crowned rounded vintage pickup cab roof (replaces sharp rectangular slab!)
  const roofProfile = new THREE.Shape();
  roofProfile.moveTo(-0.71, 1.525);
  roofProfile.quadraticCurveTo(-0.62, 1.605, -0.16, 1.615);
  roofProfile.quadraticCurveTo(0.32, 1.605, 0.43, 1.525);
  roofProfile.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofProfile, {
    depth: width - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 18
  });
  roofGeo.translate(0, 0, -(width - 0.16) * 0.5);
  const cabRoof = new THREE.Mesh(roofGeo, bodyMat);
  group.add(cabRoof);

  const cabRearWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, width - 0.14), bodyMat);
  cabRearWall.position.set(0.39, 1.29, 0);
  group.add(cabRearWall);

  // Opaque exterior glass blocks (hidden when seated inside cab)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.64, width - 0.24), glassMat);
  windshield.position.set(-0.79, 1.29, 0);
  windshield.rotation.z = -0.52;
  exteriorGlassGroup.add(windshield);

  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.48, width - 0.22), glassMat);
  sideGlass.position.set(-0.18, 1.28, 0);
  exteriorGlassGroup.add(sideGlass);
  group.add(exteriorGlassGroup);

  // Rounded chrome front & rear vintage bumpers
  const frontBumper = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, width - 0.02, 8, 14), chromeTrimMat);
  frontBumper.rotation.x = Math.PI / 2;
  frontBumper.scale.set(1.05, 1.0, 0.92);
  frontBumper.position.set(-2.34, 0.43, 0);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, width - 0.02, 8, 14), chromeTrimMat);
  rearBumper.rotation.x = Math.PI / 2;
  rearBumper.scale.set(1.05, 1.0, 0.94);
  rearBumper.position.set(2.33, 0.44, 0);
  group.add(rearBumper);

  const wheelCoords = [
    [-1.42, 0.375, width * 0.5 - 0.11],
    [-1.42, 0.375, -width * 0.5 + 0.11],
    [1.38, 0.375, width * 0.5 - 0.11],
    [1.38, 0.375, -width * 0.5 + 0.11]
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const wheel = createWheel(tireMat, rimMat, hubRingMat, chromeTrimMat);
    wheel.position.set(wx, wy, wz);
    group.add(wheel);
  }

  // Enable dynamic shadows on all solid truck meshes
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return { group, exteriorGlassGroup, cabBodyParts };
}
