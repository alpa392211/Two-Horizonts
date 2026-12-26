import * as THREE from 'three';

function createRimSuitMaterial({ coreColor, rimColor, rimPower, rimIntensity }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreColor) },
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimPower: { value: rimPower },
      uRimIntensity: { value: rimIntensity }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform float uRimPower;
      uniform float uRimIntensity;

      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 0.0001), uRimPower);

        // Directional top/side rim bias from the blazing black hole horizon (-Z, +Y)
        float topBias = smoothstep(-0.25, 0.75, N.y) * 0.55 + 0.45;
        float sideRim = fresnel * topBias * uRimIntensity;

        vec3 col = uCoreColor + uRimColor * sideRim;
        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `
  });
}

function buildShoulderPauldron(sideSign, darkMat, ribMat) {
  const pauldron = new THREE.Group();

  // Underlying dark curved shoulder pad hugging the upper shoulder
  const baseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sideSign * 0.14, 0.0, -0.04),
    new THREE.Vector3(sideSign * 0.22, 0.02, 0.0),
    new THREE.Vector3(sideSign * 0.285, 0.045, 0.03)
  ]);
  const baseTube = new THREE.Mesh(new THREE.TubeGeometry(baseCurve, 14, 0.052, 8, false), darkMat);
  pauldron.add(baseTube);

  // 5 stacked curved metallic ribs arcing smoothly along the outer shoulder silhouette
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const xStart = sideSign * (0.145 + t * 0.020);
    const xMid = sideSign * (0.245 + t * 0.025);
    const xTip = sideSign * (0.325 + t * 0.022);

    const yLift = 0.006 + t * 0.026;
    const yTip = 0.042 + t * 0.046;
    const zSpan = 0.095 - t * 0.012;

    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xStart, yLift - 0.012, -zSpan),
      new THREE.Vector3(xMid, yLift + 0.01, -zSpan * 0.35),
      new THREE.Vector3(xTip, yTip, 0.02),
      new THREE.Vector3(xMid, yLift + 0.008, zSpan * 0.62),
      new THREE.Vector3(xStart, yLift - 0.015, zSpan)
    ]);

    const ribGeo = new THREE.TubeGeometry(ribCurve, 22, 0.010, 8, false);
    const rib = new THREE.Mesh(ribGeo, ribMat);
    pauldron.add(rib);
  }

  return pauldron;
}

export function createAstronaut() {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.04;
  root.add(bodyGroup);

  const helmetMat = createRimSuitMaterial({
    coreColor: 0x0b0910,
    rimColor: 0xffe6c8,
    rimPower: 5.4,
    rimIntensity: 0.96
  });

  const suitMat = createRimSuitMaterial({
    coreColor: 0x090710,
    rimColor: 0xc2b0c6,
    rimPower: 5.0,
    rimIntensity: 0.36
  });

  const ribMat = createRimSuitMaterial({
    coreColor: 0x100c16,
    rimColor: 0xf7e1c4,
    rimPower: 4.1,
    rimIntensity: 0.92
  });

  // Spherical helmet
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.228, 36, 36), helmetMat);
  helmet.position.set(0, 0.96, 0.01);
  helmet.scale.set(1.0, 1.03, 1.02);
  bodyGroup.add(helmet);

  // Segmented neck collar rings
  for (let i = 0; i < 3; i++) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.148 + i * 0.014, 0.019, 14, 32),
      ribMat
    );
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.position.set(0, 0.755 - i * 0.024, 0.024);
    bodyGroup.add(collar);
  }

  // Torso sculpted back & chest descending into the flower canopy
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.185, 0.72, 24),
    suitMat
  );
  torso.position.set(0, 0.36, 0.03);
  torso.scale.set(1.16, 1.0, 0.75);
  bodyGroup.add(torso);

  // Detailed EVA PLSS life-support backpack with twin O2 tanks, manifold plate & braided hoses
  const backPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.46, 0.10),
    suitMat
  );
  backPlate.position.set(0, 0.46, 0.155);
  bodyGroup.add(backPlate);

  const plssTrim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.03, 0.025), ribMat);
  plssTrim.position.set(0, 0.65, 0.205);
  bodyGroup.add(plssTrim);

  for (const s of [-1, 1]) {
    // Twin vertical oxygen cylinder tanks flanking the PLSS core
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.34, 12), suitMat);
    tank.position.set(s * 0.095, 0.45, 0.212);
    bodyGroup.add(tank);
    const tankCap = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), ribMat);
    tankCap.position.set(s * 0.095, 0.62, 0.212);
    bodyGroup.add(tankCap);

    // Braided umbilical shoulder hose arcing from backpack over collar
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.09, 0.63, 0.21),
      new THREE.Vector3(s * 0.16, 0.72, 0.14),
      new THREE.Vector3(s * 0.17, 0.72, 0.03)
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.013, 8, false), ribMat);
    bodyGroup.add(hose);
  }

  // Secondary subtle cyan micro-telemetry LED
  const cyanLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.0055, 10, 10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.38, 1.35, 1.75) })
  );
  cyanLed.position.set(0.042, 0.562, 0.210);
  bodyGroup.add(cyanLed);

  // Arms & sleek 5-ribbed shoulder pauldrons
  for (const sideSign of [-1, 1]) {
    const arm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.082, 0.42, 8, 14),
      suitMat
    );
    arm.position.set(sideSign * 0.265, 0.39, 0.03);
    arm.rotation.z = sideSign * 0.16;
    bodyGroup.add(arm);

    const pauldron = buildShoulderPauldron(sideSign, suitMat, ribMat);
    pauldron.position.set(0, 0.66, 0.02);
    bodyGroup.add(pauldron);
  }

  // Delicate horizontal glowing silver bar directly above the crimson back LED
  const barMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.35, 1.38, 1.48)
  });
  const statusBar = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.006, 0.010), barMat);
  statusBar.position.set(0, 0.562, 0.210);
  bodyGroup.add(statusBar);

  // Delicate pulsing crimson-red dorsal LED (clean red bloom halo, no helmet glare)
  const ledMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.95, 0.18, 0.16)
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 16, 16), ledMat);
  led.position.set(0, 0.532, 0.212);
  bodyGroup.add(led);

  return {
    group: root,
    update(elapsed) {
      bodyGroup.position.y = 0.04 + Math.sin(elapsed * 1.15) * 0.008;
      bodyGroup.rotation.z = Math.sin(elapsed * 0.65) * 0.005;

      const pulse = 0.85 + 0.15 * Math.sin(elapsed * 2.4);
      ledMat.color.setRGB(2.95 * pulse, 0.18 * pulse, 0.16 * pulse);
    }
  };
}
