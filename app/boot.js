// Startcode. Er entscheidet, ob TERRA im Original startet oder in der Fassung, die GENESIS umgebaut hat – und er ist der
// Weg zurück. Er gehört nicht zum Erbgut: Kein Umbau enthält ihn, und was in der App läuft, kennt seinen Namen nicht
// (src/umbau/tor.js lässt ihn nicht hinein). Darum steht hier alles in einer Datei, ohne einen einzigen Import.
//
//   Original      src/main.js, genau so, wie die Datei daliegt. Hier geschieht sonst nichts.
//   Umbau         ein „Gewebe“ aus dem Speicher: geänderte Module als blob:-Adressen, alles andere bleibt die eigene Datei.
//
// Was immer gilt, wenn ein Umbau läuft:
//   · Eine Schaltfläche „Original“ liegt über allem. Ein Tipp, und die Seite startet im Original.
//   · Vor dem Start wird vermerkt „Versuch läuft“, bestanden ist er erst nach einer Minute ohne Störung. Hängt oder stirbt
//     die Seite vorher (oder später zum zweiten Mal), startet das Original, und dieses Gewebe kommt nie wieder.
//   · Tagebuch, Lichter, Spuren, Einstellungen und Figur sind vorher in einen zweiten Speicher kopiert. Was die App danach
//     ablegt, geht durch huete(): Ein Eintrag verschwindet nur, wenn jemand dafür getippt hat.
//   · Ins Netz geht es nur zu den Servern, die TERRA ohnehin fragt, und höchstens so oft wie bei einer gewöhnlichen Reise.

(() => {
  'use strict';
  const S = document.currentScript, ROOT = new URL('.', S.src).href, FASSUNG = S.dataset.fassung || '', MERK = 'terra.umbau', MAIN = `${ROOT}src/main.js`, Q = new URLSearchParams(location.search);
  const ech = { Worker: globalThis.Worker, fetch: globalThis.fetch, raf: globalThis.requestAnimationFrame, later: globalThis.setTimeout.bind(globalThis), every: globalThis.setInterval.bind(globalThis), reload: () => location.reload() };
  const lies = () => { try { return JSON.parse(localStorage.getItem(MERK)) || {}; } catch { return {}; } }, F = lies(), merke = () => { try { localStorage.setItem(MERK, JSON.stringify(F)); return true; } catch { return false; } };
  let de = (navigator.language || 'de').toLowerCase().startsWith('de'); const sag = (d, e) => (de ? d : e), horcher = new Set(), melde = (d) => { for (const fn of [...horcher]) { try { fn(d); } catch { /* der Zuhörer ist schuld */ } } };
  const lauf = { art: 'start', id: null, seit: Date.now(), sekunden: 0, bilder: 0, fehler: [], ruhig: false, warum: '' };

  // ── Speicher: eigene Datenbanken, deren Namen sonst nirgends vorkommen
  const db = (name, faecher) => new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => { for (const f of faecher) r.result.createObjectStore(f); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error || new Error('blockiert')); ech.later(() => no(new Error('Speicher antwortet nicht')), 2500); });
  const frage = (d, fach, art, tu) => new Promise((ok, no) => { const r = tu(d.transaction(fach, art).objectStore(fach)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  let _werk = null; const werk = () => (_werk ||= db('terra.umbau', ['kv']).catch((e) => { _werk = null; throw e; }));
  const hole = async (k) => frage(await werk(), 'kv', 'readonly', (s) => s.get(k)), lege = async (k, v) => frage(await werk(), 'kv', 'readwrite', (s) => s.put(v, k)), weg = async (k) => frage(await werk(), 'kv', 'readwrite', (s) => s.delete(k));

  // ── Tresor: Kopien der Daten des Nutzers
  const DATEN = ['settings', 'journal', 'stats', 'lanterns', 'traces'];
  const heim = async () => { const L = indexedDB.databases ? await indexedDB.databases().catch(() => null) : null; if (L && !L.some((x) => x.name === 'terra')) return null; const d = await db('terra', ['kv']), o = {}; try { for (const k of DATEN) { const v = await frage(d, 'kv', 'readonly', (s) => s.get(k)); if (v !== undefined) o[k] = v; } } finally { d.close(); } return o; };
  async function sichern() {
    const daten = await heim(); if (!daten) return {}; const d = await db('terra.tresor', ['kopien']); try {
      await frage(d, 'kopien', 'readwrite', (s) => s.put({ t: Date.now(), daten }, Date.now())); const K = (await frage(d, 'kopien', 'readonly', (s) => s.getAllKeys())).sort((a, b) => b - a), tag = new Set();
      // Die acht jüngsten bleiben, dazu von jedem der letzten Tage eine
      for (const [i, k] of K.entries()) { const t = new Date(k).toDateString(), neu = !tag.has(t); tag.add(t); if (i >= 8 && !(neu && tag.size <= 14)) await frage(d, 'kopien', 'readwrite', (s) => s.delete(k)); }
    } finally { d.close(); } return daten;
  }
  async function kopien() { try { const d = await db('terra.tresor', ['kopien']); try { return (await frage(d, 'kopien', 'readonly', (s) => s.getAll())).sort((a, b) => b.t - a.t).map((x) => ({ t: x.t, orte: x.daten.journal?.length || 0, lichter: x.daten.lanterns?.length || 0 })); } finally { d.close(); } } catch { return []; } }
  /** Der Mensch holt eine Kopie zurück. Danach startet die Seite neu. */
  async function zurueckholen(t) { const d = await db('terra.tresor', ['kopien']), k = await frage(d, 'kopien', 'readonly', (s) => s.get(t)); d.close(); if (!k) return false; await sichern(); huete = null; const h = await db('terra', ['kv']); for (const n of DATEN) if (k.daten[n] !== undefined) await frage(h, 'kv', 'readwrite', (s) => s.put(k.daten[n], n)); h.close(); F.versuch = null; merke(); ech.reload(); return true; }

  // ── Der Hüter: prüft jedes Ablegen, solange ein Umbau läuft (core/store.js fragt ihn)
  let huete = null, tipps = 0; const alt = {}, seit = {};
  const istEintrag = (x) => x && typeof x === 'object' && x.id != null && Number.isFinite(x.lat) && Number.isFinite(x.lon);
  function pruefe(k, neu) {
    if (!DATEN.includes(k)) return neu; const a = alt[k], frei = tipps - (seit[k] || 0); let r = neu;
    if (k === 'journal' || k === 'lanterns') { const L = Array.isArray(neu) ? neu.filter(istEintrag) : [], da = new Set(L.map((x) => x.id)), weg_ = (Array.isArray(a) ? a : []).filter((x) => !da.has(x.id)); r = weg_.length > frei || !Array.isArray(neu) ? [...L, ...weg_] : L; if (r.length !== (Array.isArray(neu) ? neu.length : -1)) lauf.gehuetet = (lauf.gehuetet || 0) + 1; }
    else if (k === 'traces') { if (!Array.isArray(neu) || neu.some((x) => typeof x === 'number' && !Number.isFinite(x)) || (Array.isArray(a) && neu.length < a.length * 0.5 && !frei)) { r = a ?? []; lauf.gehuetet = (lauf.gehuetet || 0) + 1; } }
    else if (!neu || typeof neu !== 'object' || Array.isArray(neu)) { r = a ?? {}; lauf.gehuetet = (lauf.gehuetet || 0) + 1; }
    else if (a && typeof a === 'object') { r = { ...neu }; for (const n in a) if (a[n] != null && (typeof r[n] !== typeof a[n] || (typeof a[n] === 'number' && !Number.isFinite(r[n])) || (k === 'stats' && r[n] < a[n]))) { r[n] = a[n]; lauf.gehuetet = (lauf.gehuetet || 0) + 1; } }
    try { alt[k] = structuredClone(r); } catch { return a; } seit[k] = tipps; return r;
  }

  // ── Bremse: dieselben Server wie im Original, und nicht öfter (Zahlen: docs/umbau.md). Steht genauso in src/umbau/arbeiter.js.
  const HOSTS = { 'tiles.openfreemap.org': [120, 2.1], 's3.amazonaws.com': [48, 0.9], 'tiles.maps.eox.at': [180, 3], 'api.open-meteo.com': [12, 0.02], 'photon.komoot.io': [20, 0.5], 'services.swpc.noaa.gov': [16, 0.03], 'www.swpc.noaa.gov': [8, 0.02], 'kauai.ccmc.gsfc.nasa.gov': [6, 0.02], 'api.nasa.gov': [8, 0.02], 'ssd-api.jpl.nasa.gov': [8, 0.02], 'celestrak.org': [6, 0.01], 'earthquake.usgs.gov': [6, 0.02] };
  const nein = (warum) => Promise.reject(new TypeError(`Umbau: ${warum}`));
  // Worker starten im Vorraum (src/umbau/arbeiter.js), aufgerufen über eine blob-Adresse: Nur so läuft in Safari auch das, was sie danach
  // laden, über den Service Worker. Sonst fehlte es ohne Netz, und mit Netz käme es womöglich aus einer anderen Fassung als die App
  const vorraum = () => (vorraum.u ||= URL.createObjectURL(new Blob([`import ${JSON.stringify(`${ROOT}src/umbau/arbeiter.js`)};`], { type: 'text/javascript' })));
  function bremse() {
    const eimer = new Map(), hier = new URL(ROOT).origin; let zu = 0;
    const fetch = function (was, o) {
      let u; try { u = new URL(was instanceof Request ? was.url : String(was), document.baseURI); } catch { return nein('unlesbare Adresse'); } if (u.origin === hier || u.protocol === 'blob:' || u.protocol === 'data:') return ech.fetch.call(globalThis, was, o);
      const [max, je] = HOSTS[u.hostname] || [0, 0], t = performance.now() / 1000, e = eimer.get(u.hostname) || { n: max, t }; e.n = Math.min(max, e.n + (t - e.t) * je); e.t = t; eimer.set(u.hostname, e); if (e.n < 1) { lauf.gebremst = ++zu; return nein(max ? `${u.hostname} genug gefragt` : `${u.hostname} ist fremd`); } e.n--; return ech.fetch.call(globalThis, was, o);
    };
    fest(globalThis, 'fetch', fetch);
    // Worker bekommen dieselbe Bremse: Sie starten über eine eigene Datei, die erst bremst und dann lädt
    if (ech.Worker) fest(globalThis, 'Worker', class Worker extends ech.Worker { constructor(u, o = {}) { const a = new URL(String(u), document.baseURI).href; super(vorraum(), { ...o, type: 'module' }); super.postMessage({ umbauZiel: wo.get(a) || a }); } });
    for (const k of ['XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'RTCPeerConnection', 'SharedWorker']) if (k in globalThis) fest(globalThis, k, undefined);
    try { fest(navigator, 'sendBeacon', () => false); } catch { /* gehört dem Browser */ }
  }
  const fest = (o, k, v) => Object.defineProperty(o, k, { value: v, writable: false, configurable: false, enumerable: true });

  // ── Schaltfläche „Original“: eigener Baum, oberste Ebene, außerhalb von allem, was die App kennt
  function knopf(n) {
    const wirt = document.createElement('div'); wirt.style.cssText = 'all:initial!important;position:fixed!important;left:env(safe-area-inset-left,0px)!important;top:44%!important;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;margin:0!important;padding:0!important;border:0!important;background:none!important;inset-inline-end:auto!important;bottom:auto!important;overflow:visible!important;transform:none!important';
    const w = wirt.attachShadow({ mode: 'closed' }); w.innerHTML = '<style>button{all:initial;box-sizing:border-box;display:flex;align-items:center;gap:8px;min-width:44px;height:48px;padding:0 12px 0 10px;border-radius:0 24px 24px 0;font:600 13px/1.2 system-ui,-apple-system,sans-serif;color:#fff;background:rgba(12,26,43,.78);border:1px solid rgba(255,255,255,.28);border-left:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;-webkit-user-select:none;user-select:none;transition:opacity .4s}svg{flex:none;width:18px;height:18px;fill:none;stroke:#ffb061;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}button.klein{min-width:30px;padding:0 6px;opacity:.6}button.klein span{display:none}button:focus-visible{outline:2px solid #ffb061;outline-offset:2px}small{display:block;font-weight:400;opacity:.8}</style><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9a8.5 8.5 0 1 1-1 6M4 4v5h5"/></svg><span></span></button>';
    const b = w.querySelector('button'), txt = b.querySelector('span'), sage = (a, c) => { txt.textContent = a; if (c) { const s = document.createElement('small'); s.textContent = c; txt.append(s); } }; b.setAttribute('aria-label', de ? 'Zurück zum Original' : 'Back to the original'); sage(de ? 'Zum Original' : 'Original', de ? `läuft umgebaut: ${n}` : `rebuilt: ${n} changes`);
    let weg_ = false; const los = (e) => { if (weg_ || (e && !e.isTrusted)) return; weg_ = true; e?.preventDefault?.(); e?.stopImmediatePropagation?.(); zurueck('mensch'); }; b.addEventListener('click', los);
    // Auch wenn etwas darüberläge oder der Klick unterwegs verschluckt wird: Diese Stelle gehört immer dem Weg zurück. Der Finger
    // muss dort aufgesetzt haben – wer beim Laufen mit dem Daumen darüberrutscht, will nicht neu starten.
    let hier = null; const drin = (e) => { const r = b.getBoundingClientRect(); return e.isTrusted && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    addEventListener('pointerdown', (e) => { hier = drin(e) ? e.pointerId : null; }, true); addEventListener('pointerup', (e) => { if (hier === e.pointerId && drin(e)) los(e); }, true);
    const oben = () => { if (!wirt.isConnected) document.documentElement.append(wirt); if (wirt.showPopover && !wirt.matches(':popover-open')) { try { wirt.popover = 'manual'; wirt.showPopover(); } catch { /* dann trägt der z-Index */ } } }; oben(); ech.every(oben, 1000); ech.later(() => b.classList.add('klein'), 9e3); return { sage };
  }

  /** Zurück zum Original. grund 'mensch': bis er selbst wieder umschaltet */
  function zurueck(grund = 'mensch') { if (grund === 'mensch') F.wahl = 'original'; else { F.nie = [...(F.nie || []), lauf.id].slice(-40); F.aus = { id: lauf.id, grund: String(grund).slice(0, 160), t: Date.now(), bilder: lauf.bilder, sekunden: lauf.sekunden }; F.id = null; } F.versuch = null; merke(); ech.reload(); }

  // ── Wache: Zeichnet die App noch, kommen Fehler?
  function wache(anzeige) {
    let ende = false, letzte = 0, still = 0, imBild = []; const neu = new Map(), vorher = F.versuch?.sek || 0;
    const aus = (grund) => { if (ende) return; ende = true; anzeige.sage(de ? 'Umbau gestört' : 'Rebuild failed', de ? 'zurück zum Original' : 'back to the original'); melde({ t: 'gestört', grund }); ech.later(() => zurueck(grund), 1200); };
    const fehler = (x, art) => { const s = String(x?.message || x?.reason?.message || x).replace(/blob:\S+/g, '').slice(0, 140); if (/^Umbau: /.test(s) || /AbortError|aborted|Load failed|Failed to fetch|NetworkError|network/i.test(s)) return; neu.set(s, (neu.get(s) || 0) + 1); lauf.fehler = [...neu].slice(-12); if (art === 'bild') { const t = performance.now(); imBild = imBild.filter((q) => t - q < 5000); imBild.push(t); if (imBild.length >= 20) aus(`${sag('Fehler in jedem Bild', 'Error in every frame')}: ${s}`); } else if (neu.size > 8) aus(`${sag('zu viele Fehler, zuletzt', 'too many errors, most recently')}: ${s}`); };
    addEventListener('error', (e) => { if (e.error || e.message) fehler(e.error || e.message); }, true); addEventListener('unhandledrejection', (e) => fehler(e.reason));
    const ce = console.error; console.error = function (...a) { ce.apply(console, a); const s = a.map((x) => String(x?.message || x)).join(' '); if (/Fehler im Bild/.test(s)) fehler(a[a.length - 1], 'bild'); else if (/Shader Error|WebGLProgram/.test(s)) aus(`${sag('Schattenprogramm übersetzt nicht', 'shader does not compile')}: ${s.slice(0, 100)}`); };
    globalThis.requestAnimationFrame = (fn) => ech.raf.call(globalThis, (t) => { lauf.bilder++; fn(t); });
    ech.every(() => {
      if (document.visibilityState !== 'visible' || ende) { letzte = lauf.bilder; return; } lauf.sekunden++; const lebt = lauf.bilder > letzte; still = lebt ? 0 : still + 1; letzte = lauf.bilder; const st = globalThis.__terra?.state;
      if (lauf.sekunden > 45 && (!st || st === 'boot')) aus(sag('kommt nicht über den Start hinaus', 'does not get past the start')); if (still >= 12) aus(sag('zeichnet nicht mehr', 'stopped drawing'));
      if (F.versuch) F.versuch.sek = vorher + lauf.sekunden;
      if (!lauf.ruhig && (F.versuch?.bestanden || (vorher + lauf.sekunden >= DAUER && lauf.bilder > lauf.sekunden * 4))) { lauf.ruhig = true; if (F.versuch) F.versuch.bestanden = true; F.aus = null; F.gut = lauf.id; merke(); melde({ t: 'überstanden', id: lauf.id, fehler: lauf.fehler }); }
    }, 1000);
    // Wer die Seite einfach verlässt, hat nichts kaputt gemacht: Sie hat noch geantwortet. Ein Versuch geht dann beim nächsten Mal weiter.
    const geht_ = () => { if (!F.versuch || ende) return; F.versuch.sauber = document.visibilityState !== 'visible' && (lauf.bilder > 30 || lauf.sekunden < 3); merke(); }; document.addEventListener('visibilitychange', geht_); addEventListener('pagehide', () => { if (F.versuch && !ende && (lauf.bilder > 30 || lauf.sekunden < 3)) { F.versuch.sauber = true; merke(); } });
    return { aus };
  }
  // Der Absturzschutz der App (core/guard.js) senkt nach einem Absturz die Qualität. War ein Umbau schuld, soll das Original das nicht
  // ausbaden: Sein Merkzettel wird auf den Stand von vor dem Versuch zurückgelegt.
  const schutz = (alt) => { const k = 'terra.guard.v2'; try { if (alt === undefined) return localStorage.getItem(k); if (alt === null) localStorage.removeItem(k); else localStorage.setItem(k, alt); } catch { /* ohne Speicher gibt es auch keinen Merkzettel */ } return null; };
  const DAUER = Number(Q.get('umbau-dauer')) || 60, wo = new Map();

  // ── Starts
  const original = (warum) => { lauf.art = 'original'; lauf.warum = warum; import(MAIN).catch((e) => { console.error('[terra] Start fehlgeschlagen', e); const m = document.getElementById('veil-meta'); if (m) m.textContent = de ? 'TERRA konnte nicht starten. Bitte die Seite neu laden.' : 'TERRA could not start. Please reload the page.'; }); };
  async function umbau() {
    let g = null; try { g = await hole('gewebe'); } catch { /* ohne Speicher kein Umbau */ } if (!g || g.id !== F.id || g.fassung !== FASSUNG || !Array.isArray(g.stoff)) return original(g && g.fassung !== FASSUNG ? 'neue Fassung der App' : 'kein Gewebe');
    try { Object.assign(alt, structuredClone(await sichern())); } catch { return original('Daten ließen sich nicht sichern'); }
    if (alt.settings?.lang) de = alt.settings.lang !== 'en';   // dieselbe Sprache wie die App
    // Ohne diesen Vermerk gäbe es nach einem Absturz keinen Weg zurück – dann lieber gar nicht
    F.versuch = { id: g.id, t: Date.now(), sek: F.weiter?.id === g.id ? F.weiter.sek : 0, mal: F.weiter?.id === g.id ? F.weiter.mal + 1 : 1, bestanden: F.gut === g.id, schutz: schutz() }; F.weiter = null; if (!merke()) return original('kein Vermerk möglich');
    Object.assign(lauf, { art: 'umbau', id: g.id, zahl: g.zahl || g.stoff.length }); huete = pruefe; addEventListener('click', (e) => { if (e.isTrusted) tipps++; }, true); const anzeige = knopf(g.zahl || 0), w = wache(anzeige);
    try {
      bremse(); const url = []; for (const { u, t } of g.stoff) { const a = URL.createObjectURL(new Blob([t.replace(/\u0001([mp])([^\u0001]*)\u0001/g, (_, k, v) => (k === 'm' ? url[Number(v)] : new URL(v, ROOT).href)), `\n//# sourceURL=${u}`], { type: 'text/javascript' })); url.push(a); wo.set(ROOT + u, a); }
      await import(g.entry >= 0 ? url[g.entry] : MAIN);
    } catch (e) { w.aus(`${sag('startet nicht', 'does not start')}: ${String(e?.message || e).slice(0, 120)}`); }
  }

  /** Lässt diese Umgebung umgebauten Code überhaupt zu? (blob:-Module auf der Seite und im Worker) */
  async function geht() {
    if (!FASSUNG) return sag('index.html trägt keine Kennung (tools/make-shell.mjs)', 'index.html has no version stamp (tools/make-shell.mjs)');
    const a = URL.createObjectURL(new Blob(['export default 7; if (typeof document === "undefined") postMessage("ja");'], { type: 'text/javascript' }));
    try { if ((await import(a)).default !== 7) return sag('blob-Module gesperrt', 'blob modules are blocked'); } catch (e) { return `${sag('blob-Module gesperrt', 'blob modules are blocked')} (${String(e?.message || e).slice(0, 60)})`; }
    try { await hole('stand'); } catch { return sag('kein dauerhafter Speicher', 'no permanent storage'); } if (!merke()) return sag('kein dauerhafter Speicher', 'no permanent storage');
    return new Promise((ok) => { let w; try { w = new ech.Worker(vorraum(), { type: 'module' }); w.postMessage({ umbauZiel: a }); } catch { ok(sag('Worker gesperrt', 'workers are blocked')); return; } const z = (r) => { w.terminate(); ok(r); }; w.onmessage = () => z(null); w.onerror = () => z(sag('blob-Module im Worker gesperrt', 'blob modules are blocked in workers')); ech.later(() => z(sag('Worker antwortet nicht', 'worker does not answer')), 8000); });
  }

  fest(globalThis, '__umbau', Object.freeze({
    lauf, fassung: FASSUNG, root: ROOT, at: (spec, base) => { const u = new URL(spec, base).href; return wo.get(u) || u; }, huete: (k, v) => (huete ? huete(k, v) : v),
    merk: () => ({ wahl: F.wahl || 'umbau', id: F.id || null, versuch: F.versuch && !F.versuch.bestanden ? F.versuch : null, gut: F.gut || null, aus: F.aus || null, nie: F.nie || [] }), on: (fn) => { horcher.add(fn); return () => horcher.delete(fn); }, geht, hole, lege, weg, kopien, zurueckholen, zurueck,
    /** Ein fertiges Gewebe für den nächsten Start. null: wieder ganz im Original */
    annehmen: async (g) => { if (!g) { F.id = null; merke(); await weg('gewebe').catch(() => {}); return true; } if ((F.nie || []).includes(g.id)) return false; await lege('gewebe', { ...g, fassung: FASSUNG }); F.id = g.id; return merke(); },
    /** Der Mensch wählt, was beim nächsten Start läuft */
    waehle: (was, jetzt = true) => { F.wahl = was === 'original' ? 'original' : 'umbau'; F.versuch = null; merke(); if (jetzt) ech.reload(); }, vergiss: () => { for (const k in F) delete F[k]; return merke(); },
  }));

  // Wie ging die letzte umgebaute Sitzung zu Ende? In der ersten Minute gestorben: Dieses Gewebe startet nicht noch einmal. Ebenso, wenn es
  // nach bestandener Probe zum zweiten Mal abstürzt oder sechsmal gestartet ist, ohne je eine Minute zu laufen.
  if (F.versuch) {
    const v = F.versuch, scheitert = (grund) => { F.nie = [...(F.nie || []), v.id].slice(-40); F.aus = { id: v.id, grund, t: v.t, sekunden: v.sek || 0 }; if (F.id === v.id) F.id = null; schutz(v.schutz ?? null); }; F.versuch = null;
    if (!v.sauber && !v.bestanden) scheitert(sag('hängen geblieben oder abgestürzt', 'froze or crashed')); else if (!v.sauber) { F.sturz = { id: v.id, n: F.sturz?.id === v.id ? F.sturz.n + 1 : 1 }; if (F.sturz.n >= 2) scheitert(sag('zweimal abgestürzt', 'crashed twice')); } else if (!v.bestanden) { if ((v.mal || 1) >= 6) scheitert(sag('sechsmal gestartet, nie eine Minute gelaufen', 'started six times without lasting a minute')); else F.weiter = { id: v.id, sek: v.sek || 0, mal: v.mal || 1 }; } merke();
  }
  if (Q.has('original') || (Q.has('test') && !Q.has('umbau'))) original('Prüflauf'); else if (F.wahl === 'original') original('so gewählt'); else if (!F.id) original(F.aus ? 'letzter Umbau gestört' : 'noch kein Umbau'); else umbau().catch((e) => original(String(e?.message || e)));
})();
