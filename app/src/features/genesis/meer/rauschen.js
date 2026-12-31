// Dasselbe Rauschen wie auf der Grafikkarte (terraNoise, render/atmosphere.js), hier für den Prozessor. Auf der Karte weicht es um etwa ein Prozent
// ab – genug, damit Halme dort stehen, wo die Wiese gemalt ist, und Korallen dort, wo das Riff durch das Wasser schimmert.
//
// Reine Rechnung ohne three.js: Worker, Tests und das Gelände teilen sie sich.

const bruch = (x) => x - Math.floor(x), wurf = (x, y) => { let a = bruch(x * 0.1031), b = bruch(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return bruch((a + b) * c); };
/** Weiches Rauschen 0…1, Maschenweite 1 */
export function rauschen(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = wurf(i, j), b = wurf(i + 1, j), c = wurf(i, j + 1), d = wurf(i + 1, j + 1); return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v; }
