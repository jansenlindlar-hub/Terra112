// Die Lage: was in einer Region gerade der Fall ist, und was daraus folgt.
//
// Gespeichert werden Tatsachen (Steine weggerollt, Schütz offen, Rinne gerichtet), keine Kapitel. Alles Weitere wird daraus gerechnet: Läuft der Kanal?
// Wie viel Süßwasser kommt im Riff an? Wer hat heute welche Arbeit? Darum gibt es keine Reihenfolge, in der man etwas tun müsste, keine Aufgabe zu etwas,
// das schon behoben ist, und nach einer Unterbrechung geht es genau dort weiter, wo die Welt steht.
//
// Reine Rechnung. Zeit in Stunden der Welt (45 Sekunden hier sind dort eine Stunde).

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; };
export const FASSUNG = 1;
/** Was man selbst sehen kann, bevor jemand ein Wort sagt. Wer zwei davon kennt, weiß, dass etwas mit dem Wasser nicht stimmt */
export const ZEICHEN = ['brunnen', 'bach', 'quelle', 'riff', 'fahne', 'spur', 'einsturz', 'schuetz', 'spalt', 'rinne'];

export const neueLage = () => ({ v: FASSUNG, t: 0, steine: null, schuetz: 0, bohle: 0, rinne: 0, tank: 0, dienst: 0, brunnen: 0, riff: 0.1, kennt: {}, sprach: {}, wann: {} });
export function pruefeLage(j) {
  const Z = neueLage(); if (!j || typeof j !== 'object') return Z; for (const k of ['schuetz', 'bohle', 'rinne', 'dienst']) Z[k] = j[k] ? 1 : 0; Z.t = num(j.t, 0, 1e7, 0); Z.tank = num(j.tank, 0, 1, 0); Z.brunnen = num(j.brunnen, 0, 1, 0); Z.riff = num(j.riff, 0, 1, 0.1); if (Array.isArray(j.steine) && j.steine.length <= 6) Z.steine = j.steine.filter((s) => Array.isArray(s) && s.length === 2 && s.every(Number.isFinite)).map((s) => [num(s[0], -1e5, 1e5, 0), num(s[1], -1e5, 1e5, 0)]);
  for (const f of ['kennt', 'sprach', 'wann']) for (const [k, v] of Object.entries(j[f] && typeof j[f] === 'object' ? j[f] : {}).slice(0, 80)) if (/^[\w/]{1,32}$/.test(k)) Z[f][k] = num(v, 0, 1e7, 1); return Z;
}
/** Was aus den Tatsachen folgt. frei: Liegt nichts mehr vor dem Schütz? */
export function folge(Z, frei = true) { const kanal = Z.schuetz && frei ? 1 : 0, dienst = Z.dienst && !kanal ? 1 : 0, suess = klemm(1 - 0.95 * kanal - 0.62 * dienst, 0, 1); return { kanal, dienst, suess, dorf: kanal ? 1 : dienst ? 0.7 : 0, riffZiel: kanal ? 1 : dienst ? 0.66 : 0.08, stollen: kanal ? 'geflutet' : dienst ? 'beleuchtet' : 'dunkel' }; }
/** Lässt h Stunden vergehen. @returns {string[]} was dabei zum ersten Mal geschah: 'brunnen_voll', 'riff_halb', 'riff_heil', 'riff_krank' */
export function weiter(Z, h, frei = true) {
  const aus = [], F = folge(Z, frei), einmal = (k) => { if (!Z.wann[k]) { Z.wann[k] = Number(Z.t.toFixed(1)) || 0.1; aus.push(k); } }; Z.t += h; const zu = (x, y, v) => (Math.abs(y - x) <= v ? y : x + Math.sign(y - x) * v); Z.brunnen = zu(Z.brunnen, F.kanal, h * 0.55); const vor = Z.riff; Z.riff = zu(Z.riff, F.riffZiel, h * (F.riffZiel > Z.riff ? 0.022 : 0.01));
  if (Z.brunnen > 0.98) einmal('brunnen_voll'); if (vor < 0.5 && Z.riff >= 0.5) einmal('riff_halb'); if (Z.riff > 0.97) einmal('riff_heil'); return aus;
}
/** Weiß der Spieler schon aus eigener Anschauung, dass Wasser fehlt oder falsch läuft? */
export const ahnt = (Z) => ZEICHEN.filter((k) => Z.kennt[k]).length >= 2;

/**
 * Die Handlungen dieser Geschichte mit Voraussetzung, Kosten und Folge. geht(Z, W): möglich? tu(Z): Tatsache ändern. W: { kroete: ist das Tier da und erreichbar? }.
 * Der Löser (wege) und das Spiel benutzen dieselbe Liste: Was hier nicht geht, wird nirgends angeboten.
 */
export const TATEN = {
  raeumen: { wo: 'einsturz', kostet: ['Kraft'], geht: (Z) => !Z.frei && !Z.schuetz, tu: (Z) => { Z.frei = 1; } }, oeffnen: { wo: 'schuetz', kostet: ['Zeit'], geht: (Z) => !!Z.frei && !Z.schuetz, tu: (Z) => { Z.schuetz = 1; } },
  bohle: { wo: 'werft', kostet: ['eine Bohle der Werft'], geht: (Z, W) => W.kroete && !Z.bohle && !Z.rinne && !Z.schuetz && !Z.dienst, tu: (Z) => { Z.bohle = 1; } }, richten: { wo: 'kroete', kostet: ['Bohle'], geht: (Z, W) => W.kroete && !!Z.bohle && !Z.rinne, tu: (Z) => { Z.rinne = 1; Z.bohle = 0; } },
  fuellen: { wo: 'ausfluss', kostet: ['Weg'], geht: (Z, W) => W.kroete && !!Z.rinne && Z.tank < 1 && !Z.dienst && !Z.schuetz, tu: (Z) => { Z.tank = 1; } }, bringen: { wo: 'rast', kostet: ['Weg'], geht: (Z, W) => W.kroete && Z.tank >= 1 && !Z.dienst && !Z.schuetz, tu: (Z) => { Z.dienst = 1; } },
};
/** Ist das Bedürfnis gestillt? Dann gibt es nichts zu tun */
export const gestillt = (Z) => !!(Z.schuetz && Z.frei) || !!Z.dienst;
/** Alle kürzesten Wege von dieser Lage zum Ziel, nach ihrer ersten Tat verschieden. Leer: nichts zu tun oder nichts möglich */
export function wege(Z0, W = { kroete: true }) {
  if (gestillt(Z0)) return []; const key = (Z) => ['frei', 'schuetz', 'bohle', 'rinne', 'tank', 'dienst'].map((k) => (Z[k] >= 1 ? 1 : 0)).join(''), nah = (Z) => ({ ...Z, kennt: {}, sprach: {}, wann: {} }), aus = []; for (const [n, T] of Object.entries(TATEN)) { if (!T.geht(Z0, W)) continue; const s = nah(Z0); T.tu(s); const Q = [[s, [n]]], war = new Set([key(nah(Z0)), key(s)]); while (Q.length) { const [Z, P] = Q.shift(); if (gestillt(Z)) { aus.push(P); break; } if (P.length > 8) continue; for (const [m, U] of Object.entries(TATEN)) { if (!U.geht(Z, W)) continue; const q = nah(Z); U.tu(q); const k = key(q); if (war.has(k)) continue; war.add(k); Q.push([q, [...P, m]]); } } } return aus.sort((a, b) => a.length - b.length);
}
