// Der schnelle Simulator der Werkstatt. Eine Drehung des Motors, alles andere hängt über den Bauplan daran: Die Bewegung folgt aus Motormoment, Gewicht, Reibung, Feder, Bremse und Trägheit.
// Kennzeichnung: Das ist eine eindimensionale Rechnung mit starren Kopplungen. Eine 3D-Ansicht zeigt nur, was hier gerechnet wurde.
//
// Er ist absichtlich billig und hat Schwächen, die GENESIS selbst herausfinden muss: grober Zeitschritt mit dem einfachsten Verfahren (Euler), kein Seilschlupf, keine Erwärmung, kein nachgebendes Seil, und die Rückstellung
// rechnet er nur, wenn man danach fragt. Ein Zustand ist JSON; wer ihn aufhebt und weiterrechnet, bekommt genau denselben Verlauf wie ohne Pause.
import { G, MOTOR, bahn, kennwerte } from './bauplan.js';
export const KANAELE = Object.freeze(['zeit', 'hoehe', 'soll', 'tempo', 'moment', 'drehzahl', 'zug', 'arbeit', 'bremse']); // hoehe: Weg der Last, zug: Kraft an der Last
export const anfang = () => ({ t: 0, q: 0, w: 0, summe: 0, arbeit: 0, brems: 0, zyklus: 0, phase: 'hub', tp: 0, last: 1 });
/**
 * @param o dt: Zeitschritt · von: Zustand zum Weiterrechnen · bis: Endzeit · zyklen: 1 nur Hub und Halten, 2 mit Rückstellung und neuer Last · lastfaktor: andere Last als bestellt, auch je Zyklus als Liste · tausch: { ab: t, plan } anderer Bauplan ab einem Augenblick
 * @returns {{ V: { Kanal: [Werte] }, zustand, schritte, zustaende }}
 */
export function simuliere(A, P, { dt = 0.05, von = null, bis = null, zyklen = 1, lastfaktor = 1, sichern = null } = {}) {
  const K = kennwerte(P), S = P.steuerung, z = von ? { ...von } : anfang(), hub = A.hubzeit + A.haltezeit, ende = bis ?? (zyklen === 1 ? hub : 2 * hub + 2 * A.hubzeit), V = Object.fromEntries(KANAELE.map((k) => [k, []])), Z = [], bremse = K.an.bremse?.[0] || 0, [fk, fx] = K.an.feder || [0, 0]; let n = 0; const mL = A.masse * lastfaktor, N = A.neigung ?? 1, W = A.roll ?? 0, vorM = (A.masse + K.haken) * G * (N + W) * K.ueb - K.gg * G * K.uebGG, arm = A.arm || null; // arm: schwenkbarer Ausleger, der Anteil des Gewichts hängt vom Winkel ab
  while (z.t < ende - 1e-9) {
    if (sichern && sichern.some((s) => Math.abs(s - z.t) < dt / 2)) Z.push({ ...z });
    const tp = z.t - z.tp, y = z.q * K.ueb, v = z.w * K.ueb, Ny = arm ? Math.cos(arm.start + y / arm.radius) : N; let h0, v0, a0, m = z.last ? (Array.isArray(lastfaktor) ? A.masse * lastfaktor[z.zyklus] : mL) : 0; if (z.phase === 'hub') [h0, v0, a0] = bahn(A, S, tp); else { const [p, d, e] = bahn(A, { ...S, bahn: 'kosinus', fahrzeit: 1.8 }, tp); h0 = A.hoehe - p; v0 = -d; a0 = -e; }
    // Regler
    const e = h0 - y, zu = z.phase === 'hub' && S.bremszeit && bremse > 0 && tp >= A.hubzeit * S.fahrzeit + 0.05; z.summe = Math.max(-0.2, Math.min(0.2, z.summe + e * dt)); const gew = z.last ? (arm ? (A.masse + K.haken) * G * (Ny + W) * K.ueb - K.gg * G * K.uebGG : vorM) : K.haken * G * (Ny + W) * K.ueb - K.gg * G * K.uebGG; let u = (S.kp * e + S.kd * (v0 - v) + S.ki * z.summe) * K.ueb + (S.vor ? gew / (gew > 0 ? K.eta : 1) + a0 * (K.J / K.ueb) + MOTOR.reibung * Math.sign(v0) : 0); if (zu) u = 0; u = Math.max(-MOTOR.moment, Math.min(MOTOR.moment, u));
    // Kräfte an der Motorwelle
    const J = K.J + (m + K.haken) * K.ueb ** 2 + K.gg * K.uebGG ** 2, federkraft = y < fx ? fk * (fx - y) : 0, last = (m + K.haken) * G * (Ny + (z.w > 0 || (z.w === 0 && u > 0) ? W : z.w < 0 ? -W : 0)) * K.ueb - K.gg * G * K.uebGG - federkraft * K.ueb, boden = y <= 0 && z.w <= 0; const hoch = z.w > 0 || (z.w === 0 && u > last); let gegen = last > 0 ? (hoch ? last / K.eta : last * K.eta) : hoch ? last * K.eta : last / K.eta; if (K.sperrt && !hoch && last > 0) gegen = Math.max(0, Math.min(last, 0)); const reib = MOTOR.reibung + (zu ? bremse : 0); let acc; const an = u - gegen;
    if (z.w === 0) acc = Math.abs(an) <= reib ? 0 : (an - Math.sign(an) * reib) / J; else acc = (an - Math.sign(z.w) * reib) / J; if (K.an.sperrklinke && z.phase === 'hub' && z.w <= 0 && acc < 0) acc = 0; if (boden && acc < 0) acc = 0;
    // Messen
    const zug = m || K.haken ? (m + K.haken) * (G * (Ny + W * Math.sign(z.w)) + acc * K.ueb) - federkraft : 0; V.zeit.push(z.t); V.hoehe.push(y); V.soll.push(h0); V.tempo.push(v); V.moment.push(u); V.drehzahl.push(z.w); V.zug.push(zug); V.arbeit.push(z.arbeit); V.bremse.push(zu ? 1 : 0);
    // einfachster Schritt: Ort mit dem alten Tempo, Tempo mit der alten Beschleunigung
    z.arbeit += Math.max(0, u * z.w) * dt; const w1 = z.w + acc * dt; z.q += z.w * dt; if (z.q < 0) z.q = 0; if (z.w !== 0 && w1 * z.w < 0 && Math.abs(an) <= reib) z.w = 0; else z.w = zu && Math.abs(w1) < 1e-6 ? 0 : w1; if (K.an.sperrklinke && z.phase === 'hub' && z.w < 0) z.w = 0; if (z.q === 0 && z.w < 0) z.w = 0; z.t = Math.round((z.t + dt) * 1e6) / 1e6; n++;
    if (zyklen > 1 && z.phase === 'hub' && z.t - z.tp >= hub - 1e-9 && z.zyklus === 0) { z.phase = 'zurueck'; z.tp = z.t; z.last = 0; z.summe = 0; } else if (z.phase === 'zurueck' && z.t - z.tp >= 2 * A.hubzeit - 1e-9) { z.phase = 'hub'; z.zyklus = 1; z.tp = z.t; z.last = 1; z.summe = 0; }
  }
  return { V, zustand: z, schritte: n, zustaende: Z };
}
/** Das Urteil nach dem Auftrag, gemessen am ganzen Verlauf. ab: Beginn des Hubs, der beurteilt wird. @returns {{ gut, gruende: [[Zeit, Grund, Wert]] }} */
export function beurteile(A, V, { ab = 0, dt = 0.05 } = {}) {
  const T = A.toleranz, g = [], n = V.zeit.length, melde = (i, grund, wert) => { if (!g.some((x) => x[1] === grund)) g.push([V.zeit[i], grund, wert]); }; for (let i = 0; i < n; i++) { const t = V.zeit[i] - ab; if (t < -1e-9 || t > A.hubzeit + A.haltezeit + 1e-9) continue; if (Math.abs(V.moment[i]) > MOTOR.moment + 1e-6) melde(i, 'Drehmoment über der Grenze', V.moment[i]); if (Math.abs(V.drehzahl[i]) > MOTOR.drehzahl + 1e-6) melde(i, 'Drehzahl über der Grenze', V.drehzahl[i]); if (V.hoehe[i] > A.hoehe + T.ueber) melde(i, 'schießt übers Ziel', V.hoehe[i]); if (t >= A.hubzeit - dt / 2) { if (Math.abs(V.hoehe[i] - A.hoehe) > T.hoehe) melde(i, t < A.hubzeit + dt ? 'Zielhöhe nicht erreicht' : 'hält die Höhe nicht', V.hoehe[i]); if (Math.abs(V.tempo[i]) > T.tempo) melde(i, 'kommt nicht zur Ruhe', V.tempo[i]); } } if (n && V.zeit[n - 1] - ab < A.hubzeit + A.haltezeit - 2 * dt) g.push([V.zeit[n - 1], 'Verlauf endet zu früh', 0]); return { gut: !g.length, gruende: g };
}
