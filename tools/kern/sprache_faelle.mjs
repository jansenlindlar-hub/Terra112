// Dritter Praxistest: das Gespräch. Jemand schreibt ein Wort, das niemand kennt. Vertippt – oder ein richtiges Wort, das hier nur fehlt?
//
// Vertipper: bekannte Wörter mit einem oder zwei Fehlern (vertauscht, vergessen, doppelt, daneben gegriffen), gewürfelt, nicht von echten Spielern.
// Richtige Wörter: deutsche Hauptwörter aus dem Wortschatz des Erfinders (assets/library/wortschatz.json), die das Gespräch nicht kennt.
import fs from 'node:fs';
import { TIPPGRENZE, aehnlichstes, bekannt, fremd, glatt, wortliste } from '../../app/src/features/genesis/gespraech_muster.js';
import { zufall } from '../../app/src/kern/sprache.js';

const NACHBAR = { q: 'wa', w: 'qes', e: 'wrd', r: 'etf', t: 'rzg', z: 'tuh', u: 'zij', i: 'uok', o: 'ipl', p: 'o', a: 'qsy', s: 'awdx', d: 'sefc', f: 'drgv', g: 'fthb', h: 'gzjn', j: 'hukm', k: 'jil', l: 'ko', y: 'asx', x: 'ysdc', c: 'xdfv', v: 'cfgb', b: 'vghn', n: 'bhjm', m: 'njk' };
export function vertippe(w, r) { const i = Math.floor(r() * w.length), a = r(); if (a < 0.28 && i < w.length - 1) return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2); if (a < 0.52) return w.slice(0, i) + w.slice(i + 1); if (a < 0.72) return w.slice(0, i) + w[i] + w.slice(i); const N = NACHBAR[w[i]] || 'e', c = N[Math.floor(r() * N.length)]; return a < 0.92 ? w.slice(0, i) + c + w.slice(i + 1) : w.slice(0, i) + c + w.slice(i); }
let H = null;
/** Richtige Hauptwörter, die das Gespräch nicht kennt */
export function hauptwoerter() { if (H) return H; const J = JSON.parse(fs.readFileSync(new URL('../../app/assets/library/wortschatz.json', import.meta.url))); const S = new Set(); for (const L of Object.values(J.de || {})) for (const w of L.split(' ')) { const g = glatt(w); if (g.length >= 4 && /^[a-z]+$/.test(g) && !bekannt(g, 'de') && !fremd(g)) S.add(g); } return (H = [...S].sort()); }
/**
 * Posten: unbekannte Wörter mit ihrem ähnlichsten bekannten Wort. aufwand: Schaden, wenn man sie für vertippt hält und es nicht stimmt;
 * verlust: 1, wenn man einen richtig erkannten Vertipper liegen lässt
 */
export function woerterfaelle(saat, { vertippt = 700, richtig = 700 } = {}) {
  const r = zufall(saat * 977 + 3), W = wortliste('de'), N = hauptwoerter(), P = [[], [], [], [], []], A = [], V = [], S = [], F = [], nimm = (w, soll) => { const q = aehnlichstes(w, 'de'); if (!q) return; const gut = soll !== null && (q.wort === soll || q.wort.slice(0, 4) === soll.slice(0, 4) && Math.abs(q.wort.length - soll.length) < 3); q.merkmale.forEach((v, i) => P[i].push(v)); A.push(gut ? 0 : 1); V.push(gut ? 1 : 0); S.push(q.abstand < TIPPGRENZE(w) ? 1 : 0); F.push([w, soll, q.wort]); };
  for (let i = 0; i < vertippt * 3 && F.length < vertippt; i++) { const w = W[Math.floor(r() * W.length)]; let t = vertippe(w, r); if (w.length > 7 && r() < 0.3) t = vertippe(t, r); if (t !== w && t.length >= 4 && !bekannt(t, 'de')) nimm(t, w); } const n0 = F.length; for (let i = 0; i < richtig * 3 && F.length < n0 + richtig; i++) nimm(N[Math.floor(r() * N.length)], null);
  const alt = { erkannt: 0, verdreht: 0, moeglich: V.reduce((a, b) => a + b, 0) }; for (let i = 0; i < S.length; i++) if (S[i]) { if (V[i]) alt.erkannt++; else alt.verdreht++; } return { posten: P, aufwand: A, verlust: V, grenze: alt.moeglich - alt.erkannt, bisher: S, alt, F };
}
export const zaehle = (F, f) => { const o = { erkannt: 0, verdreht: 0, moeglich: F.alt.moeglich, falscheMoeglich: F.aufwand.reduce((a, b) => a + b, 0) }; F.aufwand.forEach((_, i) => { if (f(F.posten.map((p) => p[i]))) { if (F.verlust[i]) o.erkannt++; else o.verdreht++; } }); return o; };
