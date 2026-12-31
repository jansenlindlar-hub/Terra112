// Ein krankes Riff: was fremdes Süßwasser mit dem Meer macht. Eine Rechnung für alles, was dort steht, liegt und schwimmt.
//
// Zwei Zeichen, beide aus der Wirklichkeit. Korallen, denen es schlecht geht, verlieren zuerst ihre Farbe und stehen weiß da; sterben sie, überzieht sie ein
// bräunlich-grüner Film aus Algen. Die am Rand trifft es zuerst, und jeder Stock hat seine eigene Kraft. Und Süßwasser ist leichter als Salzwasser: Es
// steigt auf und liegt als Linse darüber. Nahe der Quelle ist es grünlich und trüb, weiter draußen klar; an der Grenze zum Salzwasser aber flimmert es in
// Schlieren (die Halokline, wie in den Höhlen von Yucatán). Man sieht also, dass hier etwas nicht stimmt, und auch, woher es kommt.
//
// Höchstens vier Stellen zugleich, in jedem Bild änderbar, denn es sind nur Uniforms. Ohne sie kostet es einen Vergleich je Schattierer, und das Bild
// ist dasselbe. Die Uniforms kommen mit denen der Atmosphäre (atmosphere.js). Reine Rechnung ohne three.js.

const N = 4, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, zahl = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

/** uLeid: Mitte x, z, Halbmesser, Krankheit 0…1 · uLeidT: Trübung der vier · uLeidN: wie viele gelten */
export const leidU = { uLeid: { value: new Float32Array(N * 4) }, uLeidT: { value: new Float32Array(N) }, uLeidN: { value: 0 } };

/** Übernimmt eine Liste [{ x, z, r, krank, truebe }]. Unsinn wird begrenzt oder übergangen */
export function setzeLeid(L) {
  const A = leidU.uLeid.value, T = leidU.uLeidT.value; let n = 0; if (Array.isArray(L)) for (const l of L) { if (n >= N) break; const x = zahl(l?.x, NaN), z = zahl(l?.z, NaN), k = klemm(zahl(l?.krank, 0), 0, 1), t = klemm(zahl(l?.truebe, 0), 0, 1); if (!Number.isFinite(x + z) || !(k > 0 || t > 0)) continue; A[n * 4] = x; A[n * 4 + 1] = z; A[n * 4 + 2] = klemm(zahl(l.r, 40), 4, 400); A[n * 4 + 3] = k; T[n++] = t; }
  for (let i = n; i < N; i++) A[i * 4 + 3] = T[i] = 0; leidU.uLeidN.value = n;
}
/** Wie krank ist ein Stock an dieser Stelle, 0…1? h: seine Kraft, 0…1. Zwilling von terraLeid */
export function krank(x, z, h = 0.5) { const A = leidU.uLeid.value; let k = 0; for (let i = 0; i < leidU.uLeidN.value; i++) { const w = A[i * 4 + 3]; if (w <= 0) continue; const q = Math.hypot(x - A[i * 4], z - A[i * 4 + 1]) / A[i * 4 + 2], s = 0.55 * (1 - Math.min(q, 1)) + 0.25 * h; k = Math.max(k, glatt(s, s + 0.45, w * 1.25) * (1 - glatt(0.95, 1.25, q))); } return k; }

export const LEID_GLSL = /* glsl */ `
#ifndef TERRA_LEID
#define TERRA_LEID
uniform vec4 uLeid[${N}]; uniform vec4 uLeidT; uniform float uLeidN;
// Wie krank ist ein Stock an dieser Stelle, 0…1? Der Rand zuerst; h: seine Kraft, 0…1
float terraLeid(vec2 p, float h) {
  float k = 0.0; for (int i = 0; i < ${N}; i++) { vec4 L = uLeid[i]; if (L.w <= 0.0) continue; float q = length(p - L.xy) / L.z, s = 0.55 * (1.0 - min(q, 1.0)) + 0.25 * h; k = max(k, smoothstep(s, s + 0.45, L.w * 1.25) * (1.0 - smoothstep(0.95, 1.25, q))); } return k;
}
// Farbe einer kranken Koralle: erst weiß, dann unter Algen. korn: Rauschen 0…1
vec3 terraBleich(vec3 c, float k, float korn) {
  vec3 w = vec3(0.86, 0.85, 0.79) * (0.42 + 0.85 * sqrt(dot(c, vec3(0.2126, 0.7152, 0.0722)))); c = mix(c, w, 0.95 * smoothstep(0.02, 0.5, k));
  return mix(c, vec3(0.150, 0.135, 0.045) * (0.55 + 0.95 * korn), smoothstep(0.5, 1.0, k) * (0.30 + 0.66 * smoothstep(0.30, 0.62, korn)));          // Stellen bleiben kahl und weiß
}
#endif
`;

/** Die Süßwasserlinse; gebraucht nur in atmosphere.js, dort sind Rauschen, Licht und Tauchen bekannt */
export const FAHNE_GLSL = /* glsl */ `
// x: Trübung [1/m], y: so tief reicht das Süßwasser hier hinab [m]. An der Quelle selbst steht es als Säule bis zum Grund
vec2 terraFahne(vec2 p) {
  vec2 F = vec2(0.0); for (int i = 0; i < ${N}; i++) { float T = uLeidT[i]; if (T <= 0.0) continue; float q = length(p - uLeid[i].xy) / uLeid[i].z; F.x += T * (0.016 * (1.0 - smoothstep(0.5, 1.15, q)) + 0.24 * exp(-q * q * 6.5)); F.y = max(F.y, (1.8 + 2.4 * T) * (1.0 - smoothstep(0.25, 1.15, q)) + 24.0 * T * exp(-q * q * 110.0)); }
  F.y *= 1.0 + 0.17 * sin(p.x * 0.23 + uTime * 0.13) * sin(p.y * 0.19 - uTime * 0.11) + 0.09 * sin(p.x * 0.61 - p.y * 0.47 + uTime * 0.21); return F;          // die Grenze wogt
}
// Schlieren: Süß- und Salzwasser mischen sich in Fäden, die sich dehnen und drehen. −0,4…0,6
float terraSchliere(vec2 p) {
  vec2 q = p * vec2(0.42, 1.15) + uTime * vec2(0.05, 0.03); q += 1.5 * vec2(terraNoise(p * 0.31 + uTime * 0.04), terraNoise(p * 0.27 - uTime * 0.05 + 9.0)); float a = 1.0 - abs(2.0 * terraNoise(q) - 1.0), b = 1.0 - abs(2.0 * terraNoise(q * vec2(2.7, 3.9) - uTime * 0.11 + 4.0) - 1.0); a = a * a * 0.65 + b * b * 0.35; return smoothstep(0.30, 0.85, a) - 0.4;
}
// Ein Sehstrahl im Wasser. c: was an seinem Ende ankäme, o: Anfang, v: Richtung, l: Länge
vec3 terraFahneUnten(vec3 c, vec3 o, vec3 v, float l) {
  float L = min(l, 48.0), d = L / 7.0, od = 0.0, vor = 0.0, sch = 0.0;
  for (int i = 0; i <= 7; i++) {
    float s = d * float(i); vec3 q = o + v * s; vec2 F = terraFahne(q.xz); float g = q.y - uDive.y + F.y; od += F.x * smoothstep(-0.9, 0.6, g) * step(q.y, uDive.y) * d;          // g > 0: im Süßwasser
    if (i > 0 && g * vor < 0.0) { float m = s - d * g / (g - vor); sch += terraSchliere(o.xz + v.xz * m) * exp(-m * 0.045) * smoothstep(0.3, 1.2, m); } vor = g;
  }
  sch *= 0.9 / (0.5 + abs(v.y)); c = max(c * (1.0 + 0.60 * sch), 0.0) + uDiveCol * max(sch, 0.0) * 0.75; vec3 T = exp(-od * vec3(1.0, 0.74, 0.84));
  return c * T + dot(uDiveCol, vec3(0.3333)) * vec3(0.48, 1.28, 1.08) * (0.55 + 0.45 * clamp(0.5 + 0.5 * v.y, 0.0, 1.0)) * (1.0 - T);
}
// Von oben gesehen, auf die Farbe eines Grunds unter t Metern Wasser gerechnet; v: Blickrichtung
vec3 terraFahneOben(vec3 c, vec2 p, float t, vec3 v) {
  vec2 F = terraFahne(p); if (F.y < 0.02 && F.x < 0.0005) return c; float s = terraSchliere(p), od = F.x * min(t, F.y) * (1.0 + 1.0 / max(-v.y, 0.3)) * (0.7 + 0.6 * terraNoise(p * 0.09 + uTime * 0.02));
  c *= 1.0 + 0.34 * s * smoothstep(0.0, 1.0, min(t, F.y)); return mix(vec3(0.135, 0.330, 0.270), c, exp(-od * 1.15));
}
`;
