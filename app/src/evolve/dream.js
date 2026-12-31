// Rechenzeit verteilen: tagsüber ein kleiner Anteil nebenher, im Nachtmodus („Traum“) fast alles.
//
// Bevorzugt läuft GENESIS in einem Worker. Gibt es keinen, rechnet der Hauptfaden in Scheiben unter 2 ms. Der Nachtmodus
// hält den Bildschirm wach, pausiert, wenn das Gerät warm wird (Fieberthermometer im Worker) und endet, wenn der Akku
// nicht lädt – soweit der Browser das verrät. Safari nennt den Ladezustand nicht; dort steht der Hinweis in der Anzeige.
// Nachts helfen weitere Prozessorkerne mit: Jeder Helfer übt an neuen Fassungen des Selbst. stop() beendet alles sofort.

import { KLEIN } from '../core/geraet.js';

export class Dreamer {
  /** @param {object} o { make(): Worker|null, engine(): Engine (Rückfall), on(nachricht), now } */
  constructor({ make, engine, on, now = () => performance.now() }) { Object.assign(this, { make, engine, on, now }); this.share = 0; this.worker = null; this.local = null; this.dreaming = false; this.warm = false; this.lock = null; this.until = 0; this.charging = null; this.started = false; this.hold = false; this.last = 0; this.help = []; }

  /** @param {object} init Startnachricht für die Maschine */
  start(init, share) {
    this.init = init; this.share = share; this.started = true; this._arbeiter();
  }
  /** Derselbe Lerner in einem frischen Faden: Der alte wird beendet, der neue beginnt mit dem Stand, den jener gesichert hat. Traum, Anteil und Pause bleiben */
  wechsle(init) { if (!this.worker || !this.started) return false; this.worker.terminate(); this.worker = null; this.init = init; this._arbeiter(); return true; }
  _arbeiter() {
    const { init } = this; try { this.worker = this.make?.() || null; } catch { this.worker = null; }
    if (this.worker) {
      this.worker.onmessage = (e) => { this.last = this.now(); const d = e.data; if (d?.t === 'warm') this.warm = !!d.on; if (d?.t === 'stand' && d.stand?.selbst) { this.init.stand = { ...this.init.stand, selbst: d.stand.selbst }; for (const w of this.help) w.postMessage({ t: 'selbst', selbst: d.stand.selbst }); } if (d?.t === 'hirn') this.init.stand = { ...this.init.stand, hirn: d.hirn }; this.on(d); };
      this.worker.onerror = (e) => { e.preventDefault?.(); this.worker?.terminate(); this.worker = null; this._local(); };       // kein Modul-Worker: selbst rechnen
      this.worker.postMessage({ t: 'start', ...init, share: this.hold ? 0 : this.share });
    } else this._local();
  }
  _local() { if (this.local || !this.engine) return; const e = this.eng = this.engine({ ...this.init, out: (m) => this.on(m) }); this.local = e.run(1200); this._slice(); }
  _slice() {
    if (!this.local) return; clearTimeout(this.timer);
    if (this.share <= 0 || this.hold) { this.timer = setTimeout(() => this._slice(), 1000); return; }
    const t = this.now(), max = this.dreaming ? 12 : 1.6; try { while (this.now() - t < max) this.local.next(); } catch { this.local = null; return; }
    const used = this.now() - t; this.timer = setTimeout(() => this._slice(), Math.min(3000, Math.max(this.dreaming ? 1 : 12, (used * (1 - this.share)) / this.share)));
  }
  /** Bis zu n weitere Fäden, die nur üben; ihre Vorschläge gehen an den Hauptarbeiter, der darüber entscheidet. */
  _helpers(n) {
    while (this.help.length > n) this.help.pop().terminate();
    while (this.worker && this.help.length < n) {
      let w = null; try { w = this.make?.(); } catch { /* mehr Fäden gibt es nicht */ } if (!w) return;
      w.onmessage = (e) => { if (e.data?.t === 'fassung') this.worker?.postMessage({ t: 'gast', fassung: e.data.fassung }); }; w.onerror = (e) => { e.preventDefault?.(); w.terminate(); this.help = this.help.filter((x) => x !== w); };
      this.help.push(w); w.postMessage({ t: 'start', seed: this.init.seed, stand: { selbst: this.init.stand?.selbst, hirn: this.init.stand?.hirn }, helfer: this.help.length, share: this.share });
    }
  }
  setShare(s) { this.share = Math.min(0.92, Math.max(0, s)); for (const w of [this.worker, ...this.help]) w?.postMessage({ t: 'anteil', share: this.hold ? 0 : this.share }); }
  /** Pause, solange das Bild Vorrang hat (Ruckeln, heiß, Hintergrund) */
  pause(on) { if (on === this.hold) return; this.hold = on; for (const w of [this.worker, ...this.help]) w?.postMessage({ t: 'anteil', share: on ? 0 : this.share }); }
  post(m) { if (this.worker) this.worker.postMessage(m); else if (m.t === 'like') this.eng?.like(m.id, m.v); else if (m.t === 'stand') this.eng?.sichern(m.id); else if (m.t === 'wunsch') this.eng?.director.wunsch(m); else if (m.t === 'werke') this.eng?.vorrat(m.L); }

  async dream({ share = 0.8, until = null } = {}) {
    if (!this.started) return false;
    this.before ??= this.share; this.dreaming = true; this.until = until ? Number(new Date(until)) || 0 : 0; this.hold = false; this.setShare(Math.max(0.05, share)); this._helpers(KLEIN ? 0 : Math.min(3, Math.max(0, (globalThis.navigator?.hardwareConcurrency || 2) - 2)));
    try { this.lock = await navigator.wakeLock?.request('screen'); } catch { this.lock = null; }
    try { const b = await navigator.getBattery?.(); if (b) { this.charging = b.charging; b.onchargingchange = () => { this.charging = b.charging; if (!b.charging) this.wake('akku'); }; if (!b.charging && b.level < 0.95) { await this.wake('akku'); return false; } } } catch { this.charging = null; }
    return true;
  }
  async wake(why = 'mensch') { if (!this.dreaming) return; this.dreaming = false; this._helpers(0); this.setShare(this.before ?? 0.03); this.before = null; try { await this.lock?.release(); } catch { /* schon frei */ } this.lock = null; this.on({ t: 'wach', why }); }
  /** Der Wake Lock geht verloren, sobald die Seite verdeckt war – danach neu holen. */
  async visible() { if (this.dreaming && !(this.lock && !this.lock.released)) { try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* dann eben nicht */ } } }
  /** Sofort und ganz: alle Fäden beendet, nichts rechnet weiter. */
  stop() { clearTimeout(this.timer); this._helpers(0); this.worker?.terminate(); this.worker = null; this.local = this.eng = null; this.started = false; this.dreaming = false; this.before = null; try { this.lock?.release?.()?.catch?.(() => {}); } catch { /* schon frei */ } this.lock = null; }
}
