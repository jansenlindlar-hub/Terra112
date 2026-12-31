// Festgehaltene Abläufe („Hier stimmt der Boden nicht“): auf dem Gerät gespeichert, höchstens vierzig, einzeln exportierbar und löschbar.
import { alle, loesche, schreibe } from '../features/genesis/labor/lager.js';
const VORN = 'infinity/boden/';
export const lade = async () => (await alle(VORN)).sort((a, b) => (a.zeit < b.zeit ? 1 : -1));
export async function sichere(fall) { const L = await lade(); for (const f of L.slice(39)) await loesche(VORN + f.zeit, 'buch'); await schreibe(VORN + fall.zeit, fall, 'buch'); return fall; }
export const weg = (fall) => loesche(VORN + fall.zeit, 'buch');
/** Nur Daten, geprüft auf Art und Größe: Ein fremder Ablauf darf nichts ausführen */
export function lies(text) { if (text.length > 24e6) throw new Error('Die Datei ist zu groß.'); const f = JSON.parse(text); if (f?.art !== 'terra-schritte' || f.v !== 1 || typeof f.S !== 'string' || !f.figur || !f.start?.pos) throw new Error('Das ist kein festgehaltener Ablauf aus TERRA.'); return f; }
