import * as THREE from 'three';
import { loadEmbeddedTexture } from '../textures/embeddedTextures.js';

function createHullTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#12161c';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const shade = 16 + Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 10}, 0.35)`;
    ctx.fillRect(0, y, size, 1);
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  for (let x = 18; x < size - 10; x += 28) {
    ctx.beginPath();
    ctx.arc(x, 14, 1.6, 0, Math.PI * 2);
    ctx.arc(x, size - 14, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDeckGratingTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Brushed dark gunmetal deck plate base
  ctx.fillStyle = '#10141b';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal brushed-metal micro streaks
  for (let y = 0; y < size; y += 2) {
    const v = 18 + ((y * 13) % 12);
    ctx.fillStyle = `rgba(${v}, ${v + 5}, ${v + 12}, 0.40)`;
    ctx.fillRect(0, y, size, 1);
  }

  // Recessed deck grating slots & anti-slip ribs
  ctx.fillStyle = 'rgba(4, 6, 10, 0.78)';
  for (let gx = 14; gx < size - 10; gx += 32) {
    for (let gy = 14; gy < size - 10; gy += 24) {
      ctx.fillRect(gx, gy, 18, 5);
      ctx.fillStyle = 'rgba(130, 155, 185, 0.10)';
      ctx.fillRect(gx, gy + 5, 18, 1.5);
      ctx.fillStyle = 'rgba(4, 6, 10, 0.78)';
    }
  }

  // Heavy bolted panel borders
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.strokeStyle = 'rgba(140, 165, 195, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(6, 6, size - 12, size - 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createConsolePanelTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, size, size);

  // Fine brushed anodized anti-glare grain
  for (let y = 0; y < size; y += 1) {
    const v = 12 + ((y * 7) % 6);
    ctx.fillStyle = `rgba(${v}, ${v + 3}, ${v + 8}, 0.45)`;
    ctx.fillRect(0, y, size, 1);
  }

  // Recessed instrumentation seam grooves
  ctx.strokeStyle = 'rgba(3, 5, 8, 0.84)';
  ctx.lineWidth = 2;
  for (let x = 32; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.lineTo(size, 96);
  ctx.moveTo(0, 188);
  ctx.lineTo(size, 188);
  ctx.stroke();

  // Subtle etched index ticks
  ctx.fillStyle = 'rgba(145, 175, 205, 0.12)';
  for (let x = 12; x < size - 8; x += 16) {
    ctx.fillRect(x, 90, 6, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStencilTexture(text) {
  const w = 512, h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(220, 228, 240, 0.72)';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, w * 0.5, 40);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOledScreen() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function createRangerHullTextures() {
  const size = 512;

  // Color + metallic brushed variation map
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  // Dark matte-titanium spacecraft hull base
  ctx.fillStyle = '#1e222a';
  ctx.fillRect(0, 0, size, size);

  // Fine longitudinal brushed-metal streaks catching grazing light
  for (let x = 0; x < size; x += 2) {
    const shade = 26 + ((x * 19) % 16);
    ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 6}, 0.36)`;
    ctx.fillRect(x, 0, 1, size);
  }

  // Subtle thermal-shield panel tone variation (large aerospace hull plates)
  const plates = [
    [16, 16, 224, 150, 'rgba(44, 48, 56, 0.34)'],
    [272, 16, 224, 150, 'rgba(34, 38, 46, 0.34)'],
    [20, 186, 148, 140, 'rgba(48, 50, 58, 0.28)'],
    [184, 186, 144, 140, 'rgba(26, 29, 36, 0.42)'],
    [344, 186, 148, 140, 'rgba(46, 49, 56, 0.28)'],
    [24, 346, 216, 146, 'rgba(36, 40, 48, 0.32)'],
    [272, 346, 216, 146, 'rgba(42, 46, 54, 0.32)']
  ];
  for (const [px, py, pw, ph, fill] of plates) {
    ctx.fillStyle = fill;
    ctx.fillRect(px, py, pw, ph);
  }

  // Crisp recessed panel seam channels + edge highlight
  ctx.strokeStyle = 'rgba(4, 5, 8, 0.90)';
  ctx.lineWidth = 3;
  for (const [px, py, pw, ph] of plates) {
    ctx.strokeRect(px, py, pw, ph);
  }
  ctx.strokeStyle = 'rgba(185, 195, 210, 0.14)';
  ctx.lineWidth = 1;
  for (const [px, py, pw, ph] of plates) {
    ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
  }

  // Micro fastener rivets along panel seams
  ctx.fillStyle = 'rgba(200, 210, 225, 0.18)';
  for (const [px, py, pw, ph] of plates) {
    for (let rx = px + 14; rx < px + pw - 10; rx += 26) {
      ctx.fillRect(rx, py + 6, 2, 2);
      ctx.fillRect(rx, py + ph - 8, 2, 2);
    }
  }

  // Paired bump/roughness canvas for crisp grazing highlights on panel seams
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');
  bCtx.fillStyle = '#8a8a8a';
  bCtx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 2) {
    const v = 128 + ((x * 23) % 24) - 12;
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, 0, 1, size);
  }
  bCtx.strokeStyle = '#181818';
  bCtx.lineWidth = 4;
  for (const [px, py, pw, ph] of plates) {
    bCtx.strokeRect(px, py, pw, ph);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

export class SpaceshipInterior {
  constructor() {
    this.scene = new THREE.Scene();

    const initAspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, initAspect, 0.05, 25);
    this.camera.position.set(0, 0, 0);

    this._aspect = initAspect;
    this._responsiveFov = 58;
    this._portraitPullbackZ = 0;
    this._lastAppliedPullbackZ = 0;
    this._lastFinalCamZ = 0;

    const hullTex = createHullTexture();
    const deckBumpTex = createDeckGratingTexture();
    const deckPbrTex = loadEmbeddedTexture('metalDeck', { repeatX: 5, repeatY: 4, srgb: true });
    const consoleTex = createConsolePanelTexture();

    const bulkheadMat = new THREE.MeshStandardMaterial({
      map: hullTex,
      color: 0x181e26,
      roughness: 0.56,
      metalness: 0.76
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x333c4a,
      roughness: 0.34,
      metalness: 0.84
    });
    // Anti-glare matte-anodized console desk so center OLED & bottom HUD tabs stay crisp without bright golden hotspot
    const consoleMat = new THREE.MeshStandardMaterial({
      map: consoleTex,
      color: 0x10141c,
      roughness: 0.78,
      metalness: 0.38
    });
    const deckFloorMat = new THREE.MeshStandardMaterial({
      map: deckPbrTex || deckBumpTex,
      bumpMap: deckBumpTex,
      bumpScale: 0.014,
      color: 0x1e2530,
      roughness: 0.74,
      metalness: 0.58
    });
    const darkMatteMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.76,
      metalness: 0.34
    });
    const conduitMat = new THREE.MeshStandardMaterial({
      color: 0x1f2632,
      roughness: 0.50,
      metalness: 0.70
    });
    const hazardMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.58, 0.14) });
    const cyanAccentMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.88, 1.18) });
    const warmAccentMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.18, 0.68, 0.24) });

    // Heavy armored panoramic bulkhead wall with wide central octagonal viewport + flanking side panes
    const outer = new THREE.Shape();
    outer.moveTo(-4.8, -3.2);
    outer.lineTo(4.8, -3.2);
    outer.lineTo(4.8, 3.2);
    outer.lineTo(-4.8, 3.2);
    outer.closePath();

    const winW = 1.48;
    const winHTop = 0.72;
    const winHBot = -0.58;
    const ch = 0.24;
    const hole = new THREE.Path();
    hole.moveTo(-winW + ch, winHBot);
    hole.lineTo(winW - ch, winHBot);
    hole.lineTo(winW, winHBot + ch);
    hole.lineTo(winW, winHTop - ch);
    hole.lineTo(winW - ch, winHTop);
    hole.lineTo(-winW + ch, winHTop);
    hole.lineTo(-winW, winHTop - ch);
    hole.lineTo(-winW, winHBot + ch);
    hole.closePath();
    outer.holes.push(hole);

    // Subtle recessed side observation slits
    for (const s of [-1, 1]) {
      const sideHole = new THREE.Path();
      const x0 = s > 0 ? 1.66 : -2.18;
      const x1 = s > 0 ? 2.18 : -1.66;
      sideHole.moveTo(x0, -0.34);
      sideHole.lineTo(x1, -0.34);
      sideHole.lineTo(x1, 0.52);
      sideHole.lineTo(x0, 0.52);
      sideHole.closePath();
      outer.holes.push(sideHole);
    }

    const wallGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.30,
      bevelEnabled: true,
      bevelThickness: 0.048,
      bevelSize: 0.032,
      bevelSegments: 2
    });
    const wall = new THREE.Mesh(wallGeo, bulkheadMat);
    wall.position.set(0, 0, -1.78);
    this.scene.add(wall);

    // Beveled titanium inner cupola flange
    const innerTrim = new THREE.Shape();
    const pad = 0.06;
    innerTrim.moveTo(-winW - pad + ch, winHBot - pad);
    innerTrim.lineTo(winW + pad - ch, winHBot - pad);
    innerTrim.lineTo(winW + pad, winHBot - pad + ch);
    innerTrim.lineTo(winW + pad, winHTop + pad - ch);
    innerTrim.lineTo(winW + pad - ch, winHTop + pad);
    innerTrim.lineTo(-winW - pad + ch, winHTop + pad);
    innerTrim.lineTo(-winW - pad, winHTop + pad - ch);
    innerTrim.lineTo(-winW - pad, winHBot - pad + ch);
    innerTrim.closePath();
    innerTrim.holes.push(hole);
    const flange = new THREE.Mesh(
      new THREE.ExtrudeGeometry(innerTrim, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.014, bevelSegments: 1 }),
      trimMat
    );
    flange.position.set(0, 0, -1.56);
    this.scene.add(flange);

    // Angled structural mullions, bolted gusset plates, side cheeks (extended rearward for portrait pullback) & EVA grab handles
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.052, 1.88, 0.095), trimMat);
      strut.position.set(side * 1.22, 0.07, -1.58);
      strut.rotation.z = side * 0.24;
      this.scene.add(strut);

      for (const gy of [0.66, -0.52]) {
        const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.12), trimMat);
        gusset.position.set(side * 1.10, gy, -1.53);
        this.scene.add(gusset);
      }

      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), hazardMat);
      rail.position.set(side * 1.44, 0.08, -1.42);
      this.scene.add(rail);

      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 3.6), bulkheadMat);
      cheek.position.set(side * 1.98, 0.0, -0.08);
      cheek.rotation.y = side * 0.16;
      this.scene.add(cheek);

      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.8, 0.16), trimMat);
      rib.position.set(side * 1.66, 0.0, -1.12);
      this.scene.add(rib);

      for (let v = 0; v < 3; v++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.04), trimMat);
        louver.position.set(side * 0.72, 0.77 + v * 0.025, -1.36);
        this.scene.add(louver);
      }
    }

    // Overhead armored ceiling ribs + brushed panels
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 3.8), consoleMat);
    ceiling.position.set(0, 1.06, -0.10);
    ceiling.rotation.x = 0.06;
    this.scene.add(ceiling);

    for (const rz of [-1.46, -0.78, -0.05]) {
      const overheadBeam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.10, 0.16), trimMat);
      overheadBeam.position.set(0, rz === -1.46 ? 0.80 : 0.94, rz);
      this.scene.add(overheadBeam);
    }

    const stencil = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.085),
      new THREE.MeshBasicMaterial({ map: createStencilTexture('OBS DECK 04 · ABYSSUS SURVEY'), transparent: true, depthWrite: false })
    );
    stencil.position.set(0, 0.76, -1.365);
    this.scene.add(stencil);

    // Lower bridge deck floor with CC0 metalDeck + brushed grating bump texture
    const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 3.6), deckFloorMat);
    deckFloor.position.set(0, -1.04, -0.12);
    this.scene.add(deckFloor);

    for (const rx of [-0.95, 0.95]) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 2.8), trimMat);
      runner.position.set(rx, -0.97, -0.35);
      this.scene.add(runner);
    }

    // Lower observation bridge console desk with anti-glare brushed-metal panel texture
    const consoleSill = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.30, 0.88), consoleMat);
    consoleSill.position.set(0, -0.73, -1.20);
    consoleSill.rotation.x = -0.22;
    this.scene.add(consoleSill);

    const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.38, 0.16), bulkheadMat);
    kickPlate.position.set(0, -0.94, -0.92);
    this.scene.add(kickPlate);

    const consoleEdge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.034, 0.065), trimMat);
    consoleEdge.position.set(0, -0.585, -1.56);
    this.scene.add(consoleEdge);

    // Recessed conduits & braided cables running along lower sill & flanking console edge
    this._buildRecessedConduits(conduitMat, trimMat, cyanAccentMat);

    // 3 Live Animated Tactical OLED Displays recessed along the angled bridge console
    // Stored in individual responsive groups so portrait phones frame all 3 OLEDs + HOTAS cleanly!
    this.oledLeft = createOledScreen();
    this.oledCenter = createOledScreen();
    this.oledRight = createOledScreen();
    this._oledTimer = 1.0;

    this.oledGroups = [];
    const screenDefs = [
      { oled: this.oledLeft,   baseX: -0.56, rotY:  0.15 },
      { oled: this.oledCenter, baseX:  0.00, rotY:  0.00 },
      { oled: this.oledRight,  baseX:  0.56, rotY: -0.15 }
    ];
    for (const s of screenDefs) {
      const grp = new THREE.Group();
      grp.position.set(s.baseX, -0.59, -1.22);
      grp.rotation.set(-0.58, s.rotY, 0);
      this.scene.add(grp);

      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.22, 0.025), trimMat);
      grp.add(bezel);

      const scr = new THREE.Mesh(
        new THREE.PlaneGeometry(0.40, 0.19),
        new THREE.MeshBasicMaterial({ map: s.oled.tex })
      );
      scr.position.set(0, 0.004, 0.015);
      grp.add(scr);

      this.oledGroups.push({ group: grp, baseX: s.baseX });
    }

    // Elevated, Gently Illuminated 3D HOTAS Dual-Throttle Quadrant (left) & Flight Control Stick (right)
    this._buildHotasControls(trimMat, darkMatteMat, consoleMat, hazardMat, cyanAccentMat, warmAccentMat);

    // Backlit rocker-switch indicator LEDs flanking the OLED cluster
    this.blinkLeds = [];
    for (let i = 0; i < 10; i++) {
      const isWarm = i % 2 === 0;
      const dotMat = new THREE.MeshBasicMaterial({
        color: isWarm ? new THREE.Color(1.35, 0.72, 0.20) : new THREE.Color(0.34, 0.88, 1.18)
      });
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.008), dotMat);
      dot.position.set(-0.88 + i * 0.195, -0.576, -1.46);
      this.scene.add(dot);
      this.blinkLeds.push({ mat: dotMat, phase: i * 0.93, isWarm });
    }

    // Optical Viewport Glass pane with dynamic Fresnel edge sheen & subtle reflections
    this.glassUniforms = {
      uTime: { value: 0 },
      uGlowColor: { value: new THREE.Color(0xffb454) },
      uCamOffset: { value: new THREE.Vector2(0, 0) }
    };
    const glassMat = new THREE.ShaderMaterial({
      uniforms: this.glassUniforms,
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
        uniform vec3 uGlowColor;
        uniform vec2 uCamOffset;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 41.23);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1,0)), u.x),
            mix(hash21(i + vec2(0,1)), hash21(i + vec2(1,1)), u.x),
            u.y
          );
        }

        void main() {
          vec2 c = vUv - 0.5;
          float edge = smoothstep(0.34, 0.52, max(abs(c.x), abs(c.y)));
          vec2 refUv = vUv - uCamOffset * 0.28;
          float diagStreak = exp(-pow((refUv.y - 0.72 + refUv.x * 0.16) / 0.042, 2.0)) * 0.032;
          float lowerRefl = exp(-pow((refUv.y - 0.07) / 0.075, 2.0)) * 0.024;
          float dust = smoothstep(0.87, 0.99, noise(vUv * 42.0)) * edge * 0.080;

          vec3 col = uGlowColor * (edge * 0.070 + diagStreak + lowerRefl * 0.5);
          col += vec3(0.55, 0.85, 1.0) * lowerRefl * 0.24 + vec3(0.92, 0.95, 1.0) * dust;
          float alpha = clamp(edge * 0.16 + diagStreak + lowerRefl + dust, 0.0, 0.24);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.04, 1.44), glassMat);
    glass.position.set(0, 0.07, -1.64);
    this.scene.add(glass);

    // Floating zero-G illuminated dust motes drifting inside the observation deck
    const moteCount = 220;
    const mPos = new Float32Array(moteCount * 3);
    const mPhase = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      mPos[i * 3 + 0] = (Math.random() - 0.5) * 3.0;
      mPos[i * 3 + 1] = (Math.random() - 0.5) * 1.4;
      mPos[i * 3 + 2] = -0.35 - Math.random() * 1.15;
      mPhase[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(mPhase, 1));
    this.moteUniforms = {
      uTime: { value: 0 },
      uGlowColor: { value: new THREE.Color(0xffb454) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2.0) }
    };
    const motes = new THREE.Points(
      moteGeo,
      new THREE.ShaderMaterial({
        uniforms: this.moteUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          attribute float aPhase;
          uniform float uTime;
          uniform float uPixelRatio;
          varying float vAlpha;
          void main() {
            vec3 p = position;
            p.x += sin(uTime * 0.25 + aPhase) * 0.05;
            p.y += cos(uTime * 0.19 + aPhase * 1.4) * 0.04;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float dist = max(-mv.z, 0.2);
            gl_PointSize = clamp((3.2 * uPixelRatio) / dist, 1.0, 4.0);
            vAlpha = 0.16 + 0.24 * (0.5 + 0.5 * sin(uTime * 1.1 + aPhase * 3.0));
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          precision highp float;
          uniform vec3 uGlowColor;
          varying float vAlpha;
          void main() {
            vec2 d = gl_PointCoord - 0.5;
            float r2 = dot(d, d);
            if (r2 > 0.25) discard;
            float soft = exp(-r2 * 18.0);
            gl_FragColor = vec4(uGlowColor * soft * vAlpha, soft * vAlpha);
          }
        `
      })
    );
    this.scene.add(motes);

    // Sleek sculpted Interstellar Ranger-style armored forward nose & swept wing-strakes outside viewport
    this._buildRangerProw(trimMat);

    // Interior matte-titanium lighting: elevated angle avoids golden hotspot under center OLED while lighting upper cupola cleanly
    this.windowLight = new THREE.DirectionalLight(0xffb454, 1.38);
    this.windowLight.position.set(-0.6, 0.92, -3.0);
    this.scene.add(this.windowLight);

    // Dedicated grazing creamy-gold backlight ahead of the Ranger prow (short falloff keeps interior console glare-free!)
    this.prowBacklight = new THREE.PointLight(0xffe8c2, 14.5, 6.2, 1.35);
    this.prowBacklight.position.set(-0.22, 0.35, -6.55);
    this.scene.add(this.prowBacklight);

    this.prowRimAccent = new THREE.PointLight(0xffd79e, 5.2, 5.2, 1.5);
    this.prowRimAccent.position.set(0.65, -0.15, -5.65);
    this.scene.add(this.prowRimAccent);

    this._prowLightTint = new THREE.Color(0xfff0d4);
    this._prowLightWork = new THREE.Color();

    this.rimFill = new THREE.PointLight(0x52a8e8, 0.34, 3.8, 1.8);
    this.rimFill.position.set(0, -0.34, -1.10);
    this.scene.add(this.rimFill);

    // Tightly focused cyan backlight on HOTAS dual-throttle (attached inside throttleGrp so it moves with portrait framing)
    this.throttleLight = new THREE.PointLight(0x52c8ff, 0.62, 0.95, 2.0);
    this.throttleLight.position.set(0.02, 0.22, 0.14);
    this.throttleGrp.add(this.throttleLight);

    // Tightly focused warm-amber backlight on HOTAS flight control stick (attached inside stickGrp)
    this.stickLight = new THREE.PointLight(0xffaa56, 0.62, 0.95, 2.0);
    this.stickLight.position.set(-0.02, 0.22, 0.14);
    this.stickGrp.add(this.stickLight);

    // Subtle cool deck fill for lower grating & conduits without washing out bottom HUD tabs
    this.deckFill = new THREE.PointLight(0x4b74a8, 0.24, 3.2, 1.8);
    this.deckFill.position.set(0, -0.66, -0.42);
    this.scene.add(this.deckFill);

    this.scene.add(new THREE.HemisphereLight(0x303e54, 0x080b12, 0.50));

    this._applyResponsiveCamera(initAspect);
  }

  _buildRangerProw(trimMat) {
    const prowGroup = new THREE.Group();
    this.scene.add(prowGroup);
    this.prowGroup = prowGroup;

    const { map: hullMap, bumpMap: hullBump } = createRangerHullTextures();

    // Contoured dark matte-titanium outer armor catching grazing Gargantua backlight
    const prowHullMat = new THREE.MeshStandardMaterial({
      map: hullMap,
      bumpMap: hullBump,
      bumpScale: 0.018,
      color: 0x262b35,
      roughness: 0.36,
      metalness: 0.82
    });

    // Darker carbon-carbon thermal-shield inset panels & nose leading edge
    const thermalTileMat = new THREE.MeshStandardMaterial({
      map: hullMap,
      bumpMap: hullBump,
      bumpScale: 0.012,
      color: 0x11141a,
      roughness: 0.58,
      metalness: 0.52
    });

    // Sleek brushed titanium edge bevels & wing-strake spine catching razor-sharp rim glow
    const prowChineEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x454e5e,
      roughness: 0.24,
      metalness: 0.92
    });

    // 1. Contoured Central Forward Hull Deck (custom smoothly-crowned aerospace loft z: -1.85 -> -5.45)
    // Positioned outside the panoramic window so it rises gracefully into the lower ~20% of the view
    // while keeping Gargantua completely unobstructed above it.
    const segZ = 24;
    const segX = 18;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let iz = 0; iz <= segZ; iz++) {
      const tz = iz / segZ; // 0 = near viewport sill (-1.85), 1 = tapered prow tip (-5.45)
      const z = THREE.MathUtils.lerp(-1.85, -5.45, tz);
      const halfW = THREE.MathUtils.lerp(1.24, 0.52, Math.pow(tz, 0.92));
      // Gentle forward downward slope with subtle sculpted nose crown
      const baseY = THREE.MathUtils.lerp(-0.74, -1.03, tz) + Math.sin(tz * Math.PI) * 0.055;

      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX; // 0..1 across width
        const u = tx * 2.0 - 1.0; // -1..+1
        const x = u * halfW;

        // Subtle aerodynamic center crown + twin recessed cheek channels + raised side shoulders
        const crown = (1.0 - u * u) * 0.048 * (1.0 - tz * 0.35);
        const channel = -Math.exp(-Math.pow((Math.abs(u) - 0.36) / 0.14, 2.0)) * 0.022 * (1.0 - tz * 0.4);
        const outerDrop = Math.pow(Math.max(0, Math.abs(u) - 0.72) / 0.28, 2.0) * -0.055;
        const y = baseY + crown + channel + outerDrop;

        positions.push(x, y, z);
        uvs.push(tx * 2.0, tz * 2.6);
      }
    }

    const row = segX + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * row + ix;
        const b = (iz + 1) * row + ix;
        const c = (iz + 1) * row + (ix + 1);
        const d = iz * row + (ix + 1);
        // Upward-facing winding (+Y normal facing camera/sky)
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }

    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    deckGeo.setIndex(indices);
    deckGeo.computeVertexNormals();

    const centralDeck = new THREE.Mesh(deckGeo, prowHullMat);
    prowGroup.add(centralDeck);

    // Solid dark under-hull belly behind the nose so no gaps ever appear from cabin movement
    const belly = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 3.55), thermalTileMat);
    belly.position.set(0, -1.14, -3.65);
    belly.rotation.x = -0.075;
    prowGroup.add(belly);

    // 2. Recessed Thermal-Shield Armor Panels, Central Hatch & Forward RCS Thruster Ports
    const hatchConfigs = [
      { z: -2.65, y: -0.742, w: 0.78, d: 0.68, rotX: -0.045 },
      { z: -3.68, y: -0.822, w: 0.64, d: 0.86, rotX: -0.080 },
      { z: -4.68, y: -0.922, w: 0.48, d: 0.68, rotX: -0.105 }
    ];
    for (const h of hatchConfigs) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(h.w + 0.055, 0.022, h.d + 0.055), prowChineEdgeMat);
      frame.position.set(0, h.y, h.z);
      frame.rotation.x = h.rotX;
      prowGroup.add(frame);

      const plate = new THREE.Mesh(new THREE.BoxGeometry(h.w, 0.028, h.d), thermalTileMat);
      plate.position.set(0, h.y + 0.004, h.z);
      plate.rotation.x = h.rotX;
      prowGroup.add(plate);
    }

    // Tapered carbon-carbon forward nose leading-edge heat shield
    const noseLip = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.085, 0.22), thermalTileMat);
    noseLip.position.set(0, -1.035, -5.42);
    noseLip.rotation.x = -0.18;
    prowGroup.add(noseLip);

    // Twin longitudinal armored structural ribs + flush RCS thruster bezels on left & right shoulders
    for (const side of [-1, 1]) {
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.64, -0.74, -1.92),
        new THREE.Vector3(side * 0.56, -0.78, -3.10),
        new THREE.Vector3(side * 0.44, -0.88, -4.35),
        new THREE.Vector3(side * 0.34, -0.99, -5.32)
      ]);
      const ribMesh = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 20, 0.020, 8, false), prowChineEdgeMat);
      prowGroup.add(ribMesh);

      // Flush recessed RCS thruster port housing
      const rcsHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.030, 12), trimMat);
      rcsHousing.position.set(side * 0.72, -0.78, -2.92);
      rcsHousing.rotation.set(-0.08, 0, -side * 0.16);
      prowGroup.add(rcsHousing);

      const rcsNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.036, 12), thermalTileMat);
      rcsNozzle.position.set(side * 0.72, -0.778, -2.92);
      rcsNozzle.rotation.set(-0.08, 0, -side * 0.16);
      prowGroup.add(rcsNozzle);
    }

    // 3. Two Sleek Swept Forward Wing-Strakes / Side Hull Chines (Interstellar Ranger signature silhouette!)
    // Angling sharply forward along lower-left and lower-right window edges without blocking Gargantua
    for (const side of [-1, 1]) {
      const strakeGrp = new THREE.Group();
      prowGroup.add(strakeGrp);

      // Custom sculpted triangular swept wing-strake loft (base at z=-1.88 -> sharp tapered tip at z=-4.98)
      const sSeg = 18;
      const sPos = [];
      const sUv = [];
      const sIdx = [];

      // Cross-section profile (5 vertices around sleek canted trapezoid chine blade)
      const prof = [
        [0.00, 0.00],   // 0: inner root floor
        [0.08, 0.22],   // 1: inner upper spine edge
        [0.18, 0.23],   // 2: outer upper spine bevel
        [0.34, -0.08],  // 3: outer lower flank
        [0.04, -0.14]   // 4: bottom keel
      ];

      for (let i = 0; i <= sSeg; i++) {
        const t = i / sSeg; // 0 = near cockpit sill, 1 = razor-sleek forward wingtip
        const z = THREE.MathUtils.lerp(-1.88, -4.96, t);
        // Sweeps smoothly inward along the nose edge like Ranger's forward strakes
        const anchorX = side * THREE.MathUtils.lerp(1.26, 0.76, Math.pow(t, 0.90));
        const anchorY = THREE.MathUtils.lerp(-0.80, -0.95, t);
        // Tall sculpted chine shoulder near cockpit tapering cleanly to a fine sharp point forward
        const hScale = THREE.MathUtils.lerp(1.18, 0.16, Math.pow(t, 0.85));
        const wScale = THREE.MathUtils.lerp(1.10, 0.18, Math.pow(t, 0.85));

        for (let p = 0; p < prof.length; p++) {
          const px = anchorX + side * prof[p][0] * wScale;
          const py = anchorY + prof[p][1] * hScale;
          sPos.push(px, py, z);
          sUv.push(p / (prof.length - 1), t * 2.5);
        }
      }

      const ringStride = prof.length;
      for (let i = 0; i < sSeg; i++) {
        for (let p = 0; p < ringStride; p++) {
          const pNext = (p + 1) % ringStride;
          const a = i * ringStride + p;
          const b = (i + 1) * ringStride + p;
          const c = (i + 1) * ringStride + pNext;
          const d = i * ringStride + pNext;
          if (side > 0) {
            sIdx.push(a, d, b);
            sIdx.push(b, d, c);
          } else {
            sIdx.push(a, b, d);
            sIdx.push(b, c, d);
          }
        }
      }

      const strakeGeo = new THREE.BufferGeometry();
      strakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      strakeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
      strakeGeo.setIndex(sIdx);
      strakeGeo.computeVertexNormals();

      const strakeMesh = new THREE.Mesh(strakeGeo, prowHullMat);
      strakeGrp.add(strakeMesh);

      // Razor-sleek brushed-titanium leading spine strip catching bright creamy-gold grazing rim highlight
      const spineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.40, -0.54, -1.92),
        new THREE.Vector3(side * 1.24, -0.63, -2.90),
        new THREE.Vector3(side * 1.03, -0.76, -3.95),
        new THREE.Vector3(side * 0.79, -0.91, -4.94)
      ]);
      const spineTrim = new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 22, 0.015, 8, false), prowChineEdgeMat);
      strakeGrp.add(spineTrim);
    }
  }

  _buildRecessedConduits(conduitMat, trimMat, cyanAccentMat) {
    // Twin recessed power/telemetry conduits running along the front console sill trough
    for (let c = 0; c < 2; c++) {
      const zOff = -1.505 + c * 0.026;
      const yOff = -0.592 - c * 0.008;
      const sillCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.46, yOff, zOff),
        new THREE.Vector3(-0.72, yOff - 0.006, zOff),
        new THREE.Vector3(0.0, yOff - 0.008, zOff),
        new THREE.Vector3(0.72, yOff - 0.006, zOff),
        new THREE.Vector3(1.46, yOff, zOff)
      ]);
      const cable = new THREE.Mesh(
        new THREE.TubeGeometry(sillCurve, 28, c === 0 ? 0.014 : 0.010, 8, false),
        conduitMat
      );
      this.scene.add(cable);
    }

    // Bolted titanium conduit clamps along the lower sill
    for (const cx of [-1.18, -0.42, 0.42, 1.18]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.028, 0.068), trimMat);
      clamp.position.set(cx, -0.592, -1.495);
      this.scene.add(clamp);
    }

    // Swept side-wall umbilical bundles curving from console sill down to deck grating
    for (const side of [-1, 1]) {
      const sideCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.44, -0.58, -1.46),
        new THREE.Vector3(side * 1.50, -0.72, -1.24),
        new THREE.Vector3(side * 1.48, -0.92, -0.98),
        new THREE.Vector3(side * 1.44, -0.98, -0.55)
      ]);
      const bundle = new THREE.Mesh(new THREE.TubeGeometry(sideCurve, 18, 0.024, 8, false), conduitMat);
      this.scene.add(bundle);

      const traceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.41, -0.59, -1.44),
        new THREE.Vector3(side * 1.46, -0.73, -1.22),
        new THREE.Vector3(side * 1.44, -0.93, -0.96)
      ]);
      const trace = new THREE.Mesh(new THREE.TubeGeometry(traceCurve, 14, 0.005, 6, false), cyanAccentMat);
      this.scene.add(trace);
    }
  }

  _buildHotasControls(trimMat, darkMatteMat, consoleMat, hazardMat, cyanAccentMat, warmAccentMat) {
    // --- Left: Elevated 3D HOTAS Dual-Throttle Quadrant ---
    const throttleGrp = new THREE.Group();
    throttleGrp.position.set(-0.88, -0.525, -1.03);
    throttleGrp.rotation.y = 0.16;
    this.scene.add(throttleGrp);
    this.throttleGrp = throttleGrp;

    const tPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.085, 0.25), consoleMat);
    tPedestal.position.set(0, -0.02, 0);
    throttleGrp.add(tPedestal);

    const throttleBase = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.06, 0.22), trimMat);
    throttleBase.position.set(0, 0.032, 0);
    throttleGrp.add(throttleBase);

    for (const sx of [-0.072, 0.072]) {
      const detentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.006, 0.14), cyanAccentMat);
      detentStrip.position.set(sx, 0.064, -0.01);
      throttleGrp.add(detentStrip);
    }

    for (const tx of [-0.036, 0.036]) {
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.155, 0.034), trimMat);
      lever.position.set(tx, 0.112, -0.022);
      lever.rotation.x = -0.32;
      throttleGrp.add(lever);
    }
    const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.145, 12), darkMatteMat);
    tHandle.rotation.z = Math.PI / 2;
    tHandle.position.set(0, 0.178, -0.048);
    throttleGrp.add(tHandle);

    const tEndCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.018, 12), trimMat);
    tEndCapL.rotation.z = Math.PI / 2;
    tEndCapL.position.set(-0.072, 0.178, -0.048);
    throttleGrp.add(tEndCapL);

    const tEndCapR = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.018, 12), trimMat);
    tEndCapR.rotation.z = Math.PI / 2;
    tEndCapR.position.set(0.072, 0.178, -0.048);
    throttleGrp.add(tEndCapR);

    const tThumbLed = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.008), warmAccentMat);
    tThumbLed.position.set(0.032, 0.194, -0.028);
    throttleGrp.add(tThumbLed);

    // --- Right: Elevated 3D HOTAS Flight Control Stick ---
    const stickGrp = new THREE.Group();
    stickGrp.position.set(0.88, -0.525, -1.03);
    stickGrp.rotation.y = -0.16;
    this.scene.add(stickGrp);
    this.stickGrp = stickGrp;

    const sPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.085, 0.23), consoleMat);
    sPedestal.position.set(0, -0.02, 0);
    stickGrp.add(sPedestal);

    const stickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.090, 0.062, 16), trimMat);
    stickBase.position.set(0, 0.032, 0);
    stickGrp.add(stickBase);

    const gimbalRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0055, 8, 24), warmAccentMat);
    gimbalRing.rotation.x = Math.PI / 2;
    gimbalRing.position.set(0, 0.064, 0);
    stickGrp.add(gimbalRing);

    const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.028, 0.195, 12), darkMatteMat);
    stickShaft.position.set(0, 0.135, 0.016);
    stickShaft.rotation.x = 0.18;
    stickGrp.add(stickShaft);

    const palmRest = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.028, 12), trimMat);
    palmRest.position.set(0, 0.095, 0.012);
    palmRest.rotation.x = 0.18;
    stickGrp.add(palmRest);

    const stickHead = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.052), trimMat);
    stickHead.position.set(0, 0.228, 0.032);
    stickHead.rotation.x = 0.18;
    stickGrp.add(stickHead);

    const stickCap = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), hazardMat);
    stickCap.position.set(0, 0.254, 0.036);
    stickGrp.add(stickCap);

    const stickStatus = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.007, 0.008), cyanAccentMat);
    stickStatus.position.set(-0.014, 0.236, 0.058);
    stickGrp.add(stickStatus);
  }

  _applyResponsiveCamera(aspect) {
    const safeAspect = Math.max(0.35, Math.min(3.2, aspect || 1.77));
    this._aspect = safeAspect;

    // Balanced portrait camera adaptation (aspect < 1.15):
    // Keeps panoramic viewport tall & commanding (avoiding oversized dark ceiling/floor bars)
    // while smoothly tucking OLEDs & HOTAS controls inward so BOTH throttle & stick stay visible on 390x844!
    const narrowT = THREE.MathUtils.clamp((1.15 - safeAspect) / 0.70, 0, 1);
    const smoothNarrow = narrowT * narrowT * (3 - 2 * narrowT);

    this._responsiveFov = THREE.MathUtils.lerp(58, 69, smoothNarrow);
    this._portraitPullbackZ = THREE.MathUtils.lerp(0.0, 0.34, smoothNarrow);

    this.camera.aspect = safeAspect;
    this.camera.fov = this._responsiveFov;
    this.camera.updateProjectionMatrix();

    // Adapt 3 OLED displays cleanly for portrait widths so all 3 stay crisp & uncropped
    const oledSpread = THREE.MathUtils.lerp(1.0, 0.56, smoothNarrow);
    const oledScale = THREE.MathUtils.lerp(1.0, 0.62, smoothNarrow);
    const oledY = THREE.MathUtils.lerp(-0.59, -0.54, smoothNarrow);
    for (const item of this.oledGroups) {
      item.group.position.set(item.baseX * oledSpread, oledY, -1.22);
      item.group.scale.setScalar(oledScale);
    }

    // Tuck HOTAS dual-throttle (left) & flight control stick (right) cleanly into portrait lower corners
    // so they remain prominently visible on mobile portrait (390x844) & tablet portrait (768x1024)
    const hotasX = THREE.MathUtils.lerp(0.88, 0.32, smoothNarrow);
    const hotasY = THREE.MathUtils.lerp(-0.525, -0.68, smoothNarrow);
    const hotasZ = THREE.MathUtils.lerp(-1.03, -0.96, smoothNarrow);
    const hotasScale = THREE.MathUtils.lerp(1.0, 0.68, smoothNarrow);

    this.throttleGrp.position.set(-hotasX, hotasY, hotasZ);
    this.throttleGrp.scale.setScalar(hotasScale);

    this.stickGrp.position.set(hotasX, hotasY, hotasZ);
    this.stickGrp.scale.setScalar(hotasScale);
  }

  _redrawOleds(elapsed, horizonRs) {
    // 1. Left OLED: Schwarzschild gravity-well funnel grid
    {
      const { ctx, tex } = this.oledLeft;
      ctx.fillStyle = '#060c12';
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = 'rgba(84, 196, 255, 0.48)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const y = 26 + i * 16;
        ctx.beginPath();
        for (let x = 16; x <= 240; x += 8) {
          const dx = (x - 128) / 112;
          const dip = Math.exp(-dx * dx * 9.0) * (46 - i * 4) * (0.85 + 0.15 * Math.sin(elapsed * 2.0 + i));
          if (x === 16) ctx.moveTo(x, y + dip);
          else ctx.lineTo(x, y + dip);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#7ad4ff';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`HORIZON  ${horizonRs.toFixed(1)} Rs`, 14, 18);
      tex.needsUpdate = true;
    }

    // 2. Center OLED: Accretion Doppler flux waveform & orbital ring
    {
      const { ctx, tex } = this.oledCenter;
      ctx.fillStyle = '#0c0804';
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = 'rgba(255, 178, 76, 0.34)';
      ctx.beginPath();
      ctx.arc(128, 70, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffbe55';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let x = 12; x <= 244; x += 4) {
        const t = (x / 256) * 10 + elapsed * 2.8;
        const y = 70 + Math.sin(t) * 18 * Math.exp(-Math.pow((x - 128) / 96, 2)) + Math.cos(t * 2.3) * 6;
        if (x === 12) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#ffbe66';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('DOPPLER FLUX · LIVE', 14, 18);
      tex.needsUpdate = true;
    }

    // 3. Right OLED: Thermal shear & multi-core telemetry bars
    {
      const { ctx, tex } = this.oledRight;
      ctx.fillStyle = '#070b10';
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#7cd8ff';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('TIDAL SHEAR · 8T', 14, 18);
      for (let i = 0; i < 8; i++) {
        const lvl = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 3.1 + i * 1.1));
        const bx = 20 + i * 28;
        const bh = Math.round(lvl * 78);
        ctx.fillStyle = lvl > 0.72 ? '#ff9642' : '#4ec4ff';
        ctx.fillRect(bx, 110 - bh, 18, bh);
      }
      tex.needsUpdate = true;
    }
  }

  setSize(width, height) {
    const aspect = width / Math.max(1, height);
    this._applyResponsiveCamera(aspect);
  }

  update(elapsed, glowColor, camOffsetX = 0, camOffsetY = 0, pixelRatio = 1.0, horizonRs = 19.5) {
    // Ensure responsive FOV & portrait Z pullback persist even after CameraController updates shipCamera
    let camDirty = false;
    if (Math.abs(this.camera.fov - this._responsiveFov) > 0.01) {
      this.camera.fov = this._responsiveFov;
      this.camera.updateProjectionMatrix();
      camDirty = true;
    }
    if (this._portraitPullbackZ > 0.0001) {
      if (Math.abs(this.camera.position.z - this._lastFinalCamZ) > 1e-5 || this._lastAppliedPullbackZ === 0) {
        this.camera.position.z += this._portraitPullbackZ;
        camDirty = true;
      }
      this._lastAppliedPullbackZ = this._portraitPullbackZ;
      this._lastFinalCamZ = this.camera.position.z;
    } else {
      this._lastAppliedPullbackZ = 0;
      this._lastFinalCamZ = this.camera.position.z;
    }
    if (camDirty) {
      this.camera.updateMatrixWorld();
    }

    this.windowLight.color.copy(glowColor);
    // Keep Ranger prow grazing backlight luminous creamy-gold tinted naturally by the active singularity
    this._prowLightWork.copy(glowColor).lerp(this._prowLightTint, 0.58);
    this.prowBacklight.color.copy(this._prowLightWork);
    this.prowRimAccent.color.copy(this._prowLightWork);

    this.glassUniforms.uTime.value = elapsed;
    this.glassUniforms.uGlowColor.value.copy(glowColor);
    this.glassUniforms.uCamOffset.value.set(camOffsetX, camOffsetY);
    this.moteUniforms.uTime.value = elapsed;
    this.moteUniforms.uGlowColor.value.copy(glowColor);
    this.moteUniforms.uPixelRatio.value = pixelRatio;

    for (const b of this.blinkLeds) {
      const pulse = 0.50 + 0.50 * Math.sin(elapsed * 2.2 + b.phase);
      if (b.isWarm) b.mat.color.setRGB(1.35 * pulse, 0.70 * pulse, 0.20 * pulse);
      else b.mat.color.setRGB(0.34 * pulse, 0.88 * pulse, 1.18 * pulse);
    }

    // Update animated tactical OLED screens at ~4 Hz for negligible CPU cost
    if (elapsed - this._oledTimer > 0.24 || this._oledTimer > elapsed) {
      this._oledTimer = elapsed;
      this._redrawOleds(elapsed, horizonRs);
    }
  }
}
