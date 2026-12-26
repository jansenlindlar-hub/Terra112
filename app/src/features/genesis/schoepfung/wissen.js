// Alles, was GENESIS von Anfang an kennt, an einem Ort. Was er dazulernt (geist.js) und was man ihm beibringt (verstand.js),
// kommt als Gedanke dazu und wird genauso benutzt.

import { WESEN, LEUTE } from './wesen_wissen.js';
import { DINGE } from './dinge_wissen.js';
import { DINGE2 } from './dinge2_wissen.js';
import { DINGE3 } from './dinge3_wissen.js';
import { NATUR, BAUTEN } from './natur_wissen.js';
import { SACHEN_HAUS } from './sachen_haus.js';
import { SACHEN_KLEIN } from './sachen_klein.js';
import { SACHEN_STADT } from './sachen_stadt.js';
import { SACHEN_NATUR } from './sachen_natur.js';
import { TIERE_MEHR, LEUTE_MEHR } from './wesen_mehr.js';

export const REZEPTE = {};
// Das Genauere zuerst: Nennt ein jüngeres Rezept dasselbe Wort wie ein älteres, das es nur mitmeinte, gilt das jüngere
for (const [art, T] of [['wesen', TIERE_MEHR], ['leute', LEUTE_MEHR], ['ding', SACHEN_KLEIN], ['ding', SACHEN_HAUS], ['ding', SACHEN_STADT], ['ding', SACHEN_NATUR], ['wesen', WESEN], ['leute', LEUTE], ['ding', DINGE], ['ding', DINGE2], ['ding', DINGE3], ['natur', NATUR], ['bau', BAUTEN]]) for (const [k, r] of Object.entries(T)) { if (REZEPTE[k]) throw new Error(`zweimal: ${k}`); r.id = k; r.art = r.leut ? 'leute' : r.tier ? 'wesen' : art; REZEPTE[k] = r; }
// Alles Lebendige bekommt eine durchgehende Haut (formen.js: fleisch)
for (const r of Object.values(REZEPTE)) if (r.tier || r.leut) { const f = r.f, o = { weich: r.leut ? 0.42 : 0.55, ziel: r.lebt?.gross ? 15000 : 10000, kurz: r.o?.fuss === 'huf' && !/schaf|ziege/.test(r.w) ? 1 : 0, ...(r.haut || {}) }; r.f = (S, G) => { S.fleisch(o, () => f(S, G)); }; }
Object.assign(WESEN, TIERE_MEHR); Object.assign(LEUTE, LEUTE_MEHR);
export const ALLE = Object.keys(REZEPTE);
