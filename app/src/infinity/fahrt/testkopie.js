// Die Testkopie: Solange eine Probefahrt läuft, landet alles, was TERRA sich merken will, in einem Abbild im Arbeitsspeicher. Der wirkliche Spielstand wird gelesen, nie geschrieben.
// Danach lädt die App einmal neu und findet alles, wie es war. Nur der Bericht geht in den wirklichen Speicher.
const P = typeof Storage === 'undefined' ? null : Storage.prototype; let alt = null, M = null; const mein = (s, k) => s === globalThis.localStorage && String(k).startsWith('terra');
export const kopie = {
  get an() { return !!alt; },
  /** @returns {boolean} */
  los() { if (alt || !P) return !!alt; M = new Map(); alt = { g: P.getItem, s: P.setItem, r: P.removeItem }; P.getItem = function (k) { return mein(this, k) && M.has(String(k)) ? M.get(String(k)) : alt.g.call(this, k); }; P.setItem = function (k, v) { if (mein(this, k)) M.set(String(k), String(v)); else alt.s.call(this, k, v); }; P.removeItem = function (k) { if (mein(this, k)) M.set(String(k), null); else alt.r.call(this, k); }; return true; },
  /** An der Kopie vorbei: nur für den Bericht */
  wirklich(k, v) { const f = alt?.s || P.setItem; f.call(globalThis.localStorage, k, v); },
  ende() { if (!alt) return 0; const n = M.size; P.getItem = alt.g; P.setItem = alt.s; P.removeItem = alt.r; alt = null; M = null; return n; },
  get zahl() { return M?.size || 0; },
};
