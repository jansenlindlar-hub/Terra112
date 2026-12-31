// Vorgegebene Merkmale: Zähler, Rücksetzen, Reihenfolge, Wechsel. Das ist der Vorrat aus dem offenen Prüfprogramm aus dem Auftrag (dort „Register“, Fassung 3), hier als Vergleichsweg D.
// Diese Bausteine sind ausgedacht und eingebaut, nicht gelernt. Wer mit ihnen eine Aufgabe löst, hat ausgewählt und kombiniert.
export const merkmalStart = (r) => 0;
export function merkmalSchritt(r, s, x) {
  switch (r.t) {
    case 'serie': return x === r.a ? Math.min(r.c, s + 1) : 0; case 'pause': return x === r.a ? Math.min(r.c, s + 1) : x === r.r ? 0 : s; case 'schalter': return x === r.r ? 0 : x === r.a ? 1 : s;
    case 'ordnung': if (x === r.r) return 0; if (s === 0 && x === r.a) return 1; if (s === 1 && x === r.b) return 2; if (r.streng && s === 1 && x !== r.a && x !== r.b) return 0; return s;
    case 'zaehler': return x === r.r ? 0 : x === r.a ? Math.min(r.c, s + 1) : s; case 'gerade': return x === r.r ? 0 : x === r.a ? (s === 1 ? 2 : 1) : s;
    case 'nach': if (x === r.r) return 0; if (s === 0) return x === r.a ? 1 : 0; if (x === r.b) return Math.min(r.c + 1, s + 1); return r.folge ? 1 : s;
    case 'eigen': return r.D[s][x]; /* ein Baustein aus eigener Erfahrung, siehe eigenvorrat.js */
    default: throw new Error(`Merkmal unbekannt: ${r.t}`);
  }
}
/** Der ganze Vorrat für k Zeichen, kleine zuerst; für vier Zeichen sind es 376 */
export function vorrat(k) {
  const L = [], A = Array.from({ length: k }, (_, i) => i), bit = (r) => (r.t === 'schalter' ? 1 : r.t === 'gerade' || r.t === 'ordnung' ? 2 : r.t === 'nach' ? Math.ceil(Math.log2(r.c + 2)) : Math.ceil(Math.log2(r.c + 1)));
  for (const a of A) { for (const r of [-1, ...A.filter((x) => x !== a)]) L.push({ t: 'schalter', a, r }, { t: 'gerade', a, r }); for (const c of [2, 3, 4, 5]) { L.push({ t: 'serie', a, c }); for (const r of [-1, ...A.filter((x) => x !== a)]) L.push({ t: 'zaehler', a, r, c }); for (const r of A) if (r !== a) L.push({ t: 'pause', a, r, c }); } for (const b of A) if (b !== a) { for (const streng of [0, 1]) for (const r of [-1, ...A.filter((x) => x !== a && x !== b)]) L.push({ t: 'ordnung', a, b, r, streng }); for (const r of [-1, ...A.filter((x) => x !== a && x !== b)]) for (const c of [2, 3]) for (const folge of [1, 0]) L.push({ t: 'nach', a, b, r, c, folge }); } }
  return L.map((r, i) => [bit(r), i, r]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).map((q) => q[2]);
}
