// Selbsttest beim Start: Rechnet hier alles, wie es soll? Unter zehn Millisekunden, an kleinen künstlichen Aufgaben.
// Fällt er durch, schläft GENESIS; TERRA läuft mit den mitgelieferten Vorfahren und dem alten Regler weiter.
import { makeSig, parse, canon, compile, Machine, toGLSL } from './lang.js';
import { rng } from '../core/math.js';
import { breed, seedMutator } from './vary.js';
import { check } from './lang.js';
import { run, session } from './arena.js';
import { seal, unseal } from './memory.js';

export function selftest(regler, clock = () => performance.now()) {
  const t0 = clock(), fail = (why) => ({ ok: false, why, ms: clock() - t0 });
  try {
    const sig = makeSig({ name: 'probe', in: [{ n: 'a' }, { n: 'b' }], out: [{ n: 'c', lo: -9, hi: 9 }], mem: 1 }), p = canon(parse('c = mix(a, b, 0.25) * 2 + sin(m0)\nm0 = m0 + 0.5', sig)), I = [0.5, -0.5], M1 = [0], M2 = [0], O1 = [0], O2 = [0], f = compile(p), m = new Machine().load(p);
    for (let i = 0; i < 3; i++) { f(I, M1, O1); m.run(I, M2, O2); }
    if (Math.abs(O1[0] - (0.5 + Math.sin(1))) > 1e-9 || Math.abs(O1[0] - O2[0]) > 1e-12) return fail('Rechnung');
    const rnd = rng(3), mut = seedMutator(); let q = p; for (let i = 0; i < 8; i++) { q = breed(rnd, q, mut, { max: 40 }); if (check(q, null, 40)) return fail('Vererbung'); if (!canon(q)) return fail('Normalform'); }
    const g = makeSig({ name: 'g', in: [{ n: 'x', lo: 0 }], out: [{ n: 'y' }] }); if (!toGLSL(canon(parse('y = x * x', g)), 'f').includes('return x * x;')) return fail('GLSL');
    const s = session(12345); s.N = 360; const a = run(regler, s), b = run(regler, s); if (!Number.isFinite(a) || a !== b || a < -100) return fail('Regler');
    const u = unseal(seal({ x: 1 }, 5)); if (u?.seq !== 5 || u.data.x !== 1 || unseal(seal({ x: 1 }).replace('"x"', '"y"'))) return fail('Gedächtnis');
    return { ok: true, ms: clock() - t0 };
  } catch (err) { return fail(String(err?.message || err).slice(0, 80)); }
}
