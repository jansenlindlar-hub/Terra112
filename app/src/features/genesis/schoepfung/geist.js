// Der Geist: Was GENESIS beim Erschaffen gelernt hat, und wie er darüber nachdenkt.
//
// Er merkt sich dreierlei. Werke: wie seine Erfindungen aufgebaut waren, damit die nächste anders wird. Regeln: welches Teil welches
// andere gut versorgt („Wasserrad dreht Glockenkranz“), mit Versuchen und Urteilen. Geschmack: was der Spieler sich wünscht, lobt oder
// verwirft. Daraus entstehen Gewichte für die nächste Suche – Bewährtes wird öfter genommen, Unversuchtes bekommt einen Vorschuss.
// Nachgedacht wird häppchenweise zwischen den Bildern, höchstens zwei Millisekunden am Stück.
//
// Gespeichert werden Zahlen und kurze Pläne; bestehende Bauwerke tragen ihren Plan selbst und ändern sich nie durch neues Lernen.

import { zufall } from '../bauhuette/werkzeug.js';
import { FORMEN, HIMMEL, Suche, WIRKUNGEN, aehnlich, bauart, nenne, pruefePlan } from './erfinder.js';
import { WT } from './werkteile.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), WERKE = 60, PROTOKOLL = 40;

export class Geist {
  constructor(S) { this.S = S; this.lies(null); this.L = []; }
  lies(j) {
    const o = j && typeof j === 'object' ? j : {}, z = (v, a, b, d = 0) => (Number.isFinite(Number(v)) ? klemm(Number(v), a, b) : d); this.saat = z(o.saat, 1, 2 ** 31, 1 + Math.floor(Math.random() * 2 ** 30)) | 0; this.n = z(o.n, 0, 1e9) | 0; this.werke = (Array.isArray(o.werke) ? o.werke : []).slice(-WERKE).filter((x) => Array.isArray(x) && x.every((q) => typeof q === 'string' && q.length < 80)).map((x) => x.slice(0, 24)); this.regeln = new Map(); for (const [k, v] of Object.entries(o.regeln && typeof o.regeln === 'object' ? o.regeln : {}).slice(0, 400)) if (/^[a-z:>+]{3,60}$/.test(k) && Array.isArray(v)) this.regeln.set(k, { n: z(v[0], 0, 1e6), g: z(v[1], -1e6, 1e6), m: z(v[2], 0, 1e6) });
    this.mag = new Map(); for (const [k, v] of Object.entries(o.mag && typeof o.mag === 'object' ? o.mag : {}).slice(0, 300)) if (/^[a-z:]{2,40}$/.test(k)) this.mag.set(k, z(v, -20, 60)); this.protokoll = (Array.isArray(o.protokoll) ? o.protokoll : []).slice(-PROTOKOLL).filter((x) => x && typeof x.name === 'string').map((x) => ({ name: x.name.slice(0, 60), art: ['uebernommen', 'angepasst', 'erstmals'].includes(x.art) ? x.art : 'erstmals', neu: (Array.isArray(x.neu) ? x.neu : []).slice(0, 6).map(String) }));
  }
  zustand() { return { v: 1, saat: this.saat, n: this.n, werke: this.werke, regeln: Object.fromEntries([...this.regeln].map(([k, r]) => [k, [r.n, Number(r.g.toFixed(2)), r.m]])), mag: Object.fromEntries([...this.mag].filter((x) => Math.abs(x[1]) > 0.05).map(([k, v]) => [k, Number(v.toFixed(2))])), protokoll: this.protokoll }; }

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
  umwelt() { const p = this.S.place, H = p?.himmel || {}; return { wind: 1, regen: 1, sonne: 1, nebel: (H.nebel || 0) > 0.15 ? 1 : 0.4 }; }
  /** Sucht nebenbei einen Entwurf; gib(plan|null) */
  gruebeln(wunsch, gib, { versuche = 30 } = {}) { this.L.push({ s: new Suche(wunsch, this.umwelt(), zufall((this.saat + this.n * 7919 + this.L.length * 131 + Math.floor(Math.random() * 1e6)) | 0), { gewicht: (t, f, u) => this.gewicht(t, f, u), gedaechtnis: this.werke, versuche, vorauswahl: this.netz ? (p, s) => this.netz.lohnt(p, s) : null }), gib }); }
  /** Ein eigener Einfall: was lange nicht da war und was man hier mag */
  einfall() { const L = WIRKUNGEN.map((w) => { const T = Object.keys(WT).filter((t) => WT[t].gibt.includes(w)), n = this.werke.slice(-10).filter((b) => b.some((k) => T.some((t) => k.includes(t)))).length; return { w, g: (1.4 / (1 + n)) * (0.4 + Math.random()) }; }).sort((a, b) => b.g - a.g), tut = [L[0].w]; if (Math.random() < 0.55) tut.push(L[1].w); return { tut, von: [], form: null }; }
  frame() { const q = this.L[0]; if (!q) return; const t = performance.now(); while (!q.s.fertig && performance.now() - t < 2) q.s.schritt(); if (!q.s.fertig) return; this.L.shift(); const e = q.s.ergebnis; q.gib(e ? pruefePlan(e.plan) : null, e); }
}
export { FORMEN, HIMMEL };
