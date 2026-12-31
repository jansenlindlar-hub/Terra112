// Die Zustandstafel: aus dem bloßen Verlauf ein Gedächtnis bauen, für das es noch kein Wort gibt.
//
// Zwei Vergangenheiten gehören so lange zusammen, bis eine Fortsetzung sie unterscheidet (Idee 1 der langen Sammlung, nach Myhill und Nerode). Am Anfang ist jeder erlebte Verlauf eine eigene Lage. Dann wird
// zusammengelegt, was sich nicht widerspricht: Zwei Lagen dürfen eins werden, wenn dieselbe Tat in beiden dasselbe Zeichen zeigt, und ebenso alles, was danach kommt. Wo ein Zeichen widerspricht, bleibt genau diese
// Gruppe getrennt. Was nie probiert wurde, führt in eine Lage „unbekannt“ und bleibt eine Frage.
//
// Mehrere Durchgänge mit anderem Zufall liefern verschiedene Tafeln, die alle zum Erlebten passen. Worin sie sich widersprechen, ist der nächste Versuch.

import { zufall } from '../sprache.js';
import { HOECHST } from './merkwerk.js';
import { Farben } from './farben.js';

/** Alle verschiedenen Anfänge als Baum. kind[Knoten·k + Tat] · aus[…]: Zeichen oder −1 */
export function anfangsbaum(l, weite = 255) {
  const { k, T, A, O, F, G } = l, kind = new Int16Array((T + 1) * k).fill(-1), aus = new Int8Array((T + 1) * k).fill(-1), W = l.eng ? l.L.weite : weite; let n = 1, x = 0;
  for (let t = 0; t < T; t++) { if (F[t]) x = 0; if (x < 0 || G[t] >= W) { x = -1; continue; } const i = x * k + A[t]; if (kind[i] < 0) { kind[i] = n++; aus[i] = O[t]; } x = kind[i]; } l.uhr.n += T;
  // Was eine Übereinstimmung wert ist: Ein Zeichen, das diese Tat immer zeigt, sagt nichts. Ein seltenes sagt viel
  const { q } = l, wert = new Float32Array(k * q); for (let a = 0; a < k; a++) { let s0 = 0; for (let o = 0; o < q; o++) s0 += l.tz[a * q + o]; for (let o = 0; o < q; o++) wert[a * q + o] = -Math.log2((l.tz[a * q + o] + 0.5) / (s0 + 0.5 * q)); } return { k, q, n, kind: kind.subarray(0, n * k), aus: aus.subarray(0, n * k), wert };
}

export class Tafelbau {
  constructor(baum, uhr = { n: 0 }) { this.b = baum; this.uhr = uhr; const N = baum.n, k = baum.k; this.k = k; this.N = N; this.rep = new Int16Array(N); this.kind = new Int16Array(N * k); this.aus = new Int8Array(N * k); this.rot = new Uint8Array(N); this.spur = new Int32Array(N * k * 4 + 1024); this.keller = new Int16Array(N * 8 + 256); this.treffer = 0; }
  _neu() { const { b, N } = this; for (let i = 0; i < N; i++) this.rep[i] = i; this.kind.set(b.kind); this.aus.set(b.aus); this.rot.fill(0); this.ns = 0; }
  _finde(x) { const r = this.rep; while (r[x] !== x) x = r[x]; return x; }
  _merke(art, i, alt) { if (this.ns + 3 > this.spur.length) { const n = new Int32Array(this.spur.length * 2); n.set(this.spur); this.spur = n; } this.spur[this.ns++] = art; this.spur[this.ns++] = i; this.spur[this.ns++] = alt; }
  _zurueck(bis) { while (this.ns > bis) { const alt = this.spur[--this.ns], i = this.spur[--this.ns], art = this.spur[--this.ns]; if (art === 0) this.rep[i] = alt; else if (art === 1) this.kind[i] = alt; else if (art === 2) this.aus[i] = alt; else this.rot[i] = alt; } }
  /** Legt u und v zusammen und alles, was daraus folgt. @returns Zahl übereinstimmender Zeichen oder −1 bei Widerspruch (dann ist nichts geändert) */
  lege(u, v) {
    const { k, kind, aus, rep, rot } = this, S = this.keller, bis = this.ns, { wert, q: qz } = this.b; let ns = 0, gleich = 0, arbeit = 4; S[ns++] = u; S[ns++] = v;
    while (ns) { let y = this._finde(S[--ns]), x = this._finde(S[--ns]); if (x === y) continue; if (rot[y]) { if (rot[x]) { this._zurueck(bis); this.uhr.n += arbeit; return -1; } const z = x; x = y; y = z; } // x bleibt
      arbeit += k; const xi = x * k, yi = y * k; for (let a = 0; a < k; a++) { const p = aus[yi + a]; if (p < 0) continue; const q = aus[xi + a]; if (q >= 0) { if (q !== p) { this._zurueck(bis); this.uhr.n += arbeit; return -1; } gleich += wert[a * qz + p]; if (ns + 2 > S.length) return -1; S[ns++] = kind[xi + a]; S[ns++] = kind[yi + a]; } else { this._merke(2, xi + a, q); this._merke(1, xi + a, kind[xi + a]); aus[xi + a] = p; kind[xi + a] = kind[yi + a]; } }
      this._merke(0, y, rep[y]); rep[y] = x; }
    this.uhr.n += arbeit; return gleich;
  }
  /** Ein Durchgang. r: Zufall · mut: wie sehr der Zufall die Reihenfolge ändert. @returns {null | { n, D: [[Folgelage je Tat]], bekannt }} */
  durchgang(r, { mut = 0.5, hoechst = HOECHST - 1, alt = null, frei = 0.25, eigen = 1.2, vorsprung = 0, allein = 2 } = {}) {
    this._neu(); const { k, kind, aus, rot } = this, ROT = [0]; rot[0] = 1; const vater = new Map();
    for (;;) {
      // Der blaue Rand: Kinder der festen Lagen, die noch keiner festen Lage zugeordnet sind
      const B = []; let getan = false; for (let i = 0; i < ROT.length; i++) { const x = ROT[i]; for (let a = 0; a < k; a++) { if (aus[x * k + a] < 0) continue; const y = this._finde(kind[x * k + a]); if (rot[y] || B.includes(y)) continue;
        // Eine frühere Tafel ist der Entwurf: Das meiste bleibt, wie es war, ein Teil wird neu entschieden
        if (alt && i < alt.n) { const t = alt.D[i][a]; if (t >= 0 && t < ROT.length && r() >= frei && this.lege(ROT[t], y) >= 0) { getan = true; continue; } if (t === ROT.length && ROT.length < hoechst && r() >= frei * 0.5) { this._merke(3, y, 0); rot[y] = 1; ROT.push(y); getan = true; continue; } } B.push(y); vater.set(y, x); } } if (getan) continue; if (!B.length) break;
      let best = null, neu = -1; for (const y of B) { let m = null, zweit = -Infinity; for (const x of ROT) { const bis = this.ns, g = this.lege(x, y); if (g < 0) continue; this._zurueck(bis); const w = g + (vater.get(y) === x ? eigen : 0) + mut * r(); if (!m || w > m.w) { if (m) zweit = m.w; m = { x, y, w, g }; } else if (w > zweit) zweit = w; } if (!m) { neu = y; break; } // Zuerst, was am sichersten ist: wenn die beste Zuordnung die zweitbeste weit übertrifft
        m.v = vorsprung * (zweit === -Infinity ? m.w + allein : m.w - zweit) + (1 - vorsprung) * m.w; if (!best || m.v > best.v) best = m; }
      if (neu >= 0) { if (ROT.length >= hoechst) return null; this._merke(3, neu, 0); rot[neu] = 1; ROT.push(neu); continue; }
      if (this.lege(best.x, best.y) < 0) return null;
    }
    const nr = new Map(ROT.map((x, i) => [x, i])), D = ROT.map((x) => Array.from({ length: k }, (_, a) => (aus[x * k + a] < 0 ? -1 : nr.get(this._finde(kind[x * k + a]))))); this.uhr.n += ROT.length * k * 4; return { n: ROT.length, D };
  }
  /** Sucht eine Tafel mit höchstens so vielen Lagen und nimmt Entscheidungen zurück, die sich später als falsch erweisen. rest: so viele Zusammenlegungen darf die Suche noch probieren */
  genau(r, hoechst, rest, mut = 0.5) {
    this._neu(); const { k, kind, aus, rot } = this, ROT = [0]; rot[0] = 1; this.rest = rest;
    const geh = () => {
      if (this.rest <= 0) return false; const B = []; for (const x of ROT) for (let a = 0; a < k; a++) { if (aus[x * k + a] < 0) continue; const y = this._finde(kind[x * k + a]); if (!rot[y] && !B.some((b) => b.y === y)) B.push({ y, x, L: null }); } if (!B.length) return true;
      let best = null; for (const b of B) { const L = []; for (const x of ROT) { const bis = this.ns, g = this.lege(x, b.y); this.rest--; if (g < 0) continue; this._zurueck(bis); L.push({ x, w: g + (x === b.x ? 1.2 : 0) + mut * r() }); } b.L = L; b.g = L.reduce((m, z) => Math.max(m, z.w), 0); if (!L.length) { if (ROT.length >= hoechst) return false; best = b; break; } if (!best || L.length < best.L.length || (L.length === best.L.length && b.g > best.g)) best = b; }
      best.L.sort((p, q) => q.w - p.w); for (const z of best.L) { const bis = this.ns; if (this.lege(z.x, best.y) >= 0) { if (geh()) return true; this._zurueck(bis); } if (this.rest <= 0) return false; }
      if (ROT.length < hoechst) { const bis = this.ns; this._merke(3, best.y, 0); rot[best.y] = 1; ROT.push(best.y); if (geh()) return true; ROT.pop(); this._zurueck(bis); } return false; };
    if (!geh()) return null; const nr = new Map(ROT.map((x, i) => [x, i])), D = ROT.map((x) => Array.from({ length: k }, (_, a) => (aus[x * k + a] < 0 ? -1 : nr.get(this._finde(kind[x * k + a]))))); this.uhr.n += ROT.length * k * 4; return { n: ROT.length, D };
  }
}
/** Wie genau(), aber sie merkt sich, was nie wieder zusammenpassen kann: Zwei Lagen, die sich einmal widersprochen haben, widersprechen sich auch tiefer in der Suche. */
Tafelbau.prototype.flink = function flink(r, hoechst, rest, mut = 0.5) {
  this._neu(); const { k, kind, aus, rot } = this, ROT = [0]; rot[0] = 1; this.rest = rest;
  const geh = (alt) => {
    if (this.rest <= 0) return false; const B = [], da = new Set(), nie = new Map(); for (const x of ROT) for (let a = 0; a < k; a++) { if (aus[x * k + a] < 0) continue; const y = this._finde(kind[x * k + a]); if (!rot[y] && !da.has(y)) { da.add(y); B.push({ y, x, L: null, g: 0 }); } } if (!B.length) return true;
    let best = null; for (const b of B) { let m = alt.get(b.y) || 0; const L = []; for (let i = 0; i < ROT.length; i++) { if (m >> i & 1) continue; const x = ROT[i], bis = this.ns, g = this.lege(x, b.y); this.rest--; if (g < 0) { m |= 1 << i; continue; } this._zurueck(bis); L.push({ x, w: g + (x === b.x ? 1.2 : 0) + mut * r() }); } nie.set(b.y, m); b.L = L; b.g = L.reduce((q, z) => Math.max(q, z.w), 0); if (!L.length) { if (ROT.length >= hoechst) return false; best = b; break; } if (!best || L.length < best.L.length || (L.length === best.L.length && b.g > best.g)) best = b; }
    for (const [y, m] of alt) if (!nie.has(y)) nie.set(y, m);
    best.L.sort((p, q) => q.w - p.w); for (const z of best.L) { const bis = this.ns; if (this.lege(z.x, best.y) >= 0) { if (geh(nie)) return true; this._zurueck(bis); } if (this.rest <= 0) return false; }
    if (ROT.length < hoechst) { const bis = this.ns; this._merke(3, best.y, 0); rot[best.y] = 1; ROT.push(best.y); if (geh(nie)) return true; ROT.pop(); this._zurueck(bis); } return false; };
  if (!geh(new Map())) return null; const nr = new Map(ROT.map((x, i) => [x, i])), D = ROT.map((x) => Array.from({ length: k }, (_, a) => (aus[x * k + a] < 0 ? -1 : nr.get(this._finde(kind[x * k + a]))))); this.uhr.n += ROT.length * k * 4; return { n: ROT.length, D };
};
/** Dazu die Felder: So viele Zeichen muss man sich merken */
export const felder = (m) => m.D.reduce((s, z) => s + z.reduce((x, t) => x + (t >= 0 ? 1 : 0), 0), 0);
/** Beschreibungslänge einer Tafel in Bit: Was eine Tat überall gleich lässt, kostet fast nichts; jeder andere Übergang nennt sein Ziel */
export function laenge(m, k) { let b = 1 + m.n * 0.5; const l = Math.log2(m.n + 1); for (let a = 0; a < k; a++) { let fest = true, da = 0; for (let s = 0; s < m.n; s++) { const t = m.D[s][a]; if (t < 0) continue; da++; if (t !== s) fest = false; } if (fest) { b += 0.7; continue; } for (let s = 0; s < m.n; s++) { const t = m.D[s][a]; if (t < 0) continue; b += t === s ? 0.8 : 0.8 + l; } } return b; }
/** Womit sich beschreiben lässt, was eine Tat mit den Lagen macht, und was es in Bit kostet */
export const MACHART0 = Object.freeze({ nichts: 0.7, anfang: 2, fest: 2, wie: 2.5, zurueck: 2.5, doppelt: 3.5, gang: 3, ausnahme: 1.5, lage: 0.8, folge: 0.5, n: 0.5 });
/** Beschreibungslänge, die Zusammenhänge zwischen den Taten nutzt: nichts tun · immer zum Anfang · immer dorthin · wie eine andere Tat · macht eine andere rückgängig · eine andere zweimal · der Gang, der die Lagen
 *  der Reihe nach durchläuft · eins davon mit einer Ausnahme · sonst jeder Übergang einzeln. Unbekanntes passt zu allem */
export function laengeR(m, k, Q = MACHART0) {
  const { n, D } = m, l = Math.log2(n + 1), Z = Array.from({ length: k }, (_, a) => D.map((z) => z[a])); const da = Z.map((z) => z.reduce((s, t) => s + (t >= 0 ? 1 : 0), 0)), bewegt = Z.map((z) => z.reduce((s, t, i) => s + (t >= 0 && t !== i ? 1 : 0), 0)), O = [...Array(k).keys()].sort((a, b) => bewegt[b] - bewegt[a] || a - b); let b = 1 + Q.n * n; const fertig = []; let gang = false;
  // Wie viele bekannte Übergänge passen nicht? Abbruch nach zweien
  const fehl = (z, f) => { let x = 0; for (let i = 0; i < n; i++) if (z[i] >= 0) { const y = f(i); if (y !== -1 && y !== z[i] && ++x > 1) return x; } return x; };
  for (const a of O) { const z = Z[a]; if (!da[a]) continue; let best = da[a] * Q.lage + bewegt[a] * l; const nimm = (c, f) => { const x = fehl(z, f); if (x > 1) return; const w = c + (x ? Q.ausnahme + 2 * l : 0); if (w < best) best = w; }; nimm(Q.nichts, (i) => i); if (bewegt[a]) { nimm(Q.anfang, () => 0); const H = new Map(); for (const t of z) if (t > 0) H.set(t, (H.get(t) || 0) + 1); for (const [t, c] of H) if (c > 1) nimm(Q.fest + l, () => t);
      if (!gang) { // Läuft sie vom Anfang aus durch neue Lagen, dann gibt sie der Reihe die Ordnung; der letzte Schritt ist Wand oder Ring
        const w = new Int8Array(n).fill(-1); let i = 0, c = 0; while (i >= 0 && w[i] < 0) { w[i] = c++; i = z[i]; } if (c >= 3) { const rest = da[a] - (c - (i < 0 ? 1 : 0)); const g = Q.gang + (rest > 0 ? rest * (Q.lage + l) : 0); if (g < best) { best = g; gang = true; } } }
      for (const x of fertig) { const y = Z[x]; nimm(Q.wie, (i) => y[i]); nimm(Q.zurueck, (i) => { if (i === 0 && y.indexOf(0) < 0) return 0; const v = y.findIndex((t, j) => t === i && j !== i); return v < 0 ? (y[i] === i && i ? -1 : i) : v; }); nimm(Q.doppelt, (i) => (y[i] < 0 || y[y[i]] < 0 ? -1 : y[y[i]])); } }
    b += best; fertig.push(a); } return b;
}
/** Macht daraus ein Werkzeug: Was unbekannt ist, führt in eine eigene letzte Lage. Eine Tat, die bisher nie etwas änderte, lässt auch dort alles, wie es ist, wo sie noch nicht probiert wurde */
export function alsWerkzeug(m, k) { let offen = false; const fest = Array.from({ length: k }, (_, a) => m.D.every((z, s) => z[a] < 0 || z[a] === s)), R = []; for (let a = 0; a < k; a++) R.push(m.D.map((z, s) => (z[a] >= 0 ? z[a] : fest[a] ? s : ((offen = true), m.n)))); const n = m.n + (offen ? 1 : 0); if (offen) for (const z of R) z.push(m.n); return n < 2 ? null : { n, s0: 0, R, sonst: null, name: 'Zustandstafel' }; }
/** Mehrere verschiedene Tafeln zum selben Verlauf, die kürzesten zuerst. Zuerst schnelle Durchgänge für eine Obergrenze, dann von unten: Geht es mit einer Lage weniger? */
export function baueTafeln(l, { paesse = 12, umbau = 0, art = null, vorsprung = 0, allein = 2, eigen = 1.2, genau = 1200, saat = 1, viele = 6, hoechst = HOECHST - 1, baum = null, flink = false, klettern = 0, farben = 0, farbje = 1, farbstueck = 8e5, farbmehr = 3, farbmut = 0.1 } = {}) {
  const b = baum || anfangsbaum(l), T = new Tafelbau(b, l.uhr), r = zufall(saat * 7321 + 3), M = new Map(), nimm = (m) => { if (!m) return null; const s = JSON.stringify(m.D); let x = M.get(s); if (!x) { const bit = art ? laengeR(m, b.k, art) : laenge(m, b.k); if (art) l.uhr.n += m.n * b.k * b.k * 3; M.set(s, (x = { ...m, bit, alles: bit + felder(m) * Math.log2(b.q) })); } return x; }; let grenze = hoechst, best = null; const gut = (x) => { if (x && (!best || x.alles < best.alles)) best = x; };
  for (let i = 0; i < paesse; i++) { const m = T.durchgang(r, { mut: i ? 0.4 + 0.25 * (i % 6) : 0, hoechst: grenze, vorsprung, allein, eigen }); gut(nimm(m)); if (m) grenze = Math.min(hoechst, Math.min(grenze, m.n + 1)); }
  // Umbauen: Von der bisher kürzesten Tafel bleibt das meiste stehen, der Rest wird neu entschieden. Was kürzer wird, ist der neue Entwurf
  let jetzt = best; for (let i = 0; i < umbau && jetzt; i++) { const x = nimm(T.durchgang(r, { mut: 0.5 + 0.5 * (i % 4), hoechst: Math.min(hoechst, best.n + 2), alt: jetzt, frei: [0.15, 0.3, 0.5][i % 3], vorsprung, allein, eigen })); if (x && x.alles <= jetzt.alles + (i % 5 === 4 ? 3 : 0)) jetzt = x; gut(x); }
  if (genau) { let kleinst = Math.min(hoechst + 1, ...[...M.values()].map((m) => m.n)); for (let n = 2; n <= Math.min(kleinst, hoechst); n++) { let da = 0; for (let j = 0; j < (n < kleinst ? 2 : 4); j++) { const m = flink ? T.flink(r, n, genau, j ? 1.5 : 0.3) : T.genau(r, n, genau, j ? 1.5 : 0.3); if (m) { nimm(m); da++; } else if (!j && T.rest > 0) break; } if (da) { kleinst = Math.min(kleinst, n); if (n > kleinst) break; } } }
  // Als Färbung: von der sicheren Mindestzahl an Lagen aufwärts, jede Zahl mit mehreren Anläufen
  if (farben) { const C = new Farben(b, l.uhr); let rest = farben, gefunden = 0; for (let n = Math.max(2, C.clique.length); n <= hoechst && rest > 0 && gefunden < farbmehr; n++) { let da = false; for (let j = 0; j < farbje && rest > 0; j++) { const u = l.uhr.n, m = C.suche(n, Math.min(rest, farbstueck), r, farbmut * (1 + j)); rest -= l.uhr.n - u; if (m) { gut(nimm(m)); da = true; } else if (C.bewiesen) break; } if (da) gefunden++; } }
  // Klettern: Ändert ein einzelner Übergang nichts am Erlebten und macht die Beschreibung kürzer, gilt die neue
  for (let i = 0; i < klettern; i++) { const B = [...M.values()].sort((x, y) => x.alles - y.alles)[0]; if (!B || B.geklettert) break; B.geklettert = true; for (const x of kinder(l, B, { viele: 3, art })) if (x.alles < B.alles - 1e-6) { const s = JSON.stringify(x.D); if (!M.has(s)) M.set(s, x); } }
  return [...M.values()].sort((x, y) => x.alles - y.alles).slice(0, viele);
}
/**
 * Kinder einer Tafel: Was, wenn genau ein Übergang woandershin führte? Geprüft wird jede einzelne Änderung am ganzen Verlauf. Übrig bleibt, was dem Erlebten nicht widerspricht: die ehrliche Liste dessen, was noch offen ist.
 * @returns [{ n, D, bit, alles, anders: [Lage, Tat, statt, jetzt] }] die leichtesten zuerst, je Übergang höchstens je
 */
export function kinder(l, m, { viele = 8, je = 2, spiel = 14, art = null } = {}) {
  const { k, q, T, A, O, F, G } = l, { n } = m, W = l.eng ? l.L.weite : 256, lq = Math.log2(q), D = new Int8Array(n * k), aus = new Int8Array(n * k), L = [], basis = m.alles ?? laenge(m, k) + felder(m) * lq; for (let s = 0; s < n; s++) for (let a = 0; a < k; a++) D[s * k + a] = m.D[s][a]; let arbeit = 0;
  const pruefe = () => { aus.fill(-1); let s = 0, c = 0, lose = 0; for (let t = 0; t < T; t++) { if (F[t]) s = 0; if (G[t] >= W) continue; if (s < 0) { lose++; continue; } const i = s * k + A[t]; if (aus[i] < 0) { aus[i] = O[t]; c++; } else if (aus[i] !== O[t]) { arbeit += t; return -1; } s = D[i]; } arbeit += T; return (c + lose) * lq; };
  for (let s = 0; s < n; s++) for (let a = 0; a < k; a++) { const i = s * k + a, alt = D[i]; if (alt < 0) continue; const X = []; for (let t = 0; t < n; t++) { if (t === alt) continue; D[i] = t; const c = pruefe(); if (c < 0) continue; const N = { n, D: m.D.map((z, u) => z.map((v, b) => (aus[u * k + b] < 0 ? -1 : D[u * k + b]))) }, bit = art ? laengeR(N, k, art) : laenge(N, k), alles = bit + c; if (alles < basis + spiel) X.push({ ...N, bit, alles, anders: [s, a, alt, t] }); } D[i] = alt; X.sort((x, y) => x.alles - y.alles); L.push(...X.slice(0, je)); } l.uhr.n += arbeit * 2 + L.length * n * k * 4; return L.sort((x, y) => x.alles - y.alles).slice(0, viele);
}
