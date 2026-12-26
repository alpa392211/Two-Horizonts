import * as THREE from 'three';

function createBlurredBlossomTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  const drawPetal = (cx, cy, rx, ry, rot, alpha) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
    grad.addColorStop(0.0, `rgba(235, 229, 244, ${alpha})`);
    grad.addColorStop(0.55, `rgba(182, 172, 206, ${alpha * 0.65})`);
    grad.addColorStop(1.0, 'rgba(130, 120, 160, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawPetal(128, 114, 42, 68, 0.0, 0.84);
  drawPetal(94, 128, 36, 58, -0.38, 0.68);
  drawPetal(162, 128, 36, 58, 0.38, 0.68);
  drawPetal(128, 152, 42, 46, 0.0, 0.60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createForegroundBokeh() {
  const group = new THREE.Group();
  const tex = createBlurredBlossomTexture();

  // Positioned right inside the lower-left and lower-right corners of Viola's 57mm default view
  const specs = [
    { pos: [-0.46, 0.90, 2.38], scale: [0.27, 0.33], rot: -0.18, opacity: 0.80, phase: 0.2 },
    { pos: [-0.30, 0.88, 2.48], scale: [0.24, 0.30], rot: 0.14, opacity: 0.74, phase: 1.7 },
    { pos: [0.34, 0.89, 2.42], scale: [0.26, 0.32], rot: -0.14, opacity: 0.76, phase: 2.5 },
    { pos: [0.48, 0.93, 2.30], scale: [0.31, 0.38], rot: 0.22, opacity: 0.82, phase: 0.9 },
    { pos: [0.56, 0.86, 2.44], scale: [0.25, 0.30], rot: 0.42, opacity: 0.70, phase: 3.4 }
  ];

  const items = specs.map((spec) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: spec.opacity,
      depthWrite: false,
      depthTest: true
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.scale[0], spec.scale[1]), mat);
    mesh.position.set(...spec.pos);
    mesh.rotation.z = spec.rot;
    mesh.renderOrder = 20;
    group.add(mesh);
    return { mesh, mat, basePos: [...spec.pos], baseRot: spec.rot, baseOpacity: spec.opacity, phase: spec.phase };
  });

  return {
    group,
    update(elapsed, camera) {
      const dist = camera.position.z - 2.35;
      const zoomFade = THREE.MathUtils.smoothstep(dist, 0.85, 1.38);
      const altFade = 1.0 - THREE.MathUtils.smoothstep(camera.position.y, 1.24, 1.65);
      const vis = zoomFade * altFade;

      group.visible = vis > 0.01;
      for (const item of items) {
        item.mesh.position.x = item.basePos[0] + Math.sin(elapsed * 0.9 + item.phase) * 0.015;
        item.mesh.position.y = item.basePos[1] + Math.cos(elapsed * 0.7 + item.phase) * 0.010;
        item.mesh.rotation.z = item.baseRot + Math.sin(elapsed * 0.8 + item.phase) * 0.035;
        item.mat.opacity = item.baseOpacity * vis;
      }
    }
  };
}
