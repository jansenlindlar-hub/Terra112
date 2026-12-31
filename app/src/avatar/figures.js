// Figuren und Aussehen. Ein Aussehen (Look) ist reine Daten – dieselben Felder beschreiben die
// eigene Figur, die anderer Menschen (über Presence) und die von Passanten:
//   { name, figure: 'human-f1' | 'human-m1' | …, cloak: '#rrggbb' (Akzentfarbe am Jetpack), wing }
// "cloak" und "wing" heißen aus Fassung 1 so (Umhang, Segel) und bleiben, weil gespeicherte
// Einstellungen und der Presence-Zustand diese Namen tragen. cloak ist heute die Akzentfarbe.

import { extendStrings } from '../ui/i18n.js';
import { KLEIDER, KRAKE, WESEN, pruefe, pruefeKleid } from './bauplan.js';

/** Figuren der Bibliothek (assets/library/avatar). motion: welcher Bewegungssatz zum Skelett passt. */
export const FIGURES = [
  { id: 'human-f1', sex: 'f', motion: 'motion-f', label: 'figureF1' },
  { id: 'human-m1', sex: 'm', motion: 'motion-m', label: 'figureM1' },
  { id: 'human-f2', sex: 'f', motion: 'motion-f', label: 'figureF2' },
  { id: 'human-m2', sex: 'm', motion: 'motion-m', label: 'figureM2' },
  // Fassung 9: Nova (nach Entwurfsvorlage, Kleidung als Schalen, eigenes leichtes Modell).
  // Ab Fassung 8: fein gebaute Figuren (MakeHuman, auf dasselbe Skelett gesetzt). Sie stehen am Ende, weil
  // guessFigure() die ersten beiden Plätze fest belegt; im Menü rücken sie nach vorn (lead). Als Passanten
  // wären sie zu schwer (crowd: false) – auf der Straße laufen weiter die leichten Figuren.
  { id: 'human-f3', sex: 'f', motion: 'motion-f', label: 'figureF3', lead: true, crowd: false },
  { id: 'human-f4', sex: 'f', motion: 'motion-f', label: 'figureF4', lead: 2, crowd: false },
  // Aus dem Baukasten (bauplan.js): kein Modell, keine Bilder, nur ein Plan. Weitere kommen mit erfinde() dazu.
  { id: 'krake', wesen: KRAKE, label: 'figureKrake', lead: 9, crowd: false },
  { id: 'wanderer', wesen: WESEN.wanderer, label: 'figureWanderer', lead: 1.5, crowd: false },
  { id: 'mooshirsch', wesen: WESEN.mooshirsch, label: 'figureMooshirsch', lead: 1.4, crowd: false },
  { id: 'glutvogel', wesen: WESEN.glutvogel, label: 'figureGlutvogel', lead: 1.3, crowd: false },
  { id: 'mondqualle', wesen: WESEN.mondqualle, label: 'figureMondqualle', lead: 1.2, crowd: false },
  { id: 'schlangendrache', wesen: WESEN.schlangendrache, label: 'figureSchlangendrache', lead: 1.1, crowd: false },
  // Echte Tiere (features/genesis/lebendig): Leib, Fell und Knochen vom Scan, gezeichnet wie die Tiere der Welt
  ...[['loewe', 'Löwe', 'Lion'], ['tiger', 'Tiger', 'Tiger'], ['wolf', 'Wolf', 'Wolf'], ['fuchs', 'Fuchs', 'Fox'], ['baer', 'Bär', 'Bear'], ['elefant', 'Elefant', 'Elephant'], ['pferd', 'Pferd', 'Horse'], ['einhorn', 'Einhorn', 'Unicorn'], ['pegasus', 'Pegasus', 'Pegasus'], ['hirsch', 'Hirsch', 'Stag'], ['katze', 'Katze', 'Cat'], ['schaeferhund', 'Schäferhund', 'Shepherd dog'], ['panther', 'Panther', 'Panther'], ['giraffe', 'Giraffe', 'Giraffe'], ['adler', 'Adler', 'Eagle'], ['eule', 'Eule', 'Owl'], ['rabe', 'Rabe', 'Raven'], ['schwan', 'Schwan', 'Swan'], ['drache', 'Drache', 'Dragon'], ['eisdrache', 'Eisdrache', 'Ice dragon'], ['greif', 'Greif', 'Griffin'], ['phoenix', 'Phönix', 'Phoenix'], ['werwolf', 'Werwolf', 'Werewolf'], ['minotaurus', 'Minotaurus', 'Minotaur']].map(([k, de, en], i) => ({ id: `echt-${k}`, echt: k, name: { de, en }, lead: 0.9 - i * 0.01, crowd: false })),
];
/** Kleidungsstücke für Wesen: { id, kleid: Plan, label oder name } */
export const GARDEROBE = Object.entries(KLEIDER).map(([id, kleid]) => ({ id, kleid, label: `kleid_${id}` }));

/**
 * Neue Figuren und Kleider ins Menü bringen, etwa Erfindungen von GENESIS. Gleiche id ersetzt das Alte. Kennungen beginnen mit
 * 'gen-' (danach höchstens 20 kleine Buchstaben, Ziffern, Striche): So weiß eine gespeicherte Auswahl auch dann noch, dass sie ein Wesen meint, wenn die Erfindung erst später geladen wird.
 * @param {{ figuren?: {id, plan, name, kleider?: string[]}[], kleider?: {id, plan, name}[] }} o
 */
export function erfinde({ figuren = [], kleider = [] } = {}) {
  const rein = (L, x) => { const i = L.findIndex((y) => y.id === x.id); if (i < 0) L.push(x); else L[i] = { ...L[i], ...x }; };
  for (const f of figuren) if (f?.id && f.plan) rein(FIGURES, { id: String(f.id), wesen: pruefe(f.plan), name: f.name || f.plan.name, lead: 2.5, crowd: false }); for (const k of kleider) if (k?.id && k.plan) rein(GARDEROBE, { id: String(k.id), kleid: pruefeKleid(k.plan), name: k.name || k.plan.name });
}
/** Welche Gestalt der Tierbibliothek eine Figur ist, oder null. ‚echt-‘ allein genügt: Jede Art kann gewünscht werden, auch wenn sie nicht im Menü steht */
export const echtVon = (id) => (/^echt-/.test(id || '') ? id.slice(5) : null);
/** Der Bauplan einer Figur oder null (dann ist sie ein Mensch) */
export const planVon = (id) => FIGURES.find((f) => f.id === id)?.wesen || (/^gen-/.test(id || '') ? KRAKE : null);
/** Was die Figur anhat, als Pläne */
export const kleiderVon = (look) => (Array.isArray(look?.kleid) ? look.kleid : []).map((id) => GARDEROBE.find((g) => g.id === id)?.kleid).filter(Boolean);
/** Figuren für Passanten: nur die leichten. */
export const CROWD_FIGURES = FIGURES.filter((f) => f.crowd !== false);
/** Reihenfolge im Menü: die fein gebauten zuerst. */
export const menuOrder = (list) => [...list].sort((a, b) => (Number(b.lead) || 0) - (Number(a.lead) || 0));
export const figureById = (id) => FIGURES.find((f) => f.id === id) || FIGURES[0];

export const ACCENT_COLORS = ['#d9694a', '#e0a63c', '#4f9a7b', '#3f7fbf', '#8a63c9', '#d15a8a', '#f1f5f3', '#3a3f4a'];
export const DEFAULT_LOOK = { name: '', cloak: '#d9694a', wing: '#f1f5f3', figure: 'human-f4', shades: true };

/** Aussehen prüfen und auffüllen (auch für Zustände, die aus dem Netz kommen). */
export function normalizeLook(look = {}) {
  const hex = (v, fallback) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
  const id = look.figure || look.fig, figure = typeof id === 'string' && (/^gen-[a-z0-9-]{1,20}$/.test(id) || /^ich-[a-z0-9]{1,24}$/.test(id) || /^echt-[a-z0-9_]{1,24}$/.test(id) || FIGURES.some((f) => f.id === id)) ? id : null;
  return {
    name: typeof look.name === 'string' ? look.name : '',
    cloak: hex(look.cloak, DEFAULT_LOOK.cloak), wing: hex(look.wing, DEFAULT_LOOK.wing),
    figure: figure || guessFigure(look),
    shades: look.shades !== false,                 // Sonnenbrille (nur Figuren, die eine haben)
    gross: Number.isFinite(look.gross) ? Math.min(2, Math.max(0.35, look.gross)) : 1,       // Größe und Kleider (nur Wesen aus dem Baukasten)
    kleid: (Array.isArray(look.kleid) ? look.kleid : []).filter((k) => typeof k === 'string').slice(0, 5),
  };
}

/** Fehlt die Figur (ältere Gegenstellen), entscheidet die Farbe – so sehen nicht alle gleich aus. */
function guessFigure(look) {
  const s = String(look.cloak || '') + String(look.name || '');
  if (!s) return DEFAULT_LOOK.figure;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return FIGURES[h % 2].id;
}

extendStrings({
  de: {
    figureF1: 'Mara', figureM1: 'Henrik', figureF2: 'Elif', figureM2: 'Samir', figureF3: 'Lia', figureF4: 'Nova', figureKrake: 'Krake', figureWanderer: 'Wanderer', figureMooshirsch: 'Mooshirsch', figureGlutvogel: 'Glutvogel', figureMondqualle: 'Mondqualle', figureSchlangendrache: 'Drache',
    kleid_sternenumhang: 'Sternenumhang', kleid_korallenkrone: 'Korallenkrone', kleid_nebelschleier: 'Nebelschleier', kleid_goldreifen: 'Goldreifen', kleidWahl: 'Kleidung (für Wesen, bis zu fünf Stücke)',
    figureChoice: 'Figur', figureSize: 'Größe (Krake und andere Wesen)', accentColor: 'Akzentfarbe (Jetpack, Leuchten der Haut)', shades: 'Sonnenbrille',
    figureCredit: 'Figuren: MakeHuman Community (CC0 / CC BY) und Microsoft Rocketbox Avatar Library (MIT) – Einzelheiten in den Quellen.',
  },
  en: {
    figureF1: 'Mara', figureM1: 'Henrik', figureF2: 'Elif', figureM2: 'Samir', figureF3: 'Lia', figureF4: 'Nova', figureKrake: 'Octopus', figureWanderer: 'Wanderer', figureMooshirsch: 'Moss Stag', figureGlutvogel: 'Ember Bird', figureMondqualle: 'Moon Jelly', figureSchlangendrache: 'Dragon',
    kleid_sternenumhang: 'Star Cloak', kleid_korallenkrone: 'Coral Crown', kleid_nebelschleier: 'Veil of Mist', kleid_goldreifen: 'Golden Rings', kleidWahl: 'Clothing (for beings, up to five pieces)',
    figureChoice: 'Character', figureSize: 'Size (octopus and other beings)', accentColor: 'Accent colour (jetpack, skin glow)', shades: 'Sunglasses',
    figureCredit: 'Characters: MakeHuman Community (CC0 / CC BY) and Microsoft Rocketbox Avatar Library (MIT) – see credits.',
  },
});
