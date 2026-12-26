// Pure CSS/SVG optical helmet visor overlay for Viola's ASTRONAUT first-person view.
// Harmonized with the 3D AstronautInterior pass: keeps peripheral vignette soft and translucent
// so the sculpted 3D helmet bezel, cheek mic boom, collar ring, and EVA shoulders remain crisp.

export class HelmetVisor {
  constructor() {
    this.el = document.getElementById('helmet-visor');
    this.frameEl = this.el ? this.el.querySelector('.visor-frame') : null;
    this.reflEl = document.getElementById('visor-reflection');
    this.condEl = this.el ? this.el.querySelector('.visor-condensation') : null;
    this.visible = false;

    this._applySubtleHarmonization();
  }

  _applySubtleHarmonization() {
    if (this.frameEl) {
      // Soft outer optical vignette only — avoids burying the 3D helmet rim & shoulder edges
      this.frameEl.style.boxShadow =
        'inset 0 0 68px 10px rgba(6, 5, 12, 0.34), inset 0 0 18px 2px rgba(236, 218, 255, 0.08)';
      this.frameEl.style.background =
        'radial-gradient(ellipse 82% 78% at 50% 48%, rgba(255, 255, 255, 0) 64%, rgba(14, 10, 24, 0.14) 84%, rgba(6, 5, 12, 0.38) 100%)';
    }
    if (this.reflEl) {
      this.reflEl.style.opacity = '0.68';
    }
    if (this.condEl) {
      this.condEl.style.opacity = '0.45';
      this.condEl.style.height = '18%';
    }
  }

  setVisible(vis) {
    if (this.visible === vis) return;
    this.visible = vis;
    if (this.el) {
      this.el.classList.toggle('is-active', vis);
    }
  }

  update(yawOffset = 0, pitchOffset = 0, elapsed = null) {
    if (!this.visible) return;
    if (this.reflEl) {
      const tx = Math.max(-28, Math.min(28, yawOffset * 24));
      const ty = Math.max(-18, Math.min(18, -pitchOffset * 20));
      this.reflEl.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
    }
    if (this.condEl) {
      const t = elapsed !== null ? elapsed : performance.now() * 0.001;
      const breath = 0.5 + 0.5 * Math.sin(t * 1.42);
      const opacity = 0.30 + breath * 0.34;
      this.condEl.style.opacity = opacity.toFixed(3);
    }
  }
}
