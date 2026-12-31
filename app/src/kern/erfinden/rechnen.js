// Kleine Rechenhilfen für Lagen und Zufall, ohne Browser und ohne 3D-Bibliothek
export const zufall = (s) => { let a = (s * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const mal3 = (A, B) => { const C = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return C; };
export const dreh = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
export const zurueck = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
/** Drehung in Grad um x, y, z, in derselben Reihenfolge wie der Stift (formen.js) */
export const dreh3 = (x = 0, y = 0, z = 0) => { const k = Math.PI / 180, a = Math.cos(x * k), b = Math.sin(x * k), c = Math.cos(y * k), d = Math.sin(y * k), e = Math.cos(z * k), f = Math.sin(z * k); return [c * e, -c * f, d, a * f + b * d * e, a * e - b * d * f, -b * c, b * f - a * d * e, b * e + a * d * f, a * c]; };
export const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const lang = (v) => Math.hypot(v[0], v[1], v[2]);
/** Länge eines Vektors; Math.hypot ist um ein Mehrfaches langsamer und wird hier millionenfach gebraucht */
export const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
