// Python in TERRA: Start, Bibliotheken, Aufträge und der Aufseher. Alles läuft auf dem Gerät und ohne Netz; nur große Zusatzbibliotheken können auf ausdrücklichen Wunsch einmalig nachgeladen werden.
//
//   const py = new PythonKammer(); await py.start(); await py.braucht(['numpy']);
//   await py.rechne("import numpy as np; aus = float(np.median(ein))", [3, 1, 2])
//
// Der Aufseher: Gibt die Kammer zu lange kein Lebenszeichen, wird sie geschlossen und neu geöffnet. Gerechnet wird nur auf Anforderung; wer die Kammer schließt, bekommt den Speicher zurück.
import { summeHex } from '../../../kern/pruefsumme.js';
const ORT = new URL('../../../../packs/python/', import.meta.url);
const NETZ = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'; // Zusatzbibliotheken aus der offiziellen Sammlung, nur auf Wunsch
const LAGER = 'terra-python-v1';
let verzeichnis = null, sammlung = null;
export const pakete = async () => (verzeichnis ||= await (await fetch(new URL('pakete.json', ORT))).json());
/** Was es in der offiziellen Sammlung noch gibt (Name, Größe unbekannt, Kennung bekannt) */
export const zusatz = async () => (sammlung ||= (await (await fetch(new URL('kern/pyodide-lock.json', ORT))).json()).packages);
const kennung = summeHex;

export class PythonKammer {
  constructor({ stille = 9000 } = {}) { this.stille = stille; this.nr = 0; this.offen = new Map(); this.da = new Set(); this.arbeiter = null; this.dateien = []; this.haengt = []; this.letzter = 0; this.zuletzt = ''; }
  get laeuft() { return !!this.arbeiter; }
  async start() {
    if (this.arbeiter) return this.info;
    const a = this.arbeiter = new Worker(new URL('./python-arbeiter.js', import.meta.url), { type: 'module', name: 'terra-python' });
    a.onmessage = ({ data: d }) => { if (d.puls !== undefined) { this.letzter = performance.now(); this.zuletzt = d.puls; return; } const o = this.offen.get(d.nr); if (!o) return; this.offen.delete(d.nr); clearInterval(o.uhr); d.fehler ? o.nein(new Error(d.fehler)) : o.ja(d.aus); };
    a.onerror = (e) => { for (const o of this.offen.values()) { clearInterval(o.uhr); o.nein(new Error(e.message || 'Python konnte nicht starten')); } this.offen.clear(); this.schliesse(); };
    this.info = await this._frage({ art: 'start', ort: new URL('kern/', ORT).href }, { stille: 120000 });
    for (const [pfad, text] of this.dateien) await this._frage({ art: 'datei', pfad, text });
    const alt = [...this.da]; this.da.clear(); if (alt.length) await this.braucht(alt);
    return this.info;
  }
  schliesse() { this.arbeiter?.terminate(); this.arbeiter = null; for (const o of this.offen.values()) { clearInterval(o.uhr); o.nein(new Error('Kammer geschlossen')); } this.offen.clear(); }
  _frage(d, { stille = this.stille, geben = [] } = {}) {
    const nr = ++this.nr; this.letzter = performance.now();
    return new Promise((ja, nein) => {
      const uhr = setInterval(() => { if (performance.now() - this.letzter < stille) return; const wer = this.zuletzt; this.haengt.push(wer); clearInterval(uhr); this.offen.delete(nr); this.schliesse(); nein(Object.assign(new Error('Keine Antwort mehr'), { haengt: wer })); }, 500);
      this.offen.set(nr, { ja, nein, uhr }); this.arbeiter.postMessage({ ...d, nr }, geben);
    });
  }
  /** Eine Python-Datei hineinlegen (bleibt auch nach einem Neustart der Kammer) */
  async datei(pfad, text) { this.dateien = this.dateien.filter(([p]) => p !== pfad).concat([[pfad, text]]); if (this.arbeiter) await this._frage({ art: 'datei', pfad, text }); }
  /** Bibliotheken samt allem, was sie brauchen. Mitgelieferte kommen aus der App, andere nur mit erlaubnis: true einmalig aus dem Netz */
  async braucht(namen, { erlaubnis = false, melde = null } = {}) {
    await this.start(); const V = await pakete(); const L = [], sammle = async (n) => { n = n.toLowerCase().replace(/_/g, '-'); if (this.da.has(n) || L.some((x) => x.n === n)) return; const p = V[n]; if (p) { for (const m of p.braucht) await sammle(m); L.push({ n, url: new URL(`raeder/${p.datei}`, ORT), sha: p.sha256 }); return; } const z = (await zusatz())[n]; if (!z) throw new Error(`${n} gibt es für den Browser nicht`); for (const m of z.depends || []) await sammle(m); L.push({ n, url: new URL(z.file_name, NETZ), sha: z.sha256, netz: true }); };
    for (const n of namen) await sammle(n);
    for (const x of L) {
      let b = null; const lager = x.netz ? await caches.open(LAGER) : null, alt = lager && (await lager.match(x.url)); if (alt) b = await alt.arrayBuffer();
      if (!b) { if (x.netz && !erlaubnis) throw Object.assign(new Error(`${x.n} ist nicht in der App. Zum Nachladen braucht es einmal das Netz.`), { fehlt: x.n }); melde?.(x.n); const r = await fetch(x.url); if (!r.ok) throw new Error(`${x.n} ließ sich nicht laden (${r.status})`); b = await r.arrayBuffer(); }
      if ((await kennung(b)) !== x.sha) throw new Error(`${x.n}: Die Prüfsumme stimmt nicht, die Datei wird nicht benutzt`);
      if (x.netz && !alt) await lager.put(x.url, new Response(b.slice(0)));
      await this._frage({ art: 'rad', bytes: b }, { geben: [b], stille: 60000 }); this.da.add(x.n);
    }
  }
  /** @returns was das Programm in „aus“ abgelegt hat */
  async rechne(python, ein = null, { stille = this.stille } = {}) { await this.start(); return JSON.parse(await this._frage({ art: 'rechne', python, ein: JSON.stringify(ein) }, { stille })); }
  async speicher() { return this.arbeiter ? this._frage({ art: 'speicher' }) : 0; }
}
