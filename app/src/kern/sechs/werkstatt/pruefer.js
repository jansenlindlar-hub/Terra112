// Der unabhängige Prüfer der Werkstatt. Eigenes Rechenmodell, eigener Code, keine gemeinsame Rechnung mit dem schnellen Simulator außer dem Bauplan und der Sollbahn. Er sieht mehr:
//
//   Motor und Last sind zwei Körper, dazwischen ein nachgebendes Seil (oder eine steife Stange). Ein Seil kann nicht schieben
//   feiner Zeitschritt und ein genaues Verfahren (Runge-Kutta vierter Ordnung)
//   Haftreibung ist größer als Gleitreibung · an der Treibscheibe rutscht das Seil, wenn die Zugkräfte zu verschieden sind
//   zwei volle Arbeitszyklen: heben, halten, abladen, leer zurück, neue Last (5 % schwerer), noch einmal heben und halten. Alles, was vorher gespannt oder oben war, muss es wieder sein
//
// Die Lernerin bekommt nur das Urteil und die erste Stelle, an der es scheitert, nie das Modell. Weitere Fehlerarten liegen verschlossen in versuch6/werkstatt/verdeckt und werden über „zusatz“ eingehängt.
import { G, MOTOR, bahn, kennwerte } from './bauplan.js';
const vz = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0), klemm = (x, m) => (x > m ? m : x < -m ? -m : x);
export const SCHRITT = 0.0005;
/** @returns {{ gut, gruende: [[Zeit, Grund, Wert]], arbeit, verlauf: { zeit, hoehe, tempo, moment, drehzahl, zug } (grob), schritte }} */
export function pruefe(A, P, { zusatz = [], h = SCHRITT, lastneu = 1.05, mitVerlauf = false } = {}) {
  const K = kennwerte(P), S = P.steuerung, T = A.toleranz, ue = K.ueb, ug = K.uebGG, bremse = K.an.bremse?.[0] || 0, [fk, fx] = K.an.feder || [0, 0], ks = K.seil ? 22000 : 180000, cs = K.seil ? 150 : 900, nei = A.neigung ?? 1, arm = A.arm || null, neig = arm ? (s) => Math.cos(arm.start + s / arm.radius) : () => nei, wid = A.roll ?? 0, roll = (M, v) => (wid ? wid * M * G * Math.tanh(v / 0.004) : 0), radlast = 0.6, Jm = K.J + K.gg * ug * ug, gleit = MOTOR.reibung, haft = 1.35 * gleit, hub = A.hubzeit + A.haltezeit, rueck = 2 * A.hubzeit;
  const phasen = [['hub', 0, A.masse], ['zurueck', hub, 0], ['hub', hub + rueck, A.masse * lastneu], ['ende', 2 * hub + rueck, 0]], gruende = [], melde = (t, g, w) => { if (!gruende.some((x) => x[1] === g)) gruende.push([Math.round(t * 1e4) / 1e4, g, w]); }, Y = { zeit: [], hoehe: [], tempo: [], moment: [], drehzahl: [], zug: [] };
  let q = 0, w = 0, y = 0, v = 0, summe = 0, arbeit = 0, n = 0, rutsch = 0, steht = true; const Z = zusatz.map((f) => f({ A, P, K, MOTOR, melde })); 
  let stopp = Infinity; for (let p = 0; p < 3 && stopp === Infinity; p++) {
    const [art, t0, m] = phasen[p], t1 = phasen[p + 1][1], M = m + K.haken; summe = 0; if (p === 2 && fk && y > 0.02) melde(t0, 'Feder ist nicht wieder gespannt', y); if (p === 2 && Math.abs(y) > 0.03) melde(t0, 'kommt nicht zurück in die Ausgangslage', y);
    for (let t = t0; t < t1 - h / 2; t += h) {
      if (gruende.length && stopp === Infinity) stopp = Math.max(t, gruende[0][0]) + 0.3; if (t > stopp) break; const tp = t - t0; let h0, v0, a0; if (art === 'hub') [h0, v0, a0] = bahn(A, S, tp); else { const [x, d, e] = bahn(A, { ...S, bahn: 'kosinus', fahrzeit: 1.8 }, tp); h0 = A.hoehe - x; v0 = -d; a0 = -e; }
      const ym = q * ue, vm = w * ue, e = h0 - ym, zu = art === 'hub' && S.bremszeit && bremse > 0 && tp >= A.hubzeit * S.fahrzeit + 0.05; summe = Math.max(-0.2, Math.min(0.2, summe + e * h)); const gew = (m ? (A.masse + K.haken) : K.haken) * G * (neig(ym) + wid) * ue - K.gg * G * ug; let u = zu ? 0 : (S.kp * e + S.kd * (v0 - vm) + S.ki * summe) * ue + (S.vor ? gew / (gew > 0 ? K.eta : 1) + (a0 * (K.J + (A.masse + K.haken) * ue * ue)) / ue + gleit * vz(v0) : 0); u = klemm(u, MOTOR.moment); for (const z of Z) if (z.moment) u = z.moment(u, w, t, h);
      // Kräfte: Seil zwischen Motorseite und Last
      const seil = (qq, ww, yy, vv) => { const f = ks * (qq * ue - yy) + cs * (ww * ue - vv); return K.seil && f < 0 ? 0 : f; };
      const abl = (qq, ww, yy, vv, fest) => { const f = seil(qq, ww, yy, vv), am = (() => { if (fest) return 0; const lastM = f * ue - K.gg * G * ug, treibt = ww >= 0 ? (lastM > 0 ? lastM / K.eta : lastM * K.eta) : lastM > 0 ? (K.sperrt ? 0 : lastM * K.eta) : lastM / K.eta; return (u - treibt - (gleit + (zu ? bremse : 0)) * (Math.abs(ww) < 1e-4 ? 0 : vz(ww))) / Jm; })(); const fed = yy < fx ? fk * (fx - yy) : 0, bod = yy <= 0 ? 60000 * -yy + 400 * Math.max(0, -vv) : 0; return [ww, am, vv, (f + fed + bod - roll(M, vv)) / M - G * neig(yy)]; };
      // Haften: Reicht das Moment nicht, um loszubrechen, bleibt die Welle stehen
      { const f = seil(q, w, y, v), l = f * ue - K.gg * G * ug, brauch = u > l ? (l > 0 ? l / K.eta : l * K.eta) : l > 0 ? (K.sperrt ? 0 : l * K.eta) : l / K.eta, grenze = haft + (zu ? bremse * 1.2 : 0); if (Math.abs(w) < 2e-3 && Math.abs(u - brauch) <= grenze) { steht = true; w = 0; } else if (K.an.sperrklinke && art === 'hub' && w <= 0 && u < brauch) { steht = true; w = 0; } else steht = false; }
      const k1 = abl(q, w, y, v, steht), k2 = abl(q + (h / 2) * k1[0], w + (h / 2) * k1[1], y + (h / 2) * k1[2], v + (h / 2) * k1[3], steht), k3 = abl(q + (h / 2) * k2[0], w + (h / 2) * k2[1], y + (h / 2) * k2[2], v + (h / 2) * k2[3], steht), k4 = abl(q + h * k3[0], w + h * k3[1], y + h * k3[2], v + h * k3[3], steht); const w0 = w; if (!steht) { q += (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); w += (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); if (w0 * w < 0) w = 0; } y += (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]); v += (h / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]); arbeit += Math.max(0, u * w) * h; n++;
      if (!(Math.abs(q) < 1e6)) { melde(t, 'Rechnung läuft davon', q); break; }
      // Überwachen
      if (Math.abs(w) > MOTOR.drehzahl) melde(t, 'Drehzahl über der Grenze', w); const f = seil(q, w, y, v); if (K.trommel?.art === 'treibscheibe') { const T1 = Math.max(1e-6, f * K.nachTrommel), T2 = Math.max(1e-6, K.gg * (G - (k1[1] || 0) * ug)), r = T1 > T2 ? T1 / T2 : T2 / T1; if (r > 1.75) { rutsch += Math.abs(w * ug) * h + 1e-5; if (rutsch > 0.01) melde(t, 'Seil rutscht auf der Scheibe', r); } } if (K.trommel?.art === 'rad' && Math.abs(f) > radlast * M * G * Math.sqrt(1 - Math.min(1, nei * nei))) { rutsch += Math.abs(w * ue) * h + 1e-5; if (rutsch > 0.01) melde(t, 'Rad dreht durch', f); } if (K.seil && f <= 0 && y > 0.02 && art === 'hub') melde(t, 'Seil wird schlaff', y);
      if (art === 'hub') { const te = p ? ' (zweiter Hub)' : ''; if (y > A.hoehe + T.ueber) melde(t, `schießt übers Ziel${te}`, y); if (tp >= A.hubzeit) { if (Math.abs(y - A.hoehe) > T.hoehe) melde(t, (tp < A.hubzeit + 0.05 ? 'Zielhöhe nicht erreicht' : 'hält die Höhe nicht') + te, y); if (Math.abs(v) > T.tempo) melde(t, `kommt nicht zur Ruhe${te}`, v); } } for (const z of Z) if (z.wache) z.wache({ t, tp, art, u, w, y, v, f, h });
      if (mitVerlauf && n % 40 === 1) { Y.zeit.push(t); Y.hoehe.push(y); Y.tempo.push(v); Y.moment.push(u); Y.drehzahl.push(w); Y.zug.push(f); }
    }
    // Abladen: Das Seil entspannt sich, die Motorseite bleibt, wo sie ist
  }
  gruende.sort((a, b) => a[0] - b[0]); return { gut: !gruende.length, gruende, arbeit, verlauf: mitVerlauf ? Y : null, schritte: n };
}
