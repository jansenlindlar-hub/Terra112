// Beweisen statt suchen: die Färbung aus IV (../vier/farben.js, berichtigte Fassung), die nicht bei der ersten Lösung aufhört, sondern mitrechnet, wie lang die Beschreibung mindestens wird.
//
// Jeder erlebte Augenblick bekommt eine Farbe, seine Lage. Was sich widerspricht, darf nicht dieselbe haben; gleiche Farbe und gleiche Tat führen zur gleichen Farbe. Entschieden wird immer dort, wo am wenigsten
// Möglichkeiten übrig sind, und jede Entscheidung schließt sofort andere aus. Neu ist: Schon feststehende Übergänge und Zeichen haben ihren Preis in Bit. Kann ein Weg nicht mehr kürzer werden als die beste bekannte
// Tafel, wird er verlassen; ist eine Lösung gefunden, geht die Suche weiter. Endet sie von selbst, ist bewiesen, dass es mit höchstens so vielen Lagen nichts Kürzeres gibt.
//
// Von mir programmiert am 29.12.2026 für GENESIS V, auf der Grundlage der Färbung aus IV.
import { Farben } from '../vier/farben.js';

const eins = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; }, erste = (m) => 31 - Math.clz32(m & -m), LG = Float64Array.from({ length: 24 }, (_, i) => Math.log2(i + 1));
export class Beweis extends Farben {
  /** n: höchstens so viele Lagen · rest: so viele Rechenschritte höchstens · grenze(): Länge der besten bekannten Tafel · nimm({ n, D }). @returns {{ fertig, gefunden }} */
  kuerzeste(n, rest, r, { mut = 0.3, grenze, nimm, toleranz = 0.01, erst = false }) {
    n = Math.min(n, 15); if (this.clique.length > n) return { fertig: true, gefunden: 0 }; const { M, k, U, kind, aus, vater, tat, last, wert, q } = this, lq = Math.log2(q), dom = new Uint16Array(M).fill((1 << n) - 1), col = new Int8Array(M).fill(-1), D = new Int8Array(n * k).fill(-1), out = new Int8Array(n * k).fill(-1), spur = [], Q = [], c0 = this.clique.length; let n0 = 0, benutzt = 0, arbeit = 0, offen = M, gefunden = 0, aus_ = false;
    const setzeDom = (u, m) => { if (dom[u] === m) return true; spur.push(0, u, dom[u]); dom[u] = m; if (!m) return false; if (col[u] < 0 && !(m & (m - 1))) Q.push(u); return true; };
    const streiche = (u, c) => { if (!(dom[u] >> c & 1)) return true; if (!setzeDom(u, dom[u] & ~(1 << c))) return false; const p = vater[u]; if (p >= 0) { const a = tat[u]; for (let d = dom[p]; d; d &= d - 1) { const e = erste(d); if (D[e * k + a] === c) { arbeit += 2; if (!streiche(p, e)) return false; } } } return true; };
    const uebergang = (c, a, d) => { const i = c * k + a; if (D[i] >= 0) return D[i] === d; spur.push(1, i, 0); D[i] = d; arbeit += M; for (let u = 0; u < M; u++) { const w = kind[u * k + a]; if (w < 0 || !(dom[u] >> c & 1)) continue; if (col[u] === c) { if (!(dom[w] >> d & 1) || !setzeDom(w, 1 << d)) return false; } else if (!(dom[w] >> d & 1) && !streiche(u, c)) return false; } return true; };
    const farbe = (v, c) => {
      if (col[v] >= 0) return col[v] === c; if (dom[v] !== 1 << c) { spur.push(0, v, dom[v]); dom[v] = 1 << c; } spur.push(2, v, 0); col[v] = c; offen--; if (c >= benutzt) { spur.push(4, benutzt, 0); benutzt = c + 1; } arbeit += M; const z = v * M; for (let u = 0; u < M; u++) if (U[z + u] && dom[u] >> c & 1 && !streiche(u, c)) return false;
      for (let a = 0; a < k; a++) { const o = aus[v * k + a]; if (o < 0) continue; const i = c * k + a; if (out[i] < 0) { spur.push(3, i, 0); out[i] = o; arbeit += M; for (let u = 0; u < M; u++) { const x = aus[u * k + a]; if (x >= 0 && x !== o && dom[u] >> c & 1 && !streiche(u, c)) return false; } } else if (out[i] !== o) return false; const w = kind[v * k + a]; if (w < 0) continue; if (D[i] >= 0) { if (!(dom[w] >> D[i] & 1) || !setzeDom(w, 1 << D[i])) return false; } else if (col[w] >= 0 && !uebergang(c, a, col[w])) return false; }
      const p = vater[v]; return p < 0 || col[p] < 0 || uebergang(col[p], tat[v], c); };
    const lauf = () => { while (n0 < Q.length) { const v = Q[n0++]; if (col[v] >= 0) continue; if (!farbe(v, erste(dom[v]))) return false; } Q.length = 0; n0 = 0; return true; };
    const zurueck = (bis) => { while (spur.length > bis) { const alt = spur.pop(), i = spur.pop(), art = spur.pop(); if (art === 0) dom[i] = alt; else if (art === 1) D[i] = -1; else if (art === 2) { col[i] = -1; offen++; } else if (art === 3) out[i] = -1; else benutzt = i; } Q.length = 0; n0 = 0; };
    /** So lang wird die Beschreibung mindestens */
    const schranke = () => { const R = Math.max(benutzt, c0), l = LG[R]; let b = 1 + R * 0.5; arbeit += benutzt * k; for (let a = 0; a < k; a++) { let z = 0, f = 0; for (let c = 0; c < benutzt; c++) { const i = c * k + a; if (out[i] < 0) continue; z++; if (D[i] >= 0 && D[i] !== c) f++; } if (z) b += z * lq + (f ? z * 0.8 + f * l : 0.7); } return b; };
    const tafel = () => { const nr = new Map([[col[0], 0]]), R = [col[0]]; for (let j = 0; j < R.length; j++) for (let a = 0; a < k; a++) { const i = R[j] * k + a; if (out[i] < 0) continue; const t = D[i] >= 0 ? D[i] : R[j]; if (!nr.has(t)) { nr.set(t, R.length); R.push(t); } } return { n: R.length, D: R.map((c) => Array.from({ length: k }, (_, a) => (out[c * k + a] < 0 ? -1 : nr.get(D[c * k + a] >= 0 ? D[c * k + a] : c)))) }; };
    /** @returns {boolean} aufhören? */
    const geh = () => {
      if (schranke() >= grenze() - toleranz) return false; if (!offen) { const v = grenze(); this.uhr.n += arbeit; rest -= arbeit; arbeit = 0; nimm(tafel()); if (grenze() < v - 1e-9) gefunden++; return erst; } if (arbeit > rest) { aus_ = true; return true; }
      let v = -1, bw = 1e9; const frei = benutzt < n ? 1 << benutzt : 0, maske = ((1 << benutzt) - 1) | frei; arbeit += M; for (let u = 0; u < M; u++) { if (col[u] >= 0) continue; const w = eins(dom[u] & maske) * 1000 - last[u] - mut * 20 * r(); if (w < bw) { bw = w; v = u; } }
      const L = []; for (let d = dom[v] & maske; d; d &= d - 1) { const c = erste(d); let g = c === benutzt ? -1.5 : 0; for (let a = 0; a < k; a++) { const o = aus[v * k + a]; if (o < 0) continue; if (out[c * k + a] === o) g += wert[a * q + o]; const w = kind[v * k + a], t = D[c * k + a]; if (w >= 0 && t >= 0 && col[w] === t) g += 1; } const p = vater[v]; if (p >= 0 && col[p] === c) g += 1.2; L.push([g + mut * 2 * r(), c]); } L.sort((x, y) => y[0] - x[0]); arbeit += L.length * k * 2;
      for (const [, c] of L) { const bis = spur.length; if (farbe(v, c) && lauf() && geh()) return true; zurueck(bis); if (aus_) return true; } return false; };
    let gut = true; this.clique.forEach((v, i) => { if (gut) gut = dom[v] >> i & 1 && setzeDom(v, 1 << i) && lauf(); }); let x = false; if (gut) x = geh(); this.uhr.n += arbeit; return { fertig: !aus_ && !(erst && x), gefunden };
  }
}
