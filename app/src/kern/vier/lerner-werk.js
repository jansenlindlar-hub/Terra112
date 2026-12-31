// Dieselbe Lernerin (./lerner.js, unverändert, so wie sie in der verdeckten Prüfung war), nur sucht sie ihre Zustandstafeln mit einem gelernten Suchwerk (./suchwerk.js) statt mit dem festen Ablauf.
// L.werk: ein Programm { P } oder ein Verteiler { f, w, ja, nein }. Ohne L.werk ist sie Schritt für Schritt die gewohnte.
import { Lerner4 } from './lerner.js';
import { sucheMit } from './suchwerk.js';
import { alsWerkzeug } from './zustandstafel.js';

export class LernerWerk extends Lerner4 {
  _tafeln() {
    const { L, T } = this; if (!L.werk) return super._tafeln(); if (T < L.tafel || T - this.letzteTafel < L.takt) return; const B = [...Array(this.k).keys()];
    // Die gefundenen Tafeln kommen auf demselben Weg hinein wie geliehene Werkzeuge; alles andere (Baukasten, Weiterbauen, Zellen) läuft wie immer
    this.geliehen = sucheMit(this, L.werk, { saat: this.saat + T, deckel: 6e6 }).viele(L.tafeln).map((m) => ({ w: alsWerkzeug(m, this.k), B, preis: m.bit + L.dazu })).filter((x) => x.w);
    this.L = { ...L, tafeln: 0 }; try { super._tafeln(); } finally { this.L = L; }
  }
}
