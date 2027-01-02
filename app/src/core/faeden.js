// Jeder Hintergrundfaden hält in Safari sein eigenes JavaScript, gemessen 30 bis 280 MB, und gibt davon kaum etwas zurück, solange er lebt. Ein Telefon beendet die Seite, wenn die
// Summe zu groß wird. Darum drei Regeln:
//  1. Wer fertig ist, wird nach kurzer Ruhe beendet und entsteht beim nächsten Auftrag neu (Ruhe).
//  2. Lernen und Selbstumbau laufen nacheinander, nie zugleich (nimm, gib).
//  3. Vor großer Arbeit, etwa im Labor, räumen alle auf einmal (platz); danach geht es weiter (weiter).
import { KLEIN } from './geraet.js';
const S = new Set(); let wer = null, seit = 0, eng = 0, frage = () => false;
/** Hat das Telefon die Seite am letzten Tag beendet? Dann ruht, was nicht zum Spielen gebraucht wird: neue Stücke komponieren, nebenher forschen. core/guard.js gibt die Antwort (achteAuf) */
export const achteAuf = (f) => { frage = f; };
export const knapp = () => KLEIN && !!frage();
/** ende() beendet einen Faden, der warten kann, und darf vorher noch sichern; auf() holt ihn zurück (freiwillig) */
export const schlaefer = (ende, auf = null) => { const e = { ende, auf }; S.add(e); return () => S.delete(e); };
export const istEng = () => eng > 0;
export async function platz() { eng++; if (eng > 1) return; await Promise.all([...S].map(async (e) => { try { await e.ende(); } catch (x) { console.info('[faeden]', x?.message || x); } })); }
export function weiter() { if (!eng) return; eng--; if (eng) return; for (const e of S) try { e.auf?.(); } catch (x) { console.info('[faeden]', x?.message || x); } }
/** Darf diese Arbeit jetzt viel Speicher nehmen? Nach zwei Minuten verfällt ein vergessenes Nein */
export const nimm = (n) => { if (!KLEIN) return true; if (eng) return false; if (wer && wer !== n && performance.now() - seit < 120e3) return false; wer = n; seit = performance.now(); return true; };
export const gib = (n) => { if (wer === n) wer = null; };
/** Der Mensch wartet darauf (ein Bauwerk): ohne Anstehen. Wer danach kommt, wartet */
export const belege = (n) => { wer = n; seit = performance.now(); };
/** Ansteht, bis Platz ist, höchstens ms lang */
export async function reihe(n, ms = 60e3) { const t = performance.now(); while (KLEIN && !nimm(n) && performance.now() - t < ms) await new Promise((r) => setTimeout(r, 2500)); }
/** Beendet einen Faden nach kurzer Ruhe: halt() beim Auftrag, an() wenn nichts mehr offen ist */
export class Ruhe { constructor(ende, ms = KLEIN ? 12e3 : 180e3) { this.ende = ende; this.ms = ms; this.u = 0; } halt() { clearTimeout(this.u); this.u = 0; } an() { clearTimeout(this.u); this.u = setTimeout(() => { this.u = 0; this.ende(); }, this.ms); } }
