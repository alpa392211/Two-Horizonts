import * as THREE from 'three';
import { focalFromU } from '../ui/HudController.js';

const SENSOR_HEIGHT_MM = 24;
const PORTRAIT_REF_ASPECT = 1.25;

export function fovFromFocalMm(focalMm, aspect = 1.6) {
  const baseHalfTan = SENSOR_HEIGHT_MM / (2 * focalMm);
  const safeAspect = Math.max(0.35, Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6);
  if (safeAspect >= PORTRAIT_REF_ASPECT) {
    return (2 * Math.atan(baseHalfTan) * 180) / Math.PI;
  }
  // Smooth horizontal-FOV compensation on narrow/portrait screens so black hole wings,
  // farmhouse, pickup truck, astronaut, and Abyssus disk stay completely framed.
  const factor = PORTRAIT_REF_ASPECT / safeAspect;
  const compFov = (2 * Math.atan(baseHalfTan * factor) * 180) / Math.PI;
  return Math.min(88, compFov);
}

function compensateFirstPersonFov(baseFovDeg, aspect = 1.6, maxFov = 84) {
  const safeAspect = Math.max(0.35, Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6);
  if (safeAspect >= PORTRAIT_REF_ASPECT) return baseFovDeg;
  const halfRad = (baseFovDeg * Math.PI) / 360;
  const factor = Math.pow(PORTRAIT_REF_ASPECT / safeAspect, 0.48);
  const compFov = (2 * Math.atan(Math.tan(halfRad) * factor) * 180) / Math.PI;
  return Math.min(maxFov, compFov);
}

export class CameraController {
  constructor(camera, spaceshipCamera, domElement) {
    this.camera = camera;
    this.shipCamera = spaceshipCamera;
    this.domElement = domElement;

    this.perspective = 'orbit'; // 'orbit' | 'firstperson' | 'spaceship'
    this.seatedInCab = false;

    // Orbit state
    this.targetRailU = 0.5;
    this.currentRailU = 0.5;
    this.targetOrbitYaw = 0;
    this.currentOrbitYaw = 0;
    this.targetOrbitPitch = 0;
    this.currentOrbitPitch = 0;

    // Pointer hover parallax
    this.pointerNormX = 0;
    this.pointerNormY = 0;
    this.smoothPointerX = 0;
    this.smoothPointerY = 0;

    // First-person state (Truck Cab seated/exit OR Astronaut visor walk)
    this.fpPos = new THREE.Vector3(0, 1.5, 10);
    this.fpVel = new THREE.Vector3();
    this.fpYaw = 0;
    this.fpPitch = 0;
    this.fpTargetYaw = 0;
    this.fpTargetPitch = 0;
    this.fpRig = null;
    this.fpBobPhase = 0;

    // Spaceship bounded cabin movement state
    this.shipPos = new THREE.Vector3(0, 0, 0);
    this.shipTargetPos = new THREE.Vector3(0, 0, 0);
    this.shipYaw = 0;
    this.shipPitch = 0;
    this.shipTargetYaw = 0;
    this.shipTargetPitch = 0;

    this.keys = new Set();
    this.isPointerLocked = false;

    this._tmpFwd = new THREE.Vector3();
    this._tmpRight = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3(0, 1, 0);
    this._tmpMove = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
    });
  }

  onKeyDown(code) { this.keys.add(code); }
  onKeyUp(code) { this.keys.delete(code); }
  clearKeys() { this.keys.clear(); }

  togglePointerLock() {
    if (this.perspective !== 'firstperson') return;
    if (document.pointerLockElement === this.domElement) {
      document.exitPointerLock?.();
    } else {
      this.domElement.requestPointerLock?.();
    }
  }

  setPointerNorm(nx, ny) {
    this.pointerNormX = nx;
    this.pointerNormY = ny;
  }

  applyLookDelta(dx, dy, activeScene) {
    if (this.perspective === 'orbit') {
      if (activeScene && activeScene.id === 'abyssus') {
        // Free 360-degree space orbit around Abyssus!
        this.targetOrbitYaw -= dx * 0.0042;
        this.targetOrbitPitch = THREE.MathUtils.clamp(
          this.targetOrbitPitch + dy * 0.0034,
          -0.16,
          1.12
        );
      } else {
        this.targetOrbitYaw = THREE.MathUtils.clamp(this.targetOrbitYaw - dx * 0.0026, -0.55, 0.55);
        this.targetOrbitPitch = THREE.MathUtils.clamp(this.targetOrbitPitch + dy * 0.0022, -0.22, 0.38);
      }
    } else if (this.perspective === 'firstperson') {
      const sens = this.isPointerLocked ? 0.0022 : 0.0034;
      this.fpTargetYaw -= dx * sens;
      if (this.seatedInCab && this.fpRig && this.fpRig.kind === 'truck-cab') {
        this.fpTargetYaw = THREE.MathUtils.clamp(
          this.fpTargetYaw,
          this.fpRig.initialYaw - 2.35,
          this.fpRig.initialYaw + 2.35
        );
        this.fpTargetPitch = THREE.MathUtils.clamp(this.fpTargetPitch - dy * sens, -0.45, 0.72);
      } else {
        this.fpTargetPitch = THREE.MathUtils.clamp(this.fpTargetPitch - dy * sens, -1.25, 1.25);
      }
    } else if (this.perspective === 'spaceship') {
      this.shipTargetYaw = THREE.MathUtils.clamp(this.shipTargetYaw - dx * 0.0022, -0.48, 0.48);
      this.shipTargetPitch = THREE.MathUtils.clamp(this.shipTargetPitch - dy * 0.0018, -0.30, 0.30);
    }
  }

  toggleTruckSeat(activeScene) {
    if (this.perspective !== 'firstperson' || !this.fpRig || this.fpRig.kind !== 'truck-cab') {
      return null;
    }
    if (this.seatedInCab) {
      // Exit truck to walk outside on the meadow
      this.seatedInCab = false;
      this.fpPos.copy(this.fpRig.exitPos);
      this.fpVel.set(0, 0, 0);
      this.fpYaw = 0.0;
      this.fpTargetYaw = 0.0;
      this.fpPitch = 0.06;
      this.fpTargetPitch = 0.06;
    } else {
      // Re-enter truck cab
      this.seatedInCab = true;
      this.fpPos.copy(this.fpRig.seatPos);
      this.fpVel.set(0, 0, 0);
      this.fpYaw = this.fpRig.initialYaw;
      this.fpTargetYaw = this.fpRig.initialYaw;
      this.fpPitch = this.fpRig.initialPitch;
      this.fpTargetPitch = this.fpRig.initialPitch;
    }
    return this.seatedInCab;
  }

  setPerspective(nextMode, activeScene) {
    const rig = activeScene.getFirstPersonRig ? activeScene.getFirstPersonRig() : null;
    const hasShip = Boolean(activeScene.getSpaceshipAnchor && activeScene.getSpaceshipAnchor());
    if (nextMode === 'firstperson' && !rig) nextMode = 'orbit';
    if (nextMode === 'spaceship' && !hasShip) nextMode = 'orbit';
    this.perspective = nextMode;
    if (nextMode !== 'firstperson' && document.pointerLockElement === this.domElement) {
      document.exitPointerLock?.();
    }
    this.resetForScene(activeScene, false);
  }

  resetForScene(activeScene, resetRail = true) {
    if (resetRail) {
      this.targetRailU = activeScene.uHome;
      this.currentRailU = activeScene.uHome;
    }
    this.targetOrbitYaw = 0;
    this.currentOrbitYaw = 0;
    this.targetOrbitPitch = 0;
    this.currentOrbitPitch = 0;

    this.fpRig = activeScene.getFirstPersonRig ? activeScene.getFirstPersonRig() : null;
    const hasShip = Boolean(activeScene.getSpaceshipAnchor && activeScene.getSpaceshipAnchor());
    if (this.perspective === 'firstperson' && !this.fpRig) this.perspective = 'orbit';
    if (this.perspective === 'spaceship' && !hasShip) this.perspective = 'orbit';

    if (this.fpRig) {
      if (this.fpRig.kind === 'truck-cab') {
        this.seatedInCab = this.perspective === 'firstperson';
        this.fpPos.copy(this.fpRig.seatPos);
        this.fpYaw = this.fpRig.initialYaw;
        this.fpTargetYaw = this.fpRig.initialYaw;
        this.fpPitch = this.fpRig.initialPitch;
        this.fpTargetPitch = this.fpRig.initialPitch;
      } else {
        this.seatedInCab = false;
        this.fpPos.copy(this.fpRig.eye);
        this.fpYaw = this.fpRig.initialYaw || 0;
        this.fpTargetYaw = this.fpRig.initialYaw || 0;
        this.fpPitch = this.fpRig.initialPitch || 0.03;
        this.fpTargetPitch = this.fpRig.initialPitch || 0.03;
      }
      this.fpVel.set(0, 0, 0);
      this.fpBobPhase = 0;
    } else {
      this.seatedInCab = false;
    }

    this.shipPos.set(0, 0, 0);
    this.shipTargetPos.set(0, 0, 0);
    this.shipYaw = 0;
    this.shipPitch = 0;
    this.shipTargetYaw = 0;
    this.shipTargetPitch = 0;
  }

  getVisorOffsets() {
    if (this.perspective === 'firstperson' && this.fpRig && this.fpRig.kind === 'astronaut') {
      return {
        yaw: this.fpYaw + this.smoothPointerX * 0.08,
        pitch: this.fpPitch - this.smoothPointerY * 0.05
      };
    }
    return { yaw: 0, pitch: 0 };
  }

  update(dt, elapsed, activeScene) {
    const safeDt = Math.min(dt, 0.1);
    const damp = 1 - Math.exp(-7.5 * safeDt);
    const pDamp = 1 - Math.exp(-3.4 * safeDt);
    const aspect = this.camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));

    this.smoothPointerX += (this.pointerNormX - this.smoothPointerX) * pDamp;
    this.smoothPointerY += (this.pointerNormY - this.smoothPointerY) * pDamp;
    this.currentRailU += (this.targetRailU - this.currentRailU) * damp;

    if (this.perspective === 'orbit') {
      this.currentOrbitYaw += (this.targetOrbitYaw - this.currentOrbitYaw) * damp;
      this.currentOrbitPitch += (this.targetOrbitPitch - this.currentOrbitPitch) * damp;

      const focalMm = focalFromU(this.currentRailU);
      const nextFov = fovFromFocalMm(focalMm, aspect);
      if (Math.abs(this.camera.fov - nextFov) > 0.001) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }

      const pose = activeScene.computeCameraPose(this.currentRailU);
      const driftYaw = Math.sin(elapsed * 0.22) * 0.0024 + Math.sin(elapsed * 0.51 + 1.4) * 0.0009;
      const driftPitch = Math.sin(elapsed * 0.17 + 1.1) * 0.0014 + Math.sin(elapsed * 0.43) * 0.0006;

      const offset = pose.position.clone().sub(pose.target);
      const totalYaw = this.currentOrbitYaw - this.smoothPointerX * (activeScene.id === 'abyssus' ? 0.025 : 0.015) + driftYaw;
      const totalPitch = this.currentOrbitPitch + this.smoothPointerY * 0.009 + driftPitch;

      const sph = new THREE.Spherical().setFromVector3(offset);
      sph.theta += totalYaw;
      const minPhi = activeScene.id === 'abyssus' ? 0.16 : 0.35;
      const maxPhi = activeScene.id === 'abyssus' ? 1.50 : 1.92;
      sph.phi = THREE.MathUtils.clamp(sph.phi - totalPitch, minPhi, maxPhi);
      offset.setFromSpherical(sph);

      const finalPos = pose.target.clone().add(offset);
      if (activeScene.id !== 'abyssus') {
        finalPos.y = Math.max(0.65, finalPos.y);
      }

      this.camera.position.copy(finalPos);
      this.camera.lookAt(pose.target);
      this.camera.updateMatrixWorld();

      return {
        altitude: pose.altitude,
        horizonRs: pose.horizonRs,
        seatedInCab: false,
        shipOffsetX: 0,
        shipOffsetY: 0,
        walkBob: 0,
        lookOffsets: { yaw: 0, pitch: 0 }
      };
    }

    if (this.perspective === 'firstperson' && this.fpRig) {
      const lookDamp = 1 - Math.exp(-9.0 * safeDt);
      this.fpYaw += (this.fpTargetYaw - this.fpYaw) * lookDamp;
      this.fpPitch += (this.fpTargetPitch - this.fpPitch) * lookDamp;

      // Subtle hover look offset inside truck cab / astronaut visor for immediate natural feel
      const hoverYaw = this.seatedInCab ? (-this.smoothPointerX * 0.16) : 0;
      const hoverPitch = this.seatedInCab ? (-this.smoothPointerY * 0.10) : 0;

      const baseFov = this.seatedInCab ? 64 : (this.fpRig.kind === 'astronaut' ? 60 : 62);
      const targetFov = compensateFirstPersonFov(baseFov, aspect, this.seatedInCab ? 84 : 82);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, damp);
        this.camera.updateProjectionMatrix();
      }

      this._tmpEuler.set(this.fpPitch + hoverPitch, this.fpYaw + hoverYaw, 0, 'YXZ');
      this._tmpQuat.setFromEuler(this._tmpEuler);

      if (this.seatedInCab) {
        // Seated inside the pickup truck cab with subtle breathing sway
        const breathY = Math.sin(elapsed * 1.1) * 0.008;
        const swayX = Math.sin(elapsed * 0.6) * 0.005;
        this.camera.position.set(this.fpRig.seatPos.x + swayX, this.fpRig.seatPos.y + breathY, this.fpRig.seatPos.z);
        this.camera.quaternion.copy(this._tmpQuat);
        this.camera.updateMatrixWorld();

        return {
          altitude: this.fpRig.seatPos.y,
          horizonRs: 17.8,
          seatedInCab: true,
          shipOffsetX: 0,
          shipOffsetY: 0,
          walkBob: breathY,
          lookOffsets: {
            yaw: this.fpYaw + hoverYaw,
            pitch: this.fpPitch + hoverPitch
          }
        };
      }

      // Walking on foot (Viola astronaut OR Aurum outside the truck)
      this._tmpFwd.set(-Math.sin(this.fpYaw), 0, -Math.cos(this.fpYaw)).normalize();
      this._tmpRight.crossVectors(this._tmpFwd, this._tmpUp).normalize();
      this._tmpMove.set(0, 0, 0);

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this._tmpMove.add(this._tmpFwd);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this._tmpMove.sub(this._tmpFwd);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this._tmpMove.add(this._tmpRight);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this._tmpMove.sub(this._tmpRight);

      const isAstro = this.fpRig.kind === 'astronaut';
      const boost = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) ? (isAstro ? 1.55 : 2.1) : 1.0;
      const moveSpeed = this.fpRig.walkSpeed * boost;
      if (this._tmpMove.lengthSq() > 0.0001) {
        this._tmpMove.normalize().multiplyScalar(moveSpeed);
      }

      const velDamp = 1 - Math.exp(-(isAstro ? 5.2 : 8.2) * safeDt);
      this.fpVel.lerp(this._tmpMove, velDamp);
      this.fpPos.addScaledVector(this.fpVel, safeDt);

      this.fpPos.x = THREE.MathUtils.clamp(this.fpPos.x, -42, 42);
      this.fpPos.z = THREE.MathUtils.clamp(this.fpPos.z, isAstro ? -26 : -2.2, isAstro ? 26 : 58);
      this.fpPos.y = this.fpRig.minY;

      let bobY = 0;
      const horizSpeed = Math.hypot(this.fpVel.x, this.fpVel.z);
      if (horizSpeed > 0.2) {
        this.fpBobPhase += safeDt * (isAstro ? 4.4 : 6.8 + horizSpeed * 0.45);
        bobY = Math.sin(this.fpBobPhase) * (isAstro ? 0.042 : 0.032) * Math.min(1, horizSpeed / 3.5);
      } else {
        bobY = Math.sin(elapsed * 1.15) * 0.007;
      }

      this.camera.position.set(this.fpPos.x, this.fpPos.y + bobY, this.fpPos.z);
      this.camera.quaternion.copy(this._tmpQuat);
      this.camera.updateMatrixWorld();

      const homePose = activeScene.computeCameraPose(activeScene.uHome);
      const liveRs = THREE.MathUtils.clamp(homePose.horizonRs + (this.fpPos.z - homePose.position.z) * 0.14, 10.0, 42.0);

      return {
        altitude: this.fpPos.y,
        horizonRs: liveRs,
        seatedInCab: false,
        shipOffsetX: 0,
        shipOffsetY: 0,
        walkBob: bobY,
        lookOffsets: {
          yaw: this.fpYaw + this.smoothPointerX * 0.08,
          pitch: this.fpPitch - this.smoothPointerY * 0.05
        }
      };
    }

    // SPACESHIP OBSERVATION DECK (available across all 3 worlds including Abyssus!)
    const anchor = activeScene.getSpaceshipAnchor();
    const shipSpeed = 1.15;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.shipTargetPos.x -= shipSpeed * safeDt;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.shipTargetPos.x += shipSpeed * safeDt;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.shipTargetPos.z -= shipSpeed * safeDt;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.shipTargetPos.z += shipSpeed * safeDt;
    if (this.keys.has('Space') || this.keys.has('KeyE')) this.shipTargetPos.y += shipSpeed * 0.7 * safeDt;
    if (this.keys.has('KeyC')) this.shipTargetPos.y -= shipSpeed * 0.7 * safeDt;

    this.shipTargetPos.x = THREE.MathUtils.clamp(this.shipTargetPos.x, -0.52, 0.52);
    this.shipTargetPos.y = THREE.MathUtils.clamp(this.shipTargetPos.y, -0.22, 0.22);
    this.shipTargetPos.z = THREE.MathUtils.clamp(this.shipTargetPos.z, -0.42, 0.34);

    const sDamp = 1 - Math.exp(-5.2 * safeDt);
    this.shipPos.lerp(this.shipTargetPos, sDamp);
    this.shipYaw += (this.shipTargetYaw - this.shipYaw) * sDamp;
    this.shipPitch += (this.shipTargetPitch - this.shipPitch) * sDamp;

    const totalCabinX = THREE.MathUtils.clamp(this.shipPos.x + this.smoothPointerX * 0.14, -0.58, 0.58);
    const totalCabinY = THREE.MathUtils.clamp(this.shipPos.y - this.smoothPointerY * 0.08, -0.26, 0.26);
    const totalCabinZ = this.shipPos.z;

    const totalYaw = this.shipYaw - this.smoothPointerX * 0.11;
    const totalPitch = this.shipPitch - this.smoothPointerY * 0.065;

    const quake = activeScene.id === 'abyssus' ? 0.0024 : 0.0016;
    const vibX = (Math.sin(elapsed * 19.3) * 0.5 + Math.sin(elapsed * 31.7) * 0.5) * quake;
    const vibY = (Math.cos(elapsed * 23.1) * 0.5 + Math.sin(elapsed * 37.9) * 0.5) * quake;

    this.shipCamera.position.set(totalCabinX + vibX, totalCabinY + vibY, totalCabinZ);
    this._tmpEuler.set(totalPitch, totalYaw, Math.sin(elapsed * 0.35) * 0.005, 'YXZ');
    this.shipCamera.quaternion.setFromEuler(this._tmpEuler);
    this.shipCamera.updateMatrixWorld();

    const railScale = THREE.MathUtils.lerp(0.84, 1.32, this.currentRailU);
    const worldFov = fovFromFocalMm(anchor.focalMm * railScale, aspect);
    if (Math.abs(this.camera.fov - worldFov) > 0.05) {
      this.camera.fov = worldFov;
      this.camera.updateProjectionMatrix();
    }

    const baseDir = anchor.target.clone().sub(anchor.position).normalize();
    const baseYaw = Math.atan2(-baseDir.x, -baseDir.z);
    const basePitch = Math.asin(THREE.MathUtils.clamp(baseDir.y, -0.95, 0.95));

    this.camera.position.set(
      anchor.position.x + totalCabinX * 1.9 + vibX * 2.5,
      anchor.position.y + totalCabinY * 1.4 + vibY * 2.5,
      anchor.position.z + totalCabinZ * 4.5
    );
    this._tmpEuler.set(basePitch + totalPitch * 0.85, baseYaw + totalYaw * 0.85, Math.sin(elapsed * 0.35) * 0.005, 'YXZ');
    this.camera.quaternion.setFromEuler(this._tmpEuler);
    this.camera.updateMatrixWorld();

    return {
      altitude: anchor.altitude,
      horizonRs: THREE.MathUtils.clamp(anchor.horizonRs + (0.5 - this.currentRailU) * 4.2, 8.5, 38.0),
      seatedInCab: false,
      shipOffsetX: totalCabinX,
      shipOffsetY: totalCabinY,
      walkBob: 0,
      lookOffsets: {
        yaw: totalYaw,
        pitch: totalPitch
      }
    };
  }
}
