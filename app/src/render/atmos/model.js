// Lufthülle als Rechenmodell (Fassung 10) – reine Mathematik, ohne three.js, läuft auch in Node.
//
// Warum: Der frühere Tageshimmel (Preetham) kennt nur eine Sonne über dem Horizont und eine Kamera am Boden.
// Dämmerung, Erdschatten, dunkelblauer Himmel in der Höhe und der Dunst über fernem Land kamen aus einer gemalten
// Palette. Hier steckt dieselbe Physik in allem: Rayleigh-Streuung an Luft, Mie-Streuung an Dunst, Ozon (macht die
// blaue Stunde blau) und Mehrfachstreuung nach Hillaire („A Scalable and Production Ready Sky and Atmosphere
// Rendering Technique“, 2020). Ein Modell trägt damit vom Pflaster bis an den Rand des Alls.
//
// Längen in Kilometern. Die Sonne hat außerhalb der Lufthülle die Stärke 1; den Maßstab zum Bild legt
// world/environment.js fest (uSkyP.y), wie eine Kamera, die nachregelt.

export const RG = 6371, RT = 6471;
// Streuwerte für die Grundfarben des Bildschirms (sRGB), nicht für einzelne Wellenlängen: Mit den üblichen Werten für
// 680/550/440 nm würde die Dämmerung violett, mit reinen sRGB-Werten der Sonnenuntergang grünlich – dies liegt dazwischen.
// Ozon schluckt Orange und Grün: Erst dadurch wird die blaue Stunde blau.
export const RAYLEIGH = [6.10e-3, 13.20e-3, 31.6e-3], H_R = 8.0;
export const MIE_S = 3.996e-3 * 1.35, MIE_E = 4.44e-3 * 1.35, H_M = 1.2, MIE_G = 0.8;   // etwas dunstiger als der Normwert: Sichtweite wie an einem guten Tag in Mitteleuropa
export const OZONE = [1.15e-3, 1.80e-3, 0.05e-3];
const ALBEDO = 0.25, PI = Math.PI;

export const T_W = 128, T_H = 48, MS_N = 24;

const ozoneAt = (h) => Math.max(0, 1 - Math.abs(h - 25) / 15);

/** Weg [km] vom Radius r unter dem Zenitkosinus mu bis zum Boden (wenn getroffen) oder bis zum Rand der Luft. */
export function pathLength(r, mu) {
  const b = r * mu, cg = r * r - RG * RG, dg = b * b - cg;
  if (mu < 0 && dg >= 0) return { s: Math.max(0, -b - Math.sqrt(dg)), ground: true };
  return { s: Math.max(0, -b + Math.sqrt(Math.max(0, b * b - (r * r - RT * RT)))), ground: false };
}

export class AtmosphereModel {
  constructor() {
    this.trans = this._transmittance();
    this.ms = this._multiScatter();
  }

  /** Durchlässigkeit bis zum Rand der Luft, als Tafel (Höhe × Zenitwinkel, Verteilung nach Bruneton). */
  _transmittance() {
    const t = new Float32Array(T_W * T_H * 4), H = Math.sqrt(RT * RT - RG * RG), N = 40;
    for (let j = 0; j < T_H; j++) for (let i = 0; i < T_W; i++) {
      const rho = H * (j / (T_H - 1)), r = Math.sqrt(rho * rho + RG * RG);
      const d0 = RT - r, d1 = rho + H, d = d0 + (i / (T_W - 1)) * (d1 - d0);
      const mu = d === 0 ? 1 : Math.max(-1, Math.min(1, (H * H - rho * rho - d * d) / (2 * r * d)));
      let oR = 0, oM = 0, oO = 0;
      for (let k = 0; k < N; k++) {
        const s = ((k + 0.5) / N) * d, h = Math.max(0, Math.sqrt(r * r + s * s + 2 * r * mu * s) - RG);
        oR += Math.exp(-h / H_R); oM += Math.exp(-h / H_M); oO += ozoneAt(h);
      }
      const ds = d / N, p = (j * T_W + i) * 4;
      for (let c = 0; c < 3; c++) t[p + c] = Math.exp(-(RAYLEIGH[c] * oR + MIE_E * oM + OZONE[c] * oO) * ds);
      t[p + 3] = 1;
    }
    return t;
  }

  /** Tafel lesen, zweifach linear. */
  transmittance(r, mu, out) {
    const H = Math.sqrt(RT * RT - RG * RG), rho = Math.sqrt(Math.max(0, r * r - RG * RG));
    const disc = r * r * (mu * mu - 1) + RT * RT, d = Math.max(0, -r * mu + Math.sqrt(Math.max(0, disc)));
    const d0 = RT - r, d1 = rho + H;
    const x = Math.max(0, Math.min(1, (d - d0) / Math.max(d1 - d0, 1e-6))) * (T_W - 1), y = Math.max(0, Math.min(1, rho / H)) * (T_H - 1);
    const i = Math.min(T_W - 2, Math.floor(x)), j = Math.min(T_H - 2, Math.floor(y)), fx = x - i, fy = y - j, t = this.trans;
    for (let c = 0; c < 3; c++) {
      const a = (j * T_W + i) * 4 + c, b = a + T_W * 4;
      out[c] = (t[a] * (1 - fx) + t[a + 4] * fx) * (1 - fy) + (t[b] * (1 - fx) + t[b + 4] * fx) * fy;
    }
    return out;
  }

  /** Sonnenlicht an einem Punkt: durch die Luft geschwächt und gerötet, hinter dem Erdrand null (weicher Übergang: die Sonne ist eine Scheibe). */
  sunAt(r, mus, out) {
    this.transmittance(r, mus, out);
    const sinH = RG / r, cosH = -Math.sqrt(Math.max(0, 1 - sinH * sinH)), w = 0.0047;
    const k = Math.max(0, Math.min(1, (mus - cosH + w) / (2 * w))), v = k * k * (3 - 2 * k);
    out[0] *= v; out[1] *= v; out[2] *= v;
    return out;
  }

  /** Mehrfachstreuung (Hillaire 2020, Gl. 5–10): isotrop, als Tafel über Sonnenstand und Höhe. */
  _multiScatter() {
    const n = MS_N, out = new Float32Array(n * n * 4), DIR = 5, STEPS = 14, T = [0, 0, 0], iso = 1 / (4 * PI);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const mus = (i / (n - 1)) * 2 - 1, r = RG + 0.01 + (j / (n - 1)) * (RT - RG - 0.02), sx = Math.sqrt(Math.max(0, 1 - mus * mus));
      const L = [0, 0, 0], F = [0, 0, 0];
      let wsum = 0;
      for (let a = 0; a < DIR; a++) for (let b = 0; b < DIR * 2; b++) {
        const cz = 1 - (2 * (a + 0.5)) / DIR, sz = Math.sqrt(1 - cz * cz), az = ((b + 0.5) / (DIR * 2)) * 2 * PI, vx = sz * Math.cos(az);
        const pl = pathLength(r, cz), ds0 = pl.s / STEPS, thr = [1, 1, 1];
        wsum++;
        for (let k = 0; k < STEPS; k++) {
          const s = (k + 0.5) * ds0, rk = Math.sqrt(r * r + s * s + 2 * r * cz * s), h = Math.max(0, rk - RG);
          const muk = Math.max(-1, Math.min(1, (r * mus + s * (sx * vx + mus * cz)) / rk));
          this.sunAt(rk, muk, T);
          const dR = Math.exp(-h / H_R), dM = Math.exp(-h / H_M), dO = ozoneAt(h);
          for (let c = 0; c < 3; c++) {
            const sc = RAYLEIGH[c] * dR + MIE_S * dM, ex = RAYLEIGH[c] * dR + MIE_E * dM + OZONE[c] * dO, st = Math.exp(-ex * ds0), w = thr[c] * (1 - st) / Math.max(ex, 1e-9);
            L[c] += sc * T[c] * iso * w; F[c] += sc * w;
            thr[c] *= st;
          }
        }
        if (pl.ground) {
          const rk = RG, muk = Math.max(-1, Math.min(1, (r * mus + pl.s * (sx * vx + mus * cz)) / rk));
          this.sunAt(rk, muk, T);
          for (let c = 0; c < 3; c++) L[c] += thr[c] * T[c] * Math.max(0, muk) * ALBEDO / PI;
        }
      }
      const p = (j * n + i) * 4;
      for (let c = 0; c < 3; c++) { const f = F[c] / wsum, l = L[c] / wsum; out[p + c] = l / Math.max(1e-3, 1 - f); }
      out[p + 3] = 1;
    }
    return out;
  }

  multiScatter(r, mus, out) {
    const n = MS_N, x = Math.max(0, Math.min(1, mus * 0.5 + 0.5)) * (n - 1), y = Math.max(0, Math.min(1, (r - RG) / (RT - RG))) * (n - 1);
    const i = Math.min(n - 2, Math.floor(x)), j = Math.min(n - 2, Math.floor(y)), fx = x - i, fy = y - j, t = this.ms;
    for (let c = 0; c < 3; c++) {
      const a = (j * n + i) * 4 + c, b = a + n * 4;
      out[c] = (t[a] * (1 - fx) + t[a + 4] * fx) * (1 - fy) + (t[b] * (1 - fx) + t[b + 4] * fx) * fy;
    }
    return out;
  }

  /**
   * Helligkeit des Himmels in einer Richtung (lokales System, y oben), ohne Sonnenscheibe – dieselbe Rechnung wie im
   * Shader (sky-lut.js). Für die Farben, die JavaScript braucht: Dunst, Zenit, Belichtung.
   * @param {number} altKm Höhe der Kamera
   */
  radiance(altKm, dx, dy, dz, sun, out, steps = 24) {
    const r = RG + Math.max(0.001, altKm), l = Math.hypot(dx, dy, dz) || 1, mu = dy / l, mus = sun[1], cosT = (dx * sun[0] + dy * sun[1] + dz * sun[2]) / l;
    const pl = pathLength(r, mu), pR = (3 / (16 * PI)) * (1 + cosT * cosT), g = MIE_G;
    const pM = (3 / (8 * PI)) * ((1 - g * g) * (1 + cosT * cosT)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * cosT, 1.5));
    const T = this._t || (this._t = [0, 0, 0]), M = this._m || (this._m = [0, 0, 0]);
    let t0 = 1, t1 = 1, t2 = 1;
    out[0] = out[1] = out[2] = 0;
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) ** 2 * pl.s, b = ((k + 1) / steps) ** 2 * pl.s, ds = b - a, s = a + ds * 0.5;
      const rk = Math.sqrt(r * r + s * s + 2 * r * mu * s), h = Math.max(0, rk - RG), muk = Math.max(-1, Math.min(1, (r * mus + s * cosT) / rk));
      this.sunAt(rk, muk, T); this.multiScatter(rk, muk, M);
      const dR = Math.exp(-h / H_R), dM = Math.exp(-h / H_M), dO = ozoneAt(h);
      for (let c = 0; c < 3; c++) {
        const thr = c === 0 ? t0 : c === 1 ? t1 : t2, sR = RAYLEIGH[c] * dR, sM = MIE_S * dM, ex = sR + MIE_E * dM + OZONE[c] * dO;
        const S = T[c] * (sR * pR + sM * pM) + M[c] * (sR + sM), st = Math.exp(-ex * ds);
        out[c] += thr * S * (1 - st) / Math.max(ex, 1e-9);
        if (c === 0) t0 *= st; else if (c === 1) t1 *= st; else t2 *= st;
      }
    }
    return out;
  }
}

let model = null;
/** Ein Modell für alle (die Tafeln zu rechnen dauert rund 30 ms, einmal beim Start). */
export const atmosphereModel = () => model || (model = new AtmosphereModel());
