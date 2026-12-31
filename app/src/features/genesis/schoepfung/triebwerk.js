// Das Triebwerk: lässt Erfindungen (erfinder.js) wirklich arbeiten.
//
// Regen füllt den Speicher, Wind drückt auf Segel, Sonne auf Spiegel. Jedes Teil läuft nur so gut wie das, wovon es lebt; darum steht
// das Glockenspiel bei Flaute still und wird im Sturm schnell. Drehwinkel werden hier gezählt und an die Glieder des Netzes gegeben;
// schlägt ein Hammer an, klingt genau diese Glocke. Am Eingang steht auf einer Tafel, wie das Ding funktioniert.

import { atmo } from '../../../render/atmosphere.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { WT } from './werkteile.js';
import { erklaere, nenne } from './erfinder.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2, l = () => (getLanguage() === 'de' ? 'de' : 'en'), ARME = [0, 2.2, 4.3];

/** Wie gut läuft jedes Teil gerade? L: Himmel { regen, wind, sonne, nebel }, tank: 0…1 Vorrat an Wasser. @returns {number[]} 0…1 je Teil */
export function laeuft(p, H, tank) {
  const T = p.n.map((t2) => { const w = WT[t2], q = w.braucht.find((b) => H[b] !== undefined); return q ? (q === 'regen' ? Math.max(H.regen, 0.55 * klemm(tank * 4, 0, 1)) : H[q]) : w.braucht.length ? 0 : 1; }); for (let i = 0; i < p.n.length; i++) for (let j = 0; j < p.n.length; j++) { const L = p.k.filter((e) => e[1] === j); if (L.length) T[j] = Math.min(...L.map((e) => {
    // Sonnenlicht gibt es nachts nicht mehr; nur das Leuchtfeuer hat davon einen Vorrat. Was eine geriebene Kugel hergibt, hängt an ihrer Drehung
    const q = T[e[0]]; if (e[2] !== 'licht' || !WT[p.n[e[0]]].braucht.includes('sonne')) return q; const vorrat = p.n[j] === 'leuchtfeuer' ? H.gespeichert : 0; return H.nacht > 0.3 ? vorrat : q || vorrat; })); } return T;
}

export class Triebwerk {
  constructor(S) { this.S = S; this.Z = new Map(); }
  get himmel() { const S = this.S, d = S.place?.dunkel || 0, W = S.wetter; return { regen: klemm(W?.ist?.regen || 0, 0, 1), wind: klemm((atmo.uWind.value - 0.2) / 1.5, 0.05, 1.3), sonne: klemm(1 - d * 1.3, 0, 1), nebel: klemm(0.3 + (W?.w?.nebel || 0), 0, 1), nacht: d, gespeichert: 1 }; }
  /** Alles, was gerade zu sehen ist: feste Bauten und solche auf Beinen. @returns {Array<{ id, p, P: Punkte, G, uhr, welt(x, y, z) }>} */
  *da() {
    const S = this.S, w = S.welt; for (const b of S.bauh.s.L) { if (b.w !== w || !b.g.d?.erf || b.f < 1) continue; const R = S.bauh.R.get(b.i); if (!R?.nah || !R.punkte) continue; const s = (b.g.gross || 1) * (b.g.d.gr || 1); yield { id: `b${b.i}`, b, p: b.g.d.erf, P: R.punkte, G: R.nah.W.U.uGl.value, uhr: Math.max(0.5, S.bauh.uhr), s, welt: (x, y, z) => { const [X, Z] = S.bauh._welt2(b, x, z); return [X, b.y + y, Z]; } }; }
    for (const v of S.wesen.L) { if (v.welt !== w || !v.d.erf || !v.obj) continue; const c = Math.cos(v.yaw), q = Math.sin(v.yaw); yield { id: `w${v.i}`, w: v, p: v.d.erf, P: v.obj.M.punkte, G: v.obj.stoff.U.uGl.value, uhr: Math.max(0.5, v.uhr), s: v.d.gr || 1, welt: (x, y, z) => [v.x + x * c + z * q, v.y + y, v.z - x * q + z * c] }; }
  }
  frame(dt, L, nah) {
    if (this.S.unten) return; const H = this.himmel, C = this.S.app.player.pos; for (const e of this.da()) {
      const z = this.Z.get(e.id) || { tank: 0.6, phi: 0, lauf: null, t: 0, alt: ARME.map(() => 0), schritt: 0, n: 0 }; this.Z.set(e.id, z); z.tank = klemm(z.tank + dt * (H.regen * 0.05 - 0.0016), 0.04, 1); const T = laeuft(e.p, H, z.tank), dreh = e.p.k.filter((q) => q[2] === 'drehung').map((q) => T[q[0]]), v = dreh.length ? Math.max(...dreh) : 0; z.v = (z.v ?? v) + (v - (z.v ?? v)) * (1 - Math.exp(-dt * 0.5)); z.lauf = T; const alt = z.phi; z.phi += dt * z.v * 0.75;
      for (const q of e.P) if (q[0] === 'trieb') { const g = e.G[q[1] * 2 - 1]; if (!g) continue; const teil = e.p.n.indexOf(q[3]), eigen = teil >= 0 && !e.p.k.some((k) => k[2] === 'drehung' && (k[0] === teil || k[1] === teil)) ? T[teil] : null; if (eigen !== null) { const f = (z[`f${q[1]}`] = (z[`f${q[1]}`] || 0) + dt * eigen * 0.75 * q[2]); g.w = (f % TAU) / e.uhr; } else g.w = ((z.phi * q[2]) % TAU) / e.uhr; }
      const o = e.welt(0, 0, 0), weit = Math.hypot(o[0] - C.x, o[2] - C.z); if (weit > 150) continue; this._licht(e, z, T, H, L, weit); this._wasser(e, z, T, L, weit, dt); if (weit < 80) this._klang(e, z, T, alt, dt, H); const ta = weit < 40 && e.P.find((q) => q[0] === 'tafel'); if (ta) { const [x, y, zz] = e.welt(ta[1], ta[2], ta[3]); nah.push({ x, y, z: zz, r: 2.6, was: 'schErfTafel', tu: () => this._tafel(e, T) }); }
    } if (this.Z.size > 60) this.Z.delete(this.Z.keys().next().value);
  }
  /** Nachts wandern zwei Strahlen übers Land; am Tag sieht man, wie Licht von Spiegel zu Linse springt */
  _licht(e, z, T, H, L, weit) {
    const i = e.p.n.indexOf('leuchtfeuer'); if (i < 0) return; const f = e.P.find((q) => q[0] === 'leuchtfeuer'); if (f && H.nacht > 0.12) { const [x, y, zz] = e.welt(f[1], f[2], f[3]), n = klemm((H.nacht - 0.12) * 1.6, 0, 1), y0 = e.b ? e.b.d : e.w.yaw; for (const w of [0, Math.PI]) { const a = z.phi + w + y0, s = Math.sin(a), c = Math.cos(a); L.strahl(x + s * 0.5, y, zz + c * 0.5, x + s * 70, y - 1.5, zz + c * 70, 1.5, [1, 0.82, 0.5], 0.16 * n, true); L.strahl(x + s * 0.5, y, zz + c * 0.5, x + s * 34, y - 0.7, zz + c * 34, 0.6, [1, 0.88, 0.62], 0.22 * n, true); } L.punkt(x, y, zz, 1.5, [1, 0.8, 0.45], 0.7 * n); }
    if (H.sonne > 0.4 && weit < 70) for (const q of e.P) if (q[0] === 'lichtweg') { const a = e.welt(q[1], q[2], q[3]), b = e.welt(q[4], q[5], q[6]); L.strahl(...a, ...b, 0.1, [1, 0.88, 0.6], 0.16 * H.sonne, true); }
  }
  /** Wo Wasser aufschlägt, spritzt es */
  _wasser(e, z, T, L, weit, dt) { if (weit > 45) return; z.t += dt; const W = e.p.k.some((k) => k[2] === 'wasser' && T[k[0]] > 0.05); if (!W) return; let j = 0; for (const q of e.P) if (q[0] === 'tropf') { const [x, y, zz] = e.welt(q[1], q[2], q[3]); for (let i = 0; i < 4; i++) { const u = (z.t * 1.9 + i * 0.25 + j * 0.37) % 1, a = (i + j) * 2.4 + Math.floor(z.t * 1.9 + i * 0.25 + j * 0.37) * 1.7, r = 0.05 + 0.24 * u; L.punkt(x + Math.sin(a) * r, y + 0.06 + 0.5 * u - 0.72 * u * u, zz + Math.cos(a) * r, 0.05, [0.82, 0.93, 0.98], 0.5 * (1 - u)); } j++; } }
  /** Jeder Ton hat eine Ursache: Hammer trifft Glocke, Stift zupft Zunge, Böe streicht über Saiten */
  _klang(e, z, T, alt, dt, H) {
    const ton = (art, stufe, q, v) => { const [x, y, zz] = e.welt(q[1], q[2], q[3]); this.S.sound?.spielton?.({ art, stufe, x, y, z: zz, v }); }; for (const q of e.P) if (q[0] === 'klang') { const a = q[4], i = e.p.n.indexOf(a), g = T[i] || 0; if (g < 0.05) continue;
      if (a === 'glockenkranz') { for (const w of ARME) { const f = (p) => Math.floor((p + w - Math.PI / 8) / (TAU / 8)); if (f(z.phi) !== f(alt)) { const k = ((f(z.phi) % 8) + 8) % 8; if ((k * 5 + ARME.indexOf(w) * 3) % 4 !== 1) ton('glocke', 2 + k, q, 0.35 + 0.4 * g); } } } else if (a === 'spielwalze') { const f = (p) => Math.floor((p * 0.5) / (TAU / 16)); if (f(z.phi) !== f(alt)) { const k = ((f(z.phi) % 16) + 16) % 16, r = Math.imul(e.p.saat + k * 7919, 2654435761) >>> 0; if (r % 5) { ton('zunge', 4 + (r >>> 8) % 9, q, 0.5); if (r % 3 === 0) ton('zunge', (r >>> 12) % 5, q, 0.3); } } }
      else { z.w = (z.w ?? 1) - dt * (0.5 + g); if (z.w > 0) continue; z.n++; const r = Math.random(); if (a === 'windharfe') { z.w = 1.6 + 3 * r; const s = Math.floor(Math.random() * 6); for (let j = 0; j < 3; j++) ton('saite', s + j * 2, q, (0.25 + 0.4 * H.wind) * (1 - 0.2 * j)); } else if (a === 'wasserorgel') { z.w = 2.4 + 1.6 * r; const s = [0, 3, 4, 2][z.n % 4]; for (const j of [0, 2, 4]) ton('pfeife', s + j, q, 0.35); } else if (a === 'wassertreppe') { z.w = 0.25 + 0.7 * r; ton('tropfen', 5 + Math.floor(Math.random() * 8), q, 0.3 + 0.3 * Math.random()); } } }
  }
  _tafel(e, T) {
    const sp = this.S.spiel, N = nenne(e.p), q = e.p.n.findIndex((t2, i) => WT[t2].braucht.some((b) => ['regen', 'wind', 'sonne', 'nebel'].includes(b)) && T[i] < 0.12), was = q >= 0 ? WT[e.p.n[q]].braucht[0] : null, text = `${erklaere(e.p, l())} ${was ? t(`schErfFehlt_${was}`) : t('schErfLaeuft')}`; sp.karte(N[l()], text, [[t('schErfGut'), () => { sp._redeZu(); this.S.geist?.urteil?.(e.p, 1); sp.sage(t('schErfDanke'), 4000); }], [t('schErfAnders'), () => { sp._redeZu(); this.S.geist?.urteil?.(e.p, -0.4); this.S.erfindeNeu?.(e); }], [t('schErfZu'), () => sp._redeZu()]]);
  }
}
