import * as THREE from 'three';

const MAX_OCCLUDERS = 16;

export class OcclusionCuller {
  constructor() {
    this._projScreenMatrix = new THREE.Matrix4();
    this._frustum = new THREE.Frustum();
    this._sphere = new THREE.Sphere();
    this._box = new THREE.Box3();
    this._camPos = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();
    this._tmpVec = new THREE.Vector3();
    this._tmpProj = new THREE.Vector3();
    this._tmpViewPos = new THREE.Vector3();

    this._preparedScenes = new WeakSet();
    this._stateMap = new WeakMap();
    this._fallbackBounds = new WeakMap();

    // Reusable buffers to avoid per-frame GC churn
    this._visibleItems = [];
    this._occluders = [];
    for (let i = 0; i < MAX_OCCLUDERS; i++) {
      this._occluders.push({
        object: null,
        minX: 0,
        maxX: 0,
        minY: 0,
        maxY: 0,
        backDist: 0,
        minDist: 0
      });
    }
    this._occluderCandidates = [];
  }

  _prepareScene(activeScene) {
    if (!activeScene || !activeScene.scene || this._preparedScenes.has(activeScene.scene)) return;
    this._preparedScenes.add(activeScene.scene);

    activeScene.scene.traverse((obj) => {
      if (!obj || !obj.isMesh) return;
      if (obj.userData && obj.userData.noFrustumCull) return;
      // Leave custom ShaderMaterials (wind-displaced grass/ground/sky) untouched so they never pop
      if (obj.material && obj.material.isShaderMaterial) return;
      obj.frustumCulled = true;
    });
  }

  _resolveBounds(entry) {
    if (entry.center && Number.isFinite(entry.radius)) {
      return entry;
    }
    let cached = this._fallbackBounds.get(entry.object);
    if (!cached) {
      this._box.setFromObject(entry.object);
      const center = new THREE.Vector3();
      const sphere = new THREE.Sphere();
      this._box.getBoundingSphere(sphere);
      center.copy(sphere.center);
      cached = { center, radius: Math.max(0.5, sphere.radius) };
      this._fallbackBounds.set(entry.object, cached);
    }
    return {
      object: entry.object,
      center: entry.center || cached.center,
      radius: Number.isFinite(entry.radius) ? entry.radius : cached.radius,
      isOccluder: Boolean(entry.isOccluder),
      maxDist: entry.maxDist || 0,
      halfExtents: entry.halfExtents || null
    };
  }

  _getState(object) {
    let st = this._stateMap.get(object);
    if (!st) {
      st = { hidden: false, cullStreak: 0 };
      this._stateMap.set(object, st);
    }
    return st;
  }

  _applyVisibility(object, shouldCull, immediate = false) {
    const st = this._getState(object);
    if (!shouldCull) {
      st.cullStreak = 0;
      st.hidden = false;
      object.visible = true;
      return false;
    }

    if (immediate) {
      st.cullStreak = 2;
      st.hidden = true;
      object.visible = false;
      return true;
    }

    // Smooth zero-flicker hysteresis on screen-space occlusion transitions
    st.cullStreak++;
    if (st.cullStreak >= 2) {
      st.hidden = true;
      object.visible = false;
      return true;
    }
    object.visible = !st.hidden;
    return st.hidden;
  }

  update(camera, activeScene, options = {}) {
    if (!camera || !activeScene) {
      return { total: 0, visible: 0, culled: 0 };
    }

    this._prepareScene(activeScene);

    const rawGroups = typeof activeScene.getCullableGroups === 'function'
      ? activeScene.getCullableGroups()
      : null;

    if (!rawGroups || rawGroups.length === 0) {
      return { total: 0, visible: 0, culled: 0 };
    }

    const seatedInCab = Boolean(options.seatedInCab);

    camera.updateMatrixWorld();
    this._projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._projScreenMatrix);
    camera.getWorldPosition(this._camPos);
    camera.getWorldDirection(this._camFwd);

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const aspect = Math.max(0.35, camera.aspect || 1.6);

    // Interior view-cone cosine threshold when seated inside truck cab
    // Keeps wide peripheral view out windshield + both side windows, culls props behind cab bulkhead
    const cabConeCos = Math.cos(THREE.MathUtils.degToRad(Math.min(82, camera.fov * 0.72 + 28)));

    this._visibleItems.length = 0;
    this._occluderCandidates.length = 0;

    let total = 0;
    let culled = 0;

    // Pass 1: Fast Frustum + Distance + Interior Bulkhead Cone Culling
    for (let i = 0; i < rawGroups.length; i++) {
      const raw = rawGroups[i];
      if (!raw || !raw.object) continue;
      total++;

      const entry = this._resolveBounds(raw);
      const { object, center, radius, maxDist, isOccluder } = entry;

      const dx = center.x - this._camPos.x;
      const dy = center.y - this._camPos.y;
      const dz = center.z - this._camPos.z;
      const dist = Math.hypot(dx, dy, dz);

      // Distance cull
      if (maxDist > 0 && dist - radius > maxDist) {
        if (this._applyVisibility(object, true, true)) culled++;
        continue;
      }

      // Frustum sphere test with 12% safety margin for shadows & wind sway
      this._sphere.center.set(center.x, center.y, center.z);
      this._sphere.radius = radius * 1.12;
      if (!this._frustum.intersectsSphere(this._sphere)) {
        if (this._applyVisibility(object, true, true)) culled++;
        continue;
      }

      // Interior view-cone culling when seated inside truck cab (culls distant props behind rear cab bulkhead)
      if (seatedInCab && dist > radius + 6.5) {
        const invDist = 1 / Math.max(0.001, dist);
        const forwardDot = (dx * this._camFwd.x + dy * this._camFwd.y + dz * this._camFwd.z) * invDist;
        const angPad = Math.min(0.65, radius * invDist * 1.15);
        if (forwardDot + angPad < cabConeCos) {
          if (this._applyVisibility(object, true, false)) culled++;
          continue;
        }
      }

      // Compute view-space forward depth for screen-space projection
      this._tmpViewPos.set(center.x, center.y, center.z).applyMatrix4(camera.matrixWorldInverse);
      const vz = -this._tmpViewPos.z;

      const item = { entry, dist, vz };
      this._visibleItems.push(item);

      if (isOccluder && vz > radius * 1.18 && dist > radius * 1.18) {
        this._occluderCandidates.push(item);
      }
    }

    // Pass 2: Sort active occluders front-to-back and project conservative inner NDC rects
    let occCount = 0;
    if (this._occluderCandidates.length > 0) {
      this._occluderCandidates.sort((a, b) => (a.dist - a.entry.radius) - (b.dist - b.entry.radius));

      const limit = Math.min(MAX_OCCLUDERS, this._occluderCandidates.length);
      for (let i = 0; i < limit; i++) {
        const cand = this._occluderCandidates[i];
        const { object, center, radius, halfExtents } = cand.entry;

        this._tmpProj.set(center.x, center.y, center.z).project(camera);
        if (this._tmpProj.z < -1 || this._tmpProj.z > 1) continue;

        // Conservative inner core so ruined/jagged building silhouettes never false-cull neighbors
        const coreY = halfExtents ? halfExtents.y * 0.56 : radius * 0.42;
        const coreX = halfExtents ? Math.max(halfExtents.x, halfExtents.z) * 0.52 : radius * 0.42;
        const backDepth = cand.vz + radius * 0.45;
        const halfNdcY = (coreY / Math.max(0.5, backDepth)) / tanHalfFov;
        const halfNdcX = (coreX / Math.max(0.5, backDepth)) / (tanHalfFov * aspect);

        // Ignore tiny distant occluders on screen
        if (halfNdcX < 0.045 || halfNdcY < 0.045) continue;

        const slot = this._occluders[occCount++];
        slot.object = object;
        slot.minX = this._tmpProj.x - halfNdcX;
        slot.maxX = this._tmpProj.x + halfNdcX;
        slot.minY = this._tmpProj.y - halfNdcY;
        slot.maxY = this._tmpProj.y + halfNdcY;
        slot.backDist = cand.dist + radius * 0.55;
        slot.minDist = cand.dist - radius;
      }
    }

    // Pass 3: Conservative screen-space occluder test against all remaining visible groups
    for (let i = 0; i < this._visibleItems.length; i++) {
      const item = this._visibleItems[i];
      const { object, center, radius } = item.entry;
      let occluded = false;

      if (occCount > 0 && item.vz > radius * 1.05) {
        this._tmpProj.set(center.x, center.y, center.z).project(camera);
        const frontDepth = Math.max(0.5, item.vz - radius);
        const halfNdcY = (radius / frontDepth) / tanHalfFov;
        const halfNdcX = halfNdcY / aspect;

        const objMinX = this._tmpProj.x - halfNdcX;
        const objMaxX = this._tmpProj.x + halfNdcX;
        const objMinY = this._tmpProj.y - halfNdcY;
        const objMaxY = this._tmpProj.y + halfNdcY;
        const objFrontDist = item.dist - radius;

        for (let o = 0; o < occCount; o++) {
          const occ = this._occluders[o];
          if (occ.object === object) continue;
          if (objFrontDist <= occ.backDist) continue;
          if (
            objMinX >= occ.minX &&
            objMaxX <= occ.maxX &&
            objMinY >= occ.minY &&
            objMaxY <= occ.maxY
          ) {
            occluded = true;
            break;
          }
        }
      }

      if (this._applyVisibility(object, occluded, false)) {
        culled++;
      }
    }

    return {
      total,
      visible: total - culled,
      culled
    };
  }
}
