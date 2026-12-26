import * as THREE from 'three';

function createShingleTextures() {
  const width = 512;
  const height = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#24130a';
  ctx.fillRect(0, 0, width, height);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, width, height);

  const rows = 20;
  const cols = 12;
  const rowH = height / rows;
  const colW = width / cols;

  let seed = 9182;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const tone = 0.72 + rnd() * 0.56;
      const red = Math.round(58 * tone);
      const green = Math.round(30 * tone);
      const blue = Math.round(14 * tone);
      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);

      // Subtle shingle grain streaks
      ctx.fillStyle = `rgba(255, 190, 120, ${0.03 + rnd() * 0.05})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, 2);

      // Dark overlap shadow at bottom edge of each shingle row
      ctx.fillStyle = 'rgba(8, 3, 1, 0.72)';
      ctx.fillRect(x, y + rowH - 3, colW, 3);

      const bVal = Math.round(115 + rnd() * 110);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x + 1, y + 1, colW - 2, rowH - 3);
      bctx.fillStyle = '#181818';
      bctx.fillRect(x, y + rowH - 3, colW, 3);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 2.4);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 2.4);

  return { map, bumpMap };
}

function createClapboardTexture() {
  const width = 256;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#26140b';
  ctx.fillRect(0, 0, width, height);

  const planks = 18;
  const pH = height / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * pH;
    const grad = ctx.createLinearGradient(0, y, 0, y + pH);
    grad.addColorStop(0.0, '#160a05');
    grad.addColorStop(0.18, '#381e11');
    grad.addColorStop(0.86, '#29150b');
    grad.addColorStop(1.0, '#110703');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, width, pH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.0);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowTexture(cols = 2, rows = 3, isDoor = false) {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Warm tungsten interior glow gradient
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.08, w * 0.5, h * 0.5, h * 0.72);
  grad.addColorStop(0.0, '#fff7dc');
  grad.addColorStop(0.45, '#ffd485');
  grad.addColorStop(0.85, '#df8a32');
  grad.addColorStop(1.0, '#9c4b14');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (isDoor) {
    // Solid lower wood kick panel on the front door
    ctx.fillStyle = '#1b0b04';
    ctx.fillRect(0, h * 0.54, w, h * 0.46);
    ctx.fillStyle = '#33170a';
    ctx.fillRect(22, h * 0.6, w - 44, h * 0.32);
  } else {
    // Subtle dark mullion bars
    ctx.fillStyle = '#1c0c05';
    const barW = 10;
    for (let c = 1; c < cols; c++) {
      const x = (w / cols) * c - barW * 0.5;
      ctx.fillRect(x, 0, barW, h);
    }
    for (let r = 1; r < rows; r++) {
      const y = (h / rows) * r - barW * 0.5;
      ctx.fillRect(0, y, w, barW);
    }
  }

  // Outer window casing shadow
  ctx.strokeStyle = '#150803';
  ctx.lineWidth = 18;
  ctx.strokeRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPorchDog() {
  const dog = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x160a04,
    roughness: 0.78,
    metalness: 0.05
  });

  // Torso (aligned along X, facing -X toward the pickup truck)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 6, 10), mat);
  torso.rotation.z = Math.PI / 2;
  torso.position.set(0, 0.27, 0);
  dog.add(torso);

  // Chest & Neck angled forward-upward (-X)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.17, 8), mat);
  neck.position.set(-0.17, 0.36, 0);
  neck.rotation.z = 0.45;
  dog.add(neck);

  // Head & Snout
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), mat);
  head.position.set(-0.22, 0.44, 0);
  dog.add(head);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 8), mat);
  snout.rotation.z = Math.PI / 2 + 0.12;
  snout.position.set(-0.295, 0.425, 0);
  dog.add(snout);

  // Two pointed upright ears
  const earGeo = new THREE.ConeGeometry(0.02, 0.075, 5);
  const earL = new THREE.Mesh(earGeo, mat);
  earL.position.set(-0.195, 0.515, 0.035);
  earL.rotation.z = 0.15;
  dog.add(earL);

  const earR = new THREE.Mesh(earGeo, mat);
  earR.position.set(-0.195, 0.515, -0.035);
  earR.rotation.z = 0.15;
  dog.add(earR);

  // Four slender legs
  const legGeo = new THREE.CylinderGeometry(0.019, 0.015, 0.25, 6);
  const legPositions = [
    [-0.12, 0.125, 0.045],
    [-0.12, 0.125, -0.045],
    [0.13, 0.125, 0.045],
    [0.13, 0.125, -0.045]
  ];
  for (const [lx, ly, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, mat);
    leg.position.set(lx, ly, lz);
    dog.add(leg);
  }

  // Tail pivot for subtle gentle wagging
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0.18, 0.30, 0);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.018, 0.18, 6), mat);
  tail.position.set(0.06, 0.05, 0);
  tail.rotation.z = -0.82;
  tailPivot.add(tail);
  dog.add(tailPivot);

  return { dog, tailPivot };
}

export function createFarmhouse() {
  const group = new THREE.Group();

  const { map: shingleMap, bumpMap: shingleBump } = createShingleTextures();
  const clapboardMap = createClapboardTexture();

  const sidingMat = new THREE.MeshStandardMaterial({
    map: clapboardMap,
    color: 0x7d4626,
    roughness: 0.78,
    metalness: 0.08
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e0d06,
    roughness: 0.72,
    metalness: 0.12
  });

  const roofMat = new THREE.MeshStandardMaterial({
    map: shingleMap,
    bumpMap: shingleBump,
    bumpScale: 0.05,
    color: 0xa25e32,
    roughness: 0.62,
    metalness: 0.12
  });

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x160904,
    roughness: 0.88,
    metalness: 0.04
  });

  const window2x3Mat = new THREE.MeshBasicMaterial({
    map: createWindowTexture(2, 3, false),
    color: new THREE.Color(1.48, 1.18, 0.78)
  });

  const window2x2Mat = new THREE.MeshBasicMaterial({
    map: createWindowTexture(2, 2, false),
    color: new THREE.Color(1.52, 1.22, 0.82)
  });

  const doorMat = new THREE.MeshBasicMaterial({
    map: createWindowTexture(1, 1, true),
    color: new THREE.Color(1.55, 1.24, 0.82)
  });

  // Dimensions carefully proportioned to aurum_house_close.png:
  // Total roof span X: [-3.55, +3.15] (6.7m wide); Left porch bay open between X: [-3.35, -1.85]!
  // Cabin body X: [-1.85, +2.95] (4.8m wide), Z: [-2.1, +1.15] (3.25m deep), wall height: 2.35m
  const cabinW = 4.8;
  const cabinD = 3.25;
  const wallH = 2.35;
  const cabinCenterX = 0.55;
  const cabinCenterZ = -0.475;
  const deckH = 0.24;

  // Raised wooden porch deck spanning the entire front, open left porch bay, and covered right porch
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.35, deckH, 4.35), deckMat);
  deck.position.set(0.18, deckH * 0.5, -0.15);
  group.add(deck);

  // Main cabin rectangular walls
  const cabinBody = new THREE.Mesh(new THREE.BoxGeometry(cabinW, wallH, cabinD), sidingMat);
  cabinBody.position.set(cabinCenterX, deckH + wallH * 0.5, cabinCenterZ);
  group.add(cabinBody);

  // Triangular gable walls (left at X = -1.85, right at X = +2.95)
  const ridgeZ = cabinCenterZ;
  const ridgeY = deckH + 4.35;
  const eaveY = deckH + wallH;
  const halfD = cabinD * 0.5;

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfD, 0);
  gableShape.lineTo(halfD, 0);
  gableShape.lineTo(0, ridgeY - eaveY);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: cabinW,
    bevelEnabled: false
  });
  // Extrude runs along +Z; rotate so triangle lies in YZ plane and extrudes along +X
  gableGeo.rotateY(Math.PI / 2);
  const atticGable = new THREE.Mesh(gableGeo, sidingMat);
  atticGable.position.set(-1.85, eaveY, cabinCenterZ);
  group.add(atticGable);

  // Sweeping pitched roof extending over the front porch AND open left porch bay!
  // Front roof slope runs from ridge (Z = -0.475, Y = ridgeY) down past wall eave to porch front eave (Z = +2.05)
  const roofStartX = -3.65;
  const roofEndX = 3.25;
  const roofSpanX = roofEndX - roofStartX;
  const roofCenterX = (roofStartX + roofEndX) * 0.5;

  const frontDropZ = 2.05 - ridgeZ; // ~2.525
  const frontSlopeDropY = (ridgeY - eaveY) * (frontDropZ / halfD);
  const frontEaveY = ridgeY - frontSlopeDropY; // ~1.48 above ground -> porch clearance ~1.24 + adjust slope!
  // Wait: let's keep porch eave height realistic (~2.15m above deck!) by using a graceful bell-cast / gentler porch roof or higher ridge!
  // Check aurum_house_close.png proportions:
  // Porch eave sits right at ~2.1m above deck; ridge is ~4.55m above deck; dormers sit mid-slope!
  const porchEaveY = deckH + 2.02;
  const porchEaveZ = 2.02;
  const peakY = deckH + 4.65;

  // Build clean roof prism using custom two-plane thick roof slabs
  function addRoofSlope(zTop, yTop, zBot, yBot, overhangX0, overhangX1) {
    const dz = zBot - zTop;
    const dy = yBot - yTop;
    const len = Math.hypot(dz, dy);
    const angle = Math.atan2(dy, dz);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(overhangX1 - overhangX0, 0.14, len),
      roofMat
    );
    slab.position.set((overhangX0 + overhangX1) * 0.5, (yTop + yBot) * 0.5, (zTop + zBot) * 0.5);
    slab.rotation.x = -angle;
    group.add(slab);
  }

  // Front sweeping roof (covers open left bay + front porch + main roof)
  addRoofSlope(ridgeZ, peakY, porchEaveZ, porchEaveY, roofStartX, roofEndX);
  // Back roof slope
  const backEaveZ = cabinCenterZ - halfD - 0.35;
  const backEaveY = deckH + wallH - 0.12;
  addRoofSlope(ridgeZ, peakY, backEaveZ, backEaveY, roofStartX, roofEndX);

  // Fill triangular open gable end on the left side under the extended roof?
  // Look at aurum_house_close.png: NO wall on the far-left open porch! The roof extends leftward supported by posts,
  // and you see bright golden sky/horizon right through the left porch bay behind the dog!
  // Add thin horizontal porch fascia beam along front eave & left eave
  const frontBeam = new THREE.Mesh(
    new THREE.BoxGeometry(roofSpanX - 0.12, 0.14, 0.14),
    darkTrimMat
  );
  frontBeam.position.set(roofCenterX, porchEaveY - 0.04, porchEaveZ - 0.06);
  group.add(frontBeam);

  // Porch posts along the front (leftmost open bay post, middle-left post, center-right posts)
  const postHeight = porchEaveY - deckH;
  const postGeo = new THREE.BoxGeometry(0.11, postHeight, 0.11);
  const postXs = [-3.35, -1.85, 0.05, 1.55, 2.95];
  for (const px of postXs) {
    const post = new THREE.Mesh(postGeo, darkTrimMat);
    post.position.set(px, deckH + postHeight * 0.5, porchEaveZ - 0.08);
    group.add(post);
  }
  // Back-left corner post for open left bay
  const backLeftPost = new THREE.Mesh(postGeo, darkTrimMat);
  backLeftPost.position.set(-3.35, deckH + postHeight * 0.5, cabinCenterZ - halfD + 0.08);
  group.add(backLeftPost);

  // Brick Chimney rising cleanly above ridge
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.42), darkTrimMat);
  chimney.position.set(0.75, peakY + 0.28, ridgeZ);
  group.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), darkTrimMat);
  chimneyCap.position.set(0.75, peakY + 0.87, ridgeZ);
  group.add(chimneyCap);

  // Soft rising chimney smoke wisps drifting gently in the wind
  const smokePuffs = [];
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xc29268,
    transparent: true,
    opacity: 0.14,
    depthWrite: false
  });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18 + i * 0.05, 8, 8), smokeMat.clone());
    puff.position.set(0.75, peakY + 1.05 + i * 0.34, ridgeZ);
    group.add(puff);
    smokePuffs.push({ mesh: puff, phase: i / 6 });
  }

  // Rooftop galvanized weathervane (spins gently in the wind)
  const vanePivot = new THREE.Group();
  vanePivot.position.set(-1.35, peakY + 0.48, ridgeZ);
  const vanePole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.68, 6), darkTrimMat);
  vanePole.position.set(0, -0.22, 0);
  vanePivot.add(vanePole);
  const vaneArrow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.032, 0.016), darkTrimMat);
  vaneArrow.position.set(0, 0.12, 0);
  vanePivot.add(vaneArrow);
  const vaneTail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.016), darkTrimMat);
  vaneTail.position.set(0.30, 0.14, 0);
  vanePivot.add(vaneTail);
  group.add(vanePivot);

  // Two Front Roof Dormers (aligned over front roof slope)
  function addDormer(x) {
    const dGroup = new THREE.Group();
    const dw = 0.96;
    const dh = 0.88;
    const dd = 1.15;

    const body = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, dd), sidingMat);
    body.position.set(0, 0, 0);
    dGroup.add(body);

    // Pitched dormer gable roof
    const dRoofGeo = new THREE.ConeGeometry(0.72, 1.25, 4);
    dRoofGeo.rotateY(Math.PI / 4);
    dRoofGeo.scale(0.85, 0.42, 1.0);
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, dd + 0.22), roofMat);
    leftSlope.position.set(-0.27, dh * 0.5 + 0.14, 0.06);
    leftSlope.rotation.z = 0.58;
    dGroup.add(leftSlope);

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, dd + 0.22), roofMat);
    rightSlope.position.set(0.27, dh * 0.5 + 0.14, 0.06);
    rightSlope.rotation.z = -0.58;
    dGroup.add(rightSlope);

    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.68), window2x2Mat);
    win.position.set(0, -0.02, dd * 0.5 + 0.012);
    dGroup.add(win);

    dGroup.position.set(x, deckH + 3.46, 0.46);
    group.add(dGroup);
  }
  addDormer(-0.75);
  addDormer(1.18);

  // Front facade glowing windows & door (on Z = cabinCenterZ + halfD = 1.15)
  const frontWallZ = cabinCenterZ + halfD + 0.015;
  const winY = deckH + 1.08;

  function addWindow(x, y, z, w, h, mat, rotY = 0) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05), darkTrimMat);
    frame.position.set(x, y, z);
    frame.rotation.y = rotY;
    group.add(frame);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    pane.position.set(
      x + Math.sin(rotY) * 0.028,
      y,
      z + Math.cos(rotY) * 0.028
    );
    pane.rotation.y = rotY;
    group.add(pane);
  }

  // Left double window
  addWindow(-1.25, winY, frontWallZ, 0.50, 1.05, window2x3Mat);
  addWindow(-0.68, winY, frontWallZ, 0.50, 1.05, window2x3Mat);

  // Front glass-top door
  addWindow(0.18, deckH + 0.92, frontWallZ, 0.66, 1.72, doorMat);

  // Right pair of single tall windows
  addWindow(1.18, winY, frontWallZ, 0.52, 1.05, window2x3Mat);
  addWindow(2.22, winY, frontWallZ, 0.52, 1.05, window2x3Mat);

  // Right gable end windows (attic + lower floor)
  const rightWallX = cabinCenterX + cabinW * 0.5 + 0.015;
  addWindow(rightWallX, deckH + 3.25, cabinCenterZ, 0.54, 0.78, window2x2Mat, Math.PI / 2);
  addWindow(rightWallX, winY, cabinCenterZ + 0.55, 0.52, 1.02, window2x3Mat, Math.PI / 2);
  addWindow(rightWallX, winY, cabinCenterZ - 0.55, 0.52, 1.02, window2x3Mat, Math.PI / 2);

  // Projecting covered right-side porch roof & slender corner posts (matches aurum_t0.png right silhouette)
  const sidePorchW = 0.92;
  const sidePorchD = 3.55;
  const sideRoof = new THREE.Mesh(new THREE.BoxGeometry(sidePorchW, 0.11, sidePorchD), roofMat);
  sideRoof.position.set(rightWallX + sidePorchW * 0.45, porchEaveY + 0.14, cabinCenterZ + 0.18);
  sideRoof.rotation.z = -0.26;
  group.add(sideRoof);

  const sidePostH = porchEaveY - deckH;
  const sidePostGeo = new THREE.BoxGeometry(0.10, sidePostH, 0.10);
  for (const pz of [cabinCenterZ - 1.38, cabinCenterZ + 0.18, cabinCenterZ + 1.72]) {
    const sp = new THREE.Mesh(sidePostGeo, darkTrimMat);
    sp.position.set(rightWallX + sidePorchW - 0.10, deckH + sidePostH * 0.5, pz);
    group.add(sp);
  }

  // The little dog standing in the open left porch bay facing LEFT toward the pickup truck
  const { dog, tailPivot } = buildPorchDog();
  dog.position.set(-2.62, deckH, 0.65);
  group.add(dog);

  // Wooden porch railing & balusters along open-left and front porch bays (leaves front door steps open!)
  const railH = deckH + 0.86;
  const addRailSpan = (x0, x1, z) => {
    const len = Math.abs(x1 - x0);
    const cx = (x0 + x1) * 0.5;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.055, 0.075), darkTrimMat);
    topBar.position.set(cx, railH, z);
    group.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.055), darkTrimMat);
    botBar.position.set(cx, deckH + 0.14, z);
    group.add(botBar);
    const count = Math.max(2, Math.floor(len / 0.24));
    for (let i = 1; i < count; i++) {
      const bx = x0 + (len * i) / count;
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.72, 0.032), darkTrimMat);
      bal.position.set(bx, deckH + 0.50, z);
      group.add(bal);
    }
  };
  addRailSpan(-3.32, -1.88, porchEaveZ - 0.08);
  addRailSpan(-1.82, -0.22, porchEaveZ - 0.08);
  addRailSpan(0.72, 1.52, porchEaveZ - 0.08);
  addRailSpan(1.58, 2.92, porchEaveZ - 0.08);

  // Wooden front porch steps leading down to the yard
  for (let s = 0; s < 2; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.11, 0.34), deckMat);
    step.position.set(0.24, 0.055 + (1 - s) * 0.09, porchEaveZ + 0.16 + s * 0.28);
    group.add(step);
  }

  // Swinging warm glowing porch lantern hanging near the front door
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(-0.36, porchEaveY - 0.10, porchEaveZ - 0.24);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6), darkTrimMat);
  chain.position.set(0, -0.14, 0);
  lanternPivot.add(chain);
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 6), darkTrimMat);
  lCap.position.set(0, -0.28, 0);
  lanternPivot.add(lCap);
  const lGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.055, 0.14, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.18, 0.56) })
  );
  lGlass.position.set(0, -0.37, 0);
  lanternPivot.add(lGlass);
  group.add(lanternPivot);

  // Warm interior spill light illuminating porch posts, dog, and ground
  const porchLight = new THREE.PointLight(0xffa94d, 3.8, 12.0, 1.6);
  porchLight.position.set(0.2, deckH + 1.4, 2.2);
  group.add(porchLight);

  const sideLight = new THREE.PointLight(0xff9b3d, 2.2, 8.5, 1.7);
  sideLight.position.set(rightWallX + 1.1, deckH + 1.3, cabinCenterZ);
  group.add(sideLight);

  return { group, tailPivot, lanternPivot, vanePivot, smokePuffs, peakY, ridgeZ };
}
