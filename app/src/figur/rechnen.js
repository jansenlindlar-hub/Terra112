// Verbindung zum Hintergrundfaden. Er wird nach getaner Arbeit beendet, damit der Speicher wieder frei ist.
import { KLEIN } from '../core/geraet.js';
let w = null, nr = 0, zu = 0; const offen = new Map();
function faden() { clearTimeout(zu); if (w) return w; w = new Worker(new URL('./arbeiter.js', import.meta.url), { type: 'module', name: 'figur' }); w.onmessage = ({ data: d }) => { const o = offen.get(d.nr); if (!o) return; offen.delete(d.nr); d.fehler ? o.nein(new Error(d.fehler)) : o.ja(d.r); ruhe(); }; w.onerror = (e) => { e.preventDefault?.(); for (const o of offen.values()) o.nein(new Error(e.message || 'Die Rechenwerkstatt ist stehen geblieben')); offen.clear(); w?.terminate(); w = null; }; return w; }
const ruhe = () => { clearTimeout(zu); zu = setTimeout(() => { if (!offen.size) { w?.terminate(); w = null; } }, 20000); };
const auftrag = (was, o, geben) => new Promise((ja, nein) => { const i = ++nr; offen.set(i, { ja, nein }); faden().postMessage({ nr: i, was, ...o }, geben); });
let kette = Promise.resolve(), wartend = 0, runde = 0;
/** Ein Auftrag nach dem anderen: Jeder hält große Bilder, sechs zugleich bräuchten sechsmal so viel Speicher */
export const rechne = (was, o = {}, geben = []) => { const r = runde; wartend++; const p = kette.then(() => { wartend--; if (KLEIN && was === 'baue' && w && !offen.size) { w.terminate(); w = null; /* frischer Faden: Was der letzte Auftrag geholt hat, ist frei */ } if (r !== runde) throw Object.assign(new Error('Abgebrochen'), { abbruch: true }); return auftrag(was, o, geben); }); kette = p.then(() => {}, () => {}); return p; };
/** Den Faden sofort beenden, wenn nichts mehr läuft: Sein Speicher steht dann dem nächsten Schritt zur Verfügung */
export function frei() { if (offen.size || wartend) return; clearTimeout(zu); w?.terminate(); w = null; }
export function abbrechen() { runde++; for (const o of offen.values()) o.nein(Object.assign(new Error('Abgebrochen'), { abbruch: true })); offen.clear(); w?.terminate(); w = null; }
