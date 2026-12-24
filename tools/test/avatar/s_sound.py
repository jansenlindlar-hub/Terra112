# Triebwerksklang ohne Lautsprecher prüfen: Der Klang wird offline gerechnet (OfflineAudioContext) und vermessen –
# Pegel (RMS, Spitze) und Helligkeit (Nulldurchgänge) je Schub. Erwartet: still ohne Schub, lauter und heller mit mehr Schub, nie übersteuert.
from avatar.stage_common import *
VIEW = (400, 300); MOBILE = False
URL = stage(fig='human-f1', q='low', mode='idle', cam='34', t=0.1)
T = """(async () => { const { JetSound } = await import('/app/src/audio/jet.js'); const out = {};
  for (const thrust of [0, 0.15, 0.45, 0.75, 1]) {
    const sr = 44100, ctx = new OfflineAudioContext(1, sr * 3, sr);
    const noise = ctx.createBuffer(1, sr * 2, sr), d = noise.getChannelData(0); let last = 0, seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < d.length; i++) { const w = rnd() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 6 + w * 0.12; }
    const master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    const jet = new JetSound(ctx, master, noise); jet.set(thrust, 0);
    const buf = (await ctx.startRendering()).getChannelData(0);
    let sum = 0, peak = 0, zc = 0; const from = sr * 2;
    for (let i = from; i < buf.length; i++) { sum += buf[i] * buf[i]; peak = Math.max(peak, Math.abs(buf[i])); if (i > from && (buf[i] >= 0) !== (buf[i - 1] >= 0)) zc++; }
    out[thrust] = { rms: +Math.sqrt(sum / (buf.length - from)).toFixed(4), spitze: +peak.toFixed(3), nulldurchgaengeProS: zc };
  }
  return out; })()"""
STEPS = READY + [('js', T)]
