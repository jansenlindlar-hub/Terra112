// Schutz vor Abstürzen. Drei Aufgaben:
//  1. CrashGuard merkt sich, ob die letzte Sitzung mitten im Bild abgebrochen ist. Das passiert, wenn das
//     Gerät die Seite wegen Speichermangel beendet – dafür gibt es kein Ereignis, also hinterlässt TERRA
//     ein Lebenszeichen und findet es beim nächsten Start wieder. Dann wird eine Stufe sparsamer gezeichnet.
//  2. LoadWatch beobachtet die Bildzeit: Bleibt sie trotz kleinster Auflösung schlecht, soll die Stufe sinken.
//  3. Der Verlust des Grafik-Kontexts wird in render/engine.js gemeldet; app.js lädt dann sparsamer neu.
//
// Gerechnet wird in den Stufen, wie sie im Menü stehen (engine.level): 'low' · 'medium' · 'high'. Auf Telefonen ist
// 'high' das Profil TOUCH_HIGH, dessen Kennung engine.tierId 'medium' bleibt. Bis Fassung 8 rechnete der Schutz mit
// tierId – von Telefon-„Hoch“ ging es deshalb in einem Schritt auf 'low' (ohne Menschen, Verkehr und Ausstattung),
// und dieser Deckel blieb für immer. Jetzt: eine Stufe je Vorfall, und ein Deckel verfällt nach drei Tagen.

const KEY = 'terra.guard.v2';        // v2: Stufen wie im Menü; Deckel aus v1 (falsch gerechnet) gelten nicht mehr
const OLD_KEYS = ['terra.guard.v1'];
const ORDER = ['low', 'medium', 'high'];
const HALF_DAY = 12 * 3600e3;
const CAP_TTL = 3 * 24 * 3600e3;     // so lange gilt ein Deckel; danach darf das Gerät die höhere Stufe wieder versuchen

export const lowerTier = (id) => ORDER[Math.max(0, ORDER.indexOf(id) - 1)];
export const capTier = (id, cap) => (cap && ORDER.includes(cap) && ORDER.indexOf(id) > ORDER.indexOf(cap) ? cap : id);

function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ohne Speicher kein Gedächtnis */ } }

export class CrashGuard {
  /** @param {boolean} enabled  in Prüfläufen aus, damit nichts dazwischenfunkt */
  constructor(enabled = true) {
    this.enabled = enabled;
    const s = enabled ? read() : {};
    if (enabled) for (const k of OLD_KEYS) { try { localStorage.removeItem(k); } catch { /* egal */ } }
    const fresh = !!s.t && Date.now() - s.t < HALF_DAY;
    // "Gestorben" heißt: Die Seite war sichtbar und lief, als sie verschwand – und hatte das nicht vor.
    const planned = !!s.planned && fresh;
    const died = !!s.alive && fresh && !planned;
    // Ein Abbruch unter Last zählt sofort, einer in ruhigem Zustand erst beim zweiten Mal in Folge
    // (manche Apps beenden eine eingebettete Seite ohne Abschied).
    // Starb die Seite, während der Umbau webte (src/umbau), fehlte dafür der Speicher – das Bild kann nichts dafür.
    let webte = false; try { webte = !!localStorage.getItem('terra.umbau.webt'); } catch { /* egal */ }
    this.crashed = died && !webte && (!!s.stress || (s.strikes || 0) >= 1);
    const capValid = ORDER.includes(s.cap) && !!s.capAt && Date.now() - s.capAt < CAP_TTL;
    this.cap = capValid ? s.cap : null;
    this.capAt = capValid ? s.capAt : 0;
    if (this.crashed && s.tier) { this.cap = lowerTier(capTier(s.tier, this.cap)); this.capAt = Date.now(); }
    // Dort weitermachen, wo es abbrach – aber nicht, wenn schon der letzte Wiedereinstieg sofort scheiterte.
    const loop = !!s.resumed && !!s.since && s.t - s.since < 90e3;
    this.resume = ((died && !loop) || planned) && s.place ? s.place : null;
    this.state = { cap: this.cap, capAt: this.capAt, strikes: died && !this.crashed && !webte ? (s.strikes || 0) + 1 : 0, alive: false, t: Date.now(), since: Date.now(), resumed: !!this.resume };
    if (enabled) write(this.state);
  }

  /** Begrenzt eine gewünschte Stufe (engine.level) auf das, was dieses Gerät zuletzt verkraftet hat. */
  limit(tierId) { return capTier(tierId, this.cap); }

  /** Ab jetzt läuft die Sitzung; sichtbar/unsichtbar wird mitgeschrieben. @param {string} tierId Stufe (engine.level) */
  run(tierId) {
    if (!this.enabled) return;
    const mark = (alive) => { this.state.alive = alive; this.state.t = Date.now(); write(this.state); };
    this.state.tier = tierId;
    mark(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', () => mark(document.visibilityState === 'visible'));
    addEventListener('pagehide', () => mark(false));
    addEventListener('pageshow', () => mark(document.visibilityState === 'visible'));
  }

  /** Lebenszeichen, alle paar Sekunden: Wo bin ich, und steht das Gerät unter Last? */
  beat({ tier, stress = false, place = null } = {}) {
    if (!this.enabled || !this.state.alive) return;
    Object.assign(this.state, { t: Date.now(), tier: tier || this.state.tier, stress, place });
    write(this.state);
  }

  /** Etwas ist schiefgegangen (Kontextverlust, Dauerlast): vorerst höchstens eine Stufe unter tierId (engine.level). */
  trouble(tierId) {
    this.cap = lowerTier(capTier(tierId, this.cap));
    this.capAt = Date.now();
    this.state.cap = this.cap; this.state.capAt = this.capAt;
    if (this.enabled) write(this.state);
    return this.cap;
  }

  /** Die Seite wird bewusst neu geladen – das ist kein Absturz. */
  leaving(place = null) {
    Object.assign(this.state, { alive: false, planned: true, stress: false, strikes: 0, place, t: Date.now() });
    if (this.enabled) write(this.state);
  }

  /** Der Mensch hat selbst eine Stufe gewählt: Die Begrenzung gilt nicht mehr. */
  clear() {
    this.cap = null; this.capAt = 0; this.state.cap = null; this.state.capAt = 0;
    if (this.enabled) write(this.state);
  }
}

/** Meldet, wenn die Bildzeit trotz kleinster Auflösung über Sekunden zu hoch bleibt. */
export class LoadWatch {
  constructor() { this.avg = 16; this.slow = 0; }

  get stressed() { return this.avg > 30; }

  sample(dtMs, atFloor) {
    if (dtMs > 500) return false; // Hintergrund oder Ladepause
    this.avg += (dtMs - this.avg) * 0.04;
    if (atFloor && this.avg > 45) this.slow += dtMs;
    else this.slow = Math.max(0, this.slow - dtMs * 2);
    if (this.slow < 6000) return false;
    this.slow = 0;
    return true;
  }
}
