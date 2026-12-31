// Dauerhafter Speicher des Labors: eigene Datenbank, getrennt von Spielständen und GENESIS' Gedächtnis. Jeder Schreibvorgang ist entweder ganz da oder gar nicht.
const NAME = 'terra-labor', FASSUNG = 1; let offen = null;
const db = () => (offen ||= new Promise((ja, nein) => { const r = indexedDB.open(NAME, FASSUNG); r.onupgradeneeded = () => { const d = r.result; for (const s of ['stand', 'buch']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); offen = null; }; ja(r.result); }; r.onerror = () => { offen = null; nein(r.error); }; }));
const tu = async (raum, art, f) => { const d = await db(); return new Promise((ja, nein) => { const t = d.transaction(raum, art), r = f(t.objectStore(raum)); t.oncomplete = () => ja(r?.result); t.onerror = t.onabort = () => nein(t.error || new Error('Speichern nicht möglich')); }); };
export const lies = (k, raum = 'stand') => tu(raum, 'readonly', (s) => s.get(k));
export const schreibe = (k, w, raum = 'stand') => tu(raum, 'readwrite', (s) => s.put(w, k));
export const loesche = (k, raum = 'stand') => tu(raum, 'readwrite', (s) => s.delete(k));
/** Alle Einträge, deren Schlüssel so beginnt, in der Reihenfolge ihrer Schlüssel */
export const alle = async (vorn, raum = 'buch') => { const b = IDBKeyRange.bound(vorn, `${vorn}\uffff`); return tu(raum, 'readonly', (s) => s.getAll(b)); };
export async function dauerhaft() { try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; } }
/** Der ganze Bestand als reines JSON (Bilddaten bleiben außen vor, sie lassen sich neu laden) */
export async function alles() { const d = await db(), aus = {}; for (const raum of ['stand', 'buch']) aus[raum] = await new Promise((ja, nein) => { const O = [], r = d.transaction(raum, 'readonly').objectStore(raum).openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ja(O); try { const s = JSON.stringify(c.value); if (s !== undefined && !(c.value instanceof Blob)) O.push([c.key, JSON.parse(s)]); } catch { /* nicht als Text darstellbar */ } c.continue(); }; r.onerror = () => nein(r.error); }); return aus; }
/** Spielt einen Bestand in einem einzigen Vorgang ein: entweder ganz oder gar nicht. Vorhandenes mit anderem Schlüssel bleibt */
export async function einspielen(b) { const d = await db(); return new Promise((ja, nein) => { const t = d.transaction(['stand', 'buch'], 'readwrite'); let n = 0; for (const raum of ['stand', 'buch']) for (const [k, w] of b[raum] || []) { t.objectStore(raum).put(w, k); n++; } t.oncomplete = () => ja(n); t.onerror = t.onabort = () => nein(t.error || new Error('Wiederherstellen nicht möglich')); }); }
