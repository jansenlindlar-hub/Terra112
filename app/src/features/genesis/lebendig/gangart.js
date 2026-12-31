// Gangarten der Tiere: aus Knochen werden Schritte.
//
// Die eingescannten Tiere bringen Fell und Knochen mit, aber keine Bewegung. Hier wird sie gerechnet, einmal beim Laden: Jeder Fuß hat einen Weg – am Boden gleichmäßig nach hinten, in der Luft im Bogen nach vorn –,
// und die drei Gelenke darüber stellen sich so, dass der Fuß dort ankommt (kleinste Drehungen gegen die Ruhestellung). Weil der Fuß am Boden genau so schnell nach hinten geht, wie das Tier vorankommt, rutscht nichts.
// Dazu trägt der Rücken die Schritte, der Kopf nickt dagegen, der Schweif pendelt. Reine Rechnung, läuft auch in Tests.
//
// Knochen in Ruhe: je sieben Zahlen (Ort im Elternknochen, Drehung). Eine Bewegung ist eine Liste von Bildern; je Bild und Knochen eine Drehung, dazu der Ort der Wurzel.

const { sin, cos, PI, hypot, max, min, sqrt, abs } = Math, TAU = 2 * PI;
export const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const dreheV = (q, v) => { const x = 2 * (q[1] * v[2] - q[2] * v[1]), y = 2 * (q[2] * v[0] - q[0] * v[2]), z = 2 * (q[0] * v[1] - q[1] * v[0]); return [v[0] + q[3] * x + q[1] * z - q[2] * y, v[1] + q[3] * y + q[2] * x - q[0] * z, v[2] + q[3] * z + q[0] * y - q[1] * x]; };
const um = (q) => [-q[0], -q[1], -q[2], q[3]], achse = (x, y, z, w) => { const s = sin(w / 2); return [x * s, y * s, z * s, cos(w / 2)]; };

/** Welt der Ruhestellung: je Knochen Ort p und Drehung q */
export function ruheWelt(ruhe, eltern) { const W = []; for (let i = 0; i < eltern.length; i++) { const p = [ruhe[i * 7], ruhe[i * 7 + 1], ruhe[i * 7 + 2]], q = [ruhe[i * 7 + 3], ruhe[i * 7 + 4], ruhe[i * 7 + 5], ruhe[i * 7 + 6]], e = W[eltern[i]]; if (!e) W.push({ p, q }); else { const v = dreheV(e.q, p); W.push({ p: [e.p[0] + v[0], e.p[1] + v[1], e.p[2] + v[2]], q: mulQ(e.q, q) }); } } return W; }

/**
 * Hängt Beine um: In diesen Skeletten sind die Schulterblätter Kinder des Halses und die Oberschenkel Kinder des Rückens. Senkt das Tier den Kopf, höben sich sonst die Vorderbeine. Schultern kommen an den obersten
 * Rückenwirbel, Schenkel ans Becken; die Ruhestellung bleibt dieselbe
 */
export function umhaengen(G) {
  G = { ...G, knochen: G.knochen.map((k) => k.replace(/^(roe_deer|dromedar|rooster)_/, '').replace(/^Ear([LR])$/, 'Ear_$1')) }; const N = G.knochen, W = ruheWelt(G.ruhe, G.eltern), nr = (s) => N.indexOf(s), oben = ['Spine2', 'Spine1', 'Spine'].map(nr).find((i) => i >= 0) ?? 0, becken = max(0, nr('Pelvis')), eltern = G.eltern.slice(), ruhe = Float32Array.from(G.ruhe);
  for (const [name, e] of [['L_Clavicle', oben], ['R_Clavicle', oben], ['L_Thigh', becken], ['R_Thigh', becken]]) { const i = nr(name); if (i < 0 || e >= i || eltern[i] === e) continue; eltern[i] = e; const u = um(W[e].q), v = dreheV(u, [W[i].p[0] - W[e].p[0], W[i].p[1] - W[e].p[1], W[i].p[2] - W[e].p[2]]), q = mulQ(u, W[i].q); ruhe.set([...v, ...q], i * 7); } return { ...G, eltern, ruhe };
}

/** Stellung der Flügel als Drehungen um die Weltachsen der Ruhe: [Schulter, Handwurzel], s: 1 links, −1 rechts, u: Umlauf */
export function fluegelstellung(clip, u, s, k = 1) {
  if (clip === 'fliegen') { const a = sin(u * TAU), c = cos(u * TAU); return [[[0, 0, 1, s * (0.12 + 0.62 * a)], [0, 1, 0, s * 0.1 * max(0, c)], [1, 0, 0, -0.16 * c]], [[0, 0, 1, s * (0.42 * c - 0.1)], [0, 1, 0, s * 0.42 * max(0, c)]]]; }
  if (clip === 'gleiten') { const a = sin(u * TAU); return [[[0, 0, 1, s * (0.16 + 0.03 * a)]], [[0, 0, 1, s * (0.05 + 0.03 * sin(u * TAU + 0.8))]]]; }
  return [[[0, 1, 0, s * 0.75 * k], [0, 0, 1, s * 0.95 * k]], [[0, 1, 0, s * 1.95 * k]]];
}
/** Drei Gelenke in der Längsebene (z, y): Welche Drehungen bringen den Fuß dorthin? P: vier Punkte [y, z] in Ruhe, ziel [y, z], start: Drehungen vom Bild davor */
function beuge(P, ziel, G, vor) {
  const d = vor.slice(); for (let n = 0; n < 14; n++) {
    let y = P[0][0], z = P[0][1], w = 0; const J = []; for (let i = 0; i < 3; i++) { w += d[i]; J.push([y, z]); const ly = P[i + 1][0] - P[i][0], lz = P[i + 1][1] - P[i][1]; y += ly * cos(w) - lz * sin(w); z += ly * sin(w) + lz * cos(w); }
    const ey = ziel[0] - y, ez = ziel[1] - z; if (hypot(ey, ez) < 1e-4) break; const j = J.map(([a, b], i) => [-(z - b) * G[i], (y - a) * G[i]]); let a = 1e-5, b = 0, c = 1e-5; for (const [p, q] of j) { a += p * p; b += p * q; c += q * q; } const det = a * c - b * b, u = (c * ey - b * ez) / det, v = (a * ez - b * ey) / det; for (let i = 0; i < 3; i++) d[i] = max(-1.5, min(1.5, d[i] + (j[i][0] * u + j[i][1] * v) * G[i] * 0.9));
  } return d;
}

/**
 * Bewegungen eines Tiers. k: { knochen: Namen, eltern, ruhe } @returns {{ clips: [{ name, ab, bilder, dauer, weg }], zeilen, q: Float32Array(zeilen · n · 4), ort: Float32Array(zeilen · 3) }} weg: Meter je Umlauf
 */
export function gangarten(k, hoehe) {
  const { knochen: N, eltern, ruhe } = k, n = N.length, W = ruheWelt(ruhe, eltern), nr = (s) => N.indexOf(s), vogel = nr('L_Finger0') >= 0 && nr('Neck3') >= 0 || N.includes('Mouth') || hoehe < 0.75 && !N.some((x) => /Ear/.test(x)), beine = [];
  for (const [vorn, seite] of [[0, 'L'], [1, 'L'], [0, 'R'], [1, 'R']]) { if (vorn && vogel) continue; const L = (vorn ? ['UpperArm', 'Forearm', 'Hand', 'Finger0'] : ['Thigh', 'Calf', 'Foot', 'Toe0']).map((s) => nr(`${seite}_${s}`)); if (L.slice(0, 3).some((i) => i < 0)) continue; const P = L.map((i, j) => (i >= 0 ? [W[i].p[1], W[i].p[2]] : [0, W[L[j - 1]].p[2]])); beine.push({ vorn, seite, L, P }); }
  const kopf = nr('Head'), hals = ['Neck', 'Neck1', 'Neck2', 'Neck3'].map(nr).filter((i) => i >= 0), ruecken = ['Spine', 'Spine1', 'Spine2'].map(nr).filter((i) => i >= 0), schweif = ['Tail', 'Tail1', 'Tail2', 'Tail3'].map(nr).filter((i) => i >= 0), ohren = N.map((s, i) => (/Ear/.test(s) ? i : -1)).filter((i) => i >= 0), becken = nr('Pelvis') >= 0 ? nr('Pelvis') : 0, bein = beine.length ? beine.reduce((s, b) => s + b.P[0][0], 0) / beine.length : hoehe * 0.5;
  // Ein waagrecht gebundener Schweif hängt in Wirklichkeit; wie weit, sagt seine Richtung in Ruhe
  const T = schweif.map((i) => W[i].p), rute = !vogel && T.length > 1 ? Math.atan2(T[T.length - 1][1] - T[0][1], hypot(T[T.length - 1][0] - T[0][0], T[T.length - 1][2] - T[0][2])) : -1, haengt = rute > -0.45 && !k.starr ? -(1.15 + rute) : 0;
  const clips = [], Q = [], O = []; const eltW = (i) => (eltern[i] >= 0 ? W[eltern[i]].q : [0, 0, 0, 1]);
  const falt = nr('W1_L') >= 0, falten = (d, k, clip = '', u = 0) => { for (const [a, b, s] of [['W1_L', 'W2_L', 1], ['W1_R', 'W2_R', -1]]) { const [A, B] = fluegelstellung(clip, u, s, k); for (const q of A) dreh(d, nr(a), ...q); for (const q of B) dreh(d, nr(b), ...q); } };
  /** Ein Clip. f(u) → { d: Map(Knochen → [Drehachsen und Winkel …]), hoch, vor } */
  const nimm = (name, bilder, dauer, weg, f) => { clips.push({ name, ab: Q.length / 4 / n, bilder, dauer, weg }); let vor = beine.map(() => [0, 0, 0]); for (let runde = 0; runde < 2; runde++) for (let b = 0; b < bilder; b++) { const D = f(b / bilder, vor); vor = D.vor; if (!runde) continue; if (falt && name !== 'fliegen' && name !== 'gleiten') falten(D.d, name === 'laufen' ? 0.9 : 1); if (haengt) for (const [j, i] of schweif.entries()) dreh(D.d, i, 1, 0, 0, haengt * [0.72, 0.2, 0.08, 0][min(j, 3)]); for (let i = 0; i < n; i++) { let q = [ruhe[i * 7 + 3], ruhe[i * 7 + 4], ruhe[i * 7 + 5], ruhe[i * 7 + 6]]; const L = D.d.get(i); if (L) { const e = eltW(i), eu = um(e); for (const [x, y, z, w] of L) q = mulQ(mulQ(mulQ(eu, achse(x, y, z, w)), e), q); } Q.push(...q); } O.push(ruhe[0], ruhe[1] + (D.hoch || 0), ruhe[2] + (D.vorn || 0)); } };
  const dreh = (d, i, x, y, z, w) => { if (i < 0 || !w) return; const L = d.get(i); if (L) L.push([x, y, z, w]); else d.set(i, [[x, y, z, w]]); };
  /** Schritt eines Beins: ph 0 … 1, am Boden bis duty. s: halbe Schrittlänge, h: wie hoch der Fuß geht */
  const schritt = (d, b, ph, duty, s, h, hub, vor) => { const luft = ph > duty, t = luft ? (ph - duty) / (1 - duty) : ph / duty, z = luft ? -s + 2 * s * (t * t * (3 - 2 * t)) : s - 2 * s * t, y = luft ? h * sin(PI * t) ** 0.8 : 0, F = b.P[3], neu = beuge(b.P, [F[0] + y - hub, F[1] + z], b.vorn ? [1, 0.9, 0.8] : [1, 0.95, 0.85], vor); dreh(d, b.L[0], 1, 0, 0, neu[0]); dreh(d, b.L[1], 1, 0, 0, neu[1]); dreh(d, b.L[2], 1, 0, 0, neu[2]); if (b.L[3] >= 0) dreh(d, b.L[3], 1, 0, 0, -(neu[0] + neu[1] + neu[2]) * (luft ? 0.55 : 1) + (luft ? 0.5 * sin(PI * t) : 0)); return neu; };
  const steh = (d, u, neig = 0) => { const a = sin(u * TAU); for (const [j, i] of ruecken.entries()) dreh(d, i, 1, 0, 0, 0.006 * a * (j ? -1 : 1)); for (const i of hals) dreh(d, i, 1, 0, 0, (neig + 0.02 * a) / max(1, hals.length)); for (const [j, i] of schweif.entries()) dreh(d, i, 0, 0, 1, (vogel ? 0.03 : 0.13) * sin(u * TAU * 2 - j * 0.7)); for (const [j, i] of ohren.entries()) dreh(d, i, 0, 0, 1, 0.12 * max(0, sin(u * TAU * 3 + j * 2.1)) ** 6); };
  nimm('steh', 24, vogel ? 3 : 4.5, 0, (u, vor) => { const d = new Map(); steh(d, u); if (hals.length) dreh(d, hals[0], 0, 1, 0, 0.16 * sin(u * TAU)); return { d, vor }; });
  // Fressen: Der Hals neigt sich, bis das Maul am Boden ist; dort rupft und kaut es. Vögel picken
  { const h0 = kopf >= 0 ? W[kopf].p[1] : hoehe, H = hals[0] !== undefined ? W[hals[0]].p : [0, bein, 0], len = kopf >= 0 ? hypot(W[kopf].p[1] - H[1], W[kopf].p[2] - H[2]) : 1, ziel = max(-1.9, -(Math.asin(max(-1, min(1, (h0 - H[1]) / max(len, 1e-3)))) + Math.asin(max(-0.98, min(0.98, (H[1] - hoehe * (vogel ? 0.12 : 0.16)) / max(len, 1e-3))))));
    nimm('fressen', 30, vogel ? 2.6 : 6, 0, (u, vor) => { const d = new Map(), a = vogel ? (u < 0.12 ? u / 0.12 : u < 0.3 ? 1 - 0.55 * sin(((u - 0.12) / 0.18) * PI) : u < 0.42 ? 1 : u < 0.6 ? 1 - (u - 0.42) / 0.18 : 0) : 0.93 + 0.07 * sin(u * TAU * 2), g = a * a * (3 - 2 * a); steh(d, u); for (const i of hals) dreh(d, i, 1, 0, 0, (-ziel * g) / hals.length); if (kopf >= 0) dreh(d, kopf, 1, 0, 0, ziel * g * (vogel ? 0.35 : 0.42) + (vogel ? 0 : 0.05 * sin(u * TAU * 6))); if (vogel && ruecken[0] >= 0) dreh(d, ruecken[0], 1, 0, 0, 0.35 * g); return { d, vor }; }); }
  const lauf = (name, bilder, sL, hF, duty, phase, wipp, nick, tempo) => { const s = bein * sL, h = bein * hF; nimm(name, bilder, tempo, (2 * s) / duty, (u, vor) => {
    const d = new Map(), zwei = sin(u * TAU * 2), hub = wipp * bein * zwei, roll = vogel ? 0.09 * sin(u * TAU) : 0.018 * sin(u * TAU), neu = beine.map((b, j) => schritt(d, b, (u + phase[b.vorn * 1 + (b.seite === 'R' ? 2 : 0)]) % 1, duty, s, h, hub, vor[j]));
    dreh(d, becken, 0, 0, 1, roll); if (ruecken[0] >= 0) { dreh(d, ruecken[0], 0, 1, 0, 0.035 * sin(u * TAU)); dreh(d, ruecken[0], 0, 0, 1, -roll); } for (const i of hals) dreh(d, i, 1, 0, 0, (nick * sin(u * TAU * 2 + 0.9)) / max(1, hals.length)); if (kopf >= 0) dreh(d, kopf, 1, 0, 0, -nick * 0.7 * sin(u * TAU * 2 + 0.9)); for (const [j, i] of schweif.entries()) dreh(d, i, 0, vogel ? 0 : 1, vogel ? 1 : 0, 0.09 * sin(u * TAU - j * 0.8)); return { d, vor: neu, hoch: hub }; }); };
  // Reihenfolge der Phasen: hinten links, vorn links, hinten rechts, vorn rechts
  if (vogel) { lauf('gehen', 24, 0.42, 0.34, 0.62, [0, 0, 0.5, 0.5], 0.02, 0.16, 0.7); lauf('laufen', 20, 0.62, 0.5, 0.5, [0, 0, 0.5, 0.5], 0.04, 0.1, 0.42); }
  else { lauf('gehen', 24, 0.3, 0.13, 0.64, [0, 0.25, 0.5, 0.75], 0.008, 0.055, 1.15); lauf('laufen', 20, 0.42, 0.26, 0.42, [0, 0.5, 0.5, 0], 0.03, 0.03, 0.62); }
  // Flügel: am Boden gefaltet (alle Clips oben), in der Luft Schlag und Gleiten. W1: Schulter, W2: Handwurzel
  const F1 = nr('W1_L'), F2 = nr('W2_L'); if (F1 >= 0) {
    const S = 2.4 * abs(W[F2].p[0] - W[F1].p[0]), T = max(0.16, min(1.5, 0.62 * S ** 0.62)), beinlos = (d) => { for (const b of beine) { dreh(d, b.L[0], 1, 0, 0, vogel ? 1.15 : b.vorn ? -0.35 : 0.5); dreh(d, b.L[1], 1, 0, 0, vogel ? 0.35 : b.vorn ? 0.9 : 0.35); if (!vogel) dreh(d, b.L[2], 1, 0, 0, b.vorn ? 0.4 : 0.3); } };
    nimm('fliegen', 24, T, 0, (u, vor) => { const d = new Map(), a = sin(u * TAU), c = cos(u * TAU); beinlos(d); falten(d, 1, 'fliegen', u); for (const i of hals) dreh(d, i, 1, 0, 0, 0.03 * c); return { d, vor, hoch: -0.05 * S * a }; });
    nimm('gleiten', 24, 4, 0, (u, vor) => { const d = new Map(), a = sin(u * TAU); beinlos(d); falten(d, 1, 'gleiten', u); if (hals.length) dreh(d, hals[0], 0, 1, 0, 0.12 * a); return { d, vor }; });
  }
  void abs; void sqrt; return { clips, zeilen: O.length / 3, q: Float32Array.from(Q), ort: Float32Array.from(O) };
}
