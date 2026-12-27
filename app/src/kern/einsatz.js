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

/** Rang: der größte Wert kommt zuerst dran. Auswahl: über null heißt ja */
export const ORTE = {
  'bauhuette.reihenfolge': { art: 'rang', frage: 'Welcher Bauauftrag kommt zuerst dran?', merkmale: ['sichtbare Fläche', 'Fehler jetzt', 'Fehler danach', 'Dauer', 'Abstand'], bisher: 'das Nächste zuerst', grenzen: ['höchstens zwei Aufträge zugleich', 'die Nahstufe erst, wenn es eine fernere Stufe gibt', 'nicht im Zeichnen, sondern im Rechenfaden'] },
  'bauhuette.nahstufe': { art: 'auswahl', frage: 'Braucht dieses Bauwerk schon die feinste Stufe?', merkmale: ['Bildpunkte je Meter', 'Halbmesser', 'Tausend Dreiecke der Fernstufe', 'Höhe'], bisher: 'ja, sobald es näher als 250 m ist', grenzen: ['unter 40 m immer (Zusammenstoß und Innenräume)', 'nie weiter als bisher', 'sichtbarer Unterschied höchstens 1,5 Helligkeitsstufen über dem, der bisher bei 250 m hingenommen wird'] },
  'erfinder.hinstellen': { art: 'auswahl', frage: 'Lohnt es sich, diesen Entwurf hinzustellen und zu messen?', merkmale: ['steht fest', 'Bestes bisher', 'größter Zuschlag der Form', 'Zahl der Teile'], bisher: 'ja, immer', grenzen: ['dieselbe Zahl von Entwürfen je Wunsch', 'der gewählte Entwurf höchstens 1 % schlechter'] },
  'erfinder.reihenfolge': { art: 'rang', frage: 'Welchen von mehreren Vorschlägen zuerst hinstellen?', merkmale: ['Aussicht', 'Dauer', 'steht fest', 'Zahl der Teile'], bisher: 'wie sie kommen', grenzen: ['dieselbe Zahl von Vorschlägen'] },
  'rat.bauen': { art: 'auswahl', frage: 'Lohnt es sich, diesen Entwurf zu bauen und zu vermessen?', merkmale: ['steht fest', 'Bestes bisher', 'größter Zuschlag bisher', 'Platz in der Vorwahl', 'Vorwahl'], bisher: 'die vier besten der Vorwahl immer', grenzen: ['derselbe Sieger', 'kein Entwurf ausgelassen, der fast gleichauf läge'] },
  'gespraech.tippfehler': { art: 'auswahl', frage: 'Ist dieses unbekannte Wort nur vertippt?', merkmale: ['Tippfehler', 'Länge', 'anderer Anfang', 'Längenunterschied', 'Vorsprung'], bisher: 'bis 6 Buchstaben ein Fehler, darüber zwei', grenzen: ['mindestens so viele Vertipper erkannt wie bisher', 'weniger richtige Wörter verdreht'] },
};
/** Bereiche ohne passende Aufgabe. Der Grund steht dabei, damit niemand noch einmal sucht */
export const OHNE = { kamera: 'Blicksteuerung und ruhiger Stillstand dürfen sich nicht ändern; es gibt nichts auszuwählen', ton: 'Der Mischer rechnet in fester Zeit je Block; Reihenfolge und Auswahl ändern nichts', nachbearbeitung: 'größter Posten eines Bilds, aber ein einziger Durchgang über alle Bildpunkte: Weglassen ändert das Aussehen' };

/** Ein Ausdruck (sprache.js) als Funktion über einer Reihe von Merkmalen. Nur Schritte, die mit einzelnen Zahlen gehen */
export function alsFunktion(t) {
  if (typeof t === 'number') return () => t; if (typeof t === 'string') { const i = Number(t.slice(1)); return (x) => x[i]; } const [a, b, c] = t.slice(1).map(alsFunktion);
  switch (t[0]) { case 'plus': return (x) => a(x) + b(x); case 'minus': return (x) => a(x) - b(x); case 'mal': return (x) => a(x) * b(x); case 'durch': return (x) => { const q = b(x); return Math.abs(q) < 1e-9 ? 0 : a(x) / q; }; case 'klein2': return (x) => Math.min(a(x), b(x)); case 'gross2': return (x) => Math.max(a(x), b(x)); case 'kleiner': return (x) => (a(x) < b(x) - 1e-9 ? 1 : 0); case 'und': return (x) => (a(x) && b(x) ? 1 : 0); case 'oder': return (x) => (a(x) || b(x) ? 1 : 0); case 'nicht': return (x) => (a(x) ? 0 : 1); case 'wenn': return (x) => (a(x) ? b(x) : c(x)); default: throw new Error(`nicht einzeln anwendbar: ${t[0]}`); }
}

const aus = new Set(), F = new Map(); let alles = !/[?&]kern=aus\b/.test(globalThis.location?.search || ''), an = null;
/** Für Messungen: ?kern=nur:ort1,ort2 schaltet genau diese Stellen ein, auch wenn sie noch nicht freigegeben sind */
{ const m = /[?&]kern=nur:([\w.,]*)/.exec(globalThis.location?.search || ''); if (m) an = new Set(m[1].split(',').filter(Boolean)); }
export function schalte(ort, ja) { if (ort === 'alles') { alles = ja; aus.clear(); } else if (ja) aus.delete(ort); else aus.add(ort); }
/** @returns {function|null} */
export function regel(ort) {
  if (!alles || aus.has(ort) || (an && !an.has(ort))) return null; if (F.has(ort)) return F.get(ort); const e = FREIGABEN[ort]; let f = null; if (e?.regel && (e.stand === 'erprobt' || an)) { try { const g = alsFunktion(e.regel); f = ORTE[ort].art === 'auswahl' ? (x) => g(x) > 0 : g; } catch { f = null; } } F.set(ort, f); return f;
}
/** Welche Regel arbeitet wo? Für Prüfung und Übersicht */
export const lage = () => Object.fromEntries(Object.keys(ORTE).map((o) => [o, { an: !!regel(o), stand: FREIGABEN[o]?.stand || 'keine Regel', id: FREIGABEN[o]?.id || null }]));
