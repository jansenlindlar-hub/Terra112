// Szenen der Angst: kurze Inszenierungen aus einfachen Handgriffen – Licht nehmen, warten, hinter jemandem etwas über den
// Boden ziehen, Licht geben. Eine Szene ist reine Daten. Die Familie der Tiefe (evolve/dunkel.js) erfindet neue, mischt sie
// und lernt aus dem, was der Mensch dabei tut; aufgeführt werden sie in schreck.js.
//
// Drei Gesetze gelten für jede, auch für die selbst erfundenen: Nichts blitzt schneller, als Augen es vertragen. Es gibt
// höchstens einen lauten Schlag, und er ist begrenzt. Und vor jedem Schreck kommt Zeit – wer nicht wartet, erschreckt niemanden,
// er lärmt nur.

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), PI = Math.PI, zahl = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; };

/** Geräusche, die eine Szene benutzen darf, und wie nah sie gehen: [mindestens, höchstens] Meter */
export const TOENE = { klopfen: [2, 16], schleifen: [1.2, 9], atem: [0.8, 4], kratzen: [1.2, 9], klicken: [1.2, 12], tritt: [1.4, 16], krabbeln: [0.8, 6], holz: [2, 12], lampe: [1, 9], steine: [2, 14], klavier: [5, 20] };
export const GESTALTEN = ['lauscher', 'langbein', 'kriecher', 'spiegel'];
/** Handgriffe und ihre Werte. w: Winkel zum Blick (0 vorn, π hinten), l: Meter, t: Sekunden */
export const HANDGRIFFE = {
  warte: { t: [0.25, 6, 1.6] }, stille: { t: [2, 9, 5] }, zug: { t: [2, 8, 4] },
  licht: { art: ['aus', 'dimm', 'an'], t: [0.4, 6, 2.5] }, lampen: { art: ['aus', 'flackern', 'an'], t: [0.6, 6, 2] },
  ton: { art: Object.keys(TOENE), w: [-PI, PI, PI], l: [0.8, 20, 3], v: [0.25, 1, 0.8] }, stimme: { art: ['name', 'frage', 'uhr'], w: [-PI, PI, PI], l: [0.9, 6, 1.4] },
  gestalt: { art: GESTALTEN, w: [-PI, PI, 0], l: [1.5, 12, 3], t: [0.18, 2.6, 0.5], tut: ['steht', 'naht', 'quert'] },
  tuer: { art: ['auf', 'zu', 'krach'] }, blitz: { n: [1, 4, 1], t: [0.36, 1.2, 0.5], art: ['leer', ...GESTALTEN], l: [3, 14, 11] }, fenster: {}, spur: {}, schlag: { v: [0.2, 1, 0.8] },
};
const ARTEN = Object.keys(HANDGRIFFE), LEICHT = ['warte', 'warte', 'ton', 'ton', 'ton', 'licht', 'lampen', 'stille', 'zug', 'stimme', 'tuer', 'spur', 'fenster', 'gestalt', 'schlag', 'blitz'];

/** Bringt eine beliebige Szene in Ordnung – oder sagt null, wenn nichts daraus wird */
export function pruefeSzene(S) {
  const L = []; let zeit = 0, schlag = 0, wer = 0, aus = 0, vor = 0, sinne = 0, blitze = 0; for (const x of Array.isArray(S?.s) ? S.s.slice(0, 14) : []) {
    const M = x && HANDGRIFFE[x.k]; if (!M) continue; const y = { k: x.k }; for (const [f, m] of Object.entries(M)) y[f] = typeof m[0] === 'string' ? (m.includes(x[f]) ? x[f] : m[0]) : Number(zahl(x[f], m[0], m[1], m[2]).toFixed(2));
    if (y.k === 'ton') { const [a, b] = TOENE[y.art]; y.l = klemm(y.l, a, b); } if (y.k === 'schlag' && ++schlag > 1) continue; if (y.k === 'blitz') { y.n = Math.round(y.n); if (blitze || (y.art !== 'leer' && ++wer > 2)) continue; blitze += y.n; } if (y.k === 'licht' && y.art === 'aus') { y.t = Math.min(y.t, 6.5 - aus); if (y.t < 0.4) continue; aus += y.t; } if (y.k === 'gestalt') { if (++wer > 2) continue; if (y.tut === 'naht') y.l = Math.max(y.l, 3.5); y.t = y.tut === 'steht' ? y.t : Math.max(0.7, y.t); }
    // Vor einem Schreck braucht es Zeit und wenigstens eine Veränderung, die man bemerken konnte
    if ((y.k === 'gestalt' || y.k === 'schlag' || y.k === 'blitz' || (y.k === 'tuer' && y.art === 'krach')) && (vor < 2 || !sinne)) { L.push({ k: 'licht', art: 'dimm', t: 3 }, { k: 'warte', t: Number(Math.max(2, 2.4 - vor).toFixed(2)) }); zeit += 2.4; vor += 2.4; sinne++; }
    if (y.k === 'warte') { zeit += y.t; vor += y.t; } else if (y.k === 'blitz') { zeit += y.n * y.t; vor += y.n * y.t; } else if (!['gestalt', 'schlag'].includes(y.k)) sinne++; L.push(y); if (L.length >= 14 || zeit > 24) break;
  } if (L.length < 3 || zeit < 2) return null; while (L.length && L[L.length - 1].k === 'warte') L.pop(); return L.length < 2 ? null : { id: String(S.id || kennung(L)).slice(0, 16), n: String(S.n || '').replace(/[<>&"`]/g, '').slice(0, 24), von: String(S.von || '').replace(/[<>&"`]/g, '').slice(0, 24), s: L };
}
const kennung = (L) => { let h = 2166136261; for (const c of JSON.stringify(L)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const griff = (rnd, k = LEICHT[Math.floor(rnd() * LEICHT.length)]) => { const y = { k }; for (const [f, m] of Object.entries(HANDGRIFFE[k])) y[f] = typeof m[0] === 'string' ? m[Math.floor(rnd() * m.length)] : m[0] + (m[1] - m[0]) * (f === 't' ? rnd() ** 1.7 : f === 'l' ? rnd() ** 1.5 : rnd()); return y; };

export function wuerfleSzene(rnd) { const L = []; for (let i = 0, n = 4 + Math.floor(rnd() * 6); i < n; i++) { if (i && rnd() < 0.6) L.push(griff(rnd, 'warte')); L.push(griff(rnd)); } return pruefeSzene({ s: L }) || wuerfleSzene(rnd); }
export function aendereSzene(rnd, S, kraft = 0.4) {
  const L = S.s.map((x) => ({ ...x })); for (let i = 0, n = 1 + Math.floor(rnd() * (1 + 3 * kraft)); i < n; i++) { const j = Math.floor(rnd() * L.length), q = rnd(); if (q < 0.45 && L[j]) { const M = HANDGRIFFE[L[j].k], F = Object.keys(M); if (F.length) { const f = F[Math.floor(rnd() * F.length)], m = M[f]; L[j][f] = typeof m[0] === 'string' ? m[Math.floor(rnd() * m.length)] : klemm(L[j][f] + (rnd() + rnd() - 1) * (m[1] - m[0]) * kraft, m[0], m[1]); } } else if (q < 0.65) L.splice(j, 0, griff(rnd)); else if (q < 0.8 && L.length > 4) L.splice(j, 1); else if (q < 0.9 && L.length > 2) { const a = Math.floor(rnd() * L.length); [L[a], L[j]] = [L[j], L[a]]; } else L.splice(j, 1, griff(rnd)); }
  return pruefeSzene({ s: L });
}
export function mischeSzene(rnd, A, B) { const a = 1 + Math.floor(rnd() * (A.s.length - 1)), b = Math.floor(rnd() * B.s.length); return pruefeSzene({ s: [...A.s.slice(0, a), ...B.s.slice(b)] }); }

/** Was eine Szene ausmacht, in Zahlen – daran lernt die Tiefe, was wirkt */
export const SZENE_MERKMALE = ['eins', 'vorbereitung', 'vorbereitung2', 'sinne', 'stille', 'dunkel', 'hinten', 'umlenkung', 'schlag', 'gestalt', 'nah', 'kurz', 'naht', 'stimme', 'tuer', 'nichts', 'nachklang', 'laenge', 'leise', 'atem', 'blitz', 'blitz_naeher'];
export function szeneMerkmale(S) {
  let blitz = 0, naeher = 0, t = 0, hoehe = -1, wo = 0, sinne = new Set(), still = 0, dunkel = 0, hinten = 0, toene = 0, laut = 0, stimme = 0, tuer = 0, atem = 0, g = null, schlag = 0, letzt = null; const L = S.s; L.forEach((x, i) => { if (x.k === 'warte') t += x.t; else if (x.k === 'stille') still += x.t; else if (x.k === 'licht' && x.art === 'aus') dunkel += x.t; else if (x.k === 'ton') { toene++; laut += x.v; if (Math.abs(x.w) > 1.9) hinten++; letzt = x.w; if (x.art === 'atem') atem++; } else if (x.k === 'stimme') stimme++; else if (x.k === 'tuer') tuer++; if (x.k === 'schlag') schlag = x.v; if (x.k === 'gestalt' && !g) { g = x; } if (x.k === 'blitz') { blitz = 1; naeher = x.art !== 'leer' && x.n > 1 ? x.n / 4 : 0; } if (hoehe < 0 && (x.k === 'gestalt' || x.k === 'schlag' || (x.k === 'blitz' && x.art !== 'leer') || (x.k === 'tuer' && x.art === 'krach'))) { hoehe = t; wo = i; } if (hoehe < 0 && x.k !== 'warte') sinne.add(x.k === 'lampen' ? 'licht' : x.k); });
  const v = hoehe < 0 ? t : hoehe, um = g && letzt !== null ? Math.abs(Math.atan2(Math.sin(g.w - letzt), Math.cos(g.w - letzt))) / PI : 0; return Float64Array.from([1, Math.min(1.5, v / 8), Math.min(2.25, (v / 8) ** 2), sinne.size / 4, Math.min(1, still / 8), Math.min(1, dunkel / 6), toene ? hinten / toene : 0, um, schlag, g ? 1 : 0, g ? 1 - (g.l - 1.5) / 10.5 : 0, g ? 1 - Math.min(1, g.t / 2) : 0, g?.tut === 'naht' ? 1 : 0, Math.min(1, stimme), Math.min(1, tuer), hoehe < 0 ? 1 : 0, Math.min(1, Math.max(0, t - v) / 4), Math.min(1.5, L.length / 9), toene ? 1 - laut / toene : 0, Math.min(1, atem / 2), blitz, naeher]);
}
/**
 * Womit die Tiefe anfängt, bevor sie jemanden kennt: Zeit vor dem Schreck hilft, aber nicht endlos. Hinten ist schlimmer als vorn.
 * Erst dort ein Geräusch, dann hier jemand. Kurz und nah. Und manchmal: gar nichts.
 */
export const SZENE_AHNUNG = Float64Array.from([-0.25, 1.35, -0.72, 0.3, 0.3, 0.3, 0.35, 0.42, 0.22, 0.2, 0.28, 0.22, 0.12, 0.22, 0.1, 0.34, 0.15, -0.2, 0.15, 0.2, 0.12, 0.6]);

const Z = (n, s) => pruefeSzene({ n, von: 'Der Erste', s });
/** Die ersten Szenen, von Hand. Von hier aus erfindet die Tiefe weiter */
export const SZENEN_0 = [
  Z('Wer trägt das Licht', [{ k: 'licht', art: 'dimm', t: 4 }, { k: 'warte', t: 3 }, { k: 'licht', art: 'aus', t: 4 }, { k: 'ton', art: 'schleifen', w: 3, l: 4, v: 0.7 }, { k: 'warte', t: 1.6 }, { k: 'ton', art: 'atem', w: 2.8, l: 1.2, v: 0.9 }, { k: 'warte', t: 1.8 }, { k: 'licht', art: 'an', t: 1 }, { k: 'gestalt', art: 'lauscher', w: 0, l: 2.2, t: 0.45, tut: 'steht' }, { k: 'schlag', v: 0.9 }]),
  Z('Es zählt mit', [{ k: 'stille', t: 8 }, { k: 'warte', t: 2.5 }, { k: 'ton', art: 'klopfen', w: 2.2, l: 9, v: 0.7 }, { k: 'warte', t: 3 }, { k: 'ton', art: 'klopfen', w: 2.6, l: 5, v: 0.8 }, { k: 'warte', t: 3 }, { k: 'ton', art: 'klopfen', w: 3.1, l: 2, v: 0.9 }, { k: 'warte', t: 3.5 }, { k: 'stimme', art: 'uhr', w: 3.1, l: 1.2 }]),
  Z('Oben entlang', [{ k: 'lampen', art: 'flackern', t: 3 }, { k: 'warte', t: 2.4 }, { k: 'ton', art: 'krabbeln', w: 0.4, l: 6, v: 0.7 }, { k: 'warte', t: 1.4 }, { k: 'gestalt', art: 'kriecher', w: 0, l: 8, t: 1.8, tut: 'naht' }, { k: 'lampen', art: 'aus', t: 3 }, { k: 'warte', t: 2 }, { k: 'ton', art: 'klicken', w: 3.1, l: 2, v: 0.9 }]),
  Z('Jemand ist gegangen', [{ k: 'tuer', art: 'auf' }, { k: 'zug', t: 5 }, { k: 'warte', t: 4 }, { k: 'ton', art: 'tritt', w: 1.2, l: 7, v: 0.6 }, { k: 'warte', t: 0.8 }, { k: 'ton', art: 'tritt', w: 1.6, l: 9, v: 0.5 }, { k: 'warte', t: 2.5 }, { k: 'tuer', art: 'zu' }]),
  Z('Hinter dir, nein, davor', [{ k: 'ton', art: 'holz', w: 1, l: 6, v: 0.5 }, { k: 'warte', t: 3.4 }, { k: 'stimme', art: 'name', w: 3.1, l: 1.2 }, { k: 'warte', t: 1.9 }, { k: 'gestalt', art: 'spiegel', w: 0, l: 3, t: 0.35, tut: 'steht' }]),
  Z('Der Lange', [{ k: 'licht', art: 'dimm', t: 6 }, { k: 'warte', t: 3 }, { k: 'gestalt', art: 'langbein', w: 0.2, l: 11, t: 1.6, tut: 'quert' }, { k: 'warte', t: 4 }, { k: 'ton', art: 'atem', w: 3.1, l: 1, v: 0.9 }]),
  Z('Drei Bilder', [{ k: 'lampen', art: 'flackern', t: 2.4 }, { k: 'warte', t: 2.6 }, { k: 'lampen', art: 'aus', t: 7 }, { k: 'licht', art: 'aus', t: 6 }, { k: 'warte', t: 2.4 }, { k: 'ton', art: 'schleifen', w: 0, l: 9, v: 0.6 }, { k: 'warte', t: 1.3 }, { k: 'blitz', n: 4, t: 0.62, art: 'langbein', l: 12 }, { k: 'schlag', v: 1 }]),
  Z('Wetterleuchten', [{ k: 'stille', t: 6 }, { k: 'licht', art: 'dimm', t: 8 }, { k: 'warte', t: 3.5 }, { k: 'blitz', n: 1, t: 0.6, art: 'leer', l: 12 }, { k: 'warte', t: 3 }, { k: 'blitz', n: 1, t: 0.6, art: 'lauscher', l: 9 }, { k: 'warte', t: 2.4 }, { k: 'ton', art: 'atem', w: 3.1, l: 1.1, v: 0.9 }]),
  Z('Nichts', [{ k: 'stille', t: 9 }, { k: 'licht', art: 'dimm', t: 6 }, { k: 'warte', t: 6 }, { k: 'ton', art: 'lampe', w: -1.5, l: 3, v: 0.5 }]),
  Z('Besuch am Fenster', [{ k: 'ton', art: 'tritt', w: 0.6, l: 6, v: 0.5 }, { k: 'warte', t: 1.6 }, { k: 'fenster' }, { k: 'warte', t: 4.5 }, { k: 'ton', art: 'kratzen', w: 0.4, l: 4, v: 0.7 }, { k: 'warte', t: 2 }, { k: 'spur' }]),
].filter(Boolean);
void ARTEN;
