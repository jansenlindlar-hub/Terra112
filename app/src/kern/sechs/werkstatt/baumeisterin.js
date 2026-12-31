// Die Baumeisterin: entwirft Maschinen aus einzelnen Teilen und verbessert sie an ihren eigenen Fehlern.
//
// Sie arbeitet wie das Schreibwerk für Programme: vom kürzesten Bauplan aus, jede Änderung eine Antwort auf einen konkreten Fehlschlag. Was gegen welchen Fehlschlag hilft, steht nirgends. Sie zählt mit (Erfahrung: Grund ×
// Änderung → versucht, geholfen) und greift später zuerst zu dem, was sich bewährt hat. Ungewohntes behält immer eine kleine Chance.
// Von mir: Teile, Anschlussregeln, die sechs Arten von Änderungen, das Mitzählen. Von ihr: jeder Bauplan, jede Zahl darin und die Erfahrung.
import { zufall } from '../../sprache.js';
import { STEUERUNG, TEILE, kennung, kennwerte, pruefeBauplan } from './bauplan.js';
import { beurteile, simuliere } from './simulator.js';

const nach = (L, x, r) => { const i = L.indexOf(x); if (i < 0) return L[Math.floor(r() * L.length)]; const j = i + (r() < 0.5 ? -1 : 1) * (r() < 0.7 ? 1 : 2); return L[Math.max(0, Math.min(L.length - 1, j))]; };
const irgend = (L, r) => L[Math.floor(r() * L.length)], kopie = (P) => ({ strang: P.strang.map((x) => x.slice()), dazu: P.dazu.map((x) => x.slice()), steuerung: { ...P.steuerung } });
export const einfachster = (r, A) => ({ strang: [[irgend(A?.art === 'fahrt' ? ['rad', 'ritzel', 'trommel'] : ['trommel', 'ritzel', 'spindel'], r)]].map(([n]) => [n, ...TEILE[n].zahlen.map((Z) => irgend(Z, r))]), dazu: [], steuerung: { bahn: irgend(STEUERUNG.bahn, r), fahrzeit: irgend(STEUERUNG.fahrzeit, r), kp: irgend(STEUERUNG.kp, r), kd: irgend(STEUERUNG.kd, r), ki: 0, vor: 0, bremszeit: 0 } });
/** Alle Arten von Änderungen: Name → Bauplan → neuer Bauplan oder null. Der Name nennt das Teil, nicht die Zahl */
export function aenderungen(r) {
  const L = []; for (const n of Object.keys(TEILE)) { const T = TEILE[n], neu = () => [n, ...T.zahlen.map((Z) => irgend(Z, r))]; if (T.an) { L.push([`+${n}`, (P) => { if (P.dazu.some((x) => x[0] === n)) return null; P.dazu.push(neu()); return P; }], [`-${n}`, (P) => { const i = P.dazu.findIndex((x) => x[0] === n); if (i < 0) return null; P.dazu.splice(i, 1); return P; }]); if (T.zahlen.length) L.push([`~${n}`, (P) => { const x = P.dazu.find((y) => y[0] === n); if (!x) return null; const j = Math.floor(r() * T.zahlen.length); x[j + 1] = nach(T.zahlen[j], x[j + 1], r); return P; }]); } else { L.push([`+${n}`, (P) => { P.strang.splice(Math.floor(r() * (P.strang.length + 1)), 0, neu()); return P; }], [`-${n}`, (P) => { const I = P.strang.map((x, i) => i).filter((i) => P.strang[i][0] === n); if (!I.length) return null; P.strang.splice(irgend(I, r), 1); return P; }], [`=${n}`, (P) => { const I = P.strang.map((x, i) => i).filter((i) => P.strang[i][0] !== n && TEILE[P.strang[i][0]].ein === T.ein && TEILE[P.strang[i][0]].aus === T.aus); if (!I.length) return null; P.strang[irgend(I, r)] = neu(); return P; }]); if (T.zahlen.length) L.push([`~${n}`, (P) => { const I = P.strang.filter((x) => x[0] === n); if (!I.length) return null; const x = irgend(I, r); x[1] = nach(T.zahlen[0], x[1], r); return P; }]); } }
  for (const k of Object.keys(STEUERUNG)) L.push([`Regler ${k}`, (P) => { const Z = STEUERUNG[k], a = P.steuerung[k], b = Z.length < 3 || typeof Z[0] === 'string' ? irgend(Z.filter((x) => x !== a), r) : nach(Z, a, r); if (b === a) return null; P.steuerung[k] = b; return P; }]); return L;
}
/** Wie weit ist der Entwurf vom Auftrag weg? 0: erfüllt. Gemessen in Vielfachen der Toleranz, gedämpft */
export function abstand(A, V, u) { if (u.gut) return 0; const T = A.toleranz, n = V.zeit.length; let s = 0; const i = V.zeit.findIndex((t) => t >= A.hubzeit - 1e-9), l = (x) => Math.log2(1 + x); s += l(Math.max(0, Math.abs(V.hoehe[i] - A.hoehe) / T.hoehe - 1)); let h = 0, v = 0, w = 0, o = 0; for (let j = 0; j < n; j++) { if (j >= i) { h = Math.max(h, Math.abs(V.hoehe[j] - A.hoehe) / T.hoehe - 1); v = Math.max(v, Math.abs(V.tempo[j]) / T.tempo - 1); } w = Math.max(w, Math.abs(V.drehzahl[j]) / 30 - 1); o = Math.max(o, (V.hoehe[j] - A.hoehe) / T.ueber - 1); } s += 0.5 * l(Math.max(0, h)) + 0.5 * l(Math.max(0, v)) + 2 * l(Math.max(0, 4 * w)) + l(Math.max(0, o)); return s + 0.3 * u.gruende.length; }
export const grundwort = (u, V) => { if (u.gut) return 'gut'; const g = u.gruende[0][1], voll = Math.max(...V.moment.map(Math.abs)) > 1.79; return `${g}${voll ? ', Motor am Anschlag' : ''}`; };
const NEU = ['feder', 'treibscheibe', 'rolle', 'schnecke', 'schwungrad'];
export class Baumeisterin {
  /** erfahrung: { 'Grund|Änderung': [versucht, geholfen] } · kasten: 'alt' ohne Feder, Treibscheibe, lose Rolle, Schnecke und Schwungrad */
  constructor({ saat = 1, erfahrung = {}, kasten = 'neu' } = {}) { this.kasten = kasten; this.r = zufall(saat * 7717 + 5); this.erf = erfahrung; this.kosten = { schnell: 0, sonde: 0, pruefung: 0 }; this.buch = []; }
  _waehle(grund, L) { const { r, erf } = this, G = L.map(([n]) => { const [v, h] = erf[`${grund}|${n}`] || [0, 0]; return (h + 0.6) / (v + 6); }), s = G.reduce((a, b) => a + b, 0); let u = r() * s; for (let i = 0; i < L.length; i++) { u -= G[i]; if (u <= 0) return L[i]; } return L.at(-1); }
  _merke(grund, n, besser) { const x = (this.erf[`${grund}|${n}`] ||= [0, 0]); x[0]++; if (besser) x[1]++; }
  /** Rechnet einen Entwurf schnell durch */
  probe(A, P, o = {}) { const r = simuliere(A, P, o), u = beurteile(A, r.V, { dt: o.dt || 0.05 }); this.kosten.schnell += r.schritte / 140; return { P, V: r.V, u, d: abstand(A, r.V, u), grund: grundwort(u, r.V), arbeit: r.zustand.arbeit }; }
  /** Entwirft, bis einer im schnellen Simulator besteht oder das Guthaben (Zahl schneller Läufe) verbraucht ist. test: zusätzliche Bedingung an einen Entwurf */
  entwirf(A, { laeufe = 200, start = null, test = null, meiden = new Set() } = {}) {
    const { r } = this, L = aenderungen(r).filter(([n]) => this.kasten !== 'alt' || !NEU.some((t) => n.endsWith(t))); let x = this.probe(A, start || einfachster(r, A)); this.buch.push({ was: start ? 'Ausgang' : 'einfachster Entwurf', P: x.P, grund: x.grund, d: x.d }); let k = 1, fest = 0; const da = new Set([kennung(x.P)]);
    // test: eigene Prüfwerkzeuge. Sie geben an, wie weit ein Entwurf von ihrer Grenze entfernt ist (0: bestanden); so weisen sie den Weg, statt nur abzulehnen
    const fern = (z) => (!test ? 0 : z.u.gut ? z.fern ?? (z.fern = Number(test(z))) : Infinity);
    while (k < laeufe) {
      if (x.u.gut && !meiden.has(kennung(x.P)) && fern(x) === 0) return { ...x, laeufe: k }; const g = x.u.gut ? 'eigener Test' : x.grund, [n, f] = this._waehle(g, L); let P = f(kopie(x.P)); if (!P) continue; if (r() < 0.25) { const [, f2] = this._waehle(g, L); P = f2(P) || P; } if (pruefeBauplan(P, A)) { fest++; if (fest > 4000) break; continue; } const s = kennung(P); if (da.has(s)) { fest++; if (fest > 4000) break; continue; } da.add(s); const y = this.probe(A, P); k++;
      let besser; if (x.u.gut) { besser = y.u.gut && (fern(y) < fern(x) * 0.98 || (!test && !meiden.has(s)) || (fern(x) === 0 && meiden.has(kennung(x.P)))); } else besser = y.d < x.d - 0.05; this._merke(g, n, besser); if (besser || (!x.u.gut && y.d <= x.d * 1.02) || (!test && r() < 0.02) || (x.u.gut && y.u.gut && fern(y) <= fern(x) * 1.05 && r() < 0.3)) { if (besser) this.buch.push({ was: n, P, grund: y.grund, d: y.d, fern: y.fern }); x = y; fest = 0; }
    }
    return x.u.gut && fern(x) === 0 && !meiden.has(kennung(x.P)) ? { ...x, laeufe: k } : { ...x, laeufe: k, offen: true };
  }
}
export { kennwerte };
