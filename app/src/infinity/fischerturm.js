// Der kleine Leuchtturm der Fischerin: Stufe, Tür von 0,82 m, Wendeltreppe an der Wand, oben ein Balken in 1,55 m Höhe, ein Tisch am Fenster zum Meer.
// Entwurf für den Werkzeugkasten der Bauhütte (bauhuette/entwuerfe.js führt ihn aus). Alle Maße in Metern, Tür nach +z.
import { FL } from '../features/genesis/bauhuette/werkzeug.js';

const PI = Math.PI;
export const TURM = {
  R: 3.3, innen: 2.86, stufe: 0.2, boden: 0.2, oben: 3.32, dach: 6.0,
  tuer: { b: 0.82, h: 2.04, x: -0.41, z: 3.06, blatt: 0.8, dick: 0.045 },
  treppe: { r0: 1.9, r1: 2.86, a0: 0.62, steig: 3.72 },
  balken: { a: 6.02, unter: 1.55, h: 0.16 },
  fenster: { a: 1.25, b: 1.15, y0: 0.86, y1: 2.0 },
  tisch: { a: 1.25, r: 1.86, h: 0.76, R: 0.46 },
  loch: { von: 2.3, bis: 5.89, r: 1.93 },
};
/** Punkt im Turm: Winkel und Abstand von der Mitte → [x, z] */
export const rund = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];

export function fischerturm(C) {
  const { K } = C, T = TURM, weiss = [0.87, 0.86, 0.82], rot = [0.6, 0.13, 0.09], stein = [0.5, 0.5, 0.48], holz = [0.4, 0.29, 0.19], hell = [0.62, 0.47, 0.31], eisen = [0.14, 0.13, 0.13], OG = T.oben, ri = T.innen; K.verfall = 0; K.zier = { f: stein, l: FL.kalk };
  // Fundament und die Stufe davor: Hier stehen beide gleich hoch
  K.abschnitt(0); K.rund(0, 0, T.R + 0.12, -C.tief, 0.2, 0.7, stein, FL.kalk, { fest: false }); for (let i = 0; i < 26; i++) { const a = (i / 26) * 2 * PI, b = ((i + 1) / 26) * 2 * PI; K.keil(0, 0.12, 0, 0.02, ri + 0.1, a, b, 0.08, K.ton(stein, 0.09), FL.marmor, {}); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) K.stein(-1.35 + i * 0.9, 0.08 - 0.3, T.R + 0.44 + j * 0.9, 0.447, 0.42, 0.447, K.ton(stein, 0.07), FL.kalk, {}); for (let i = 0; i < 4; i++) K.stein(-1.2 + i * 0.8, -0.32, T.R + 2.02, 0.397, 0.34, 0.22, K.ton(stein, 0.07), FL.kalk, {});
  // Wand mit Tür und Fenstern
  K.abschnitt(1); const F = T.fenster, L = [{ w: 0, b: 1.12, y0: 0.19, y1: 2.42, bogen: false }, { w: F.a, b: F.b * 1.2, y0: OG + F.y0, y1: OG + F.y1 }, { w: -1.35, b: 0.72, y0: OG + 0.95, y1: OG + 1.95 }, { w: 3.05, b: 0.56, y0: 1.25, y1: 2.15 }, { w: 4.45, b: 0.56, y0: 2.5, y1: 3.4 }];
  K.rund(0, 0, T.R, 0.2, T.dach, T.R - ri, weiss, FL.putz, { L, lage: 0.36, lang: 0.7, rau: 0.012 }); for (const y of [2.72, 5.4]) K.rund(0, 0, T.R + 0.035, y, y + 0.36, 0.12, rot, FL.putz, { L, lage: 0.36, lang: 0.7, rau: 0.004, fest: false });
  // Türrahmen, lichte Weite genau 0,82 m
  const D = T.tuer; K.abschnitt(2); for (const s of [-1, 1]) K.stein(s * (D.b / 2 + 0.075), 0.2 + (D.h + 0.12) / 2, D.z, 0.075, (D.h + 0.12) / 2, 0.13, K.ton(holz, 0.05), FL.holz, { unten: true }); K.stein(0, 0.2 + D.h + 0.075, D.z, D.b / 2 + 0.15, 0.075, 0.13, K.ton(holz, 0.05), FL.holz, { unten: true }); for (const s of [-1, 1]) K.stein(s * 0.52, 1.24, D.z, 0.035, 1.04, 0.2, weiss, FL.putz, { unten: true }); K.stein(0, 2.4, D.z, 0.55, 0.06, 0.2, weiss, FL.putz, { unten: true });
  // Hölzerne Fensterrahmen mit Bank
  for (const o of L.slice(1)) K.lager(...((q) => [q[0], 0, q[1]])(rund(o.w, T.R - (T.R - ri) / 2)), o.w, () => { const b = o.b * 0.415, m = (o.y0 + o.y1) / 2, h = (o.y1 - o.y0) / 2; for (const s of [-1, 1]) K.stein(s * (b + 0.03), m, 0, 0.03, h, 0.05, K.ton(holz, 0.05), FL.holz, { unten: true }); K.stein(0, o.y1 - 0.03, 0, b + 0.06, 0.03, 0.05, K.ton(holz, 0.05), FL.holz, { unten: true }); K.stein(0, o.y0 + 0.02, -0.06, b + 0.1, 0.02, 0.2, K.ton(hell, 0.05), FL.holz, { unten: true }); });
  // Treppe an der Wand, in der Mitte der Mast, um den sich alles dreht
  const W = T.treppe; K.wendel(0, 0, W.r0, W.r1, 0.2, OG, W.steig, W.a0, hell, FL.dielen); K.prisma(0, 0.2 + (T.dach - 0.2) / 2, 0, 0.13, 0.12, (T.dach - 0.2) / 2, 12, holz, FL.holz, {}); K.klotz(0, 0, 0.13, 0.2, T.dach);
  { const n = 9; let vor = null; for (let i = 0; i <= n; i++) { const a = W.a0 + 0.2 + (i / n) * 5.0, y = 0.2 + ((a - W.a0) / (2 * PI)) * W.steig + 0.1, [x, z] = rund(a, W.r0 + 0.05); K.prisma(x, y + 0.42, z, 0.022, 0.022, 0.42, 7, eisen, FL.eisen, {}); if (vor) K.balken([vor[0], vor[1] + 0.84, vor[2]], [x, y + 0.84, z], 0.026, 0.026, hell, FL.holz, {}); vor = [x, y, z]; } }
  // Oberer Boden: eine Scheibe, dazu das Stück Ring vor Tür und Fenster; der Rest bleibt für die Treppe offen
  const O = T.loch; for (let i = 0; i < 20; i++) K.keil(0, OG - 0.07, 0, 0.1, O.r, (i / 20) * 2 * PI, ((i + 1) / 20) * 2 * PI, 0.07, K.ton(hell, 0.1), FL.dielen, { unten: true }); { const von = O.bis, bis = O.von + 2 * PI, n = 14; for (let i = 0; i < n; i++) K.keil(0, OG - 0.07, 0, O.r, ri + 0.05, von + ((bis - von) * i) / n, von + ((bis - von) * (i + 1)) / n, 0.07, K.ton(hell, 0.1), FL.dielen, { unten: true }); }
  { const n = 7; let vor = null; for (let i = 0; i <= n; i++) { const a = O.von + 0.05 + (i / n) * (O.bis - O.von - 0.3), [x, z] = rund(a, O.r - 0.05); K.prisma(x, OG + 0.46, z, 0.024, 0.024, 0.46, 7, eisen, FL.eisen, {}); if (vor) for (const h of [0.5, 0.92]) K.balken([vor[0], OG + h, vor[1]], [x, OG + h, z], 0.026, 0.026, hell, FL.holz, {}); vor = [x, z]; } }
  // Der Balken, unter dem man sich ducken muss, und höhere zum Vergleich
  { const B = T.balken, y = OG + B.unter + B.h / 2, [x, z] = rund(B.a, ri + 0.1); K.balken([Math.sin(B.a) * 0.1, y, Math.cos(B.a) * 0.1], [x, y, z], B.h, B.h, holz, FL.holz, {}); for (const a of [0.55, 1.9, 3.3, 4.7]) { const [u, v] = rund(a, ri + 0.1); K.balken([0, OG + 2.36, 0], [u, OG + 2.36, v], 0.13, 0.15, holz, FL.holz, {}); } }
  // Tisch, Hocker, Bord, Kisten, Netz
  { const t = T.tisch, [x, z] = rund(t.a, t.r); K.prisma(x, OG + t.h - 0.022, z, t.R, t.R, 0.022, 22, K.ton(hell, 0.05), FL.dielen, { unten: true }); K.prisma(x, OG + (t.h - 0.04) / 2, z, 0.05, 0.045, (t.h - 0.04) / 2, 10, holz, FL.holz, {}); K.prisma(x, OG + 0.03, z, 0.22, 0.16, 0.03, 12, holz, FL.holz, {}); const [u, v] = rund(2.05, 1.62); K.prisma(u, OG + 0.44, v, 0.17, 0.17, 0.02, 14, hell, FL.dielen, { unten: true }); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.balken([u + Math.sin(a) * 0.1, OG + 0.42, v + Math.cos(a) * 0.1], [u + Math.sin(a) * 0.16, OG, v + Math.cos(a) * 0.16], 0.028, 0.028, holz, FL.holz, {}); } }
  { const a = 0.22, [x, z] = rund(a, ri - 0.12); K.stein(x, OG + 1.46, z, 0.44, 0.016, 0.11, hell, FL.dielen, { d: a, unten: true }); for (let i = 0; i < 4; i++) { const [u, v] = rund(a - 0.12 + i * 0.075, ri - 0.13), h = 0.07 + 0.03 * ((i * 7) % 3); K.prisma(u, OG + 1.476 + h, v, 0.036, 0.045, h, 10, [[0.55, 0.3, 0.2], [0.3, 0.42, 0.45], [0.7, 0.66, 0.55], [0.4, 0.45, 0.3]][i], FL.putz, {}); } }
  // Decke, Dach, Laterne
  K.abschnitt(3); for (let i = 0; i < 20; i++) K.keil(0, T.dach + 0.05, 0, 0.02, ri + 0.1, (i / 20) * 2 * PI, ((i + 1) / 20) * 2 * PI, 0.06, K.ton(hell, 0.09), FL.dielen, { unten: true }); K.kegeldach(0, 0, T.R + 0.35, T.dach + 0.05, 1.7, rot, FL.metall, { spitze: false }); K.abschnitt(4); K.prisma(0, T.dach + 1.95, 0, 0.52, 0.52, 0.1, 12, stein, FL.eisen, {}); K.neu(0, T.dach + 2.4, 0, 4); K.prisma(0, T.dach + 2.38, 0, 0.36, 0.36, 0.33, 12, [1, 0.86, 0.55], FL.glut, { neu: false, g: 1 }); K.kegeldach(0, 0, 0.62, T.dach + 2.72, 0.62, rot, FL.metall, {}); K.lichter.push([...K.ort(0, T.dach + 2.4, 0), [1, 0.86, 0.55], 26, 1.6]); K.punkte.push(['strahl', ...K.ort(0, T.dach + 2.4, 0)]);
  // Eine Lampe unten am Mast, eine oben über dem Tisch
  for (const [x, y, z, s] of [[0.26, 2.15, 0.12, 0.9], [rund(T.tisch.a, 1.2)[0], OG + 2.05, rund(T.tisch.a, 1.2)[1], 1.1]]) { K.neu(x, y, z, 4); K.prisma(x, y, z, 0.06, 0.075, 0.09, 8, [1, 0.74, 0.4], FL.glut, { neu: false, g: 0.8 }); K.prisma(x, y + 0.12, z, 0.085, 0.03, 0.03, 8, eisen, FL.eisen, { neu: false }); K.balken([x, y + 0.14, z], [x, y + 0.34, z], 0.012, 0.012, eisen, FL.eisen, {}); K.lichter.push([...K.ort(x, y, z), [1, 0.72, 0.42], 8, s]); }
}
