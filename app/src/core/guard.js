// Schutz vor Abstürzen. Drei Aufgaben:
//  1. CrashGuard merkt sich, ob die letzte Sitzung mitten im Bild abgebrochen ist. Das passiert, wenn das Gerät die Seite wegen Speichermangel beendet – dafür
//     gibt es kein Ereignis, also hinterlässt TERRA ein Lebenszeichen und findet es beim nächsten Start wieder.
//  2. LoadWatch beobachtet die Bildzeit: Bleibt sie trotz kleinster Auflösung schlecht, erfährt es app.js.
//  3. Der Verlust des Grafik-Kontexts wird in render/engine.js gemeldet; app.js lädt dann neu und macht am selben Ort weiter.
//
// Bis Fassung 0.23 zeichnete TERRA nach jedem Abbruch drei Tage lang eine Stufe schlechter. Das war eine Strafe für den Menschen, nicht für die Ursache: Nach zwei
// Abbrüchen sah alles flach aus, und abgestürzt ist es trotzdem, weil die großen Brocken im Speicher gar nicht an der Stufe hingen. Seit 0.24 bleibt das Bild auf der
// gewählten Stufe. Stattdessen wird gespart, was man nicht sieht (vorsicht), und jeder Abbruch landet mit Ort, Speicher und Bildzeit in einer kurzen Liste
// (vorfaelle), die der Gerätebericht zeigt (core/geraetebericht.js).

const KEY = 'terra.guard.v3', OLD_KEYS = ['terra.guard.v1', 'terra.guard.v2'];     // v1, v2: alte Deckel gelten nicht mehr
const ORDER = ['low', 'medium', 'high'], HALF_DAY = 12 * 3600e3, TAG = 24 * 3600e3, LISTE = 12;

function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ohne Speicher kein Gedächtnis */ } }
const zahl = (x) => (Number.isFinite(x) ? x : null);
const sauber = (v) => v && typeof v === 'object' && Number.isFinite(v.t) ? { t: v.t, art: v.art === 'grafik' ? 'grafik' : 'seite', nach: zahl(v.nach), wo: String(v.wo || '').slice(0, 60), tun: String(v.tun || '').slice(0, 60), stufe: String(v.stufe || '').slice(0, 12), mb: zahl(v.mb), spitze: zahl(v.spitze), ms: zahl(v.ms), v: String(v.v || '').slice(0, 12) } : null;

export class CrashGuard {
  /** @param {boolean} enabled  in Prüfläufen aus, damit nichts dazwischenfunkt  @param {string} fassung  Versionsnummer für die Liste */
  constructor(enabled = true, fassung = '') {
    this.enabled = enabled; this.fassung = fassung;
    const s = enabled ? read() : {}, jetzt = Date.now();
    if (enabled) for (const k of OLD_KEYS) { try { localStorage.removeItem(k); } catch { /* egal */ } }
    const fresh = !!s.t && jetzt - s.t < HALF_DAY;
    // "Gestorben" heißt: Die Seite war sichtbar und lief, als sie verschwand – und hatte das nicht vor.
    const planned = !!s.planned && fresh, died = !!s.alive && fresh && !planned;
    // Ein Abbruch unter Last zählt sofort, einer in ruhigem Zustand erst beim zweiten Mal in Folge
    // (manche Apps beenden eine eingebettete Seite ohne Abschied).
    // Starb die Seite, während der Umbau webte (src/umbau), fehlte dafür der Speicher – das Bild kann nichts dafür.
    let webte = false; try { webte = !!localStorage.getItem('terra.umbau.webt'); } catch { /* egal */ }
    this.crashed = died && !webte && (!!s.stress || (s.strikes || 0) >= 1);
    this.vorfaelle = (Array.isArray(s.vorfaelle) ? s.vorfaelle : []).map(sauber).filter(Boolean).slice(-LISTE);
    if (died) this._vermerke(s, 'seite');
    // Dort weitermachen, wo es abbrach – aber nicht, wenn schon der letzte Wiedereinstieg sofort scheiterte.
    const loop = !!s.resumed && !!s.since && s.t - s.since < 90e3;
    const weiter = (died && !loop) || planned; this.resume = weiter && s.place ? s.place : null;
    /** War man in der Welt von GENESIS? Dort merkt sich das Spiel selbst, wo man stand (features/genesis/auftakt.js · zurueck) */
    this.eigen = weiter && !s.place && !!s.eigen;
    this.state = { strikes: died && !this.crashed && !webte ? (s.strikes || 0) + 1 : 0, alive: false, t: jetzt, since: jetzt, resumed: !!this.resume || this.eigen, vorfaelle: this.vorfaelle };
    if (enabled) write(this.state);
  }

  _vermerke(s, art) { const v = sauber({ t: s.t, art, nach: Math.round((s.t - (s.since || s.t)) / 1000), wo: s.wo, tun: s.tun, stufe: s.tier, mb: s.mb, spitze: s.spitze, ms: s.ms, v: s.v || this.fassung }); if (v) this.vorfaelle = [...this.vorfaelle, v].slice(-LISTE); }

  /**
   * Wie viel spart TERRA gerade, ohne dass man es sieht? 0: nichts. 1 nach einem Abbruch am letzten Tag: Nebenher wird nicht gelernt, Klänge und Stimmen gehen
   * früher aus dem Speicher. 2 ab drei Abbrüchen: Dazu wird das Bildgedächtnis etwas kleiner. Stufe und Details bleiben immer, wie sie gewählt sind.
   */
  get vorsicht() { const n = this.vorfaelle.filter((v) => Date.now() - v.t < TAG).length; return n >= 3 ? 2 : n ? 1 : 0; }

  /** Ab jetzt läuft die Sitzung; sichtbar/unsichtbar wird mitgeschrieben. @param {string} tierId Stufe (engine.level) */
  run(tierId) {
    if (!this.enabled) return;
    const mark = (alive) => { this.state.alive = alive; this.state.t = Date.now(); write(this.state); };
    this.state.tier = tierId; this.state.v = this.fassung;
    mark(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', () => mark(document.visibilityState === 'visible'));
    addEventListener('pagehide', () => mark(false));
    addEventListener('pageshow', () => mark(document.visibilityState === 'visible'));
  }

  /** Lebenszeichen, alle paar Sekunden: Wo bin ich, was geschieht, und wie steht es um das Gerät? */
  beat({ tier, stress = false, place = null, eigen = false, wo = '', tun = '', mb = null, spitze = null, ms = null } = {}) {
    if (!this.enabled || !this.state.alive) return;
    Object.assign(this.state, { t: Date.now(), tier: tier || this.state.tier, stress, place, eigen, wo, tun, mb, spitze, ms });
    write(this.state);
  }

  /** Das System hat den Grafik-Kontext weggenommen, während TERRA zu sehen war */
  grafik() { this._vermerke({ ...this.state, t: Date.now() }, 'grafik'); this.state.vorfaelle = this.vorfaelle; if (this.enabled) write(this.state); }

  /** Die Seite wird bewusst neu geladen – das ist kein Absturz. */
  leaving(place = null, eigen = false) {
    Object.assign(this.state, { alive: false, planned: true, stress: false, strikes: 0, place, eigen, t: Date.now() });
    if (this.enabled) write(this.state);
  }

  /** Die Liste leeren (Einstellungen) */
  clear() { this.vorfaelle = []; this.state.vorfaelle = []; if (this.enabled) write(this.state); }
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
export { ORDER as STUFEN };
