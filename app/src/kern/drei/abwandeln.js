// Kleine Änderungen an einem Verfahren. Reine Technik: Hier steht nicht, was gut ist, nur, was ein Nachbar ist.
//
// Jede Änderung ist eine einzige lesbare Zeile: ein Muster dazu, eines weg, eines leicht anders, die Bewertung an einer Stelle anders, eine Verzweigung, eine andere Art auszuführen.

import { zufallsMuster } from './rueckschau.js';
import { GRENZEN, MALE, MERKMALE, NUR_LAGE, ROLLEN, pruefeMuster, pruefeP } from './verfahren.js';

const w = (r, L) => L[Math.floor(r() * L.length)], ZAHL = [0.02, 0.1, 0.25, 0.5, 1, 2, 3, 4, 6, 8], OP2 = ['plus', 'plus', 'plus', 'minus', 'mal', 'mal', 'durch', 'gross2', 'klein2'];
const blatt = (r, lage) => { if (r() < 0.25) return w(r, ZAHL); let i; do i = Math.floor(r() * MERKMALE.length); while (lage && !NUR_LAGE.has(i)); return `x${i}`; };
/** Ein zufälliger Ausdruck. lage: nur Merkmale, die vor jedem Plan feststehen */
export function zufallsAusdruck(r, tief = 2, lage = false) { return tief <= 0 || r() < 0.3 ? blatt(r, lage) : [w(r, OP2), zufallsAusdruck(r, tief - 1, lage), zufallsAusdruck(r, tief - 1, lage)]; }
const stellen = (t, weg = [], L = []) => { L.push(weg); if (Array.isArray(t)) for (let i = 1; i < t.length; i++) stellen(t[i], [...weg, i], L); return L; }, hol = (t, p) => p.reduce((x, i) => x[i], t), setz = (t, p, n) => { if (!p.length) return n; const k = t.slice(); k[p[0]] = setz(t[p[0]], p.slice(1), n); return k; };
export function wandleAusdruck(t, r, lage = false) { const p = w(r, stellen(t)), a = hol(t, p), u = r(); if (typeof a === 'number' && u < 0.6) return setz(t, p, Number((a * w(r, [0.5, 0.7, 1.5, 2, 3])).toPrecision(2))); if (Array.isArray(a) && u < 0.3) return setz(t, p, a[1 + Math.floor(r() * (a.length - 1))]); if (Array.isArray(a) && u < 0.55) return setz(t, p, [w(r, OP2), ...a.slice(1)]); if (u < 0.8) return setz(t, p, [w(r, OP2), a, blatt(r, lage)]); return setz(t, p, zufallsAusdruck(r, 1, lage)); }
export function wandleMuster(M, r) { for (let v = 0; v < 20; v++) { const N = M.map((x) => x.slice()), i = Math.floor(r() * N.length), u = r(); if (u < 0.25 && N.length > 1) N.splice(i, 1); else if (u < 0.5 && N.length < GRENZEN.folge) N.splice(Math.floor(r() * (N.length + 1)), 0, [w(r, ROLLEN), 1]); else if (u < 0.75) N[i][0] = w(r, ROLLEN); else N[i][1] = w(r, MALE); for (const x of N) if (x[0] === 'F' || x[0] === 'Q') x[1] = 1; if (!pruefeMuster(N) && N.at(-1)[0] !== 'F' && JSON.stringify(N) !== JSON.stringify(M)) return N; } return zufallsMuster(r); }

/** Ein Nachbar von P. muster: Vorschläge, aus denen neue Muster bevorzugt kommen · bewertungen: dasselbe für Ausdrücke. @returns {{ P, wie }} geprüft */
export function nachbar(P, r, { muster = [], bewertungen = [], nummer = 0 } = {}) {
  for (let versuch = 0; versuch < 60; versuch++) {
    const S = JSON.parse(JSON.stringify(P.schritte)), u = r(), iM = S.map((s, i) => (s[0] === 'sammle' ? i : -1)).filter((i) => i >= 0), alleB = []; const such = (L) => L.forEach((s) => { if (s[0] === 'bewerte') alleB.push(s); if (s[0] === 'wenn') { such(s[2]); such(s[3]); } }); such(S); let wie; let V = P.verdacht;
    if (u < 0.24) { const M = muster.length && r() < 0.7 ? w(r, muster) : zufallsMuster(r); S.splice(iM.length, 0, ['sammle', M]); wie = 'Muster dazu'; } else if (u < 0.36 && iM.length > 1) { S.splice(w(r, iM), 1); wie = 'Muster weg'; } else if (u < 0.5 && iM.length) { const i = w(r, iM); S[i] = ['sammle', wandleMuster(S[i][1], r)]; wie = 'Muster anders'; }
    else if (u < 0.6 && bewertungen.length && alleB.length) { w(r, alleB)[1] = w(r, bewertungen); wie = 'Bewertung aus Belegen'; } else if (u < 0.82 && alleB.length) { const b = w(r, alleB); b[1] = wandleAusdruck(b[1], r); wie = 'Bewertung anders'; }
    else if (u < 0.9) { const i = S.findIndex((s) => s[0] === 'bewerte'); if (i >= 0) { S[i] = ['wenn', ['minus', w(r, [...NUR_LAGE].map((x) => `x${x}`)), w(r, [0.01, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 0.9])], [S[i]], [['bewerte', wandleAusdruck(S[i][1], r)]]]; wie = 'Verzweigung dazu'; } else { const j = S.findIndex((s) => s[0] === 'wenn'); if (j < 0) continue; if (r() < 0.5) { S[j] = w(r, [S[j][2], S[j][3]])[0]; wie = 'Verzweigung weg'; } else { S[j][1] = wandleAusdruck(S[j][1], r, true); wie = 'Bedingung anders'; } } }
    else if (u < 0.915) { // Kindwelten bei der einzelnen Entscheidung: dazu, weg oder anders, meist nur unter einer Bedingung
      const i = S.findIndex((s) => s[0] === 'gründe' || (s[0] === 'wenn' && s[2][0]?.[0] === 'gründe')); if (i >= 0) { S.splice(i, 1); wie = 'Kindwelten weg'; } else { const G = ['gründe', { plaene: 2, welten: w(r, [2, 3]), dauer: w(r, [6, 10]), wahrheit: w(r, ['streit', 'zweifel', 'beides']), ...(r() < 0.3 ? { anteil: 'reich' } : {}) }], j = S.findIndex((s) => s[0] === 'tu'); S.splice(j, 0, r() < 0.8 ? ['wenn', ['minus', w(r, ['x11', 'x12', 'x7', 'x8']), w(r, [0.05, 0.2, 0.5])], [G], []] : G); wie = 'Kindwelten dazu'; } }
    else if (u < 0.95) { const i = S.findIndex((s) => s[0] === 'tu'); S[i] = ['tu', w(r, ['ganz', 'überraschung', 'schritt'])]; wie = 'anders ausführen'; } else { V = P.verdacht.slice(); const i = Math.floor(r() * V.length); V[i] = Number(Math.max(0.1, Math.min(16, V[i] * w(r, [0.25, 0.5, 2, 4]))).toFixed(2)); wie = 'ein Zweifel anders'; }
    const N = { name: `P${nummer}`, mutter: P.name, verdacht: V, schritte: S }; if (S.filter((s) => s[0] === 'sammle').length > GRENZEN.muster || pruefeP(N) || JSON.stringify([S, V]) === JSON.stringify([P.schritte, P.verdacht])) continue; return { P: N, wie };
  } return { P, wie: 'nichts' };
}
