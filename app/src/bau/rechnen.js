// Verbindung zum Hintergrundfaden für Bauwerke. Er endet nach getaner Arbeit, damit der Speicher wieder frei ist.
let w = null, nr = 0, zu = 0; const offen = new Map();
const ruhe = () => { clearTimeout(zu); zu = setTimeout(() => { if (!offen.size) { w?.terminate(); w = null; } }, 12000); };
function faden() { clearTimeout(zu); if (w) return w; w = new Worker(new URL('./arbeiter.js', import.meta.url), { type: 'module', name: 'bau' }); w.onmessage = ({ data: d }) => { const o = offen.get(d.nr); if (!o) return; offen.delete(d.nr); d.fehler ? o.nein(new Error(d.fehler)) : o.ja(d.r); ruhe(); }; w.onerror = (e) => { e.preventDefault?.(); for (const o of offen.values()) o.nein(new Error(e.message || 'Die Rechenwerkstatt ist stehen geblieben')); offen.clear(); w?.terminate(); w = null; }; return w; }
export const rechne = (was, o = {}, geben = []) => new Promise((ja, nein) => { const i = ++nr; offen.set(i, { ja, nein }); faden().postMessage({ nr: i, was, ...o }, geben); });
