// Gibt es eine andere Regel, die alles bisher Gesehene ebenso gut erklärt? Statt darauf zu vertrauen, dass ihre eigenen Vermutungen vollständig sind, sucht GENESIS gezielt nach Gegenkandidaten.
// Findet sie welche, ist die Folge, bei der sie sich widersprechen, die nächste Vorführung. Findet sie bei vollständiger Suche keinen, ist bewiesen: Unter allen Regeln mit höchstens n Lagen passt nur diese.
// Die Suche ist vollständig, weil jede Handlung ihre eigene Rolle hat und jeder Übergang offen bleibt, bis eine Beobachtung ihn verlangt. Neue Lagen bekommen der Reihe nach ihre Nummer, deshalb kommt jede Maschine nur einmal vor.
import { kleinst, unterschied } from './geraet9.js';
/** Alle Maschinen mit höchstens n Lagen durchgehen, die runden erklären. beiFund(D, Y, benutzt) sagt mit true: genug. Gibt zurück, ob wirklich alle durchgesehen wurden */
function durchgehe(runden, k, n, konto, beiFund, grenze) {
  const D = new Int8Array(n * k).fill(-1), Y = new Array(n).fill(null), K = konto.teil(Math.min(grenze, konto.rest)), L = [...runden].sort((a, b) => b.tat.length - a.tat.length); let benutzt = 1, arbeit = 0; const spar = () => { if (++arbeit >= 64) { K.zahle(arbeit, 'rivalen'); arbeit = 0; } }, pruefe = (z, d) => { if (d === null || d === undefined) return 2; if (Y[z] === null) { Y[z] = d; return 1; } return Y[z] === d ? 2 : 0; };
  const geh = (i, j, z) => { for (;;) { if (i === L.length) return beiFund(D, Y, benutzt); const R = L[i]; if (j === R.tat.length) { i++; j = 0; z = 0; continue; } spar(); const o = z * k + R.tat[j], t = D[o]; if (t < 0) { const alt = benutzt, bis = Math.min(n, benutzt + 1); for (let t2 = 0; t2 < bis; t2++) { const g = pruefe(t2, R.d[j + 1]); if (!g) continue; D[o] = t2; benutzt = Math.max(alt, t2 + 1); if (geh(i, j + 1, t2)) return true; if (g === 1) Y[t2] = null; benutzt = alt; } D[o] = -1; return false; } const g = pruefe(t, R.d[j + 1]); if (!g) return false; if (g === 1) { if (geh(i, j + 1, t)) return true; Y[t] = null; return false; } z = t; j++; } };
  try { const s = L.find((r) => r.d[0] !== null && r.d[0] !== undefined); Y[0] = s ? s.d[0] : null; const satt = geh(0, 0, 0); K.zahle(arbeit, 'rivalen'); return { voll: !satt, leer: false }; } catch (x) { if (!x.leer) throw x; return { voll: false, leer: true }; }
}
const fertige = (k, D, Y, m) => ({ k, D: Array.from({ length: m }, (_, z) => Array.from({ length: k }, (_, x) => (D[z * k + x] < 0 ? z : D[z * k + x]))), Y: Y.slice(0, m).map((y) => y ?? 0) });
/** Gegenkandidaten zu M mit höchstens n Lagen. { rivalen, vollstaendig }: vollständig und leer heißt bewiesen einzig */
export function rivalen(runden, M, n, konto, { hoechstens = 6, grenze = 400000 } = {}) {
  const k = M.k, O = [], nimm = (N) => { if (unterschied(M, N) === null || O.some((q) => unterschied(q, N) === null)) return false; O.push(N); return O.length >= hoechstens; };
  const r = durchgehe(runden, k, n, konto, (D, Y, m) => {
    /* Ein nie gesehener Übergang ist für sich schon ein Gegenkandidat: Dort könnte es anders weitergehen */
    const paare = new Set(['0|0']), P = [[0, 0]]; for (const [a, b] of P) for (let x = 0; x < k; x++) { const t = D[a * k + x], u = M.D[b][x]; if (t < 0) { for (let q = 0; q < m; q++) { D[a * k + x] = q; const N = fertige(k, D, Y, m); D[a * k + x] = -1; if (unterschied(M, N) !== null) { if (nimm(N)) return true; break; } } continue; } const s = `${t}|${u}`; if (!paare.has(s)) { paare.add(s); P.push([t, u]); } }
    return nimm(fertige(k, D, Y, m));
  }, grenze); return { rivalen: O, vollstaendig: r.voll, leer: r.leer };
}
/** Die kleinste Zahl von Lagen, mit der sich alles erklären lässt, und ob es damit nur eine einzige Regel gibt. n null: Vorrat zu klein oder mehr als bis Lagen nötig */
export function kleinsteZahl(runden, k, konto, { bis = 6, grenze = 400000, ab = 1 } = {}) { for (let n = ab; n <= bis; n++) { let M = null; const r = durchgehe(runden, k, n, konto, (D, Y, m) => { M = fertige(k, D, Y, m); return true; }, grenze); if (M) return { n, M: kleinst(M) }; if (r.leer) return { n: null, offenBei: n }; } return { n: null, offenBei: bis + 1 }; }
