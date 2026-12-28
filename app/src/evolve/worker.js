// Worker: hier rechnet GENESIS, ohne das Bild zu stören. Er kennt kein Netz, keine Seite und keinen Speicher – nur
// Nachrichten. Seine Rechenzeit ist ein Anteil: arbeiten, schlafen, arbeiten. Steigt die Zeit für eine immer gleiche
// Probeaufgabe deutlich, ist das Gerät warm; dann macht er Pause, bis es sich erholt hat. Schaltet der Mensch ab, wird der
// ganze Faden beendet – er wird nicht gefragt.

import { Engine, Helper } from './engine.js';

// Türen zu. Die Sprache der Programme erreicht nichts hiervon; dies ist das zweite Schloss: Was in diesem Faden läuft, kann
// nichts verschicken, nichts abrufen, nichts ablegen und keine weiteren Fäden starten.
for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'RTCPeerConnection', 'BroadcastChannel', 'Worker', 'SharedWorker', 'importScripts', 'indexedDB', 'caches', 'Request', 'Notification', 'FileReaderSync', 'requestFileSystem', 'webkitRequestFileSystem']) {
  for (let o = self; o; o = Object.getPrototypeOf(o)) if (Object.hasOwn(o, k)) { try { delete o[k]; } catch { /* dann verdeckt es die nächste Zeile */ } }
  try { Object.defineProperty(self, k, { value: undefined, writable: false, configurable: false }); } catch { /* gibt es hier nicht */ }
}

let engine = null, gen = null, share = 0, unit = 3000, timer = 0, cool = 0, getan = 0, voll = 0;
const WORK = 24;                                                                            // Millisekunden am Stück
const send = (m) => self.postMessage(m);

/** Immer gleiche Rechnung als Fieberthermometer */
function pulse() { const t = performance.now(); let x = 0.5; for (let i = 0; i < 60000; i++) x = Math.sin(x) * 1.7 + 0.1; return performance.now() - t + x * 0; }
let base = Infinity, now = 0, beat = 0;
function fever() { let m = 0; for (let i = 0; i < 3; i++) m = i ? Math.min(m, pulse()) : pulse(); now = now ? now * 0.6 + m * 0.4 : m; base = Math.min(base * 1.002, Math.max(0.05, m)); return now / base; }

function loop() {
  timer = 0;
  if (!gen || share <= 0) return;
  if (cool > 0) { cool -= 1; timer = setTimeout(loop, 2000); if (cool <= 0) { now = 0; send({ t: 'warm', on: false }); } return; }
  const t = performance.now(); let err = null;
  try { while (performance.now() - t < WORK) gen.next(); } catch (e) { err = e; }
  if (err) { send({ t: 'fehler', text: String(err?.message || err).slice(0, 200) }); gen = engine.run(unit); }
  const used = performance.now() - t; getan += used; if (getan - voll > 5000) { voll = getan; send({ t: 'getan', ms: getan }); }
  if (++beat % 160 === 0) { const f = fever(); if (f > 1.35) { cool = 20; send({ t: 'warm', on: true, faktor: f }); } }      // 40 s Pause
  timer = setTimeout(loop, Math.min(4000, (used * (1 - share)) / share));
}
self.onmessage = ({ data: m }) => {
  if (m.t === 'start') { engine = m.helfer ? new Helper({ ...m, out: send }) : new Engine({ ...m, out: send }); if (m.helfer) unit = 20e3; gen = engine.run(unit); send({ t: 'bereit' }); }
  if (m.t === 'start' || m.t === 'anteil') { if (m.share !== undefined) share = Math.min(0.92, Math.max(0, Number(m.share) || 0)); if (m.unit) unit = m.unit; if (!timer) loop(); }
  if (m.t === 'gast' && engine?.world) engine.self.invite(m.fassung);
  if (m.t === 'selbst' && engine && !engine.world) engine.load(m.selbst);
  if (m.t === 'like' && engine?.world) engine.like(m.id, m.v);
  if (m.t === 'zwilling' && engine) engine.twin(m.twin);
  if (m.t === 'organe' && engine) { engine.organs = m.organs; engine.breeders.clear(); }
  if (m.t === 'stand' && engine?.world) engine.sichern(m.id);
  if (m.t === 'wunsch' && engine?.world) engine.director.wunsch(m);
  if (m.t === 'werke' && engine?.world) engine.vorrat(m.L);
  if (m.t === 'erinnerung' && engine?.world) engine.erinnere(m.E);
  if (m.t === 'reaktion' && engine?.world) { engine.tief.reaktion(m.L); engine.atelier.reaktion(m.L); }
  if (m.t === 'besucht' && engine?.world) { const o = engine.world.orte.find((x) => x.id === m.id); if (o) { o.besucht = true; if (m.herz) o.herz = Math.sign(m.herz); } }
};
