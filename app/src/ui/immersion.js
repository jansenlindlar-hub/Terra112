// Immersion: Die Welt zuerst. Wer unterwegs ist, sieht nur die Welt – die Anzeige tritt nach ein paar
// Sekunden Bewegung zurück und kommt wieder, sobald man stehen bleibt oder sie antippt.
// Höhenleiste und Sprungknopf bleiben blass sichtbar, weil man sie im Flug braucht.

const $ = (id) => document.getElementById(id);
const FADED = '.place, .top-right, .actions .round';

export class Immersion {
  constructor(app) {
    this.app = app;
    this.root = $('hud');
    this.enabled = app.settings.immersive !== false;
    this.quiet = false;
    this._moving = 0;
    this._still = 0;
    // Ein Tipp auf eine ausgeblendete Fläche holt die Anzeige zurück, statt gleich etwas auszulösen.
    this.root.addEventListener('click', (e) => {
      if (!this.quiet || !e.target.closest?.(FADED)) return;
      e.stopPropagation(); e.preventDefault();
      this.wake(4);
    }, true);
    // Wer Leiste oder Knopf anfasst, sieht sie voll.
    this.root.addEventListener('pointerdown', (e) => { if (this.quiet && e.target.closest?.('.rail, .jump')) this.wake(3); }, true);
  }

  setEnabled(on) { this.enabled = on; if (!on) this._set(false); }

  /** Anzeige zurückholen und für `hold` Sekunden stehen lassen. */
  wake(hold = 0) { this._moving = -hold; this._still = 0; this._set(false); }

  update(dt, player, input) {
    if (!this.enabled) return;
    const steering = Math.hypot(input.move.x, input.move.y) > 0.15;
    const active = steering || player.speed > 1.5 || player.mode !== 'walk';
    if (active) { this._moving += dt; this._still = 0; }
    else { this._still += dt; if (this._still > 1.4) this._moving = Math.min(this._moving, 0); }
    if (!this.quiet && this._moving > 3.5) this._set(true);
    else if (this.quiet && this._still > 1.4) this._set(false);
  }

  _set(quiet) {
    if (quiet === this.quiet) return;
    this.quiet = quiet;
    this.root.classList.toggle('is-quiet', quiet);
  }
}
