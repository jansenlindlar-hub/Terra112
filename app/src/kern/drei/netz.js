// Die Verwaltung aller Welten: wer wen gegründet hat (ein Baum), wer wem schreibt (ein Netz), wer gerade lebt, wer schläft, und der eine Topf, aus dem alle bezahlen.
//
// Es gibt keine besondere Behandlung für die erste oder die tiefste Welt und keine eingebaute letzte Generation. Endlich ist jeder Lauf trotzdem: Der Topf, die Zahl der lebenden Welten,
// der Kinder und der Nachrichten sind begrenzt, und diese Grenzen kann kein Verfahren verändern. Ist etwas erschöpft, bleibt alles stehen, wie es ist, und kann später weiterlaufen.
//
// Post   Jede Nachricht hat Absender, Empfängerin, Uhrzeit der Absenderin und ihre Wurzeln: die ursprünglichen Beobachtungen, auf denen sie beruht. Zweimal dieselbe Nachricht zählt einmal,
//        zweimal dieselbe Wurzel ist ein Beleg. Schläft die Empfängerin, wartet die Post in ihrem Fach. Niemand schreibt in den Lernstand einer anderen.
// Brett  Ein Gesuch nennt ein Thema und findet, wer dazu etwas anbietet. Kein Rundruf: Gelesen wird nur das Fach dieses Themas.
// Schlaf Eine ruhende Welt liegt als Text im Speicher. Im Gedächtnis bleibt nur ihr Zettel: Nummer, Mutter, Thema, Post.

import { Welt } from './welt.js';

export const GRENZEN = Object.freeze({ arbeit: 1e12, welten: 4096, lebend: 512, nachrichten: 1e6 });

/** So viel darf eine Welt am Stück tun. Immer gleich viel, damit es keinen Unterschied macht, wann jemand den Verbund anhält */
export const SCHEIBE = 3e5;

export class Netz {
  constructor({ grenzen = {}, haken = {}, speicher = null, offen = false, arten = {} } = {}) { this.offen = offen; this.arten = arten; this.uhr = { n: 0 }; this.W = new Map(); this.reihe = []; this.nr = 0; this.nachrichten = 0; this.bytes = 0; this.grenzen = { ...GRENZEN, ...grenzen }; this.gegruendet = 0; this.tiefste = 0; this.pause = false; this.unterwegs = []; this.brett = {}; this.schlaf = {}; this.speicher = speicher; Object.assign(this, haken); }
  darf(n) { return this.gegruendet + n <= this.grenzen.welten && this.W.size + n <= this.grenzen.lebend && !this.pause; }
  /** fremd: Name einer angemeldeten Art. Jede Welt, die Nummer, Mutter, Tiefe, Kinder, Zustand, Uhr, Post, schritt, empfange und daten hat, kann hier wohnen, auch eine aus dem Spiel */
  neueWelt(o) { const id = ++this.nr, w = new (o.fremd ? this.arten[o.fremd] : Welt)(this, { ...o, id }); this.W.set(id, w); this.gegruendet++; if (w.tiefe > this.tiefste) this.tiefste = w.tiefe; const m = this.W.get(w.mutter); if (m) m.kinder.push(id); else if (this.schlaf[w.mutter]) this.schlaf[w.mutter].kinder.push(id); this.reihe.push(id); return w; }

  // ──────────────────────────────────────────────────────────────── Post ──
  /** Antwort eines Kindes an seine Mutter: der kurze Dienstweg, ohne Umschlag */
  sende(n) { n.nr = ++this.nachrichten; const w = this.W.get(n.an); if (!w) return false; this.beiPost?.(n); w.empfange(n); if (w.zustand === 'wartet' && (!w.denk?.g || w.denk.g.offen <= 0) && (!w.denk?.ue || w.denk.ue.offen <= 0)) { w.zustand = 'lebt'; this.reihe.push(w.id); } return true; }
  /** Ein Brief von irgendeiner Welt an irgendeine. n: { von, an, art, inhalt, wurzeln, verzug } @returns Nummer oder 0, wenn das Netz erschöpft ist */
  schreibe(n) { if (this.nachrichten >= this.grenzen.nachrichten) return 0; const b = { nr: ++this.nachrichten, von: n.von, an: n.an, art: n.art, inhalt: n.inhalt, wurzeln: n.wurzeln || [`${n.von}.${this._uhr(n.von)}`], uhr: this._uhr(n.von), auf: n.auf || null }; b.groesse = JSON.stringify(b.inhalt).length; this.bytes += b.groesse; if (this.beiBrief) { const x = this.beiBrief(b); if (x === false) return b.nr; if (x) return this._stelleZu(x) && b.nr; } if (n.verzug) { this.unterwegs.push({ ab: this.schlag() + n.verzug, b }); return b.nr; } this._stelleZu(b); return b.nr; }
  _uhr(id) { return this.W.get(id)?.zeit ?? this.schlaf[id]?.zeit ?? 0; }
  schlag() { return this.takt || 0; }
  _stelleZu(b) { const w = this.W.get(b.an), s = this.schlaf[b.an]; if (w) { if (w.post.some((x) => x.nr === b.nr) || w.gelesen?.includes(b.nr)) return false; w.post.push(b); return true; } if (s) { if (s.post.some((x) => x.nr === b.nr) || s.gelesen?.includes(b.nr)) return false; s.post.push(b); return true; } return false; }
  /** Stellt zu, was fällig ist. Ein Takt ist ein Durchgang der Verwaltung, keine Uhrzeit */
  weiterGeben() { this.takt = (this.takt || 0) + 1; if (!this.unterwegs.length) return; const F = this.unterwegs.filter((x) => x.ab <= this.takt); this.unterwegs = this.unterwegs.filter((x) => x.ab > this.takt); for (const x of F) this._stelleZu(x.b); }

  // ─────────────────────────────────────────────────────────────── Brett ──
  biete(id, thema, was) { const L = (this.brett[thema] ||= []); if (!L.some((x) => x.id === id && x.was === was)) L.push({ id, was }); }
  /** Wer bietet etwas zu diesem Thema an? Nur dieses eine Fach wird gelesen */
  suche(thema, ausser = -1) { return (this.brett[thema] || []).filter((x) => x.id !== ausser); }

  // ─────────────────────────────────────────────────────────────── Schlaf ──
  /** Legt eine Welt in den Speicher. Im Gedächtnis bleibt ein Zettel */
  async schlafe(id) { const w = this.W.get(id); if (!w || !this.speicher) return false; const { weltDaten } = await import('./stand.js'), T = { P: [], U: [] }, d = weltDaten(w, T); await this.speicher.schreibe(`w${id}`, JSON.stringify({ d, P: T.P.map((x) => x.d), U: T.U.map((x) => x.d) })); this.schlaf[id] = { id, mutter: w.mutter, tiefe: w.tiefe, kinder: w.kinder, zeit: w.zeit, name: w.name, post: [], gelesen: w.gelesen || [] }; this.W.delete(id); this.reihe = this.reihe.filter((x) => x !== id); return true; }
  /** Holt sie zurück, mit allem, was inzwischen gekommen ist */
  async wecke(id, { oeffne } = {}) { const s = this.schlaf[id]; if (!s) return this.W.get(id) || null; const { weltAus } = await import('./stand.js'), { ausText } = await import('./modell.js'), { L0 } = await import('./lerner.js'), x = JSON.parse(await this.speicher.lies(`w${id}`)), n = this.uhr.n, w = weltAus(this, x.d, { P: x.P, U: x.U.map((u) => (u.art === 'draussen' ? oeffne(u) : ausText(u))), L: { L0, ...this.lernarten } }); this.uhr.n = n; w.kinder = s.kinder; w.post.push(...s.post); delete this.schlaf[id]; this.W.set(id, w); if (w.zustand !== 'fertig' && w.zustand !== 'wartet') this.reihe.push(id); return w; }

  // ─────────────────────────────────────────────────────────────── Leben ──
  /** Eine fertige Kindwelt gibt ihren Platz frei. Wer sie behalten will (für den Rückblick), hängt sich hier ein */
  vergiss(w) { this.W.delete(w.id); }
  /** Lässt alle bereiten Welten reihum leben, bis niemand mehr bereit ist oder die Menge verbraucht ist. @returns {boolean} ist noch jemand bereit? */
  laufe(menge = Infinity) { if (this.unterwegs.length) this.weiterGeben(); const bis = Math.min(this.grenzen.arbeit, this.uhr.n + menge); while (this.reihe.length && !this.pause && this.uhr.n < bis) { const id = this.reihe.shift(), w = this.W.get(id); if (!w || w.zustand === 'fertig' || w.zustand === 'pause' || w.zustand === 'wartet') continue; if (w.schritt(SCHEIBE) === 'weiter') this.reihe.push(id); } return this.reihe.length > 0; }
}
