// „Meine Welt sichern“: alles, was auf diesem Gerät entstanden ist, in einer einzigen Datei – und der Weg zurück.
//
// AUFBAU   Eine Zeile „TERRA-WELT 1“, danach Teil für Teil: Länge des Kopfes (4 Bytes), Kopf (JSON: Art, Name, Länge, Prüfsumme), Inhalt.
//          Die Bände der Bibliothek gehen, wie sie daliegen, einer nach dem anderen; so passt auch eine sehr große hindurch, ohne je
//          ganz im Speicher zu stehen. Der letzte Teil zählt alle anderen: Fehlt hinten etwas, fällt es auf.
// PRÜFUNG  Erst wird die ganze Datei gelesen und geprüft, Prüfsumme für Prüfsumme, ohne irgendetwas anzufassen. Angenommen werden nur
//          bekannte Fächer, und jeder Wert muss die Form haben, die TERRA selbst schreibt. Programme darin sind Text in der Sprache von
//          GENESIS, die ihr Leser prüft (evolve/lang.js); Quelltext der App (src/umbau) wird weder gesichert noch angenommen.
// RÜCKWEG  Bevor sich etwas ändert, legt TERRA den jetzigen Stand beiseite. Dann kommt die Bibliothek dazu (Vorhandenes bleibt), und
//          erst zum Schluss wechselt der Spielstand, in einer einzigen Buchung: Er gilt entweder ganz oder gar nicht.

import { unseal } from '../evolve/memory.js';
import { lies } from './arten.js';
import { entpacke, packe } from './lager.js';

const MAGIE = 'TERRA-WELT ', FASSUNG = 1, GROSS = 64e6, KOPF = 4096, SPALTEN = ['evolve.steuer', 'evolve.welt', 'evolve.hirn'], EINFACH = ['settings', 'journal', 'stats', 'lanterns', 'traces', 'genesis.spiel'], ALLE = [...EINFACH, ...SPALTEN.flatMap((k) => [`${k}.a`, `${k}.b`])];
const wart = (r) => new Promise((ja, nein) => { r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); }), fertig = (t) => new Promise((ja, nein) => { t.oncomplete = () => ja(true); t.onerror = t.onabort = () => nein(t.error || new Error('abgebrochen')); });

/** Prüfsumme über Bytes, 53 Bit */
export function summe(b) { let x = 0xdeadbeef, y = 0x41c6ce57; for (let i = 0; i < b.length; i++) { const c = b[i]; x = Math.imul(x ^ c, 2654435761); y = Math.imul(y ^ c, 1597334677); } x = Math.imul(x ^ (x >>> 16), 2246822507) ^ Math.imul(y ^ (y >>> 13), 3266489909); y = Math.imul(y ^ (y >>> 16), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909); return (4294967296 * (2097151 & y) + (x >>> 0)).toString(36); }

// ─────────────────────────────────────────────────────────────── Was in den Fächern stehen darf ──

const endlich = (x, a, b) => typeof x === 'number' && x >= a && x <= b, text = (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), ort = (x) => x && typeof x === 'object' && typeof x.id === 'string' && x.id.length < 40 && endlich(x.lat, -90, 90) && endlich(x.lon, -540, 540);
/** Einfache Werte, höchstens drei Ebenen tief */
function schlicht(x, tief = 3) { if (typeof x === 'boolean' || x === null) return x; if (typeof x === 'number') return Number.isFinite(x) ? x : undefined; if (typeof x === 'string') return x.slice(0, 200); if (!tief || typeof x !== 'object') return undefined; if (Array.isArray(x)) return x.slice(0, 200).map((v) => schlicht(v, tief - 1)).filter((v) => v !== undefined); return Object.fromEntries(Object.entries(x).slice(0, 300).filter(([k]) => /^[\w.:-]{1,40}$/.test(k)).map(([k, v]) => [k, schlicht(v, tief - 1)]).filter((v) => v[1] !== undefined)); }
/** Je Fach: gibt den gesäuberten Wert zurück oder null, wenn er nicht zu gebrauchen ist */
const FAECHER = {
  settings: (v) => { if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const { quality, ...r } = schlicht(v); void quality; return r; },            // wie schön dieses Gerät zeichnen kann, weiß nur dieses Gerät
  journal: (v) => (Array.isArray(v) ? v.slice(0, 50000).filter(ort).map((x) => ({ id: x.id, lat: x.lat, lon: x.lon, name: x.name ? text(x.name, 120) : null, detail: text(x.detail, 200), first: Number(x.first) || 0, last: Number(x.last) || 0, count: Number(x.count) || 1, meters: Number(x.meters) || 0, named: !!x.named })) : null),
  stats: (v) => (v && endlich(v.walk, 0, 1e12) && endlich(v.glide, 0, 1e12) ? { ...schlicht(v, 1) } : null), lanterns: (v) => (Array.isArray(v) ? v.slice(0, 50000).filter(ort).map((x) => ({ id: x.id, lat: x.lat, lon: x.lon, note: text(x.note, 90), at: Number(x.at) || 0 })) : null),
  traces: (v) => (Array.isArray(v) && v.length < 4e6 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? v : null), 'genesis.spiel': (v) => (v && v.v === 1 ? v : null), ...Object.fromEntries(SPALTEN.map((k) => [k, (v) => (typeof v === 'string' && unseal(v) ? v : null)])),
};

// ───────────────────────────────────────────────────────────────────────────── Sichern ──

const kvDB = (idb) => new Promise((ja, nein) => { if (!idb) { nein(new Error('kein Speicher')); return; } const r = idb.open('terra', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ja(r.result); r.onerror = r.onblocked = () => nein(r.error || new Error('blockiert')); setTimeout(() => nein(new Error('Zeit um')), 6000)?.unref?.(); });
async function kvLies(idb) { const d = await kvDB(idb); try { const s = d.transaction('kv', 'readonly').objectStore('kv'), W = await Promise.all(ALLE.map((k) => wart(s.get(k)))), o = {}; ALLE.forEach((k, i) => { if (W[i] !== undefined) o[k] = W[i]; }); return o; } finally { d.close(); } }
/** Alles auf einmal: Es gilt danach entweder ganz das Neue oder ganz das Alte */
async function kvSetze(idb, neu, weg = []) { const d = await kvDB(idb); try { const t = d.transaction(['kv'], 'readwrite'), s = t.objectStore('kv'); for (const k of weg) s.delete(k); for (const [k, v] of Object.entries(neu)) s.put(v, k); await fertig(t); } finally { d.close(); } }

const bytes = (x) => (typeof x === 'string' ? new TextEncoder().encode(x) : x), laenge = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
/**
 * Packt alles in eine Datei. kopf: { name: Name der Welt, epoche }, weit(0…1)
 * @returns {Promise<{ datei: Blob, bericht: object }>}
 */
export async function sichere(lager, { idb, kopf = {}, weit = () => {} } = {}) {
  const S = await lager.schnitt(); let kv = {}; try { kv = await kvLies(idb); } catch { /* ohne dauerhaften Speicher gibt es nur die Bibliothek */ } let teile = [`${MAGIE}${FASSUNG}\n`], offen = 0, zahl = 0, quer = '', datei = null; const los = () => { datei = new Blob(datei ? [datei, ...teile] : teile); teile = []; offen = 0; };
  const dazu = (k, n, x) => { x = bytes(x); const p = summe(x), h = bytes(JSON.stringify({ k, n, z: x.length, p })); teile.push(laenge(h.length), h, x); offen += x.length; zahl++; quer = summe(bytes(quer + p)); if (offen > 12e6) los(); };
  dazu('kopf', '', JSON.stringify({ terra: 12, v: FASSUNG, t: Date.now(), name: text(kopf.name, 40), epoche: Number(kopf.epoche) || 0, arten: S.arten })); for (const k of EINFACH) if (kv[k] !== undefined) dazu('kv', k, await packe(JSON.stringify(kv[k]))); for (const k of SPALTEN) { const b = [`${k}.a`, `${k}.b`].map((q) => ({ x: kv[q], u: unseal(kv[q]) })).filter((q) => q.u).sort((p, q) => q.u.seq - p.u.seq)[0]; if (b) dazu('kv', k, await packe(JSON.stringify(b.x))); }
  for (const k of ['orte', 'sonst', 'herzen', 'eingang']) dazu(k, k, S[k]); let i = 0; for (const [n, a] of S.baende) { const x = await lager.roh(n); if (x) dazu('band', `${a}/${n}`, x); weit(++i / (S.baende.length + 1)); }
  dazu('ende', '', JSON.stringify({ zahl, quer })); los(); weit(1); return { datei, bericht: { bytes: datei.size, arten: S.arten } };
}

// ───────────────────────────────────────────────────────────────────────────── Prüfen ──

/** Liest eine Datei ganz durch, ohne etwas zu verändern. @returns {Promise<{ bericht: { ok, grund, … }, kv: object, teile: object[] }>} grund: 'fremd', 'neuer', 'kaputt' */
export async function pruefeDatei(datei, { weit = () => {} } = {}) {
  const nein = (grund) => ({ bericht: { ok: false, grund }, kv: {}, teile: [] }); try {
    if (!datei || typeof datei.slice !== 'function' || datei.size < 40) return nein('fremd'); const stueck = async (a, b) => new Uint8Array(await datei.slice(a, b).arrayBuffer()), auf = new TextDecoder().decode(await stueck(0, 24)), m = /^TERRA-WELT (\d{1,4})\n/.exec(auf); if (!m) return nein('fremd'); if (Number(m[1]) > FASSUNG) return nein('neuer');
    let at = m[0].length, quer = '', kopf = null, zahl = 0; const teile = [], kv = {}; for (;;) {
      if (at + 4 > datei.size) return nein('kaputt'); const l = new DataView((await stueck(at, at + 4)).buffer).getUint32(0, true); at += 4; if (l < 2 || l > KOPF || at + l > datei.size) return nein('kaputt'); const h = lies(new TextDecoder().decode(await stueck(at, at + l))); at += l; if (!h || typeof h !== 'object' || typeof h.k !== 'string' || !Number.isInteger(h.z) || h.z < 0 || h.z > GROSS || at + h.z > datei.size) return nein('kaputt'); const x = await stueck(at, at + h.z), a = at; at += h.z; if (summe(x) !== h.p) return nein('kaputt');
      if (h.k === 'ende') { const e = lies(new TextDecoder().decode(x)); if (e?.zahl !== zahl || e.quer !== quer || at !== datei.size) return nein('kaputt'); break; } zahl++; quer = summe(bytes(quer + h.p)); weit(at / datei.size);
      if (h.k === 'kopf') { kopf = lies(new TextDecoder().decode(x)); if (!kopf || typeof kopf !== 'object') return nein('kaputt'); if (Number(kopf.v) > FASSUNG) return nein('neuer'); } else if (h.k === 'kv') { if (!Object.hasOwn(FAECHER, h.n)) continue; const t = await entpacke(x), v = t === null ? undefined : lies(t), w = v === undefined ? null : FAECHER[h.n](v); if (w === null) return nein('kaputt'); kv[h.n] = w; } else if (['band', 'eingang', 'herzen', 'sonst', 'orte'].includes(h.k)) teile.push({ k: h.k, a, z: h.z });
    } if (!kopf) return nein('kaputt'); weit(1); const A = kopf.arten && typeof kopf.arten === 'object' ? kopf.arten : {}; return { bericht: { ok: true, grund: '', bytes: datei.size, t: Number(kopf.t) || 0, name: text(kopf.name, 40).replace(/[<>&]/g, ''), epoche: Number(kopf.epoche) || 0, arten: Object.fromEntries(Object.entries(A).slice(0, 40).filter(([k, v]) => /^[a-z]{2,12}$/.test(k) && Number.isFinite(v))), orte: kv.journal?.length || 0, lichter: kv.lanterns?.length || 0, spiel: !!kv['genesis.spiel'], welt: !!kv['evolve.welt'] }, kv, teile };
  } catch { return nein('kaputt'); }
}

// ─────────────────────────────────────────────────────────────────── Wiederherstellen und zurück ──

/** @returns {Promise<{ ok: boolean, grund?: string, neu?: number }>} Bei ok: false ist alles, wie es war. Danach muss die Seite neu laden */
export async function stelleWieder(lager, datei, { idb, weit = () => {} } = {}) {
  const P = await pruefeDatei(datei, { weit: (x) => weit(x * 0.25) }); if (!P.bericht.ok) return { ok: false, grund: P.bericht.grund }; await lager.open(); if (!lager.db) return { ok: false, grund: 'speicher' }; const marke = Date.now(); let jetzt; try { jetzt = await kvLies(idb); } catch { return { ok: false, grund: 'speicher' }; }
  const { baende, eingang, ...S } = await lager.schnitt(); void baende; void eingang; if (!(await lager.sonst('davor', { v: 1, t: marke, kv: await packe(JSON.stringify(jetzt)), schnitt: S }))) return { ok: false, grund: 'voll' };
  const zurueckAufAnfang = async (grund) => { await lager.wieder(marke); await lager.setze(S); await lager.sonst('davor', null); return { ok: false, grund }; }; let neu = 0; try {
    for (const [i, q] of P.teile.entries()) { const n = await lager.hinein(q.k, new Uint8Array(await datei.slice(q.a, q.a + q.z).arrayBuffer()), marke); if (n < 0) return await zurueckAufAnfang('kaputt'); if (q.k === 'band' || q.k === 'eingang') neu += n; weit(0.25 + (0.7 * (i + 1)) / P.teile.length); } await lager.ordne();
    const setz = {}, weg = []; for (const [k, v] of Object.entries(P.kv)) if (SPALTEN.includes(k)) { setz[`${k}.a`] = v; weg.push(`${k}.b`); } else if (k === 'settings') { const a = jetzt.settings || {}; setz[k] = { ...a }; for (const [n, w] of Object.entries(v)) if (a[n] === undefined || a[n] === null || typeof a[n] === typeof w) setz[k][n] = w; } else setz[k] = v; await kvSetze(idb, setz, weg);
  } catch (e) { return zurueckAufAnfang(/Quota/i.test(`${e?.name} ${e?.message}`) ? 'voll' : 'speicher'); } weit(1); return { ok: true, neu };
}
/** Gibt es einen Stand vor der letzten Wiederherstellung? */
export async function davor(lager) { const d = await lager.sonst('davor'); return d?.v === 1 ? { t: d.t } : null; }
/** Zurück zum Stand vor der letzten Wiederherstellung. Danach muss die Seite neu laden */
export async function zurueck(lager, { idb } = {}) { const d = await lager.sonst('davor'); if (d?.v !== 1) return { ok: false, grund: 'fehlt' }; const kv = lies((await entpacke(d.kv)) || ''); if (!kv || typeof kv !== 'object') return { ok: false, grund: 'kaputt' }; try { await kvSetze(idb, kv, ALLE.filter((k) => !(k in kv))); } catch { return { ok: false, grund: 'speicher' }; } await lager.wieder(d.t); await lager.setze(d.schnitt); await lager.sonst('davor', null); return { ok: true }; }
