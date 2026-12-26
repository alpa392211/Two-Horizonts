import * as THREE from 'three';
import { AURUM_SKY_GLSL_COMMON } from '../shaders/aurumSky.js';
import { getAurumRoadCenterZ, getAurumShoreZ } from '../shaders/aurumGround.js';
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

// =========================================================================
// PROCEDURAL WEATHERED APOCALYPTIC PBR CANVAS TEXTURES
// =========================================================================

function createCrackedConcreteTextures() {
  const size = 256;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bctx = cBump.getContext('2d');

  const rand = mulberry32(314159);

  ctx.fillStyle = '#382c24';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Grimy weathered concrete blotches & soot streaks
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + rand() * 22;
    const v = Math.floor(32 + rand() * 48);
    ctx.fillStyle = `rgba(${v + 12}, ${v + 4}, ${v - 4}, ${0.08 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(95 + rand() * 65);
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.16)`;
    bctx.fillRect(x, y, r * 0.8, r * 0.8);
  }

  // Subtle horizontal concrete formwork seams + soot drips
  for (let y = 32; y < size; y += 64) {
    ctx.fillStyle = 'rgba(12, 7, 4, 0.42)';
    ctx.fillRect(0, y, size, 2);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, y, size, 2);
  }
  for (let i = 0; i < 24; i++) {
    const sx = rand() * size;
    const sy = rand() * size * 0.6;
    const sh = 24 + rand() * 90;
    const grad = ctx.createLinearGradient(0, sy, 0, sy + sh);
    grad.addColorStop(0, 'rgba(14, 8, 5, 0.45)');
    grad.addColorStop(1, 'rgba(14, 8, 5, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sy, 3 + rand() * 6, sh);
  }

  // Deep fractured concrete cracks
  for (let c = 0; c < 14; c++) {
    let px = rand() * size;
    let py = rand() * size;
    ctx.strokeStyle = 'rgba(10, 5, 3, 0.85)';
    ctx.lineWidth = 1.1 + rand() * 1.3;
    bctx.strokeStyle = '#181818';
    bctx.lineWidth = 2.0;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(px, py);
    bctx.moveTo(px, py);
    const steps = 6 + Math.floor(rand() * 8);
    for (let s = 0; s < steps; s++) {
      px += (rand() - 0.5) * 28;
      py += (rand() - 0.35) * 26;
      ctx.lineTo(px, py);
      bctx.lineTo(px, py);
    }
    ctx.stroke();
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.0, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.0, 2.0);

  return { map, bumpMap };
}

function createRuinedBrickTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(271828);

  ctx.fillStyle = '#1c110b';
  ctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off;
      const y = r * rh;
      const tone = 0.65 + rand() * 0.55;
      const scorched = rand() < 0.22 ? 0.45 : 1.0;
      const rr = Math.floor(82 * tone * scorched);
      const gg = Math.floor(38 * tone * scorched);
      const bb = Math.floor(24 * tone * scorched);
      ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      ctx.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
    }
  }

  // Soot & rubble dust smudges
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(14, 7, 4, ${0.15 + rand() * 0.28})`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 6 + rand() * 20, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 2.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrackedAsphaltTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(7331);

  ctx.fillStyle = '#1a1411';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const v = Math.floor(18 + rand() * 34);
    ctx.fillStyle = `rgb(${v + 5},${v + 1},${v - 2})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  // Fractures
  for (let c = 0; c < 12; c++) {
    let px = rand() * size;
    let py = rand() * size;
    ctx.strokeStyle = 'rgba(6, 3, 2, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 6; s++) {
      px += (rand() - 0.5) * 36;
      py += (rand() - 0.5) * 36;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRustedMetalTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(665544);

  ctx.fillStyle = '#24150e';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 240; i++) {
    const isRust = rand() < 0.62;
    ctx.fillStyle = isRust
      ? `rgba(${85 + Math.floor(rand() * 55)}, ${34 + Math.floor(rand() * 24)}, 14, ${0.18 + rand() * 0.35})`
      : `rgba(22, 14, 10, ${0.20 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 4 + rand() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDeadBarkTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(192837);

  ctx.fillStyle = '#1b1009';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 3) {
    const shade = 20 + Math.floor(rand() * 32);
    ctx.fillStyle = `rgb(${shade + 10}, ${shade}, ${Math.max(4, shade - 10)})`;
    ctx.fillRect(x, 0, 2 + rand() * 2, size);
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = 'rgba(7, 3, 1, 0.72)';
    ctx.fillRect(rand() * size, rand() * size, 2, 16 + rand() * 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 3.0);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadSignTexture(kind) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(kind === 'stop' ? 4141 : 8282);

  if (kind === 'stop') {
    ctx.fillStyle = '#5c1810';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#a89680';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, size - 16, size - 16);
    ctx.fillStyle = '#b4a28b';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', size / 2, size / 2 + 2);
  } else {
    ctx.fillStyle = '#7e5516';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#1a1109';
    ctx.lineWidth = 7;
    ctx.strokeRect(10, 10, size - 20, size - 20);
    ctx.fillStyle = '#1b1109';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', size / 2, size / 2 + 4);
  }
  // Rust & bullet-hole weathering
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(34, 15, 7, ${0.22 + rand() * 0.45})`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 2 + rand() * 11, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function enableShadowsRecursive(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
      if (child.geometry && !child.geometry.boundingSphere) {
        child.geometry.computeBoundingSphere();
      }
    }
  });
}

// =========================================================================
// HEAVILY COLLAPSED RUINED TOWN BUILDING BUILDER
// =========================================================================
function createCollapsedWallMesh(width, height, thickness, windowCols, seed, mat, darkInteriorMat) {
  const rand = mulberry32(seed);
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);

  // Jagged torn broken top profile (heavily destroyed silhouette!)
  const rightH = height * (0.42 + rand() * 0.52);
  shape.lineTo(width * 0.5, rightH);

  const jagSteps = 7;
  for (let i = jagSteps - 1; i >= 1; i--) {
    const t = i / jagSteps;
    const x = -width * 0.5 + t * width;
    const crater = Math.sin(t * Math.PI) * (rand() < 0.55 ? -height * 0.28 : height * 0.14);
    const y = Math.max(height * 0.22, Math.min(height, height * (0.58 + rand() * 0.42) + crater));
    shape.lineTo(x, y);
  }
  const leftH = height * (0.45 + rand() * 0.50);
  shape.lineTo(-width * 0.5, leftH);
  shape.closePath();

  // Punch hollow blasted window openings into the wall
  const floors = Math.max(1, Math.floor(height / 2.65));
  for (let f = 0; f < floors; f++) {
    const wy = 1.05 + f * 2.55;
    if (wy + 1.3 > Math.min(leftH, rightH) * 0.92) continue;
    for (let c = 0; c < windowCols; c++) {
      if (rand() < 0.22) continue;
      const wx = -width * 0.5 + ((c + 0.5) / windowCols) * width;
      const ww = Math.min(1.08, (width / windowCols) * 0.52);
      const wh = 1.25;
      const hole = new THREE.Path();
      hole.moveTo(wx - ww * 0.5, wy);
      hole.lineTo(wx + ww * 0.5, wy);
      hole.lineTo(wx + ww * 0.5, wy + wh);
      hole.lineTo(wx - ww * 0.5, wy + wh);
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, leftH, rightH };
}

function createCollapsedBuilding({
  x,
  z,
  rotY,
  width,
  depth,
  height,
  seed,
  wallMat,
  rebarMat,
  rubbleMat,
  slabMat,
  darkMat
}) {
  const rand = mulberry32(seed);
  const bGroup = new THREE.Group();
  bGroup.position.set(x, 0, z);
  bGroup.rotation.y = rotY;

  const t = 0.34;
  const colsFront = Math.max(2, Math.round(width / 2.2));
  const colsSide = Math.max(1, Math.round(depth / 2.3));

  // Front jagged blasted facade
  const front = createCollapsedWallMesh(width, height, t, colsFront, seed + 11, wallMat, darkMat);
  front.mesh.position.set(0, 0, depth * 0.5);
  bGroup.add(front.mesh);

  // Back wall (often partially collapsed lower)
  const back = createCollapsedWallMesh(width, height * (0.65 + rand() * 0.32), t, colsFront, seed + 23, wallMat, darkMat);
  back.mesh.position.set(0, 0, -depth * 0.5);
  bGroup.add(back.mesh);

  // Left & right side walls (sometimes one side completely blown away!)
  const left = createCollapsedWallMesh(depth, height * (0.55 + rand() * 0.42), t, colsSide, seed + 37, wallMat, darkMat);
  left.mesh.rotation.y = Math.PI / 2;
  left.mesh.position.set(-width * 0.5, 0, 0);
  bGroup.add(left.mesh);

  if (rand() > 0.25) {
    const right = createCollapsedWallMesh(depth, height * (0.35 + rand() * 0.48), t, colsSide, seed + 51, wallMat, darkMat);
    right.mesh.rotation.y = Math.PI / 2;
    right.mesh.position.set(width * 0.5, 0, 0);
    bGroup.add(right.mesh);
  }

  // Collapsed caved-in concrete floor / roof slab slumped diagonally inside the ruin
  const cavedSlab = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.88, 0.24, depth * 0.84),
    slabMat
  );
  cavedSlab.position.set((rand() - 0.5) * 0.4, Math.min(height * 0.42, 2.3), (rand() - 0.5) * 0.3);
  cavedSlab.rotation.set(0.28 + rand() * 0.26, (rand() - 0.5) * 0.14, (rand() - 0.5) * 0.38);
  bGroup.add(cavedSlab);

  // Broken roof I-beams / rafters poking out of upper story
  const beamCount = 3 + Math.floor(rand() * 3);
  for (let b = 0; b < beamCount; b++) {
    const beamLen = depth * (0.45 + rand() * 0.45);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, beamLen), rebarMat);
    beam.position.set(
      (rand() - 0.5) * width * 0.72,
      height * (0.50 + rand() * 0.30),
      (rand() - 0.5) * depth * 0.35
    );
    beam.rotation.set((rand() - 0.5) * 0.55, (rand() - 0.5) * 0.25, (rand() - 0.5) * 0.45);
    bGroup.add(beam);
  }

  // Exposed rusty rebar rods jutting chaotically from broken wall tops & corner columns
  const rebarGeo = new THREE.CylinderGeometry(0.018, 0.020, 1.15, 5);
  const rebarCount = 9 + Math.floor(rand() * 7);
  for (let r = 0; r < rebarCount; r++) {
    const rod = new THREE.Mesh(rebarGeo, rebarMat);
    const onFront = rand() < 0.6;
    const rx = onFront ? (rand() - 0.5) * width * 0.92 : (rand() < 0.5 ? -width * 0.5 : width * 0.5);
    const rz = onFront ? (rand() < 0.5 ? depth * 0.5 : -depth * 0.5) : (rand() - 0.5) * depth * 0.92;
    const ry = height * (0.48 + rand() * 0.42);
    rod.position.set(rx, ry, rz);
    rod.rotation.set((rand() - 0.5) * 1.1, rand() * Math.PI, (rand() - 0.5) * 1.1);
    bGroup.add(rod);
  }

  // Crumbled rubble mounds & fallen concrete chunks piled around the collapsed walls
  const rubbleChunkGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const chunkCount = 12 + Math.floor(rand() * 8);
  for (let k = 0; k < chunkCount; k++) {
    const isSlab = rand() < 0.28;
    const piece = isSlab
      ? new THREE.Mesh(new THREE.BoxGeometry(0.9 + rand() * 1.1, 0.18, 0.7 + rand() * 0.9), slabMat)
      : new THREE.Mesh(rubbleChunkGeo, rubbleMat);
    const ang = rand() * Math.PI * 2;
    const dist = 0.55 + rand() * 0.65;
    const px = Math.cos(ang) * width * 0.52 * dist;
    const pz = Math.sin(ang) * depth * 0.52 * dist;
    const sc = 0.45 + rand() * 1.15;
    if (!isSlab) piece.scale.set(sc * 1.3, sc * 0.52, sc * 1.1);
    piece.position.set(px, isSlab ? 0.18 + rand() * 0.35 : sc * 0.22, pz);
    piece.rotation.set((rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.7);
    bGroup.add(piece);
  }

  enableShadowsRecursive(bGroup, true, true);
  const radius = Math.hypot(width * 0.6, height * 0.6, depth * 0.6) + 1.5;
  return {
    object: bGroup,
    center: new THREE.Vector3(x, height * 0.45, z),
    radius,
    isOccluder: true,
    maxDist: 160
  };
}

// =========================================================================
// SHATTERED / DEAD WIND-BENT TREE BUILDER
// =========================================================================
function createDeadTree({ x, z, height, leanX, leanZ, seed, barkMat }) {
  const rand = mulberry32(seed);
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const trunkSegs = 4;
  let curX = 0;
  let curY = 0;
  let curZ = 0;
  const baseR = 0.14 + height * 0.022;

  for (let i = 0; i < trunkSegs; i++) {
    const t0 = i / trunkSegs;
    const t1 = (i + 1) / trunkSegs;
    const segH = (height / trunkSegs) * (0.92 + rand() * 0.20);
    const rBot = baseR * (1.0 - t0 * 0.62);
    const rTop = baseR * (1.0 - t1 * 0.68);

    const dx = leanX * segH * (0.35 + t0 * 0.6) + (rand() - 0.5) * 0.18;
    const dz = leanZ * segH * (0.35 + t0 * 0.6) + (rand() - 0.5) * 0.16;

    const segGeo = new THREE.CylinderGeometry(rTop, rBot, segH, 7);
    const seg = new THREE.Mesh(segGeo, barkMat);
    seg.position.set(curX + dx * 0.5, curY + segH * 0.5, curZ + dz * 0.5);
    seg.rotation.z = -Math.atan2(dx, segH);
    seg.rotation.x = Math.atan2(dz, segH);
    tree.add(seg);

    curX += dx;
    curY += segH * 0.94;
    curZ += dz;

    // Forked gnarled dead branches starting mid-trunk
    if (i >= 1) {
      const bCount = i === trunkSegs - 1 ? 3 : 2;
      for (let b = 0; b < bCount; b++) {
        const bAng = (b / bCount) * Math.PI * 2 + rand() * 1.4 + i;
        const bLen = height * (0.26 + rand() * 0.24) * (1.0 - t0 * 0.35);
        const bTilt = 0.55 + rand() * 0.55;
        const bR = rTop * 0.55;

        const branch = new THREE.Mesh(new THREE.CylinderGeometry(bR * 0.28, bR, bLen, 5), barkMat);
        const bx = Math.cos(bAng) * Math.sin(bTilt) * bLen * 0.5;
        const by = Math.cos(bTilt) * bLen * 0.5;
        const bz = Math.sin(bAng) * Math.sin(bTilt) * bLen * 0.5;
        branch.position.set(curX + bx, curY + by, curZ + bz);
        branch.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(bx, by, bz).normalize()
        );
        tree.add(branch);

        // Secondary broken twig offshoot
        if (rand() < 0.72) {
          const twigLen = bLen * (0.45 + rand() * 0.35);
          const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, bR * 0.42, twigLen, 4), barkMat);
          const tx = bx * 1.45 + (rand() - 0.5) * 0.45;
          const ty = by * 1.45 + 0.25 + rand() * 0.35;
          const tz = bz * 1.45 + (rand() - 0.5) * 0.45;
          twig.position.set(curX + tx, curY + ty, curZ + tz);
          twig.rotation.set((rand() - 0.5) * 1.4, rand() * Math.PI, (rand() - 0.5) * 1.4);
          tree.add(twig);
        }
      }
    }
  }

  // Exposed gnarled roots gripping the cracked earth
  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + rand() * 0.8;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.22, baseR * 0.55, 0.72, 5), barkMat);
    root.position.set(Math.cos(a) * 0.28, 0.14, Math.sin(a) * 0.28);
    root.rotation.z = -Math.cos(a) * 1.05;
    root.rotation.x = Math.sin(a) * 1.05;
    tree.add(root);
  }

  enableShadowsRecursive(tree, true, true);
  return {
    object: tree,
    center: new THREE.Vector3(x, height * 0.5, z),
    radius: height * 0.78,
    isOccluder: false,
    maxDist: 120
  };
}

// =========================================================================
// RUSTED BURNT-OUT WRECKED CAR HUSK
// =========================================================================
function createWreckedCar({ x, z, rotY, tiltZ, rustMat, darkMat }) {
  const car = new THREE.Group();
  car.position.set(x, 0, z);
  car.rotation.set(0.04, rotY, tiltZ);

  // Crushed rusted chassis & hood
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.58, 1.62), rustMat);
  lowerBody.position.set(0, 0.46, 0);
  car.add(lowerBody);

  // Caved-in burnt cabin shell (hollow window feel using dark pillar frame)
  const cabinCore = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.48, 1.46), darkMat);
  cabinCore.position.set(0.16, 0.94, 0);
  cabinCore.rotation.z = -0.05;
  car.add(cabinCore);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 1.48), rustMat);
  roof.position.set(0.18, 1.20, 0);
  roof.rotation.z = -0.08;
  car.add(roof);

  // Twisted popped-open hood lid
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 1.50), rustMat);
  hood.position.set(-1.26, 0.88, 0.04);
  hood.rotation.z = 0.24;
  hood.rotation.y = 0.07;
  car.add(hood);

  // Remaining deflated tires / rusted wheel hubs (one missing!)
  const wheelGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.20, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const wheels = [
    [-1.22, 0.26, 0.80],
    [-1.22, 0.26, -0.80],
    [1.24, 0.26, -0.80]
  ];
  for (const [wx, wy, wz] of wheels) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(wx, wy, wz);
    car.add(w);
  }

  enableShadowsRecursive(car, true, true);
  return {
    object: car,
    center: new THREE.Vector3(x, 0.7, z),
    radius: 2.6,
    isOccluder: false,
    maxDist: 105
  };
}

// =========================================================================
// DISTANT DESTROYED CITY SKYLINE SILHOUETTES (GOLDEN HAZE SHADER)
// =========================================================================
function createDistantRuinedSkyline() {
  const skyGroup = new THREE.Group();
  const rand = mulberry32(554433);

  // Custom atmospheric shader matching AURUM_SKY_GLSL_COMMON so distant sheared skyscrapers melt into dusk haze
  const skylineMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      ${AURUM_SKY_GLSL_COMMON}

      void main() {
        vec3 toPt = vWorldPos - cameraPosition;
        float dist = max(length(toPt), 0.001);
        float xzLen = length(toPt.xz);
        vec2 dirXZ = (xzLen > 0.001) ? (toPt.xz / xzLen) : vec2(0.0, -1.0);
        float el = asin(clamp(toPt.y / dist, -1.0, 1.0));
        vec3 hz = aurumHorizonColor(dirXZ);

        // Exact background sky & low-altitude horizon band at this ray's elevation
        vec3 skyDark = mix(vec3(0.015, 0.005, 0.0012), vec3(0.0022, 0.0007, 0.0002), smoothstep(0.02, 0.24, el));
        float horizBand = exp(-max(el, 0.0) / 0.030);
        vec3 localAtmos = skyDark + hz * horizBand * 0.58;

        // Subtle hollow broken skyscraper window gaps
        float wx = step(0.32, fract(vWorldPos.x * 0.42)) * step(fract(vWorldPos.x * 0.42), 0.80);
        float wy = step(0.34, fract(vWorldPos.y * 0.36)) * step(fract(vWorldPos.y * 0.36), 0.78);
        float winMask = wx * wy * smoothstep(2.0, 5.5, vWorldPos.y);

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(-toPt);
        float rim = smoothstep(0.0, 0.9, dot(N, normalize(vec3(-0.35, 0.22, -0.9))));
        float fres = pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0), 0.001), 3.0);

        // Deep charred charcoal-umber silhouette (never brighter than the dark sky behind it!)
        vec3 darkTower = vec3(0.011, 0.0045, 0.0018);
        darkTower += hz * (rim * 0.045 + fres * 0.035) * (0.18 + 0.82 * horizBand);

        // Blown-out hollow windows reveal faint dusk atmosphere behind the ruins
        vec3 baseCol = mix(darkTower, localAtmos * 0.72, winMask * 0.45);

        // Warm golden horizon haze hugs ONLY the lower base near ground/water, fading cleanly to dark dusk above
        float baseMist = exp(-max(vWorldPos.y, 0.0) * 0.24) * 0.62;
        float distFade = clamp(1.0 - exp(-dist * 0.0042), 0.0, 0.45);
        vec3 col = mix(baseCol, localAtmos, clamp(baseMist + distFade * (0.28 + 0.72 * horizBand), 0.0, 0.82));

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `
  });

  // Flanking far-left & far-right ruined city skylines (leaves central Gargantua silhouette 100% open!)
  const towers = [
    // Left ruined city district (x: -86 .. -27, z: -48 .. -84)
    { x: -82, z: -64, w: 9.0, d: 7.5, h: 24, lean:  0.04 },
    { x: -71, z: -56, w: 6.8, d: 6.6, h: 19, lean: -0.07 },
    { x: -62, z: -72, w: 9.6, d: 8.0, h: 28, lean:  0.02 },
    { x: -53, z: -58, w: 6.0, d: 6.0, h: 16, lean:  0.09 },
    { x: -45, z: -68, w: 8.2, d: 7.2, h: 22, lean: -0.04 },
    { x: -37, z: -55, w: 5.5, d: 5.5, h: 13, lean:  0.06 },
    { x: -30, z: -66, w: 6.2, d: 5.8, h: 15, lean: -0.03 },
    // Right ruined city district (x: +29 .. +88, z: -48 .. -84)
    { x:  31, z: -64, w: 5.8, d: 5.8, h: 14, lean: -0.05 },
    { x:  39, z: -56, w: 6.6, d: 6.2, h: 18, lean:  0.08 },
    { x:  48, z: -70, w: 8.6, d: 7.5, h: 25, lean: -0.03 },
    { x:  57, z: -59, w: 6.4, d: 6.0, h: 17, lean:  0.05 },
    { x:  66, z: -74, w: 9.8, d: 8.2, h: 29, lean: -0.06 },
    { x:  76, z: -60, w: 7.4, d: 6.8, h: 21, lean:  0.03 },
    { x:  85, z: -68, w: 8.0, d: 7.0, h: 23, lean: -0.04 }
  ];

  for (let i = 0; i < towers.length; i++) {
    const t = towers[i];
    const tGroup = new THREE.Group();
    tGroup.position.set(t.x, -0.5, t.z);
    tGroup.rotation.z = t.lean;
    tGroup.rotation.y = (rand() - 0.5) * 0.35;

    // Lower intact shaft
    const lowerH = t.h * (0.58 + rand() * 0.22);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(t.w, lowerH, t.d), skylineMat);
    shaft.position.y = lowerH * 0.5;
    tGroup.add(shaft);

    // Sheared jagged upper broken half-tier
    const upperW = t.w * (0.45 + rand() * 0.32);
    const upperH = t.h - lowerH;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(upperW, upperH, t.d * 0.72), skylineMat);
    upper.position.set((rand() < 0.5 ? -1 : 1) * (t.w - upperW) * 0.45, lowerH + upperH * 0.42, 0);
    tGroup.add(upper);

    // Skeletal steel frame girders & antennas poking from the blasted roof
    const girderCount = 3 + Math.floor(rand() * 3);
    for (let g = 0; g < girderCount; g++) {
      const gh = 2.5 + rand() * 5.5;
      const girder = new THREE.Mesh(new THREE.BoxGeometry(0.32, gh, 0.32), skylineMat);
      girder.position.set((rand() - 0.5) * t.w * 0.78, lowerH + gh * 0.45, (rand() - 0.5) * t.d * 0.55);
      girder.rotation.z = (rand() - 0.5) * 0.28;
      tGroup.add(girder);
    }

    skyGroup.add(tGroup);
  }

  return skyGroup;
}

// =========================================================================
// MAIN EXPORT: createRuinedEnvironment()
// =========================================================================
export function createRuinedEnvironment() {
  const group = new THREE.Group();
  const cullGroups = [];
  const rand = mulberry32(991177);

  // Combine offline CC0 embedded textures + procedural ruined PBR textures
  const stoneTex = loadEmbeddedTexture('mossStone', { repeatX: 1.8, repeatY: 1.8, srgb: true });
  const woodTex = loadEmbeddedTexture('weatheredWood', { repeatX: 1.5, repeatY: 2.0, srgb: true });
  const metalTex = loadEmbeddedTexture('metalDeck', { repeatX: 2.0, repeatY: 2.0, srgb: true });

  const { map: concreteMap, bumpMap: concreteBump } = createCrackedConcreteTextures();
  const brickMap = createRuinedBrickTexture();
  const asphaltMap = createCrackedAsphaltTexture();
  const rustMap = createRustedMetalTexture();
  const barkMap = createDeadBarkTexture();

  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteMap,
    bumpMap: concreteBump,
    bumpScale: 0.06,
    color: 0x765c48,
    roughness: 0.90,
    metalness: 0.05
  });

  const brickMat = new THREE.MeshStandardMaterial({
    map: brickMap,
    bumpMap: concreteBump,
    bumpScale: 0.05,
    color: 0x7a4832,
    roughness: 0.92,
    metalness: 0.04
  });

  const slabMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0x5c4738,
    roughness: 0.92,
    metalness: 0.05
  });

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltMap,
    color: 0x3b312a,
    roughness: 0.94,
    metalness: 0.04
  });

  const rebarMat = new THREE.MeshStandardMaterial({
    map: rustMap,
    color: 0x62301a,
    roughness: 0.78,
    metalness: 0.55
  });

  const poleMetalMat = new THREE.MeshStandardMaterial({
    map: metalTex,
    color: 0x3b2d26,
    roughness: 0.68,
    metalness: 0.64
  });

  const woodPoleMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0x452817,
    roughness: 0.90,
    metalness: 0.04
  });

  const barkMat = new THREE.MeshStandardMaterial({
    map: barkMap,
    color: 0x462a18,
    roughness: 0.93,
    metalness: 0.03
  });

  const darkCharMat = new THREE.MeshStandardMaterial({
    color: 0x120905,
    roughness: 0.88,
    metalness: 0.16
  });

  // -------------------------------------------------------------------------
  // 1. HEAVILY DESTROYED FLANKING TOWN BLOCKS (left & right of farmstead)
  // -------------------------------------------------------------------------
  const buildingSpecs = [
    // Left ruined town block (x: -36 .. -10)
    { x: -12.6, z: -9.8,  rotY:  0.14, width: 6.4, depth: 5.2, height: 6.8, useBrick: true,  seed: 1011 },
    { x: -20.8, z: -11.2, rotY: -0.09, width: 8.2, depth: 6.0, height: 9.2, useBrick: false, seed: 1022 },
    { x: -30.5, z: -12.5, rotY:  0.22, width: 9.0, depth: 6.8, height: 11.4, useBrick: false, seed: 1033 },
    { x: -16.8, z:  4.2,  rotY:  0.06, width: 6.8, depth: 5.4, height: 5.6, useBrick: true,  seed: 1044 },
    { x: -28.4, z:  6.4,  rotY: -0.18, width: 7.8, depth: 5.8, height: 7.8, useBrick: false, seed: 1055 },

    // Right ruined town block (x: +17 .. +42)
    { x:  18.8, z: -9.6,  rotY: -0.24, width: 6.6, depth: 5.4, height: 6.4, useBrick: true,  seed: 2011 },
    { x:  27.5, z: -11.5, rotY:  0.11, width: 8.6, depth: 6.4, height: 9.8, useBrick: false, seed: 2022 },
    { x:  38.0, z: -13.2, rotY: -0.15, width: 9.4, depth: 6.8, height: 12.2, useBrick: false, seed: 2033 },
    { x:  22.2, z:  6.6,  rotY: -0.10, width: 7.2, depth: 5.6, height: 6.2, useBrick: true,  seed: 2044 }
  ];

  for (const spec of buildingSpecs) {
    const b = createCollapsedBuilding({
      ...spec,
      wallMat: spec.useBrick ? brickMat : concreteMat,
      rebarMat,
      rubbleMat: slabMat,
      slabMat: concreteMat,
      darkMat: darkCharMat
    });
    group.add(b.object);
    cullGroups.push(b);
  }

  // -------------------------------------------------------------------------
  // 2. BUCKLED ASPHALT SLABS, SHATTERED CURBS, SIGNS & BROKEN STREETLAMPS
  // -------------------------------------------------------------------------
  const roadPropsLeft = new THREE.Group();
  const roadPropsRight = new THREE.Group();

  // Buckled / heaved asphalt slabs & shattered concrete curb chunks lining the road
  for (let x = -34; x <= 36; x += 2.6) {
    // Keep immediate pickup truck tire zone & porch steps clear
    if (x > -3.4 && x < 2.2) continue;
    const roadZ = getAurumRoadCenterZ(x);
    const side = x < 0 ? roadPropsLeft : roadPropsRight;

    // Broken concrete curb blocks along both road edges
    for (const edgeSign of [-1, 1]) {
      if (rand() < 0.35) continue;
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.95 + rand() * 0.9, 0.16, 0.24),
        slabMat
      );
      curb.position.set(
        x + (rand() - 0.5) * 0.6,
        0.06,
        roadZ + edgeSign * (2.25 + (rand() - 0.5) * 0.28)
      );
      curb.rotation.set((rand() - 0.5) * 0.16, (rand() - 0.5) * 0.32, (rand() - 0.5) * 0.18);
      side.add(curb);
    }

    // Occasional heaved / buckled broken asphalt slab right on the street shoulder
    if (rand() < 0.42) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(1.25 + rand() * 0.95, 0.10, 0.85 + rand() * 0.65),
        asphaltMat
      );
      slab.position.set(
        x + (rand() - 0.5) * 0.8,
        0.04,
        roadZ + (rand() - 0.5) * 3.4
      );
      slab.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI, (rand() - 0.5) * 0.16);
      side.add(slab);
    }
  }

  // Rusted leaning road signs along the cracked road
  const stopTex = createRoadSignTexture('stop');
  const warnTex = createRoadSignTexture('warn');
  const signSpecs = [
    { x: -6.9, zOff:  2.45, rotY:  0.32, tilt: -0.22, kind: 'stop' },
    { x: 14.2, zOff:  2.40, rotY: -0.45, tilt:  0.26, kind: 'warn' },
    { x: -18.2, zOff: -2.45, rotY: 0.65, tilt: -0.34, kind: 'warn' }
  ];
  for (const s of signSpecs) {
    const sg = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 2.25, 6), poleMetalMat);
    pole.position.y = 1.12;
    sg.add(pole);

    const plateMat = new THREE.MeshStandardMaterial({
      map: s.kind === 'stop' ? stopTex : warnTex,
      roughness: 0.65,
      metalness: 0.38
    });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.03), plateMat);
    plate.position.set(0, 2.08, 0.03);
    if (s.kind === 'warn') plate.rotation.z = Math.PI / 4;
    sg.add(plate);

    sg.position.set(s.x, 0, getAurumRoadCenterZ(s.x) + s.zOff);
    sg.rotation.set(0.08, s.rotY, s.tilt);
    (s.x < 0 ? roadPropsLeft : roadPropsRight).add(sg);
  }

  // Bent & broken streetlamp poles (one faintly flickering warm amber sodium bulb!)
  let flickeringBulbMat = null;
  let flickeringLight = null;

  const lampSpecs = [
    { x: -8.6,  zOff: -2.55, rotY:  0.15, tiltZ:  0.16, tiltX:  0.08, flickering: true },
    { x: -22.5, zOff: -2.55, rotY:  0.05, tiltZ: -0.32, tiltX:  0.14, flickering: false },
    { x:  16.4, zOff:  2.55, rotY: Math.PI - 0.18, tiltZ: -0.18, tiltX: -0.10, flickering: false },
    { x:  29.2, zOff:  2.55, rotY: Math.PI + 0.10, tiltZ:  0.42, tiltX:  0.22, flickering: false }
  ];

  for (const lp of lampSpecs) {
    const lg = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 5.4, 8), poleMetalMat);
    shaft.position.y = 2.7;
    lg.add(shaft);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 1.45, 6), poleMetalMat);
    arm.rotation.z = Math.PI / 2 - 0.22;
    arm.position.set(0.68, 5.25, 0);
    lg.add(arm);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.24), poleMetalMat);
    hood.position.set(1.32, 5.38, 0);
    lg.add(hood);

    if (lp.flickering) {
      flickeringBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 0.78, 0.22) });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), flickeringBulbMat);
      bulb.position.set(1.32, 5.29, 0);
      lg.add(bulb);

      flickeringLight = new THREE.PointLight(0xff9c38, 2.8, 13.0, 1.8);
      flickeringLight.position.set(1.32, 5.05, 0);
      lg.add(flickeringLight);
    }

    lg.position.set(lp.x, 0, getAurumRoadCenterZ(lp.x) + lp.zOff);
    lg.rotation.set(lp.tiltX, lp.rotY, lp.tiltZ);
    (lp.x < 0 ? roadPropsLeft : roadPropsRight).add(lg);
  }

  // Toppled & leaning utility poles with drooping snapped power cables
  const utilityPoles = [
    { x: -14.8, z: getAurumRoadCenterZ(-14.8) + 2.75, tiltZ: -0.22, tiltX: 0.09 },
    { x: -26.4, z: getAurumRoadCenterZ(-26.4) + 2.85, tiltZ:  0.34, tiltX: -0.14 },
    { x:  21.5, z: getAurumRoadCenterZ(21.5) - 2.75,  tiltZ:  0.25, tiltX: 0.11 },
    { x:  33.6, z: getAurumRoadCenterZ(33.6) - 2.80,  tiltZ: -0.44, tiltX: -0.18 }
  ];
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x160c07 });
  for (let i = 0; i < utilityPoles.length; i++) {
    const up = utilityPoles[i];
    const pg = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.125, 6.4, 7), woodPoleMat);
    pole.position.y = 3.2;
    pg.add(pole);
    const crossarm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 1.55), woodPoleMat);
    crossarm.position.set(0, 5.85, 0);
    pg.add(crossarm);
    pg.position.set(up.x, 0, up.z);
    pg.rotation.set(up.tiltX, 0, up.tiltZ);

    // Drooping snapped cable trailing down toward the broken street
    const snapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 5.82, 0.55),
      new THREE.Vector3(1.1, 3.3, 0.95),
      new THREE.Vector3(2.2, 0.8, 1.35)
    ]);
    const snapCable = new THREE.Mesh(new THREE.TubeGeometry(snapCurve, 12, 0.016, 4, false), cableMat);
    pg.add(snapCable);

    (up.x < 0 ? roadPropsLeft : roadPropsRight).add(pg);
  }

  // Intact sagging catenary cable spanning between left poles 0 and 1
  const catCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-14.2, 5.5, utilityPoles[0].z),
    new THREE.Vector3(-20.4, 3.6, (utilityPoles[0].z + utilityPoles[1].z) * 0.5 + 0.4),
    new THREE.Vector3(-25.2, 5.1, utilityPoles[1].z)
  ]);
  roadPropsLeft.add(new THREE.Mesh(new THREE.TubeGeometry(catCurve, 16, 0.018, 4, false), cableMat));

  enableShadowsRecursive(roadPropsLeft, true, true);
  enableShadowsRecursive(roadPropsRight, true, true);
  group.add(roadPropsLeft);
  group.add(roadPropsRight);

  cullGroups.push(
    { object: roadPropsLeft, center: new THREE.Vector3(-18, 2.5, -2.5), radius: 22, isOccluder: false, maxDist: 145 },
    { object: roadPropsRight, center: new THREE.Vector3(24, 2.5, 0.5), radius: 22, isOccluder: false, maxDist: 145 }
  );

  // -------------------------------------------------------------------------
  // 3. RUSTED BURNT-OUT WRECKED CAR HUSKS ALONG THE SHATTERED ROAD
  // -------------------------------------------------------------------------
  const carSpecs = [
    { x: -10.8, z: getAurumRoadCenterZ(-10.8) + 0.65, rotY:  0.42, tiltZ: -0.07 },
    { x: -24.2, z: getAurumRoadCenterZ(-24.2) - 0.55, rotY: -0.28, tiltZ:  0.11 },
    { x:  18.2, z: getAurumRoadCenterZ(18.2)  + 0.45, rotY:  2.78, tiltZ: -0.09 }
  ];
  for (const cs of carSpecs) {
    const wreck = createWreckedCar({ ...cs, rustMat: rebarMat, darkMat: darkCharMat });
    group.add(wreck.object);
    cullGroups.push(wreck);
  }

  // -------------------------------------------------------------------------
  // 4. 22 SHATTERED / DEAD WIND-BENT TREES & FALLEN LOGS (árboles)
  // -------------------------------------------------------------------------
  const treeSpecs = [
    // Iconic wind-bent silhouettes framing left & right edges (clear central view of truck/house/Gargantua!)
    { x: -7.5,  z:  1.4,  h: 4.9, lx:  0.22, lz:  0.10 },
    { x: -11.4, z:  4.6,  h: 5.8, lx:  0.28, lz:  0.08 },
    { x: -15.6, z: -2.6,  h: 5.2, lx:  0.25, lz:  0.12 },
    { x: -19.2, z:  8.8,  h: 6.3, lx:  0.30, lz:  0.06 },
    { x: -23.8, z:  2.4,  h: 5.5, lx:  0.20, lz:  0.14 },
    { x: -27.5, z: -4.8,  h: 6.0, lx:  0.32, lz:  0.09 },
    { x: -33.0, z:  3.2,  h: 6.4, lx:  0.24, lz:  0.11 },
    { x: -9.8,  z: 14.5,  h: 4.8, lx:  0.26, lz:  0.05 },
    { x: -18.5, z: 18.2,  h: 5.6, lx:  0.22, lz:  0.08 },
    { x: -26.0, z: 16.0,  h: 5.2, lx:  0.29, lz:  0.10 },
    { x: -5.4,  z: 22.5,  h: 4.4, lx:  0.18, lz:  0.06 },

    // Right town & yard dead wind-bent trees
    { x: 14.8,  z: -2.2,  h: 5.1, lx:  0.24, lz:  0.10 },
    { x: 16.5,  z:  5.4,  h: 5.9, lx:  0.27, lz:  0.09 },
    { x: 20.6,  z: -2.8,  h: 5.3, lx:  0.21, lz:  0.12 },
    { x: 24.4,  z:  3.2,  h: 6.2, lx:  0.30, lz:  0.07 },
    { x: 28.8,  z: -3.5,  h: 5.7, lx:  0.26, lz:  0.11 },
    { x: 32.5,  z:  7.8,  h: 6.4, lx:  0.23, lz:  0.08 },
    { x: 36.2,  z: -1.8,  h: 5.6, lx:  0.28, lz:  0.10 },
    { x: 12.2,  z: 14.8,  h: 4.7, lx:  0.22, lz:  0.06 },
    { x: 21.8,  z: 16.4,  h: 5.5, lx:  0.25, lz:  0.08 },
    { x: 15.2,  z: 24.0,  h: 4.9, lx:  0.20, lz:  0.05 },
    { x: -14.0, z: 27.5,  h: 5.1, lx:  0.24, lz:  0.07 }
  ];

  const treeClusterLeft = new THREE.Group();
  const treeClusterRight = new THREE.Group();
  for (let i = 0; i < treeSpecs.length; i++) {
    const ts = treeSpecs[i];
    // Ensure tree sits safely on land above shoreline
    const safeZ = Math.max(ts.z, getAurumShoreZ(ts.x) + 1.1);
    const t = createDeadTree({
      x: ts.x,
      z: safeZ,
      height: ts.h,
      leanX: ts.lx,
      leanZ: ts.lz,
      seed: 7000 + i * 37,
      barkMat
    });
    if (ts.x < 0) treeClusterLeft.add(t.object);
    else treeClusterRight.add(t.object);
  }

  // 4 fallen shattered dead logs resting among the yard & roadside rubble
  const fallenLogs = [
    { x: -8.9,  z:  4.2, len: 3.1, rotY:  0.55 },
    { x: -17.4, z: -0.4, len: 3.6, rotY: -0.38 },
    { x:  15.6, z:  8.5, len: 2.9, rotY:  1.12 },
    { x:  25.2, z:  0.2, len: 3.4, rotY: -0.74 }
  ];
  for (const fl of fallenLogs) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, fl.len, 7), barkMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = fl.rotY;
    log.position.set(fl.x, 0.13, fl.z);
    log.castShadow = true;
    log.receiveShadow = true;
    (fl.x < 0 ? treeClusterLeft : treeClusterRight).add(log);
  }

  group.add(treeClusterLeft);
  group.add(treeClusterRight);
  cullGroups.push(
    { object: treeClusterLeft, center: new THREE.Vector3(-18, 3.2, 8), radius: 26, isOccluder: false, maxDist: 145 },
    { object: treeClusterRight, center: new THREE.Vector3(24, 3.2, 8), radius: 25, isOccluder: false, maxDist: 145 }
  );

  // -------------------------------------------------------------------------
  // 5. DISTANT DESTROYED CITY SKYLINE SILHOUETTES
  // -------------------------------------------------------------------------
  const skyline = createDistantRuinedSkyline();
  group.add(skyline);
  cullGroups.push({
    object: skyline,
    center: new THREE.Vector3(0, 16, -64),
    radius: 95,
    isOccluder: false,
    maxDist: 260
  });

  return {
    group,
    cullGroups,
    update(elapsed) {
      // Subtle erratic apocalyptic flickering on the damaged roadside streetlamp
      if (flickeringBulbMat && flickeringLight) {
        const s1 = Math.sin(elapsed * 9.3) * Math.sin(elapsed * 23.7);
        const s2 = Math.sin(elapsed * 3.1 + 1.4);
        const on = s2 > -0.25 ? (s1 > -0.55 ? 1.0 : 0.22) : 0.10;
        flickeringLight.intensity = 2.6 * on;
        flickeringBulbMat.color.setRGB(1.45 * on, 0.78 * on, 0.22 * on);
      }
    }
  };
}
