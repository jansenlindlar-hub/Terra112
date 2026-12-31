// Was GENESIS selbst erfunden hat, ist eine Liste von Teilen (kern/erfinden). Hier zeichnet der Stift sie nach. Reine Daten: Unbekanntes wird übersprungen, Zahlen werden begrenzt, nichts wird ausgeführt.
import { mal3, dreh } from '../../../kern/erfinden/rechnen.js';
const z = (v, d = 0, a = -60, b = 60) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; }, v3 = (p) => [z(p?.[0]), z(p?.[1]), z(p?.[2])], stoff = (s) => (/^[a-z]{2,16}(:(#[0-9a-f]{6}|[a-z]{2,16}))?$/.test(String(s)) ? String(s) : 'holz');
/** Ein Teil in seiner Lage. @returns ob es gezeichnet wurde */
export function maleTeil(S, t) {
  if (!t || typeof t !== 'object' || !Array.isArray(t.p) || !Array.isArray(t.m)) return false; const R = Array.isArray(t.R) && t.R.length === 9 ? t.R.map((v) => z(v, 0, -1.01, 1.01)) : [1, 0, 0, 0, 1, 0, 0, 0, 1], s = z(t.s, 1, 0.005, 20), A = S.T, d = dreh(A.R, v3(t.p)), T = { R: mal3(A.R, R), s: A.s * s, p: [A.p[0] + A.s * d[0], A.p[1] + A.s * d[1], A.p[2] + A.s * d[2]] }, m = t.m.slice(0, 4).map((v) => z(v, 0.1, 0, 60)), st = stoff(t.st), W = (L) => (Array.isArray(L) ? L : []).slice(0, 40).map(v3), U = (L) => (Array.isArray(L) ? L : []).slice(0, 48).map((u) => [z(u?.[0]), z(u?.[1])]);
  S.mit(T, () => {
    switch (t.form) {
      case 'quader': S.q(0, 0, 0, m[0], m[1], m[2], st, t.oben !== undefined ? { oben: z(t.oben, 1, 0, 4), obenZ: z(t.obenZ ?? t.oben, 1, 0, 4) } : {}); break;
      case 'walze': S.w(0, 0, 0, m[0], m[1], m[2], st, { ...(t.n ? { n: z(t.n, 0, 0, 24) | 0 } : {}), ...(t.offen ? { deckel: false } : {}) }); break;
      case 'kugel': S.k(0, 0, 0, [m[0], m[1], m[2]], st, t.von !== undefined ? { von: z(t.von, 0, 0, 1), bis: z(t.bis, 1, 0, 1) } : {}); break;
      case 'ring': S.o(0, 0, 0, m[0], m[1], st, t.bogen !== undefined ? { bogen: z(t.bogen, 1, 0.02, 1), ab: z(t.ab, 0, -2, 2) } : {}); break;
      case 'rohr': { const w = W(t.W); if (w.length > 1) S.r(w, m[0], m[1] ?? m[0], st, { ...(t.bauch ? { bauch: z(t.bauch) } : {}), frei: 1 }); break; }
      case 'leib': { const w = W(t.W), q = U(t.Q); if (w.length > 1 && q.length === w.length) S.l(w, q, st); break; }
      case 'dreh': { const u = U(t.U); if (u.length > 1) S.dr(0, 0, 0, u.map(([a, b]) => [Math.max(0.0005, a), b]), st); break; }
      case 'platte': { const u = U(t.U); if (u.length > 2) S.pl(0, 0, 0, u, m[0], st); break; }
      case 'tuch': { const N = W(t.N); if (N.length === 20) S.h((u, v) => { const x = Math.min(3.9999, u * 4), y = Math.min(2.9999, v * 3), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (g, h) => N[h * 5 + g]; return [0, 1, 2].map((k) => (q(i, j)[k] * (1 - a) + q(i + 1, j)[k] * a) * (1 - b) + (q(i, j + 1)[k] * (1 - a) + q(i + 1, j + 1)[k] * a) * b); }, st, { flatter: 0 }); break; }
      case 'licht': S.licht(0, 0, 0, [1, 0.82, 0.55], z(m[0], 8, 1, 14)); S.k(0, 0, 0, 0.035 / Math.max(0.2, T.s), 'licht'); break;
      case 'feuer': S.flamme(0, 0, 0, m[0] > 0.6 ? 1 : 0); break;
      case 'scan': S.echt(String(t.scan || ''), 0, 0, 0, { h: m[1] }) || S.q(0, 0, 0, m[0], m[1], m[2], 'holz'); break;
      case 'pflanze': S.welt(0, 0, 0, m[0], 'pflanzen') || S.k(0, m[0] * 0.5, 0, m[0] * 0.3, 'laub'); break;
      default: return;
    }
  }); return true;
}
/** Kürzt eine Teileliste zum Aufheben: Zahlen auf Zehntelmillimeter, nur bekannte Felder */
export const kompakt = (L) => L.map((t) => { const r = (v) => Math.round(v * 1e4) / 1e4, R = t.R.map((v) => Math.round(v * 1e5) / 1e5), o = { form: t.form, p: t.p.map(r), m: t.m.map(r), st: t.st }; if (R.some((v, i) => Math.abs(v - (i % 4 ? 0 : 1)) > 1e-5)) o.R = R; if (Math.abs(t.s - 1) > 1e-6) o.s = Math.round(t.s * 1e6) / 1e6; for (const k of ['oben', 'obenZ', 'n', 'offen', 'von', 'bis', 'bogen', 'ab', 'bauch', 'scan']) if (t[k] !== undefined && typeof t[k] !== 'object' && !(k === 'von' && t.form !== 'kugel')) o[k] = t[k]; for (const k of ['W', 'U', 'N', 'Q']) if (t[k]) o[k] = t[k].map((p) => p.map(r)); return o; });
