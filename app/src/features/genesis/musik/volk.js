// Drei Völker leben an der Küste, und man erkennt sie mit geschlossenen Augen. Die Kalkleute zupfen eine Zither und schlagen die
// Rahmentrommel dazu, in einem Takt, der hinkt. Die Stegleute lassen eiserne Zungen und hohle Stämme ineinandergreifen, als liefe jemand
// über Bohlen. Die Meerleute streichen Gläser und lassen tiefe Töne steigen wie etwas Großes, das auftaucht.
//
// Das ist eine Farbe über der Musik, die ohnehin spielt, kein eigenes Stück: eine Weise von ein paar Sekunden, dann lange nichts. Sie setzt mit
// einem Akkord ein, hält sich an dessen Schlag und spielt nur Töne, die während des ganzen Stücks passen (glocke.js: leiter). Schweigt die
// Musik, erklingt sie für sich, in der Tonart der Welt.
//
// Weise heißt hier: Stufen der Leiter über dem Grundton mit Dauern in Pulsen. Die Umrisse stehen fest, Verzierung, Lage und Reihenfolge nicht.

import { umfang } from './instrumente.js';

const mod = (a, n) => ((a % n) + n) % n, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);

/**
 * laut: Faktor, damit jede Weise knapp unter der Musik liegt; puls: Wunschdauer eines Pulses (s); takt: Pulse je Takt; stille: Pause bis zur nächsten Weise (s); W: Weisen [[Stufe, Pulse]…];
 * spiele(P, o): legt Noten aufs Blatt. P(Instrument, Stufe oder Name, Puls, Dauer in Pulsen, Stärke, Zusätze); o: { W: Weise, r: Zufall, n: Pulse der Weise, nr }
 */
export const VOELKER = {
  kalk: {
    laut: 0.6, puls: 0.2, stille: [11, 24], takt: 7, W: [[[4, 2], [3, 2], [2, 1], [3, 1], [1, 1], [2, 2], [1, 2], [0, 3]], [[0, 2], [2, 2], [3, 3], [4, 2], [3, 1], [2, 1], [3, 3], [2, 2], [1, 2], [0, 3]], [[5, 3], [4, 2], [3, 2], [4, 2], [2, 2], [0, 3]], [[2, 2], [3, 2], [4, 3], [5, 2], [4, 1], [3, 1], [2, 3], [3, 1], [2, 1], [1, 2], [0, 3]]],
    spiele(P, { W, r, n }) {
      let p = 0; W.forEach(([s, d], i) => { const letzt = i === W.length - 1, v = 0.62 + (p % 7 === 0 ? 0.14 : 0) - 0.05 * r(); if (d > 1 && r() < 0.42) P('zither', s + 1, p - 0.32, 1.4, 0.34, { pan: -0.22 }); P('zither', s, p, letzt ? 9 : d + 3, v, { pan: -0.22 }); if (d > 2 && !letzt && r() < 0.5) P('zither', s, p + d - 1, 2.4, 0.3, { pan: -0.18 }); p += d; });
      // Bordun aus Grundton und Quinte, die Trommel zählt zwei, zwei, drei
      for (let q = 0; q < n; q += 7) { P('zither', { ton: 0, okt: -1 }, q, 8, 0.46, { pan: -0.12 }); P('zither', { ton: 7, okt: -1 }, q + 0.12, 8, 0.34, { pan: -0.12 }); for (const [x, i, v] of [[0, 'dumm1', 0.66], [2, 'takk1', 0.3], [4, 'dumm2', 0.42], [5, 'takk2', 0.26], [6, 'takk1', 0.2]]) if (q + x < n - 1) P('volksschlag', i, q + x, 1, v * (0.88 + 0.2 * r()), { pan: 0.2 }); }
      P('volksschlag', 'dumm1', n - 3, 1, 0.6, { pan: 0.2 }); P('zither', { ton: 0, okt: 0 }, n - 3, 10, 0.4, { pan: -0.12 }); P('zither', { ton: 7, okt: 0 }, n - 2.86, 10, 0.34, { pan: -0.12 });
    },
  },
  steg: {
    laut: 0.72, puls: 0.165, stille: [12, 26], takt: 12, W: [[[0, 3], [2, 3], [1, 3], [-1, 3], [0, 3], [2, 3], [3, 3], [2, 3]], [[0, 3], [1, 3], [2, 3], [4, 3], [3, 3], [1, 3], [2, 3], [0, 3]], [[2, 3], [0, 3], [1, 3], [-1, 3], [2, 3], [0, 3], [3, 3], [1, 3]]],
    spiele(P, { W, r, n }) {
      // Unten geht es im Dreischritt, oben antworten die kurzen Zungen in die Lücken; keine Hand schlägt, während die andere schlägt
      const H = [[1, 5], [2, 4], [4, 7], [5, 5], [7, 6], [8, 4], [10, 5]], dreh = Math.floor(r() * 3); let p = 0; for (const [s, d] of W) { P('zunge', s, p, 5, 0.6 + (p % 12 === 0 ? 0.1 : 0), { pan: 0.18 }); P('marimba', s - 5, p, 3, 0.26, { pan: 0.1 }); p += d; }
      for (let q = 0; q < n; q += 12) H.forEach(([x, s], i) => { if (q && i === (dreh + 2) % 7) return; P('zunge', s + (q && i > 3 ? dreh - 1 : 0), q + x, 3, 0.36 + 0.08 * r(), { pan: -0.2 }); }); for (let q = 0; q < n; q += 6) { P('volksschlag', q % 12 ? 'stamm3' : 'stamm2', q, 1, 0.5, { pan: 0.05 }); P('volksschlag', 'stamm1', q + 4, 1, 0.3, { pan: 0.05 }); P('volksschlag', q % 12 ? 'reib1' : 'reib2', q + 2, 1, 0.16, { pan: -0.3 }); }
      P('zunge', 0, n, 8, 0.6, { pan: 0.18 }); P('zunge', 5, n + 0.2, 8, 0.42, { pan: -0.2 }); P('volksschlag', 'stamm2', n, 1, 0.55, { pan: 0.05 });
    },
  },
  meer: {
    laut: 1.1, puls: 0.62, stille: [16, 34], takt: 4, W: [[[3, 5], [4, 4], [2, 6]], [[2, 4], [3, 4], [5, 7]], [[4, 6], [3, 3], [1, 6]], [[1, 4], [4, 7]]],
    spiele(P, { W, r, n }) {
      // Aus der Tiefe steigt der Grundton auf, das Glas gleitet von unten in jeden Ton und lässt ihn stehen, während der nächste kommt
      P('baesse', { ton: 0, okt: -2 }, 0, n * 0.9, 0.6, { ein: 2.4, gleit: [-5, 3.4], pan: 0.1 }); P('celli', { ton: 7, okt: -2 }, 2, n * 0.7, 0.34, { ein: 2.2, gleit: [-2, 2.2], pan: 0.2 }); P('choru', { ton: 0, okt: -1 }, 3, n * 0.6, 0.2, { ein: 2, pan: -0.2 }); let p = 1.4; W.forEach(([s, d], i) => { P('glas', s + 5, p, d + 2.4, 0.5, { ein: 1.1, gleit: [i ? -2 : -3, 1.5], pan: i % 2 ? 0.3 : -0.3 }); if (i && r() < 0.6) P('glas', s + 7, p + 1.2, d, 0.24, { ein: 1.4, gleit: [-1, 1.6], pan: i % 2 ? -0.35 : 0.35 }); p += d; });
    },
  },
};

export class Volksfarbe {
  /** @param {object} o { glocke: Glocke, musik: () => Ablauf|null das laufende Stück, tonart: () => 0…11 der Welt, laut: () => Lautstärke der Musik 0…1, meer: () => Knoten für Klänge unter Wasser oder null } */
  constructor({ glocke, musik, tonart, laut = () => 1, meer = () => null }) { this.G = glocke; this.musik = musik; this.tonart = tonart; this.laut = laut; this.meer = meer; this.volk = null; this.nr = 0; this.bis = 0; this.naechste = 0; this.offen = []; }

  /** Ab jetzt dauer Sekunden lang dann und wann eine Weise dieses Volks. Noch einmal gerufen, verlängert es nur. null: keine mehr. @returns {boolean} gibt es das Volk? */
  ruf(volk, dauer, t) { if (!volk) { this.volk = null; this.offen = []; return false; } if (!Object.hasOwn(VOELKER, volk)) return false; if (this.volk !== volk) { this.volk = volk; this.offen = []; this.naechste = Math.min(this.naechste, t + 0.4); if (this.klingtBis > t) this.naechste = this.klingtBis + 1; } this.bis = Math.max(t + dauer, this.volk === volk ? this.bis : 0); return true; }

  /**
   * Alle Noten einer Weise. @param {string} volk @param {object} o { nr, r: Zufall, puls: s, L: Leiter (0…11, aufsteigend), g: Grundton }
   * @returns {Array} [[Instrument, Tonhöhe oder Name, Beginn (s; ein Vorschlag kommt kurz vor 0), Dauer (s), Stärke, Zusätze]…]
   */
  static weise(volk, { nr = 0, r = Math.random, puls, L, g }) {
    const V = VOELKER[volk], W = V.W[nr % V.W.length], n = W.reduce((s, x) => s + x[1], 0), i0 = Math.max(0, L.indexOf(g)), k = L.length, A = [], stufe = (s) => { const i = i0 + s; return 60 + (g > 6 ? g - 12 : g) + mod(L[mod(i, k)] - g, 12) + 12 * Math.floor(s / k); }; const P = (i, s, p, d, v, o = {}) => { let m = s; if (typeof s !== 'string') { const [u, w] = umfang(i); m = typeof s === 'object' ? 60 + (g > 6 ? g - 12 : g) + s.ton + 12 * s.okt : stufe(s); while (m > w) m -= 12; while (m < u) m += 12; } A.push([i, m, p * puls, d * puls, v * V.laut, o]); }; V.spiele(P, { W, r, n, nr }); return A.sort((a, b) => a[2] - b[2]);
  }

  /** Alle Viertelsekunden. t: Uhr (s), frei: Ist gerade Platz für eine Weise? */
  takt(t, frei = true) {
    const G = this.G, c = G.c; if (!c) return; const jetzt = c.currentTime; while (this.offen.length && this.offen[0][2] < jetzt + 0.6) { const [i, m, z, l, v, o] = this.offen.shift(); if (z > jetzt - 0.05) G.spiel(i, m, v * this.laut(), { in_: Math.max(0, z - jetzt), l, hall: 0.55, ...o }); }
    if (!this.volk || this.offen.length) return; if (t > this.bis) { this.volk = null; return; } if (!frei || t < this.naechste || !(this.laut() > 0)) return; const V = VOELKER[this.volk], K = G.tonart(), L = G.leiter(), g = K && L.includes(K.g) ? K.g : K ? L[0] : this.tonart(), S = this.musik(); let puls = V.puls, an = jetzt + 0.7;
    // Mit der laufenden Musik: einsetzen, wenn der nächste Akkord kommt, und so schnell, wie ihr Schlag es vorgibt
    if (S?.laeuft && S.P?.akkorde?.length) { const schlag = 60 / ((S.g?.t || 60) * (S.eile_ || 1)), x = S.t, N = S.P.akkorde.find((A) => A.t > x + 0.6); let b = 1; for (const q of [1, 2, 3, 4, 6, 8]) if (Math.abs(Math.log(schlag / q / V.puls)) < Math.abs(Math.log(schlag / b / V.puls))) b = q; puls = klemm(schlag / b, V.puls * 0.72, V.puls * 1.4); an = N && N.t - x < 7 ? S.start + N.t : jetzt + 0.7; }
    this.nr++; const A = Volksfarbe.weise(this.volk, { nr: this.nr + (this.dreh ||= Math.floor(Math.random() * 4)), puls, L: K ? L : [0, 2, 4, 7, 9].map((x) => mod(x + g, 12)).sort((a, b) => a - b), g }), ziel = this.volk === 'meer' ? this.meer() : null; let ende = 0; for (const q of A) { ende = Math.max(ende, q[2] + Math.min(q[3], 3)); q[2] += an; if (ziel) q[5] = { ...q[5], ziel }; if (typeof q[1] === 'number') G.bank?.ton(q[0], Math.round(q[1])).catch(() => {}); } this.offen = A; this.klingtBis = t + (an - jetzt) + ende; this.naechste = this.klingtBis + V.stille[0] + (V.stille[1] - V.stille[0]) * Math.random();
  }
}
