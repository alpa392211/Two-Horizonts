import * as THREE from 'three';
import './style.css';
import { PostPipeline } from './post/PostPipeline.js';
import { AurumScene } from './scenes/AurumScene.js';
import { ViolaScene } from './scenes/ViolaScene.js';
import { AbyssusScene } from './scenes/AbyssusScene.js';
import { SpaceshipInterior } from './objects/SpaceshipInterior.js';
import { AstronautInterior } from './objects/AstronautInterior.js';
import { HelmetVisor } from './objects/HelmetVisor.js';
import { CameraController, fovFromFocalMm } from './camera/CameraController.js';
import { HudController, uFromFocal } from './ui/HudController.js';
import { WindAudioEngine } from './audio/WindAudioEngine.js';
import { OcclusionCuller } from './perf/OcclusionCuller.js';

const PERF_MODES = ['MAX', 'ULTRA', 'PERF'];
const SKY_SCALES = { MAX: 0.75, ULTRA: 1.0, PERF: 0.55 };

class App {
  constructor() {
    this.canvas = document.getElementById('viewport');

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      powerPreference: 'high-performance',
      antialias: false
    });
    this.nativeDpr = Math.min(window.devicePixelRatio || 1, 2.0);
    this.perfMode = 'MAX';
    this.renderScale = 1.0;

    this.renderer.setPixelRatio(this.nativeDpr * this.renderScale);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = true;

    const initAspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(
      fovFromFocalMm(49, initAspect),
      initAspect,
      0.1,
      3600
    );

    this.spaceship = new SpaceshipInterior();
    this.astronautInterior = new AstronautInterior();
    this.visor = new HelmetVisor();
    this.cameraCtrl = new CameraController(this.camera, this.spaceship.camera, this.canvas);

    this.scenes = {
      aurum: new AurumScene(),
      viola: new ViolaScene(),
      abyssus: new AbyssusScene()
    };

    this.activeKey = 'aurum';
    this.activeScene = this.scenes.aurum;

    this.pipeline = new PostPipeline(
      this.renderer,
      this.activeScene.scene,
      this.activeScene.sky.scene,
      this.camera,
      this.spaceship,
      this.astronautInterior
    );
    this.pipeline.setScene(this.activeScene.scene, this.activeScene.sky.scene, 'aurum');
    this.pipeline.setSkyScale(SKY_SCALES[this.perfMode]);
    this.pipeline.setSpaceshipEnabled(false);
    this.pipeline.setAstronautInteriorEnabled?.(false);

    this.windAudio = new WindAudioEngine();
    this.occlusionCuller = new OcclusionCuller();

    this.isDragging = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.activePointers = new Map();
    this.lastPinchDist = null;

    this.isPaused = false;
    this.simTime = 0;
    this.lastFrameTime = performance.now();
    this.fpsFrames = 0;
    this.fpsAccum = 0;
    this.displayedFps = 60;
    this.lastHorizonRs = 17.8;

    this.transitionPhase = 'idle';
    this.transitionProgress = 0;
    this.pendingSceneKey = null;
    this.fadeMultiplier = 1.0;

    this._tmpProj = new THREE.Vector3();

    this.hud = new HudController({
      onReset: () => this.resetView(),
      onResetFocal: () => this.resetFocal(),
      onTogglePause: (paused) => { this.isPaused = paused; },
      onToggleAudio: () => {
        const muted = this.windAudio.toggleMute();
        this.hud.setAudioMuted(muted);
      },
      onCyclePerf: () => this.cyclePerfMode(),
      onSwitchScene: (sceneId) => this.switchScene(sceneId),
      onSwitchPerspective: (mode) => this.switchPerspective(mode),
      onToggleTruckSeat: () => this.toggleTruckSeat(),
      onVirtualKey: (code, pressed) => {
        this._unlockAudioOnce();
        if (pressed) this.cameraCtrl.onKeyDown(code);
        else this.cameraCtrl.onKeyUp(code);
      },
      onSetRailU: (u) => {
        this.cameraCtrl.targetRailU = Math.max(0, Math.min(1, u));
      },
      onNudgeRailU: (delta) => {
        this.cameraCtrl.targetRailU = Math.max(0, Math.min(1, this.cameraCtrl.targetRailU + delta));
      }
    });

    this.windAudio.onStateChange = ({ muted }) => this.hud.setAudioMuted(muted);

    // Initial state
    this.cameraCtrl.resetForScene(this.activeScene, true);
    this.hud.setActiveTab('aurum');
    this.hud.setActivePerspective('orbit');
    this.hud.configurePerspectiveButtons({
      firstPersonRig: this.activeScene.getFirstPersonRig?.() || null,
      hasSpaceship: Boolean(this.activeScene.getSpaceshipAnchor?.())
    });
    this.hud.setPerfLabel(this.perfMode);
    this.hud.applySceneMeta(this.activeScene.getMeta());
    this.hud.updateRail(this.cameraCtrl.currentRailU);
    this._syncTouchControls();

    // URL params: ?scene=aurum|viola|abyssus&persp=orbit|firstperson|spaceship&mm=49&t=0&hud=0&bars=1
    const params = new URLSearchParams(window.location.search);
    const urlScene = params.get('scene');
    if (urlScene && this.scenes[urlScene]) {
      this.activeKey = urlScene;
      this.activeScene = this.scenes[urlScene];
      this.pipeline.setScene(this.activeScene.scene, this.activeScene.sky.scene, urlScene);
      this.hud.setActiveTab(urlScene);
      this.hud.configurePerspectiveButtons({
        firstPersonRig: this.activeScene.getFirstPersonRig?.() || null,
        hasSpaceship: Boolean(this.activeScene.getSpaceshipAnchor?.())
      });
      this.hud.applySceneMeta(this.activeScene.getMeta());
      this.cameraCtrl.resetForScene(this.activeScene, true);
    }
    const urlPersp = params.get('persp');
    if (urlPersp && ['orbit', 'firstperson', 'spaceship'].includes(urlPersp)) {
      this.switchPerspective(urlPersp, true);
    }
    if (params.get('mm')) {
      const u = uFromFocal(parseFloat(params.get('mm')));
      this.cameraCtrl.targetRailU = u;
      this.cameraCtrl.currentRailU = u;
    }
    if (params.get('t')) this.simTime = parseFloat(params.get('t'));
    if (params.get('hud') === '0') this.hud.hideHud();

    this.cinematicBars = params.get('bars') === '1';
    this.pipeline.setBars(this.cinematicBars ? 1 : 0);

    this._bindCanvasEvents();
    this._bindWindowEvents();
    this._applyPixelScale();
    this._loop();
  }

  _unlockAudioOnce() {
    if (!this.windAudio.isUnlocked && !this.windAudio.isStarting) {
      this.windAudio.unlock();
    }
  }

  _applyPixelScale() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.nativeDpr = Math.min(window.devicePixelRatio || 1, 2.0);
    const effDpr = Math.max(0.65, Math.min(2.0, this.nativeDpr * this.renderScale));
    this.renderer.setPixelRatio(effDpr);
    this.renderer.setSize(w, h);
    this.pipeline.setPixelRatio(effDpr, w, h);
    this.spaceship.setSize(w, h);
    this.astronautInterior.setSize(w, h);
  }

  _isAstronautView() {
    const rig = this.activeScene.getFirstPersonRig ? this.activeScene.getFirstPersonRig() : null;
    return this.cameraCtrl.perspective === 'firstperson' && Boolean(rig) && rig.kind === 'astronaut';
  }

  _syncTouchControls() {
    const persp = this.cameraCtrl.perspective;
    const rig = this.activeScene.getFirstPersonRig ? this.activeScene.getFirstPersonRig() : null;
    const isTruckMode = persp === 'firstperson' && Boolean(rig) && rig.kind === 'truck-cab';
    const seatedInCab = isTruckMode && this.cameraCtrl.seatedInCab;
    const showMovePad =
      persp === 'spaceship' ||
      (persp === 'firstperson' && Boolean(rig) && (!isTruckMode || !seatedInCab));

    this.hud.setTouchControlsState({
      showTruckAction: isTruckMode,
      seatedInCab,
      showMovePad
    });
  }

  toggleTruckSeat() {
    this._unlockAudioOnce();
    const seated = this.cameraCtrl.toggleTruckSeat(this.activeScene);
    if (seated === true) {
      this.hud.showHint('INSIDE TRUCK CAB · [E] EXIT TRUCK', 3400);
    } else if (seated === false) {
      this.hud.showHint('OUTSIDE TRUCK · WASD WALK · [E] ENTER TRUCK', 3400);
    }
    this._syncTouchControls();
  }

  cyclePerfMode() {
    const idx = (PERF_MODES.indexOf(this.perfMode) + 1) % PERF_MODES.length;
    this.perfMode = PERF_MODES[idx];
    this.hud.setPerfLabel(this.perfMode);
    this.renderScale = this.perfMode === 'PERF' ? 0.78 : 1.0;
    this.pipeline.setSkyScale(SKY_SCALES[this.perfMode]);
    this._applyPixelScale();

    const hints = {
      MAX: 'GPU MAX · 0.75x SKY + FULL 3D + ADAPTIVE SAFETY',
      ULTRA: 'GPU ULTRA · 1.0x SKY + LOCKED FULL RESOLUTION',
      PERF: 'GPU PERF · 0.55x SKY + 78% 3D FOR HIGH FPS'
    };
    this.hud.showHint(hints[this.perfMode], 2600);
  }

  switchPerspective(mode, silent = false) {
    const rig = this.activeScene.getFirstPersonRig ? this.activeScene.getFirstPersonRig() : null;
    const hasShip = Boolean(this.activeScene.getSpaceshipAnchor?.());
    if (mode === 'firstperson' && !rig) mode = 'orbit';
    if (mode === 'spaceship' && !hasShip) mode = 'orbit';
    this.cameraCtrl.setPerspective(mode, this.activeScene);
    const isAstronaut = mode === 'firstperson' && Boolean(rig) && rig.kind === 'astronaut';
    this.pipeline.setSpaceshipEnabled(mode === 'spaceship');
    this.pipeline.setAstronautInteriorEnabled?.(isAstronaut);
    this.visor.setVisible(isAstronaut);
    this.hud.setActivePerspective(mode);
    this._syncTouchControls();

    if (!silent) {
      if (mode === 'firstperson' && rig) {
        if (rig.kind === 'truck-cab') {
          this.hud.showHint('MOUSE / DRAG LOOK · [E] EXIT TRUCK · [1-3] WORLDS', 5200);
        } else {
          this.hud.showHint('MOUSE / DRAG LOOK · WASD WALK IN FIELD · SHIFT FASTER', 5200);
        }
      } else if (mode === 'spaceship') {
        this.hud.showHint('MOUSE / DRAG / WASD MOVE INSIDE DECK · SCROLL ZOOM', 5200);
      } else if (this.activeKey === 'abyssus') {
        this.hud.showHint('DRAG 360° ORBIT IN SPACE · SCROLL ZOOM DISTANCE', 4200);
      } else {
        this.hud.showHint('DRAG ORBIT · SCROLL FOCAL LENGTH · [1-3] WORLDS', 3800);
      }
    }
  }

  _bindCanvasEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this._unlockAudioOnce();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.canvas.setPointerCapture(e.pointerId);

      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.canvas.classList.add('is-dragging');
      } else if (this.activePointers.size === 2) {
        this.isDragging = false;
        const pts = Array.from(this.activePointers.values());
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      this.cameraCtrl.setPointerNorm(
        (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
        (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1
      );

      if (this.cameraCtrl.isPointerLocked) {
        this.cameraCtrl.applyLookDelta(e.movementX || 0, e.movementY || 0, this.activeScene);
        return;
      }

      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.activePointers.size === 2 && this.lastPinchDist !== null) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const delta = dist - this.lastPinchDist;
        this.lastPinchDist = dist;
        this.cameraCtrl.targetRailU = Math.max(0, Math.min(1, this.cameraCtrl.targetRailU + delta * 0.0022));
        return;
      }

      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.cameraCtrl.applyLookDelta(dx, dy, this.activeScene);
    });

    const endDrag = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
      if (this.activePointers.size < 2) this.lastPinchDist = null;
      if (this.activePointers.size === 0) {
        this.isDragging = false;
        this.canvas.classList.remove('is-dragging');
      }
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        this._unlockAudioOnce();
        e.preventDefault();
        const delta = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120);
        this.cameraCtrl.targetRailU = Math.max(0, Math.min(1, this.cameraCtrl.targetRailU + delta * 0.00055));
      },
      { passive: false }
    );
  }

  _bindWindowEvents() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
      this._applyPixelScale();
    });

    window.addEventListener('blur', () => {
      this.hud.releaseVirtualKeys();
      this.cameraCtrl.clearKeys();
    });
    window.addEventListener('keyup', (e) => this.cameraCtrl.onKeyUp(e.code));

    window.addEventListener('keydown', (e) => {
      this._unlockAudioOnce();
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

      this.cameraCtrl.onKeyDown(e.code);
      const key = e.key.toLowerCase();

      if (key === '1') {
        this.switchScene('aurum');
      } else if (key === '2') {
        this.switchScene('viola');
      } else if (key === '3') {
        this.switchScene('abyssus');
      } else if (key === 'e' && this.cameraCtrl.perspective === 'firstperson') {
        this.toggleTruckSeat();
      } else if (key === 'v') {
        const hasFp = Boolean(this.activeScene.getFirstPersonRig?.());
        const hasShip = Boolean(this.activeScene.getSpaceshipAnchor?.());
        const modes = ['orbit'];
        if (hasFp) modes.push('firstperson');
        if (hasShip) modes.push('spaceship');
        const nextIdx = (modes.indexOf(this.cameraCtrl.perspective) + 1) % modes.length;
        this.switchPerspective(modes[nextIdx]);
      } else if (key === 'l') {
        this.cameraCtrl.togglePointerLock();
      } else if (key === 'm') {
        const muted = this.windAudio.toggleMute();
        this.hud.setAudioMuted(muted);
      } else if (key === 'g') {
        this.cyclePerfMode();
      } else if (e.code === 'Space' && this.cameraCtrl.perspective === 'orbit') {
        e.preventDefault();
        this.hud.togglePause();
      } else if (key === 'r') {
        this.resetView();
      } else if (key === 'h') {
        this.hud.toggleHud();
      } else if (key === 'escape') {
        this.hud.showHud();
      } else if (key === 'f') {
        this.hud.toggleFullscreen();
      } else if (key === 'c' && this.cameraCtrl.perspective === 'orbit') {
        this.cinematicBars = !this.cinematicBars;
        this.pipeline.setBars(this.cinematicBars ? 1 : 0);
      }
    });
  }

  resetView() {
    this.cameraCtrl.resetForScene(this.activeScene, true);
    this._syncTouchControls();
  }

  resetFocal() {
    this.cameraCtrl.targetRailU = this.activeScene.uHome;
  }

  switchScene(sceneId) {
    if (!this.scenes[sceneId]) return;
    if (sceneId === this.activeKey && this.transitionPhase === 'idle') return;
    if (this.pendingSceneKey === sceneId && this.transitionPhase === 'out') return;

    this.pendingSceneKey = sceneId;
    this.hud.setActiveTab(sceneId);
    this.hud.setSceneFading(true);

    if (this.transitionPhase === 'idle' || this.transitionPhase === 'in') {
      this.transitionPhase = 'out';
      this.transitionProgress = 1.0 - this.fadeMultiplier;
    }
  }

  _updateTransition(dt) {
    if (this.transitionPhase === 'out') {
      this.transitionProgress += dt / 0.42;
      if (this.transitionProgress >= 1.0) {
        this.transitionProgress = 1.0;
        this.fadeMultiplier = 0.0;

        const nextKey = this.pendingSceneKey;
        this.activeKey = nextKey;
        this.activeScene = this.scenes[nextKey];
        this.pipeline.setScene(this.activeScene.scene, this.activeScene.sky.scene, nextKey);

        const nextRig = this.activeScene.getFirstPersonRig?.() || null;
        const nextHasShip = Boolean(this.activeScene.getSpaceshipAnchor?.());
        this.hud.configurePerspectiveButtons({ firstPersonRig: nextRig, hasSpaceship: nextHasShip });
        this.cameraCtrl.resetForScene(this.activeScene, true);
        const isAstronaut = this.cameraCtrl.perspective === 'firstperson' && Boolean(nextRig) && nextRig.kind === 'astronaut';
        this.hud.setActivePerspective(this.cameraCtrl.perspective);
        this.pipeline.setSpaceshipEnabled(this.cameraCtrl.perspective === 'spaceship');
        this.pipeline.setAstronautInteriorEnabled?.(isAstronaut);
        this.visor.setVisible(isAstronaut);
        this._syncTouchControls();

        this.hud.applySceneMeta(this.activeScene.getMeta());
        this.hud.setSceneFading(false);

        this.transitionPhase = 'in';
        this.transitionProgress = 0.0;
      } else {
        const t = this.transitionProgress;
        this.fadeMultiplier = 1.0 - t * t * (3.0 - 2.0 * t);
      }
    } else if (this.transitionPhase === 'in') {
      this.transitionProgress += dt / 0.58;
      if (this.transitionProgress >= 1.0) {
        this.transitionProgress = 1.0;
        this.fadeMultiplier = 1.0;
        this.transitionPhase = 'idle';
        this.pendingSceneKey = null;
      } else {
        const t = this.transitionProgress;
        this.fadeMultiplier = t * t * (3.0 - 2.0 * t);
      }
    } else {
      this.fadeMultiplier = 1.0;
    }

    this.pipeline.setFade(this.fadeMultiplier);
  }

  _updateSpacetimeLensing(horizonRs) {
    // Only apply screen-space lensing warp lightly on Aurum/Viola where 3D geometry sits near the BH;
    // Abyssus uses true 3D geodesic raymarching with zero planets/horizon plane.
    if (this.activeKey === 'abyssus') {
      this.pipeline.setSingularityLensing({ active: 0.0 });
      return;
    }
    const bhDir = this.activeScene.getSingularityWorldDirection(this.camera);
    this._tmpProj.copy(this.camera.position).addScaledVector(bhDir, 500);
    this._tmpProj.project(this.camera);

    const inFront = this._tmpProj.z < 1.0;
    const uvX = this._tmpProj.x * 0.5 + 0.5;
    const uvY = this._tmpProj.y * 0.5 + 0.5;
    const prox = THREE.MathUtils.clamp(18.0 / Math.max(horizonRs, 6.0), 0.55, 2.0);
    const radius = (this.activeKey === 'viola' ? 0.095 : 0.14) * prox * 0.78;
    const strength = (this.activeKey === 'aurum' ? 0.015 : 0.009) * prox * 0.65;

    this.pipeline.setSingularityLensing({
      uv: { x: uvX, y: uvY },
      radius,
      strength,
      active: inFront ? 1.0 : 0.0
    });
  }

  _loop = () => {
    requestAnimationFrame(this._loop);

    const now = performance.now();
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.1);
    this.lastFrameTime = now;

    if (!this.isPaused) {
      this.simTime += dt;
    }

    this._updateTransition(dt);
    const camState = this.cameraCtrl.update(dt, this.simTime, this.activeScene);
    this.occlusionCuller.update(this.camera, this.activeScene, {
      seatedInCab: camState.seatedInCab
    });

    const effectiveDpr = this.nativeDpr * this.renderScale;
    const sceneState = this.activeScene.update(this.simTime, this.camera, {
      perspective: this.cameraCtrl.perspective,
      seatedInCab: camState.seatedInCab,
      horizonRs: camState.horizonRs,
      pixelRatio: effectiveDpr,
      lensingBoost: 1.0
    }) || {};

    this.lastHorizonRs = sceneState.horizonRs ?? camState.horizonRs;
    this._updateSpacetimeLensing(this.lastHorizonRs);

    if (this.cameraCtrl.perspective === 'spaceship') {
      this.spaceship.update(
        this.simTime,
        this.activeScene.getGlowColor(),
        camState.shipOffsetX,
        camState.shipOffsetY,
        effectiveDpr,
        this.lastHorizonRs
      );
    }

    const vOff = camState.lookOffsets || this.cameraCtrl.getVisorOffsets();
    this.visor.update(vOff.yaw, vOff.pitch, this.simTime);
    if (this._isAstronautView()) {
      const aspect = this.camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));
      this.astronautInterior.update(this.simTime, vOff.yaw, vOff.pitch, camState.walkBob || 0, aspect);
    }

    this.windAudio.update({
      dt,
      elapsed: this.simTime,
      sceneId: this.activeKey,
      perspective: this.cameraCtrl.perspective,
      seatedInCab: camState.seatedInCab,
      horizonRs: this.lastHorizonRs,
      isPaused: this.isPaused
    });

    this.pipeline.render(this.simTime);

    this.fpsFrames++;
    this.fpsAccum += dt;
    let fpsUpdate = null;
    if (this.fpsAccum >= 0.45) {
      this.displayedFps = Math.max(1, Math.round(this.fpsFrames / this.fpsAccum));
      this.fpsFrames = 0;
      this.fpsAccum = 0;
      fpsUpdate = this.displayedFps;

      if (this.perfMode === 'MAX') {
        if (this.displayedFps < 28 && this.renderScale > 0.76) {
          this.renderScale = Math.max(0.76, +(this.renderScale - 0.06).toFixed(2));
          this._applyPixelScale();
        } else if (this.displayedFps > 48 && this.renderScale < 1.0) {
          this.renderScale = Math.min(1.0, +(this.renderScale + 0.05).toFixed(2));
          this._applyPixelScale();
        }
      }
    }

    this.hud.updateRail(this.cameraCtrl.currentRailU);
    this.hud.updateTelemetry({
      altitude: camState.altitude,
      horizonRs: this.lastHorizonRs,
      elapsedSeconds: this.simTime,
      fps: fpsUpdate,
      scalePct: Math.round(this.renderScale * 100),
      threads: this.scenes.abyssus.getActiveThreads()
    });
  };
}

new App();
