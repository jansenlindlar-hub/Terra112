// Das Lernbuch: vier Situationen, aus denen GENESIS lernt. Sie hat sich enthalten, sie hat trotz eines offenen Einwands geantwortet, sie ist widerlegt worden, oder etwas hat unerwartet geklappt.
// Jeder Eintrag hält fest, was sie sah, was sie glaubte, was dagegen sprach und was wirklich geschah. Ohne Rückmeldung bleibt er ungeklärt. Aus dem Buch entstehen ihre eigenen Lernaufträge.
export const LAGEN = { enthalten: 'Sie hat sich enthalten', einwand: 'Sie hat trotz Einwand geantwortet', widerlegt: 'Sie lag falsch und hat es selbst gemerkt', erfolg: 'Es hat unerwartet geklappt' };
const js = JSON.stringify;
export class Lernbuch {
  constructor(d = {}) { this.E = d.E || []; this.nr = d.nr || 0; this.grenze = d.grenze || 4000; }
  /** e: { lage, bsp, erklaerung, einwaende, vorhersagen, probe, beobachtet, sicher, aufwand, herkunft, weg, von, bestaetigt, zustand } */
  eintrag(e) { const q = { nr: ++this.nr, geklaert: e.beobachtet !== undefined, ...e }; this.E.push(q); return q; }
  /** Woran erkennt man, dass zwei Fälle ähnlich sind? Nicht am Namen der Aufgabe, sondern am Verhalten: Art der Daten, Richtung der Abweichung, Eigenheit der Probe */
  static gestalt(e) { const a = (v) => (Array.isArray(v) ? (Array.isArray(v[0]) ? 'm' : 'f') : typeof v), d = typeof e.beobachtet === 'number' && typeof e.vorhergesagt === 'number' ? (e.beobachtet > e.vorhergesagt ? 'mehr' : 'weniger') : 'anders'; return `${a(e.bsp?.[0]?.x?.[0])}>${a(e.bsp?.[0]?.y)}|${d}|${e.eigenheit || ''}`; }
  /** Offene Fälle, nach Ähnlichkeit gebündelt. Drei ähnliche sind ein Anlass für eine gemeinsame Suche, ein einzelner aussagekräftiger Gegenbeweis bekommt einen kleinen eigenen Versuch */
  auftraege({ ab = 3 } = {}) { const G = new Map(); for (const e of this.E) if (!e.erledigt && (e.lage === 'enthalten' || e.lage === 'widerlegt') && !e.geloest) { const k = Lernbuch.gestalt(e); if (!G.has(k)) G.set(k, []); G.get(k).push(e); } return [...G.entries()].map(([k, L]) => ({ gestalt: k, faelle: L, gemeinsam: L.length >= ab, wert: L.reduce((s, e) => s + (e.lage === 'widerlegt' ? 1.5 : 1) * (e.sicher ?? 0.5), 0) / (1 + 0.1 * L.length) + (L.length >= ab ? 2 : 0) })).sort((a, b) => b.wert - a.wert); }
  zaehlung() { const Z = { enthalten: 0, einwand: 0, widerlegt: 0, erfolg: 0, ungeklaert: 0 }; for (const e of this.E) { Z[e.lage]++; if (!e.geklaert) Z.ungeklaert++; } return Z; }
  daten() { return { E: this.E.length > this.grenze ? [...this.E.slice(0, 200), ...this.E.slice(-(this.grenze - 200))] : this.E, nr: this.nr, grenze: this.grenze }; }
}
export { js };
