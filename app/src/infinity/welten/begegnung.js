// Begegnungen entwerfen – und nachprüfen, ob man sie spielen kann.
//
//   Entwurf      sieben Orte in einem Hof, ein Tor, jemand davor, ein paar Dinge, eine Aussage, eine Spur. Eine Zeile aus kleinen Zahlen
//   Prüfspieler  geht jeden möglichen Verlauf durch: Gibt es mindestens zwei wirklich verschiedene Wege? Kann man sich so verrennen, dass es nie mehr aufgeht, auch nach Weggehen und Wiederkommen?
//                Widerspricht eine Aussage der Welt, ohne dass eine Spur sie widerlegt?
//   Drei Wege zu Neuem, gleicher Aufwand: feste Geschichten mit neuem Anstrich · zufällige Mischungen · GENESIS mit Gedächtnis (merkt sich, was schon da war und woran es klemmte)
//
// Der Prüfspieler kennt die Regeln, der Entwerfer nicht: Er erfährt nur, was herauskam.

/** Orte: 0 Eingang, 1 Hof, 2 Nische links, 3 Nische rechts, 4 vor dem Tor, 5 Winkel hinter der Mauer, 6 Kammer hinter dem Tor (Ziel) */
export const WEGE = [[1], [0, 2, 3, 4], [1, 5], [1], [1, 6], [2], [4]], TORE = ['last', 'klang', 'dunkel', 'bringen'], WAECHTER = ['niemand', 'hoert', 'scheu', 'begehrt'], DINGE = ['kiste', 'flasche', 'teller', 'laterne'], FOLGEN = ['bleibt offen', 'jemand zieht mit', 'ein Ding fehlt oben', 'es klopft später zurück', 'der Wächter erkennt dich'];
/** Entwurf: tor (1–2 Bedingungen), waechter, dinge [[Art, Ort]], platte, glocke (Orte), aussage (welche Bedingung behauptet wird), spur (Ort oder −1), zerbricht, heim (Dinge kehren beim Weggehen zurück), folge */
export const saetze = (r) => Math.floor(r() * 1e9);
const eins = (r, L) => L[Math.floor(r() * L.length)];
export function wuerfle(r) { const n = 1 + Math.floor(r() * 3), tor = [eins(r, TORE)]; if (r() < 0.55) { const b = eins(r, TORE); if (b !== tor[0]) tor.push(b); } return { tor, waechter: eins(r, WAECHTER), dinge: Array.from({ length: n }, () => [eins(r, DINGE), eins(r, [1, 2, 3, 5])]), platte: eins(r, [2, 3, 4, 5]), glocke: eins(r, [1, 2, 3, 5]), aussage: eins(r, TORE), spur: r() < 0.6 ? eins(r, [1, 2, 3, 5]) : -1, zerbricht: r() < 0.5 ? 1 : 0, heim: r() < 0.5 ? 1 : 0, folge: Math.floor(r() * FOLGEN.length) }; }

// ───────────────────────────────────────────────────────────────── Die kleine Welt ──
/** Zustand als Zeile: Ort, was ich trage, Orte der Dinge (7 = zerbrochen, 8 = in der Hand), Licht, Ort des Wächters, seine Ruhe, Schläge */
const start = (E) => ({ o: 0, h: -1, d: E.dinge.map((q) => q[1]), l: 1, w: E.waechter === 'niemand' ? -1 : 4, t: 0, k: 0 }), zeile = (S) => `${S.o}${S.h + 1}${S.d.join('')}${S.l}${S.w + 1}${S.t}${S.k}`;
const offen = (E, S) => E.tor.some((b) => (b === 'last' ? E.dinge.some(([a], i) => a === 'kiste' && S.d[i] === E.platte) || (S.o === E.platte && E.platte === 4) : b === 'klang' ? S.k >= 2 : b === 'dunkel' ? !S.l && !E.dinge.some(([a], i) => a === 'laterne' && (S.d[i] === 4 || (S.d[i] === 8 && S.o === 4))) : E.dinge.some(([a], i) => a === 'teller' && (S.d[i] === 4 || (S.d[i] === 8 && S.o === 4)))));
/** Alle Züge: [Name, neuer Zustand] */
function zuege(E, S) {
  const aus = [], neu = (n, f) => { const T = { ...S, d: S.d.slice() }; f(T); // Der Wächter: hört → geht zum Geräusch und kommt nach zwei Zügen zurück; scheu → weicht, solange Licht bei ihm ist; begehrt → geht zu Laterne oder Teller
    if (T.w >= 0) { if (E.waechter === 'hoert') { if (T.laut !== undefined) { T.w = T.laut; T.t = 2; } else if (T.t > 0) T.t--; else T.w = 4; } else if (E.waechter === 'scheu') { T.w = (T.l && T.o === 4) || E.dinge.some(([a], i) => a === 'laterne' && T.d[i] === 4) ? 5 : 4; } else if (E.waechter === 'begehrt') { const i = E.dinge.findIndex(([a], j) => (a === 'teller' || a === 'laterne') && T.d[j] < 6 && T.d[j] !== 4); T.w = i >= 0 && T.d[i] !== E.dinge[i][1] ? T.d[i] : 4; } } delete T.laut; aus.push([n, T]); };
  for (const z of WEGE[S.o]) { if (z === 6 && (!offen(E, S) || S.w === 4)) continue; if (z === 0) { neu('fort', (T) => { T.o = 0; T.k = 0; T.t = 0; if (T.w >= 0) T.w = 4; if (E.heim) E.dinge.forEach((q, i) => { if (T.d[i] !== 8) T.d[i] = q[1]; }); }); continue; } neu(`geh${z}`, (T) => { T.o = z; }); }
  E.dinge.forEach(([a], i) => { if (S.d[i] === S.o && S.h < 0 && a !== 'kiste') neu(`nimm_${a}`, (T) => { T.h = i; T.d[i] = 8; }); if (a === 'kiste' && S.d[i] === S.o && S.o !== 0) for (const z of WEGE[S.o]) if (z !== 0 && z !== 6) neu(`schieb_${z}`, (T) => { T.d[i] = z; T.o = z; }); }); if (S.h >= 0) { const a = E.dinge[S.h][0]; if (S.o !== 0) neu(`leg_${a}`, (T) => { T.d[S.h] = S.o; T.h = -1; }); for (const z of WEGE[S.o]) if (z !== 0 && z !== 6) neu(`wirf_${a}`, (T) => { T.d[S.h] = E.zerbricht && a !== 'laterne' ? 7 : z; T.h = -1; T.laut = z; if (z === E.glocke) T.k = Math.min(2, T.k + 1); }); }
  neu('licht', (T) => { T.l = 1 - T.l; }); if (S.o === E.glocke) neu('schlag', (T) => { T.laut = S.o; T.k = Math.min(2, T.k + 1); }); if (E.waechter === 'hoert' && S.o !== 0) neu('warte', () => {}); return aus;
}
/** Der Mechanismus, der einen Weg trägt: womit das Tor aufging und was den Wächter fortbrachte */
const spurVon = (E, S) => { const T = E.tor.filter((b) => offen({ ...E, tor: [b] }, S)), w = S.w < 0 ? '-' : E.waechter; return T.map((b) => `${b}+${w}`); };
/** Alles durchspielen. konto: { n } so viele Zustände darf der Prüfspieler ansehen. @returns {object|null} null: Vorrat aus */
export function pruefe(E, konto) {
  const S0 = start(E), M = new Map([[zeile(S0), { S: S0, v: null, n: null, i: 0 }]]), Q = [zeile(S0)], ziel = new Map(), vor = new Map(); let i = 0; while (i < Q.length) { if (konto.n-- <= 0) return null; if (i > 4000) break; const k = Q[i++], { S } = M.get(k); if (S.o === 6) continue; for (const [n, T] of zuege(E, S)) { const z = zeile(T); if (!vor.has(z)) vor.set(z, []); vor.get(z).push(k); if (!M.has(z)) { M.set(z, { S: T, v: k, n, i: M.get(k).i + 1 }); Q.push(z); } if (T.o === 6) for (const m of spurVon(E, S)) if (!ziel.has(m)) ziel.set(m, { k: z, zuege: M.get(k).i + 1 }); } }
  // Sackgassen: erreichbare Zustände, von denen kein Weg mehr zum Ziel führt, auch nicht über Weggehen und Wiederkommen
  const gut = new Set([...M].filter(([, m]) => m.S.o === 6).map(([k]) => k)), R = [...gut]; while (R.length) { const k = R.pop(); for (const v of vor.get(k) || []) if (!gut.has(v)) { gut.add(v); R.push(v); } } const tot = [...M.keys()].filter((k) => !gut.has(k)), weg = (k) => { const L = []; for (let m = M.get(k); m?.v !== null && m; m = M.get(m.v)) L.unshift(m.n); return L; };
  const wahr = E.tor.includes(E.aussage); return { loesbar: ziel.size > 0, wege: [...ziel].map(([m, z]) => ({ m, zuege: z.zuege, weg: weg(z.k) })), zustaende: M.size, tot: tot.length, beispielTot: tot.length ? weg(tot.sort((a, b) => M.get(a).i - M.get(b).i)[0]) : null, widerspruch: !wahr && E.spur < 0, irrtum: !wahr };
}
/** Annahme: mindestens zwei tragende Wege, keine Sackgasse, kein unauflösbarer Widerspruch, nicht in drei Schritten fertig */
export const nimmt = (P) => !!P && P.loesbar && P.wege.length >= 2 && !P.tot && !P.widerspruch && Math.max(...P.wege.map((w) => w.zuege)) >= 5;
/** Woran man zwei Begegnungen unterscheidet: die Wege, wer davor steht, ob jemand irrt */
export const kennung = (E, P) => `${P.wege.map((w) => w.m).sort().join('|')}/${E.waechter}/${P.irrtum ? 'irrt' : 'stimmt'}`;

// ───────────────────────────────────────────────────────────────── Drei Entwerfer ──
export const FEST = [{ tor: ['last', 'klang'], waechter: 'hoert', dinge: [['kiste', 1], ['flasche', 2]], platte: 3, glocke: 5, aussage: 'last', spur: 2, zerbricht: 0, heim: 1, folge: 3 }, { tor: ['bringen', 'dunkel'], waechter: 'scheu', dinge: [['teller', 5], ['laterne', 2]], platte: 3, glocke: 1, aussage: 'klang', spur: 5, zerbricht: 0, heim: 1, folge: 1 }, { tor: ['klang', 'bringen'], waechter: 'begehrt', dinge: [['teller', 2], ['laterne', 3]], platte: 5, glocke: 3, aussage: 'klang', spur: -1, zerbricht: 0, heim: 1, folge: 2 }];
/** Züge an einem Entwurf: eine Kleinigkeit ändern */
export function aendere(E, r) { const F = JSON.parse(JSON.stringify(E)), N = wuerfle(r), k = eins(r, ['tor', 'waechter', 'dinge', 'platte', 'glocke', 'aussage', 'spur', 'zerbricht', 'heim', 'folge']); if (k === 'dinge' && r() < 0.6) { const i = Math.floor(r() * F.dinge.length); if (r() < 0.5) F.dinge[i] = [eins(r, DINGE), eins(r, [1, 2, 3, 5])]; else if (F.dinge.length < 3) F.dinge.push([eins(r, DINGE), eins(r, [1, 2, 3, 5])]); else F.dinge.splice(i, 1); if (!F.dinge.length) F.dinge.push(['kiste', 1]); } else F[k] = N[k]; return F; }
/** Merkmale, an denen GENESIS lernt, woran es klemmt. Sie bekommt nur diese Nummern und das Ergebnis */
export const merkmale = (E) => [E.zerbricht, E.heim, E.spur < 0 ? 1 : 0, ...TORE.map((q) => (E.tor.includes(q) ? 1 : 0)), ...WAECHTER.map((q) => (E.waechter === q ? 1 : 0)), ...DINGE.map((q) => (E.dinge.some((d) => d[0] === q) ? 1 : 0)), E.tor.length > 1 ? 1 : 0, ...TORE.map((q) => (E.aussage === q ? 1 : 0)), E.dinge.some((d) => d[0] === 'kiste' && d[1] === 5) ? 1 : 0, E.platte === 4 ? 1 : 0];
export class Entwerfer {
  constructor(art, r, gedaechtnis = null) { this.art = art; this.r = r; this.A = gedaechtnis?.A ? gedaechtnis.A.map((q) => ({ ...q })) : []; this.K = new Set(this.A.map((q) => q.k)); this.N = gedaechtnis?.N ? gedaechtnis.N.map((q) => q.slice()) : null; this.n = 0; this.log = []; }
  /** Aussicht nach allem, was sie erlebt hat: Paare von Merkmalen, die gemeinsam auftraten */
  _aussicht(E) { if (!this.N) return 0; const m = merkmale(E); let s = 0, n = 0; for (let i = 0; i < m.length; i++) { if (!m[i]) continue; for (let j = i; j < m.length; j++) { if (!m[j]) continue; const [a, b] = this.N[i * m.length + j]; s += Math.log((a + 1) / (a + b + 4)); n++; } } return s / (n || 1); }
  schlag() { const r = this.r; if (this.art === 'fest') { const E = JSON.parse(JSON.stringify(FEST[this.n++ % FEST.length])); E.folge = Math.floor(r() * FOLGEN.length); return E; } if (this.art === 'zufall') return wuerfle(r); // Gedächtnis: mehrere Ideen, von denen sie nur die aussichtsreichste und fremdeste spielen lässt
    let b = null, bs = -1e9; for (let i = 0; i < 9; i++) { const V = this.A.length && r() < 0.5 ? this._vorbild() : null; let E = V ? V.E : wuerfle(r); if (V) for (let q = 0, n = 2 + Math.floor(r() * 3); q < n; q++) E = aendere(E, r); this._von ||= new WeakMap(); if (V) this._von.set(E, V); const fremd = this.A.length ? Math.min(...this.A.map((q) => { const a = merkmale(E), c = merkmale(q.E); return a.reduce((s, x, k) => s + (x !== c[k] ? 1 : 0), 0); })) : 3, s = this._aussicht(E) + 0.14 * Math.min(6, fremd) + 0.12 * r(); if (s > bs) { bs = s; b = E; } } return b; }
  /** Vorbilder, aus denen schon oft nur dasselbe wurde, treten zurück */
  _vorbild() { let b = null, bs = -1; for (let i = 0; i < 3; i++) { const q = eins(this.r, this.A), s = this.r() / (1 + (q.matt || 0)); if (s > bs) { bs = s; b = q; } } return b; }
  lerne(E, P) { const gut = nimmt(P); if (this.art === 'gedaechtnis') { const m = merkmale(E); this.N ||= Array.from({ length: m.length * m.length }, () => [0, 0]); for (let i = 0; i < m.length; i++) if (m[i]) for (let j = i; j < m.length; j++) if (m[j]) this.N[i * m.length + j][gut ? 0 : 1]++; } const k = P.loesbar ? kennung(E, P) : null; const neu = gut && !this.K.has(k); const V = this._von?.get(E); if (V) V.matt = (V.matt || 0) + (neu ? -0.3 : 0.5); if (neu) { this.K.add(k); this.A.push({ E, k, wege: P.wege }); } return { gut, neu, k }; }
  /** Eine Runde mit festem Aufwand. @returns Bilanz */
  laufe(konto) { const Z = { entworfen: 0, spielbar: 0, verschieden: 0, wiederholt: 0, sackgassen: 0, widerspruch: 0, wege: 0, unloesbar: 0 }, K = { n: konto }; while (K.n > 0) { const E = this.schlag(), P = pruefe(E, K); if (!P) break; Z.entworfen++; if (!P.loesbar) Z.unloesbar++; if (P.tot) Z.sackgassen++; if (P.widerspruch) Z.widerspruch++; const L = this.lerne(E, P); if (L.gut) { Z.spielbar++; Z.wege += P.wege.length; if (L.neu) Z.verschieden++; else Z.wiederholt++; } else if (P.tot && !this.tot) this.tot = { E, P }; } return Z; }
}
