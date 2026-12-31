// Die Wissenstafel: ein gemeinsames Brett je Versuchslinie. Jede Einheit, groß oder klein, darf lesen und schreiben; niemand muss glauben, was dort steht.
//
//   Fund       ein Teil, das bei jemandem geholfen hat, mit den Fällen, an denen man es nachprüfen kann, und den Fällen, an denen es schadete
//   Verfahren  wie jemand etwas verkleinert hat: das Verfahren selbst, nicht das Ergebnis. Gilt über Bereiche hinweg
//   Prüffrage  wenige Fälle, an denen sich gute von schlechten Vorschlägen am schnellsten trennen
//   Modul      eine ganze bestätigte Fassung mit ihrer Nische und ihren Kosten
//   Frage      ein offener Fall: Hier komme ich nicht weiter
//
// Jeder Beitrag nennt Herkunft, Fassung, Abhängigkeiten und eine Probe. Was auf denselben Ursprung zurückgeht, zählt als eine Quelle. Wird ein Beitrag widerrufen, erfährt es jede Einheit, die ihn oder etwas daraus
// Gebautes übernommen hat.

export const ARTEN = ['Fund', 'Verfahren', 'Prüffrage', 'Modul'];
export class Wissenstafel {
  constructor() { this.L = []; this.gelesen = {}; this.fragen = []; this.meldungen = {}; this.bytes = 0; }
  hole(id) { return this.L[id - 1] || null; }
  /** @returns {number} Nummer des Beitrags. Steht dasselbe schon da, wird nur vermerkt, dass es noch jemand gefunden hat */
  schreibe({ art, bereich, von, runde, fassung = 1, inhalt, probe = [], grenzen = [], kosten = 0, nutzen = 0, aus = [], nische = [] }) {
    if (!ARTEN.includes(art)) throw new Error('Art'); const s = JSON.stringify([art, bereich, inhalt]), da = this.L.find((x) => x.s === s); if (da) { if (!da.auch.includes(von) && da.von !== von) da.auch.push(von); return da.id; }
    const id = this.L.length + 1, wurzeln = [...new Set(aus.flatMap((a) => this.hole(a)?.wurzeln || []))], x = { id, art, bereich, von, runde, fassung, inhalt, probe: probe.slice(0, 5), grenzen: grenzen.slice(0, 4), kosten, nutzen, aus: [...new Set(aus)], wurzeln: wurzeln.length ? wurzeln : [id], nische, stand: 'offen', auch: [], urteile: [], s }; this.L.push(x); this.bytes += JSON.stringify(x).length; return id;
  }
  /** Was diese Einheit noch nicht geprüft hat */
  ungelesen(einheit) { const G = this.gelesen[einheit] || {}; return this.L.filter((x) => !(x.id in G) && x.von !== einheit && x.stand !== 'widerrufen'); }
  /** urteil: übernommen · verändert · zurückgewiesen · aufgehoben (für später) */
  urteile(einheit, id, urteil, messung = null, runde = 0) { (this.gelesen[einheit] ||= {})[id] = urteil; const x = this.hole(id); x.urteile.push([einheit, urteil, messung, runde]); if (urteil === 'übernommen' || urteil === 'verändert') { if (x.stand === 'offen') x.stand = 'bestätigt'; } this.bytes += 40; }
  /** Aus wie vielen unabhängigen Quellen kommt das, worauf sich dieser Beitrag stützt? */
  quellen(ids) { return new Set(ids.flatMap((i) => this.hole(i)?.wurzeln || [])).size; }
  /** Wer hat diesen Beitrag oder etwas daraus Entstandenes übernommen? */
  betroffen(id) { const B = new Set([id]); for (const x of this.L) if (x.aus.some((a) => B.has(a))) B.add(x.id); const E = new Map(); for (const i of B) for (const [e, u] of this.hole(i).urteile) if (u === 'übernommen' || u === 'verändert') E.set(e, i); return E; }
  /** Ein bestätigter Fehler. Alle Betroffenen bekommen eine Meldung und müssen nachprüfen */
  widerrufe(id, grund) { const x = this.hole(id); if (!x || x.stand === 'widerrufen') return new Map(); x.stand = 'widerrufen'; x.grund = grund; const E = this.betroffen(id); for (const [e, i] of E) (this.meldungen[e] ||= []).push(i); this.bytes += 60 * E.size; return E; }
  meldungenFuer(e) { const M = this.meldungen[e] || []; delete this.meldungen[e]; return M; }
  frage(x) { const alt = this.fragen.find((y) => y.von === x.von && y.fall === x.fall); if (alt) return alt; const y = { ...x, stand: 'offen', antwort: null }; this.fragen.push(y); this.bytes += 60; return y; }
  text() { const { L, gelesen, fragen, meldungen, bytes } = this; return JSON.stringify({ art: 'Wissenstafel', d: { L, gelesen, fragen, meldungen, bytes } }); }
  static aus(t) { const o = JSON.parse(t); if (o.art !== 'Wissenstafel') throw new Error('keine Wissenstafel'); return Object.assign(new Wissenstafel(), o.d); }
}
