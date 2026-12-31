// SHA-256 überall. Auf einer gesicherten Seite rechnet der Browser selbst (crypto.subtle). Läuft TERRA vom eigenen Rechner im Heimnetz, fehlt ihm diese Funktion; dann rechnet diese Fassung, mit demselben Ergebnis.
const K = Uint32Array.from('ignb14 vevr0x 1efhl1r 1sugucl fwqq1n oyehgx 14ktxgk 1bh6f2t 1nxv2c8 54x79d a1iy0u nlj16r vu53zo zr8u7y 178u4kn 1hpwol0 1rfhq69 1uiq8hy 4ddvie a034jw cql9bj knpmei ppuspo x0ellm 168ptg2 1ao1pbh 1cu4yx4 1h3c5vr 1j6ibcj 1na4w1z 1vtump 5ldp47 b0p9xh csjfi0 lev56k n3915f s19o44 wut1h7 10058a6 14mt3et 195nsf5 1an4v9n 1hwrcds 1jbzcmb 1m5dhqx 1njk204 1vpsvwl 4jza0g 7459ue 8dto20 awdydo emb54l fug983 lvko5m pf3adr swn01f wcahgu xh3l9r 10ubztg 1326ozs 145ttkq 19ladpn 1gzliif 1j26zua'.split(' '), (x) => parseInt(x, 36)), H0 = Uint32Array.from('tf6v6v 1fzxpj9 grnhiq 19v9bga mhn88v 170gnt8 8qsm97 phqtjt'.split(' '), (x) => parseInt(x, 36));
/** Eigene Rechnung nach FIPS 180-4. b: Uint8Array */
export function sha256(b) {
  const n = b.length, N = ((n + 72) >> 6) << 6, P = new Uint8Array(N), V = new DataView(P.buffer), H = H0.slice(), W = new Uint32Array(64); P.set(b); P[n] = 128; V.setUint32(N - 8, Math.floor(n / 2 ** 29)); V.setUint32(N - 4, (n << 3) >>> 0); const d = (x, r) => (x >>> r) | (x << (32 - r));
  for (let o = 0; o < N; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = V.getUint32(o + 4 * i); for (let i = 16; i < 64; i++) { const p = W[i - 15], q = W[i - 2]; W[i] = (W[i - 16] + (d(p, 7) ^ d(p, 18) ^ (p >>> 3)) + W[i - 7] + (d(q, 17) ^ d(q, 19) ^ (q >>> 10))) | 0; }
    let [a, b2, c, e0, e, f, g, h] = H; for (let i = 0; i < 64; i++) { const t1 = (h + (d(e, 6) ^ d(e, 11) ^ d(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, t2 = ((d(a, 2) ^ d(a, 13) ^ d(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0; h = g; g = f; f = e; e = (e0 + t1) | 0; e0 = c; c = b2; b2 = a; a = (t1 + t2) | 0; }
    H[0] += a; H[1] += b2; H[2] += c; H[3] += e0; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const A = new Uint8Array(32), D = new DataView(A.buffer); H.forEach((h, i) => D.setUint32(4 * i, h)); return A;
}
const bytes = (x) => (typeof x === 'string' ? new TextEncoder().encode(x) : x instanceof Uint8Array ? x : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : new Uint8Array(x));
/** Prüfsumme als Bytes. x: Text, Bytes oder ArrayBuffer */
export const summe = async (x) => { const b = bytes(x), s = globalThis.crypto?.subtle; return s ? new Uint8Array(await s.digest('SHA-256', b)) : sha256(b); };
/** Prüfsumme als 64 Zeichen */
export const summeHex = async (x) => [...(await summe(x))].map((q) => q.toString(16).padStart(2, '0')).join('');
