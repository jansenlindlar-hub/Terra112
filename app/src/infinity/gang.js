// Der neue Körper der Figur: Er steht genau auf dem Boden, den man sieht, und nichts Festes wird übersprungen.
//
//   Kurze Schritte     player.js rechnet jedes Bild in Stücken von höchstens 1/60 s; hier wird jeder Weg noch einmal so geteilt, dass kein Stück länger ist als
//                      der halbe Leib. Darum kann auch bei 180 m/s und stockendem Bild keine Wand zwischen zwei Stellen liegen bleiben.
//   Fester Stand       Am Hang folgt die Höhe dem Boden ohne Nachlauf. Wird es zu steil, geht es langsamer hinauf, nie durch den Boden.
//   Stufen             Was höchstens 0,32 Körperhöhen hoch ist, nimmt die Figur im Gehen. Der Leib hebt sich zügig nach, was noch fehlt, steht in huepf: Die Füße setzen schon oben auf.
//   Decken             Unter einem Balken duckt sie sich, soweit ihr Leib das kann. Wo auch das nicht reicht, kommt sie nicht hin.
//   Rettung            Findet sie sich trotzdem unter dem Boden wieder, geht sie zur letzten geprüften Stelle zurück – und der Vorfall wird gemeldet, nie vertuscht.

import { STUFE } from './formen.js';
import { ausweichen } from './leiber.js';
import { bus } from '../core/events.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Längster Rechenschritt [s] und so viele davon höchstens je Bild: Dauert ein Bild länger, geht Zeit verloren, nicht Boden */
export const TAKT = 1 / 60, TAKTE = 15;
/** So schnell geht es höchstens hinauf [Körperhöhen je Sekunde] */
const HINAUF = 3.1;

/** Zerlegt die Zeit eines Bildes. @returns {[number, number]} Anzahl und Länge der Schritte */
export function takte(dt) { const t = Math.min(dt, TAKT * TAKTE), n = Math.max(1, Math.ceil(t / TAKT - 1e-6)); return [n, t / n]; }

const T = { x: 0, z: 0 };
/** Schiebt den ganzen Leib aus dem Weg. Lange Leiber haben vorn und hinten einen eigenen Halt */
function loese(P, C, p, y, kopf) {
  let hit = P.leiber?.length ? ausweichen(P, p, P.halb, y, kopf) : false; if (C.resolve(p, P.halb, y, kopf)) hit = true; if (P.vorn || P.hinten) { const s = Math.sin(P.heading), c = -Math.cos(P.heading); for (const v of [P.vorn, -P.hinten]) { if (!v) continue; T.x = p.x + s * v; T.z = p.z + c * v; const x = T.x, z = T.z; if (C.resolve(T, P.halb * 0.9, y, kopf)) { p.x += T.x - x; p.z += T.z - z; hit = true; } } C.resolve(p, P.halb, y, kopf); } return hit;
}
const A1 = { x: 0, y: 0, z: 0 }, A2 = { x: 0, y: 0, z: 0 };
/** Hat das Ausweichen die Mitte des Leibs durch etwas Festes gedrückt? Zwischen Tisch und Fensterscheibe schiebt der eine zum anderen hinaus */
function quer(C, a, b, y, H) { if (!C.strahl) return false; for (const u of [0.42, 0.74]) { A1.x = a.x; A1.z = a.z; A2.x = b.x; A2.z = b.z; A1.y = A2.y = y + u * H; if (C.strahl(A1, A2) < 1 && C.abstand(A1.x, A1.y, A1.z, 0.05) > 0.01) return true; } return false; }
/** Über Wasser trägt im Flug kein Grund: Dort führt player.js */
const traegtUfer = (P, N) => N.tief <= 0.02;
/** Wie hoch ist es hier über den Füßen frei? */
export function raum(P, x, y, z) { const C = P.world.collision; return C.decke ? C.decke(x, z, y + STUFE * P.hoehe, P.halb * 0.6) - y : Infinity; }
/** So klein kann sich dieser Leib machen, als Teil seiner Höhe */
export const geduckt = (P) => P.biegsam || 0.6;

/**
 * Ein Zeitschritt waagerecht, zu Fuß und im Fallen samt Höhe. Ändert P.pos.
 * @returns {{ N: object, roof: number, hub: number, weg: number, gefallen: boolean }} N: Wasser und Grund am neuen Ort; hub > 0: zieht sich gerade hinauf; weg: gelaufene Strecke
 */
export function bewege(P, dt, mag) {
  const { pos, vel, world: w } = P, C = w.collision, H = P.hoehe, S = STUFE * H, r = P.halb, geht = P.mode === 'walk', faellt = P.mode === 'air', L = Math.hypot(vel.x, vel.z) * dt, hoch = P.agl > 70, n = L < 1e-7 ? 1 : klemm(Math.ceil(L / (0.45 * r)), 1, hoch ? 4 : 96), dx = (vel.x * dt) / n, dz = (vel.z * dt) / n, p = P._tmp;
  let N = P._dort, roof = -Infinity, hub = 0, weg = 0, gefallen = false, y = pos.y; const x0 = pos.x, z0 = pos.z, kopf = () => y + H * (1 - (P.duck || 0));
  for (let k = 0; k < n; k++) {
    p.x = pos.x + dx; p.z = pos.z + dz; if (w.groundKnown && !w.groundKnown(p.x, p.z)) { p.x = pos.x; p.z = pos.z; vel.x = vel.z = 0; }            // Dort ist noch nichts geladen: Vor dem Nichts bleibt man stehen
    const zx = p.x, zz = p.z; let stoss = loese(P, C, p, y, kopf());
    // Stößt nur der Kopf an – ein Balken, ein niedriger Sturz –, duckt sie sich schon davor und geht weiter
    if (stoss && C.decke && !P.under) { const hd = C.decke(zx, zz, y + S, r * 1.4) - y; if (hd < H * (1 - (P.duck || 0)) + 0.02 && hd >= geduckt(P) * H) { const ax = p.x, az = p.z; p.x = zx; p.z = zz; const s = loese(P, C, p, y, y + hd - 0.012); if (!s || Math.hypot(p.x - zx, p.z - zz) < Math.hypot(ax - zx, az - zz) - 1e-6) { P.duck = Math.max(P.duck || 0, 1 - Math.min(1, (hd - 0.02 * H) / H)); P.nahDecke = hd; stoss = s; } else { p.x = ax; p.z = az; } } }
    if (stoss && quer(C, pos, p, y, H * (1 - (P.duck || 0)))) { p.x = pos.x; p.z = pos.z; } P._messe(p.x, p.z, N); roof = C.roofAt(p.x, p.z, y + S);
    // Der Boden vor der Figur
    if (roof === -Infinity || roof < N.grund) {
      const hinauf = P.under ? P._unten(N) - y : N.grund - y; if (P.mode === 'glide' && N.tief > 0 && !P.under) { /* im Flug über Wasser hält kein Ufer auf */ } else if (hinauf > (geht ? S : 0.18 * H)) { if (!P.erd) { hub = P._kante(dt, N, mag); P._messe(pos.x, pos.z, N); roof = C.roofAt(pos.x, pos.z, pos.y + S); y = pos.y; } break; } else if (geht && (hinauf > 0 || -hinauf < 1.6 * Math.hypot(p.x - pos.x, p.z - pos.z) + 0.02)) {      // So steil, dass man langsamer wird, hinauf wie hinab: Der Weg kürzt sich, bis die Höhe zum Tempo passt. Über eine Kante hinaus fällt man
        const darf = ((hinauf > 0 ? Math.min(6.4, HINAUF * H) : 6.6) * dt) / n + 0.002, hub1 = Math.abs(hinauf); if (hub1 > darf) { const f = darf / hub1; p.x = pos.x + (p.x - pos.x) * f; p.z = pos.z + (p.z - pos.z) * f; P._messe(p.x, p.z, N); roof = C.roofAt(p.x, p.z, y + S); }
      }
    }
    const nass = roof === -Infinity && N.tief > 0, steht = nass ? N.grund : Math.max(N.spiegel, roof);
    // Reicht der Platz über dem Boden, auf den es geht?
    if (!P.under) { const b = geht || steht > y ? Math.max(steht, faellt || P.mode === 'glide' ? y : steht) : y, hd = raum(P, p.x, b, p.z); if (hd < geduckt(P) * H) { if (dx || dz) { vel.x = (pos.x - x0) / dt; vel.z = (pos.z - z0) / dt; } P._messe(pos.x, pos.z, N); roof = C.roofAt(pos.x, pos.z, y + S); break; } P.duck = Math.max(P.duck || 0, 1 - Math.min(1, (hd - 0.02 * H) / H)); P.platz = hd; }
    const ds = Math.hypot(p.x - pos.x, p.z - pos.z); weg += ds; pos.x = p.x; pos.z = p.z;
    if (geht) { const d = steht - y; if (d >= -0.4 * H) { if (Math.abs(d) <= 1.2 * ds + Math.min(0.02, 0.012 * H)) { y = steht; P.huepf = 0; } else { const v = (Math.max(6.2, 1.1 * Math.hypot(vel.x, vel.z)) * dt) / n; y += klemm(d, -v, v); P.huepf = steht - y; } } else { gefallen = true; pos.y = y; break; } }
    else if (faellt && steht > y) { const d = steht - y, steigt = (d * n) / dt; y = d <= 1.25 * ds + Math.min(0.02, 0.012 * H) ? steht : y + Math.min(d, (6.3 * dt) / n); if (vel.y <= steigt) { vel.y = 0; P._landet = true; } }       // Der Hang kommt entgegen, oder eine Kante von der Seite: Darauf steht sie, den Rest hebt das Gehen
    else if (!P.under && P.mode === 'glide' && steht > y && !(nass && !traegtUfer(P, N))) { const d = steht - y; y += d <= 1.25 * ds + 0.02 ? d : Math.min(d, (Math.max(8, 1.2 * Math.hypot(vel.x, vel.z)) * dt) / n); if (vel.y < 0) vel.y = 0; }          // Im Tiefflug hebt jede Stufe gleich an, nicht erst am Ende des Bildes
    pos.y = y; P.spur?.(pos.x, y, pos.z); if (stoss && ds < 1e-5) break;          // spur: hört nur der Prüfer mit (tools/kern16)
  }
  /* Bei langsamen Bildern darf die Stufe nicht ein ganzes Bild lang im Bein stehen: Mehr als knapp zehn Zentimeter holt das Heben nie nach */ if (geht && !gefallen && dt > 0.022 && P.huepf > 0.055 * H) { y += P.huepf - 0.055 * H; P.huepf = 0.055 * H; }
  pos.y = Math.max(y, geht || faellt ? y : pos.y); const l = Math.hypot(pos.x - x0, pos.z - z0); if (P.mode === 'glide' && L > 0.12 && l < 0.7 * L) { vel.x = (pos.x - x0) / dt; vel.z = (pos.z - z0) / dt; }       // Ein Aufprall nimmt den Schwung mit
  return { N, roof, hub, weg: Math.min(weg, L + 0.001), gefallen };
}

/** Nach jedem Zeitschritt: ducken, Kopf unter der Decke halten, prüfen, ob die Figur wirklich irgendwo steht */
export function richte(P, dt) {
  const { pos, vel, world: w } = P, H = P.hoehe, hd0 = P.under ? Infinity : raum(P, pos.x, pos.y, pos.z), hd = P.duck > 0 && w.collision.decke && !P.under ? Math.min(hd0, w.collision.decke(pos.x, pos.z, pos.y + STUFE * H, P.halb * 1.5) - pos.y) : hd0, soll = klemm(1 - (hd - 0.02 * H) / H, 0, 1 - geduckt(P)); P.duck = soll > (P.duck || 0) ? soll : (P.duck || 0) + (soll - (P.duck || 0)) * (1 - Math.exp(-dt * 7)); if (P.duck < 0.002) P.duck = 0; P.platz = hd;
  if (P.mode !== 'walk' && !P.under && vel.y > 0 && hd < H * (1 - (P.duck || 0)) + 0.01) { vel.y = 0; const y = pos.y + hd - H * geduckt(P); if (y < pos.y) pos.y = Math.max(y, w.ground(pos.x, pos.z)); }
  // Unter dem Boden? Nur wo weder Wasser noch Höhle sein kann
  const grund = P.erd || !w.bed ? NaN : w.bed(pos.x, pos.z), g = Number.isNaN(grund) ? w.ground(pos.x, pos.z) : grund; if (!P.erd && pos.y < g - (P.under || P.mode === 'swim' ? 1.2 : 0.3) * H && Number.isFinite(g)) { P.rettungen = (P.rettungen || 0) + 1; bus.emit('halt:rettung', { x: pos.x, y: pos.y, z: pos.z, grund: g, tief: g - pos.y, mode: P.mode }); const q = P.gut; if (q && Math.hypot(q.x - pos.x, q.z - pos.z) < 40) { pos.x = q.x; pos.z = q.z; pos.y = Math.max(q.y, w.ground(q.x, q.z)); } else pos.y = g; vel.x = vel.y = vel.z = 0; }
  else if (P.mode === 'walk' && !(P._gutT > 0)) { P._gutT = 0.4; P.gut = { x: pos.x, y: pos.y, z: pos.z }; } P._gutT = (P._gutT || 0) - dt;
}
