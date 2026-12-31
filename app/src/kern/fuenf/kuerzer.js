// Kürzer als bisher: eine Suche, die nicht zuerst nach wenigen Lagen fragt, sondern gleich nach der kürzesten Beschreibung.
//
// Die Suchen aus IV legen zusammen, bis es aufgeht, und sehen erst am Ende nach, wie lang das Ergebnis ist. Hier wird beim Zusammenlegen mitgerechnet: Was schon feststeht, kostet so und so viel Bit, der Rest mindestens
// so viel. Ist das nicht mehr kürzer als die beste bekannte Tafel, wird dieser Weg verlassen. Endet die Suche von selbst, dann ist bewiesen, dass es mit so vielen Lagen nichts Kürzeres gibt. Das ist die einzige
// Stelle im Kern, an der „fertig“ keine Vermutung ist. (Verzweigen und Beschränken ist ein altes Verfahren; die Schranke für diese Beschreibungslänge und die Verbindung mit dem Zusammenlegen sind für GENESIS V gebaut.)
//
// Von mir programmiert am 29.12.2026.

/** @returns {{ fertig: boolean, gefunden: number }} fertig: alles durchsucht, was kürzer sein könnte. grenze(): so lang ist die beste bekannte Tafel (bit + Zeichen) · nimm({ n, D }): prüft und merkt eine Tafel */
export function kuerzer(T, r, { hoechst, proben, mut = 0.3, grenze, nimm, stoss = 0, toleranz = 0.01, mindest = 1 }) {
  T._neu(); const { k, kind, aus, rot } = T, { q } = T.b, lq = Math.log2(q), ROT = [0], uhr = T.uhr, SB = new Int16Array(k), FO = new Int16Array(k), LG = Array.from({ length: 32 }, (_, i) => Math.log2(i + 1)); rot[0] = 1; let rest = proben, gefunden = 0;
  /** Untere Schranke aus dem, was schon feststeht: So viele Lagen mindestens, jeder bekannte Übergang kostet, und wer nicht zu sich selbst zurückführen kann, kostet mehr */
  const schranke = (R) => { const l = LG[R]; let b = 1 + R * 0.5; for (let a = 0; a < k; a++) { const n = SB[a] + FO[a]; if (n) b += n * lq + (FO[a] ? n * 0.8 + FO[a] * l : 0.7); } return b; };
  const geh = (alt) => {
    if (rest <= 0) return false; const B = [], da = new Map(), nie = new Map(), R = ROT.length; SB.fill(0); FO.fill(0); for (const x of ROT) for (let a = 0; a < k; a++) { if (aus[x * k + a] < 0) continue; const y = T._finde(kind[x * k + a]); if (y === x) SB[a]++; else if (rot[y]) FO[a]++; else { SB[a]++; let b = da.get(y); if (!b) { da.set(y, (b = { y, x, V: [], L: null, g: 0 })); B.push(b); } b.V.push([x, a]); } } uhr.n += R * k * 2;
    if (!B.length) { const nr = new Map(ROT.map((x, i) => [x, i])), D = ROT.map((x) => Array.from({ length: k }, (_, a) => (aus[x * k + a] < 0 ? -1 : nr.get(T._finde(kind[x * k + a]))))); uhr.n += R * k * 4; const v = grenze(); nimm({ n: R, D }); if (grenze() < v - 1e-9) gefunden++; return true; }
    const g0 = grenze() - toleranz; if (schranke(Math.max(R, mindest)) >= g0) return true; let best = null, mehr = 0;
    for (const b of B) {
      let m = alt.get(b.y) || 0; const L = []; for (let i = 0; i < R; i++) { if (m >> i & 1) continue; const x = ROT[i], bis = T.ns, g = T.lege(x, b.y); rest--; if (g < 0) { m |= 1 << i; continue; } T._zurueck(bis); L.push({ x, w: g + (x === b.x ? 1.2 + stoss : 0) + mut * r() }); } nie.set(b.y, m); b.L = L; b.g = L.reduce((s, z) => Math.max(s, z.w), 0);
      // Wer nicht mit seiner Herkunft zusammengelegt werden kann, führt sicher fort. Wer mit keiner Lage zusammenpasst, braucht eine eigene
      for (const [x, a] of b.V) if (!L.some((z) => z.x === x)) { SB[a]--; FO[a]++; } if (!L.length) { if (R >= hoechst) return true; mehr = 1; best = b; }
      if (!best || (best.L.length && (L.length < best.L.length || (L.length === best.L.length && b.g > best.g)))) best = b; if (rest <= 0) return false;
      if (schranke(Math.max(R + mehr, mindest)) >= g0) return true;
    }
    for (const [y, m] of alt) if (!nie.has(y)) nie.set(y, m); let ganz = true;
    best.L.sort((p, s) => s.w - p.w); for (const z of best.L) { const bis = T.ns; if (T.lege(z.x, best.y) >= 0) { const x = geh(nie); T._zurueck(bis); if (!x) ganz = false; } if (rest <= 0) return false; }
    if (R < hoechst) { const bis = T.ns; T._merke(3, best.y, 0); rot[best.y] = 1; ROT.push(best.y); const x = geh(nie); ROT.pop(); T._zurueck(bis); if (!x) ganz = false; } return ganz; };
  const fertig = geh(new Map()); return { fertig: fertig && rest > 0, gefunden, rest };
}
/** Ab wie vielen Lagen kann es sicher nichts Kürzeres mehr geben? Jede weitere Lage braucht einen Eingang und mindestens ein Zeichen, sonst wäre sie nicht erlebt */
export function lagenGrenze(bestAlles, felderMin, q) { const lq = Math.log2(q); for (let n = 1; n < 24; n++) { const b = 1 + n * 0.5 + Math.max(n - 1, 0) * (0.8 + Math.log2(n + 1)) + Math.max(felderMin, n) * lq; if (b >= bestAlles) return n - 1; } return 23; }
