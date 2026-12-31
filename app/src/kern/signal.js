// Die eine Frage: ein Versuch, eine Schwelle, ein Bit.
//
// GENESIS hat gesehen, was ein Gerät bei ein paar Läufen anzeigte, und findet dafür mehrere Erklärungen. Gleich muss sie handeln, und je nachdem, welche Erklärung
// stimmt, wäre etwas anderes richtig. Sie darf genau einen Lauf bestellen und eine Schwelle dazu nennen. Zurück kommt ein einziges Bit: Stand die Anzeige am Ende
// darüber, ja oder nein.
//
//   deute      Welche Erklärungen lassen die Beobachtungen zu, und wie viel Glauben verdient jede?
//   plane      Welche Frage? Vorher festgelegt wird: was jede Erklärung antworten würde und wie sie im hellen und im dunklen Fall handelt. Danach ändert sich daran nichts
//   handle     Das Bit kommt, die Lage kommt, und der Plan sagt, was zu tun ist, oder welche Entscheidung offenbleibt
//
// Nach welchem Maß sie unter den möglichen Fragen wählt, ist eine Regel (REGELN). Die starke einfache Wahl trennt möglichst viele Erklärungen. GENESIS hat ihre eigene aus
// Erfahrung gefunden (tools/kern2/signal_lernen.mjs); „gar nicht fragen“ ist dabei eine Möglichkeit unter den anderen.

import { zufall } from './sprache.js';
import { Lauf, funktion, gleichZahl, umfang, werkzeichen } from './merkwerk.js';
import { geschwister } from './geschwister.js';
import { Merksuche } from './merksuche.js';
import { arme, trenner } from './gabel.js';

export const NEIGUNG = 0.55;
/** Alle Erklärungen, die sie mit diesem Budget findet, jede mit ihrem Gewicht. Gleiches Verhalten zählt einmal. Die Reihenfolge der Läufe spielt keine Rolle */
export function deute(V, ke, erlaubt, { budget = 3e6, wissen = {}, hoechst = 60, neigung = NEIGUNG, saat = 5, verwandte = 8 } = {}) {
  const O = V.slice().sort((a, b) => (JSON.stringify(a.e) < JSON.stringify(b.e) ? -1 : 1)), x = new Merksuche(O, ke, { budget: verwandte ? budget * 0.7 : budget, alle: 500, weiter: 1e9, zwillinge: 14, ...wissen }).los(), r = zufall(saat), P = Array.from({ length: 18 }, () => wuerfleLauf(erlaubt, r, 2, 8)); let schritte = x.schritte; const H = [], da = new Map();
  // Zu den besten Erklärungen auch ihre Geschwister, und zu denen noch einmal: Dort steckt, was die Suche als „dasselbe“ weggeworfen hat
  const F = x.funde.slice().sort((a, b) => a.c - b.c); if (verwandte) { const bekannt = new Set(F.map((f) => werkzeichen(f.M))), Q = F.slice(0, verwandte).map((f) => [f, 0]); for (const [f, tief] of Q) { if (schritte > budget * 1.6 || F.length > 400) break; const g = geschwister(f.M, O, { budget: budget * 0.06, da: bekannt }); schritte += g.schritte; for (const M of g.L) { const n = { M, c: umfang(M), wie: 'geschwister' }; F.push(n); if (tief < 1) Q.push([n, tief + 1]); } } }
  for (const f of F) { const L = new Lauf(f.M); let s = ''; for (const e of P) { L.neu(); for (const q of e) s += `${Math.round(L.tu(q) * 1e4)},`; } schritte += P.length * 5 * f.c; const alt = da.get(s); if (alt) { alt.belege++; continue; } const h = { M: f.M, c: f.c, w: 2 ** (-neigung * f.c), L, belege: 1 }; da.set(s, h); H.push(h); }
  H.sort((a, b) => b.w - a.w || a.c - b.c); if (H.length > hoechst) H.length = hoechst; const s = H.reduce((q, h) => q + h.w, 0); for (const h of H) h.w /= s; return { H, schritte, grund: x.grund };
}
export function wuerfleLauf(erlaubt, r, von = 2, bis = 7) { const n = von + Math.floor(r() * (bis - von + 1)); return Array.from({ length: n }, () => { const e = erlaubt.map(([a, b]) => a + Math.floor(r() * (b - a + 1))); return e.length === 1 ? e[0] : e; }); }
/** Alle erlaubten Läufe, wenn es nicht mehr als grenze sind; sonst null */
export function alleLaeufe(erlaubt, laenge, grenze = 6000) { const n = erlaubt.reduce((a, [p, q]) => a * (q - p + 1), 1); let s = 0; for (let i = 1; i <= laenge; i++) { s += n ** i; if (s > grenze) return null; } let E = [[]]; for (const [p, q] of erlaubt) E = E.flatMap((x) => Array.from({ length: q - p + 1 }, (_, i) => [...x, p + i])); const K = E.map((x) => (x.length === 1 ? x[0] : x)), O = []; let L = [[]]; for (let i = 0; i < laenge; i++) { L = L.flatMap((x) => K.map((e) => [...x, e])); O.push(...L); } return O; }
export const endstand = (h, lauf) => { h.L.neu(); let y = 0; for (const e of lauf) y = h.L.tu(e); return y; };

/**
 * Der Rahmen einer Entscheidung.
 * lagen: Läufe, um die es danach gehen kann (null: unbekannt, dann stellt sie sich typische vor) · verlust(handlung, anzeige) → Zahl · handlungen: Zahl oder null (dann heißt handeln: die Anzeige vorhersagen)
 */
export function rahmen({ lagen = null, handlungen = null, verlust = null, erlaubt, saat = 11 }) { const r = zufall(saat); return { lagen: lagen || Array.from({ length: 10 }, () => wuerfleLauf(erlaubt, r, 3, 8)), handlungen, verlust: verlust || ((a, y) => (gleichZahl(a, y) ? 0 : 1)), bekannt: !!lagen }; }
/** Die beste Handlung, wenn nur diese Erklärungen gelten können, und was sie im Mittel kostet (nicht geteilt durch ihr Gewicht) */
export function besteHandlung(H, R, lage) { const Y = H.map((h) => endstand(h, lage)), A = R.handlungen ? Array.from({ length: R.handlungen }, (_, i) => i) : [...new Set(Y.map((y) => Math.round(y * 1e6) / 1e6))]; let best = null; for (const a of A) { let v = 0; for (let i = 0; i < H.length; i++) v += H[i].w * R.verlust(a, Y[i]); if (!best || v < best.v - 1e-12) best = { a, v }; } return best || { a: null, v: 0 }; }
const verlustVon = (H, R) => { if (!H.length) return 0; let s = 0; for (const l of R.lagen) s += besteHandlung(H, R, l).v; return s / R.lagen.length; };

/** Was sie über eine mögliche Frage weiß, bevor sie sie stellt. Lauter einfache Zahlen; was davon zählt, sagt die Regel */
export const FRAGESICHT = ['kleinere Seite nach Zahl', 'kleinere Seite nach Gewicht', 'Verlust ohne Frage', 'Verlust, der im hellen Fall bleibt', 'Verlust, der im dunklen Fall bleibt', 'Kosten der Frage'];
/** Die starke einfache Wahl: möglichst viele Erklärungen trennen */
export const REGELN = { trennen: 'x0', gewicht: 'x1' };
export function sichtDerFrage(q, H, R, jetzt, kosten) { const hell = H.filter((h, i) => q.Y[i] > q.schwelle), dunkel = H.filter((h, i) => !(q.Y[i] > q.schwelle)), w = hell.reduce((s, h) => s + h.w, 0); return { x: [Math.min(hell.length, dunkel.length) / H.length, Math.min(w, 1 - w), jetzt, verlustVon(hell, R), verlustVon(dunkel, R), kosten * q.lauf.length], hell, dunkel }; }

/** Mögliche Fragen: gewürfelte Läufe, Abwandlungen der gesehenen und die kürzesten Trenner der gewichtigsten Erklärungen, jede mit den Schwellen, die etwas trennen */
export function fragenvorrat(H, V, G, r, { zahl = 60, je = 3, paare = 6, budget = 3000 } = {}) {
  const L = [], da = new Set(), nimm = (lauf) => { if (!lauf.length || lauf.length > G.laenge || G.gesperrt?.(lauf)) return; const k = JSON.stringify(lauf); if (da.has(k)) return; da.add(k); L.push(lauf); }; let schritte = 0; const F = [];
  for (let i = 0; i < paare; i++) for (let j = i + 1; j < Math.min(H.length, paare); j++) { const t = trenner(H[i].M, H[j].M, G.erlaubt, { laenge: G.laenge, budget: Math.ceil(budget / 5), gesperrt: G.gesperrt }); schritte += t.schritte; if (t.art === 'trennt') nimm(t.lauf); }
  for (const v of V) { nimm(v.e.slice(0, G.laenge)); const f = v.e.slice(0, G.laenge); f[Math.floor(r() * f.length)] = wuerfleLauf(G.erlaubt, r, 1, 1)[0]; nimm(f); nimm(v.e.slice().reverse().slice(0, G.laenge)); } for (let i = 0; i < zahl * 3 && L.length < zahl; i++) nimm(wuerfleLauf(G.erlaubt, r, 1, Math.min(8, G.laenge)));
  for (const lauf of L) { const Y = H.map((h) => endstand(h, lauf)); schritte += H.reduce((s, h) => s + h.c, 0) * lauf.length; const W = [...new Set(Y.filter((y) => y === y))].sort((a, b) => a - b), S = []; for (let i = 0; i + 1 < W.length; i++) S.push((W[i] + W[i + 1]) / 2); const mitte = S.length > je ? S.map((s) => [Math.abs(Y.filter((y) => y > s).length / Y.length - 0.5), s]).sort((a, b) => a[0] - b[0]).slice(0, je).map((q) => q[1]) : S; for (const schwelle of new Set([...mitte, ...(S.length ? [S[0], S[S.length - 1]] : [])])) F.push({ lauf, schwelle, Y }); } return { F, laeufe: L.length, schritte };
}

/**
 * Plant die eine Frage. regel: Ausdruck über FRAGESICHT, der größte Wert gewinnt; 'zufall' für die Gegenprobe. verzicht: „nicht fragen“ steht mit zur Wahl
 * @returns {{ art: 'frage'|'verzicht'|'unentscheidbar'|'ratlos', lauf, schwelle, erwartet, wennHell, wennDunkel, … }} vollständig, bevor irgendetwas geschieht
 */
export function plane(H, V, G, R, { regel = REGELN.trennen, saat = 1, kosten = 0, verzicht = false, zahl = 60 } = {}) {
  const r = zufall(saat * 6007 + 5); let schritte = 0; if (!H.length) return { art: 'ratlos', grund: 'keine Erklärung', schritte }; const jetzt = verlustVon(H, R), nun = { art: 'verzicht', jetzt, erklaerungen: H, schritte };
  const uneins = R.bekannt ? R.lagen.some((l) => arme(H, [l], (h, x) => (R.handlungen ? besteHandlung([h], R, x).a : endstand(h, x))).length > 1) : H.length > 1; if (!uneins) return { ...nun, grund: 'jede Erklärung legt dieselbe Handlung nahe' };
  if (regel === 'zufall') { const Y0 = V.flatMap((v) => v.o.filter((y) => y !== null)), lo = Math.min(...Y0), hi = Math.max(...Y0); let lauf = null; for (let i = 0; i < 50 && !lauf; i++) { const f = wuerfleLauf(G.erlaubt, r, 1, Math.min(8, G.laenge)); if (!G.gesperrt?.(f)) lauf = f; } return fertig({ lauf, schwelle: lo + (hi - lo) * r(), Y: H.map((h) => endstand(h, lauf)) }, null); }
  const f = funktion(regel), P = fragenvorrat(H, V, G, r, { zahl }); schritte += P.schritte; let best = null, sicht = null; for (const q of P.F) { const s = sichtDerFrage(q, H, R, jetzt, kosten); schritte += H.reduce((a, h) => a + h.c, 0) * R.lagen.length; if (!s.x[0]) continue; const w = f(s.x); if (!Number.isFinite(w)) continue; if (!best || w > best.w + 1e-12 || (Math.abs(w - best.w) <= 1e-12 && q.lauf.length < best.q.lauf.length)) { best = { q, w }; sicht = s; } }
  if (!best) { // Keine Frage trennt etwas. Ist das bewiesen oder nur nicht gefunden?
    // Lässt sich der Versuchsraum ganz aufzählen, wird er aufgezählt: Dann ist „kein erlaubter Versuch trennt sie“ ein Beweis und keine Erschöpfung
    const alle = alleLaeufe(G.erlaubt, G.laenge); if (alle) { let trennt = null; for (const e of alle) { if (G.gesperrt?.(e)) continue; const y = endstand(H[0], e); schritte += H.length * e.length * 3; if (H.some((h) => !gleichZahl(endstand(h, e), y))) { trennt = e; break; } } if (!trennt) return { art: 'unentscheidbar', bewiesen: true, raum: alle.length, geprueft: P.laeufe, erklaerungen: H, jetzt, schritte }; }
    const Z = []; for (let i = 0; i < Math.min(H.length, 5); i++) for (let j = i + 1; j < Math.min(H.length, 5); j++) { const t = trenner(H[i].M, H[j].M, G.erlaubt, { laenge: G.laenge, budget: 30000, gesperrt: G.gesperrt }); schritte += t.schritte; Z.push(t); } return { art: 'unentscheidbar', bewiesen: Z.length > 0 && Z.every((t) => t.art === 'gleich') && H.length <= 5, geprueft: P.laeufe, zustaende: Z.reduce((s, t) => s + t.zustaende, 0), erklaerungen: H, jetzt, schritte };
  } if (verzicht && f([0, 0, jetzt, jetzt, 0, 0]) >= best.w) return { ...nun, schritte, grund: 'die beste Frage ist ihre Kosten nicht wert', beste: { lauf: best.q.lauf, schwelle: best.q.schwelle, sicht: sicht.x } }; return fertig(best.q, sicht);
  function fertig(q, s) { s ||= sichtDerFrage(q, H, R, jetzt, kosten); return { art: 'frage', lauf: q.lauf, schwelle: q.schwelle, erwartet: H.map((h, i) => ({ sagt: q.Y[i], hell: q.Y[i] > q.schwelle, w: h.w })), hellWahrscheinlich: s.hell.reduce((a, h) => a + h.w, 0), wennHell: s.hell, wennDunkel: s.dunkel, sicht: s.x, jetzt, erklaerungen: H, schritte }; }
}

/** Nach dem Bit: Welche Erklärungen bleiben, und was ist in dieser Lage zu tun? offenAb: so viel Glaube darf höchstens gegen die Handlung sprechen */
export function handle(plan, bit, R, lage, { offenAb = 0.35 } = {}) {
  const alle = plan.erklaerungen || [], L = plan.art === 'frage' ? (bit ? plan.wennHell : plan.wennDunkel) : alle, ueberrascht = plan.art === 'frage' && !L.length, H = L.length ? L : alle; if (!H.length) return { art: 'offen', grund: 'keine Erklärung', handlung: null }; const s = H.reduce((q, h) => q + h.w, 0), n = H.map((h) => ({ ...h, w: h.w / s })), b = besteHandlung(n, R, lage), G = arme(n, [lage], (h, x) => (R.handlungen ? besteHandlung([h], R, x).a : endstand(h, x))), sagt = (a) => (R.handlungen ? besteHandlung([a.kopf], R, lage).a : endstand(a.kopf, lage)), dagegen = G.filter((a) => (R.handlungen ? sagt(a) !== b.a : !gleichZahl(sagt(a), b.a))).reduce((q, a) => q + a.w, 0);
  return { art: dagegen > offenAb || ueberrascht ? 'offen' : 'handlung', handlung: b.a, erwarteterVerlust: b.v, sicherheit: 1 - dagegen, zwischen: G.slice(0, 4).map((a) => ({ handlung: sagt(a), glaube: Number(a.w.toFixed(3)) })), geblieben: H, ueberrascht };
}
export { umfang };
