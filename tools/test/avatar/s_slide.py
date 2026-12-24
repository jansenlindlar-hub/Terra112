# Rutschen die Füße? Die Figur geht/läuft mit festem Tempo; gemessen wird, wie schnell sich der
# jeweils aufgesetzte Fuß (der tiefere) gegenüber dem Boden bewegt. Ideal: 0 m/s.
from avatar.stage_common import *
FIG = os.environ.get('FIG', 'human-f1')
VIEW = (500, 600); MOBILE = False
URL = stage(fig=FIG, q='medium', mode='idle', cam='side', t=0.5)
MEASURE = """(() => { const S = __stage, a = S.avatar, T = S.THREE, out = {};
  const L = a.figure.bone('Bip01_L_Toe0'), R = a.figure.bone('Bip01_R_Toe0'); const p = new T.Vector3(), q = new T.Vector3();
  for (const v of [0.5, 0.9, 1.3, 1.6, 2.4, 3.2, 4.5, 5.6, 7.0]) {
    const st = { mode: v < 2.1 ? 'walk' : 'run', speed: v }, dt = 1 / 60; let z = 0;
    for (let i = 0; i < 120; i++) { z += v * dt; a.root.position.z = z; a.update(dt, st); }     // einschwingen
    // erst die Bodenhöhe der Zehen bestimmen, dann nur Bilder werten, in denen ein Fuß wirklich aufsteht
    let floor = 9; const rec = [];
    for (let i = 0; i < 360; i++) {
      z += v * dt; a.root.position.z = z; a.update(dt, st); a.root.updateMatrixWorld(true);
      p.setFromMatrixPosition(L.matrixWorld); q.setFromMatrixPosition(R.matrixWorld);
      rec.push([p.y, p.z, q.y, q.z]); floor = Math.min(floor, p.y, q.y);
    }
    let sum = 0, n = 0, worst = 0, minY = floor, maxY = -9;
    for (let i = 1; i < rec.length; i++) for (const o of [0, 2]) {
      maxY = Math.max(maxY, rec[i][o]);
      if (rec[i][o] > floor + 0.022 || rec[i - 1][o] > floor + 0.022) continue;
      const slip = Math.abs(rec[i][o + 1] - rec[i - 1][o + 1]) / dt; sum += slip; n++; worst = Math.max(worst, slip);
    }
    out[v] = { slip: +(sum / Math.max(1, n)).toFixed(2), worst: +worst.toFixed(2), rel: +((sum / Math.max(1, n)) / v).toFixed(2), frames: n, toeMin: +minY.toFixed(3), toeMax: +maxY.toFixed(3) };
  }
  a.root.position.z = 0; return out; })()"""
STEPS = READY + [('js', MEASURE)]
