// Der Probeschwimmer: geht an einer beliebigen Stelle ins Wasser, taucht, taucht auf und kommt an einem anderen Ufer wieder heraus – mit denselben
// Eingaben, die ein Mensch hat (Stick, Blick, Höhenleiste, großer Knopf). Er kennt weder Zustände noch Koordinaten der Figur, die er nicht auch
// sehen könnte; steckt er fest, tut er, was jeder täte: Er weicht zur Seite aus.
//
// Eine einzige Funktion ohne Importe, damit derselbe Weg in Node (wasser.test.mjs) und im Browser an echten Kacheln (wasser-erde.py) läuft.

/**
 * @param {object} P Player (gameplay/player.js), @param {object} W Welt: ground, bed, collision
 * @param {object} o { x, z: Start; luft: Höhe über dem Boden (0: zu Fuß), ziel: [{ x, z }] andere Ufer, das liebste zuerst (steht ein Haus davor, geht es zum nächsten), blick: Richtung zum Wasser [rad], dt, spur }
 * @returns {{ ok: boolean, grund: string, taucht: number, sprung: number, wann: string, zeit: number, geschwommen: boolean }} sprung: um so viel [m] hat ein Bild die Figur höchstens in der Höhe versetzt, über das hinaus, was ihre Geschwindigkeit hergibt
 */
export function gang(P, W, o) {
  const dt = o.dt || 1 / 60, H = P.hoehe, inp = { moveX: 0, moveY: 0, lift: 0, jump: false, run: false }, tief = (x, z) => { if (!W.collision.isWater(x, z)) return 0; const b = W.bed(x, z); return Number.isFinite(b) ? Math.max(0, W.ground(x, z) - b) : 0; };
  let wann = null, t = 0, sprung = 0, taucht = 0, geschwommen = false, y0 = 0; const aus = (ok, grund) => ({ ok, grund, taucht: +taucht.toFixed(2), sprung: +sprung.toFixed(3), zeit: +t.toFixed(1), geschwommen, wo: [Math.round(P.pos.x), +P.pos.y.toFixed(1), Math.round(P.pos.z)], mode: P.mode, wann });
  const schritt = (blick) => { const v0 = Math.abs(P.vel.y), m0 = P.under ? 'under' : P.mode; y0 = P.pos.y; P.update(dt, inp, blick); inp.jump = false; t += dt; const s = Math.abs(P.pos.y - y0) - Math.max(v0, Math.abs(P.vel.y)) * dt; if (s > sprung) { sprung = s; wann = `${m0} → ${P.under ? 'under' : P.mode}: ${y0.toFixed(2)} → ${P.pos.y.toFixed(2)}`; } if (P.under) taucht = Math.max(taucht, W.ground(P.pos.x, P.pos.z) - P.pos.y - 0.42 * H); if (P.mode === 'swim') geschwommen = true; return Number.isFinite(P.pos.x + P.pos.y + P.pos.z); };
  /** Zu einem Ziel, bis fertig() gilt. Kommt er nicht voran, weicht er aus */
  const zu = (ziel, fertig, max) => { const bis = t + max; let xa = P.pos.x, ya = P.pos.y, za = P.pos.z, pruef = t + 1.2, seite = 1, weicht = 0; while (t < bis) { let b = Math.atan2(ziel.x - P.pos.x, -(ziel.z - P.pos.z)); if (weicht > t) b += seite; inp.moveY = 1; inp.lift = 0; if (!schritt(b)) return 'NaN'; if (fertig()) return ''; if (t > pruef) { if (Math.hypot(P.pos.x - xa, P.pos.y - ya, P.pos.z - za) < 0.9) { weicht = t + 1.6; seite = -seite * (Math.abs(seite) < 2 ? 1.18 : 1); } xa = P.pos.x; ya = P.pos.y; za = P.pos.z; pruef = t + 1.2; } } return `kommt nicht an (${Math.round(Math.hypot(ziel.x - P.pos.x, ziel.z - P.pos.z))} m)`; };
  const warte = (s, fertig = null) => { inp.moveY = inp.moveX = inp.lift = 0; for (const bis = t + s; t < bis; ) { if (!schritt(o.blick || 0)) return 'NaN'; if (fertig?.()) return ''; } return fertig ? 'wartet vergebens' : ''; };

  P.spawn(o.x, o.z, W.ground(o.x, o.z) + (o.luft || 0), o.blick || 0, o.luft ? 'glide' : 'walk'); let e = '';
  // 1. hinein: zu Fuß immer geradeaus, aus der Luft mit dem Knopf (oder landen, wo es nur knöcheltief ist)
  const nass = () => P.under || P.mode === 'swim' || (P.mode === 'walk' && (P.wasser || 0) > 0.05), wasser = o.wasser || { x: o.x + Math.sin(o.blick) * 30, z: o.z - Math.cos(o.blick) * 30 };
  if (o.luft) { e = warte(0.5); inp.jump = true; e = e || warte(14, nass); } else e = zu(wasser, nass, 30); if (e) return aus(false, `hinein: ${e}`);
  // 2. dorthin, wo es wenigstens hüfttief ist, und abtauchen, sobald der Knopf es anbietet
  const T = o.tiefste || wasser; if (tief(T.x, T.z) > 0.5 * H) {
    if (!P.under) { e = zu(T, () => P.under || (P.tauchbar && tief(P.pos.x, P.pos.z) > 0.52 * H), 40); if (e) return aus(false, `ins Tiefe: ${e}`); if (!P.under) { inp.jump = true; e = warte(4, () => P.under); if (e) return aus(false, `abtauchen: ${e}`); } }
    e = warte(1.2); if (!P.under) return aus(false, 'bleibt nicht unten'); inp.moveY = 0.8; for (let i = 0; i < 90; i++) if (!schritt(o.blick || 0)) return aus(false, 'NaN'); if (taucht < 0.05) return aus(false, 'nicht ganz unter Wasser');
    // 3. auftauchen
    if (P.under) { inp.moveY = 0; inp.jump = true; e = warte(20, () => !P.under); if (e) return aus(false, `auftauchen: ${e}`); }
  }
  // 4. an einem anderen Ufer heraus – oder, weit draußen, in die Luft
  const trocken = () => { for (let k = 0; k < 9; k++) if (tief(P.pos.x + (k ? 0.8 * Math.sin(k) : 0), P.pos.z + (k ? 0.8 * Math.cos(k) : 0)) > 0) return false; return P.mode === 'walk' && P.wasser === undefined; };      // ganz an Land, nicht nur auf der Kante
  if (o.ziel) { for (const Z of o.ziel) if (!(e = zu(Z, trocken, 30 + Math.hypot(Z.x - P.pos.x, Z.z - P.pos.z)))) break; if (e) return aus(false, `heraus: ${e}`); e = warte(0.6); if (P.mode !== 'walk' || Math.abs(P.pos.y - Math.max(W.ground(P.pos.x, P.pos.z), W.collision.roofAt(P.pos.x, P.pos.z, P.pos.y + 0.55))) > 0.2) return aus(false, 'steht nicht am Ufer'); }
  else { inp.lift = 1; inp.moveY = 0; for (let i = 0; i < 240; i++) { inp.lift = 1; if (!schritt(0)) return aus(false, 'NaN'); } if (P.under || P.mode !== 'glide' || P.pos.y < W.ground(P.pos.x, P.pos.z) + 0.5) return aus(false, 'kommt nicht in die Luft'); }
  return aus(true, '');
}
