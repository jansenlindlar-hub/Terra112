// Die Zeichen, griffbereit.
//
// Wenn etwas geschieht, muss das Zeichen dafür sofort da sein, und es muss zu dem passen, was gerade spielt. Von jedem liegt darum eine Fassung fertig gemischt
// bereit: in der Tonart der Welt und in der Tönung (stile.js) des Stücks, das läuft. Die meisten Stücke stehen in einer anderen Leiter als die Welt, und eine
// große Terz neben einem Mollstück klingt wie ein Versehen. Beginnt ein Stück in anderer Tönung, wird nebenher neu gemischt, eins nach dem anderen.
//
// Was oft geschieht, hat mehrere Fassungen; ist eine gespielt, wird die nächste vorbereitet. Und was warten darf, setzt mit dem nächsten Akkord der Musik ein.
// Geschrieben sind die Zeichen in gesten.js, gemischt werden sie von der Werkbank.

/**
 * Alle Zeichen. n: so viele Fassungen wechseln einander ab; fest: klingt in jeder Tönung gleich; wartet: so lange darf es auf den nächsten Akkord warten (s), alles andere
 * antwortet auf etwas, das eben jemand getan hat; weicht: fällt weg, solange ein anderes klingt; neben: wie laut die Musik daneben bleibt; wo: nur dort kommt es vor
 */
export const ZEICHEN = {
  fund: {}, geschafft: {}, neu: { n: 3, wartet: 2.6, weicht: true, neben: 0.6 }, entdeckt: { n: 3, wartet: 1.3, neben: 0.5 }, portal: { fest: true }, gefahr: { fest: true },
  wasser_kommt: { fest: true, wo: 'kueste' }, rad_dreht: { wo: 'kueste' }, stein_faellt: { wo: 'kueste' }, schwelle: { fest: true, wo: 'reise' }, ankunft: { wo: 'reise' },
};
/** Die Zeichen eines Gebiets (kueste, reise); ohne Angabe die, die überall vorkommen */
export const zeichenVon = (wo) => Object.keys(ZEICHEN).filter((a) => ZEICHEN[a].wo === wo);
/** Sekunden Ruhe zwischen zwei Mischungen; so lange gilt eine, in der Aufnahmen fehlten, bis es noch einmal versucht wird */
const RUHE = 1.2, NOCHMAL = 40;

export class Zeichenkasten {
  /** @param {object} o { bank: Werkbank, tonart: () => ({ grund: 0…11, farbe: Tönung }), musik: () => laufendes Stück (spiele.js: Ablauf) oder null } */
  constructor({ bank, tonart, musik = () => null }) { this.bank = bank; this.tonart = tonart; this.musik = musik; this.t = 0; this.nr = {}; this.leer(); }
  /** Vergisst alles, etwa weil eine andere Welt eine andere Tonart hat */
  leer() { this.L = new Map(); this.arten = new Set(); this.offen = new Map(); this.pause = 0; }
  /** Diese Zeichen sollen von nun an bereitliegen */
  lege(arten) { for (const a of arten) if (ZEICHEN[a]) this.arten.add(a); }

  _passt(art) { const { grund, farbe } = this.tonart(); return `${grund} ${ZEICHEN[art].fest ? '' : farbe}`; }
  /** Fehlt es, passt es nicht mehr, ist diese Fassung gespielt, oder war sie nur ein Ersatz? */
  _faellig(art) { const Z = this.L.get(art); return !Z || Z.k !== this._passt(art) || (Z.war && ZEICHEN[art].n > 1) || (!Z.echt && this.t > Z.t + NOCHMAL); }
  _mische(art) {
    let q = this.offen.get(art); if (q) return q; const { L, offen } = this, k = this._passt(art), n = ZEICHEN[art].n || 1, nr = (this.nr[art] = n > 1 ? ((this.nr[art] ?? Math.floor(Math.random() * n)) + 1) % n : 0);
    q = this.bank.zeichen({ art, nr, ...this.tonart() }).then((Z) => { if (!Z) return null; Object.assign(Z, { k, nr, t: this.t, war: false }); L.set(art, Z); return Z; }).finally(() => offen.delete(art)); offen.set(art, q); return q;
  }
  /** Ein paar Mal je Sekunde rufen, wenn Zeit dafür ist. Mischt höchstens eins auf einmal */
  takt(d) { this.t += d; if (this.offen.size || (this.pause -= d) > 0) return; for (const art of this.arten) if (this._faellig(art)) { this.pause = RUHE; this._mische(art).catch(() => {}); return; } }
  /** Mischt alles, was bereitliegen soll. @returns {Promise<void>} */
  async fuelle() { for (const art of [...this.arten]) if (this._faellig(art)) await this._mische(art).catch(() => null); }
  /** Sorgt dafür, dass eines daliegt. @returns {Promise<boolean>} */
  async bereite(art) { if (!ZEICHEN[art]) return false; this.lege([art]); return !!(this.L.get(art) || (await this._mische(art).catch(() => null))); }
  /** Eins zum Spielen: so, wie es daliegt; sonst wird es jetzt gemischt. @returns {Promise<{ b: AudioBuffer }|null>} */
  async hol(art) { if (!ZEICHEN[art]) return null; const Z = this.L.get(art) || (await this._mische(art).catch(() => null)); if (Z) Z.war = true; return Z; }

  /** Wie lange es noch warten sollte (s): bis zum nächsten Wechsel des Akkords, damit es mit dem Orchester einsetzt und nicht mitten hinein. Kommt keiner rechtzeitig, beginnt es gleich */
  wann(art) { const G = ZEICHEN[art].wartet, A = this.musik(); if (!G || !A?.laeuft || !A.P) return 0; const t = A.t, a = A.P.akkorde.find((q) => q.t > t + 0.03)?.t; return a <= t + G ? a - t : 0; }
}
