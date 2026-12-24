// Figuren und Aussehen. Ein Aussehen (Look) ist reine Daten – dieselben Felder beschreiben die
// eigene Figur, die anderer Menschen (über Presence) und die von Passanten:
//   { name, figure: 'human-f1' | 'human-m1' | …, cloak: '#rrggbb' (Akzentfarbe am Jetpack), wing }
// "cloak" und "wing" heißen aus Fassung 1 so (Umhang, Segel) und bleiben, weil gespeicherte
// Einstellungen und der Presence-Zustand diese Namen tragen. cloak ist heute die Akzentfarbe.

import { extendStrings } from '../ui/i18n.js';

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
];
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
  const figure = FIGURES.some((f) => f.id === (look.figure || look.fig)) ? (look.figure || look.fig) : null;
  return {
    name: typeof look.name === 'string' ? look.name : '',
    cloak: hex(look.cloak, DEFAULT_LOOK.cloak), wing: hex(look.wing, DEFAULT_LOOK.wing),
    figure: figure || guessFigure(look),
    shades: look.shades !== false,                 // Sonnenbrille (nur Figuren, die eine haben)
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
    figureF1: 'Mara', figureM1: 'Henrik', figureF2: 'Elif', figureM2: 'Samir', figureF3: 'Lia', figureF4: 'Nova',
    figureChoice: 'Figur', accentColor: 'Akzentfarbe am Jetpack', shades: 'Sonnenbrille',
    figureCredit: 'Figuren: MakeHuman Community (CC0 / CC BY) und Microsoft Rocketbox Avatar Library (MIT) – Einzelheiten in den Quellen.',
  },
  en: {
    figureF1: 'Mara', figureM1: 'Henrik', figureF2: 'Elif', figureM2: 'Samir', figureF3: 'Lia', figureF4: 'Nova',
    figureChoice: 'Character', accentColor: 'Jetpack accent colour', shades: 'Sunglasses',
    figureCredit: 'Characters: MakeHuman Community (CC0 / CC BY) and Microsoft Rocketbox Avatar Library (MIT) – see credits.',
  },
});
