// Verfahren umbauen: Wie GENESIS ihre Art zu forschen verändert, und wie sie lernt, welche Veränderung sich zu versuchen lohnt.
//
//   VERFAHREN    eine Liste von Regeln „wenn das gilt, tu das“ (forscher.js). Damit untersucht sie ein Gerät
//   ABWANDLUNG   eine kleine Änderung daran: eine Regel dazu, eine weg, zwei vertauscht, eine Bedingung, ein Bauplan für Fragen, ein Anteil
//   VORSCHLAG    ein Ausdruck, der unter mehreren möglichen Abwandlungen die aussichtsreichste nennt. Er sieht, woran es zuletzt gefehlt hat, und was für eine Änderung
//                das wäre. In GENESIS I war das von Hand festgelegt; hier entsteht er aus dem Verlauf ihrer eigenen Versuche
//
// Ein Verfahren und ein Vorschlag sehen nur Zählerstände und Anteile. Geräte, Lösungen und Aufgaben kommen darin nicht vor; nurVerfahren() prüft das.

import { zufall } from './sprache.js';
import { EXPERTEN, GRIFFE, LAGE, QUELLEN, URVERFAHREN, lesbarerPlan, verfahrensMaengel } from './forscher.js';
import { TEILE } from './merksuche.js';
import { funktion } from './merkwerk.js';

const wahl = (r, L) => L[Math.floor(r() * L.length)], kopie = (x) => JSON.parse(JSON.stringify(x));
const GRENZE = [[1, 2], [0, 1, 2, 3, 4, 5, 6, 7], [0.2, 0.4, 0.6, 0.8], [1, 2, 3], [0, 1, 2, 3], [2, 4, 6, 8], [0.3, 0.5, 0.7, 0.9], [0.6, 0.8, 1, 1.3, 1.7], [0, 0.5, 1, 2, 3]];
/** Ein einfacher Vergleich über der Lage: „mehr als 3 Fragen übrig“ */
const vergleich = (r) => { const i = Math.floor(r() * GRENZE.length), g = wahl(r, GRENZE[i]); return r() < 0.5 ? ['kleiner', `x${i}`, g] : ['kleiner', g, `x${i}`]; };
const bedingung = (r) => { const u = r(); return u < 0.1 ? 1 : u < 0.65 ? vergleich(r) : ['und', vergleich(r), vergleich(r)]; };
export const bauplan = (r, tief = 0) => (tief >= 3 || r() < (tief ? 0.45 : 0.25) ? wahl(r, QUELLEN) : [wahl(r, GRIFFE), bauplan(r, tief + 1)]);
const zug = (r) => { const u = r(); return u < 0.62 ? ['frage', bauplan(r)] : u < 0.9 ? sucheMit(r) : u < 0.96 ? ['antworte'] : ['offen']; };
const sucheMit = (r) => { const a = wahl(r, [0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1]), e = r() < 0.5 ? 'breit' : wahl(r, Object.keys(EXPERTEN)); return e === 'breit' ? ['suche', a] : ['suche', a, e]; };
/** Arten von Abwandlungen und worauf sie zielen: Fragen, Suchen, Urteilen, Aufbau */
export const ARTEN_AB = ['Regel dazu', 'Regel weg', 'vertauscht', 'Bedingung', 'Bauplan', 'Anteil', 'Suchplan', 'Experte', 'gekreuzt', 'Erinnerung', 'aus dem Vorrat'], ZIEL = { frage: 0, suche: 1, antworte: 2, offen: 2 };

/** Welche Teile ihrer Erfahrung sie beim Suchen benutzt: Begriffe zuerst, gelernte Preise, gelernte Vorliebe; glatt: wie leicht sie dem Seltenen noch eine Chance gibt */
export const ERINNERUNG = { begriffe: 1, preise: 1, vorliebe: 1, glatt: 0.5 };
/** Was ein Forscher mit diesem Verfahren von diesem Wissen bekommt */
export const wissenFuer = (P, W, ke) => ({ ...(W ? W.fuerSuche(ke, { ...ERINNERUNG, ...(P.erinnerung || {}) }) : {}), ...(P.teil ? { teil: P.teil } : {}) });
/** Eine Abwandlung. @returns {{ P, art, ziel: 0 Fragen · 1 Suchen · 2 Urteilen · 3 Aufbau, was }|null} */
export function abwandlung(P, r, archiv = []) {
  const N = kopie(P), R = N.regeln, i = Math.floor(r() * R.length), z = R[i][1], art = wahl(r, ARTEN_AB); let ziel = ZIEL[z[0]] ?? 3, was = '';
  switch (art) {
    case 'Regel dazu': { if (R.length >= 12) return null; const q = [bedingung(r), zug(r)], j = Math.floor(r() * R.length); R.splice(j, 0, q); ziel = ZIEL[q[1][0]]; was = nenneRegel(q); break; }
    case 'Regel weg': if (R.length < 4) return null; was = nenneRegel(R[i]); R.splice(i, 1); break;
    case 'vertauscht': { const j = Math.floor(r() * (R.length - 1)); [R[j], R[j + 1]] = [R[j + 1], R[j]]; ziel = 3; was = `${j + 1} und ${j + 2}`; break; }
    case 'Bedingung': { const alt = JSON.stringify(R[i][0]), u = r(); R[i][0] = u < 0.4 ? bedingung(r) : u < 0.7 ? verstelle(R[i][0], r) : u < 0.85 ? ['und', R[i][0], vergleich(r)] : Array.isArray(R[i][0]) && ['und', 'oder'].includes(R[i][0][0]) ? R[i][0][1 + Math.floor(r() * 2)] : vergleich(r); if (JSON.stringify(R[i][0]) === alt) return null; was = `Regel ${i + 1}: ${nenneRegel(R[i])}`; break; }
    case 'Bauplan': { const L = R.filter((q) => q[1][0] === 'frage'); if (!L.length) return null; const q = wahl(r, L), alt = q[1][1]; q[1][1] = r() < 0.6 ? bauplan(r) : [wahl(r, GRIFFE), alt]; if (JSON.stringify(alt) === JSON.stringify(q[1][1])) return null; ziel = 0; was = `${lesbarerPlan(alt)} → ${lesbarerPlan(q[1][1])}`; break; }
    case 'Anteil': { const L = R.filter((q) => q[1][0] === 'suche'); if (!L.length) return null; const q = wahl(r, L), alt = q[1][1]; q[1][1] = Number(Math.min(1, Math.max(0.05, alt * wahl(r, [0.5, 0.7, 1.4, 2]))).toFixed(2)); if (q[1][1] === alt) return null; ziel = 1; was = `${alt} → ${q[1][1]}`; break; }
    case 'Suchplan': { const T = { ...TEILE, ...(N.teil || {}) }, k = wahl(r, Object.keys(TEILE)), alt = T[k]; T[k] = Number(Math.min(0.8, Math.max(0.01, alt * wahl(r, [0.4, 0.65, 1.5, 2.4]))).toFixed(3)); N.teil = T; ziel = 1; was = `${k}: ${alt} → ${T[k]}`; break; }
    case 'Experte': { const L = R.filter((q) => q[1][0] === 'suche'); if (!L.length) return null; const q = wahl(r, L), alt = q[1][2] || 'breit', e = wahl(r, Object.keys(EXPERTEN)); if (e === alt) return null; q[1] = e === 'breit' ? ['suche', q[1][1]] : ['suche', q[1][1], e]; ziel = 1; was = `${alt} → ${e}`; break; }
    case 'gekreuzt': { if (!archiv.length) return null; const Q = kopie(wahl(r, archiv)).regeln, q = wahl(r, Q); if (R.some((x) => JSON.stringify(x) === JSON.stringify(q)) || R.length >= 12) return null; const j = Math.floor(r() * R.length); if (r() < 0.5) R[i] = q; else R.splice(j, 0, q); ziel = ZIEL[q[1][0]]; was = nenneRegel(q); break; }
    case 'aus dem Vorrat': { if (!archiv.length) return null; const Q = kopie(wahl(r, archiv)); if (JSON.stringify(Q.regeln) === JSON.stringify(P.regeln)) return null; Q.v = (P.v || 1) + 1; return nurVerfahren(Q).length ? null : { P: Q, art, ziel: 3, was: `ein früheres oder verworfenes Verfahren mit ${Q.regeln.length} Regeln` }; }
    case 'Erinnerung': { const E = { ...ERINNERUNG, ...(N.erinnerung || {}) }, k = wahl(r, Object.keys(ERINNERUNG)), alt = E[k]; E[k] = k === 'glatt' ? wahl(r, [0.1, 0.25, 0.5, 1, 2, 5]) : 1 - alt; if (E[k] === alt) return null; N.erinnerung = E; ziel = 1; was = `${k}: ${alt} → ${E[k]}`; break; }
    default: return null;
  } N.v = (P.v || 1) + 1; return nurVerfahren(N).length ? null : { P: N, art, ziel, was };
}
const verstelle = (t, r) => { if (typeof t === 'number') return Number((t + wahl(r, [-1, 1]) * (Number.isInteger(t) ? 1 : 0.2)).toFixed(2)); if (!Array.isArray(t)) return t; const j = 1 + Math.floor(r() * (t.length - 1)), n = t.slice(); if (t[0] === 'kleiner') { const k = typeof t[1] === 'number' ? 1 : 2; n[k] = typeof t[k] === 'number' ? verstelle(t[k], r) : t[k]; } else n[j] = verstelle(t[j], r); return n; };
const nenneBed = (t) => { const L = ['Erklärungen', 'Fragen', 'Budget', 'bestanden', 'Neues', 'Schritte', 'Vorsprung', 'Größe/Wert', 'Reichweite'], g = (q) => (typeof q === 'number' ? String(q).replace('.', ',') : typeof q === 'string' ? L[Number(q[1])] : q[0] === 'kleiner' ? `${g(q[1])} < ${g(q[2])}` : q[0] === 'nicht' ? `nicht (${g(q[1])})` : `${g(q[1])} ${q[0]} ${g(q[2])}`); return g(t); };
export const nenneRegel = ([b, z]) => `${b === 1 ? 'immer' : nenneBed(b)} → ${z[0] === 'frage' ? `frage ${lesbarerPlan(z[1])}` : z.join(' ')}`;
export const nenneVerfahren = (P) => P.regeln.map((q, i) => `${i + 1}. ${nenneRegel(q)}`).join('\n');

/** Steckt hier wirklich nur ein Verfahren drin? @returns {string[]} Beanstandungen */
export function nurVerfahren(P) { const F = verfahrensMaengel(P); for (const k of Object.keys(P)) if (!['v', 'regeln', 'teil', 'erinnerung'].includes(k)) F.push(`fremdes Feld ${k}`); if (P.erinnerung) for (const [k, v] of Object.entries(P.erinnerung)) if (!(k in ERINNERUNG) || !(typeof v === 'number' && v >= 0 && v <= 10)) F.push(`Erinnerung ${k}`); if (P.teil) for (const [k, v] of Object.entries(P.teil)) if (!(k in TEILE) || !(v > 0 && v <= 1)) F.push(`Suchplan ${k}`); return F; }

// ───────────────────────────────────────────────────────────────────── Vorschlagen ──
/** Was ein Vorschlag sieht: woran es zuletzt gefehlt hat und was für eine Änderung das wäre. Erst der Verlust, dann die Änderung */
export const SICHT = ['ohne Erklärung', 'falsch', 'offen trotz Erklärung', 'zielt auf Fragen', 'zielt aufs Suchen', 'zielt aufs Urteil', 'bisheriger Ertrag dieser Art', 'wie oft versucht'];
export class Buch { // Was sie über ihre eigenen Änderungen weiß
  constructor(z = null) { this.K = z?.K || {}; this.n = z?.n || 0; }
  trage(a, d) { const k = a.art, c = (this.K[k] ||= [0, 0]); c[0] += d; c[1]++; this.n++; }
  sicht(verlust, a) { const c = this.K[a.art] || [0, 0]; return [verlust.ratlos, verlust.falsch, verlust.offen, a.ziel === 0 ? 1 : 0, a.ziel === 1 ? 1 : 0, a.ziel === 2 ? 1 : 0, 10 * c[0] / (c[1] + 2), c[1] / (this.n + 1)]; }
  zustand() { return { K: kopie(this.K), n: this.n }; }
}
/** Mehrere verschiedene Abwandlungen und, wenn es einen gelernten Vorschlag gibt, in seiner Reihenfolge */
export function vorschlaege(P, r, { zahl = 4, auswahl = 16, regel = null, buch = new Buch(), verlust = { ratlos: 0, falsch: 0, offen: 0 }, archiv = [], schon = new Set() } = {}) {
  const L = []; for (let i = 0; i < 400 && L.length < (regel ? auswahl : zahl); i++) { const a = abwandlung(P, r, archiv); if (!a) continue; const k = JSON.stringify(a.P); if (schon.has(k)) continue; schon.add(k); a.x = buch.sicht(verlust, a); L.push(a); } if (!regel) return L; const f = funktion(regel); for (const a of L) { const w = f(a.x); a.w = Number.isFinite(w) ? w : -1e9; } return L.sort((a, b) => b.w - a.w).slice(0, zahl);
}
export { LAGE, URVERFAHREN, zufall };
