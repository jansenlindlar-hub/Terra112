// Die Einsatzorte mit ihren Fällen: zum Lernen, zum Bestätigen und – getrennt davon – zum Prüfen. Die Prüffälle bekommt GENESIS nie zu sehen.
import { ORTE, alsFunktion } from '../../app/src/kern/einsatz.js';
import { ausduennen, guete } from '../../app/src/kern/auswahl.js';
import { BAUTEN, baustelle, bisher, faelle, nahfaelle } from './bauwerke.mjs';
import { aufzeichnen, laufe, rueckstand, vorschlaege } from './planung.mjs';
import { woerterfaelle, zaehle } from './sprache_faelle.mjs';
import { aufzeichnenRat, pruefeRat } from './rat_faelle.mjs';
import { ABLAUF, wartezeit, werkstatt } from './versuch_b.mjs';
import { zufall } from '../../app/src/kern/sprache.js';

const mittel = (L) => L.reduce((a, b) => a + b, 0) / L.length;
/** saat verschiebt alle Fälle; gleiche Saat, gleiche Fälle */
export function einsatzorte(saat = 1, { klein = false } = {}) {
  const O = [], ort = (n, x) => O.push({ ort: n, ...ORTE[n], ...x }), g = klein ? 0.5 : 1, je = (n) => Math.max(4, Math.round(n * g));
  { const L = faelle(je(10), saat * 100 + 4), B = faelle(je(10), saat * 100 + 5); ort('bauhuette.reihenfolge', { lernen: L, bestaetigen: B, schaden: baustelle, bisher: mittel(B.map((f) => baustelle(f, bisher(f)))) }); }
  // Sechs Bauwerke zum Lernen, vier andere zum Bestätigen
  { const I = BAUTEN.map((_, i) => i), a = I.filter((i) => (i * 7 + saat) % 10 < 6), b = I.filter((i) => !a.includes(i)); ort('bauhuette.nahstufe', { budget: 1e8, lernen: nahfaelle(a), bestaetigen: nahfaelle(b), bisher: 1 }); }
  { const n = je(16), v = (saat - 1) * 1000; ort('erfinder.hinstellen', { lernen: ausduennen(aufzeichnen(v, v + n), 7), bestaetigen: ausduennen(aufzeichnen(v + n, v + 2 * n), 7), bisher: 1 }); }
  { const n = je(40), v = (saat - 1) * 1000 + 300, B = vorschlaege(v + n, v + 2 * n); ort('erfinder.reihenfolge', { lernen: vorschlaege(v, v + n), bestaetigen: B, schaden: (f, w) => rueckstand(f, Array.from(w, (_, i) => i).sort((a, b) => w[b] - w[a] || a - b)), bisher: mittel(B.map((f) => rueckstand(f, f.w.map((_, i) => i)))) }); }
  { const n = je(60), v = (saat - 1) * 1000; ort('rat.bauen', { lernen: aufzeichnenRat(v, v + n), bestaetigen: aufzeichnenRat(v + n, v + 2 * n), bisher: 1 }); }
  { const L = woerterfaelle(saat * 10 + 1, { vertippt: je(700), richtig: je(700) }), B = woerterfaelle(saat * 10 + 2, { vertippt: je(700), richtig: je(700) }); ort('gespraech.tippfehler', { budget: 2e8, lernen: L, bestaetigen: B, bisher: B.alt.verdreht / B.aufwand.reduce((a, b) => a + b, 0) }); }
  // Kein Ort im Programm, sondern ein anderes Fach: Arbeitsschritte mit Vorgängern (Versuch B). Bisher: das Kürzeste zuerst
  { const r = zufall(saat * 71 + 9), L = Array.from({ length: je(24) }, () => werkstatt(r)), B = Array.from({ length: je(24) }, () => werkstatt(r)); ort('planung.abfolge', { art: 'rang', frage: 'Welcher Arbeitsschritt kommt als Nächstes dran?', merkmale: ABLAUF, lernen: L, bestaetigen: B, schaden: wartezeit, bisher: mittel(B.map((f) => wartezeit(f, f.d.map((x) => -x)))) }); }
  return O;
}
/** Fremde Fälle, die beim Rundgang nicht vorkamen. @returns {{ vorher, nachher }} kleiner ist besser */
export function pruefeOrt(ort, t, saat = 1, { zahl = 1 } = {}) {
  const f = t ? alsFunktion(t) : null; if (ort === 'bauhuette.reihenfolge') { const T = faelle(300 * zahl, saat * 100 + 77), r = (q) => q.J.map((_, i) => f(q.posten.map((p) => p[i]))); return { faelle: T.length, vorher: mittel(T.map((q) => baustelle(q, bisher(q)))), nachher: mittel(T.map((q) => baustelle(q, r(q)))) }; }
  if (ort === 'erfinder.reihenfolge') { const T = vorschlaege(saat * 5000, saat * 5000 + 300 * zahl), r = (q) => { const w = q.w.map((_, i) => f(q.posten.map((p) => p[i]))); return w.map((_, i) => i).sort((a, b) => w[b] - w[a] || a - b); }; return { faelle: T.length, vorher: mittel(T.map((q) => rueckstand(q, q.w.map((_, i) => i)))), nachher: mittel(T.map((q) => rueckstand(q, r(q)))) }; }
  if (ort === 'erfinder.hinstellen') { const A = [], B = [], a = [], b = []; for (let i = 0; i < 100 * zahl; i++) { const w = saat * 5000 + 2000 + i, [x, y] = i % 2 ? [laufe(w), laufe(w, { regel: f })] : ((y) => [laufe(w), y])(laufe(w, { regel: f })); A.push(x.w); B.push(y.w); a.push(x.ms); b.push(y.ms); } return { faelle: A.length, vorher: mittel(a), nachher: mittel(b), gueteVorher: mittel(A), gueteNachher: mittel(B), schlechter: A.filter((v, i) => B[i] < v - 0.01).length }; }
  if (ort === 'bauhuette.nahstufe') { const F = nahfaelle(BAUTEN.map((_, i) => i)), m = F.aufwand.map((_, i) => f(F.posten.map((p) => p[i]))), g = guete(m, F); return { faelle: F.aufwand.length, vorher: 1, nachher: g.anteil, verlust: g.verlust }; }
  if (ort === 'gespraech.tippfehler') { const T = woerterfaelle(saat * 10 + 3, { vertippt: 1500 * zahl, richtig: 1500 * zahl }), n = zaehle(T, (x) => f(x) > 0); return { faelle: T.aufwand.length, vorher: T.alt.verdreht / n.falscheMoeglich, nachher: n.verdreht / n.falscheMoeglich, erkanntVorher: T.alt.erkannt / T.alt.moeglich, erkanntNachher: n.erkannt / n.moeglich, zahlen: { vorher: T.alt, nachher: n } }; }
  if (ort === 'rat.bauen') return pruefeRat((x) => f(x) > 0, saat * 5000 + 4000, 120 * zahl);
  if (ort === 'planung.abfolge') { const r = zufall(saat * 177 + 5), T = Array.from({ length: 300 * zahl }, () => werkstatt(r)); return { faelle: T.length, vorher: mittel(T.map((q) => wartezeit(q, q.d.map((x) => -x)))), nachher: mittel(T.map((q) => wartezeit(q, q.d.map((_, i) => f(q.posten.map((p) => p[i])))))) }; } return null;
}
