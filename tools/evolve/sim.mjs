// Gerätesimulator: Bild für Bild, mit Warteschlange der Grafikeinheit, Bildtakt, Wärme und allem, was stört.
//
// Er ist absichtlich anders gebaut als der Übungsplatz (app/src/evolve/arena.js), an dem sich der Regler entwickelt:
// dort eine Formel je Viertelsekunde, hier einzelne Bilder mit Haupt- und Grafikfaden, Kosten, die sich multiplizieren,
// Kacheln, die ankommen, und Ausreißern ohne Ansage. Was hier besteht, hat nicht nur den Übungsplatz auswendig gelernt.
// ALLE Zahlen zu Geräten sind Schätzungen; nichts davon ist an einem echten Telefon gemessen.

import { rng } from '../../app/src/core/math.js';

export const SCENES = ['city', 'country', 'forest', 'water', 'clouds', 'space', 'orbit'];
/** Anteile der Grafikzeit bei Vorgabe, je Szene: fest, Grundbild, Wolken, Spiegelung, Verdeckung, Kanten, Schein, Schatten, Bäume, Gras, Ausstattung */
const GPU = {
  city: [0.08, 0.41, 0.10, 0.03, 0.07, 0.05, 0.05, 0.12, 0.04, 0.02, 0.03], country: [0.07, 0.36, 0.15, 0.01, 0.05, 0.04, 0.05, 0.06, 0.06, 0.06, 0.01], forest: [0.08, 0.45, 0.07, 0, 0.07, 0.06, 0.05, 0.16, 0.18, 0.08, 0.01],
  water: [0.06, 0.32, 0.14, 0.20, 0.03, 0.03, 0.05, 0.03, 0.02, 0.01, 0.01], clouds: [0.05, 0.14, 0.75, 0, 0.01, 0.01, 0.05, 0.01, 0.01, 0, 0], space: [0.04, 0.26, 0, 0, 0, 0.02, 0.06, 0, 0, 0, 0], orbit: [0.05, 0.35, 0, 0, 0, 0.03, 0.05, 0, 0, 0, 0],
};
/** Prozessorzeit in ms auf einem iPhone 13: Grundlast, je Auto, je Mensch, Ausstattung bei Vorgabe */
const CPU = { city: [4.2, 0.030, 0.12, 1.4], country: [3.4, 0.012, 0.03, 0.5], forest: [3.8, 0.004, 0.02, 0.4], water: [3.2, 0.004, 0.02, 0.2], clouds: [3.0, 0, 0, 0.1], space: [2.6, 0, 0, 0], orbit: [2.4, 0, 0, 0] };
const VIEW = { city: 0.11, country: 0.07, forest: 0.10, water: 0.06, clouds: 0.13, space: 0.03, orbit: 0.04 };

/** Die Stellschrauben, wie TERRA sie haben könnte (Namen, Grenzen und Gewichte angenommen). resHard: Auflösung nur an Schnitten verstellbar */
export function makeKnobs({ resHard = false, only = null } = {}) {
  const K = [
    ['res', 'float', 0.75, 1.75, 0, 1.5, 1.0, !resHard, 'gpu'], ['clouds.steps', 'int', 12, 44, 1, 32, 0.5, true, 'gpu'], ['clouds.light', 'int', 2, 6, 1, 4, 0.15, true, 'gpu'], ['clouds.scale', 'float', 0.22, 0.5, 0.04, 0.34, 0.35, false, 'gpu'],
    ['shadow.rate', 'int', 1, 4, 1, 2, 0.2, true, 'gpu'], ['shadow.size', 'int', 1024, 2048, 512, 2048, 0.3, false, 'mem'], ['ssr.steps', 'int', 0, 32, 4, 16, 0.35, true, 'gpu'], ['ssao', 'bool', 0, 1, 1, 1, 0.3, false, 'gpu'], ['msaa', 'int', 0, 4, 2, 2, 0.3, false, 'mem'],
    ['props', 'float', 0.6, 2, 0, 1.4, 0.35, true, 'cpu'], ['cars', 'int', 8, 90, 1, 64, 0.25, true, 'cpu'], ['people', 'int', 2, 14, 1, 10, 0.25, true, 'cpu'], ['trees', 'float', 0.5, 1.5, 0, 1, 0.35, true, 'gpu'], ['grass', 'float', 0, 1.5, 0, 0.8, 0.25, true, 'gpu'],
  ].filter((k) => !only || only.includes(k[0])).map(([id, type, min, max, step, def, weight, smooth, cost]) => ({ id, kind: 'render', type, min, max, step: step || undefined, def, value: def, weight, smooth, cost }));
  const by = new Map(K.map((k) => [k.id, k]));
  return { list: () => K.map((k) => ({ ...k })), get: (id) => by.get(id)?.value, set(id, v) { const k = by.get(id); if (!k) return; if (!(v >= k.min - 1e-9 && v <= k.max + 1e-9)) this.outside = (this.outside || 0) + 1; k.value = v; this.rev = (this.rev || 0) + 1; }, rev: 0, outside: 0, K };
}
const DEF = { res: 1.5, 'clouds.steps': 32, 'clouds.light': 4, 'clouds.scale': 0.34, 'shadow.rate': 2, 'shadow.size': 2048, 'ssr.steps': 16, ssao: 1, msaa: 2, props: 1.4, cars: 64, people: 10, trees: 1, grass: 0.8 };
const val = (kn, id) => kn.get(id) ?? DEF[id];

/** Wahre Kosten eines Bildes in ms (ohne Schwankung): [Grafik, Prozessor] */
export function truth(kn, scene, dev) {
  const g = GPU[scene], c = CPU[scene], px = (val(kn, 'res') / 1.5) ** 2, r = (id) => val(kn, id) / DEF[id];
  const pixel = g[1] + g[2] * (val(kn, 'clouds.scale') / 0.34) ** 2 * r('clouds.steps') * (0.55 + 0.45 * r('clouds.light')) + g[3] * r('ssr.steps') + g[4] * val(kn, 'ssao') + g[5] * r('msaa') + g[6];
  const rest = g[0] + g[7] * (0.35 + 0.65 * r('shadow.rate')) * (0.5 + 0.5 * r('shadow.size') ** 2) + g[8] * r('trees') ** 1.2 + g[9] * r('grass') + g[10] * r('props');
  return [(px * pixel + rest) * dev.gpu, (c[0] + c[1] * val(kn, 'cars') + c[2] * val(kn, 'people') + c[3] * r('props')) * dev.cpu];
}
/** Qualität 0…1 nach den Gewichten (erste Hälfte einer Spanne zählt mehr, wie in steer.js) */
export function quality(kn) { let q = 0, s = 0; for (const k of kn.K) { const u = (k.value - k.min) / (k.max - k.min); q += k.weight * (1.35 * u - 0.35 * u * u); s += k.weight; } return q / s; }

/**
 * Geräte. gpu: ms je Bild in der Stadt bei Vorgabe (kühl) · cpu: Faktor zum iPhone 13 · T: Bildtakt · B: Bilder in Arbeit
 * (1: harter Takt, 2: gepuffert) · tau/hot/slow: Wärmeträgheit, Schwelle, kleinster Takt der Grafikeinheit
 */
export const DEVICES = {
  'iPhone 13': { gpu: 13.8, cpu: 1, T: 1000 / 60, B: 2, tau: 210, hot: 0.62, slow: 0.64, round: 1, gc: 26 },
  'iPhone 13, harter Takt': { gpu: 11.2, cpu: 1, T: 1000 / 60, B: 1, tau: 210, hot: 0.62, slow: 0.64, round: 1, gc: 26 },
  'iPhone 13, Stromsparen': { gpu: 18.5, cpu: 1.5, T: 1000 / 30, B: 2, tau: 260, hot: 0.8, slow: 0.7, round: 1, gc: 26 },
  'Schwaches Android': { gpu: 29, cpu: 2.3, T: 1000 / 60, B: 2, tau: 150, hot: 0.58, slow: 0.6, round: 0, gc: 11 },
  'Tablet 120 Hz': { gpu: 7.6, cpu: 0.85, T: 1000 / 120, B: 2, tau: 520, hot: 0.95, slow: 0.8, round: 0, gc: 30 },
  'Prozessor am Limit': { gpu: 7.5, cpu: 1.85, T: 1000 / 60, B: 2, tau: 240, hot: 0.8, slow: 0.75, round: 0, gc: 18 },
  'Starker Rechner': { gpu: 3.4, cpu: 0.7, T: 1000 / 60, B: 2, tau: 900, hot: 2, slow: 1, round: 0, gc: 40 },
};

/** Drehbuch einer Sitzung: wer wann wo ist. Gleiche Startzahl, gleiches Drehbuch für jeden Regler. */
function script(r, minutes, scenes) {
  const S = []; let t = 0, sc = 'orbit'; const end = minutes * 60;
  while (t < end) { const d = sc === 'orbit' && !t ? 6 + 8 * r() : 25 + 95 * r(), cut = !t || r() < 0.55; S.push({ t, d, scene: sc, cut, load: cut ? 2 + 7 * r() : r() * 3, night: r() < 0.35 ? 1 : 0 }); t += d; sc = scenes ? scenes[Math.floor(r() * scenes.length)] : SCENES[Math.floor(r() * (r() < 0.8 ? 5 : 7))]; }
  return S;
}

/**
 * Eine Sitzung. ctl: { frame(f), every? } – frame bekommt dasselbe Objekt wie in der App.
 * @param {object} o { dev, seed, minutes, knobs, ctl, scenes?, force?(t) → Kostenfaktor von außen, toggles?: [{t, T, gpu}], alwaysLoading?, warm? }
 */
export function simulate({ dev, seed, minutes = 6, knobs, ctl, scenes = null, force = null, toggles = null, alwaysLoading = false, warm = 0, trace = null }) {
  const r = rng(seed), S = script(r, minutes, scenes), w = Array.from({ length: 6 }, (_, k) => [[0.75, 0.7, 0.55, 0.45, 0.35, 0.25][k], 6.283 / ([53, 23, 12, 6.7, 3.4, 1.7][k] * (0.8 + 0.4 * r())), 6.283 * r()]), tour = r() < 0.6;
  const events = (rate, lo, hi) => { const L = []; let t = 0; while (t < minutes * 60) { t += -Math.log(1 - r()) * rate; L.push([t, lo + (hi - lo) * r()]); } return L; };
  const gc = events(dev.gc, 9, 40), menu = events(170, 4, 12), hide = events(420, 8, 90), stream = events(alwaysLoading ? 1e9 : 38, 0.6, 5), calmSwitch = events(tour ? 60 : 16, 0, 1);
  let T = dev.T, gpuF = 1, ig = 0, im = 0, ih = 0, is = 0, ic = 0, seg = 0, calm = true, busyCalm = 0, t = 0, last = 0, gpuDone = [0, 0], heat = warm, f = 1, k = 0, tick = 0, rev = -1, cost = [0, 0], cs = '', menuEnd = -1, loadEnd = 0, tog = 0, clock = 0;
  const st = { q: 0, n: 0, late: 0, at60: 0, at30: 0, ms: 0, heat: 0, worst: 0, run: 0, trace: [], even: 0, w: 0, wa: 0, wb: 0 }, F = {}; let settle = 0.4;
  while (t < minutes * 60) {
    while (seg + 1 < S.length && t >= S[seg + 1].t) { seg++; if (S[seg].load) loadEnd = Math.max(loadEnd, t + S[seg].load); }
    const s = S[seg], into = t - s.t;
    if (toggles && tog < toggles.length && t >= toggles[tog].t) { T = toggles[tog].T; gpuF = toggles[tog].gpu || 1; tog++; }
    while (ig < gc.length - 1 && gc[ig][0] < last) ig++; while (im < menu.length - 1 && menu[im][0] < t) { menuEnd = menu[im][0] + menu[im][1]; im++; } while (is < stream.length - 1 && stream[is][0] < t) { loadEnd = Math.max(loadEnd, stream[is][0] + stream[is][1]); is++; } while (ic < calmSwitch.length - 1 && calmSwitch[ic][0] < t) { ic++; if (tour) { busyCalm = r() < 0.12 ? t + 4 : busyCalm; } else calm = !calm; }
    const cut = (s.cut && into < 1.8) || t < menuEnd, loading = alwaysLoading || t < loadEnd || (s.cut && into < s.load), isCalm = tour ? t >= busyCalm : calm;
    let hidden = 0; if (ih < hide.length && hide[ih][0] < t) { hidden = hide[ih][1]; ih++; }
    if (knobs.rev !== rev || cs !== s.scene) { rev = knobs.rev; cs = s.scene; cost = truth(knobs, cs, dev); }
    let v = 0; for (const q of w) v += q[0] * Math.sin(t * q[1] + q[2]);
    const jitter = 1 + (r() - 0.5) * 0.05, load = Math.exp(v * VIEW[cs]) * jitter * (s.night && cs === 'city' ? 1.07 : 1) * (force ? force(t) : 1) * gpuF;
    let cpu = cost[1] * (0.96 + 0.1 * r()); const gpu = (cost[0] * load) / f;
    if (loading && r() < 0.11) cpu += (6 + 26 * r()) * dev.cpu; if (gc[ig] && gc[ig][0] > last && gc[ig][0] <= t) cpu += gc[ig][1] * dev.cpu;
    // Hauptfaden → Grafik; ein neues Bild beginnt erst am nächsten Takt und wenn höchstens B Bilder in Arbeit sind
    const start = t * 1000 + cpu, begin = Math.max(start, gpuDone[1]), done = begin + gpu, gate = dev.B === 1 ? done : gpuDone[1]; gpuDone = [gpuDone[1], done];
    const every = Math.max(1, ctl.every || 1), next = Math.max(tick + every, Math.ceil(Math.max(start, gate) / T - 1e-6 + (clock ? 0 : 0))); let nt = (next * T) / 1000;
    if (toggles) { nt = t + Math.max(every, Math.ceil((Math.max(start, gate) - t * 1000) / T - 1e-6)) * (T / 1000); }
    const dt = nt - t; tick = next; if (hidden) { nt += hidden; tick = Math.ceil((nt * 1000) / T); gpuDone = [0, 0]; }
    // Wärme: Arbeit der Grafik (mit dem Quadrat des Takts) und ein wenig Prozessor
    const busy = Math.min(1, gpu / (dt * 1000)), P = busy * (0.3 + 0.7 * f * f) + 0.2 * Math.min(1, cpu / (dt * 1000)); heat += ((P - heat) * dt) / dev.tau; if (hidden) heat *= Math.exp(-hidden / dev.tau);
    if (heat > dev.hot) f = Math.max(dev.slow, f - 0.010 * dt); else if (heat < dev.hot - 0.08) f = Math.min(1, f + 0.007 * dt);
    let ms = (nt - t) * 1000; if (dev.round) ms = Math.round(nt * 1000) - Math.round(t * 1000);
    F.ms = ms; F.dt = Math.min(0.1, ms / 1000); F.scene = s.scene; F.night = s.night; F.speed = isCalm ? 2 : 14; F.moving = !isCalm; F.loading = loading; F.visible = !hidden; F.cut = cut; F.calm = isCalm;
    if (cut || loading || hidden) settle = 0.45; else settle -= dt;
    if (!cut && !loading && !hidden && settle < 0) { const q = quality(knobs); st.q += q; st.n++; const a = ms <= T * 1.5 || ms <= 1000 / 60 + T * 0.5, b = Math.abs(ms - 1000 / 30) < T * 0.5 + 1; if (a) st.at60++; if (b) st.at30++; if (!a) { st.run++; st.worst = Math.max(st.worst, st.run); } else st.run = 0; st.heat += f < 0.93 ? 1 : 0; st.w++; st.wa += a ? 1 : 0; st.wb += b ? 1 : 0; if (st.w >= 180) { st.even += Math.max(st.wa, st.wb); st.w = st.wa = st.wb = 0; } }
    if (trace && t - (trace.t || 0) > trace.step) { trace.t = t; st.trace.push([t, quality(knobs), f, st.n ? st.at60 / st.n : 1, s.scene]); }
    ctl.frame(F); last = t; t = nt; k++;
  }
  const n = Math.max(1, st.n); st.even += Math.max(st.wa, st.wb);
  // Im Takt heißt: gleichmäßig 60 oder gleichmäßig 30, gewertet je Fenster von rund drei Sekunden. Halb und halb ist unruhig.
  return { q: st.q / n, inTime: st.even / n, at60: st.at60 / n, at30: st.at30 / n, n, hot: st.heat / n, worst: st.worst, trace: st.trace };
}

/** Der heutige Regler (core/quality.js) an der Schraube „res“, alles andere bleibt auf Vorgabe */
export function governorCtl(knobs, Governor) { globalThis.devicePixelRatio = 3; const g = new Governor({ pixelRatio: 1.5, minPixelRatio: 0.75 }); return { frame(f) { const n = g.sample(f.ms); if (n !== null) knobs.set('res', n); } }; }
export const fixedCtl = () => ({ frame() {} });
/** Punkte wie auf dem Übungsplatz: Qualität minus Strafe für Bilder außer Takt (ab 3 % sehr teuer) */
export const points = (m) => Math.max(-120, 100 * m.q - 300 * (1 - m.inTime) - 1500 * Math.max(0, 0.97 - m.inTime));
