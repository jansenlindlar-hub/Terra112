// Kleiner Ereignisbus. Module sprechen über Ereignisse miteinander statt über
// direkte Abhängigkeiten – so bleiben Rendering, Welt, Gameplay und UI trennbar.

export class Emitter {
  constructor() { this._map = new Map(); }

  /** Registriert einen Handler und gibt eine Funktion zum Abmelden zurück. */
  on(type, fn) {
    let set = this._map.get(type);
    if (!set) this._map.set(type, (set = new Set()));
    set.add(fn);
    return () => set.delete(fn);
  }

  emit(type, payload) {
    const set = this._map.get(type);
    if (!set || this.stumm) return;      // stumm: Während ein aufgezeichneter Gang nachgerechnet wird, hört ihn niemand (infinity/schrittbuch.js)
    for (const fn of [...set]) {
      try { fn(payload); } catch (err) { console.error(`[terra] Handler für "${type}" ist fehlgeschlagen`, err); }
    }
  }
}

/** Der gemeinsame Bus der App. Ereignisnamen stehen in docs/ARCHITECTURE.md. */
export const bus = new Emitter();
