// Bausteine auf dem Gerät: Was ist da, was fehlt, wie viel ist es? Geladen wird nur auf Wunsch, in Stücken, und ein abgebrochener Download geht dort weiter, wo er aufgehört hat.
// Eine neue Fassung gilt erst, wenn jede Datei ganz da ist und ihre Prüfsumme stimmt. Bis dahin arbeitet die alte weiter. Es wird nie etwas hochgeladen.
import { summeHex } from '../kern/pruefsumme.js';
const ORT = new URL('../../packs/', import.meta.url), LAGER = 'terra-pakete-v1', DB = 'terra-pakete', STUECK = 1 << 20;
/** Nur für den Selbsttest: ein nachgebauter Server auf dem Gerät. Damit laufen Abbruch, Beschädigung und knapper Speicher durch genau denselben Code wie echte Downloads */
export const probe = { hole: null, katalog: null, platz: null }; const holt = (u, o) => (probe.hole ? probe.hole(String(u), o || {}) : fetch(u, o));
let offen = null, katalog = null; const laeuft = new Map(), hoert = new Set();
const db = () => (offen ||= new Promise((ja, nein) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { for (const s of ['stand', 'stueck']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); offen = null; }; ja(r.result); }; r.onerror = () => { offen = null; nein(r.error); }; }));
const tu = async (raum, art, f) => { const d = await db(); return new Promise((ja, nein) => { const t = d.transaction(raum, art), r = f(t.objectStore(raum)); t.oncomplete = () => ja(r?.result); t.onerror = t.onabort = () => nein(t.error || Object.assign(new Error('Der Speicher ist voll'), { voll: true })); }); };
const lies = (r, k) => tu(r, 'readonly', (s) => s.get(k)), setze = (r, k, w) => tu(r, 'readwrite', (s) => s.put(w, k)), weg = (r, k) => tu(r, 'readwrite', (s) => s.delete(k));
const adresse = (id, fassung, n) => new URL(`__paket/${id}/${fassung}/${n}`, ORT).href, sage = (id) => { for (const f of hoert) try { f(id); } catch { /* egal */ } };
export const pruefsumme = summeHex;
/** Der Katalog kommt mit der App. Ohne Netz gilt der zuletzt gesehene */
export async function verzeichnis() { if (probe.katalog) return probe.katalog; if (katalog) return katalog; try { const r = await fetch(new URL('katalog.json', ORT), { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); katalog = await r.json(); setze('stand', 'katalog', katalog).catch(() => {}); } catch (e) { katalog = await lies('stand', 'katalog').catch(() => null); if (!katalog) throw new Error('Das Verzeichnis der Bausteine ist nicht erreichbar'); void e; } return katalog; }
/** Bei jeder Änderung: f(id) */
export const horche = (f) => { hoert.add(f); return () => hoert.delete(f); };
const teile = (g) => Math.ceil(g / STUECK);
/** @returns {{ art: 'bereit' | 'laden' | 'laeuft' | 'pause', fehlt: Bytes, gesamt, fassung, alt }} */
export async function stand(id) {
  const p = (await verzeichnis()).pakete[id]; if (!p) throw new Error(`Diesen Baustein gibt es nicht: ${id}`); const a = await lies('stand', `aktiv/${id}`), l = laeuft.get(id); if (a?.fassung === p.fassung && !l) return { art: 'bereit', fehlt: 0, gesamt: p.groesse, fassung: a.fassung, geprueft: a.geprueft };
  let da = 0; const fertig = (await lies('stand', `fertig/${id}/${p.fassung}`)) || {}; for (const [n, g] of p.dateien) { if (fertig[n]) da += g; else if (g > STUECK) { const s = (await lies('stand', `teile/${id}/${p.fassung}/${n}`)) || 0; da += Math.min(g, s * STUECK); } }
  return { art: l ? 'laeuft' : da > 0 ? 'pause' : 'laden', fehlt: p.groesse - da, gesamt: p.groesse, fassung: a?.fassung || null, alt: !!a };
}
/** Alles, was für eine Fähigkeit fehlt, samt Voraussetzungen */
export async function bedarf(ids) { const K = await verzeichnis(), L = [], sammle = (id) => { if (L.includes(id)) return; for (const b of K.pakete[id].braucht || []) sammle(b); L.push(id); }; ids.forEach(sammle); const S = await Promise.all(L.map(stand)); return { ids: L, fehlt: S.reduce((a, s) => a + s.fehlt, 0), laeuft: S.some((s) => s.art === 'laeuft'), pause: S.some((s) => s.art === 'pause'), bereit: S.every((s) => s.art === 'bereit') }; }
export const pause = (id) => laeuft.get(id)?.abort();
async function hole(url, von, bis, signal) { const r = await holt(url, { cache: 'no-store', signal, headers: { Range: `bytes=${von}-${bis}` } }); if (r.status === 206) return { teil: await r.arrayBuffer() }; if (r.ok) return { ganz: await r.arrayBuffer() }; throw new Error(`Der Server antwortet mit ${r.status}`); }
/** Lädt einen Baustein (und was er braucht). melde(da, gesamt). Bricht die Verbindung ab, bleibt das Geladene liegen */
export async function lade(id, { melde = null } = {}) {
  const K = await verzeichnis(), p = K.pakete[id]; for (const b of p.braucht || []) if ((await stand(b)).art !== 'bereit') await lade(b, { melde }); if ((await stand(id)).art === 'bereit') return true; if (laeuft.has(id)) throw new Error('Dieser Baustein lädt schon');
  const halt = new AbortController(); laeuft.set(id, halt); sage(id); try {
    const c = await caches.open(LAGER), kf = `fertig/${id}/${p.fassung}`, fertig = (await lies('stand', kf)) || {}; let da = 0; for (const [n, g] of p.dateien) if (fertig[n]) da += g; const zeig = (x) => melde?.(da + x, p.groesse);
    const platz = probe.platz || (await navigator.storage?.estimate?.().catch(() => null)); if (platz?.quota && platz.quota - platz.usage < (p.groesse - da) * 1.6) throw Object.assign(new Error(`Der Speicher ist knapp: ${Math.ceil(((p.groesse - da) * 1.6) / 1e6)} MB werden gebraucht`), { voll: true });
    for (const [n, g, sha] of p.dateien) {
      if (fertig[n]) continue; const url = new URL(`${id}/${n}`, ORT).href, kt = `teile/${id}/${p.fassung}/${n}`; let b = null;
      for (let versuch = 0; versuch < 2 && !b; versuch++) {
        if (g > STUECK) { let s = (await lies('stand', kt)) || 0; const Z = teile(g); while (s < Z) { const r = await hole(url, s * STUECK, Math.min(g, (s + 1) * STUECK) - 1, halt.signal); if (r.ganz) { b = r.ganz; break; } if (r.teil.byteLength !== Math.min(g, (s + 1) * STUECK) - s * STUECK) throw new Error('Die Verbindung ist abgebrochen'); await setze('stueck', `${kt}/${s}`, r.teil); s++; await setze('stand', kt, s); zeig(Math.min(g, s * STUECK)); } if (!b) { const A = new Uint8Array(g); for (let i = 0; i < Z; i++) { const q = await lies('stueck', `${kt}/${i}`); if (!q) { b = new ArrayBuffer(0); break; } A.set(new Uint8Array(q), i * STUECK); } b ||= A.buffer; } } else { const r = await holt(url, { cache: 'no-store', signal: halt.signal }); if (!r.ok) throw new Error(`Der Server antwortet mit ${r.status}`); b = await r.arrayBuffer(); }
        if (b.byteLength !== g || (await pruefsumme(b)) !== sha) { for (let i = 0; i < teile(g); i++) await weg('stueck', `${kt}/${i}`); await weg('stand', kt); b = null; if (versuch) throw Object.assign(new Error(`${p.name}: Eine Datei ist unterwegs beschädigt worden. Die bisherige Fassung bleibt in Gebrauch.`), { beschaedigt: n }); }
      }
      await c.put(adresse(id, p.fassung, n), new Response(b)); fertig[n] = 1; await setze('stand', kf, fertig); for (let i = 0; i < teile(g); i++) await weg('stueck', `${kt}/${i}`); await weg('stand', kt); da += g; zeig(0);
    }
    if (!(await pruefe(id, p.fassung))) { await weg('stand', kf); throw new Error(`${p.name} ließ sich nach dem Laden nicht lesen`); }
    const alt = await lies('stand', `aktiv/${id}`); await setze('stand', `aktiv/${id}`, { fassung: p.fassung, seit: Date.now(), geprueft: Date.now(), vorher: alt?.fassung !== p.fassung ? alt?.fassung || null : null }); if (alt && alt.fassung !== p.fassung) for (const q of await c.keys()) if (q.url.startsWith(adresse(id, alt.fassung, ''))) await c.delete(q); return true;
  } catch (e) { if (halt.signal.aborted) throw Object.assign(new Error('Pausiert'), { pause: true }); if (e?.name === 'QuotaExceededError') e.voll = true; throw e; } finally { laeuft.delete(id); sage(id); }
}
/** Echter Leseversuch aus dem Speicher des Geräts, jede Datei mit Prüfsumme. Ohne Netz */
export async function pruefe(id, fassung = null) { const p = (await verzeichnis()).pakete[id], f = fassung || (await lies('stand', `aktiv/${id}`))?.fassung; if (!f) return false; const c = await caches.open(LAGER); for (const [n, g, sha] of p.dateien) { const r = await c.match(adresse(id, f, n)); if (!r) return false; const b = await r.arrayBuffer(); if (f === p.fassung && (b.byteLength !== g || (await pruefsumme(b)) !== sha)) return false; } return true; }
/** Inhalt einer Datei aus der geltenden Fassung. Fehlt sie, kommt sie von dort, wo die App liegt (Entwicklung, erster Besuch) */
export async function datei(id, n) { const a = await lies('stand', `aktiv/${id}`).catch(() => null); if (a) { const r = await (await caches.open(LAGER)).match(adresse(id, a.fassung, n)); if (r) return r.arrayBuffer(); } const r = await fetch(new URL(`${id}/${n}`, ORT)); if (!r.ok) throw new Error(`${n} fehlt auf dem Gerät`); return r.arrayBuffer(); }
/** Entfernt einen Baustein wieder. Eigene Figuren und Projekte bleiben */
export async function entferne(id) { pause(id); const c = await caches.open(LAGER); for (const q of await c.keys()) if (q.url.includes(`__paket/${id}/`)) await c.delete(q); const d = await db(); await new Promise((ja, nein) => { const t = d.transaction(['stand', 'stueck'], 'readwrite'); for (const r of ['stand', 'stueck']) { const q = t.objectStore(r).openCursor(); q.onsuccess = () => { const z = q.result; if (!z) return; if (String(z.key).includes(`/${id}`)) z.delete(); z.continue(); }; } t.oncomplete = ja; t.onerror = () => nein(t.error); }); sage(id); }
export const mb = (n) => `${(n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: n < 1e7 ? 1 : 0 })} MB`;
/** Der Satz für die Anzeige */
export async function satz(ids) { const b = await bedarf(ids); return { ...b, text: b.bereit ? 'Bereit, auch offline' : b.laeuft ? 'Wird geladen' : b.pause ? `Pausiert, noch ${mb(b.fehlt)}` : `Noch ${mb(b.fehlt)} laden` }; }

/** Räumt die Spuren eines Bausteins weg (nur für die Probe im Selbsttest gedacht) */
export async function vergiss(id) { const c = await caches.open(LAGER); for (const q of await c.keys()) if (q.url.includes(`/__paket/${id}/`)) await c.delete(q); const d = await db(); await new Promise((ja, nein) => { const t = d.transaction(['stand', 'stueck'], 'readwrite'); for (const s of ['stand', 'stueck']) { const o = t.objectStore(s), r = o.getAllKeys(); r.onsuccess = () => { for (const k of r.result) if (String(k).split('/')[1] === id) o.delete(k); }; } t.oncomplete = () => ja(); t.onerror = () => nein(t.error); }); }
