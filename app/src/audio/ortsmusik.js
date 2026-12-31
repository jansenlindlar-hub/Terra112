// Musik an den echten Orten der Erde.
//
// Früher schlug hier alle paar Sekunden eine einzelne gerechnete Glocke. Jetzt spielt, selten und leise, dasselbe Orchester wie in der Welt von
// GENESIS (features/genesis/musik): ein ganzes Stück in der Tonart des Ortes, passend zu Stunde, Wetter und Höhe, und danach lange nichts. Wer
// zurückkommt, hört an diesem Ort wieder dieselbe Tonart.
//
// Geladen wird erst, wenn man eine Weile da ist. Macht etwas anderes die Musik – eine Tour, die Welt von GENESIS –, klingt das Stück aus, und
// der Speicher wird frei, soweit ihn nicht der Nächste übernimmt (werkbank.js: leihe).

const zw = (a, b) => a + (b - a) * Math.random(), aus = (L) => L[Math.floor(Math.random() * L.length)];
/** So laut im Verhältnis zu allem anderen (Stücke haben −20 LUFS): Sie liegt unter dem Ort, nicht auf ihm. Sekunden bis zum ersten Stück und zwischen zweien */
const LAUT = 0.36, ERST = [10, 18], PAUSE = [70, 160];
/** Was passt zu Himmel und Stunde? s wie in Soundscape.update */
const genre = (s) => aus(s.space ? ['kosmos'] : s.night > 0.5 ? ['nacht', 'kosmos', 'stille'] : (s.rain || 0) > 0.3 || (s.storm || 0) > 0.3 ? ['trauer', 'nacht', 'stille'] : s.agl > 120 ? ['held', 'kosmos', 'fantasie'] : ['eden', 'stille', 'fantasie', 'eden']);

export class Ortsmusik {
  /** @param {object} scape Soundscape der App */
  constructor(scape) { this.s = scape; this.grund = 9; this.pause = zw(...ERST); this.T = null; }
  /** Ein anderer Ort. grund: Tonart 0…11 */
  ort(grund) { this.grund = grund; this.T?.kapelle.halt(5); this.pause = zw(...ERST); }
  /** @param {number} dt @param {object|null} s wie in Soundscape.update; null: Hier macht jemand anders die Musik */
  update(dt, s) {
    if ((this._u = (this._u || 0) + dt) < 0.5) return; const d = this._u; this._u = 0; if (!s) { this.ende(); return; } const K = this.T?.kapelle; if (K?.spielt) { K.nah(1 - 0.35 * Math.min(1, (s.agl || 0) / 800)); this.lief = true; return; } if (this.lief) { this.lief = false; this.pause = zw(...PAUSE); } if ((this.pause -= d) > 0 || this.laedt) return;
    this.laedt = true; this._hol().then((T) => { this.laedt = false; if (!T || T !== this.T) return; const q = T.komponist.waehle(genre(s), { ausser: this.zuletzt }) || T.komponist.waehle('eden'); if (!q) { this.pause = 300; return; } this.zuletzt = q.id; T.kapelle.nah(1); T.kapelle.spiele(q, { grund: this.grund, ein: 5 }); }).catch((e) => { this.laedt = false; this.pause = 300; console.info('[musik]', e?.message || e); });
  }
  async _hol() {
    if (this.T) return this.T; const nr = (this.nr = (this.nr || 0) + 1), [{ leihe }, { Kapelle }, { Komponist }, { START }] = await Promise.all([import('../features/genesis/musik/werkbank.js'), import('../features/genesis/musik/kapelle.js'), import('../features/genesis/musik/komponist.js'), import('../features/genesis/musik/musik_start.js')]); if (nr !== this.nr) return null;
    const L = leihe(this.s.ctx), kapelle = new Kapelle({ ctx: this.s.ctx, ziel: this.s.master, bank: L.bank }); kapelle.laut(LAUT); return (this.T = { leihe: L, bank: L.bank, kapelle, komponist: new Komponist({ start: START }) });
  }
  /** Ausklingen lassen und alles zurückgeben */
  ende() { this.nr = (this.nr || 0) + 1; this.laedt = false; this.lief = false; const T = this.T; if (!T) return; this.T = null; this.pause = zw(...ERST); T.kapelle.halt(3); setTimeout(() => { T.kapelle.ende(); T.leihe.zurueck(); }, 3400); }
}
