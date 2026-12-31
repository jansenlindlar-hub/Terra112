// Ein Fach im Speicher des Geräts, das nichts still verliert.
//
//   Lesen      Ist die Zeile beschädigt, gilt die letzte gute (….vorher). Ist sie von einer neueren Fassung, bleibt sie unangetastet liegen (….sicherung) und es geht leer los
//   Schreiben  Vor dem ersten Schreiben einer Sitzung wird die gelesene gute Zeile beiseitegelegt. Reicht der Platz nicht, bleibt der letzte Stand, und der Aufrufer erfährt es
const ROH = () => globalThis.localStorage, hol = (k) => { try { return ROH().getItem(k); } catch { return null; } }, leg = (k, v) => { try { ROH().setItem(k, v); return true; } catch { return false; } }, erst = new Set();
/** @param {(j: any) => any} pruefe gibt den geprüften Stand oder null zurück @returns {{ j: any, woher: 'heute'|'vorher'|'neu'|'fremd' }} */
export function lies(k, pruefe, fassung = 1) {
  const r = hol(k); if (r === null) return { j: null, woher: 'neu' }; let j = null; try { j = JSON.parse(r); } catch { /* beschädigt */ } if (j && Number(j.v) > fassung) { if (hol(`${k}.sicherung`) === null) leg(`${k}.sicherung`, r); return { j: null, woher: 'fremd' }; } const g = j ? pruefe(j) : null; if (g) return { j: g, woher: 'heute' };
  if (hol(`${k}.sicherung`) === null) leg(`${k}.sicherung`, r); try { const v = JSON.parse(hol(`${k}.vorher`) || 'null'), q = v ? pruefe(v) : null; if (q) return { j: q, woher: 'vorher' }; } catch { /* auch die ist hin */ } return { j: null, woher: 'neu' };
}
/** @returns {boolean} geschrieben? */
export function schreibe(k, x) { const s = typeof x === 'string' ? x : JSON.stringify(x); if (!erst.has(k)) { erst.add(k); const r = hol(k); if (r) { try { JSON.parse(r); leg(`${k}.vorher`, r); } catch { /* eine beschädigte Zeile wird nicht zur Sicherung */ } } } return leg(k, s); }
/** Für Prüfungen: als begänne eine neue Sitzung */
export const neueSitzung = () => erst.clear();
