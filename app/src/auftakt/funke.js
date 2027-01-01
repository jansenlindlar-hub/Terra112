// Der Auftakt: das Erste, was man sieht, wenn man die App öffnet.
//
// Ein Funke im Dunkeln. Er ist da, bevor irgendetwas geladen ist, denn diese Datei braucht nichts außer sich selbst. Während
// im Hintergrund die App startet, wächst aus dem Funken ein Gedanke: Fäden aus Licht, durch die man hindurchfliegt, auf etwas
// Helles zu. Sobald die Welt von GENESIS steht, geht dieses Licht in ihre Sonne über (features/genesis/auftakt.js fliegt weiter).
//
// Er wartet nie auf eine Taste, lässt sich jederzeit überspringen und beim zweiten Mal kurz fassen. Abschalten: Menü, GENESIS.

(() => {
  'use strict';
  const Q = new URLSearchParams(location.search), lies = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, merk = (k, v) => { try { localStorage.setItem(k, v); } catch { /* dann eben jedes Mal von vorn */ } };
  if (Q.has('at') || (Q.has('test') && !Q.has('auftakt')) || lies('terra.auftakt') === 'aus') return;
  const de = (Q.get('lang') || lies('terra.auftakt.lang') || navigator.language || 'de').toLowerCase().startsWith('de'), kurz = Q.get('auftakt') === 'kurz' || (lies('terra.auftakt.n') | 0) > 0 && Q.get('auftakt') !== 'lang', ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = kurz ? [[0.7, 3.4, de ? 'Schön, dass du wieder da bist.' : 'It is good to see you again.', 7]] : [[1.2, 5.0, de ? 'Am Anfang war da nur ein Gedanke.' : 'In the beginning there was only a thought.', 1], [5.8, 9.4, de ? 'Er wollte wissen, was hinter dem Dunkel liegt.' : 'It wanted to know what lies beyond the dark.', 2], [10.4, 14.4, de ? 'Also hat er sich eine Welt ausgedacht.' : 'So it dreamed up a world.', 3]], MIND = kurz ? 1.6 : 14.8, WUCHS = kurz ? 0.6 : 8;

  // ── Oberfläche: eine Leinwand, ein Satz, eine leise Schaltfläche
  let C = document.createElement('canvas'); const E = document.createElement('div'), P = document.createElement('p'), B = document.createElement('button'), T = document.createElement('i'), V = document.createElement('small'); E.id = 'auftakt'; E.setAttribute('role', 'presentation'); B.type = 'button'; B.textContent = de ? 'Überspringen' : 'Skip'; T.textContent = de ? 'Berühre das Licht' : 'Touch the light'; V.textContent = `TERRA ${document.documentElement.dataset.version || ''}`;   // die Versionsnummer trägt tools/fassung.mjs in index.html ein
  const css = document.createElement('style'); css.textContent = `#auftakt{position:fixed;inset:0;z-index:2147483000;background:#04070d;touch-action:none;-webkit-user-select:none;user-select:none;overflow:hidden}#auftakt canvas{position:absolute;inset:0;width:100%;height:100%;display:block}#auftakt p{position:absolute;left:9vw;right:9vw;bottom:23%;margin:0;text-align:center;font:400 clamp(21px,5.6vw,34px)/1.32 Marcellus,'Iowan Old Style',Palatino,Georgia,serif;letter-spacing:.01em;color:#eef4f1;text-shadow:0 0 34px rgba(4,7,13,.95),0 0 12px rgba(4,7,13,.8);opacity:0;transform:translateY(7px);transition:opacity 1.3s ease,transform 1.9s ease;text-wrap:balance}#auftakt p.an{opacity:1;transform:none}#auftakt button{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);transform:translateX(-50%);padding:12px 20px;border:0;border-radius:999px;background:none;color:rgba(238,244,241,.5);font:500 14px/1 system-ui,-apple-system,sans-serif;opacity:0;transition:opacity 1.4s}#auftakt button.an{opacity:1}#auftakt i{position:absolute;left:0;right:0;top:61%;text-align:center;font:500 14px/1 system-ui,-apple-system,sans-serif;letter-spacing:.06em;color:rgba(255,214,160,.72);opacity:0;transition:opacity 1.2s;pointer-events:none}#auftakt i.an{opacity:1}#auftakt small{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 18px);text-align:center;font:500 12px/1 system-ui,-apple-system,sans-serif;letter-spacing:.08em;color:rgba(238,244,241,.5);pointer-events:none}body[data-auftakt] #hud,body[data-auftakt] #spiel,body[data-auftakt] #labels,body[data-auftakt] #stick,body[data-auftakt] #orbit,body[data-auftakt] #toasts,body[data-auftakt] .toast{opacity:0!important;pointer-events:none!important;transition:none!important}`;
  document.head.append(css); E.append(C, V, T, P, B); document.body.prepend(E); document.body.dataset.auftakt = '1';

  // ── Das Bild
  const FS = `precision highp float; uniform vec2 uG; uniform float uT, uA, uF, uH, uK, uB; uniform vec3 uTap;
float h(float n) { return fract(sin(n * 127.1) * 43758.5453); } float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
/* Fäden: Linien, die auf den Funken zulaufen. Je weiter innen, desto weiter weg. z läuft mit dem Flug */
vec3 faeden(float r, float a, float M, float S, float tief, vec3 A, vec3 B) {
  float d = tief / max(r, 0.004), z = d + uF; a += (0.42 * sin(z * 0.31 + S) + 0.16 * sin(z * 0.83 + S * 2.0)) * smoothstep(0.02, 0.2, r); float q = (fract(a / 6.28318 + 0.5)) * M, i = floor(q), c = 0.0; vec3 o = vec3(0.0);
  for (int k = -1; k < 2; k++) { float j = mod(i + float(k), M), s = h(j + S), w = 0.5 + 0.34 * (s - 0.5) * 2.0 + 0.42 * (n1(z * (0.7 + s) + j * 7.0) - 0.5) + 0.14 * sin(z * 1.7 + j * 2.0), l = abs(q - i - float(k) - w) / M * 6.28318 * r, br = 0.0011 + 0.0012 * s; float linie = br / (l + br * 0.7) * smoothstep(0.09, 0.0, l), ab = abs(q - i - float(k) - w - 0.30 * (n1(z * 1.3 + j * 3.0 + 20.0) - 0.5)) / M * 6.28318 * r; linie += 0.4 * br / (ab + br * 1.4) * smoothstep(0.05, 0.0, ab); float puls = pow(0.5 + 0.5 * sin(z * 2.4 - uT * (1.5 + 2.0 * s) + j * 3.1), 9.0), reif = smoothstep(0.0, 0.16, uA * (1.35 + 0.5 * s) - r); o += mix(A, B, h(j * 1.7 + S)) * linie * (0.13 + 0.95 * puls) * reif; c += 1.0; }
  return o * exp(-d * 0.34) * smoothstep(0.012, 0.09, r); }
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uG) / min(uG.x, uG.y); p.y -= 0.045; float dr = 0.05 * sin(uT * 0.09) * uA; p = mat2(cos(dr), -sin(dr), sin(dr), cos(dr)) * p; float r = length(p), a = atan(p.y, p.x);
  vec3 c = mix(vec3(0.0085, 0.0145, 0.030), vec3(0.0028, 0.0045, 0.0105), smoothstep(0.0, 1.15, r)); float ne = n2(p * 2.1 + uT * 0.013) * n2(p * 4.3 - uT * 0.017 + 7.0); c += vec3(0.010, 0.022, 0.040) * ne * (0.7 + 1.6 * uA);
  // Staub im Dunkeln
  for (int k = 0; k < 2; k++) { float s = 9.0 + 8.0 * float(k); vec2 q = p * s + vec2(uT * 0.045, uT * 0.03) * (1.0 + float(k)) - p * uF * 0.6, i = floor(q), f = fract(q) - 0.5; float w = h2(i + float(k) * 9.0); vec2 o = vec2(h2(i + 3.0), h2(i + 5.0)) * 0.7 - 0.35; c += vec3(0.6, 0.78, 0.9) * smoothstep(0.07, 0.0, length(f - o)) * step(0.82, w) * (0.10 + 0.10 * sin(uT * (0.5 + w) + w * 40.0)); }
  if (uA > 0.001) { vec3 f = faeden(r, a, 13.0, 1.0, 0.26, vec3(1.0, 0.62, 0.28), vec3(0.36, 0.82, 0.92)) + faeden(r, a + 0.3, 23.0, 40.0, 0.16, vec3(0.34, 0.60, 1.0), vec3(0.85, 0.52, 0.95)) * 0.8 + faeden(r, a + 1.1, 41.0, 90.0, 0.09, vec3(0.30, 0.85, 0.72), vec3(1.0, 0.72, 0.42)) * 0.5; c += f * 1.25;
    // Knoten, an denen Fäden sich treffen
    float d = 0.2 / max(r, 0.004), z = d + uF; vec2 q = vec2((a / 6.28318 + 0.5) * 17.0, z * 1.3), i = floor(q), g = fract(q) - 0.5; float w = h2(vec2(mod(i.x, 17.0), i.y)); vec2 o = (vec2(h(w * 91.0), h(w * 57.0)) - 0.5) * 0.6; vec2 e = (g - o) * vec2(r * 0.37, r / max(d, 0.05) * 0.77); float kn = exp(-dot(e, e) * 2600.0) * step(0.6, w) * smoothstep(0.0, 0.2, uA * 1.6 - r) * exp(-d * 0.3) * smoothstep(0.07, 0.17, r); c += mix(vec3(0.75, 0.95, 1.0), vec3(1.0, 0.8, 0.5), h(w * 13.0)) * kn * (0.5 + 0.5 * sin(uT * 2.0 + w * 50.0)) * 0.9; }
  // Der Funke: ein Kern, der atmet, ein weiter Schein, ein Hauch von Strahlen
  float at = 0.86 + 0.10 * sin(uT * 1.25) + 0.16 * uB, kern = exp(-r * r * 5200.0) * 2.2 + exp(-r * 34.0) * 0.72 + exp(-r * 9.0) * 0.12, st = pow(0.5 + 0.5 * sin(a * 6.0 + uT * 0.10), 14.0) + 0.6 * pow(0.5 + 0.5 * sin(a * 9.0 - uT * 0.07 + 1.0), 20.0); kern += st * exp(-r * 17.0) * 0.10; c += vec3(1.0, 0.80, 0.52) * kern * at * uK; c += vec3(0.30, 0.55, 0.95) * exp(-r * 5.0) * 0.045 * at * uK;
  if (uTap.z > 0.0) { float q = length(p - uTap.xy), w = uTap.z * 0.62; c += vec3(1.0, 0.82, 0.56) * exp(-pow((q - w) * 26.0, 2.0)) * 0.55 * exp(-uTap.z * 1.5); }
  // Es wird Tag: Das Licht vorn kommt näher
  float s = exp(-r * mix(16.0, 0.9, uH)) * uH; c += mix(vec3(1.0, 0.60, 0.26), vec3(1.0, 0.80, 0.52), uH) * s * (0.5 + 2.1 * uH) + vec3(1.0, 0.90, 0.74) * pow(uH, 5.0) * 0.95;
  c = 1.0 - exp(-c * 1.55); c = pow(c, vec3(0.80)); c += (h2(gl_FragCoord.xy + fract(uT)) - 0.5) / 220.0; gl_FragColor = vec4(c, 1.0); }`;
  /**
   * Malt den Funken. Dieselbe Funktion läuft in einem eigenen Faden (dorthin geht sie als Text) oder, wo der Browser das nicht
   * kann, hier. Nur im eigenen Faden bleibt das Bild ruhig: Die App nebenan lädt ja gerade und hält den Hauptfaden immer wieder an.
   */
  const maler = function (C, o) {
    const gl = C.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const mach = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.info('[auftakt]', gl.getShaderInfoLog(x)); return x; }, pr = gl.createProgram();
    gl.attachShader(pr, mach(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }')); gl.attachShader(pr, mach(gl.FRAGMENT_SHADER, o.FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, 'p'), U = {}; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); for (const k of ['uG', 'uT', 'uA', 'uF', 'uH', 'uK', 'uB', 'uTap']) U[k] = gl.getUniformLocation(pr, k);
    let t = 0, F = 0, H = 0, tief = 0, zu = 0, schlag = 0, tap = null, w = 2, h = 2, fein = 1; const { WUCHS, kurz, ruhig } = o, stelle = () => { C.width = Math.max(2, Math.round(w * fein)); C.height = Math.max(2, Math.round(h * fein)); gl.viewport(0, 0, C.width, C.height); };
    return {
      mass(a, b) { w = a; h = b; stelle(); }, feiner(k) { fein = k; stelle(); }, tippe(x, y) { tap = [x, y, 0.001]; schlag = 1; }, springe(x) { t = Math.max(t, x); }, auf(x) { zu = x; tief = 0; }, weg() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
      bild(dt) {
        t += dt; const g = Math.max(0, t - WUCHS), wuchs = kurz ? Math.min(1, g / 2) : Math.min(1, g / 5.5); F += dt * (ruhig ? 0.15 : 1) * wuchs * (0.25 + 0.75 * Math.min(1, g / 9)) * (kurz ? 1.6 : 1.15); schlag *= Math.exp(-dt * 2.6); if (tap && (tap[2] += dt) > 3) tap = null; if (zu) { tief += dt; H = Math.min(1, tief / zu); } else H = 0.10 * Math.min(1, Math.max(0, (t - WUCHS - 4) / 7));
        gl.uniform2f(U.uG, C.width, C.height); gl.uniform1f(U.uT, t); gl.uniform1f(U.uA, wuchs * wuchs * (3 - 2 * wuchs) * 1.15); gl.uniform1f(U.uF, F); gl.uniform1f(U.uH, H * H * (3 - 2 * H)); gl.uniform1f(U.uK, Math.min(1, t / 1.6)); gl.uniform1f(U.uB, Math.max(schlag, Math.pow(Math.max(0, Math.sin(t * 2.6)), 14) * 0.5)); gl.uniform3f(U.uTap, tap?.[0] || 0, tap?.[1] || 0, tap?.[2] || 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  };
  // Der eigene Faden: malt im Takt des Bildschirms, mit seiner eigenen Uhr. Kommt die Grafikkarte auf Dauer nicht nach, malt er
  // gröber – und wenn das nichts bringt (Stromsparen: höchstens 30 Bilder), wieder fein. Einzelne Hänger zählen dabei nicht.
  const FADEN = `const maler = ${maler.toString()}; let m = null, vor = 0, weg = false, D = [], stufe = 1, vorher = 1, alt = 0, fest = false, bilder = [], start = 0; const naechstes = self.requestAnimationFrame ? (f) => self.requestAnimationFrame(f) : (f) => setTimeout(f, 16);
const lauf = () => { if (weg) return; const jetzt = performance.now(), dt = Math.min(0.25, Math.max(0, (jetzt - vor) / 1000)); vor = jetzt; m.bild(dt); if (bilder.length < 6000) bilder.push(jetzt); if (!fest && jetzt - start > 900 && D.push(dt) >= 25) { const s = D.sort((a, b) => a - b)[12]; D = []; if (alt && s > alt * 0.92) { stufe = vorher; m.feiner(stufe); fest = true; } else { alt = 0; if (s > 0.0215 && stufe > 0.5) { alt = s; vorher = stufe; stufe = Math.max(0.5, stufe * 0.78); m.feiner(stufe); } } } naechstes(lauf); };
onmessage = ({ data: d }) => { if (d.C) { try { m = maler(d.C, d.o); } catch { m = null; } if (!m) { postMessage('nein'); return; } m.mass(d.w, d.h); vor = start = performance.now(); postMessage('da'); lauf(); return; } if (!m) return; if (d.w) m.mass(d.w, d.h); if (d.tap) m.tippe(d.tap[0], d.tap[1]); if (d.t) m.springe(d.t); if (d.auf) m.auf(d.auf); if (d.wach) vor = performance.now(); if (d.stand) postMessage({ bilder, stufe }); if (d.weg) { weg = true; m.weg(); close(); } };`;
  let M = null, W = null, hoehe = [2, 2]; const O = { FS, WUCHS, kurz, ruhig }, ruf = (x) => { if (W) W.postMessage(x); else if (M) { if (x.w) M.mass(x.w, x.h); if (x.tap) M.tippe(...x.tap); if (x.t) M.springe(x.t); if (x.auf) M.auf(x.auf); if (x.weg) M.weg(); } };
  const mass = () => { const k = Math.min(1.35, devicePixelRatio || 1) * (innerWidth * innerHeight > 5e5 ? 0.8 : 1) * (W ? 1 : 0.8); hoehe = [Math.max(2, Math.round(innerWidth * k)), Math.max(2, Math.round(innerHeight * k))]; ruf({ w: hoehe[0], h: hoehe[1] }); };
  const selbst = () => { if (W) { W.onmessage = W.onerror = null; W.terminate(); W = null; const c = document.createElement('canvas'); C.replaceWith(c); C = c; } if (!M) { try { M = maler(C, O); } catch { M = null; } } mass(); };
  /** Kommt das Bild des eigenen Fadens wirklich an? Bleibt der Schirm dunkel, malt der Hauptfaden */
  const schau = (w, n) => setTimeout(() => { if (W !== w || weg) return; try { const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(C, 0, 0, 24, 24); const D = x.getImageData(0, 0, 24, 24).data; for (let i = 0; i < D.length; i += 4) if (D[i] + D[i + 1] + D[i + 2] > 60) return; } catch { return; } if (n) schau(w, n - 1); else selbst(); }, 900);
  const eigener = () => {   // geht nur, wo eine Leinwand abgegeben werden kann und der Faden sie dreidimensional bemalen darf (Safari ab 17)
    if (Q.has('auftakt-hand') || typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function' || !C.transferControlToOffscreen) return false;
    try { const g = new OffscreenCanvas(1, 1).getContext('webgl'); if (!g) return false; g.getExtension('WEBGL_lose_context')?.loseContext(); const u = URL.createObjectURL(new Blob([FADEN], { type: 'text/javascript' })), w = new Worker(u), l = C.transferControlToOffscreen(); W = w; mass(); let da = false; w.onmessage = ({ data: d }) => { if (d === 'da') { da = true; URL.revokeObjectURL(u); schau(w, 5); } else if (d === 'nein') selbst(); else if (d?.bilder) X.gemalt?.(d); }; w.onerror = (e) => { e.preventDefault?.(); if (!da) selbst(); }; w.postMessage({ C: l, o: O, w: hoehe[0], h: hoehe[1] }, [l]); setTimeout(() => { if (!da && W === w) selbst(); }, 3000); return true; } catch { return false; }
  };

  // ── Der Ton: liegt fertig bereit (assets/library/auftakt). Wo der Browser erst eine Berührung will, setzt er mit ihr ein
  const ROOT = new URL('../../assets/library/auftakt/', document.currentScript.src).href, A = { ctx: null, puffer: {}, an: false, laut: 0.9 }; try { const K = globalThis.AudioContext || globalThis.webkitAudioContext; A.ctx = K ? new K() : null; } catch { /* dann ohne Ton */ }
  if (A.ctx) { A.aus = A.ctx.createGain(); A.mus = A.ctx.createGain(); A.st = A.ctx.createGain(); { const v = Math.min(2, Math.max(0, Number(lies('terra.stimme') ?? 1))), b = A.ctx.createDynamicsCompressor(); A.st.gain.value = 1.4 * (v <= 1 ? v ** 1.5 : 1 + (v - 1) * 1.6); b.threshold.value = -7; b.knee.value = 6; b.ratio.value = 12; b.attack.value = 0.003; b.release.value = 0.2; A.aus.connect(b); b.connect(A.ctx.destination); } A.mus.connect(A.aus); A.st.connect(A.aus); const hol = (n) => fetch(ROOT + n).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => new Promise((ja, nein) => A.ctx.decodeAudioData(b, ja, nein))).then((b) => { A.puffer[n] = b; }).catch(() => {}); fetch(`${ROOT}zeiten.json`).then((r) => r.json()).then((j) => { A.zeiten = j; }).catch(() => {}); A.lade = kurz ? [hol('auftakt-kurz.mp3'), hol(`${de ? 'de' : 'en'}7.mp3`)] : [hol('auftakt-a.mp3').then(() => hol('auftakt-b.mp3')), ...[1, 2, 3, 4, 5, 6].map((i) => hol(`${de ? 'de' : 'en'}${i}.mp3`))]; }
  const spiel = (n, wo, { ab = 0, schleife = null, wann = 0 } = {}) => { const b = A.puffer[n]; if (!b || !A.ctx || A.ctx.state !== 'running') return null; const q = A.ctx.createBufferSource(); q.buffer = b; if (schleife) { q.loop = true; q.loopStart = schleife[0]; q.loopEnd = Math.min(b.duration, schleife[1]); } q.connect(wo); q.start(wann || A.ctx.currentTime, Math.min(ab, b.duration - 0.05)); return q; };
  const sprich = (nr) => { const n = `${de ? 'de' : 'en'}${nr}.mp3`, q = spiel(n, A.st); if (!q) return 0; const t = A.ctx.currentTime, g = A.mus.gain; g.cancelScheduledValues(t); g.setTargetAtTime(offen && !kurz ? A.zeiten?.duckenThema ?? 0.3 : A.zeiten?.ducken ?? 0.45, t, 0.18); g.setTargetAtTime(1, t + q.buffer.duration, 0.6); return q.buffer.duration; };
  const wecken = () => { if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().then(() => { const f = X.flug?.(); if (f > 0 && !A.b && A.ctx) { A.b = spiel(kurz ? 'auftakt-kurz.mp3' : 'auftakt-b.mp3', A.mus, { ab: f + (kurz ? 3 : 0), schleife: kurz ? null : A.zeiten?.b?.schleife }); A.b0 = A.ctx.currentTime - f; } }).catch(() => {}); };

  // ── Ablauf
  let t = 0, ab = null, letzte = 0, H = 0, offen = false, weg = false, satz = -1, tief = 0, zu = null; const X = { aktiv: true, kurz, ruhig, uebersprungen: false, bereit: false, de, A, spiel, sprich, get zeit() { return t; },
    /** Füllt der Auftakt noch den ganzen Bildschirm? Dann zeichnet die App dahinter nur das Nötigste (render/engine.js) */ get deckt() { return !weg; }, /** Wie weit das Licht schon aufgegangen ist, 0…1 */ get hell() { return H; }, /** Für Prüfungen: Zeitpunkte aller gemalten Bilder */ gemaltes: () => new Promise((ja) => { X.gemalt = ja; if (W) W.postMessage({ stand: 1 }); else ja({ bilder: null, stufe: 0 }); }) }, warten = [];
  /** Die Welt steht: Sobald der Gedanke zu Ende gedacht ist, geht das Licht auf. @returns {Promise} wenn es ganz hell ist */
  X.welt = () => new Promise((ja) => { X.bereit = true; warten.push(ja); });
  /** Zieht den Vorhang weg. ms: wie lange das Licht verweht */
  X.schluss = (ms = 1800) => { if (weg) return; weg = true; X.aktiv = false; merk('terra.auftakt.n', String((lies('terra.auftakt.n') | 0) + 1)); E.style.transition = `opacity ${ms}ms ease`; E.style.pointerEvents = 'none'; E.style.opacity = '0'; setTimeout(() => { E.remove(); removeEventListener('resize', mass); ruf({ weg: 1 }); }, ms + 80); };
  X.frei = () => { delete document.body.dataset.auftakt; };
  X.klangAus = (sek = 3) => { if (!A.ctx) return; const c = A.ctx, k = c.currentTime; A.aus.gain.setTargetAtTime(0, k, sek / 3); setTimeout(() => c.close().catch(() => {}), sek * 1000 + 1500); A.ctx = null; };
  B.addEventListener('click', (e) => { e.stopPropagation(); wecken(); X.uebersprungen = true; B.classList.remove('an'); B.textContent = de ? 'Gleich da …' : 'Almost there …'; B.classList.add('an'); });
  E.addEventListener('pointerdown', (e) => { if (e.target === B) return; wecken(); T.classList.remove('an'); const m = Math.min(innerWidth, innerHeight); ruf({ tap: [(e.clientX - innerWidth / 2) / m, (innerHeight / 2 - e.clientY) / m - 0.045] }); if (t < WUCHS - 0.4 && !kurz && !A.quelle) { t = WUCHS - 0.4; ruf({ t }); } });
  document.addEventListener('visibilitychange', () => { letzte = 0; if (!document.hidden) ruf({ wach: 1 }); });
  addEventListener('pointerdown', wecken, { passive: true });
  const bild = (jetzt, hand = 0) => {
    if (weg && E.style.opacity === '0' && !E.isConnected) return; const dt = hand || Math.min(W ? 1.2 : 0.05, letzte ? Math.max(0, jetzt - letzte) / 1000 : 0.016); letzte = jetzt; t += dt;
    if (A.ctx?.state === 'running' && !A.quelle && !offen) { const n = kurz ? 'auftakt-kurz.mp3' : 'auftakt-a.mp3', z = A.zeiten?.a?.schleife || [9, 17]; if (A.puffer[n]) { const ab = kurz ? Math.min(t, 2) : t < z[1] ? t : z[0] + ((t - z[0]) % (z[1] - z[0])); A.quelle = spiel(n, A.mus, { ab, schleife: kurz ? null : z }); A.t0 = A.ctx.currentTime - ab; if (kurz) leise(A.quelle, A.ctx.currentTime + 2.5 - ab, 0.25); } }
    if (!offen) { const i = S.findIndex(([a, b]) => t > a && t < b); if (i !== satz) { satz = i; if (i >= 0) { P.textContent = S[i][2]; P.classList.add('an'); sprich(S[i][3]); } else P.classList.remove('an'); } if (t > 2.4 && !X.uebersprungen) B.classList.add('an'); if (t > 3.1 && t < WUCHS && A.ctx && A.ctx.state !== 'running') T.classList.add('an'); else T.classList.remove('an'); }
    if (X.bereit && !offen && ab === null && (X.uebersprungen || t > MIND)) ab = t + vorlauf(); if (!offen && ab !== null && t >= ab) { offen = true; P.classList.remove('an'); B.classList.remove('an'); T.classList.remove('an'); zu = X.uebersprungen ? 0.9 : kurz ? 1.4 : 2; tief = 0; ruf({ auf: zu }); X.aufgehen?.(zu); }
    if (offen && H < 1) { tief += dt; H = Math.min(1, tief / zu); if (H >= 1) for (const f of warten.splice(0)) f(); }
    M?.bild(dt);
    if (E.isConnected && !hand) requestAnimationFrame(bild);
  };
  /** Blendet eine Quelle aus und hält sie an */
  const leise = (q, wann, weich = 0.06) => { if (!q || !A.ctx) return; const g = A.ctx.createGain(); q.disconnect(); q.connect(g); g.connect(A.mus); g.gain.setValueAtTime(1, wann); g.gain.setTargetAtTime(0, wann, weich); q.stop(wann + weich * 8); };
  /**
   * Wann geht das Licht auf? Die Musik darf nur an bestimmten Stellen weitergehen, und der große Akkord soll genau dann kommen,
   * wenn es hell ist. Setzt den zweiten Teil auf die Tonuhr. @returns Sekunden bis zum Öffnen
   */
  const vorlauf = () => {
    const c = A.ctx, B = A.puffer[kurz ? 'auftakt-kurz.mp3' : 'auftakt-b.mp3'], hell = X.uebersprungen ? 0.9 : kurz ? 1.4 : 2; if (!c || c.state !== 'running' || !B) return 0; const jetzt = c.currentTime; if (kurz || X.uebersprungen || !A.quelle) { const auf = kurz ? A.zeiten?.kurz?.auf ?? 3 : 0, wann = kurz ? jetzt + 0.02 : jetzt + hell; if (A.quelle) leise(A.quelle, kurz ? jetzt : wann, 0.12); A.b = spiel(kurz ? 'auftakt-kurz.mp3' : 'auftakt-b.mp3', A.mus, { wann, ab: kurz ? auf - hell : 0, schleife: kurz ? null : A.zeiten?.b?.schleife }); A.b0 = jetzt + hell; return 0; }
    const z = A.zeiten?.a || {}, [von, bis] = z.schleife || [9, 17], n = jetzt - A.t0, m = n < bis ? n : von + ((n - von) % (bis - von)), G = z.grenzen || [bis], g = [...G, ...G.map((x) => x + bis - von)].find((x) => x - m > hell - 0.1) ?? bis, wann = jetzt + g - m; A.b = spiel('auftakt-b.mp3', A.mus, { wann, schleife: A.zeiten?.b?.schleife }); A.b0 = wann; leise(A.quelle, wann); return Math.max(0, g - m - hell);
  };
  addEventListener('resize', mass); if (!eigener()) selbst(); X.bild = bild; globalThis.__auftakt = X; if (Q.has('auftakt-hand')) X.hand = (d) => bild(performance.now(), d); else requestAnimationFrame(bild);
  // Kommt die App nicht hoch, darf der Vorhang nicht ewig hängen
  if (!Q.has('auftakt-hand')) setTimeout(() => { if (X.aktiv && !X.bereit) { X.schluss(900); X.frei(); } }, 60000);
})();
