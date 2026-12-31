// Ein Gegner auf Wunsch. Er ist groß, er hat fünf Lichter, und er gibt sie nicht her.
//
// Der Kampf ist ein Tanz in drei Schritten: Er kommt auf dich zu. Er bäumt sich auf, und wo er aufschlägt, läuft eine Welle über den Boden; darüber muss man
// springen oder weit genug weg sein. Danach ist er außer Atem, seine Lichter sinken herab, und man kann sich eines nehmen: eines, dann kommt er wieder. Je weniger
// ihm bleiben, desto schneller wird er, und ab der dritten Runde schlägt er zweimal auf. Wer getroffen wird, verliert eins.
// Sind alle fünf fort, ist er klein und harmlos und kommt mit. Niemand stirbt, und wer weggeht, hat seine Ruhe.

import { getLanguage, t } from '../../../ui/i18n.js';
import { halb, name as dingName, pruefe } from './gedanke.js';
import { REZEPTE } from './wissen.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2, ZAHL = 5, l = () => (getLanguage() === 'de' ? 'de' : 'en'), fuell = (k, ...a) => a.reduce((s, x, i) => s.replaceAll(`{${i}}`, x), t(k));
const GEGNER = ['monster', 'golem', 'troll', 'drache', 'minotaurus', 'zyklop', 'yeti', 'skorpion', 'hydra', 'mammut', 'hoellenhund', 'krabbe'];

export class Kampf {
  constructor(S) { this.S = S; this.K = null; }
  get laeuft() { return !!this.K; }
  /** @param {object|null} d wer es sein soll. @returns {object|null} das Wesen */
  starte(d = null) {
    const S = this.S, P = S.app.player.pos; if (!S.place) return null; this.ende(); const L = GEGNER.filter((k) => REZEPTE[k]?.lebt), r = d?.r && REZEPTE[d.r]?.lebt ? { ...d } : { r: L[Math.floor(Math.random() * L.length)] }; delete r.zahl; delete r.form; const h0 = halb({ ...r, gr: 1 }), q = pruefe({ ...r, gr: Number(klemm(Math.max(r.gr || 1, 3.1 / h0), 0.3, 12).toFixed(2)) }); if (!q) return null; const be = S.app.rig.bearing, x = P.x + Math.sin(be) * 26, z = P.z - Math.cos(be) * 26, w = S.wesen.erschaffe(q, x, z, { yaw: S.zumSpieler(x, z) }); w.kurz = 1; w.modus = 'bleibt'; w.t = 1e9; this.K = { w, d: q, da: ZAHL, t: 0, phase: 'auftritt', bis: 3.4, welle: -1, treffer: 0, x: w.x, z: w.z, blitz: 0 };
    S.letzt = { w: w.i }; const n = dingName(q)[l()]; S.spiel.titelText?.(n, t('kpTitel')); S.spiel.sage(t('kpRegel'), 9000); S.sound?.zeichen?.('portal'); S.sound?.wunsch?.({ stimmung: 'treibend', dauer: 240 }); S.laut(w); return w;
  }
  ende(sieg = false) { const K = this.K; if (!K) return; this.K = null; this.letzt = sieg ? 'sieg' : 'aus'; const S = this.S, w = K.w; S.sound?.wunsch?.({ stimmung: null }); if (sieg) { const klein = pruefe({ ...K.d, gr: Number(klemm(0.75 / halb({ ...K.d, gr: 1 }), 0.05, 1).toFixed(2)) }); w.kurz = 0; S.wesen.wandle(w, klein); w.modus = 'folgt'; w.mut = 1; } else if (S.wesen.L.includes(w)) S.wesen.weg(w); }
  frame(dt, L) {
    const K = this.K; if (!K) return; const S = this.S, w = K.w, P = S.app.player.pos, p = S.app.player; if (!S.wesen.L.includes(w) || S.spiel.redet || S.app.guide?.active) return; const d = Math.hypot(w.x - P.x, w.z - P.z), h = w.h, boden = (x, z) => S.place.h(x, z); if (d > 95) { S.spiel.sage(t('kpWeg'), 4200); this.ende(); return; }
    K.t += dt; K.blitz = Math.max(0, K.blitz - dt * 2.4); const neu = (phase, bis) => { K.phase = phase; K.t = 0; K.bis = bis; }, um = 1 - K.da / ZAHL;
    if (K.phase === 'auftritt') { if (K.t > K.bis) neu('kommt', 6); }
    else if (K.phase === 'kommt') { w.modus = 'zieht'; w.zx = P.x; w.zz = P.z; w.eile = klemm((2.6 + 1.7 * um) / Math.max(0.6, w.l.v), 0.6, 5); if (d < h * 1.5 + 4.5 || K.t > K.bis) { neu('holt', 1.15 - 0.3 * um); w.modus = 'bleibt'; w.t = 1e9; S.laut(w); } }
    else if (K.phase === 'holt') { w.huepf = Math.sin(Math.min(1, K.t / K.bis) * Math.PI) * 1.2; if (K.t > K.bis) { w.huepf = 0; neu('welle', 1.5); K.welle = 0.6 + h * 0.6; K.x = w.x; K.z = w.z; K.traf = false; S.app.rig.shake?.(0.7); S.spiel.K?.ton?.(42, 0.45, 1.4, 0.01); } }
    else if (K.phase === 'welle') { K.welle += dt * (9 + 3 * um); const luft = P.y - S.place.collision.ground(P.x, P.z), weit = Math.hypot(K.x - P.x, K.z - P.z); if (!K.traf && Math.abs(weit - K.welle) < 0.9 && luft < 0.45 && p.mode !== 'glide') { K.traf = true; K.treffer++; if (K.da < ZAHL) { K.da++; S.spiel.sage(t('kpTreffer'), 3000); } else S.spiel.sage(t('kpSpring'), 3000); const a = Math.atan2(P.x - K.x, P.z - K.z); p.vel.x = Math.sin(a) * 9; p.vel.z = Math.cos(a) * 9; p.vel.y = 5; p._setMode?.('air'); S.app.rig.shake?.(1); S.spiel.K?.ton?.(70, 0.35, 0.6, 0.005); } if (K.welle > 17) { K.welle = -1; if (um >= 0.4 && !K.zwei) { K.zwei = true; neu('holt', 0.55); w.modus = 'bleibt'; } else { K.zwei = false; neu('atem', 5.2 - 1.2 * um); } } }
    else if (K.phase === 'atem' && K.t > K.bis) neu('kommt', 5 - 1.5 * um);
    // Die Lichter kreisen; nur wenn er außer Atem ist, kommen sie herunter
    const tief = K.phase === 'atem' ? Math.min(1, K.t / 0.6) * Math.min(1, (K.bis - K.t) / 0.5) : 0, R = h * 1.35 + 1.6 + 0.8 * tief, y0 = boden(w.x, w.z); K.dreh = (K.dreh || 0) + dt * (tief ? 0.35 : 1.3); if (K.phase === 'atem' && K.t < 0.6) { /* Das nächste Licht sinkt dort herab, wo man es im Laufen erreicht: höchstens ein Sechstel um ihn herum */ const wo = Math.atan2(P.x - w.x, P.z - w.z), je = TAU / K.da; let ab = (K.dreh - wo) % je; if (ab > je / 2) ab -= je; if (ab < -je / 2) ab += je; const zuviel = Math.sign(ab) * Math.max(0, Math.abs(ab) - 1); K.dreh -= zuviel * Math.min(1, dt * 7); } for (let i = 0; i < K.da; i++) { const a = (i / K.da) * TAU + K.dreh, x = w.x + Math.sin(a) * R, z = w.z + Math.cos(a) * R, y = (y0 + 3.4 + h * 0.8) * (1 - tief) + (boden(x, z) + 1.15) * tief + 0.18 * Math.sin(K.dreh * 3 + i); L.punkt(x, y, z, 1.5, [1, 0.62, 0.22], 0.95); L.punkt(x, y, z, 3.6, [1, 0.35, 0.1], 0.32 + 0.25 * tief); if (tief > 0.35 && Math.hypot(x - P.x, z - P.z) < 1.9 && Math.abs(y - P.y - 1) < 2.6) { K.da--; K.blitz = 1; neu('kommt', 4.6 - 1.5 * um); S.spiel.K?.akkord?.(392, [0, 4, 7, 12], 0.12, 1.6); S.regeln.funken({ x, y, z }, [1, 0.75, 0.3], 22); if (!K.da) { S.sound?.zeichen?.('neu'); S.spiel.funke(3); S.spiel.sage(fuell('kpSieg', dingName(K.d)[l()]), 8000); this.ende(true); return; } S.spiel.sage(fuell('kpNoch', K.da), 2200); break; } }
    // Warnring vor dem Schlag, dann die Welle am Boden
    if (K.phase === 'holt') { const u = K.t / K.bis, r = 0.6 + h * 0.6; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, x = w.x + Math.sin(a) * r * (1 + 0.6 * u), z = w.z + Math.cos(a) * r * (1 + 0.6 * u); L.punkt(x, boden(x, z) + 0.25, z, 0.9, [1, 0.15, 0.08], 0.35 + 0.6 * u); } }
    if (K.welle > 0) { const n = Math.min(72, 16 + Math.round(K.welle * 4)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = K.x + Math.sin(a) * K.welle, z = K.z + Math.cos(a) * K.welle; L.punkt(x, boden(x, z) + 0.3, z, 1.15, [1, 0.42, 0.14], 0.8 * (1 - K.welle / 19)); } }
  }
}
