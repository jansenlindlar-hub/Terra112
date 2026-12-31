// Der lernende Kern im Programm (src/kern). Er wird erst geladen, wenn ihn jemand ruft: await __terra.genesis.lernkern(). Kein Bild, kein Knopf und kein
// Spielstand hängt an ihm. Seine Bibliothek liegt in einem eigenen Fach des Browsers („terra.kern“); beim ersten Öffnen nimmt sie die mitgelieferte
// Ausfuhr auf (assets/library/kern.txt), nachdem Prüfsumme und jedes Werkzeug nachgerechnet sind.

import { Kern } from '../../kern/kern.js';
import { Bibliothek } from '../../kern/bibliothek.js';
import { Browserablage, Speicher } from '../../kern/ablage.js';
import { ausErfahrung, ausEvolution, wirktWie } from '../../kern/speicher.js';
import { gueltig } from '../../kern/sprache.js';

/** Ein Werkzeug darf nur bestehen aus Schritten der Sprache und Werkzeugen, die schon da sind */
export const nachgerechnet = (e, bib) => e.art !== 'faehigkeit' || gueltig(e.weg, { get: (i) => { const f = bib.hole(`faehigkeit:${i}`); return f && { ein: f.von }; } }, { par: e.von.length, ein: 0 }) || 'kein gültiges Verfahren';

export async function oeffne(gen, { name = 'terra.kern' } = {}) {
  let ablage = new Browserablage(name), bib; try { bib = await new Bibliothek({ ablage }).oeffne(); } catch { ablage = new Speicher(); bib = await new Bibliothek({ ablage }).oeffne(); /* privates Fenster: dann eben nur bis zum Schließen */ }
  let bericht = null; if (!bib.E.size) try { const r = await fetch(new URL('../../../assets/library/kern.txt', import.meta.url)); if (r.ok) { bib.schreibt = false; bericht = bib.importiere(await r.text(), nachgerechnet, { vertraut: true }); bib.schreibt = true; await bib.verdichte(); /* alles in einer Buchung */ } } catch (e) { console.info('[kern] Mitgelieferte Bibliothek', String(e?.message || e)); }
  const methode = bib.hole('methode:gelernt'), K = Kern.aus(bib, methode?.weg?.suche ? { methode: { ...methode.weg, gesetze: methode.zusatz?.gesetze || [] } } : {}); K.quellen = [ausErfahrung(gen.spiel?.schoepf?.geist?.erfahrung), ausEvolution(gen.evo?.world?.lib)]; K.bericht = bericht; K.sucheWirkung = (Z, o = {}) => bib.suche({ wozu: Z.join(', '), wirkung: wirktWie(Z), quellen: K.quellen, ...o }); return K;
}
