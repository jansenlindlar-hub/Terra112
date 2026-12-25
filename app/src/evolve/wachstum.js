// Das Gehirn wächst: Es ändert seine Größe selbst, und nur, wenn es davon nachweislich klüger wird.
//
// BREITER   Neue Knoten entstehen dort, wo der Fehler bleibt. Aus den letzten Beispielen wird abgelesen, welche Mischung ihrer
//           Eingänge am stärksten mit dem Rest zusammenhängt, den die nächste Schicht noch falsch macht (die Richtungen des
//           größten Gefälles, wie bei GradMax, Evci u. a. 2022). Ihre Ausgänge beginnen bei null: Im Augenblick des Einbaus
//           rechnet das Netz genau dasselbe wie vorher (der Gedanke von Net2Net, Chen u. a. 2016).
// TIEFER    Eine neue Schicht reicht zuerst alles unverändert weiter: jeder Knoten eins zu eins, so weit angehoben, dass er im
//           geraden Teil der Kennlinie liegt; die nächste Schicht zieht die Anhebung wieder ab.
// SCHLANKER Knoten, die nichts mehr beitragen, fallen weg. Was sie im Mittel beitrugen, übernimmt der Grundwert der nächsten Schicht.
//
// SCHUB     Manchmal fehlt kein Platz, sondern Schwung: dasselbe Netz, das eine Weile kräftiger lernt. Auch Neues bekommt ihn mit.
// ÜBEN      Oder es fehlt Übung: Zu jeder Messung kommen mehr Erinnerungen an frühere Werke. Eine Übung kostet einen Bruchteil einer
//           Messung; zu viele, und das Netz lernt auswendig. Wie viele sich lohnen, ist in jedem Bereich anders. RUHEN: wieder weniger.
//
// PROBE     Der Umbau lernt zuerst nur nebenher. Jedes neue Beispiel ist für beide Netze eine Prüfung, bevor eines daraus lernt.
//           Erst wenn der Abstand sicher ist (und den Mehraufwand wert), löst das neue Netz das alte ab; sonst verschwindet es.
// RÜCKWEG   Das abgelöste Netz bleibt noch eine Weile stehen. Trifft es später frische Beispiele besser, kommt es zurück.
// GRENZE    Höchstens drei verborgene Schichten, höchstens 224 Knoten je Schicht, höchstens 96 000 Gewichte: Das passt aufs Telefon.
//           Auch alle Gehirne zusammen haben eine Grenze, sonst passten sie nicht mehr in den Speicher des Geräts.
//           Diese Zahlen stehen in umbau/grenzen.js, wo GENESIS sie nicht umschreiben kann.

import { NETZ as GRENZE, netzErlaubt as formGueltig } from '../umbau/grenzen.js';

const { max, min, sqrt, floor } = Math, vier = (n) => (n + 3) & ~3;
export { GRENZE, formGueltig };
const ARTEN = ['breit1', 'breit2', 'tief', 'schlank', 'schub', 'ueben', 'ruhen'], UEBEN = 7, ERST = 1200, RUHE = 400, BLOCK = 250, WARM = 2, FENSTER = 4, PROBE = 3000, NACHHER = [500, 500], SPITZE = 0.002;
/** Lernrate eines Netzes mit Schub: Sie beginnt hoch und klingt über rund tausend Werke auf das Übliche ab */
export const rate = (netz, r) => { if (!(netz.schub > 0.01)) return r; const v = r + max(0, SPITZE - r) * netz.schub; netz.schub *= 0.996; return v; };

/** So viele Gewichte hat ein Netz dieser Form (ohne Füllstellen) – das ist auch sein Rechenaufwand je Vorhersage */
export const gewichte = (S) => { let n = 0; for (let l = 0; l + 1 < S.length; l++) n += (S[l] + 1) * S[l + 1]; return n; };
/** Aufwand je Messung: einmal das Neue, dazu die Erinnerungen */
const aufwand = (netz) => gewichte(netz.S) * (1 + (netz.ueb || 1));

/** Zieht ein Netz in eine andere Form um. von[s][i]: welcher Knoten der alten Schicht dort steht, −1: ein neuer (alles null).
    alt.quelle(l): aus welcher Gewichtslage; das Gedächtnis des Lernens (Adam) zieht mit um */
function umzug(alt, S, von, quelle) {
  const neu = new alt.constructor(S, 0, alt.k); neu.t = alt.t; neu.ueb = alt.ueb || 1; if (alt.g) neu.lernzeug(); const f = alt.k.f; for (let l = 0; l + 1 < S.length; l++) { const q = quelle(l); if (q < 0) continue; const A = alt.L[q], N = neu.L[l], za = alt.S[q], zn = S[l]; for (const [wa, wn] of alt.g ? [[alt.w, neu.w], [alt.m1, neu.m1], [alt.m2, neu.m2]] : [[alt.w, neu.w]]) for (let j = 0; j < N.o; j++) { const jo = von[l + 1][j]; if (jo < 0) continue; const a = wa + A.at + jo * A.s, b = wn + N.at + j * N.s; for (let i = 0; i < zn; i++) { const io = von[l][i]; if (io >= 0) f[b + i] = f[a + io]; } f[b + zn] = f[a + za]; } } return neu;
}
const reihe = (n) => Array.from({ length: n }, (_, i) => i);

/** Neue Knoten in der verborgenen Schicht h (ab 1). V: ihre Eingangsgewichte samt Grundwert. Das Ergebnis des Netzes bleibt gleich */
export function breiter(alt, h, V) { const S = alt.S.slice(), n = S[h]; S[h] += V.length; const von = alt.S.map(reihe); von[h] = [...von[h], ...V.map(() => -1)]; const neu = umzug(alt, S, von, (l) => l), f = neu.k.f, L = neu.L[h - 1]; V.forEach((v, j) => f.set(v, neu.w + L.at + (n + j) * L.s)); return neu; }
/** Eine Schicht nach h, die zuerst alles durchreicht. hub: je Knoten so viel, dass sein Wert nie unter null fällt */
export function tiefer(alt, h, hub) {
  const n = alt.S[h], S = [...alt.S.slice(0, h + 1), n, ...alt.S.slice(h + 1)], von = S.map(reihe), neu = umzug(alt, S, von, (l) => (l < h ? l : l === h ? -1 : l - 1)), f = neu.k.f, E = neu.L[h], N = neu.L[h + 1]; for (let i = 0; i < n; i++) { f[neu.w + E.at + i * E.s + i] = 1; f[neu.w + E.at + i * E.s + n] = hub[i]; }
  for (let j = 0; j < N.o; j++) { const z = neu.w + N.at + j * N.s; let s = 0; for (let i = 0; i < n; i++) s += f[z + i] * hub[i]; f[z + n] -= s; } return neu;
}
/** Knoten fallen weg; ihr mittlerer Beitrag geht in den Grundwert der nächsten Schicht */
export function schlanker(alt, h, weg, mittel) { const S = alt.S.slice(), bleibt = reihe(S[h]).filter((i) => !weg.has(i)); S[h] = bleibt.length; const von = alt.S.map(reihe); von[h] = bleibt; const neu = umzug(alt, S, von, (l) => l), f = neu.k.f, A = alt.L[h], N = neu.L[h]; for (let j = 0; j < N.o; j++) { let s = 0; for (const i of weg) s += f[alt.w + A.at + j * A.s + i] * mittel[i]; f[neu.w + N.at + j * N.s + S[h]] += s; } return neu; }

/** Was geschieht in Schicht h auf diesen Beispielen? @returns {{ E, D, A }} Eingänge der Schicht, Fehler der nächsten, eigene Werte – je Beispiel eine Zeile */
function lausche(hirn, netz, h, X, Y) { const n = X.length, se = netz.S[h - 1] + 1, sd = netz.S[h + 1], sa = netz.S[h], E = new Float32Array(n * se), D = new Float32Array(n * sd), A = new Float32Array(n * sa); X.forEach((x, b) => { hirn._bei(x, Y[b], netz); const f = netz.k.f; E.set(f.subarray(netz.a[h - 1], netz.a[h - 1] + se), b * se); D.set(f.subarray(netz.d[h + 1], netz.d[h + 1] + sd), b * sd); A.set(f.subarray(netz.a[h], netz.a[h] + sa), b * sa); }); netz.k.f.fill(0, netz.g, netz.g + netz.n); return { E, D, A, se, sd, sa, n }; }

/** Die Eingangsgewichte neuer Knoten: Richtungen, in denen Eingang und verbliebener Fehler am stärksten zusammenhängen, jede in beide Vorzeichen */
export function keime({ E, D, se, sd, n }, zahl, rnd) {
  const M = new Float64Array(sd * se); for (let b = 0; b < n; b++) for (let j = 0; j < sd; j++) { const d = D[b * sd + j]; if (d) for (let i = 0; i < se; i++) M[j * se + i] += d * E[b * se + i]; } const R = [], V = [];
  for (let r = 0; r < Math.ceil(zahl / 2); r++) {
    let v = Float64Array.from({ length: se }, () => rnd() - 0.5); for (let it = 0; it < 14; it++) { for (const q of R) { let s = 0; for (let i = 0; i < se; i++) s += q[i] * v[i]; for (let i = 0; i < se; i++) v[i] -= s * q[i]; } const u = new Float64Array(sd), w = new Float64Array(se); for (let j = 0; j < sd; j++) for (let i = 0; i < se; i++) u[j] += M[j * se + i] * v[i]; for (let j = 0; j < sd; j++) for (let i = 0; i < se; i++) w[i] += M[j * se + i] * u[j]; let l = 0; for (const x of w) l += x * x; if (!(l > 1e-24)) break; l = 1 / sqrt(l); v = w.map((x) => x * l); }
    R.push(v); const P = new Float64Array(n); let m = 0, q2 = 0; for (let b = 0; b < n; b++) { let s = 0; for (let i = 0; i < se; i++) s += v[i] * E[b * se + i]; P[b] = s; m += s / n; } for (const p of P) q2 += (p - m) ** 2 / n; const maß = 1 / max(1e-4, sqrt(q2)), sortiert = P.slice().sort();
    // Der Knick der Kennlinie liegt mitten in den Beispielen, bei jedem Knoten woanders: So unterscheidet er wirklich etwas
    for (const z of [1, -1]) if (V.length < zahl) { const w = Float32Array.from(v, (x) => x * maß * z); w[se - 1] -= sortiert[floor((0.25 + 0.5 * rnd()) * (n - 1))] * maß * z; V.push(w); }
  } return V;
}

export class Wachstum {
  constructor(hirn) { this.h = hirn; this.probe = null; this.vorher = null; this.ab = ERST; this.pause = RUHE; this.stand = Object.fromEntries(ARTEN.map((k) => [k, [0, 0]])); this.taten = []; this.jung = hirn.netz.S.slice(1, -1).map((n) => new Array(n).fill(0)); this.an = true; this.nur = null; }

  /** Nach jeder Messung. e0, e1: Fehler des jetzigen und des Netzes auf Probe an einem Beispiel, das beide noch nicht kannten */
  weiter(e0, e1, x, y) {
    const { h } = this; if (!this.an) return; if (this.vorher) this._nachher(e0, x, y); if (this.probe) this._urteil(e0, e1); else if (h.k >= this.ab && !h.netz.offen && h.X.length >= 200) this._versuch();
  }
  /** Womit versucht man es als Nächstes? Was bisher gelang, kommt öfter dran; Aussichtsloses selten */
  _wahl(S) { const { rnd } = this.h, letzte = S.length - 2, geht = { breit1: letzte > 1 && S[1] < GRENZE.breit, breit2: S[letzte] < GRENZE.breit, tief: letzte < GRENZE.tief, schlank: this.h.k > 6000, schub: true, ueben: (this.h.netz.ueb || 1) < UEBEN, ruhen: this.h.netz.ueb > 1 }; let b = null, bv = -1; for (const k of this.nur || ARTEN) { if (!geht[k]) continue; const [n, w] = this.stand[k], v = (w + (k === 'breit2' || k === 'ueben' ? 2 : 1)) / (n + 2) + 0.6 * rnd(); if (v > bv) { bv = v; b = k; } } return b; }
  _versuch() {
    const { h } = this, alt = h.netz, S = alt.S, art = this._wahl(S); if (!art) { this.ab = h.k + RUHE; return; } const n = min(256, h.X.length), I = Array.from({ length: n }, () => floor(h.rnd() * h.X.length)), X = I.map((i) => h.X[i]), Y = I.map((i) => h.Y[i]), lage = art === 'breit1' ? 1 : S.length - 2, hoechst = min(GRENZE.gewichte, GRENZE.alle - h.andere), platz = (l, S) => { let k = GRENZE.breit - S[l]; while (k > 0 && gewichte(S.map((x, i) => (i === l ? x + k : x))) > hoechst) k -= 4; return max(0, k); }; let neu = null, wo = lage, wie = 0; const jung = this.jung.map((L) => L.slice());
    if (art === 'schub' || art === 'ueben' || art === 'ruhen') { neu = breiter(alt, lage, []); if (art === 'ueben') neu.ueb = min(UEBEN, 2 * neu.ueb + 1); if (art === 'ruhen') neu.ueb = max(1, (neu.ueb - 1) >> 1); wie = neu.ueb; }
    else if (art === 'schlank') { let b = null; for (let s = 1; s < S.length - 1; s++) { const T = tote(alt, s, lausche(h, alt, s, X, Y)); if (T.weg.size && S[s] - T.weg.size >= GRENZE.schmal && (!b || T.weg.size > b.T.weg.size)) b = { T, s }; } if (b) { wo = b.s; wie = -b.T.weg.size; neu = schlanker(alt, wo, b.T.weg, b.T.mittel); jung[wo - 1] = jung[wo - 1].filter((_, i) => !b.T.weg.has(i)); } }
    else if (art === 'tief') { const L = lausche(h, alt, lage, X, Y), hub = new Float32Array(S[lage]); for (let b = 0; b < n; b++) for (let i = 0; i < S[lage]; i++) hub[i] = max(hub[i], -L.A[b * S[lage] + i]); const T = tiefer(alt, lage, hub.map((x) => x * 1.25 + 0.05)); wo = lage + 1; const k = min(32, platz(wo, T.S)); neu = breiter(T, wo, keime(lausche(h, T, wo, X, Y), k, h.rnd)); wie = neu.S[wo]; T.gibFrei(); jung.splice(wo - 1, 0, new Array(wie).fill(h.k)); }
    else { wie = min(platz(lage, S), vier(max(16, floor(S[lage] / 2)))); if (wie >= 8) { neu = breiter(alt, lage, keime(lausche(h, alt, lage, X, Y), wie, h.rnd)); jung[lage - 1].push(...new Array(wie).fill(h.k)); } }
    if (!neu || (gewichte(neu.S) > hoechst && gewichte(neu.S) > gewichte(S))) { neu?.gibFrei(); this._merke(art, false); return; } if (!['schlank', 'ueben', 'ruhen'].includes(art)) neu.schub = 1; this.probe = { netz: neu, art, wo, wie, jung, n: 0, B: [[0, 0, 0]], mehr: aufwand(neu) / aufwand(alt) - 1 };
  }
  _merke(art, ja) { const s = this.stand[art]; s[0]++; if (ja) s[1]++; this.pause = ja ? RUHE : min(12000, max(1000, this.pause * 1.6)); this.ab = this.h.k + this.pause; }
  /** Der Zweikampf: gepaarter Vergleich auf lauter frischen Beispielen. Es zählen die letzten tausend; die ersten Schritte nach
      einem Umbau sind immer holprig */
  _urteil(e0, e1) {
    const P = this.probe, d = e0 - e1, b = P.B.at(-1); P.n++; b[0] += d; b[1] += d * d; b[2] += e0; if (P.n % BLOCK) return; const L = P.B.slice(WARM).slice(-FENSTER), n = L.length * BLOCK; P.B.push([0, 0, 0]); if (L.length < 2) return; const s = (i) => L.reduce((q, x) => q + x[i], 0), m = s(0) / n, t = m / sqrt(max(1e-12, s(1) / n - m * m) / n), besser = m / max(1e-9, s(2) / n);
    // Wer größer wird, muss sicher besser sein, und umso mehr, je mehr er kostet. Wer kleiner wird, darf nur nicht schlechter sein
    const ja = P.mehr >= 0 ? t > 2.6 && besser > 0.004 + 0.02 * P.mehr : P.n >= 1500 && t > -1 && besser > -0.003, nein = t < -2.6 && P.n >= 1250; if (!ja && !nein && P.n < PROBE) return; this.probe = null; this._merke(P.art, ja); if (!ja) { P.netz.gibFrei(); return; }
    const { h } = this, alt = h.netz; this.vorher?.netz.gibFrei(); this.vorher = { netz: alt, jung: this.jung, n: 0, s: 0, q: 0, tat: null }; alt.gibLernzeugFrei(); h.netz = P.netz; h.version++; this.jung = P.jung; this.taten.push((this.vorher.tat = { k: h.k, art: P.art, wo: P.wo, wie: P.wie, S: P.netz.S.slice(1, -1), besser: Number(besser.toFixed(4)), n: P.n })); if (this.taten.length > 24) this.taten.shift(); this.neu = true;
  }
  /** Eine Weile später: Trifft das alte Netz frische Beispiele jetzt sicher besser, kommt es zurück */
  _nachher(e0, x, y) {
    const V = this.vorher, { h } = this; if (++V.n <= NACHHER[0]) return; const d = e0 - h._miss(x, y, V.netz), n = V.n - NACHHER[0]; V.s += d; V.q += d * d; if (n < NACHHER[1]) return; const m = V.s / n, t = m / sqrt(max(1e-12, V.q / n - m * m) / n); this.vorher = null;
    if (t > 2) { this.probe?.netz.gibFrei(); this.probe = null; h.netz.gibFrei(); h.netz = V.netz; h.version++; this.jung = V.jung; V.tat.zurueck = h.k; this.stand[V.tat.art][1] = max(0, this.stand[V.tat.art][1] - 1); this.neu = true; } else V.netz.gibFrei();
  }

  /** Mitten in einer Probe wird die App geschlossen? Dann geht es beim nächsten Mal dort weiter – sofern der Speicher dafür reicht */
  toJSON() {
    const kurz = (L) => L.map((J) => { const R = []; for (const k of J) if (R.length && R.at(-1)[1] === k) R.at(-1)[0]++; else R.push([1, k]); return R; }), n5 = (x) => Number(x.toPrecision(6)), pack = (q, jung) => ({ S: q.S.slice(1, -1), w: q.toJSON(), u: q.ueb || 1, c: q.schub > 0.01 ? n5(q.schub) : 0, j: kurz(jung) }), passt = this.h.alles <= GRENZE.alle, P = this.probe, V = this.vorher;
    return { u: this.h.netz.ueb || 1, c: this.h.netz.schub > 0.01 ? n5(this.h.netz.schub) : 0, s: this.stand, p: Math.round(this.pause), ab: Math.round(this.ab), t: this.taten, j: kurz(this.jung), ...(passt && P ? { probe: { ...pack(P.netz, P.jung), art: P.art, wo: P.wo, wie: P.wie, n: P.n, B: P.B.map((b) => b.map(n5)), mehr: n5(P.mehr) } } : {}), ...(passt && V ? { vorher: { ...pack(V.netz, V.jung), n: V.n, s: n5(V.s), q: n5(V.q) } } : {}) };
  }
  load(j) {
    const Z = (x, a, b, d) => (Number.isFinite(x) ? min(b, max(a, x)) : d), { h } = this, S = h.netz.S.slice(1, -1), lang = (J, S) => { if (!Array.isArray(J) || J.length !== S.length) return null; const aus = J.map((R) => (Array.isArray(R) ? R : []).slice(0, 400).flatMap((r) => (Array.isArray(r) ? new Array(Z(r[0] | 0, 0, 400, 0)).fill(Z(r[1], 0, 1e9, 0)) : []))); return aus.every((L, i) => L.length === S[i]) ? aus : null; }, uebt = (u) => ([1, 3, 7].includes(u) ? u : 1);
    this.probe?.netz.gibFrei(); this.vorher?.netz.gibFrei(); this.probe = this.vorher = null; h.netz.ueb = uebt(j?.u); h.netz.schub = Z(j?.c, 0, 1, 0); this.jung = S.map((n) => new Array(n).fill(0)); if (!j || typeof j !== 'object') return; for (const k of ARTEN) { const q = j.s?.[k]; if (Array.isArray(q)) this.stand[k] = [Z(q[0], 0, 1e6, 0), Z(q[1], 0, 1e6, 0)]; } this.pause = Z(j.p, RUHE, 12000, RUHE); this.ab = Z(j.ab, 0, 1e9, ERST);
    this.taten = (Array.isArray(j.t) ? j.t.slice(-24) : []).filter((t) => t && ARTEN.includes(t.art) && Array.isArray(t.S)).map((t) => ({ k: Z(t.k, 0, 1e9, 0), art: t.art, wo: Z(t.wo, 1, 4, 1), wie: Z(t.wie, -400, 400, 0), S: t.S.slice(0, 4).map((n) => Z(n, 1, 999, 1)), besser: Z(t.besser, -9, 9, 0), n: Z(t.n, 0, 1e6, 0), ...(Number.isFinite(t.zurueck) ? { zurueck: t.zurueck } : {}) })); this.jung = lang(j.j, S) || this.jung;
    const netz = (x) => { if (!x || typeof x !== 'object' || !formGueltig(x.S, h.n, h.nf + 1)) return null; const J = lang(x.j, x.S), n = J && new h.netz.constructor([h.n, ...x.S, h.nf + 1], 0, h.netz.k); if (!n) return null; if (!n.load(x.w)) { n.gibFrei(); return null; } n.ueb = uebt(x.u); n.schub = Z(x.c, 0, 1, 0); return { netz: n, jung: J }; }, P = j.probe, V = j.vorher;
    if (P && ARTEN.includes(P.art) && Array.isArray(P.B) && P.B.length && P.B.length <= PROBE / BLOCK + 1 && P.B.every((b) => Array.isArray(b) && b.length === 3 && b.every(Number.isFinite)) && Number.isInteger(P.n) && Math.floor(P.n / BLOCK) === P.B.length - 1) { const q = netz(P); if (q) this.probe = { ...q, art: P.art, wo: Z(P.wo, 1, 4, 1), wie: Z(P.wie, -400, 400, 0), n: P.n, B: P.B.map((b) => b.slice()), mehr: aufwand(q.netz) / aufwand(h.netz) - 1 }; }
    if (V && this.taten.length) { const q = netz(V); if (q) this.vorher = { ...q, n: Z(V.n | 0, 0, NACHHER[0] + NACHHER[1], 0), s: Z(V.s, -1e6, 1e6, 0), q: Z(V.q, 0, 1e6, 0), tat: this.taten.at(-1) }; }
  }
}
/** Welche Knoten einer Schicht tragen nichts mehr bei? Beitrag: wie sehr ihr Wert schwankt, mal wie stark er weiterwirkt */
function tote(netz, h, { A, sa, n }) { const f = netz.k.f, L = netz.L[h], m = new Float64Array(sa), v = new Float64Array(sa), c = new Float64Array(sa); for (let b = 0; b < n; b++) for (let i = 0; i < sa; i++) m[i] += A[b * sa + i] / n; for (let b = 0; b < n; b++) for (let i = 0; i < sa; i++) v[i] += (A[b * sa + i] - m[i]) ** 2 / n; for (let j = 0; j < L.o; j++) for (let i = 0; i < sa; i++) c[i] += f[netz.w + L.at + j * L.s + i] ** 2; for (let i = 0; i < sa; i++) c[i] = sqrt(c[i] * v[i]); const mitte = Array.from(c).sort((a, b) => a - b)[sa >> 1], weg = new Set(reihe(sa).filter((i) => c[i] < 0.12 * mitte).sort((a, b) => c[a] - c[b]).slice(0, floor(sa / 4))); return { weg, mittel: m }; }
