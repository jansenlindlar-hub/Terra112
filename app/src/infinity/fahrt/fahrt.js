// Probefahrten: feste Strecken durch die wirkliche Welt, die sich von selbst fahren oder von Hand gehen lassen. Dabei misst der Wächter mit.
//
//   Von selbst   dieselben Eingaben wie von Hand: Daumen, Blick, Sprung. Die Figur läuft durch dieselbe Bewegung, dieselben Wände, dieselben Dinge. Nichts wird vorgespielt
//   Von Hand     Station für Station: hingestellt werden, lesen, was zu tun ist, tun. Wer beim Selbstfahren den Schirm berührt, übernimmt
//   Testkopie    Was TERRA sich in dieser Zeit merkt, bleibt im Arbeitsspeicher (testkopie.js). Danach lädt die App einmal neu und alles ist wie vorher
//   Bericht      je Station: größte Einsinktiefe, wie lange, worin, Durchtritte, Kamera, Rettungen, verlorene Dinge, echte Bildzeiten. Dazu, was die Station selbst prüft
//                „offen“ steht dort, wo hier nichts gemessen werden konnte

import { bus } from '../../core/events.js';
import { veil } from '../../ui/feedback.js';
import { getLanguage } from '../../ui/i18n.js';
import { h } from '../../features/genesis/labor/huelle.js';
import { Waechter } from './waechter.js';
import { kopie } from './testkopie.js';

export const FACH = 'terra.infinity.probe', NULLEIN = { moveX: 0, moveY: 0, lift: 0, jump: false, run: false, lookX: 0, lookY: 0, zoom: 1 };
const warte = (ms) => new Promise((r) => setTimeout(r, ms)), r2 = (x) => +Number(x).toFixed(2);
export const berichte = () => { try { const L = JSON.parse(localStorage.getItem(FACH) || '[]'); return Array.isArray(L) ? L : []; } catch { return []; } };
/** Ein Rechner mit schmalem Fenster ist kein Telefon: Das steht im Bericht */
export function geraet(app) { const u = navigator.userAgent, i = /iPhone|iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1), a = /Android/.test(u); return { art: i ? 'iPhone oder iPad' : a ? 'Android' : 'Rechner', ua: u.slice(0, 180), schirm: [innerWidth, innerHeight, devicePixelRatio], stufe: app.engine.level, kerne: navigator.hardwareConcurrency || null }; }

export class Fahrt {
  constructor(app) { this.app = app; this.laeuft = null; this.wacht = new Waechter(app); this.el = null; }
  get I() { return this.app.infinity; } get sp() { return this.app.genesis?.spiel || null; } get S() { return this.sp?.schoepf || null; } get P() { return this.app.player; } get D() { return this.I.dinge; } get de() { return getLanguage() === 'de'; }

  // ───────────────────────────────────────────────────────────────── Anfang und Ende ──
  /** name: Strecke. art: 'selbst' | 'hand'. nur: Nummern der Stationen. mess: echte Bildzeiten nehmen */
  async los(name, { art = 'selbst', nur = null, mess = true, ohneSchirm = false, melde = null } = {}) {
    if (this.laeuft) return false; const { STRECKEN } = await import('./strecken.js'), T = STRECKEN[name]; if (!T) return false; const app = this.app, I = this.I; app.ui.menu.close?.(); if (I.fischerin.b === null && this.S?.welt !== 'w0') await I.fischerin.los(); if (this.S?.welt !== 'w0') { const w = this.S?.welten.finde('w0'); if (!w) return false; await this.S.welten.hinein(w, { still: true }); }
    this.vorher = { mensch: I.mensch, groesse: { frei: I.groesse.frei, sperre: I.groesse.sperre, auto: I.groesse.auto }, augen: { art: I.augen.art, hell: I.augen.hell }, kamera: { ansicht: I.kamera.ansicht, ruhig: I.kamera.ruhig } }; kopie.los(); const L = T.stationen.filter((s) => !nur || nur.includes(s.nr)); this.laeuft = { name, T, art, L, i: -1, erg: [], g: null, merke: {}, mess, ohneSchirm, melde, seit: Date.now() }; if (!ohneSchirm) this._schirm(); bus.emit('fahrt:los', { name, art }); await this._naechste(); return true;
  }
  /** Zur nächsten Station: hinstellen, messen, fahren */
  async _naechste() {
    const F = this.laeuft; if (!F) return; if (F.ab) { this._ab(); } F.i++; const s = F.L[F.i]; if (!s) return this._fertig(); F.g = null; F.bereit = false; F.von = F.art; F.t = 0; F.fehler = null; this._zeig(); if (!F.ohneSchirm) await veil.show?.({ kicker: `${s.nr}`, name: this.de ? s.titel : s.title || s.titel, meta: '' }).catch?.(() => {}); await this.kueste(); if (this.laeuft !== F) return; try { await s.stell?.(this); } catch (e) { F.fehler = `Aufbau: ${e?.message || e}`; } const steht = await this.steht(); if (!steht && !F.fehler) F.fehler = `Ein Bauwerk in der Nähe (${this._fehlt}) war nach 25 Sekunden noch nicht geladen`; s.nachher?.(this); await warte(F.ohneSchirm ? 0 : 500); if (!F.ohneSchirm) veil.hide?.(); if (this.laeuft !== F) return; this.wacht.erlaubt = s.erlaubt ? new Set(s.erlaubt(this)) : null; this.wacht.los(F.mess); F.ab = s; F.bereit = true; if (F.art === 'selbst') { F.g = F.fehler ? null : s.plan?.(this) || null; if (!F.g) setTimeout(() => this.weiter(), F.ohneSchirm ? 0 : 2500); } this._zeig();
  }
  /** Beim allerersten Besuch der Küste stehen Turm, Steg und Anleger noch nicht. Ohne diese Pause fielen die ersten vier Stationen aus */
  async kueste(sek = 45) { const I = this.I, da = () => this.S?.welt !== 'w0' || !!(I.fischerin?.b && I.steg?.b && I.anleger?.b); for (let i = 0; i < sek * 10 && !da(); i++) await warte(100); return da(); }
  /** Erst fahren, wenn alles im Umkreis trägt: Wer schneller ist als das Laden, misst Luft */
  async steht(weit = 70, sek = 25) { const B = this.sp?.bauh, P = this.P.pos; if (!B) return true; const da = () => { const w = B._welt(); return B.s.L.every((b) => { if (b.w !== w || b.f < 1 || b.was === 'plan' || Math.hypot(b.x - P.x, b.z - P.z) - (b.R || 0) > weit) return true; const R = B.R.get(b.i), ok = !!(R?.fest?.neu || R?.nah?.fest?.neu); if (!ok) this._fehlt = b.was; return ok; }); }; for (let i = 0; i < sek * 10; i++) { if (da()) return true; await warte(100); } return da(); }
  /** Station abschließen */
  _ab() { const F = this.laeuft, s = F.ab; F.ab = null; const b = this.wacht.halt(); let P = []; try { P = s.pruef?.(this) || []; } catch (e) { P = [[`Prüfung: ${e?.message || e}`, false]]; } const U = Waechter.urteil(b, this.P.hoehe).filter((u) => !(s.duldet || []).includes(u)); F.erg.push({ nr: s.nr, titel: s.titel, art: F.von, befund: b, urteil: U, pruef: P.map(([n, ok, w]) => ({ n, ok: ok === null || ok === undefined ? null : !!ok, w: w ?? null })), ...(F.fehler ? { fehler: F.fehler } : {}) }); F.melde?.(F.erg.at(-1)); }
  weiter() { const F = this.laeuft; if (!F || F.wechselt) return; F.wechselt = true; F.g = null; Promise.resolve(this._naechste()).finally(() => { if (this.laeuft) this.laeuft.wechselt = false; }); }
  _fertig() {
    const F = this.laeuft, B = { v: 1, fahrt: F.name, titel: F.T.titel, art: F.art, zeit: Date.now(), dauer: Math.round((Date.now() - F.seit) / 1000), geraet: geraet(this.app), stationen: F.erg }; const L = berichte(); L.unshift(B); kopie.wirklich(FACH, JSON.stringify(L.slice(0, 6))); this.laeuft = null; this.bericht = B; this.app.input.lenkt = null; bus.emit('fahrt:fertig', { bericht: B }); if (!F.ohneSchirm) this._zeigBericht(B); return B;
  }
  abbrechen() { const F = this.laeuft; if (!F) return; if (F.ab) { F.fehler = 'abgebrochen'; this._ab(); } this._fertig(); }
  /** Zurück zum wirklichen Stand: Kopie verwerfen, einmal neu laden */
  schliesse(neu = true) { this._weg(); const v = this.vorher; if (v) { const G = this.I.groesse; Object.assign(G, v.groesse); } kopie.ende(); if (neu) location.reload(); }

  // ──────────────────────────────────────────────────────────────────── Jedes Bild ──
  /** Aus app.js, bevor die Figur ihre Eingabe bekommt */
  lenke(inp, dt) {
    const F = this.laeuft; if (!F?.bereit) return F ? { ...inp, moveX: 0, moveY: 0, jump: false, lift: 0 } : inp; this.dt = dt; F.t += dt; if (!F.g) return inp; if (Math.hypot(inp.moveX, inp.moveY) > 0.25 || inp.jump) { F.g = null; F.von = 'übernommen'; this._zeig(); return inp; }
    let r; try { r = F.g.next(); } catch (e) { F.fehler = `Fahrt: ${e?.message || e}`; r = { done: true }; } if (r.done || F.t > (F.ab?.max || 240)) { if (!r.done) F.fehler = `nach ${Math.round(F.t)} s abgebrochen`; F.g = null; setTimeout(() => this.weiter(), 0); return { ...NULLEIN }; } const q = r.value || {}; if (Number.isFinite(q.be)) { const g = this.app.rig; g.bearing = q.sofort ? q.be : g.bearing + Math.atan2(Math.sin(q.be - g.bearing), Math.cos(q.be - g.bearing)) * Math.min(1, dt * 9); } if (Number.isFinite(q.nick)) this.app.rig.pitch += (q.nick - this.app.rig.pitch) * Math.min(1, dt * 5); return { ...NULLEIN, ...q };
  }
  /** Am Ende des Bildes, Figur und Kamera stehen */
  nimm(dt) { const F = this.laeuft; if (F?.bereit) this.wacht.nimm(dt); }

  // ──────────────────────────────────────────── Bausteine für Strecken (Erzeuger: ein Wert je Bild) ──
  *geh(x, z, { tempo = 1, lauf = false, nah = 0.3, max = 25, schau = null, seit = 0, rueck = false } = {}) { const P = this.P; let t = 0, best = 1e9, fest = 0; while (t < max) { const dx = x - P.pos.x, dz = z - P.pos.z, l = Math.hypot(dx, dz); if (l < nah) return true; if (l < best - 0.02) { best = l; fest = 0; } else fest += this.dt || 0.016; const k = Math.min(1, 0.25 + l / 0.9), be = Math.atan2(dx, -dz); if (rueck) yield { be: be + Math.PI, moveY: -tempo * k, run: lauf }; else if (schau !== null) { const d = be - schau; yield { be: schau, moveX: Math.sin(d) * tempo * k, moveY: Math.cos(d) * tempo * k, run: lauf }; } else yield { be: be + seit, moveX: -Math.sin(seit) * tempo * k, moveY: Math.cos(seit) * tempo * k, run: lauf }; t += this.dt || 0.016; if (fest > 3) return false; } return false; }
  *weg(W, o = {}) { let ok = true; for (const [x, z] of W) ok = (yield* this.geh(x, z, o)) && ok; return ok; }
  *halt(s, q = {}) { for (let t = 0; t < s; t += this.dt || 0.016) yield { ...q }; }
  *roh(s, q) { for (let t = 0; t < s; t += this.dt || 0.016) yield q; }
  *dreh(um, s = 1.5) { const b0 = this.app.rig.bearing; for (let t = 0; t < s; t += this.dt || 0.016) yield { be: b0 + (um * t) / s, sofort: true }; }
  *bis(f, max = 20, q = {}) { for (let t = 0; t < max; t += this.dt || 0.016) { if (f()) return true; yield { ...q }; } return false; }
  *wart(p, max = 60) { let da = false, w; Promise.resolve(p).then((x) => { da = true; w = x; }, (e) => { da = true; w = e; }); for (let t = 0; t < max * 4 && !da; t += this.dt || 0.016) yield {}; this.wacht.versetzt(); return w; }
  /** Punkt im Maß eines Bauwerks b → Welt [x, z] */
  am(b, u, v) { const c = Math.cos(b.d), s = Math.sin(b.d); return [b.x + u * c + v * s, b.z - u * s + v * c]; }
  steg(u, v) { return this.am(this.I.steg.b, u, v); } anleger(u, v) { return this.am(this.I.anleger.b, u, v); } turm(p) { const q = this.I.fischerin._w(p); return [q[0], q[2], q[1]]; }
  /** Hinstellen: ohne dass es als Durchtritt zählt */
  hin(x, z, y = null, zu = null) { const P = this.P, w = this.app.world, b = zu ? Math.atan2(zu[0] - x, -(zu[1] - z)) : this.app.rig.bearing; const Y = y ?? w.ground(x, z); P.spawn(x, z, Y, b, 'walk'); P.pos.y = Y; P.vel.x = P.vel.y = P.vel.z = 0; P.heading = b; this.app.rig.snap(P); this.app.rig.bearing = b; this.wacht.versetzt(); }
  gestalt(mensch) { const I = this.I; if (I.mensch !== mensch) I.alsMensch(mensch); }
  gross(H = null) { const G = this.I.groesse; G.sperre = false; G.auto = false; G.ort = 1; if (H === null) { G.frei = 1; } else G.frei = H / G.normal; G.jetzt = G.frei; G._gib(); }
  uhr(std) { const sp = this.sp; if (this.S?.wetter) this.S.wetter.fest = null; if (sp?.leben) sp.phase = std - (sp.leben.t % 24); else if (sp) sp.phase = std; }
  merk(k, v) { const M = this.laeuft?.merke; if (M) M[k] = v; return v; } get M() { return this.laeuft?.merke || {}; }
  ding(art, x, z, o = {}) { return this.D.neu(art, { x, z, id: o.id || `fahrt-${art}-${(this._n = (this._n || 0) + 1)}`, woher: 'fahrt', ...o }); }
  raeumDinge() { for (const k of this.D.L.filter((q) => q.woher === 'fahrt')) this.D.weg(k); }

  // ────────────────────────────────────────────────────────────────────── Anzeige ──
  _schirm() { this.kopf = h('b', {}); this.text = h('p', {}); this.stand = h('span', { class: 'if-fahrt-stand' }); this.kn = h('div', { class: 'if-fahrt-knoepfe' }); this.el = h('div', { class: 'if-fahrt', role: 'region', 'aria-label': 'Probefahrt' }, h('div', { class: 'if-fahrt-kopf' }, this.kopf, this.stand), this.text, this.kn); document.body.append(this.el); }
  _zeig() { const F = this.laeuft; if (!F || !this.el) return; const s = F.L[F.i]; if (!s) return; this.kopf.textContent = `${s.nr} · ${s.titel}`; this.stand.textContent = `${F.i + 1} von ${F.L.length}`; const selbst = !!F.g; this.text.textContent = F.fehler ? F.fehler : selbst ? s.selbst || 'Läuft von allein. Beweg den Daumen, dann übernimmst du.' : s.hand || 'Sieh dich um.'; const k = (n, tu) => h('button', { type: 'button', class: 'ghost', text: n, onclick: tu }); this.kn.replaceChildren(...(F.bereit ? [selbst ? k('Selbst gehen', () => { F.g = null; F.von = 'übernommen'; this._zeig(); }) : s.plan ? k('Von allein', () => { F.g = s.plan(this); F.von = 'selbst'; F.t = 0; this._zeig(); }) : null, k(F.i + 1 < F.L.length ? 'Weiter' : 'Fertig', () => this.weiter()), k('Beenden', () => this.abbrechen())].filter(Boolean) : [])); }
  _weg() { this.el?.remove(); this.el = null; }
  _zeigBericht(B) { this._weg(); import('./bericht.js').then((m) => m.zeige(this, B)); }
  /** Für Läufe ohne Zeichnen: ein Bild mit festem Zeitschritt */
  zahlen() { const F = this.laeuft; return F ? { i: F.i, nr: F.L[F.i]?.nr, t: r2(F.t), g: !!F.g, bereit: F.bereit, fertig: F.erg.length } : { fertig: true, b: this.bericht?.stationen.length }; }
}
