// Eigene Figuren in TERRA: Verzeichnis, Vorlage für die Welt und den Film, Speichern, Export und Wiederherstellung.
// Gespeichert wird je Figur eine kleine Beschreibung und ein Gesichtsbild (rund 0,1 bis 0,3 MB). Netz, Haar, Kleidung und Augen entstehen daraus jedes Mal neu, mit derselben Fassung der Grundfigur.
import * as THREE from '../../vendor/three.min.js';
import { FIGURES } from '../avatar/figures.js';
import { vergissFigur } from '../avatar/human.js';
import { verzeichnis } from '../pakete/pakete.js';
import { entpacke, istGepackt, packe } from './packen.js';
import { frei, rechne } from './rechnen.js';
import { istGepacktesBild } from './astc.js';
import { gepackteTextur, leseGepackt, packung } from '../library/gepackt.js';
import * as L from './speicher.js';
import { summeHex } from '../kern/pruefsumme.js';
/** BAUART steigt, wenn sich die Regeln zum Bauen ändern: Fertige Netze werden dann neu gerechnet, die Beschreibung bleibt */
export const FASSUNG = 1, BAUART = 9; let bereit = null; const hoert = new Set();
export const horche = (f) => { hoert.add(f); return () => hoert.delete(f); };
const melde = () => { for (const f of hoert) try { f(); } catch { /* egal */ } };
const eintrag = (f) => ({ id: f.id, eigen: true, sex: (f.b.form?.gross?.geschlecht ?? 0) >= 0 ? 'm' : 'f', motion: (f.b.form?.gross?.geschlecht ?? 0) >= 0 ? 'motion-m' : 'motion-f', name: f.name, lead: 12, crowd: false, stand: f.geaendert });
function rein(f) { const e = eintrag(f), i = FIGURES.findIndex((x) => x.id === f.id); if (i < 0) FIGURES.push(e); else FIGURES[i] = e; }
/** Liest einmal, welche eigenen Figuren es gibt. Scheitert der Speicher, geht TERRA ohne sie weiter */
export const geladen = () => (bereit ||= L.alle().then((A) => { A.forEach(rein); melde(); return A; }).catch((e) => { console.info('[figur]', e?.message || e); return []; }));
export const liste = async () => { await geladen(); return (await L.alle()).sort((a, b) => b.geaendert - a.geaendert); };
export const lies = (id) => L.lies(id);
/** Sichert eine Figur. Die bisherige Fassung bleibt als „vorher“ einmal erhalten */
export async function sichere(f) { const alt = await L.lies(f.id).catch(() => null), K = await verzeichnis().catch(() => null), n = { ...f, fassung: FASSUNG, grundfigur: { fassung: K?.pakete.figur.fassung || '1', pruefsumme: K?.pakete.figur.dateien.find((d) => d[0] === 'grund.bin')?.[2] || null }, angelegt: f.angelegt || Date.now(), geaendert: Date.now(), vorher: alt ? { b: alt.b, geaendert: alt.geaendert } : null }; await L.schreibe(n.id, n); await L.loesche(n.id, 'gebaut').catch(() => {}); await geladen(); rein(n); vergissFigur(n.id); melde(); return n; }
export async function entferne(id) { await L.loesche(id); await L.loesche(id, 'gebaut').catch(() => {}); const i = FIGURES.findIndex((x) => x.id === id); if (i >= 0) FIGURES.splice(i, 1); vergissFigur(id); melde(); }
/** Aus der Kennung folgt immer dieselbe Stimme, solange niemand eine andere wählt */
export const stimmzahl = (f) => f.stimme ?? [...String(f.id)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7) % 100000;
/** Fertig gebautes Netz samt Bildern. Einmal gerechnet, danach aus dem Speicher des Geräts */
export async function gebaut(f, groesse = 1024, { altGeht = false } = {}) { const packen = packung(), k = `${f.geaendert}/${groesse}/${BAUART}${packen ? 'a' : ''}`, alt = await L.lies(f.id, 'gebaut').catch(() => null), wie = new RegExp(`^${f.geaendert}/${groesse}/\\d+${packen ? 'a' : ''}$`); if (alt?.k === k || (altGeht && wie.test(alt?.k || ''))) { try { return istGepackt(alt.glb) ? { ...alt, glb: await entpacke(alt.glb) } : alt; } catch (e) { console.info('[figur] gepacktes Netz unlesbar, wird neu gerechnet', e?.message || e); } } const r = await rechne('baue', { b: f.b, gesicht: f.gesicht, stoff: f.stoff || null, groesse, packen }).finally(() => { if (f.stoff) frei(); }), n = { k, glb: r.glb, bilder: r.bilder, hoehe: r.hoehe, dreiecke: r.dreiecke, ms: r.ms }; const klein = await packe(n.glb).catch(() => n.glb); /* rund ein Vierzehntel des Platzes, Abweichung höchstens zwei Hundertstel Millimeter */ await L.schreibe(f.id, { ...n, glb: klein }, 'gebaut').catch(() => { /* kein Platz: beim nächsten Mal wird neu gerechnet */ }); return n; }
async function textur(bytes, { srgb, anisotropy = 4, max = 0 } = {}) { if (istGepacktesBild(bytes)) { const q = leseGepackt(bytes.byteOffset || bytes.length !== bytes.buffer.byteLength ? bytes.slice().buffer : bytes.buffer)[0]; while (max && q.kante > max) { q.d = q.d.subarray(Math.ceil(q.kante / 4) * Math.ceil(q.hoch / 4) * 16); q.kante >>= 1; q.hoch >>= 1; q.stufen--; } const t = gepackteTextur(q, { srgb, repeat: false, anisotropy }); t.onUpdate = () => { /* liegt jetzt auf der Grafikkarte; die Kopie hier wären je Figur über zehn MB */ for (const m of t.mipmaps) m.data = null; t.onUpdate = null; }; return t; } let im = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })); if (max && im.width > max) { const k = await createImageBitmap(im, { resizeWidth: max, resizeHeight: max, resizeQuality: 'high' }); im.close(); im = k; } const t = new THREE.Texture(im); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = anisotropy; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
/** Für avatar/human.js: Netz und Bilder dieser Figur */
export async function vorlage(id) { await geladen(); const f = await L.lies(id); if (!f) return null; const g = await gebaut(f, 1024, { altGeht: true }), da = new Map(), namen = new Set(Object.keys(g.bilder)), bytes = g.glb.byteOffset || g.glb.length !== g.glb.buffer.byteLength ? g.glb.slice().buffer : g.glb.buffer; let B = g.bilder, uhr = 0;
  // Die Bilder liegen danach auf der Grafikkarte und im Speicher des Geräts. Hier bleiben sie nur kurz, sonst trüge jede Figur ihr Gepäck doppelt
  const hol = async () => { clearTimeout(uhr); B ||= (await gebaut(await L.lies(id), 1024, { altGeht: true })).bilder; clearTimeout(uhr); uhr = setTimeout(() => { B = null; }, 15000); return B; }; uhr = setTimeout(() => { B = null; }, 30000);
  return { bytes, eigen: true, bild: (slot, o) => { const s = slot.replace(/-s$/, ''), k = `${s}/${o.max || 0}`; if (!namen.has(s)) return Promise.resolve(null); if (!da.has(k)) da.set(k, hol().then((A) => textur(A[s], { ...o, max: !slot.endsWith('-s') ? o.max : s === 'body-color' ? 1024 : 512 }))); return da.get(k); } }; }
/* ── Hinaus und wieder herein ─────────────────────────────────── */
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, vonB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const summe = summeHex;
/** Eine Figur zum Weiterbearbeiten: Beschreibung und Gesichtsbild, ohne Originalfoto und ohne Stimmaufnahmen */
export async function alsPaket(ids) { const F = []; for (const id of ids) { const f = await L.lies(id); if (f) F.push({ id: f.id, name: f.name, b: f.b, gesicht: f.gesicht ? b64(f.gesicht) : null, stoff: f.stoff ? b64(f.stoff) : null, vorschau: f.vorschau ? b64(f.vorschau) : null, grundfigur: f.grundfigur, herkunft: f.herkunft, angelegt: f.angelegt, geaendert: f.geaendert, fassung: f.fassung }); } const inhalt = JSON.stringify(F); return JSON.stringify({ art: 'terra-figuren', fassung: FASSUNG, erstellt: new Date().toISOString(), hinweis: 'Eigene Figuren aus TERRA. Originalfotos und Stimmaufnahmen sind nicht enthalten.', pruefsumme: await summe(inhalt), inhalt }); }
/** Prüft erst alles und ändert dann. Gibt es die Figur schon in einer anderen Fassung, bleiben beide erhalten */
export async function ausPaket(text) {
  let P; try { P = JSON.parse(text); } catch { throw new Error('Diese Datei ist keine TERRA-Figur oder sie ist beschädigt'); } if (P?.art !== 'terra-figuren' || typeof P.inhalt !== 'string') throw new Error('Diese Datei enthält keine TERRA-Figuren'); if (P.fassung > FASSUNG) throw new Error('Diese Datei stammt aus einer neueren TERRA-Fassung. Bitte zuerst TERRA erneuern'); if ((await summe(P.inhalt)) !== P.pruefsumme) throw new Error('Die Datei ist beschädigt. Nichts wurde verändert');
  const F = JSON.parse(P.inhalt), neu = []; if (!Array.isArray(F) || F.length > 500) throw new Error('Diese Datei enthält keine TERRA-Figuren'); for (const f of F) { if (!/^ich-[a-z0-9]{1,24}$/.test(f.id || '') || typeof f.b !== 'object' || !f.b?.form) throw new Error('Eine Figur in der Datei ist unvollständig. Nichts wurde verändert'); neu.push({ ...f, name: String(f.name || 'Figur').slice(0, 40), gesicht: f.gesicht ? vonB64(f.gesicht) : null, stoff: f.stoff ? vonB64(f.stoff) : null, vorschau: f.vorschau ? vonB64(f.vorschau) : null }); } let n = 0, doppelt = 0;
  for (const f of neu) { const da = await L.lies(f.id).catch(() => null); if (da && da.geaendert === f.geaendert) { n++; continue; } if (da) { f.id = L.neueKennung(); f.name = `${f.name} (Sicherung)`.slice(0, 40); doppelt++; } await L.schreibe(f.id, { ...f, vorher: null }); rein(f); n++; } melde(); return { anzahl: n, beideBehalten: doppelt };
}
