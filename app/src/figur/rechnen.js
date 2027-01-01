// Verbindung zum Hintergrundfaden. Er wird nach getaner Arbeit beendet, damit der Speicher wieder frei ist.
let w = null, nr = 0, zu = 0; const offen = new Map();
function faden() { clearTimeout(zu); if (w) return w; w = new Worker(new URL('./arbeiter.js', import.meta.url), { type: 'module', name: 'figur' }); w.onmessage = ({ data: d }) => { const o = offen.get(d.nr); if (!o) return; offen.delete(d.nr); d.fehler ? o.nein(new Error(d.fehler)) : o.ja(d.r); ruhe(); }; w.onerror = (e) => { e.preventDefault?.(); for (const o of offen.values()) o.nein(new Error(e.message || 'Die Rechenwerkstatt ist stehen geblieben')); offen.clear(); w?.terminate(); w = null; }; return w; }
const ruhe = () => { clearTimeout(zu); zu = setTimeout(() => { if (!offen.size) { w?.terminate(); w = null; } }, 20000); };
export const rechne = (was, o = {}, geben = []) => new Promise((ja, nein) => { const i = ++nr; offen.set(i, { ja, nein }); faden().postMessage({ nr: i, was, ...o }, geben); });
/** Den Faden sofort beenden, wenn nichts mehr läuft: Sein Speicher steht dann dem nächsten Schritt zur Verfügung */
export function frei() { if (offen.size) return; clearTimeout(zu); w?.terminate(); w = null; }
export function abbrechen() { for (const o of offen.values()) o.nein(Object.assign(new Error('Abgebrochen'), { abbruch: true })); offen.clear(); w?.terminate(); w = null; }
