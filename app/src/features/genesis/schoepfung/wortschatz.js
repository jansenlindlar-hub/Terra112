// Der Wortschatz: rund 11 000 Hauptwörter, für die es kein eigenes Rezept gibt, und zu jedem das nächstverwandte Ding, das GENESIS bauen kann.
//
// „Dackel“ → Hund, klein. „Espressomaschine“ → Kaffeemaschine. „Kathedrale“, „Kombi“, „Rotkehlchen“ … Die Verwandtschaft ist aus zwei offenen Wortnetzen
// gerechnet (tools/woerter), nicht von Hand gesetzt. Was verstand.js selbst kennt oder zerlegen kann, steht hier nicht; gefragt wird erst, wenn ein
// Wort sonst fremd bliebe. Die Datei liegt bei der App und wird beim Betreten der Welt geladen; bis dahin gilt: unbekannt.

const FARBE = { r: 'rot', b: 'blau', y: 'gelb', w: 'weiss', s: 'schwarz', n: 'braun', u: 'grau', o: 'orange', l: 'lila', p: 'rosa', t: 'gruen' }, M = new Map(), KEIN = new Set(), BEUGUNG = ['', 'n', 'en', 's', 'es', 'e', 'er', 'ern', 'se', 'sen', 'nen'];
let laeuft = null;

/** Trägt die Daten ein. j: { de: { rezept: 'wort wort/kr' }, en: … } */
export function lade(j) { for (const L of ['en', 'de']) for (const [k, W] of Object.entries(j?.[L] || {})) for (const w of W.split(' ')) if (w) M.set(w, k); for (const w of String(j?.kein || '').split(' ')) if (w) KEIN.add(w); return M.size; }
/** Verben, Eigenschaften und kleine Worte: Aus ihnen wird kein Ding, auch wenn niemand sie sonst versteht */
export const keinDing = (t) => KEIN.has(t) || /(?:ig|lich|isch|bar|sam)(?:e[nrsm]?|er[enrs]?|ere[nrs]?|ste[nrs]?)$/.test(t) || ['e', 'en', 'er', 'es', 'em', 'st', 't', 'ste', 'sten'].some((e) => t.endsWith(e) && t.length - e.length > 4 && KEIN.has(t.slice(0, -e.length)));
/** Holt die Datei einmal. Ohne Netz und ohne Kopie im Speicher bleibt es bei den eigenen Rezepten */
export function hole() { return (laeuft ||= fetch(new URL('../../../../assets/library/wortschatz.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).then((j) => lade(j)).catch(() => { laeuft = null; return 0; })); }
export const umfang = () => M.size;

function ding(e) { const [k, m = ''] = e.split('/'), d = { r: k }; if (m.includes('k')) d.gr = 0.7; else if (m.includes('g')) d.gr = 1.4; for (const c of m) if (FARBE[c]) d.fa = FARBE[c]; return d; }
const nach = (t) => { for (const b of BEUGUNG) if (t.endsWith(b) && t.length - b.length > 2) { const e = M.get(b ? t.slice(0, -b.length) : t); if (e) return e; } return null; };
/**
 * @param {string} t ein Wort in Kleinschrift ohne Umlaute
 * @returns {object|null} { r, gr?, fa? }; vor: was in einem zusammengesetzten Wort davorsteht („garten“ in „Gartenschlauch“)
 */
export function verwandt(t) {
  if (!M.size || t.length < 3) return null; const e = M.get(t) || (KEIN.has(t) ? null : nach(t)); if (e) return ding(e); if (t.length < 8) return null;
  for (let i = 3; i <= t.length - 4; i++) { const h = nach(t.slice(i)); if (h) { const d = ding(h); d.vor = t.slice(0, i).replace(/-$/, ''); return d; } } return null;
}
