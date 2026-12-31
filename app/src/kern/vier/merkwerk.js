// Merkwerke: kleine Gedächtnisse, die nicht in der angeborenen Liste stehen (../drei/merker.js), sondern gefunden, gebaut, verschickt und widerlegt werden.
//
// Ein Werkzeug hat n Zustände (2 … 16) und Rollen. Eine Rolle ist ein Ereignis ohne Nummer: Ihre Wirkung ist eine kleine Tafel „war es so, dann ist es jetzt so“. „sonst“ wirkt, wenn keine Rolle im Spiel war (so läuft
// eine Uhr). Welche Tat oder welches Zeichen eine Rolle spielt, weiß das Werkzeug nicht. Das muss jede Welt für sich herausfinden: Sie legt das Werkzeug an ihren eigenen Verlauf an und sieht nach, was es trennt.
//
//   Werkzeug  { n, s0, R: [[…n]], sonst: […n] | null, name }      reine Daten
//   Besetzung [Ereignis je Rolle]                                  0 … k−1 Taten, k … k+q−1 Zeichen
//   Merkwerk  Werkzeug + Besetzung, übersetzt in eine Tafel über (Tat, Zeichen, Zustand)

import { NIE } from '../drei/merker.js';
import { alsTafel } from './strom.js';

export const MW = 6, HOECHST = 16;
const ganz = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
/** Prüft ein Werkzeug von außen, bevor es irgendwo benutzt wird. @returns {string|null} Grund der Ablehnung */
export function pruefeWerkzeug(w) {
  if (!w || typeof w !== 'object' || !ganz(w.n, 2, HOECHST) || !ganz(w.s0, 0, w.n - 1) || !Array.isArray(w.R) || w.R.length < 1 || w.R.length > 6) return 'Form'; const gut = (m) => Array.isArray(m) && m.length === w.n && m.every((x) => ganz(x, 0, w.n - 1));
  return w.R.every(gut) && (w.sonst === null || w.sonst === undefined || gut(w.sonst)) ? null : 'Tafel';
}
/** Übersetzt Werkzeug und Besetzung in eine Tafel: nächster Zustand = tab[(Tat · q + Zeichen) · n + Zustand] */
export function uebersetze(w, B, k, q) {
  const { n, R, sonst } = w, tab = new Uint8Array(k * q * n), rt = new Int8Array(k).fill(-1), rz = new Int8Array(q).fill(-1); B.forEach((e, r) => { if (e < k) rt[e] = r; else rz[e - k] = r; });
  for (let a = 0; a < k; a++) for (let o = 0; o < q; o++) for (let s = 0; s < n; s++) { let t = s; if (rt[a] >= 0) t = R[rt[a]][t]; if (rz[o] >= 0) t = R[rz[o]][t]; if (rt[a] < 0 && rz[o] < 0 && sonst) t = sonst[t]; tab[(a * q + o) * n + s] = t; } return tab;
}
/** Hängt die Tafel vom Zeichen ab? Dann muss man das Zeichen kennen, um weiterzurechnen */
export function brauchtZeichen(tab, k, q, n) { for (let a = 0; a < k; a++) for (let o = 1; o < q; o++) for (let s = 0; s < n; s++) if (tab[(a * q + o) * n + s] !== tab[a * q * n + s]) return true; return false; }
/** Rollen für Versuchspläne: Z die Tat, die es am weitesten bewegt, m wie oft bis zum Ende ihres Wegs, R eine Tat, die danach am meisten zurücknimmt */
export function triebwerk(tab, k, q, n, s0) {
  let Z = -1, m = 0; const T = (a, s) => tab[a * q * n + s]; for (let a = 0; a < k; a++) { const da = new Uint8Array(n); let s = s0, c = 0; while (!da[s]) { da[s] = 1; const t = T(a, s); if (t === s) break; s = t; c++; } if (c > m) { m = c; Z = a; } }
  let R = -1, b = 0; if (Z >= 0) for (let a = 0; a < k; a++) { if (a === Z) continue; let c = 0; for (let s = 0; s < n; s++) if (T(a, s) !== s) c++; if (c > b) { b = c; R = a; } } return { Z, R, m: Math.max(1, Math.min(8, m)) };
}
/** Macht aus { w, B } oder { x } die Form, mit der eine Lernerin rechnet: Tafel über (Tat, Zeichen, innere Lage), dazu der sichtbare Wert je Lage */
const MERK = new Map();
export function werkform(d, k, q, preis = 0) {
  const s = `${k}.${q}.${d.x ? JSON.stringify(d.x) : JSON.stringify([d.w.n, d.w.s0, d.w.R, d.w.sonst, d.B])}`; let g = MERK.get(s); if (!g) { if (d.x) { const t = alsTafel(d.x, k, q); if (!t) return null; g = { tab: t.tab, n: t.n, s0: t.s0, aus: t.aus.every((v, i) => v === i) ? null : t.aus, c: t.werte }; } else g = { tab: uebersetze(d.w, d.B, k, q), n: d.w.n, s0: d.w.s0, aus: null, c: d.w.n }; g.zeichen = brauchtZeichen(g.tab, k, q, g.n); g.trieb = triebwerk(g.tab, k, q, g.n, g.s0); if (MERK.size > 4000) MERK.clear(); MERK.set(s, g); }
  return { art: MW, x: NIE, y: NIE, ...g, preis, von: d.x ? { x: d.x } : { w: d.w, B: d.B } };
}
