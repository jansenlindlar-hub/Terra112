// Dieselben kleinen offenen Verläufe für alle Zweige, einmal für immer festgelegt. Sie enthalten keine Welt und keine Lösung, nur Tasten und Zeichen in zufälliger Folge.
//
// Acht Läufe zu zwölf Schritten. Zu jedem gehören Abwandlungen, die sich an genau einer Stelle unterscheiden: eine andere Tat, ein anderes Zeichen, zwei Nachbarn vertauscht. Alles hintereinander in einem Verlauf,
// damit eine Fähigkeit in einem Zug zeigt, wie sie auf kleine Störungen antwortet.
const wurf = (s) => () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) >>> 8) / 0x7fffff, LANG = 12, r = wurf(71), A = [], O = [], F = [], LAEUFE = [];
const dazu = (a, o) => { const von = A.length; a.forEach((x, i) => { A.push(x); O.push(o[i]); F.push(i ? 0 : 1); }); return von; };
for (let i = 0; i < 8; i++) { const a = [], o = []; for (let t = 0; t < LANG; t++) { a.push(t && r() < 0.35 ? a[t - 1] : Math.floor(r() * 4)); o.push(Math.floor(r() * 3)); } const L = { von: dazu(a, o), a, tat: [], zeichen: [], tausch: [] }; for (const t of [0, 3, 6]) { const b = a.slice(); b[t] = (b[t] + 1) % 4; L.tat.push([t, dazu(b, o)]); const p = o.slice(); p[t] = (p[t] + 1) % 3; L.zeichen.push([t, dazu(a, p)]); let u = t; while (u < 9 && a[u] === a[u + 1]) u++; if (a[u] !== a[u + 1]) { const c = a.slice(); [c[u], c[u + 1]] = [c[u + 1], c[u]]; L.tausch.push([u + 1, dazu(c, o)]); } } LAEUFE.push(L); }
export const PROBE = Object.freeze({ k: 4, q: 3, T: A.length, A: Uint8Array.from(A), O: Uint8Array.from(O), F: Uint8Array.from(F), lang: LANG, laeufe: LAEUFE });
