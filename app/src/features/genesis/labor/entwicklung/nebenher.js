// GENESIS lernt weiter, während TERRA läuft. Diese Seite teilt ihr freie Rechenzeit zu, sichert jeden erreichten Stand und tritt zurück, sobald das Bild darunter leidet.
// Regeln: nur bei sichtbarer App · nie in der Unterwelt, beim Laden, im Film oder während ein anderer Laborraum rechnet · anhalten geht jederzeit · nichts wird überschrieben, bevor die neue Fassung geprüft gespeichert ist.
import { alle, lies, loesche, schreibe } from '../lager.js';
import { zeit } from '../../../../core/zeitkonto.js';
import { summeHex } from '../../../../kern/pruefsumme.js';
import { gib, nimm, schlaefer } from '../../../../core/faeden.js';
import { KLEIN } from '../../../../core/geraet.js';
const ORT = new URL('../../../../../packs/kern/genesis6.json', import.meta.url), warte = (ms) => new Promise((ja) => setTimeout(ja, ms)), kennung = summeHex;
export const STUFEN = { sparsam: 0.12, mittel: 0.3, viel: 0.6 }, MARKEN = 16;
/** Auf dem Telefon lernt sie in Schüben: Ihr Faden wächst in Safari in einer halben Minute auf 150 bis 280 MB und gibt das erst zurück, wenn er endet. Nach so viel Rechenzeit (ms) sichert sie, hört auf und ruht */
const SCHUB = KLEIN ? 9000 : Infinity, RUHE = 75000, ANLAUF = KLEIN ? 40000 : 0;
let paket = null;
async function gespeichert() { for (const k of ['linie', 'linie-davor']) { const s = await lies(k).catch(() => null); if (s?.text && (await kennung(s.text)) === s.kennung) return { stand: JSON.parse(s.text), zeit: s.zeit, notfall: k !== 'linie' }; } return null; }
export class Nebenher {
  constructor(app = null, gen = null) { this.app = app; this.gen = gen; this.w = null; this.nr = 0; this.offen = new Map(); this.lauf = 0; this.hoerer = new Set(); this.jetzt = null; this.lage = null; this.seit = 0; this.gesichert = null; this.stufe = 'mittel'; this.an = true; this.vorn = false; this.faktor = 1; this.bilder = { mit: 0, ohne: 0, rechnet: false }; this.laeuft = false; this.rechnete = 0; this.ruhtBis = 0; this.ruhigSeit = null; schlaefer(async () => { if (this.w && !this.vorn) await this._pause('Ein anderer Raum arbeitet'); }); }
  /** Sichern und den Faden beenden; der Speicher ist danach wieder frei */
  async _pause(grund) { if (!this.w) return; try { await this.sichere(); } catch { /* der letzte gesicherte Stand gilt */ } this._weg(grund); this.rechnete = 0; gib('lernen'); }
  hoere(f) { this.hoerer.add(f); return () => this.hoerer.delete(f); }
  _sag() { for (const f of this.hoerer) try { f(this); } catch (e) { console.info('[entwicklung]', e.message); } }
  /** Wird für jedes Bild gerufen: Wie lange dauert ein Bild, während sie rechnet, und wie lange sonst? */
  bild(ms) { if (!(ms > 0 && ms < 200)) return; const B = this.bilder, k = B.rechnet ? 'mit' : 'ohne'; B[k] = B[k] ? B[k] * 0.98 + ms * 0.02 : ms; }
  /** Darf sie gerade rechnen? */
  warumNicht() { if (!this.an) return 'angehalten'; if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return 'Die App ist nicht zu sehen'; const a = this.app; if (this.vorn) return null; if (a?.ruht) return 'Ein anderer Raum arbeitet'; if (a && a.state !== 'world' && a.state !== 'orbit') return 'TERRA lädt gerade'; if (this.gen?.unten || a?.genesis?.unten) return 'In der Unterwelt braucht TERRA den Speicher selbst'; if (a?.genesis?.film) return 'Ein Film läuft'; return null; }
  async _starteFaden() {
    if (this.w) return; paket ||= await (await fetch(ORT)).json(); const w = (this.w = new Worker(new URL('./arbeiter.js', import.meta.url), { type: 'module', name: 'terra-entwicklung' }));
    await new Promise((ja, nein) => { const u = setTimeout(() => nein(new Error('Der Faden startet nicht')), 30000); w.onmessage = ({ data: d }) => { if (d.bereit) { clearTimeout(u); ja(); } }; w.onerror = (e) => { clearTimeout(u); nein(new Error(e.message || 'Der Faden startet nicht')); }; });
    w.onmessage = ({ data: d }) => { const o = this.offen.get(d.nr); if (!o) return; this.offen.delete(d.nr); clearTimeout(o.uhr); d.fehler ? o.nein(new Error(d.fehler)) : o.ja(d.aus); }; w.onerror = (e) => this._weg(e.message || 'Der Faden ist ausgefallen');
    const g = this.ersatz ? { stand: this.ersatz } : await gespeichert(); this.ersatz = null; this.gesichert = g?.zeit || null; this.notfall = !!g?.notfall; const e = await lies('entwicklung').catch(() => null); if (e?.stufe && STUFEN[e.stufe]) this.stufe = e.stufe; this.lage = await this.frage('start', { paket, stand: g?.stand || null, saat: 1 + Math.floor(Math.random() * 9e4) }); this.seit = this.lage.g; if (!g) await this.sichere();
  }
  _weg(grund = 'Angehalten') { this.w?.terminate(); this.w = null; for (const o of this.offen.values()) { clearTimeout(o.uhr); o.nein(new Error(grund)); } this.offen.clear(); }
  frage(art, d = {}, geduld = 60000) { const nr = ++this.nr; return new Promise((ja, nein) => { const uhr = setTimeout(() => { this.offen.delete(nr); this._weg('Zu lange ohne Antwort'); nein(new Error('Der Faden antwortete nicht mehr und wurde beendet. Der letzte gesicherte Stand bleibt.')); }, geduld); this.offen.set(nr, { ja, nein, uhr }); this.w.postMessage({ ...d, art, nr }); }); }
  /** Dauerhaft ablegen: erst die alte Fassung beiseite, dann die neue mit Prüfsumme. Alle fünfzig Generationen bleibt eine Marke, zu der man zurückkann */
  async sichere() { if (!this.w) return; const S = await this.frage('stand'), text = JSON.stringify(S), alt = await lies('linie').catch(() => null); if (alt?.text && (await kennung(alt.text)) === alt.kennung) await schreibe('linie-davor', alt); this.gesichert = Date.now(); await schreibe('linie', { text, kennung: await kennung(text), zeit: this.gesichert }); const m = Math.floor(S.g / 50) * 50, k = `linie-${String(m).padStart(8, '0')}`; if (!(await lies(k, 'buch').catch(() => null))) { await schreibe(k, { g: S.g, r: S.kurve.at(-1)?.r ?? null, text, kennung: await kennung(text), zeit: this.gesichert }, 'buch'); const A = await alle('linie-'); if (A.length > MARKEN) { const weg = A[1 + (Math.floor(S.g / 50) % (A.length - 2))]; await loesche(`linie-${String(Math.floor(weg.g / 50) * 50).padStart(8, '0')}`, 'buch').catch(() => {}); } } }
  async stelleEin(o) { if (o.stufe) this.stufe = o.stufe; if (o.an !== undefined) this.an = o.an; await schreibe('entwicklung', { stufe: this.stufe, an: this.an }).catch(() => {}); this._sag(); if (this.an) this.starte(); }
  /** Läuft, bis jemand anhält. Fehler beenden nur diesen Faden, nie das Spiel */
  async starte() {
    if (this.laeuft) return; const e = await lies('entwicklung').catch(() => null); if (e && e.an === false && !this.vorn) { this.an = false; return; } this.laeuft = true; const lauf = ++this.lauf; let ungesichert = 0, zuletzt = performance.now(), fehler = 0;
    while (lauf === this.lauf && this.an) {
      const g = this.warumNicht(); if (g) { if (this.grund !== g) { this.grund = g; this._sag(); if (this.w) { await this._pause(g); ungesichert = 0; } } this.ruhigSeit = null; await warte(1200); continue; } this.grund = null;
      if (!this.vorn && !this.w) { const j = performance.now(); this.ruhigSeit ??= j; if (j - this.ruhigSeit < ANLAUF || j < this.ruhtBis || !nimm('lernen')) { await warte(1500); continue; } }
      try {
        await this._starteFaden(); const t0 = performance.now(); this.bilder.rechnet = true; const a = await this.frage('tick', { ms: this.vorn ? 220 : 110 }); this.bilder.rechnet = false; this.jetzt = a.jetzt; this.rechnete += a.ms || 0; if (a.lage) { this.lage = a.lage; ungesichert += a.neu.length; } this._sag(); fehler = 0;
        if (ungesichert >= 12 || (ungesichert && performance.now() - zuletzt > 45000)) { await this.sichere(); ungesichert = 0; zuletzt = performance.now(); }
        if (!this.vorn && this.rechnete > SCHUB) { await this._pause('Schub zu Ende'); ungesichert = 0; zuletzt = performance.now(); this.ruhtBis = zuletzt + RUHE; continue; }
        // Leidet das Bild, während sie rechnet, nimmt sie sich zurück; bleibt es ruhig, darf sie wieder mehr
        const B = this.bilder; if (B.mit && B.ohne) this.faktor = Math.max(0.15, Math.min(1, this.faktor * (B.mit > B.ohne * 1.12 + 0.8 ? 0.93 : 1.02))); const teil = this.vorn ? 0.85 : Math.min(0.85, STUFEN[this.stufe] * this.faktor * (zeit.bilder > 60 ? 0.8 + 0.8 * zeit.voll : 1)), /* volles Sparkonto: sie darf mehr, leeres: weniger */ ms = performance.now() - t0; await warte(Math.max(8, ms * (1 / teil - 1)));
      } catch (x) { console.info('[entwicklung]', x.message); this._weg(); this.bilder.rechnet = false; if (++fehler > 3) { this.grund = `Angehalten nach mehreren Fehlern: ${x.message}`; break; } await warte(4000); }
    } this.laeuft = false; if (this.w && ungesichert) await this.sichere().catch(() => {}); this._sag();
  }
  async halt() { this.an = false; await schreibe('entwicklung', { stufe: this.stufe, an: false }).catch(() => {}); this._sag(); }
  /** Zurück zu einer Marke. Der jetzige Stand bleibt als eigene Marke liegen */
  async zurueck(m) { if ((await kennung(m.text)) !== m.kennung) throw new Error('Diese Marke ist beschädigt'); await this.sichere().catch(() => {}); const lief = this.an; this.lauf++; this._weg('Zurückgesetzt'); this.laeuft = false; await schreibe('linie', { text: m.text, kennung: m.kennung, zeit: Date.now() }); this.an = lief; await this._starteFaden(); if (lief) this.starte(); this._sag(); }
  async nimmAuf(text) { const d = JSON.parse(text); if (d.art !== 'GENESIS Entwicklungslinie' || (await kennung(d.text)) !== d.kennung) throw new Error('Das ist keine unversehrte Entwicklungslinie'); return this.zurueck(d); }
  async ausfuhr() { await this._starteFaden(); const text = JSON.stringify(await this.frage('stand')); return JSON.stringify({ art: 'GENESIS Entwicklungslinie', v: 1, kennung: await kennung(text), zeit: new Date().toISOString(), text }); }
}
let einzige = null;
/** Es gibt genau eine Entwicklung je geöffneter App */
export const nebenher = (app, gen) => { if (!einzige) einzige = new Nebenher(app, gen); if (app) einzige.app = app; if (gen) einzige.gen = gen; return einzige; };
