// Der Geist: Was GENESIS beim Erschaffen gelernt hat, und wie er darüber nachdenkt.
//
// Er merkt sich viererlei. Erfahrung: welche Bauidee für welche Wirkung gut war; damit fängt die nächste Suche an (erfahrung.js). Werke: wie seine Erfindungen aufgebaut waren, damit die nächste anders wird. Regeln: welches Teil welches
// andere gut versorgt („Wasserrad dreht Glockenkranz“), mit Versuchen und Urteilen. Geschmack: was der Spieler sich wünscht, lobt oder
// verwirft. Daraus entstehen Gewichte für die nächste Suche – Bewährtes wird öfter genommen, Unversuchtes bekommt einen Vorschuss.
// Nachgedacht wird häppchenweise zwischen den Bildern, höchstens zwei Millisekunden am Stück.
//
// Gespeichert werden Zahlen und kurze Pläne; bestehende Bauwerke tragen ihren Plan selbst und ändern sich nie durch neues Lernen.

import { zufall } from '../bauhuette/werkzeug.js';
import { FORMEN, HIMMEL, Suche, WIRKUNGEN, aehnlich, bauart, nenne, pruefePlan } from './erfinder.js';
import { WT } from './werkteile.js';
import { pruefe } from './gedanke.js';
import { REZEPTE } from './wissen.js';
import { Netz, aufgabe } from './netz.js';
import { Erfahrung } from './erfahrung.js';
import { START } from './erfahrung_start.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), WERKE = 200, PROTOKOLL = 40, PROBEN = 28, PROBE_MS = 1.5;

export class Geist {
  constructor(S) { this.S = S; this.L = []; this.lies(null); }
  lies(j) {
    const o = j && typeof j === 'object' ? j : {}; this.erfahrung = Erfahrung.aus(o.erfahrung || START); const z = (v, a, b, d = 0) => (Number.isFinite(Number(v)) ? klemm(Number(v), a, b) : d); this.saat = z(o.saat, 1, 2 ** 31, 1 + Math.floor(Math.random() * 2 ** 30)) | 0; this.n = z(o.n, 0, 1e9) | 0; this.werke = (Array.isArray(o.werke) ? o.werke : []).slice(-WERKE).filter((x) => Array.isArray(x) && x.every((q) => typeof q === 'string' && q.length < 80)).map((x) => x.slice(0, 24)); this.regeln = new Map(); for (const [k, v] of Object.entries(o.regeln && typeof o.regeln === 'object' ? o.regeln : {}).slice(0, 400)) if (/^[a-z:>+]{3,60}$/.test(k) && Array.isArray(v)) this.regeln.set(k, { n: z(v[0], 0, 1e6), g: z(v[1], -1e6, 1e6), m: z(v[2], 0, 1e6) });
    this.mag = new Map(); for (const [k, v] of Object.entries(o.mag && typeof o.mag === 'object' ? o.mag : {}).slice(0, 300)) if (/^[a-z:]{2,40}$/.test(k)) this.mag.set(k, z(v, -20, 60)); this.protokoll = (Array.isArray(o.protokoll) ? o.protokoll : []).slice(-PROTOKOLL).filter((x) => x && typeof x.name === 'string').map((x) => ({ name: x.name.slice(0, 60), art: ['uebernommen', 'angepasst', 'erstmals'].includes(x.art) ? x.art : 'erstmals', neu: (Array.isArray(x.neu) ? x.neu : []).slice(0, 6).map(String) })); this._netze(o);
  }
  /** Zwei Netze: der Lehrling lernt aus jeder Suche mit, der Bewährte wählt vor. Getauscht wird nur nach bestandener Probe */
  _netze(o) { this.bewaehrt = Netz.aus(o.netz); this.lehrling = Netz.aus(o.lehrling) || this.bewaehrt?.kopie() || new Netz(11); this.probe = null; this.seit = 0; this.stufe = klemm(Number(o.stufe) || 0, 0, 1e6) | 0; }
  zustand() { return { v: 1, erfahrung: this.erfahrung.zustand(), netz: this.bewaehrt?.zustand(), lehrling: this.lehrling.n > 200 ? this.lehrling.zustand() : undefined, stufe: this.stufe, saat: this.saat, n: this.n, werke: this.werke, regeln: Object.fromEntries([...this.regeln].map(([k, r]) => [k, [r.n, Number(r.g.toFixed(2)), r.m]])), mag: Object.fromEntries([...this.mag].filter((x) => Math.abs(x[1]) > 0.05).map(([k, v]) => [k, Number(v.toFixed(2))])), protokoll: this.protokoll }; }

  // ──────────────────────────────────────────────────────────────── Lernen ──
  /** Ein Wunsch oder ein Lob färbt auf das ab, was darin vorkommt. d: Gedanke, v: wie sehr */
  merke(d, v = 0.3) { const tu = (k, x) => this.mag.set(k, klemm((this.mag.get(k) || 0) + x, -20, 60)); const geh = (q, x, t = 0) => { if (!q || t > 4) return; for (const k of [q.r, q.b, q.st && `stoff:${q.st}`, q.sm && `art:${q.sm}`]) if (k && /^[a-z:]{2,40}$/.test(k)) tu(k, x); if (q.siedl) tu('art:bewohnt', x); if (q.erf) for (const n of q.erf.n) tu(`teil:${n}`, x * 0.5); for (const a of q.an || []) geh(a.d, x * 0.7, t + 1); }; geh(d, v); }
  _regel(k) { let r = this.regeln.get(k); if (!r) this.regeln.set(k, (r = { n: 0, g: 0, m: 0 })); return r; }
  /** Der Spieler sagt, ob ihm etwas gefällt; das gilt der Bauidee, nicht der Farbe */
  urteil(p, v) { for (const k of bauart(p)) { const r = this._regel(k); r.g += v; r.m++; } for (const n of p.n) this.mag.set(`teil:${n}`, klemm((this.mag.get(`teil:${n}`) || 0) + v * 0.6, -20, 60)); this.S.spiel?.sichere?.(true); }
  /** Bewährtes öfter, Unversuchtes mit Vorschuss, Abgelehntes selten – aber nie nie */
  gewicht(t, f, fuer) { const r = fuer ? this.regeln.get(`${t}>${f}>${fuer}`) : null, m = this.mag.get(`teil:${t}`) || 0, n = r?.n || 0; return klemm(1 + 0.5 * Math.tanh(m * 0.4) + (r?.m ? 0.6 * Math.tanh((2 * r.g) / r.m) : 0) + 0.9 / Math.sqrt(1 + n), 0.06, 3); }
  /** Übernommen, angepasst oder zum ersten Mal so verbunden? */
  herkunft(p) { const A = bauart(p), s = Math.max(0, ...this.werke.map((w) => aehnlich(A, w))), neu = A.filter((k) => k.includes('>') && !this.regeln.has(k)); return { art: s > 0.95 ? 'uebernommen' : neu.length || s < 0.45 ? 'erstmals' : 'angepasst', neu, s }; }
  /** Ein Plan wird gebaut: ab jetzt ist er Erfahrung */
  gebaut(p) { const h = this.herkunft(p), A = bauart(p); for (const k of A) this._regel(k).n++; this.werke.push(A); while (this.werke.length > WERKE) this.werke.shift(); this.protokoll.push({ name: nenne(p).de, art: h.art, neu: h.neu.slice(0, 6) }); while (this.protokoll.length > PROTOKOLL) this.protokoll.shift(); this.n++; return h; }

  // ──────────────────────────────────────────────────────────── Nachdenken ──
  /** Was der Ort hergibt: Himmel und Wind aus dem, was GENESIS für die Gegend vorsieht */
  /** Ein Wort, das ihm noch niemand erklärt hat: Aus seinem Klang wird ein Wesen aus mehreren, jedes Mal dasselbe. „Ein … ist ein …“ deutet es jederzeit um */
  erfinde(wort, eig = {}) {
    let h = 2166136261; for (const c of String(wort).toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const r = zufall(h | 1), T = Object.keys(REZEPTE).filter((k) => { const R = REZEPTE[k]; return R.lebt && !R.leut && ['geht', 'fliegt'].includes(R.lebt.art) && R.h > 0.6 && R.h < 3.2 && !['wild', 'unheimlich'].includes(R.lebt.c); }).sort(), nimm = (L) => L[Math.floor(r() * L.length)], a = nimm(T), rest = T.filter((k) => k !== a), k = { kopf: nimm(rest) }; if (r() < 0.45) k.schwanz = nimm(rest); if (r() < 0.35) k.fluegel = 1; else if (r() < 0.3) k.horn = 1; if (r() < 0.3) k.haut = nimm(rest);
    const { k: k2, teil, ...mehr } = eig; if (teil?.includes('fluegel')) k.fluegel = 1; const rest2 = (teil || []).filter((t) => t !== 'fluegel'); return pruefe({ r: a, k: { ...k, ...k2 }, gr: Number((0.7 + 1.1 * r()).toFixed(2)), ...(rest2.length ? { teil: rest2 } : {}), ...mehr });
  }
  umwelt() { const p = this.S.place, H = p?.himmel || {}; return { wind: 1, regen: 1, sonne: 1, nebel: (H.nebel || 0) > 0.15 ? 1 : 0.4 }; }
  /** Sucht nebenbei einen Entwurf; gib(plan|null) */
  gruebeln(wunsch, gib, { versuche = 260 } = {}) { this.L.push({ s: new Suche(wunsch, this.umwelt(), zufall((this.saat + this.n * 7919 + this.L.length * 131 + Math.floor(Math.random() * 1e6)) | 0), { gewicht: (t, f, u) => this.gewicht(t, f, u), gedaechtnis: this.werke, versuche, netz: this.bewaehrt, lernt: false, erfahrung: this.erfahrung }), gib }); }
  /** Ein eigener Einfall: was lange nicht da war und was man hier mag */
  einfall() { const L = WIRKUNGEN.map((w) => { const T = Object.keys(WT).filter((t) => WT[t].gibt.includes(w)), n = this.werke.slice(-10).filter((b) => b.some((k) => T.some((t) => k.includes(t)))).length; return { w, g: (1.4 / (1 + n)) * (0.4 + Math.random()) }; }).sort((a, b) => b.g - a.g), tut = [L[0].w]; if (Math.random() < 0.55) tut.push(L[1].w); return { tut, von: [], form: null }; }
  frame() { const q = this.L[0]; if (!q) { if (this.seit >= 12 || this.probe) this._pruefe(); return; } const t = performance.now(); while (!q.s.fertig && performance.now() - t < 2) q.s.schritt(); if (!q.s.fertig) return; this.L.shift(); for (const x of q.s.alle) this.lehrling.lerne(x.p, x.w); this.seit++; const e = q.s.ergebnis; if (e) this.erfahrung.merke(q.s.ziele, e.plan, e.wert, e.noten); q.gib(e ? pruefePlan(e.plan) : null, e); }
  /**
   * Probe auf fremden Aufgaben: Lehrling gegen den Bewährten (oder gegen die Suche ohne Netz), jede Aufgabe in derselben Zeit, ein Paar je Bild.
   * Nur ein deutlicher Vorsprung (mehr als ein Standardfehler) macht den Lehrling zum neuen Bewährten; sonst bleibt alles, wie es war.
   */
  _pruefe() {
    const q = (this.probe ||= { i: 0, d: [], s: 1 + Math.floor(Math.random() * 1e6) }), A = aufgabe(zufall(q.s + q.i)), W = [this.bewaehrt, this.lehrling], o = [0, 0]; for (const k of q.i % 2 ? [0, 1] : [1, 0]) { const S = new Suche(A, {}, zufall(q.s * 3 + q.i), { versuche: 1e9, netz: W[k], lernt: false }), t = performance.now(); while (performance.now() - t < PROBE_MS) S.schritt(); o[k] = S.best?.w || 0; } q.d.push(o[1] - o[0]); if (++q.i < PROBEN) return; const m = q.d.reduce((a, b) => a + b, 0) / PROBEN, s = Math.sqrt(q.d.reduce((a, b) => a + (b - m) ** 2, 0) / PROBEN / PROBEN); this.letzteProbe = { m, s, gut: m > s }; if (m > s) { this.bewaehrt = this.lehrling.kopie(); this.stufe++; } this.probe = null; this.seit = 0;
  }
}
export { FORMEN, HIMMEL };
