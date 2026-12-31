// Geräte: ein zweites Fach, in dem GENESIS baut, belastet und zerlegt.
//
// Ein Bauplan ist eine Reihe von Teilen auf einem Strang, vom Antrieb zur Last: [['welle', 3], ['trommel', 10], ['seil', 4]]. Die Zahl ist das
// Maß (Zentimeter; beim Seil Millimeter; beim Zahnkranz die Zahl der Zähne). Der Prüfstand rechnet aus, was geschieht: Drehmoment gegen
// Last, Zeit in kleinen Schritten, und welches Teil zuerst nachgibt. Er kennt die Namen der Aufgaben nicht und erklärt nichts; er misst.
//
// Von selbst weiß GENESIS nur, welche Teile es gibt und in welchen Maßen. Dass ein Zahnkranz und eine Klinke zusammen etwas können, das keines
// der beiden allein kann, steht nirgends.

import { summe53 } from './sprache.js';

const G = 9.81, PI = Math.PI;
/** Teile und die Maße, in denen es sie gibt */
export const TEILE = { welle: [2, 3, 4, 5, 6, 8, 10, 12], trommel: [6, 10, 16], seil: [3, 4, 6, 8, 12, 16], uebersetzung: [2, 4, 8], zahnkranz: [8, 16, 24], klinke: [1, 1.5, 2, 3, 4, 6], schwungrad: [20, 40], lager: [2, 4] };
/** Was ein Teil aushält. welle, klinke: Moment in Nm; seil: Kraft in N */
const haelt = { welle: (d) => 1.6 * d ** 3, klinke: (d) => 12 * d ** 3, seil: (d) => 62 * d * d }, masse = { welle: (d) => 0.5 * d * d, trommel: (r) => 0.05 * r * r, seil: (d) => 0.03 * d * d, uebersetzung: (i) => 1.5 * i, zahnkranz: (n) => 0.1 * n, klinke: (d) => 0.25 * d * d, schwungrad: (r) => 0.03 * r * r, lager: (d) => 0.2 * d };
export const plankennung = (P) => `werk:${summe53(JSON.stringify(P)).slice(0, 10)}`;

/**
 * Baut den Plan auf und lässt ihn laufen.
 * @param {object} A Betrieb { last: kg, moment: Nm am Antrieb, takt: [an, aus] Sekunden oder 0 (stetig), aus: Sekunde des Ausfalls oder −1, zeit: s, hoehe: m,
 *   start: Winkel, bei dem die Last schon hängt }
 * @returns {{ hoch, ende, rueck, bruch, spitze, masse, schritte, verlauf }} rueck: wie weit die Last nach dem Ausfall des Antriebs zurücksank
 */
export function pruefstand(P, A, { verlauf = false } = {}) {
  const mass = (t) => P.find((q) => q[0] === t)?.[1] ?? null, d = { welle: mass('welle'), trommel: mass('trommel'), seil: mass('seil') }, gewicht = P.reduce((s, [t, m]) => s + (masse[t]?.(m) || 0), 0);
  if (!d.welle || !d.trommel || !d.seil) return { hoch: 0, ende: 0, rueck: 0, bruch: 'unvollständig', spitze: {}, masse: gewicht, schritte: 1, verlauf: [] };
  const r = d.trommel / 100, vorTrommel = P.slice(0, P.findIndex((q) => q[0] === 'trommel')), i = vorTrommel.reduce((s, q) => (q[0] === 'uebersetzung' ? s * q[1] : s), 1);
  // Eine Klinke greift nur, wenn sie neben einem Zahnkranz sitzt
  const k = P.findIndex((q, j) => q[0] === 'klinke' && (P[j - 1]?.[0] === 'zahnkranz' || P[j + 1]?.[0] === 'zahnkranz')), zahn = k < 0 ? 0 : (2 * PI) / (P[k - 1]?.[0] === 'zahnkranz' ? P[k - 1][1] : P[k + 1][1]), kMax = k < 0 ? 0 : haelt.klinke(P[k][1]); let greift = k >= 0;
  const Ml = A.last * G * r, I = 0.3 + A.last * r * r + (mass('schwungrad') || 0) ** 2 * 4e-4, reib = 0.04 * Ml / (1 + (mass('lager') || 0)) + 0.2, dt = 0.02, n = Math.round(A.zeit / dt), oben = A.hoehe ? A.hoehe / r : Infinity, spitze = { welle: 0, seil: 0, klinke: 0 }, V = [];
  let th = A.start || 0, w = 0, rast = greift ? Math.floor(th / zahn) * zahn : 0, hoch = th, beimAusfall = null, bruch = null;
  for (let s = 0; s < n && !bruch; s++) {
    const t = s * dt, aus = A.aus >= 0 && t >= A.aus, an = !aus && (!A.takt || t % (A.takt[0] + A.takt[1]) < A.takt[0]), Ma = an ? (A.moment * i) / (1 + 0.15 * Math.max(0, w) * i) : 0; if (aus && beimAusfall === null) beimAusfall = th;
    let M = Ma - Ml; M -= Math.sign(w || M) * Math.min(reib, Math.abs(w) > 1e-3 ? reib : Math.abs(M)); const a = M / I; w += a * dt; let neu = th + w * dt; if (neu > oben) { neu = oben; w = 0; } if (neu < 0) { neu = 0; w = 0; }
    if (greift) { while (neu >= rast + zahn) rast += zahn; if (neu < rast) { spitze.klinke = Math.max(spitze.klinke, Ml - Ma); if (Ml - Ma > kMax) { greift = false; bruch = 'klinke'; } else { neu = rast; w = 0; } } }
    const gehalten = greift && Math.abs(neu - rast) < 1e-9; spitze.welle = Math.max(spitze.welle, an ? Math.max(Ma, neu > 0 ? Ml : 0) : gehalten ? Ml : 0); spitze.seil = Math.max(spitze.seil, neu > 0 || Ma > Ml ? A.last * (G + Math.max(0, a * r)) : 0);
    if (spitze.welle > haelt.welle(d.welle)) bruch = 'welle'; else if (spitze.seil > haelt.seil(d.seil)) bruch = 'seil'; th = neu; hoch = Math.max(hoch, th); if (verlauf && s % 10 === 0) V.push([Number(t.toFixed(2)), Number((th * r).toFixed(3))]);
  }
  const ende = bruch === 'welle' || bruch === 'seil' ? 0 : th; return { hoch: hoch * r, ende: ende * r, rueck: (bruch ? hoch - ende : beimAusfall === null ? 0 : Math.max(0, beimAusfall - ende)) * r, bruch, spitze, masse: gewicht, schritte: n, verlauf: V };
}

/**
 * Prüft eine Baugruppe für sich allein, ohne zu wissen, wozu sie gebaut wurde: Eine Last hängt schon, niemand treibt an, und es wird schwerer.
 * Das Ergebnis beschreibt ihre Wirkung in Zahlen; danach lässt sich suchen, gleich aus welchem Gerät sie stammt.
 * @returns {{ faktor: Verstärkung des Moments, spiel: Weg rückwärts bis zum Halt (Bogenmaß; −1: hält nicht), haeltBis: Nm, schritte }}
 */
export function pruefeGruppe(P) {
  let n = 0; const mit = [['welle', 12], ...P.filter((q) => !['welle', 'trommel', 'seil'].includes(q[0])), ['trommel', 10], ['seil', 16]], haenge = (nm) => { n++; const e = pruefstand(mit, { last: nm / (G * 0.1), moment: 0, takt: 0, aus: 0, zeit: 3, start: 20.05 }); return e.bruch ? Infinity : (e.hoch - e.ende) / 0.1; };
  const frei = haenge(1), haelt1 = frei < 1.5; let bis = 0; if (haelt1) for (let m = 2; m <= 1500; m *= 1.2) { if (haenge(m) > 1.5) break; bis = m; } return { faktor: P.reduce((s, q) => (q[0] === 'uebersetzung' ? s * q[1] : s), 1), spiel: haelt1 ? Number(frei.toFixed(3)) : -1, haeltBis: Number(bis.toFixed(1)), schritte: n };
}
/** Alle zusammenhängenden Baugruppen eines Plans, ohne die drei Teile, die jeder Strang braucht */
export function gruppen(P) { const L = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j <= P.length; j++) { const g = P.slice(i, j).filter((q) => !['welle', 'trommel', 'seil'].includes(q[0])); if (g.length && j - i <= 3 && g.length === j - i) L.push(g); } return L; }

/** Eine Forderung an ein Gerät. gut(r): erfüllt? woran(r): was gemessen wurde, wenn nicht */
export function beurteile(r, F) {
  if (r.bruch === 'unvollständig') return { gut: false, mangel: 'unvollständig' }; if (r.bruch) return { gut: false, mangel: 'bruch', teil: r.bruch, brauchte: r.spitze[r.bruch] }; if (r.hoch < F.hoehe * 0.98) return { gut: false, mangel: 'zu niedrig', fehlt: F.hoehe - r.hoch }; if (F.rueck !== undefined && r.rueck > F.rueck) return { gut: false, mangel: 'sinkt zurück', um: r.rueck }; if (F.endet && r.ende < F.hoehe * 0.95) return { gut: false, mangel: 'bleibt nicht oben', um: F.hoehe - r.ende }; return { gut: true, mangel: null };
}

const BASIS = [['welle', 0], ['trommel', 0], ['seil', 0]];
/**
 * Entwirft ein Gerät für eine Forderung. Ohne Bibliothek bleibt nur Probieren: erst wenige Teile, dann mehr, jedes in allen Maßen. Mit
 * Bibliothek fragt GENESIS vor dem Probieren: Kann schon etwas, was hier gebraucht wird? Gesucht wird nach gemessener Wirkung, nie nach Namen.
 * @param {object} F Forderung { betrieb, hoehe, rueck?, endet? }
 * @param {object} hilfe { gruppen: [{ id, v, plan, wirkung }] (halten), kraft: dasselbe (verstärken), dicke: (teil, faktor) → Maßfaktor | null, ganze: [{ id, v, plan }] }
 */
export function entwirf(F, { hilfe = null, versuche = 4000, r = Math.random, melde = () => {} } = {}) {
  let n = 0, schritte = 0; const P = [], teste = (plan, warum) => { n++; const e = pruefstand(plan, F.betrieb), u = beurteile(e, F); schritte += e.schritte; P.push({ nr: n, plan, warum, ergebnis: u, masse: e.masse }); return { e, u }; }, ende = (plan, wie, mehr = {}) => ({ plan, wie, versuche: n, schritte, protokoll: P, ...mehr });
  // Maße einstellen: Kommt die Last nicht hoch genug, wird die Übersetzung größer. Bricht ein Teil, wird es kräftiger. Kennt GENESIS eine Regel, rechnet sie das Maß aus, sonst steigt sie Stufe um Stufe
  const richte = (S, warum) => { let plan = S.map(([t, d]) => [t, d || TEILE[t][t === 'trommel' ? 1 : 0]]), wie = []; for (let q = 0; q < 40 && n < versuche; q++) { const { u, e } = teste(plan, warum); if (u.gut) return { plan, e, wie }; if (u.mangel === 'zu niedrig') { const j = plan.findIndex((x) => x[0] === 'uebersetzung'), L = TEILE.uebersetzung, da = plan[j]?.[1], d = j < 0 ? 0 : L[L.indexOf(da) + 1]; if (d) { plan = plan.map((x, i) => (i === j ? [x[0], d] : x)); wie.push(`uebersetzung ${da} → ${d}`); continue; } } if (u.mangel !== 'bruch') return { plan, u, e }; const j = plan.findIndex((x) => x[0] === u.teil), L = TEILE[u.teil], da = plan[j][1]; let d = L[L.indexOf(da) + 1]; const regel = hilfe?.dicke?.(u.teil); if (regel) { const z = L.find((x) => regel(x / da, u.haeltJetzt ?? e.grenze?.[u.teil] ?? null, u.brauchte, da)); if (z) d = z; } if (!d) return { plan, u, e, amEnde: true }; plan = plan.map((x, i) => (i === j ? [x[0], d] : x)); wie.push(`${u.teil} ${da} → ${d}`); } return { plan, u: { gut: false, mangel: 'Budget' } }; };
  for (const g of hilfe?.ganze || []) { const { u } = teste(g.plan, `bekannt: ${g.id}`); if (u.gut) return ende(g.plan, 'wiedergefunden', { aus: [g] }); }
  let best = richte(BASIS, 'einfachster Strang'); if (best.u === undefined) return ende(best.plan, 'einfach'); melde(best.u.mangel);
  // Was fehlt? Die Beobachtung sagt es: Hebt sich die Last gar nicht, fehlt Kraft; steigt sie und bleibt nicht oben, fehlt Halt. Beides darf aus
  // verschiedenen früheren Geräten kommen
  if (hilfe) {
    const Ml = F.betrieb.last * G * 0.1, hebt = !!best.e && best.e.hoch > 0.01, halt = (hilfe.gruppen || []).filter((g) => g.wirkung.spiel >= 0).sort((a, b) => (a.wirkung.haeltBis < Ml ? 1 : 0) - (b.wirkung.haeltBis < Ml ? 1 : 0) || a.wirkung.spiel - b.wirkung.spiel), kraft = (hilfe.kraft || []).filter((g) => g.wirkung.faktor > 1), K1 = halt.map((h) => [h]), K2 = kraft.map((k) => [k]), K3 = kraft.flatMap((k) => halt.map((h) => [k, h]));
    for (const L of hebt ? [...K1, ...K3, ...K2] : [...K3, ...K2, ...K1]) { const S = [['welle', 0], ...L.flatMap((g) => g.plan), ['trommel', 0], ['seil', 0]], x = richte(S, `mit ${L.map((g) => g.id).join(' und ')}`); if (x.u === undefined) return ende(x.plan, L.length > 1 ? 'zwei bekannte Baugruppen verbunden' : 'mit bekannter Baugruppe', { aus: L, anpassung: x.wie }); }
  }
  // Von vorn: immer mehr Teile, jede Zusammensetzung, jedes Maß der neuen Teile
  const frei = ['uebersetzung', 'zahnkranz', 'klinke', 'schwungrad', 'lager']; for (let z = 1; z <= 3; z++) { const geh = function* (L) { if (L.length === z) { yield L; return; } for (const t of frei) for (const d of TEILE[t]) yield* geh([...L, [t, d]]); }; for (const L of geh([])) { if (n >= versuche) return ende(null, 'aufgegeben'); const x = richte([['welle', 0], ...L, ['trommel', 0], ['seil', 0]], `${z} weitere Teile`); if (x.u === undefined) return ende(x.plan, 'erfunden', { teile: z }); } }
  void r; return ende(null, 'nicht gefunden');
}
export const HAELT = haelt;
