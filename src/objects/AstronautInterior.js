import * as THREE from 'three';

function createEvaCompositeTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#15171d';
  ctx.fillRect(0, 0, size, size);

  // Fine matte-charcoal composite micro-weave & subtle stipple
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 4) {
      const checker = ((x >> 2) + (y >> 1)) & 1;
      const v = checker ? 25 : 18;
      ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 7}, 0.55)`;
      ctx.fillRect(x, y, 2, 1);
    }
  }

  // Subtle recessed molded panel seam lines
  ctx.strokeStyle = 'rgba(4, 5, 8, 0.70)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, size - 16, size - 16);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  // Micro fastener dimples
  ctx.fillStyle = 'rgba(185, 196, 218, 0.09)';
  for (let x = 24; x < size - 16; x += 42) {
    ctx.beginPath();
    ctx.arc(x, 18, 1.5, 0, Math.PI * 2);
    ctx.arc(x, size - 18, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSuitFabricTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Muted EVA ortho-fabric base (dark-cool slate that catches champagne-violet light cleanly)
  ctx.fillStyle = '#2a2e3a';
  ctx.fillRect(0, 0, size, size);

  // Horizontal thermal-quilted ribs
  for (let y = 0; y < size; y += 16) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 16);
    grad.addColorStop(0.0, 'rgba(10, 12, 18, 0.68)');
    grad.addColorStop(0.35, 'rgba(66, 72, 88, 0.42)');
    grad.addColorStop(0.75, 'rgba(38, 42, 54, 0.30)');
    grad.addColorStop(1.0, 'rgba(8, 10, 14, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, 16);
  }

  // Subtle cross-woven ripstop grid
  ctx.strokeStyle = 'rgba(210, 220, 240, 0.055)';
  ctx.lineWidth = 1;
  for (let x = 0; x < size; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChestStencilTexture() {
  const w = 256;
  const h = 48;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(210, 218, 236, 0.52)';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EVA-07 · DCM · O2 NOMINAL', w * 0.5, 29);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Smooth wide-view superellipse EVA visor contour (evaluates exact point + outward normal)
// Keeps ~74-78% of screen cleanly open while organically hugging top brow, cheeks, and chin!
function sampleVisorContour(theta, rx, ryTop, ryBot, centerY = 0.010) {
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  // Superellipse exponent n = 2.65 yields a wide panoramic rounded-rectangle visor silhouette
  const exp = 2.0 / 2.65;
  const sx = Math.sign(ct) * Math.pow(Math.abs(ct), exp);
  const sy = Math.sign(st) * Math.pow(Math.abs(st), exp);
  const ry = st >= 0 ? ryTop : ryBot;
  // Subtle ergonomic chin dip & brow curve
  const x = sx * rx;
  const y = centerY + sy * ry;
  return { x, y };
}

function createVisorOpeningPath(rx, ryTop, ryBot, centerY = 0.010, steps = 128) {
  const path = new THREE.Path();
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const pt = sampleVisorContour(theta, rx, ryTop, ryBot, centerY);
    if (i === 0) path.moveTo(pt.x, pt.y);
    else path.lineTo(pt.x, pt.y);
  }
  path.closePath();
  return path;
}

// Builds a buttery-smooth 128-segment swept 3D bezel ring with continuous analytical normals
// so the inner helmet edge has ZERO low-poly faceted strips or aliased stair-stepping.
function createSmoothVisorRingGeometry(rx, ryTop, ryBot, centerY, tubeRadX, tubeRadZ, zCenter, segU = 128, segV = 18) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const contour = [];
  for (let i = 0; i <= segU; i++) {
    const theta = (i / segU) * Math.PI * 2;
    contour.push(sampleVisorContour(theta, rx, ryTop, ryBot, centerY));
  }

  for (let i = 0; i <= segU; i++) {
    const prev = contour[(i - 1 + segU) % segU];
    const curr = contour[i % segU];
    const next = contour[(i + 1) % segU];

    // Smooth tangent along counter-clockwise visor contour -> outward 2D normal (ty, -tx)
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const tLen = Math.hypot(tx, ty) || 1;
    tx /= tLen;
    ty /= tLen;
    const outX = ty;
    const outY = -tx;

    for (let j = 0; j <= segV; j++) {
      const phi = (j / segV) * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);

      // Cross-section ellipse shifted outward by tubeRadX so inner edge hugs (rx, ry) exactly
      const radial = (1.0 + cp) * tubeRadX;
      const px = curr.x + outX * radial;
      const py = curr.y + outY * radial;
      const pz = zCenter + sp * tubeRadZ;

      // Exact analytical normal on the elliptical tube cross-section
      let nx = (outX * cp) / Math.max(tubeRadX, 1e-4);
      let ny = (outY * cp) / Math.max(tubeRadX, 1e-4);
      let nz = sp / Math.max(tubeRadZ, 1e-4);
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      positions.push(px, py, pz);
      normals.push(nx, ny, nz);
      uvs.push((i / segU) * 6.0, j / segV);
    }
  }

  const stride = segV + 1;
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export class AstronautInterior {
  constructor() {
    this.scene = new THREE.Scene();

    const initAspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, initAspect, 0.04, 15);
    this.camera.position.set(0, 0, 0);

    this._aspect = initAspect;
    this._lastElapsed = null;
    this._lagYaw = 0;
    this._lagPitch = 0;
    this._smoothBob = 0;

    // Root container for subtle breathing & head-turn helmet inertia
    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    // Helmet rim/brow/cheek shell scales gracefully with viewport aspect so it never pinches center
    this.helmetShellGroup = new THREE.Group();
    this.rootGroup.add(this.helmetShellGroup);

    // Un-distorted mechanical detail groups positioned parametrically at the helmet rim
    this.micMountGroup = new THREE.Group();
    this.rootGroup.add(this.micMountGroup);

    this.neckCollarGroup = new THREE.Group();
    this.rootGroup.add(this.neckCollarGroup);

    // Torso/shoulders & upper chest-pack ledge (moves with pitch parallax when looking downward!)
    this.suitTorsoGroup = new THREE.Group();
    this.scene.add(this.suitTorsoGroup);

    this._compositeTex = createEvaCompositeTexture();
    this._fabricTex = createSuitFabricTexture();
    this._chestStencilTex = createChestStencilTexture();

    const shellMat = new THREE.MeshStandardMaterial({
      map: this._compositeTex,
      color: 0x181b23,
      roughness: 0.68,
      metalness: 0.30
    });

    const paddingMat = new THREE.MeshStandardMaterial({
      map: this._compositeTex,
      color: 0x13151c,
      roughness: 0.86,
      metalness: 0.12
    });

    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x353c4a,
      roughness: 0.36,
      metalness: 0.78
    });

    const satinGunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x262b36,
      roughness: 0.48,
      metalness: 0.66
    });

    const suitFabricMat = new THREE.MeshStandardMaterial({
      map: this._fabricTex,
      color: 0x525768,
      roughness: 0.74,
      metalness: 0.12
    });

    const suitRibDarkMat = new THREE.MeshStandardMaterial({
      color: 0x222632,
      roughness: 0.68,
      metalness: 0.24
    });

    const chestHousingMat = new THREE.MeshStandardMaterial({
      map: this._compositeTex,
      color: 0x222631,
      roughness: 0.52,
      metalness: 0.56
    });

    // ------------------------------------------------------------------
    // 1. Wide Panoramic Matte-Charcoal Helmet Shell + Smooth 128-Seg Bezel
    //    Aperture opened ~28% wider so ~75%+ of the screen stays unobstructed!
    // ------------------------------------------------------------------
    const apRx = 0.500;
    const apRyTop = 0.278;
    const apRyBot = 0.258;
    const apCenterY = 0.012;

    // Outer solid matte-charcoal EVA surround masking past frustum corners
    // Kept shallow (depth 0.06 at z = -0.53) so it NEVER creates a dark oval tunnel!
    const outerShape = new THREE.Shape();
    outerShape.moveTo(-1.45, -1.05);
    outerShape.lineTo(1.45, -1.05);
    outerShape.lineTo(1.45, 1.05);
    outerShape.lineTo(-1.45, 1.05);
    outerShape.closePath();
    // Hole slightly wider than the smooth swept inner bezel so only smooth curved geometry forms the visible edge
    outerShape.holes.push(createVisorOpeningPath(apRx + 0.022, apRyTop + 0.018, apRyBot + 0.018, apCenterY, 128));

    const outerShellGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 6,
      curveSegments: 96
    });
    const outerShell = new THREE.Mesh(outerShellGeo, shellMat);
    outerShell.position.set(0, 0, -0.545);
    this.helmetShellGroup.add(outerShell);

    // Primary smooth 128-segment sculpted inner padded visor bezel (analytical smooth normals — zero faceting!)
    const paddedBezelGeo = createSmoothVisorRingGeometry(
      apRx, apRyTop, apRyBot, apCenterY,
      0.036, 0.044, -0.492,
      128, 20
    );
    const paddedBezel = new THREE.Mesh(paddedBezelGeo, paddingMat);
    this.helmetShellGroup.add(paddedBezel);

    // Sleek recessed anodized-titanium optical visor seal gasket hugging the outer bevel step
    const sealRingGeo = createSmoothVisorRingGeometry(
      apRx + 0.010, apRyTop + 0.008, apRyBot + 0.008, apCenterY,
      0.012, 0.016, -0.520,
      128, 14
    );
    const sealRing = new THREE.Mesh(sealRingGeo, titaniumMat);
    this.helmetShellGroup.add(sealRing);

    // Subtle upper brow alignment notch & recessed temple latch lugs (tucked smoothly into the bezel)
    const browPad = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.020, 0.042), paddingMat);
    browPad.position.set(0, apCenterY + apRyTop + 0.008, -0.478);
    browPad.rotation.x = 0.24;
    this.helmetShellGroup.add(browPad);

    const browNotch = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.009, 0.024), titaniumMat);
    browNotch.position.set(0, apCenterY + apRyTop - 0.001, -0.468);
    this.helmetShellGroup.add(browNotch);

    for (const side of [-1, 1]) {
      // Subtle visor hinge lug integrated into upper-left/right rim
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.048, 0.032), satinGunmetalMat);
      latch.position.set(side * (apRx + 0.006), 0.115, -0.482);
      latch.rotation.z = -side * 0.14;
      this.helmetShellGroup.add(latch);
    }

    // ------------------------------------------------------------------
    // 2. Subtle Curved Optical Inner Visor Glass Rim Sheen
    // ------------------------------------------------------------------
    this.visorGlassUniforms = {
      uTime: { value: 0 },
      uLookOffset: { value: new THREE.Vector2(0, 0) },
      uTint: { value: new THREE.Color(0xebd2ff) },
      uWarmRim: { value: new THREE.Color(0xffd7b0) }
    };

    // Centered at phi = 1.5*PI (-Z directly ahead of the astronaut's eyes)
    const visorGlassGeo = new THREE.SphereGeometry(0.72, 48, 28, Math.PI * 1.12, Math.PI * 0.76, Math.PI * 0.26, Math.PI * 0.48);
    const visorGlassMat = new THREE.ShaderMaterial({
      uniforms: this.visorGlassUniforms,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        uniform vec2 uLookOffset;
        uniform vec3 uTint;
        uniform vec3 uWarmRim;
        varying vec2 vUv;

        void main() {
          vec2 c = (vUv - 0.5) * 2.0;
          float r = length(vec2(c.x * 0.88, c.y * 1.04));

          // Strictly peripheral Fresnel inner-glass rim sheen (center 75% stays 100% crystal clear)
          float rim = smoothstep(0.68, 0.99, r) * smoothstep(1.18, 0.97, r);
          float topSheen = smoothstep(0.24, 0.96, c.y) * rim;

          vec2 shifted = c - uLookOffset * 0.22;
          float arc = exp(-pow((shifted.y - 0.68 + shifted.x * 0.12) / 0.10, 2.0)) * smoothstep(0.42, 0.88, r) * 0.22;

          vec3 col = mix(uTint, uWarmRim, clamp(topSheen * 0.75 + 0.2, 0.0, 1.0)) * (rim * 0.09 + topSheen * 0.075 + arc * 0.16);
          float alpha = clamp(rim * 0.16 + topSheen * 0.10 + arc * 0.18, 0.0, 0.22);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const visorGlass = new THREE.Mesh(visorGlassGeo, visorGlassMat);
    visorGlass.position.set(0, 0.01, 0.14);
    this.helmetShellGroup.add(visorGlass);

    // ------------------------------------------------------------------
    // 3. Sculpted Lower Chin-Guard & Integrated Satin-Gunmetal Neck Ring
    //    (Compact lower-center arc — zero loose silver hooks poking into corners!)
    // ------------------------------------------------------------------
    const neckRingRadius = 0.285;
    const neckArc = Math.PI * 0.68;
    const neckRingGeo = new THREE.TorusGeometry(neckRingRadius, 0.018, 16, 64, neckArc);
    neckRingGeo.rotateZ(-(neckArc - Math.PI) * 0.5);
    const neckRing = new THREE.Mesh(neckRingGeo, satinGunmetalMat);
    neckRing.rotation.x = -Math.PI * 0.45;
    neckRing.position.set(0, -0.268, -0.225);
    this.neckCollarGroup.add(neckRing);

    // Inner dark contoured chin-guard pad hugging the bottom-center rim
    const chinArc = Math.PI * 0.62;
    const chinGuardGeo = new THREE.TorusGeometry(neckRingRadius - 0.010, 0.016, 14, 48, chinArc);
    chinGuardGeo.rotateZ(-(chinArc - Math.PI) * 0.5);
    const chinGuard = new THREE.Mesh(chinGuardGeo, shellMat);
    chinGuard.rotation.x = -Math.PI * 0.43;
    chinGuard.position.set(0, -0.252, -0.222);
    this.neckCollarGroup.add(chinGuard);

    // Subtle segmented chin breather louvers along center bottom
    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.20;
      const cx = Math.sin(ang) * (neckRingRadius - 0.004);
      const cz = -0.225 - Math.cos(ang) * (neckRingRadius - 0.004);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.013, 0.018), i === 0 ? titaniumMat : paddingMat);
      seg.position.set(cx, -0.242, cz);
      seg.rotation.y = -ang;
      this.neckCollarGroup.add(seg);
    }

    // ------------------------------------------------------------------
    // 4. Inner Cheek-Mounted Communications Microphone Boom (Lower-Left)
    //    Positioned neatly above bottom-left telemetry so both stay 100% legible!
    // ------------------------------------------------------------------
    const micSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.026, 14), satinGunmetalMat);
    micSocket.rotation.z = Math.PI * 0.45;
    micSocket.position.set(-0.008, -0.004, -0.008);
    this.micMountGroup.add(micSocket);

    // Articulated gooseneck arm curving cleanly inward from lower-left cheek wall
    const boomCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(0.042, -0.016, 0.028),
      new THREE.Vector3(0.092, -0.028, 0.056),
      new THREE.Vector3(0.136, -0.028, 0.072)
    ]);
    const boomGeo = new THREE.TubeGeometry(boomCurve, 28, 0.0052, 12, false);
    const boomArm = new THREE.Mesh(boomGeo, shellMat);
    this.micMountGroup.add(boomArm);

    // Subtle anodized flex-joint collars along the gooseneck
    for (const t of [0.24, 0.50, 0.76]) {
      const pt = boomCurve.getPoint(t);
      const tan = boomCurve.getTangent(t);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.0064, 0.0016, 8, 16), titaniumMat);
      collar.position.copy(pt);
      collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      this.micMountGroup.add(collar);
    }

    // Sculpted acoustic foam mic capsule + metallic windscreen grille at tip
    const micTipPos = boomCurve.getPoint(1.0);
    const micHead = new THREE.Group();
    micHead.position.copy(micTipPos);
    micHead.rotation.set(0.10, -0.32, -0.14);
    this.micMountGroup.add(micHead);

    const micBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.022, 10, 16), paddingMat);
    micBody.rotation.z = Math.PI * 0.5;
    micHead.add(micBody);

    const micGrille = new THREE.Mesh(new THREE.CylinderGeometry(0.0128, 0.0128, 0.008, 16), titaniumMat);
    micGrille.rotation.z = Math.PI * 0.5;
    micGrille.position.x = -0.005;
    micHead.add(micGrille);

    // Clear, subtly breathing warm-amber / cyan communications status LED
    this.micLedMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.20, 0.72, 0.26)
    });
    const micLed = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 12, 12), this.micLedMat);
    micLed.position.set(0.002, 0.010, 0.009);
    micHead.add(micLed);

    // Subtle warm local bounce light on the mic capsule
    this.micLedLight = new THREE.PointLight(0xffaa52, 0.16, 0.34, 2.0);
    this.micLedLight.position.set(0.01, 0.016, 0.02);
    micHead.add(this.micLedLight);

    // ------------------------------------------------------------------
    // 5. Upper Ribbed EVA Shoulder Pauldrons & Chest-Pack Control Ledge
    //    (Tucked cleanly at neutral gaze; revealed smoothly when looking downward!)
    // ------------------------------------------------------------------
    this._buildSuitTorso(suitFabricMat, suitRibDarkMat, satinGunmetalMat, chestHousingMat, paddingMat);

    // ------------------------------------------------------------------
    // 6. Champagne-Violet Singularity Interior Lighting
    // ------------------------------------------------------------------
    this.keyLight = new THREE.DirectionalLight(0xf0d8ff, 1.38);
    this.keyLight.position.set(0.35, 0.85, -2.2);
    this.scene.add(this.keyLight);

    this.warmRimLight = new THREE.DirectionalLight(0xffd2a8, 0.58);
    this.warmRimLight.position.set(-0.9, 0.4, -1.6);
    this.scene.add(this.warmRimLight);

    this.hemiLight = new THREE.HemisphereLight(0x4c426c, 0x0b0b14, 0.74);
    this.scene.add(this.hemiLight);

    this.collarFill = new THREE.PointLight(0x7faae0, 0.30, 2.2, 1.7);
    this.collarFill.position.set(0.0, -0.26, -0.22);
    this.scene.add(this.collarFill);

    this._applyResponsiveLayout(initAspect);
  }

  _buildSuitTorso(suitFabricMat, suitRibDarkMat, satinGunmetalMat, chestHousingMat, paddingMat) {
    // Upper torso base collar shroud beneath neck ring
    const yokeMat = suitFabricMat.clone();
    yokeMat.side = THREE.DoubleSide;
    const yoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 0.14, 32, 1, true, Math.PI * 0.65, Math.PI * 0.70),
      yokeMat
    );
    yoke.position.set(0, -0.39, -0.22);
    this.suitTorsoGroup.add(yoke);

    // Left & Right integrated ribbed EVA shoulder pauldrons (no detached protruding silver hooks!)
    for (const side of [-1, 1]) {
      const shoulderGrp = new THREE.Group();
      shoulderGrp.position.set(side * 0.33, -0.375, -0.40);
      shoulderGrp.rotation.set(0.16, -side * 0.22, -side * 0.22);
      this.suitTorsoGroup.add(shoulderGrp);

      // Smooth sculpted EVA thermal-fabric shoulder dome
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 28, 18), suitFabricMat);
      dome.scale.set(1.22, 0.70, 1.06);
      shoulderGrp.add(dome);

      // Flush dark-charcoal thermal convolute seams hugging the shoulder dome surface
      for (let r = 0; r < 3; r++) {
        const seam = new THREE.Mesh(
          new THREE.SphereGeometry(0.167, 24, 12, 0, Math.PI * 2, Math.PI * (0.24 + r * 0.12), Math.PI * 0.055),
          r === 0 ? satinGunmetalMat : suitRibDarkMat
        );
        seam.scale.set(1.22, 0.70, 1.06);
        shoulderGrp.add(seam);
      }
    }

    // Upper Chest-Pack / DCM (Display & Control Module) Control Ledge
    const dcmGroup = new THREE.Group();
    dcmGroup.position.set(0, -0.415, -0.46);
    dcmGroup.rotation.x = -0.28;
    this.suitTorsoGroup.add(dcmGroup);

    const dcmBody = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.13, 0.14), chestHousingMat);
    dcmGroup.add(dcmBody);

    // Low-profile protective roll-bar in satin gunmetal
    const rollBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.014, 0.022), satinGunmetalMat);
    rollBar.position.set(0, 0.070, 0.048);
    dcmGroup.add(rollBar);

    for (const sx of [-0.145, 0.145]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.032, 0.022), satinGunmetalMat);
      post.position.set(sx, 0.055, 0.048);
      dcmGroup.add(post);
    }

    // Technical stencil plate on the upper ledge of the chest pack
    const stencilMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.042),
      new THREE.MeshBasicMaterial({ map: this._chestStencilTex, transparent: true, depthWrite: false })
    );
    stencilMesh.position.set(0, 0.066, 0.002);
    stencilMesh.rotation.x = -Math.PI * 0.5;
    dcmGroup.add(stencilMesh);

    // Tactile mini rocker switches & 3 subtle dim status indicator LEDs
    this.chestLeds = [];
    const ledSpecs = [
      { x: -0.084, base: new THREE.Color(0.35, 0.88, 1.05), phase: 0.4 },
      { x:  0.000, base: new THREE.Color(1.00, 0.65, 0.25), phase: 2.1 },
      { x:  0.084, base: new THREE.Color(0.78, 0.62, 1.08), phase: 4.0 }
    ];
    for (const spec of ledSpecs) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.024), paddingMat);
      bezel.position.set(spec.x, 0.068, -0.036);
      dcmGroup.add(bezel);

      const ledMat = new THREE.MeshBasicMaterial({ color: spec.base.clone() });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.009), ledMat);
      led.position.set(spec.x, 0.073, -0.036);
      dcmGroup.add(led);
      this.chestLeds.push({ mat: ledMat, base: spec.base, phase: spec.phase });
    }
  }

  _applyResponsiveLayout(aspect) {
    const safeAspect = Math.max(0.35, Math.min(3.2, aspect || 1.77));
    this._aspect = safeAspect;

    // Smoothly widen vertical FOV on portrait phones/tablets (aspect < 1.0) so helmet rim never squeezes center
    const narrowT = THREE.MathUtils.clamp((1.05 - safeAspect) / 0.60, 0, 1);
    const smoothNarrow = narrowT * narrowT * (3 - 2 * narrowT);
    const nextFov = THREE.MathUtils.lerp(62, 82, smoothNarrow);

    this.camera.aspect = safeAspect;
    this.camera.fov = nextFov;
    this.camera.updateProjectionMatrix();

    // Compute frustum half-extents at reference visor plane z = -0.50
    const halfH = 0.50 * Math.tan(THREE.MathUtils.degToRad(nextFov * 0.5));
    const halfW = halfH * safeAspect;

    // Reference 16:9 extents at fov 62 deg: halfWRef = 0.534, halfHRef = 0.3005
    const sx = THREE.MathUtils.clamp(halfW / 0.534, 0.38, 1.24);
    const sy = THREE.MathUtils.clamp(halfH / 0.3005, 0.96, 1.44);

    this.helmetShellGroup.scale.set(sx, sy, 1.0);

    // Position cheek-mounted mic boom cleanly at lower-left rim ABOVE the bottom-left telemetry block
    const micAnchorX = -0.475 * sx;
    const micAnchorY = -0.105 * sy;
    const micScale = THREE.MathUtils.clamp(Math.min(sx * 1.12, 0.96), 0.58, 0.96);
    this.micMountGroup.position.set(micAnchorX, micAnchorY, -0.475);
    this.micMountGroup.scale.setScalar(micScale);

    // Position compact neck collar ring along bottom-center edge proportional to vertical frustum
    this.neckCollarGroup.position.set(0, -(sy - 1.0) * 0.255, 0);
    this.neckCollarGroup.scale.set(THREE.MathUtils.clamp(sx * 1.05, 0.62, 1.12), 1.0, 1.0);

    // Store torso baseline so update() applies pitch parallax cleanly for every aspect ratio
    this._torsoBaseY = -(sy - 1.0) * 0.25;
    this._torsoScaleX = THREE.MathUtils.clamp(sx * 1.04, 0.60, 1.12);
  }

  setSize(width, height) {
    const aspect = width / Math.max(1, height);
    this._applyResponsiveLayout(aspect);
  }

  update(elapsed, yawOffset = 0, pitchOffset = 0, walkBob = 0, aspect = this._aspect) {
    if (aspect && Math.abs(aspect - this._aspect) > 0.005) {
      this._applyResponsiveLayout(aspect);
    }

    const dt = this._lastElapsed === null
      ? 0.016
      : THREE.MathUtils.clamp(elapsed - this._lastElapsed, 0.0, 0.05);
    this._lastElapsed = elapsed;

    // Smooth helmet inertia lag when turning head
    const lagDamp = 1 - Math.exp(-7.5 * dt);
    this._lagYaw += (yawOffset - this._lagYaw) * lagDamp;
    this._lagPitch += (pitchOffset - this._lagPitch) * lagDamp;
    this._smoothBob += (walkBob - this._smoothBob) * (1 - Math.exp(-10.0 * dt));

    const deltaYaw = THREE.MathUtils.clamp(yawOffset - this._lagYaw, -0.45, 0.45);
    const deltaPitch = THREE.MathUtils.clamp(pitchOffset - this._lagPitch, -0.40, 0.40);

    // Subtle organic EVA breathing cadence + walking inertia
    const breath = Math.sin(elapsed * 1.42) * 0.0034;
    const breathSway = Math.sin(elapsed * 0.71) * 0.0016;
    const bobOffset = THREE.MathUtils.clamp(this._smoothBob, -0.08, 0.08);

    this.rootGroup.position.set(
      -deltaYaw * 0.024 + breathSway,
      -deltaPitch * 0.018 + breath - bobOffset * 0.15,
      0
    );
    this.rootGroup.rotation.set(
      -deltaPitch * 0.050 + breath * 0.42,
      -deltaYaw * 0.062,
      deltaYaw * 0.028 + Math.sin(elapsed * 2.2) * Math.abs(bobOffset) * 0.07
    );

    // Suit shoulders & upper chest-pack ledge stay anchored to torso -> rise smoothly when looking downward!
    const lookDown = THREE.MathUtils.clamp(-pitchOffset, -0.35, 1.15);
    const torsoRise = lookDown * 0.275;
    this.suitTorsoGroup.position.set(
      -deltaYaw * 0.044 + breathSway * 1.3,
      this._torsoBaseY + torsoRise + breath * 1.4 - bobOffset * 0.24,
      lookDown * 0.045
    );
    this.suitTorsoGroup.rotation.set(
      THREE.MathUtils.clamp(pitchOffset * 0.42, -0.48, 0.22),
      -deltaYaw * 0.13,
      deltaYaw * 0.036
    );
    this.suitTorsoGroup.scale.set(this._torsoScaleX, 1.0, 1.0);

    // Update inner curved visor sheen uniform
    this.visorGlassUniforms.uTime.value = elapsed;
    this.visorGlassUniforms.uLookOffset.value.set(
      THREE.MathUtils.clamp(Math.sin(yawOffset) * 0.65, -0.8, 0.8),
      THREE.MathUtils.clamp(pitchOffset * 0.75, -0.7, 0.7)
    );

    // Subtle breathing comms status LED (warm amber with gentle cyan telemetry shift)
    const ledPulse = 0.56 + 0.44 * Math.sin(elapsed * 1.85);
    const cyanMix = 0.14 * (0.5 + 0.5 * Math.sin(elapsed * 0.45));
    this.micLedMat.color.setRGB(
      (1.22 * (1 - cyanMix) + 0.34 * cyanMix) * ledPulse,
      (0.70 * (1 - cyanMix) + 0.96 * cyanMix) * ledPulse,
      (0.26 * (1 - cyanMix) + 1.12 * cyanMix) * ledPulse
    );
    this.micLedLight.intensity = 0.10 + 0.08 * ledPulse;

    // Gentle chest-pack telemetry LEDs
    for (const led of this.chestLeds) {
      const p = 0.58 + 0.42 * Math.sin(elapsed * 1.5 + led.phase);
      led.mat.color.copy(led.base).multiplyScalar(p);
    }

    this.camera.updateMatrixWorld();
  }

  dispose() {
    this._compositeTex.dispose();
    this._fabricTex.dispose();
    this._chestStencilTex.dispose();
  }
}
