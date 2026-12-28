// Einsatzorte: An welchen Stellen von TERRA eine gefundene Regel arbeiten darf.
//
// Jeder Bereich sagt selbst, welche Entscheidung er trifft, was er davor schon weiß (merkmale), was sich nicht ändern darf (grenzen) und wie es
// bisher geht. GENESIS liest diese Liste (rundgang.js) und sucht sich selbst, wo eine ihrer Regeln nützt. Im Betrieb gilt nur, was in freigaben.js
// für genau diesen Bereich als erprobt steht; sonst läuft das bisherige Verfahren.
//
//   regel(ort)            die freigegebene Regel als Funktion über den Merkmalen, oder null: dann macht der Aufrufer weiter wie bisher
//   schalte(ort, false)   eine Stelle abschalten (gilt bis zum Neuladen); schalte('alles', false): alle. In der Adresse: ?kern=aus
//
// Hier wird nicht gesucht. Fertige Ausdrücke werden einmal in Funktionen übersetzt; ein Aufruf kostet danach weit unter einer Mikrosekunde.

import { FREIGABEN } from './freigaben.js';
import { funktion } from './funktion.js';

/** Rang: der größte Wert kommt zuerst dran. Auswahl: über null heißt ja */
export const ORTE = {
  'bauhuette.reihenfolge': { art: 'rang', frage: 'Welcher Bauauftrag kommt zuerst dran?', merkmale: ['sichtbare Fläche', 'Fehler jetzt', 'Fehler danach', 'Dauer', 'Abstand'], bisher: 'das Nächste zuerst', grenzen: ['höchstens zwei Aufträge zugleich', 'die Nahstufe erst, wenn es eine fernere Stufe gibt', 'nicht im Zeichnen, sondern im Rechenfaden'] },
  'bauhuette.nahstufe': { art: 'auswahl', frage: 'Braucht dieses Bauwerk schon die feinste Stufe?', merkmale: ['Bildpunkte je Meter', 'Halbmesser', 'Tausend Dreiecke der Fernstufe', 'Höhe'], bisher: 'ja, sobald es näher als 250 m ist', grenzen: ['unter 40 m immer (Zusammenstoß und Innenräume)', 'nie weiter als bisher', 'sichtbarer Unterschied höchstens 1,5 Helligkeitsstufen über dem, der bisher bei 250 m hingenommen wird'] },
  'bauhuette.voraus': { art: 'merkregel', frage: 'Welches Bauwerk soll schon fein gerechnet werden, solange kein Auftrag wartet?', merkmale: ['Rang', 'Abstand', 'Winkel', 'sichtbare Fläche', 'Dauer', 'Merker', 'Merker davor'], stroeme: 4, takt: 0.5, bisher: 'keines, und was den Platz unter den drei nächsten verliert, wird sofort verworfen', grenzen: ['höchstens drei feine Stufen über die nötigen hinaus', 'nur wenn kein Auftrag wartet', 'nie weiter als 250 m', 'im Rechenfaden, nicht im Zeichnen', 'unter Last ruht es'] },
  'erfinder.hinstellen': { art: 'auswahl', frage: 'Lohnt es sich, diesen Entwurf hinzustellen und zu messen?', merkmale: ['steht fest', 'Bestes bisher', 'größter Zuschlag der Form', 'Zahl der Teile'], bisher: 'ja, immer', grenzen: ['dieselbe Zahl von Entwürfen je Wunsch', 'der gewählte Entwurf höchstens 1 % schlechter'] },
  'erfinder.reihenfolge': { art: 'rang', frage: 'Welchen von mehreren Vorschlägen zuerst hinstellen?', merkmale: ['Aussicht', 'Dauer', 'steht fest', 'Zahl der Teile'], bisher: 'wie sie kommen', grenzen: ['dieselbe Zahl von Vorschlägen'] },
  'rat.bauen': { art: 'auswahl', frage: 'Lohnt es sich, diesen Entwurf zu bauen und zu vermessen?', merkmale: ['steht fest', 'Bestes bisher', 'größter Zuschlag bisher', 'Platz in der Vorwahl', 'Vorwahl'], bisher: 'die vier besten der Vorwahl immer', grenzen: ['derselbe Sieger', 'kein Entwurf ausgelassen, der fast gleichauf läge'] },
  'gespraech.tippfehler': { art: 'auswahl', frage: 'Ist dieses unbekannte Wort nur vertippt?', merkmale: ['Tippfehler', 'Länge', 'anderer Anfang', 'Längenunterschied', 'Vorsprung'], bisher: 'bis 6 Buchstaben ein Fehler, darüber zwei', sonst: (x) => x[0] < (x[1] > 6 ? 2.08 : 1.08), grenzen: ['mindestens so viele Vertipper erkannt wie bisher', 'weniger richtige Wörter verdreht'] },
};
/** Bereiche ohne passende Aufgabe. Der Grund steht dabei, damit niemand noch einmal sucht */
export const OHNE = { kamera: 'Blicksteuerung und ruhiger Stillstand dürfen sich nicht ändern; es gibt nichts auszuwählen', ton: 'Der Mischer rechnet in fester Zeit je Block; Reihenfolge und Auswahl ändern nichts', nachbearbeitung: 'größter Posten eines Bilds, aber ein einziger Durchgang über alle Bildpunkte: Weglassen ändert das Aussehen' };

/** Ein Ausdruck (sprache.js) als Funktion über einer Reihe von Merkmalen: dieselbe Übersetzung wie im Lernkern (funktion.js), NaN heißt „keine Antwort“ */
export const alsFunktion = (t) => funktion(t, true);
const aus = new Set(), F = new Map(); let alles = !/[?&]kern=aus\b/.test(globalThis.location?.search || ''), an = null;
/** Ist diese Stelle überhaupt eingeschaltet? */
export const ein = (ort) => alles && !aus.has(ort) && (!an || an.has(ort));
/** Für Messungen: ?kern=nur:ort1,ort2 schaltet genau diese Stellen ein, auch wenn sie noch nicht freigegeben sind */
{ const m = /[?&]kern=nur:([\w.,]*)/.exec(globalThis.location?.search || ''); if (m) an = new Set(m[1].split(',').filter(Boolean)); }
export function schalte(ort, ja) { if (ort === 'alles') { alles = ja; aus.clear(); } else if (ja) aus.delete(ort); else aus.add(ort); }
/** Hat die Regel hier keine Antwort, gilt, was bisher galt: Eine Auswahl fällt wie ohne Regel aus (sonst, meist „ja“), beim Rang kommt der Gegenstand zuletzt dran */
export const mitAntwort = (o, g) => (o.art === 'auswahl' ? (x) => { const v = g(x); return v === v ? v > 0 : o.sonst ? o.sonst(x) : true; } : (x) => { const v = g(x); return v === v ? v : -1e12; });
/** @returns {function|null} */
export function regel(ort) {
  if (!alles || aus.has(ort) || (an && !an.has(ort))) return null; if (F.has(ort)) return F.get(ort); const e = FREIGABEN[ort]; let f = null; if (e?.regel && (e.stand === 'erprobt' || an)) { try { f = mitAntwort(ORTE[ort], alsFunktion(e.regel)); } catch { f = null; } } F.set(ort, f); return f;
}
/**
 * Eine Regel mit Gedächtnis: Je Gegenstand läuft ein Merker im festen Takt über einem Strom von Beobachtungen mit; der Wert hängt an dem, was jetzt zu sehen ist, und an dem, was davor war.
 * @returns {{ neu(): Zustand, nimm(Zustand, Beobachtungen), wert(Merkmale, Zustand): Zahl, id }|null} null: Der Aufrufer macht weiter wie bisher
 */
const M = new Map(); export function merkregel(ort) {
  if (!alles || aus.has(ort) || (an && !an.has(ort))) return null; if (M.has(ort)) return M.get(ort); const e = FREIGABEN[ort]; let o = null; if (e?.regel && (e.stand === 'erprobt' || an)) try { o = baueMerkregel(e.regel, e.id); } catch { o = null; } M.set(ort, o); return o;
}
/** Blickt diese Regel voraus? x9: in wie vielen Sekunden das Bauwerk nötig wäre, wenn es geradeaus weitergeht · x10: wenn der Spieler jetzt umkehrt · x11: wenn er dorthin geht, wohin er sieht */
export const brauchtVorschau = (t) => /"x(9|10|11)"/.test(JSON.stringify(t));
export function baueMerkregel(e, id = null) {
  // Zwei Bereiche: unter einem Tempo gilt die eine Regel, darüber die andere. Beide Merker laufen immer mit, damit der Wechsel nicht bei null beginnt
  if (e.schnell) { const a = baueMerkregel(e.langsam), b = baueMerkregel(e.schnell); return { id, sieht: a.sieht || b.sieht, haelt: !!e.haelt, ab: e.ab, neu: () => ({ a: a.neu(), b: b.neu() }), nimm: (Z, w) => { a.nimm(Z.a, w); b.nimm(Z.b, w); }, wert: (w, Z, tempo = 0) => (tempo > e.ab ? b.wert(w, Z?.b) : a.wert(w, Z?.a)) }; }
  const { regel: t, merker: m = null, strom = 0, zahl = 0, zweiter = null } = e, f = funktion(t), g = m ? funktion(m.g) : null, y = new Float64Array(4), x = new Float64Array(12), takt = (m, g, strom, zahl, Z, z, vor, w) => { let alt = Z[z]; if (alt === null || alt === undefined) alt = m.s === 'e' ? w[strom] : m.s; y[0] = alt; y[1] = w[strom]; y[2] = 0; y[3] = zahl || 0; Z[vor] = alt; Z[z] = g(y); };
  // Ein zweites Gedächtnis (seit GENESIS IV): Zwei Fähigkeiten aus verschiedenen Zweigen können nebeneinander laufen. Fehlt es, rechnet alles wie zuvor
  const g2 = zweiter ? funktion(zweiter.merker.g) : null, sieht = brauchtVorschau(t); return { id, sieht, haelt: !!e.haelt, neu: () => (g2 ? { z: null, vor: null, z2: null, vor2: null } : { z: null, vor: null }), nimm: (Z, w) => { if (g) takt(m, g, strom, zahl, Z, 'z', 'vor', w); if (g2) takt(zweiter.merker, g2, zweiter.strom, zweiter.zahl, Z, 'z2', 'vor2', w); }, wert: (w, Z) => { for (let i = 0; i < 5; i++) x[i] = w[i]; x[5] = Z?.z ?? 0; x[6] = Z?.vor ?? 0; x[7] = Z?.z2 ?? 0; x[8] = Z?.vor2 ?? 0; if (sieht) { x[9] = w[5]; x[10] = w[6]; x[11] = w[7]; } const v = f(x); return Number.isFinite(v) ? v : -1; } };
}
/** Setzt für diese Sitzung eine andere Fassung ein, ohne die Freigaben zu ändern (wegbuch.js, Messungen). null: wieder wie freigegeben · false: keine */
export function probiere(ort, r, id = 'probe') { if (r === null) M.delete(ort); else M.set(ort, r ? baueMerkregel(r, id) : null); }
/** Welche Regel arbeitet wo? Für Prüfung und Übersicht */
export const lage = () => Object.fromEntries(Object.keys(ORTE).map((o) => [o, { an: !!(ORTE[o].art === 'merkregel' ? merkregel(o) : regel(o)), stand: FREIGABEN[o]?.stand || 'keine Regel', id: FREIGABEN[o]?.id || null }]));
