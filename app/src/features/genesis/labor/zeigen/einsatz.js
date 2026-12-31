// Was die übrige App von „Zeig es mir“ braucht: die gerade benutzte Regel eines Bereichs und ein Läufer dafür. Klein gehalten, damit Welt und Film nicht den ganzen Raum laden.
import { lies, schreibe } from '../lager.js';
import { sackgassen, weg } from '../../../../kern/neun/geraet9.js';
export const LEER = () => ({ v: 9, tafeln: {}, regeln: [] });
export const stand = async () => { const s = await lies('zeigen').catch(() => null); return s?.v === 9 ? s : LEER(); };
export const sichere = (s) => schreibe('zeigen', s);
/** Die gerade benutzte Regel eines Bereichs. null: keine, dann bleibt alles, wie es war */
export const aktiv = async (bereich) => (await stand()).regeln.find((r) => r.bereich === bereich && r.aktiv && r.einsatz) || null;
/** Eine Regel im Einsatz: Sie merkt sich ihre Lage, bis neu() kommt */
export const laeufer = (r) => { let z = 0; return { tritt(x) { z = r.D[z][x]; return !!r.Y[z]; }, neu() { z = 0; }, get an() { return !!r.Y[z]; } }; };
/** Taugt die Regel als Schloss? Am Anfang zu, irgendwann offen, und niemand kann sich aussperren. Das ist gerechnet, nicht ausprobiert */
export function alsSchloss(r) { if (!r || r.Y[0]) return null; const G = { k: r.k, D: r.D, Y: r.Y.map(Number) }, w = weg(G); return w && !sackgassen(G) ? { ...G, schritte: w.length } : null; }
/** Eine Form, die GENESIS beim Spielen gelernt hat, kommt auf die Tafel ihres Fachs */
export async function merkeForm(bereich, form) { if (!form) return; const s = await stand(), T = (s.tafeln[bereich] ||= {}); T[form] = (T[form] || 0) + 1; await sichere(s); }
