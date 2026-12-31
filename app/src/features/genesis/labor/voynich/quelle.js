// Woher die Seiten kommen. Mitgeliefert ist die ganze Handschrift in handlicher Größe (packs/voynich). Einzelne Seiten lassen sich auf Wunsch einmalig in voller Auflösung bei der Yale-Bibliothek holen und bleiben dann auf dem Gerät.
const ORT = new URL('../../../../../packs/voynich/', import.meta.url), YALE = 'https://collections.library.yale.edu', LAGER = 'terra-voynich-v1';
export const NACHWEIS = 'Cipher manuscript (Voynich manuscript), Beinecke MS 408. General Collection, Beinecke Rare Book and Manuscript Library, Yale University.';
export const KATALOG = `${YALE}/catalog/2002046`;
export const ARBEIT = new URL('arbeit.pdf', ORT).href;
const hol = async (n) => { const r = await fetch(new URL(n, ORT)); if (!r.ok) throw new Error(`${n} fehlt (${r.status})`); return r.json(); };
let S = null, F = null, T = null, M = null;
export const seiten = async () => (S ||= await hol('seiten.json'));
export const forschung = async () => (F ||= await hol('forschung.json').catch(() => ({ stand: null, eintraege: [], werte: {} })));
export const thesen = async () => (T ||= await hol('thesen.json'));
const nr = (p) => String(p).padStart(3, '0');
export const klein = (p) => new URL(`klein/${nr(p)}.webp`, ORT).href;
export const bild = (p) => new URL(`seiten/${nr(p)}.webp`, ORT).href;

/** Das Verzeichnis der Yale-Bibliothek: Bezeichnung → Bilddienst. Versteht beide Fassungen des Formats */
async function verzeichnis() {
  if (M) return M; const r = await fetch(`${YALE}/manifests/2002046`); if (!r.ok) throw new Error(`Yale antwortet nicht (${r.status})`); const m = await r.json(), L = [], text = (l) => (typeof l === 'string' ? l : Array.isArray(l) ? l.join(' ') : l ? Object.values(l).flat().join(' ') : '');
  for (const c of m.items || m.sequences?.[0]?.canvases || []) { const b = c.items?.[0]?.items?.[0]?.body || c.images?.[0]?.resource, d = Array.isArray(b?.service) ? b.service[0] : b?.service; L.push({ name: text(c.label).trim(), dienst: d?.id || d?.['@id'] || null, bild: b?.id || b?.['@id'] || null }); } return (M = L);
}
/** Vollauflösung einer Seite: aus dem Lager oder einmalig von Yale. @returns {Promise<Blob>} */
export async function gross(seite, { nurLager = false, kante = 3000 } = {}) {
  const k = `${YALE}/terra/${seite.p}`, lager = await caches.open(LAGER), alt = await lager.match(k); if (alt) return alt.blob(); if (nurLager) return null;
  const V = await verzeichnis(), f = seite.f.match(/^\d+[rv]/)?.[0], x = V.find((v) => v.name === f || v.name === `${f}.`) || V.find((v) => new RegExp(`(^|[^0-9])${f}([^a-z0-9]|\\d|$)`).test(v.name)); if (!x?.dienst && !x?.bild) throw new Error('Diese Seite steht im Verzeichnis von Yale unter anderem Namen');
  const r = await fetch(x.dienst ? `${x.dienst}/full/!${kante},${kante}/0/default.jpg` : x.bild); if (!r.ok) throw new Error(`Yale gibt das Bild nicht heraus (${r.status})`); const b = await r.blob(); await lager.put(k, new Response(b, { headers: { 'Content-Type': b.type, 'X-Yale': x.name } })); return b;
}
export const grossDa = async () => { try { const l = await caches.open(LAGER); return new Set((await l.keys()).map((r) => Number(r.url.split('/').at(-1)))); } catch { return new Set(); } };
export const vergissGross = () => caches.delete(LAGER);
