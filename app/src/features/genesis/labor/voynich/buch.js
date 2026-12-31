// Das Forschungsbuch der Handschrift. Einträge werden nur angefügt, nie geändert: Wer widerspricht, schreibt einen neuen Eintrag mit Verweis. Jeder trägt die Prüfsumme des vorigen, damit nachträgliche Änderungen auffallen.
//   art   Beobachtung: gemessen oder gezählt, jeder kann es an der Seite nachsehen · Deutung: was es bedeuten könnte, mit Gründen · Spekulation: Vermutung ohne eigenen Beleg
//   wer   GENESIS, die Verfasserin oder der Verfasser einer These oder du · weg  „ohne Arbeit“: entstanden, bevor eine mitgelieferte Arbeit berücksichtigt wurde, „mit Arbeit“: angeregt durch eine seiner Thesen
import { alle, lies, schreibe } from '../lager.js';
import { forschung } from './quelle.js';
import { summe as summe32 } from '../../../../kern/pruefsumme.js';
export const ARTEN = ['Beobachtung', 'Deutung', 'Spekulation'];
const VORN = 'voynich|', summe = async (o) => [...(await summe32(JSON.stringify(o)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
let schlange = Promise.resolve();
/** Mitgelieferte und eigene Einträge in ihrer Reihenfolge */
export async function eintraege() { const m = (await forschung()).eintraege || [], e = await alle(VORN).catch(() => []); return [...m, ...e]; }
export function fuegeAn({ art, aussage, seite = null, ort = null, wer = 'du', weg = null, methode = null, wert = null, these = null, gegen = null }) {
  if (!ARTEN.includes(art) || !String(aussage || '').trim()) return Promise.reject(new Error('Ein Eintrag braucht eine Art und eine Aussage'));
  return (schlange = schlange.catch(() => {}).then(async () => { const L = await eintraege(), l = L.at(-1), n = Math.max(1000, ...L.map((x) => x.nr)) + 1, x = { nr: n, zeit: new Date().toISOString(), art, aussage: String(aussage).trim().slice(0, 2000), seite, ort, wer, weg, methode, wert, these, gegen, davor: l?.summe || null }; x.summe = await summe(x); await schreibe(`${VORN}${String(n).padStart(7, '0')}`, x, 'buch'); return x; }));
}
/** Stimmt die Kette der eigenen Einträge noch? */
export async function pruefe() { const E = await alle(VORN).catch(() => []); for (const x of E) { const { summe: s, ...rest } = x; if ((await summe(rest)) !== s) return x.nr; } return 0; }
export const stand = () => lies('voynich').then((s) => s || { seite: null, sektion: 'Alle', forschung: { an: false, naechste: 0 } });
export const merke = async (teil) => { const s = await stand(); Object.assign(s, teil); await schreibe('voynich', s); return s; };
