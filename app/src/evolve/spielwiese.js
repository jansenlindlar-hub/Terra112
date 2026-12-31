// Die Spielwiese: Hier schreibt GENESIS eigene kleine Funktionen – mit Schleifen.
//
// Die Sprache selbst kennt keine Schleifen, und dabei bleibt es: Ein Programm ist eine Liste von Schritten, die von selbst endet.
// Eine Schleife ist ein Baustein der Bibliothek (library.js) mit einer festen Zahl von Umläufen, zwei bis sechs. Ihr erster
// Parameter ist der Zustand; er geht durch den Körper, kommt verändert heraus und geht wieder hinein. Dazu sieht der Körper,
// der wievielte Umlauf es ist. Vor dem Rechnen wird sie ausgerollt (lang.js · inline) und zählt dann wie jeder andere Schritt:
// Grenzen, Bereichsrechnung und alle drei Übersetzer gelten unverändert, und mehr als MAX_FLAT Schritte hat kein Programm.
//
// Wie viele Umläufe erlaubt sind, steht in umbau/grenzen.js, wo GENESIS es nicht umschreiben kann.
//
// WOHER   Aus dem, was sich bewährt hat. In einem gelungenen Programm wird ein Stück gesucht, das aus einem Wert einen anderen
//         gleicher Art macht. Genau das lässt sich wiederholen: s ← stück(s). Einmal wiederholt ist es das alte Programm, öfter
//         ist es etwas Neues – Falten, Obertöne, Verästelungen, die Schritt für Schritt aufzuschreiben viel zu lang wäre.
//         Manchmal ist es auch ein freier Einfall: ein kurzer Körper aus gewürfelten Befehlen.
// ECHT    Was sich beim Ausrollen zusammenzieht (s ← 0,2 · s) oder den Zustand nur streckt und verschiebt (s ← s − a, dreimal, ist
//         s − 3a), ist keine Schleife und kommt nicht in Frage. Es muss den Zustand falten, krümmen oder mit dem Umlauf mitzählen.
// PROBE   Eine neue Funktion ist zuerst nur geliehen. Das Werk, das sie benutzt, wird gemessen. Erst wenn es besser ist als seine
//         Mutter, erhält sie einen Namen und einen Platz in der Bibliothek; sonst verschwindet sie spurlos. (Zuerst genügte es, dass
//         das Werk irgendwo in der Sammlung Platz fand. Das schadete: Bei gleich vielen Messungen kam ein Viertel weniger heraus.)
// WEITER  Bewährte Funktionen werden in anderen Programmen angewandt und abgewandelt. Welche das sind, entscheidet ihr Erfolg.
// MASS    Wie oft hier gespielt wird, richtet sich nach dem Gewinn je Messung, verglichen mit dem gewöhnlichen Weg. Lohnt es sich
//         nicht, bleibt ein Rest von einem Prozent, damit es wiederentdeckt werden kann.

import { F, LIB, OP, OPS, V as VEKTOR, canon, resType, types } from './lang.js';
import { SCHLEIFE } from '../umbau/grenzen.js';

const { k: K, kv: KV, add: ADD, mul: MUL, div: DIV, mix: MIX } = OP, UMLAUF = [2, 2, 2, 3, 3, 4, 4, 5, 6], KOERPER = 10, PARAMETER = SCHLEIFE.parameter, ANTEIL = [0.01, 0.3], ANFANG = 0.04;
export const UMLAEUFE = SCHLEIFE.umlaeufe;

/** Lebende Schritte eines Programms und die Vorfahren eines Schritts */
function lebend(p) { const B = p.sig.B, L = new Uint8Array(p.nodes.length); for (const r of p.outs) if (r >= B) L[r - B] = 1; for (let i = L.length - 1; i >= 0; i--) if (L[i] && p.nodes[i][0] > KV) for (let j = 1; j < p.nodes[i].length; j++) if (p.nodes[i][j] >= B) L[p.nodes[i][j] - B] = 1; return L; }
const zahl = (x) => Number(x.toPrecision(3));

/**
 * Sucht in p ein Stück, das sich wiederholen lässt. @returns {object|null} { d: Baustein mit w Umläufen, i: Schritt, den der Aufruf ersetzt, args }
 */
export function schleife(rnd, p, lib) {
  const t = types(p, lib), B = p.sig.B, N = p.nodes, L = lebend(p), W = []; if (!t) return null; for (let i = 0; i < N.length; i++) if (L[i] && N[i][0] > KV) W.push(i); if (!W.length) return null;
  for (let versuch = 0; versuch < 10; versuch++) {
    const i = W[Math.floor(rnd() * W.length)], r = B + i, vor = new Set([r]), offen = [r]; while (offen.length) { const q = N[offen.pop() - B]; if (q && q[0] > KV) for (let j = 1; j < q.length; j++) if (!vor.has(q[j])) { vor.add(q[j]); if (q[j] >= B) offen.push(q[j]); } }
    // Der Zustand: ein früherer Wert derselben Art, aus dem der spätere entsteht
    const Z = [...vor].filter((x) => x !== r && t[x] === t[r] && !(x >= B && N[x - B][0] <= KV)); if (!Z.length) continue; const z = Z[Math.floor(rnd() * Z.length)], teil = [], ab = new Set([z]); for (let x = B; x <= r; x++) { if (!vor.has(x) || x === z) continue; const q = N[x - B]; if (q[0] > KV && q.slice(1).some((a) => ab.has(a))) { ab.add(x); teil.push(x); } } if (!ab.has(r) || !teil.length || teil.length > KOERPER) continue;
    // Was nicht am Zustand hängt: Konstanten kommen in den Körper, alles andere wird Parameter
    const par = []; let ok = true; for (const x of teil) for (const a of N[x - B].slice(1)) if (!ab.has(a) && !(a >= B && N[a - B][0] <= KV) && !par.includes(a)) { par.push(a); if (par.length > PARAMETER - 1) ok = false; } if (!ok) continue;
    const m = par.length + 1, zaehler = m, nodes = [], wo = new Map([[z, 0], ...par.map((a, j) => [a, j + 1])]), setz = (q) => { nodes.push(q); return m + nodes.length; }, konst = []; for (const x of teil) { const q = N[x - B].slice(); for (let j = 1; j < q.length; j++) { const a = q[j]; let b = wo.get(a); if (b === undefined) { const c = N[a - B]; b = setz(c.slice()); if (c[0] === K) konst.push([nodes.length - 1, nodes.length]); } q[j] = b; } wo.set(x, setz(q)); }
    const d = { nodes, t: [t[r], ...par.map((a) => t[a])], rt: t[r], w: UMLAUF[Math.floor(rnd() * UMLAUF.length)] }; if (rnd() < 0.5) mitZaehler(rnd, d, konst, zaehler); else if (rnd() < 0.3) { nodes.push([K, zahl(0.25 + 0.6 * rnd())]); nodes.push([MIX, 0, wo.get(r), m + nodes.length]); }
    return { d, i, args: [z, ...par] };
  } return null;
}

/** Eine Zahl im Körper hängt danach vom Umlauf ab: jedes Mal doppelt, dreifach …, jedes Mal ein Bruchteil, oder jedes Mal ein Stück weiter */
function mitZaehler(rnd, d, konst, zaehler) {
  if (!konst.length) return; const [i] = konst[Math.floor(rnd() * konst.length)], m = d.t.length, x = rnd(), alt = m + 1 + i, neu = x < 0.7 ? [[K, 1], [ADD, zaehler, alt + 1], x < 0.35 ? [MUL, alt, alt + 2] : [DIV, alt, alt + 2]] : [[K, zahl((rnd() - 0.5) * 2 * (Math.abs(d.nodes[i][1]) || 0.3))], [MUL, zaehler, alt + 1], [ADD, alt, alt + 2]], n = neu.length;
  for (let k = i + 1; k < d.nodes.length; k++) { const q = d.nodes[k]; if (q[0] > KV) for (let j = 1; j < q.length; j++) if (q[j] === alt) q[j] = alt + n; else if (q[j] > alt) q[j] += n; } d.nodes.splice(i + 1, 0, ...neu);
}

/** Dieselbe Schleife, ein wenig anders: ein Umlauf mehr oder weniger, oder eine Zahl im Körper verstellt */
function abwandeln(rnd, d) { const e = { nodes: d.nodes.map((q) => q.slice()), t: d.t.slice(), rt: d.rt, w: d.w }, C = e.nodes.filter((q) => q[0] === K); if (!C.length || rnd() < 0.5) { const w = d.w + (rnd() < 0.5 ? 1 : -1); e.w = w < 2 ? 3 : w > UMLAEUFE ? UMLAEUFE - 1 : w; } else { const q = C[Math.floor(rnd() * C.length)]; q[1] = zahl(q[1] * Math.exp((rnd() - 0.5) * 0.9) + (rnd() - 0.5) * 0.1); } return e; }

/** Ein freier Einfall: zwei bis fünf gewürfelte Schritte, die vom Zustand, einem Parameter und dem Umlauf abhängen dürfen */
function einfall(rnd, rt, lib) {
  const t = [rt, F], arten = [rt, F, F], m = 2, nodes = [], n = 2 + Math.floor(rnd() * 4), W = EINFACH; for (let k = 0; k < 40 && nodes.filter((q) => q[0] > KV).length < n; k++) { const op = W[Math.floor(rnd() * W.length)], o = OPS[op], q = [op]; for (let j = 0; j < o.ar; j++) { if (rnd() < 0.3) { nodes.push([K, zahl(rnd() < 0.6 ? rnd() * 2 - 0.4 : rnd() * 8 - 2)]); arten.push(F); q.push(m + nodes.length); } else q.push(j === 0 && rnd() < 0.6 ? (nodes.length ? m + nodes.length : 0) : Math.floor(rnd() * arten.length)); } const r = resType(op, q.slice(1).map((x) => arten[x]), lib); if (r < 0) continue; nodes.push(q); arten.push(r); }
  if (!nodes.length || arten.at(-1) !== rt) return null; const ab = new Set([0]); nodes.forEach((q, i) => { if (q[0] > KV && q.slice(1).some((a) => ab.has(a))) ab.add(m + 1 + i); }); return ab.has(m + nodes.length) ? { nodes, t, rt, w: UMLAUF[Math.floor(rnd() * UMLAUF.length)] } : null;
}
const EINFACH = ['add', 'add', 'mul', 'mul', 'sub', 'sin', 'sin', 'abs', 'fract', 'mix', 'min', 'max', 'smooth', 'div', 'sat'].map((n) => OP[n]);

const GERADE = new Set([OP.neg, OP.add, OP.sub, OP.mul, OP.div, OP.mix, OP.vec, OP.x, OP.y, OP.z]);
/** Hängt das Ergebnis krumm vom Zustand ab, oder zählt der Umlauf mit? */
function krumm(d) {
  const m = d.t.length, zust = new Set([0]), umlauf = new Set([m]); let k = false; d.nodes.forEach((q, i) => { const r = m + 1 + i; if (q[0] <= KV) return; const a = q.slice(1), s = a.map((x) => zust.has(x)); if (s.some(Boolean)) { zust.add(r); if (!GERADE.has(q[0]) || (q[0] === MUL && s[0] && s[1]) || (q[0] === DIV && s[1]) || (q[0] === MIX && s[2] && (s[0] || s[1]))) k = true; } if (a.some((x) => umlauf.has(x))) umlauf.add(r); }); return k || umlauf.has(m + d.nodes.length);
}
/** Ist es wirklich eine Schleife? Ausgerollt muss sie mit jedem Umlauf wachsen, und sie muss mehr tun als strecken und verschieben */
export function echt(d, lib) {
  if (!krumm(d)) return false;
  const sig = { in: d.t.map((t, i) => ({ n: `p${i}`, t, lo: -4, hi: 4 })), out: [{ n: 'r', t: d.rt, lo: -1e9, hi: 1e9 }], mem: 0, B: d.t.length, init: [] }, gross = (w) => { const L = { get: (x) => (x === LIB - 1 + 1e6 ? { ...d, w } : lib?.get(x)) }; const c = canon({ sig, nodes: [[LIB - 1 + 1e6, ...d.t.map((_, i) => i)]], outs: [d.t.length] }, L); return c ? c.nodes.filter((q) => q[0] > KV).length : 0; }, eins = gross(1), alle = gross(d.w), je = eins || d.nodes.filter((q) => q[0] > KV).length;
  return alle >= eins + (d.w - 1) * Math.max(1, je * 0.6);                                   // beim ersten Umlauf ist der Zähler null, manches fällt da noch weg
}

/** Eine Schleife aus der Bibliothek der App, neu geprüft: nur Grundbefehle, erlaubte Umläufe, wirklich eine Schleife. null: unbrauchbar */
function alsSchleife(x, lib) {
  const q = x?.q, t = x?.t; if (!lib || !Array.isArray(q) || !q.length || q.length > 60 || !Array.isArray(t) || !t.length || t.some((k) => k !== F && k !== VEKTOR) || !x.w || q.some((s) => !Array.isArray(s) || !(s[0] < LIB))) return null;
  const d = { nodes: q.map((s) => s.slice()), t: t.slice(), rt: x.r === VEKTOR ? VEKTOR : F, w: x.w }, id = lib.leihe(d); if (!id) return null; lib.zurueck(id); return echt(d, lib) ? d : null;
}

export class Spielwiese {
  /** @param {object} o { rnd, lib } – die Bibliothek, in der Bewährtes landet */
  constructor({ rnd, lib }) { this.rnd = rnd; this.lib = lib; this.an = true; this.je = new Map(); this.neu = []; this.frueher = []; }
  /** Von früher, aus der Bibliothek (erinnerung.js): Schleifen, die niemand mehr benutzte. Sie bekommen dieselbe Probe wie ein neuer Einfall. @returns {number} */
  erinnere(L) { this.frueher = []; for (const x of Array.isArray(L) ? L.slice(0, 12) : []) { const d = alsSchleife(x, this.lib); if (d) this.frueher.push(d); } return this.frueher.length; }
  _zahl(id) { let z = this.je.get(id); if (!z) this.je.set(id, (z = { hier: [0, 0], sonst: [0, 0] })); return z; }

  /** Anteil der Kinder eines Bereichs, die hier entstehen: Gewinn je Messung hier gegen den auf dem gewöhnlichen Weg, beide laufend gemessen */
  anteil(id) { const { hier: [n, w], sonst: [m, v] } = this._zahl(id); if (n < 40 || m < 200) return ANFANG; const b = v / m, a = (w + 12 * b) / (n + 12); return Math.min(ANTEIL[1], Math.max(ANTEIL[0], ANFANG * (a / Math.max(1e-5, b)) ** 1.5)); }
  /** Darf ein Werk mit eigener Schleife in die Sammlung? Nur, wenn es seine Mutter übertrifft */
  taugt(e, ma) { return e.note > ma.note + 1e-6; }

  /** Vielleicht ein Kind von p mit einer Schleife. @returns {object|null} { p, leih: Nummer der geliehenen Funktion oder 0, ruf: Nummer der benutzten } */
  kind(p, max, wo) {
    const { rnd, lib } = this; if (!this.an || !lib || rnd() >= this.anteil(wo)) return null; const x = rnd(), B = p.sig.B, S = lib.schleifen, kopie = () => ({ sig: p.sig, nodes: p.nodes.map((q) => q.slice()), outs: p.outs.slice() });
    // Bewährtes wiederzuverwenden gelingt viel öfter als ein neuer Einfall: Je mehr es davon gibt, desto öfter geschieht das
    const voll = Math.min(1, S.length / 4); if (x < 0.2 * voll) { const da = p.nodes.map((q, i) => [q, i]).filter(([q]) => q[0] >= LIB && lib.get(q[0])?.w); if (da.length) { const [q, i] = da[Math.floor(rnd() * da.length)], e = abwandeln(rnd, lib.get(q[0])), id = echt(e, lib) ? lib.leihe(e) : 0, k = kopie(); if (!id) return null; k.nodes[i][0] = id; return { p: k, leih: id, ruf: id }; } }
    if (x < 0.75 * voll) {
      // Eine bewährte Funktion an einer anderen Stelle, in einem anderen Programm
      const t = types(p, lib), L = lebend(p), d = this._gute(S), W = p.nodes.map((q, i) => i).filter((i) => L[i] && p.nodes[i][0] > KV && t[B + i] === d.rt); if (!W.length || p.nodes.length + 5 > max) return null; return this._setz(kopie(), t, W[Math.floor(rnd() * W.length)], d, 0);
    }
    if (x > 0.96) { const t = types(p, lib), L = lebend(p), W = p.nodes.map((q, i) => i).filter((i) => L[i] && p.nodes[i][0] > KV); if (!W.length || p.nodes.length + 3 > max) return null; const i = W[Math.floor(rnd() * W.length)], von = this.frueher.length && rnd() < 0.5 ? this.frueher.filter((d) => d.rt === t[B + i]) : [], e = von.length ? structuredClone(von[Math.floor(rnd() * von.length)]) : einfall(rnd, t[B + i], lib); if (!e || !echt(e, lib)) return null; const id = lib.leihe(e); if (!id) return null; e.id = id; return this._setz(kopie(), t, i, lib.get(id), id); }
    const s = schleife(rnd, p, lib); if (!s || !echt(s.d, lib)) return null; const id = lib.leihe(s.d); if (!id) return null; const k = kopie(); k.nodes[s.i] = [id, ...s.args]; return { p: k, leih: id, ruf: id };
  }
  /** Lässt den Wert von Schritt i durch die Funktion d laufen, bevor er weitergeht. Die übrigen Parameter: Zahlen oder frühere Werte */
  _setz(k, t, i, d, leih) {
    const { rnd } = this, B = k.sig.B, pos = i + 1, neu = [], args = [B + i]; for (let j = 1; j < d.t.length; j++) { const fr = []; for (let r = 0; r < B + i; r++) if (t[r] === d.t[j]) fr.push(r); if (d.t[j] === F && (rnd() < 0.4 || !fr.length)) { neu.push([K, zahl(rnd() * 2 - 0.5)]); args.push(B + pos + neu.length - 1); } else if (fr.length) args.push(fr[Math.floor(rnd() * fr.length)]); else { neu.push([KV, zahl(rnd()), zahl(rnd()), zahl(rnd())]); args.push(B + pos + neu.length - 1); } }
    neu.push([d.id, ...args]); const n = neu.length, von = B + pos, ziel = von + n - 1; for (let s = pos; s < k.nodes.length; s++) { const q = k.nodes[s]; if (q[0] > KV) for (let j = 1; j < q.length; j++) if (q[j] === B + i) q[j] = ziel; else if (q[j] >= von) q[j] += n; } for (let s = 0; s < k.outs.length; s++) if (k.outs[s] === B + i) k.outs[s] = ziel; else if (k.outs[s] >= von) k.outs[s] += n; k.nodes.splice(pos, 0, ...neu); return { p: k, leih, ruf: d.id };
  }
  /** Welche Funktion wird angewandt? Wer in anderen Programmen Erfolg hatte, kommt öfter dran; Unerprobtes bekommt seine Chance */
  _gute(S) { let b = null, bv = -1; for (let k = 0; k < 6; k++) { const d = S[Math.floor(this.rnd() * S.length)], v = ((d.gut || 0) + 1) / ((d.mal || 0) + 6) + 0.25 / Math.sqrt((d.mal || 0) + 1) * this.rnd(); if (v > bv) { bv = v; b = d; } } return b; }

  /** Nach der Messung. gut: kam das Werk in die Sammlung? Erst jetzt wird aus Geliehenem Eigenes */
  urteil(x, gut, gewinn, id, von = '') { const { lib } = this, h = this._zahl(id).hier; h[0]++; h[1] += gewinn; if (h[0] > 1200) { h[0] /= 2; h[1] /= 2; } const d = lib.get(x.ruf); if (d) { d.mal = (d.mal || 0) + 1; if (gut) d.gut = (d.gut || 0) + 1; } if (!x.leih) return; if (gut) { lib.behalte(x.leih, von); this.neu.push(x.leih); if (this.neu.length > 40) this.neu.shift(); } else lib.zurueck(x.leih); }
  /** Ein Entwurf wurde gar nicht erst gemessen */
  verwirf(x) { if (x?.leih) this.lib.zurueck(x.leih); }
  /** Erfolg des gewöhnlichen Wegs, zum Vergleich */
  daneben(gewinn, id) { const s = this._zahl(id).sonst; s[0]++; s[1] += gewinn; if (s[0] > 4000) { s[0] /= 2; s[1] /= 2; } }
}

/** Eine Funktion zum Lesen: „kewagon(s, a) = 3-mal: s ← …“. i ist der Umlauf, von 0 an */
export function lies(d, lib) {
  const N = [...d.t.map((_, i) => (d.w && !i ? 's' : 'abcdefg'[d.w ? i - 1 : i])), ...(d.w ? ['i'] : [])], sym = { add: '+', sub: '-', mul: '*', div: '/' }, ex = N.slice(), ohne = (e) => { if (!e.startsWith('(') || !e.endsWith(')')) return e; let t = 0; for (let i = 0; i < e.length - 1; i++) { if (e[i] === '(') t++; else if (e[i] === ')') t--; if (!t) return e; } return e.slice(1, -1); };
  for (const q of d.nodes) { const o = q[0] < LIB ? OPS[q[0]].name : lib?.get(q[0])?.name || '?', a = q[0] <= KV ? [] : q.slice(1).map((r) => ex[r]); ex.push(q[0] === K ? (q[1] < 0 ? `(${q[1]})` : String(q[1])) : q[0] === KV ? `vec3(${q.slice(1).join(', ')})` : sym[o] ? `(${a[0]} ${sym[o]} ${a[1]})` : o === 'neg' ? `-${a[0]}` : `${o}(${a.map(ohne).join(', ')})`); }
  const kopf = `${d.name || 'neu'}(${(d.w ? N.slice(0, -1) : N).join(', ')})`, r = ohne(ex[ex.length - 1]); return d.w ? `${kopf} = ${d.w} × s ← ${r}` : `${kopf} = ${r}`;
}

/**
 * Was gibt es Neues von GENESIS selbst? Für das Tagebuch, höchstens zwei Zeilen je Epoche: ein Gehirn, das seine Größe geändert
 * hat (wachstum.js), und eine eigene Funktion, sobald sie sich in mehreren Werken bewährt hat.
 * @param {object} studio  @param {object} lib  @returns {object[]} { kind: 'gehirn' | 'funktion', … }
 */
export function neuigkeiten(studio, lib) {
  const aus = []; for (const d of Object.values(studio.dom)) { const w = d.hirn?.wuchs; if (!w?.neu) continue; w.neu = false; const t = w.taten.at(-1); if (t && t.art !== 'schub') aus.push({ kind: 'gehirn', bereich: d.id, art: t.art, wie: t.wie, S: d.hirn.netz.S.slice(1, -1), besser: t.besser, zurueck: !!t.zurueck }); }
  const W = lib?.wiese, L = (W?.neu || []).map((id) => lib.get(id)).filter((d) => d && !d.leih && d.uses > 2).sort((a, b) => b.uses - a.uses); if (L[0]) W.neu = W.neu.filter((id) => id !== L[0].id); if (L[0]) aus.push({ kind: 'funktion', name: L[0].name, von: L[0].from, text: lies(L[0], lib), uses: L[0].uses }); return aus.slice(0, 2);
}
