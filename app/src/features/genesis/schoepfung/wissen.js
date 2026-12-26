// Alles, was GENESIS von Anfang an kennt, an einem Ort. Was er dazulernt (geist.js) und was man ihm beibringt (verstand.js),
// kommt als Gedanke dazu und wird genauso benutzt.

import { WESEN, LEUTE } from './wesen_wissen.js';
import { DINGE } from './dinge_wissen.js';
import { DINGE2 } from './dinge2_wissen.js';
import { DINGE3 } from './dinge3_wissen.js';
import { NATUR, BAUTEN } from './natur_wissen.js';

export const REZEPTE = {};
for (const [art, T] of [['wesen', WESEN], ['leute', LEUTE], ['ding', DINGE], ['ding', DINGE2], ['ding', DINGE3], ['natur', NATUR], ['bau', BAUTEN]]) for (const [k, r] of Object.entries(T)) { if (REZEPTE[k]) throw new Error(`zweimal: ${k}`); r.id = k; r.art = r.leut ? 'leute' : r.tier ? 'wesen' : art; REZEPTE[k] = r; }
// Alles Lebendige bekommt eine durchgehende Haut (formen.js: fleisch)
for (const r of Object.values(REZEPTE)) if (r.tier || r.leut) { const f = r.f, o = { weich: r.leut ? 0.42 : 0.55, ziel: r.lebt?.gross ? 15000 : 10000, kurz: r.o?.fuss === 'huf' && !/schaf|ziege/.test(r.w) ? 1 : 0, ...(r.haut || {}) }; r.f = (S, G) => { S.fleisch(o, () => f(S, G)); }; }
export const ALLE = Object.keys(REZEPTE);
