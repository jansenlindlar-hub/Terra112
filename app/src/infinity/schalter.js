// Die Schalter von TERRA INFINITY. Jeder Teil lässt sich einzeln abstellen; dann rechnet TERRA genau wie in Fassung 0.22.
// Die Wahl bleibt auf dem Gerät. Ohne Speicher (privates Fenster, Rechenfaden, Prüfprogramm) gilt die Voreinstellung.

export const VORGABE = { halt: true, kamera: true, mass: true, krakenklang: true, augen: true, gewicht: true, fischerin: true };
export const NAMEN = { halt: 'Fester Boden, feste Dinge', kamera: 'Kamera geht nicht durch Wände', mass: 'Größe passend zu den Bewohnern', krakenklang: 'Leiser Kraken', augen: 'Augenlicht', gewicht: 'Dinge mit Gewicht', fischerin: 'Turm der Fischerin' };
const FACH = 'terra.infinity';
/** Der Stand. Wird überall gelesen, darum ein schlichtes Objekt */
export const neu = { ...VORGABE };
const hoerer = new Set();

export function lade() { try { const j = JSON.parse(globalThis.localStorage?.getItem(FACH) || 'null'); if (j && typeof j === 'object') for (const k of Object.keys(VORGABE)) if (typeof j[k] === 'boolean') neu[k] = j[k]; } catch { /* dann gilt die Vorgabe */ } return neu; }
export function setze(k, an) { if (!(k in VORGABE)) return false; neu[k] = !!an; try { globalThis.localStorage?.setItem(FACH, JSON.stringify(neu)); } catch { /* gilt dann nur bis zum Schließen */ } for (const f of hoerer) f(k, neu[k]); return true; }
/** f(schalter, an) nach jeder Änderung. @returns {Function} abmelden */
export function hoere(f) { hoerer.add(f); return () => hoerer.delete(f); }
lade();
