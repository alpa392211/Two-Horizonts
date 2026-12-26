const MIN_FOCAL_MM = 23;
const MAX_FOCAL_MM = 108;
const LOG_RANGE = Math.log(MAX_FOCAL_MM / MIN_FOCAL_MM);

export function focalFromU(u) {
  return MIN_FOCAL_MM * Math.exp(LOG_RANGE * Math.max(0, Math.min(1, u)));
}

export function uFromFocal(mm) {
  return Math.max(0, Math.min(1, Math.log(mm / MIN_FOCAL_MM) / LOG_RANGE));
}

export class HudController {
  constructor(callbacks) {
    this.callbacks = callbacks;

    this.sceneCopyEl = document.getElementById('scene-copy');
    this.titleEl = document.getElementById('scene-title');
    this.subtitleEl = document.getElementById('scene-subtitle');

    this.btnPerf = document.getElementById('btn-perf');
    this.btnAudio = document.getElementById('btn-audio');
    this.btnReset = document.getElementById('btn-reset');
    this.btnPause = document.getElementById('btn-pause');
    this.btnFullscreen = document.getElementById('btn-fullscreen');
    this.btnHud = document.getElementById('btn-hud');

    this.altEl = document.getElementById('tele-alt');
    this.horizonEl = document.getElementById('tele-horizon');
    this.timeEl = document.getElementById('tele-time');
    this.fpsEl = document.getElementById('tele-fps');

    this.tabMap = {
      aurum: document.getElementById('switch-aurum'),
      viola: document.getElementById('switch-viola'),
      abyssus: document.getElementById('switch-abyssus')
    };

    this.perspMap = {
      orbit: document.getElementById('persp-orbit'),
      firstperson: document.getElementById('persp-fp'),
      spaceship: document.getElementById('persp-ship')
    };
    this.perspFpDot = document.getElementById('persp-fp-dot');
    this.perspShipDot = document.getElementById('persp-ship-dot');

    this.hintEl = document.getElementById('control-hint');
    this._hintTimer = null;

    this.btnTruckSeat = document.getElementById('btn-truck-seat');
    this.truckActionLabelEl = document.getElementById('truck-action-label');

    this.dpadEl = document.getElementById('touch-dpad');
    this.dpadButtons = this.dpadEl ? Array.from(this.dpadEl.querySelectorAll('.dpad-btn')) : [];
    this._activeDpadPointers = new Map();

    this.railEl = document.getElementById('focal-rail');
    this.railTicksEl = document.getElementById('rail-ticks');
    this.railReticleEl = document.getElementById('rail-reticle');
    this.railReadoutEl = document.getElementById('rail-readout');

    this.tickElements = [];
    this.isPaused = false;
    this.isHudHidden = false;
    this.isDraggingRail = false;
    this.activeSceneId = 'aurum';

    this._bindEvents();
  }

  _bindEvents() {
    this.btnPerf?.addEventListener('click', () => this.callbacks.onCyclePerf?.());
    this.btnAudio?.addEventListener('click', () => this.callbacks.onToggleAudio?.());
    this.btnReset.addEventListener('click', () => this.callbacks.onReset());
    this.btnPause.addEventListener('click', () => this.togglePause());
    this.btnFullscreen.addEventListener('click', () => this.toggleFullscreen());

    document.addEventListener('fullscreenchange', () => {
      const isFs = Boolean(document.fullscreenElement);
      this.btnFullscreen.setAttribute('aria-pressed', String(isFs));
    });

    this.btnHud.addEventListener('click', () => this.toggleHud());

    for (const [sceneId, el] of Object.entries(this.tabMap)) {
      el?.addEventListener('click', () => this.callbacks.onSwitchScene(sceneId));
    }

    for (const [mode, el] of Object.entries(this.perspMap)) {
      el?.addEventListener('click', () => this.callbacks.onSwitchPerspective?.(mode));
    }

    this.btnTruckSeat?.addEventListener('click', () => {
      this.callbacks.onToggleTruckSeat?.();
    });

    for (const btn of this.dpadButtons) {
      const code = btn.dataset.key;
      if (!code) continue;

      const releasePointer = (e) => {
        if (!this._activeDpadPointers.has(e.pointerId)) return;
        this._activeDpadPointers.delete(e.pointerId);
        btn.classList.remove('is-pressed');
        if (btn.hasPointerCapture?.(e.pointerId)) {
          btn.releasePointerCapture(e.pointerId);
        }
        this.callbacks.onVirtualKey?.(code, false);
      };

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._activeDpadPointers.set(e.pointerId, { btn, code });
        btn.setPointerCapture?.(e.pointerId);
        btn.classList.add('is-pressed');
        this.callbacks.onVirtualKey?.(code, true);
      });
      btn.addEventListener('pointerup', releasePointer);
      btn.addEventListener('pointercancel', releasePointer);
      btn.addEventListener('lostpointercapture', releasePointer);
    }

    const updateRailFromPointer = (clientY) => {
      const rect = this.railEl.getBoundingClientRect();
      const u = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      this.callbacks.onSetRailU(u);
    };

    this.railEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.isDraggingRail = true;
      this.railEl.setPointerCapture(e.pointerId);
      updateRailFromPointer(e.clientY);
    });

    this.railEl.addEventListener('pointermove', (e) => {
      if (!this.isDraggingRail) return;
      updateRailFromPointer(e.clientY);
    });

    const endRailDrag = (e) => {
      if (!this.isDraggingRail) return;
      this.isDraggingRail = false;
      if (this.railEl.hasPointerCapture(e.pointerId)) {
        this.railEl.releasePointerCapture(e.pointerId);
      }
    };
    this.railEl.addEventListener('pointerup', endRailDrag);
    this.railEl.addEventListener('pointercancel', endRailDrag);
    this.railEl.addEventListener('dblclick', () => this.callbacks.onResetFocal());

    this.railEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.callbacks.onNudgeRailU(-0.04);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.callbacks.onNudgeRailU(0.04);
      }
    });
  }

  configurePerspectiveButtons({ firstPersonRig, hasSpaceship }) {
    const fpBtn = this.perspMap.firstperson;
    if (fpBtn) {
      if (!firstPersonRig) {
        fpBtn.style.display = 'none';
        if (this.perspFpDot) this.perspFpDot.style.display = 'none';
      } else {
        fpBtn.style.display = '';
        if (this.perspFpDot) this.perspFpDot.style.display = '';
        fpBtn.textContent = firstPersonRig.label || '1ST PERSON';
      }
    }
    const shipBtn = this.perspMap.spaceship;
    if (shipBtn) {
      if (!hasSpaceship) {
        shipBtn.style.display = 'none';
        if (this.perspShipDot) this.perspShipDot.style.display = 'none';
      } else {
        shipBtn.style.display = '';
        if (this.perspShipDot) this.perspShipDot.style.display = '';
      }
    }
  }

  setAudioMuted(muted) {
    if (!this.btnAudio) return;
    this.btnAudio.classList.toggle('is-muted', muted);
    this.btnAudio.setAttribute('aria-pressed', String(muted));
  }

  setPerfLabel(label) {
    if (this.btnPerf) this.btnPerf.textContent = label;
  }

  showHint(text, durationMs = 4600) {
    if (!this.hintEl) return;
    clearTimeout(this._hintTimer);
    if (!text) {
      this.hintEl.classList.remove('is-visible');
      return;
    }
    this.hintEl.textContent = text;
    this.hintEl.classList.add('is-visible');
    this._hintTimer = setTimeout(() => {
      this.hintEl.classList.remove('is-visible');
    }, durationMs);
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    this.btnPause.classList.toggle('is-paused', this.isPaused);
    this.btnPause.setAttribute('aria-pressed', String(this.isPaused));
    this.callbacks.onTogglePause(this.isPaused);
  }

  toggleHud() {
    this.isHudHidden = !this.isHudHidden;
    document.body.classList.toggle('hud-hidden', this.isHudHidden);
    this.btnHud.setAttribute('aria-pressed', String(this.isHudHidden));
  }

  hideHud() {
    this.isHudHidden = true;
    document.body.classList.add('hud-hidden');
    this.btnHud.setAttribute('aria-pressed', 'true');
  }

  showHud() {
    if (!this.isHudHidden) return;
    this.isHudHidden = false;
    document.body.classList.remove('hud-hidden');
    this.btnHud.setAttribute('aria-pressed', 'false');
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  setActiveTab(sceneId) {
    this.activeSceneId = sceneId;
    for (const [id, el] of Object.entries(this.tabMap)) {
      if (!el) continue;
      const active = id === sceneId;
      el.classList.toggle('is-active', active);
      if (active) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    }
  }

  setActivePerspective(mode) {
    for (const [id, el] of Object.entries(this.perspMap)) {
      if (!el) continue;
      el.classList.toggle('is-active', id === mode);
    }
  }

  releaseVirtualKeys() {
    if (!this._activeDpadPointers.size) return;
    for (const { btn, code } of this._activeDpadPointers.values()) {
      btn.classList.remove('is-pressed');
      this.callbacks.onVirtualKey?.(code, false);
    }
    this._activeDpadPointers.clear();
  }

  setTouchControlsState({ showTruckAction = false, seatedInCab = false, showMovePad = false }) {
    if (this.btnTruckSeat) {
      this.btnTruckSeat.hidden = !showTruckAction;
      this.btnTruckSeat.classList.toggle('is-outside', showTruckAction && !seatedInCab);
      if (this.truckActionLabelEl) {
        this.truckActionLabelEl.textContent = seatedInCab ? 'EXIT TRUCK' : 'ENTER TRUCK';
      }
    }
    document.body.classList.toggle('has-truck-action', Boolean(showTruckAction));

    if (this.dpadEl) {
      if (!showMovePad && !this.dpadEl.hidden) {
        this.releaseVirtualKeys();
      }
      this.dpadEl.hidden = !showMovePad;
    }
    document.body.classList.toggle('has-touch-dpad', Boolean(showMovePad));
  }

  setSceneFading(fading) {
    this.sceneCopyEl.classList.toggle('is-fading', fading);
    this.railTicksEl.style.opacity = fading ? '0.25' : '1';
  }

  applySceneMeta(meta) {
    this.titleEl.textContent = meta.title;
    this.subtitleEl.textContent = meta.subtitle;
    this._renderTicks(meta.ticks, meta.homeFocalMm);
  }

  _renderTicks(ticks, homeFocalMm) {
    this.railTicksEl.innerHTML = '';
    this.tickElements = [];

    for (const mm of ticks) {
      const tickU = uFromFocal(mm);
      const tick = document.createElement('div');
      tick.className = 'rail-tick' + (mm === homeFocalMm ? ' is-home' : '');
      tick.style.top = `${(tickU * 100).toFixed(3)}%`;

      const label = document.createElement('span');
      label.className = 'rail-tick-label';
      label.textContent = String(mm);

      const mark = document.createElement('span');
      mark.className = 'rail-tick-mark';

      tick.appendChild(label);
      tick.appendChild(mark);
      this.railTicksEl.appendChild(tick);

      this.tickElements.push({ el: tick, u: tickU });
    }
  }

  updateRail(currentU) {
    const clampedU = Math.max(0, Math.min(1, currentU));
    const focalMm = Math.round(focalFromU(clampedU));

    this.railReticleEl.style.top = `${(clampedU * 100).toFixed(3)}%`;
    this.railReadoutEl.textContent = `${focalMm} mm`;
    this.railEl.setAttribute('aria-valuenow', String(focalMm));

    const railHeight = this.railEl.clientHeight || 250;
    for (const tick of this.tickElements) {
      const distPx = Math.abs(tick.u - clampedU) * railHeight;
      tick.el.classList.toggle('is-occluded', distPx < 17);
    }
  }

  updateTelemetry({ altitude, horizonRs, elapsedSeconds, fps, scalePct = 100, threads = 1 }) {
    const altText = this.activeSceneId === 'abyssus'
      ? `${altitude.toFixed(1)} Rs`
      : (altitude >= 10 ? `${Math.round(altitude)} M` : `${altitude.toFixed(2)} M`);
    this.altEl.textContent = altText;
    this.horizonEl.textContent = horizonRs.toFixed(1);

    const totalSec = Math.max(0, Math.floor(elapsedSeconds));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    this.timeEl.textContent =
      `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    if (fps !== null) {
      this.fpsEl.textContent = `${fps} FPS · ${scalePct}% · ${threads}T`;
    }
  }
}
