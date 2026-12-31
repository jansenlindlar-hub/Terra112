// Botschaften: Wie zwei Zweige von GENESIS sich Begriffe schicken, wirklich in Bits gepackt.
//
// Eine Idee und ihre Schreibweise sind zweierlei. Hier geht es nur um das Schreiben: Dieselbe Botschaft geht auf mehreren Wegen, und jeder Weg muss sie Zeichen für Zeichen zurückgeben.
//   lesbar   wie es bisher im Programm liegt (JSON)
//   fest     jede Angabe in fester Breite, ohne Vorwissen lesbar
//   eigen    ein Aufbau, den GENESIS aus ihren früheren Botschaften gewählt hat, Wörterbuch eingerechnet (waehleBau)
//
// Vier Arten von Botschaften: Verweis (Begriff mit Zahlen und Tasten), Definition (der ganze Begriff), Rückfrage (Kennung oder Fassung unbekannt), Gegenbeispiel (ein Lauf, an dem der Begriff scheitert).
// Jede trägt die Fassung des Wörterbuchs und eine Prüfzahl. Wer eine Kennung oder Fassung nicht kennt, deutet sie nicht um, sondern fragt zurück.
import { Kaputt, Leser, Schreiber, auswahlAus, auswahlZahl, auswahlen, kennungen, laengen, liesKennung } from './bits.js';
const VERWEIS = 0, DEFINITION = 1, FRAGE = 2, GEGEN = 3, FB = 5, PB = 6;
const pruefzahl = (B, n) => { let h = 0x1d; for (let i = 0; i < n; i++) { const b = (B[i >> 3] >> (7 - (i & 7))) & 1; h = ((h << 1) | b) ^ ((h >> 5) & 1 ? 0x2d ^ 0x40 : 0); h &= 0x3f; } return h; };
/** Zahl der Bits für eine Auswahl aus m */
export const breite = (m) => Math.max(1, Math.ceil(Math.log2(Math.max(2, m))));
// ── Ein Begriff: { r: Rollen, frei: [Rolle je freier Zahl], fest: [[u, v]], H: [[u, v]] }
const wort = (S, w, r) => { S.gamma(w.length); for (const a of w) S.unter(a, r); }, liesWort = (R, r) => { const n = R.gamma(); if (n > 24) throw new Kaputt('Wort zu lang'); return Array.from({ length: n }, () => R.unter(r)); };
export function schreibBegriff(S, x, bau = null) { S.unter(x.r - 1, 5); S.gamma(x.frei.length); for (const a of x.frei) S.unter(a, x.r); for (const L of [x.fest, x.H]) { S.gamma(L.length); for (const [u, v] of L) { const t = bau?.satz && satzSchluessel(u, v); if (bau?.satz) { const K = bau.satz.K.C[bau.satz.nr.get(t.t) ?? bau.satz.nr.size]; S.code(K); if (bau.satz.nr.has(t.t)) { const [z, m] = auswahlZahl(t.rollen, x.r); S.unter(z, m); continue; } } wort(S, u, x.r); wort(S, v, x.r); } } }
export function liesBegriff(R, bau = null) { const r = R.unter(5) + 1, frei = Array.from({ length: R.gamma() }, () => R.unter(r)), liste = () => Array.from({ length: R.gamma() }, () => { if (bau?.satz) { const i = liesKennung(R, bau.satz.K); if (i < bau.satz.nr.size) { const t = bau.satz.L[i], [u, v] = t.split('=').map((w) => [...w].map(Number)), s = new Set([...u, ...v]).size, T = auswahlAus(R.unter(auswahlen(s, r)), s, r); return [u.map((a) => T[a]), v.map((a) => T[a])]; } } return [liesWort(R, r), liesWort(R, r)]; }); const fest = liste(), H = liste(); return { r, frei, fest, H }; }
/** Ein Satz ohne Tasten und die Tasten, auf die er sich bezieht */
export function satzSchluessel(u, v) { const nr = new Map(), f = (w) => w.map((a) => { if (!nr.has(a)) nr.set(a, nr.size); return nr.get(a); }).join(''); const t = `${f(u)}=${f(v)}`; return { t, rollen: [...nr.keys()] }; }
/** Ein gemeinsames Verzeichnis: Fassung und die Begriffe in ihrer Reihenfolge. Alte Fassungen bleiben erhalten */
export class Verzeichnis { constructor(fassung, L) { this.fassung = fassung; this.L = L; } hat(i) { return i < this.L.length; } }
/**
 * Schreibt eine Botschaft. b: { art: 'verweis', nr, zahlen: [[Kreis, Anlauf]], tasten: k, rollen: [Taste je Rolle] } | { art: 'definition', nr, begriff } | { art: 'frage', nr, fassung } | { art: 'gegen', nr, lauf: [[Taste, Zeichen]], tasten, zeichen }
 * bau: null fester Aufbau, sonst der eigene (waehleBau) · @returns {{ B: Uint8Array, n: Bits }}
 */
export function schreibe(b, V, bau = null) {
  const S = new Schreiber(), n = V.L.length; const nrS = (i) => { if (bau?.nr) S.code(bau.nr.C[i] || bau.nr.C[bau.nr.C.length - 1]); if (!bau?.nr || !bau.nr.C[i]) bau ? S.unter(i, n + 1) : S.zahl(i, breite(n + 1)); };
  S.zahl({ verweis: VERWEIS, definition: DEFINITION, frage: FRAGE, gegen: GEGEN }[b.art], 2); S.zahl(V.fassung % 32, FB);
  if (b.art === 'verweis') { nrS(b.nr); const x = V.L[b.nr]; for (const [p, m] of b.zahlen) { if (bau?.zahl) { const i = bau.zahl.nr.get(`${p},${m}`); if (i !== undefined) S.code(bau.zahl.K.C[i]); else { S.code(bau.zahl.K.C[bau.zahl.nr.size]); S.gamma(p); S.gamma(m); } } else { S.zahl(p, 4); S.zahl(m, 4); } } if (bau) { S.unter(b.tasten - 2, 9); const [z, m] = auswahlZahl(b.rollen, b.tasten); S.unter(z, m); } else { S.zahl(b.tasten, 4); for (const a of b.rollen) S.zahl(a, 4); } void x; }
  else if (b.art === 'definition') { bau ? S.unter(b.nr, n + 1) : S.zahl(b.nr, breite(n + 1)); if (bau) schreibBegriff(S, b.begriff, bau); else festBegriff(S, b.begriff); }
  else if (b.art === 'frage') { S.zahl(b.nr, 12); S.zahl(b.fassung % 32, FB); }
  else { bau ? S.unter(b.nr, n + 1) : S.zahl(b.nr, breite(n + 1)); S.unter(b.tasten - 2, 9); S.unter(b.zeichen - 2, 4); S.gamma(b.lauf.length); for (const [a, o] of b.lauf) { S.unter(a, b.tasten); S.unter(o, b.zeichen); } }
  const roh = S.n; S.zahl(pruefzahl(S.B, roh), PB); return { B: S.bytes(), n: S.n };
}
const festBegriff = (S, x) => { S.zahl(x.r, 3); S.zahl(x.frei.length, 3); for (const a of x.frei) S.zahl(a, 3); for (const L of [x.fest, x.H]) { S.zahl(L.length, 5); for (const [u, v] of L) for (const w of [u, v]) { S.zahl(w.length, 4); for (const a of w) S.zahl(a, 3); } } }, liesFest = (R) => { const r = R.zahl(3), frei = Array.from({ length: R.zahl(3) }, () => R.zahl(3)), l = () => Array.from({ length: R.zahl(5) }, () => [0, 1].map(() => Array.from({ length: R.zahl(4) }, () => R.zahl(3)))); const fest = l(), H = l(); return { r, frei, fest, H }; };
/** Liest eine Botschaft. V: das eigene Verzeichnis oder eine Sammlung alter Fassungen (Map Fassung → Verzeichnis). @returns die Botschaft oder { art: 'unklar', grund, frage } */
export function lies({ B, n }, V, bau = null) {
  try {
    const R = new Leser(B, n); if (n < 2 + FB + PB) throw new Kaputt('zu kurz'); const soll = new Leser(B, n); soll.i = n - PB; if (soll.zahl(PB) !== pruefzahl(B, n - PB)) throw new Kaputt('Prüfzahl stimmt nicht'); R.n = n - PB; const art = R.zahl(2), f = R.zahl(FB), W = V instanceof Map ? V.get(f) : V.fassung % 32 === f ? V : null;
    if (art === FRAGE) return { art: 'frage', nr: R.zahl(12), fassung: R.zahl(FB) }; if (!W) return { art: 'unklar', grund: 'unbekannte Fassung', frage: { art: 'frage', nr: 0, fassung: f } }; const N = W.L.length, nrL = () => { if (bau?.nr) { const i = liesKennung(R, bau.nr); if (i < bau.nr.C.length - 1) return i; } return bau ? R.unter(N + 1) : R.zahl(breite(N + 1)); };
    let x; if (art === VERWEIS) { const nr = nrL(); if (!W.hat(nr)) return { art: 'unklar', grund: 'unbekannte Kennung', frage: { art: 'frage', nr, fassung: f } }; const d = W.L[nr], zahlen = d.frei.map(() => { if (bau?.zahl) { const i = liesKennung(R, bau.zahl.K); if (i < bau.zahl.nr.size) return bau.zahl.L[i].split(',').map(Number); return [R.gamma(), R.gamma()]; } return [R.zahl(4), R.zahl(4)]; }); let k, rollen; if (bau) { k = R.unter(9) + 2; rollen = auswahlAus(R.unter(auswahlen(d.r, k)), d.r, k); } else { k = R.zahl(4); rollen = Array.from({ length: d.r }, () => R.zahl(4)); } x = { art: 'verweis', nr, zahlen, tasten: k, rollen }; }
    else if (art === DEFINITION) { const nr = bau ? R.unter(N + 1) : R.zahl(breite(N + 1)); x = { art: 'definition', nr, begriff: bau ? liesBegriff(R, bau) : liesFest(R) }; }
    else { const nr = bau ? R.unter(N + 1) : R.zahl(breite(N + 1)), k = R.unter(9) + 2, q = R.unter(4) + 2, l = R.gamma(); x = { art: 'gegen', nr, tasten: k, zeichen: q, lauf: Array.from({ length: l }, () => [R.unter(k), R.unter(q)]) }; } if (R.i !== R.n) throw new Kaputt('überzählige Bits'); return x;
  } catch (e) { if (!(e instanceof Kaputt)) throw e; return { art: 'unklar', grund: e.message, frage: null }; }
}
/** Was ein eigenes Wörterbuch kostet, wenn der Empfänger es noch nicht hat: jede Kennung mit ihrer Länge (4 Bit) */
const kosten = { nr: (T) => T.reduce((s, t) => s + (t ? 4 : 1), 0), zahl: (L) => 6 + L.length * (4 + 6), satz: (L) => 6 + L.reduce((s, t) => s + 4 + 6 + (t.length - 1) * 2, 0) };
/**
 * GENESIS wählt ihren Aufbau: Aus früheren Botschaften entstehen mögliche Wörterbücher für Kennungen, Zahlen und Sätze. Genommen wird, was dort samt Wörterbuch am kürzesten war.
 * @returns {{ bau, name, woerterbuch: Bits, probiert: [[Name, Bits]] }}
 */
export function waehleBau(alte, V) {
  const N = V.L.length, zahl = Array(N).fill(0), ZH = new Map(), SH = new Map(); for (const b of alte) if (b.art === 'verweis') { zahl[b.nr]++; for (const z of b.zahlen) ZH.set(z.join(), (ZH.get(z.join()) || 0) + 1); } else if (b.art === 'definition') for (const [u, v] of [...b.begriff.fest, ...b.begriff.H]) { const t = satzSchluessel(u, v).t; SH.set(t, (SH.get(t) || 0) + 1); }
  const m = alte.length, nrT = laengen([...zahl, Math.max(1, Math.round(m / 6))], 14), nr = kennungen(nrT), tafel = (H, ab) => { const L = [...H].filter(([, n]) => n >= ab).sort((a, b) => b[1] - a[1]).map((x) => x[0]), sonst = [...H].filter(([, n]) => n < ab).reduce((s, x) => s + x[1], 0), T = laengen([...L.map((t) => H.get(t)), Math.max(1, sonst)], 14); return { L, nr: new Map(L.map((t, i) => [t, i])), K: kennungen(T) }; }, zt = tafel(ZH, 2), st = tafel(SH, 2), P = [];
  for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) { const bau = { nr: a ? nr : null, zahl: b ? zt : null, satz: c ? st : null }, w = (a ? kosten.nr(nrT) : 0) + (b ? kosten.zahl(zt.L) : 0) + (c ? kosten.satz(st.L) : 0); let s = w; for (const x of alte) s += schreibe(x, V, bau).n; P.push({ bau, w, s, name: ['knappe Zahlen', a && 'Kennungen nach Häufigkeit', b && 'Zahlen nach Häufigkeit', c && 'Sätze nach Häufigkeit'].filter(Boolean).join(', ') }); } P.sort((x, y) => x.s - y.s); return { bau: P[0].bau, name: P[0].name, woerterbuch: P[0].w, probiert: P.map((x) => [x.name, x.s, x.w]) };
}
/** Ein gespeicherter Aufbau wird wieder benutzbar: Die Nachschlagetafeln entstehen allein aus den Listen und den Längen der Kennungen, so wie beim ersten Empfänger */
export const bauAus = (b) => { const neu = (K) => kennungen(K.C.map((c) => (c ? c[1] : 0))); return b ? { ...b, nr: b.nr ? neu(b.nr) : null, ...Object.fromEntries(['zahl', 'satz'].map((k) => [k, b[k] ? { L: b[k].L, nr: new Map(b[k].L.map((t, i) => [t, i])), K: neu(b[k].K) } : null])) } : null; };
