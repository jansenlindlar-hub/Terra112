// Was jemandem fehlt. Aus dem Zustand der Welt wird eine Aufgabe, und aus jeder Lösung ein neuer Zustand.
//
// Eine Not ist kein Text, sondern eine Prüfung: Steht im Umkreis Wasser? Ist noch einer seiner Art da? Solange die Antwort nein ist, besteht sie, und sobald sie
// ja wird, ist sie gestillt – gleich, wie es dazu kam. Darum gibt es zu jeder mehrere Wege: GENESIS etwas bauen lassen, etwas bringen, jemanden hinführen.
// Bevor eine Aufgabe ausgesprochen wird, muss für mindestens zwei dieser Wege feststehen, dass sie hier wirklich gehen (bauer.js · _wege).
//
//   wer    tier oder mensch · was: welche Fähigkeit fehlt (KANN) · r: so nah muss sie sein [m] · wege: was der Spieler tun kann · ding: was man dafür bringen kann

import { WT } from './werkteile.js';

const M = (s) => new Set(s.split(' '));
/** Welche Dinge was können. Für Erfindungen antworten ihre Teile, für alles andere sein Rezept oder Bauwerk */
export const KANN = {
  wasser: { r: M('brunnenhaus laufbrunnen wasserfall teich quelltopf wassermuehle springbrunnen oase'), b: M('brunnen garten'), gibt: M('wasser trinkwasser'), st: M('wasser') },
  licht: { r: M('taschenlampe gluehbirne diskokugel lampe standlaterne leuchtpilz kerze lagerfeuer ofen stern mond sonne leuchtboje ampel'), b: M('leuchtturm'), gibt: M('licht leuchten'), st: M('licht neon glut lava'), merk: ['leuchtet', 'brennt', 'glimmt'] },
  feuer: { r: M('lagerfeuer ofen grill herd'), b: M(''), gibt: M('waerme'), st: M('glut lava'), merk: ['brennt'] },
  essen: { r: M('brot pizza burger donut banane erdbeere karotte melone apfel torte kuerbis eistuete baeckerei cafe gasthaus suppe spaghetti kaese wurst pommes sandwich sushi steak keks muffin brezel croissant waffel honig schokolade picknick grill pfanne eiswagen birne kirsche weintraube orange_ zitrone ananas tomate gurke kartoffel brokkoli nuss apfelbaum orangenbaum kornfeld'), b: M('garten'), gibt: M('nahrung'), st: M('') },
  klang: { r: M('orgel harfe glocke buehne klavier trommel gitarre uhr glockenhaus gong trompete geige akkordeon radio plattenspieler lautsprecher mikrofon theater'), b: M(''), gibt: M('klang'), st: M('') },
  dach: { r: M('haus zelt campingzelt pavillon pilzhaus iglu baumhaus gasthaus scheune hofscheune hotel cafe laden baeckerei hexenhaus schule museum'), b: M('burg palast turm kirche tempel dorf haus leuchtturm muehle'), gibt: M('wohnen'), st: M('') },
};
/** Kann dieser Gedanke das, oder etwas, das an ihm hängt? */
export function kannD(d, was, tiefe = 0) {
  const K = KANN[was]; if (!d || !K || tiefe > 4) return false; if ((d.r && K.r.has(d.r)) || (d.b && K.b.has(d.b)) || (d.st && K.st.has(d.st)) || (K.merk || []).some((k) => d[k])) return true; if (d.erf && d.erf.n.some((n) => WT[n]?.gibt.some((g) => K.gibt.has(g)))) return true; if (d.siedl && was === 'dach') return true; return (d.an || []).some((a) => kannD(a.d, was, tiefe + 1));
}
export const NOETE = {
  durst: { wer: 'tier', was: 'wasser', r: 26, wege: ['bauen', 'fuehren'] },
  hunger: { wer: 'mensch', was: 'essen', r: 20, wege: ['bauen', 'bringen'], ding: { r: 'brot', gr: 1.3 } },
  allein: { wer: 'tier', was: 'gleich', r: 17, wege: ['bauen', 'fuehren'] },
  verirrt: { wer: 'tier', was: 'mutter', r: 13, wege: ['fuehren', 'holen'] },
  kalt: { wer: 'mensch', was: 'feuer', r: 13, wege: ['bauen', 'bringen'], ding: { r: 'kerze', gr: 0.5, brennt: 1 } },
  still: { wer: 'mensch', was: 'klang', r: 20, wege: ['bauen', 'bringen'], ding: { r: 'gitarre', gr: 1.2 } },
  dunkel: { wer: 'mensch', was: 'licht', r: 16, wege: ['bauen', 'bringen'], ding: { r: 'standlaterne' } },
  verloren: { wer: 'mensch', was: 'ding', r: 4, wege: ['bringen', 'bauen'] },
};
export const NAMEN = Object.keys(NOETE);
/** Was jemand verlieren kann */
export const VERLIERBAR = ['buch', 'schluessel', 'krone', 'ring', 'teleskop', 'gitarre', 'hut', 'schirm', 'pokal', 'uhr', 'anker', 'muschel'];

/**
 * Fehlt es (noch)? U: Umgebung { nass(x, z, r): Süßwasser, neu(was, x, z, r): kann das hier etwas, das nicht GENESIS selbst hingestellt hat?, gleich(w, r), wesen(i), habeDing(d, x, z, r) }, n: { t, w, zu, ding }, q: wem { x, z }
 * @returns {string|null} null: Es fehlt; sonst, wie es dazu kam: 'bauen', 'fuehren', 'bringen', 'holen'
 */
export function gestillt(n, q, U) {
  const N = NOETE[n.t], { x, z } = q; if (n.gab) return 'bringen';
  if (n.t === 'durst') return U.neu('wasser', x, z, N.r) ? 'bauen' : U.nass(x, z, 11) ? 'fuehren' : null;
  if (n.t === 'allein') { const g = U.gleich(q, N.r, n.zu); return !g ? null : n.zu && g.i === n.zu ? 'fuehren' : 'bauen'; }
  if (n.t === 'verirrt') { const m = U.wesen(n.zu); return m && Math.hypot(m.x - x, m.z - z) < N.r + (m.h || 1) ? (q.modus === 'folgt' || Math.hypot(x - n.x, z - n.z) > 20 ? 'fuehren' : 'holen') : null; }
  if (n.t === 'verloren') return U.habeDing(n.ding, x, z, 16) ? 'bauen' : null;
  return U.neu(N.was, x, z, N.r) ? 'bauen' : null;
}
