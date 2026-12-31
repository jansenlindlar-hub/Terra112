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
import { SACHEN_GEWICHT } from './sachen_gewicht.js';
import { SACHEN_WELTEN } from './sachen_welten.js';
import { TIERE_SORTEN } from './wesen_arten.js';
import { TIERE_MEHR, LEUTE_MEHR } from './wesen_mehr.js';
import { DINGE_HAUSHALT } from './dinge_haushalt.js';
import { DINGE_TECHNIK } from './dinge_technik.js';
import { DINGE_WERKZEUG } from './dinge_werkzeug.js';
import { DINGE_KLEIDUNG } from './dinge_kleidung.js';
import { DINGE_ESSEN } from './dinge_essen.js';
import { DINGE_SPIEL } from './dinge_spiel.js';
import { DINGE_ECHT, gibEcht } from './dinge_echt.js';
import { DINGE_SCHIFF } from './dinge_schiff.js';
import { DINGE_BAUTEN } from './dinge_bauten.js';
import { DINGE_ORTE } from './dinge_orte.js';
import { DINGE_MEHR } from './dinge_mehr.js';
import { DINGE_LAND } from './dinge_land.js';
import { DINGE_RAUM } from './dinge_raum.js';
import { DINGE_KRAM } from './dinge_kram.js';
import { DINGE_INNEN } from './dinge_innen.js';
import { MEHR_WORTE } from './dinge_worte.js';

/** Eine Sorte nimmt ihrem Verwandten die Wörter ab, die nur mitgemeint waren: ‚Dackel‘ stand beim Hund, ‚Rentier‘ beim Hirsch */
{ const nackt = (w) => w.replace('*', ''), neu = new Set(Object.values(TIERE_SORTEN).flatMap((r) => r.w.split(' ').map(nackt))); for (const T of [TIERE_MEHR, WESEN]) for (const r of Object.values(T)) r.w = r.w.split(' ').filter((w) => !neu.has(nackt(w))).join(' '); }
export const REZEPTE = {};
// Die jüngsten Dinge tragen Namen, die es als Kennung schon geben kann (‚krug‘): Sie bekommen dann eine 2 dahinter, gespeicherte Welten behalten ihre alten Dinge
const NEUER = [['ding', DINGE_SCHIFF], ['ding', DINGE_BAUTEN], ['ding', DINGE_ORTE], ['ding', DINGE_MEHR], ['ding', DINGE_LAND], ['ding', DINGE_RAUM], ['ding', DINGE_KRAM], ['ding', DINGE_INNEN], ['ding', DINGE_ECHT], ['ding', DINGE_HAUSHALT], ['ding', DINGE_TECHNIK], ['ding', DINGE_WERKZEUG], ['ding', DINGE_KLEIDUNG], ['ding', DINGE_ESSEN], ['ding', DINGE_SPIEL]], ALT = new Set([TIERE_SORTEN, TIERE_MEHR, LEUTE_MEHR, SACHEN_KLEIN, SACHEN_HAUS, SACHEN_STADT, SACHEN_NATUR, SACHEN_WELTEN, SACHEN_GEWICHT, WESEN, LEUTE, DINGE, DINGE2, DINGE3, NATUR, BAUTEN].flatMap((T) => Object.keys(T)));
for (const [art, T] of NEUER) for (const [k0, r] of Object.entries(T)) { let k = k0; while (ALT.has(k) || REZEPTE[k]) k += '2'; r.id = k; r.art = r.leut ? 'leute' : r.tier ? 'wesen' : art; REZEPTE[k] = r; }
// Das Genauere zuerst: Nennt ein jüngeres Rezept dasselbe Wort wie ein älteres, das es nur mitmeinte, gilt das jüngere
for (const [art, T] of [['wesen', TIERE_SORTEN], ['wesen', TIERE_MEHR], ['leute', LEUTE_MEHR], ['ding', SACHEN_KLEIN], ['ding', SACHEN_HAUS], ['ding', SACHEN_STADT], ['ding', SACHEN_NATUR], ['ding', SACHEN_WELTEN], ['ding', SACHEN_GEWICHT], ['wesen', WESEN], ['leute', LEUTE], ['ding', DINGE], ['ding', DINGE2], ['ding', DINGE3], ['natur', NATUR], ['bau', BAUTEN]]) for (const [k, r] of Object.entries(T)) { if (REZEPTE[k]) throw new Error(`zweimal: ${k}`); r.id = k; r.art = r.leut ? 'leute' : r.tier ? 'wesen' : art; REZEPTE[k] = r; }
// Weitere Namen, die dasselbe Ding meinen: Sie gehören dann nur noch diesem Rezept
{ const nackt = (w) => w.replace('*', ''), M = new Map(Object.entries(MEHR_WORTE).flatMap(([k, w]) => w.split(' ').filter(Boolean).map((x) => [nackt(x), k]))); for (const r of Object.values(REZEPTE)) if (r.w) r.w = r.w.split(' ').filter((w) => !M.has(nackt(w)) || M.get(nackt(w)) === r.id).join(' '); for (const [k, w] of Object.entries(MEHR_WORTE)) { const r = REZEPTE[k]; if (!r) throw new Error(`Worte ohne Rezept: ${k}`); r.w = [...new Set([...String(r.w || '').split(' '), ...w.split(' ')])].filter(Boolean).join(' '); } }
gibEcht(REZEPTE);
// Alles Lebendige bekommt eine durchgehende Haut (formen.js: fleisch)
for (const r of Object.values(REZEPTE)) if (r.tier || r.leut) { const f = r.f, o = { weich: r.leut ? 0.42 : 0.55, ziel: r.lebt?.gross ? 15000 : 10000, kurz: r.o?.fuss === 'huf' && !/schaf|ziege/.test(r.w) ? 1 : 0, ...(r.haut || {}) }; r.f = (S, G) => { S.fleisch(o, () => f(S, G)); }; }
Object.assign(WESEN, TIERE_MEHR, TIERE_SORTEN); Object.assign(LEUTE, LEUTE_MEHR);
export const ALLE = Object.keys(REZEPTE);
