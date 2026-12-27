#!/usr/bin/env python3
"""Vergleicht zwei Stände der App unter gleichen Bedingungen und schreibt daraus docs/messung.md.

  messen.py messe <marke|commit|jetzt> [--stufe medium] [--teil laden,land,kueste,fahrt,anteile,regler] [--bilder N]
  messen.py paar <marke> <marke>       [--stufe medium]      Bildzeiten beider Stände im Wechsel, Bild für Bild; rund eine Viertelstunde
  messen.py bericht <marke> <marke>    [--stufe medium]

Jeder Stand wird aus git in ein eigenes Verzeichnis ausgepackt und von hier ausgeliefert; „jetzt“ ist die Arbeitskopie. Das Ergebnis liegt als Zahlen in
tools/messen/werte/, darum muss der alte Stand nur einmal gemessen werden. Teile lassen sich einzeln und nacheinander messen, jeder dauert unter fünf Minuten.

Gleich gehalten werden: Fenster 390 × 844 bei zwei Bildpunkten je Punkt, innere Auflösung (der Regler ist angehalten; weicht sie ab, bricht die Messung ab),
Ort, Blick, Tageszeit, Wetter und der Zeitschritt. Gezeichnet wird mit SwiftShader auf dem Prozessor. Zeichenbefehle, Dreiecke, Programme, Texturen und Speicher
gelten für jedes Gerät; Bildzeiten hier taugen nur zum Vergleich der beiden Stände auf demselben Rechner, für ein Telefon sagen sie nichts.

Ein gemieteter Rechner ist nicht immer gleich schnell: Derselbe Stand brauchte eine Stunde später ein Viertel mehr. Darum laufen für die Bildzeiten beide Stände
gleichzeitig in zwei Browsern und zeichnen abwechselnd je vier Bilder („paar“). Was der Rechner gerade tut, trifft dann beide.

Braucht Python mit Playwright und Google Chrome. Kein Netz."""
import argparse, functools, http.server, json, os, re, shutil, socketserver, statistics as st, subprocess, sys, tempfile, threading, time
from datetime import date
from playwright.sync_api import sync_playwright

HIER = os.path.dirname(os.path.abspath(__file__)); WURZEL = os.path.dirname(os.path.dirname(HIER)); WERTE = os.path.join(HIER, 'werte'); os.environ.setdefault('NO_PROXY', '127.0.0.1,localhost')
ANSICHTEN = json.load(open(os.path.join(HIER, 'ansichten.json'), encoding='utf-8')); TEILE = ['laden', 'land', 'kueste', 'fahrt', 'anteile', 'regler']
CHROME = next((p for p in (os.environ.get('CHROME'), '/usr/bin/google-chrome', '/usr/bin/chromium') if p and os.path.exists(p)), None)
FLAGGEN = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc']

# Zählt an den WebGL-Aufrufen mit, was auf der Grafikkarte liegt: Texturen mit Verkleinerungen, Puffer, Zwischenbilder
ZAEHLER = r"""(()=>{const P=WebGL2RenderingContext.prototype,W=(k,f)=>{const o=P[k];P[k]=function(...a){f.call(this,...a);return o.apply(this,a)}},T=new Map(),B=new Map(),R=new Map();let tex={},unit=0,buf={},rb=null;const BY={0x8229:1,0x822B:2,0x8051:3,0x8058:4,0x8C43:4,0x8C41:3,0x822D:2,0x822F:4,0x881A:8,0x881B:6,0x822E:4,0x8230:8,0x8814:16,0x8C3A:4,0x8C3D:4,0x81A5:2,0x81A6:4,0x8CAC:4,0x88F0:4,0x8CAD:8,0x1908:4,0x1907:3,0x1903:1,0x8D9F:1,0x8D70:16,0x8D7C:4,0x8D62:2,0x8059:4,0x9278:1,0x9274:.5},by=(f)=>BY[f]??4;
W('activeTexture',(u)=>{unit=u});W('bindTexture',(t,x)=>{tex[unit+'|'+t]=x});const akt=(t)=>{const b=t>=0x8515&&t<=0x851A?0x8513:t;return tex[unit+'|'+b]};
W('texStorage2D',(t,l,f,w,h)=>{const x=akt(t);if(x){let s=0;for(let i=0;i<l;i++)s+=Math.max(1,w>>i)*Math.max(1,h>>i);T.set(x,s*by(f)*(t===0x8513?6:1));x.__fest=l>1}});W('texStorage3D',(t,l,f,w,h,d)=>{const x=akt(t);if(x){let s=0;for(let i=0;i<l;i++)s+=Math.max(1,w>>i)*Math.max(1,h>>i)*(t===0x806F?Math.max(1,d>>i):d);T.set(x,s*by(f));x.__fest=l>1}});
const M=new Set();W('texImage2D',function(t,l,f,...r){const x=akt(t);if(!x||l>0)return;let w,h;if(r.length>=6){w=r[0];h=r[1]}else{const q=r[2];w=q?.width||0;h=q?.height||0}T.set(x,w*h*by(f)*(t>=0x8515&&t<=0x851A?6:1));M.delete(x)});W('texImage3D',(t,l,f,w,h,d)=>{const x=akt(t);if(x&&!l){T.set(x,w*h*d*by(f));M.delete(x)}});W('generateMipmap',(t)=>{const x=akt(t);if(T.has(x)&&!M.has(x)&&!x.__fest){T.set(x,T.get(x)*1.333);M.add(x)}});
W('deleteTexture',(x)=>{T.delete(x)});W('bindBuffer',(t,x)=>{buf[t]=x});W('bufferData',(t,d)=>{const x=buf[t];if(x)B.set(x,typeof d==='number'?d:d?.byteLength||0)});W('deleteBuffer',(x)=>{B.delete(x)});W('bindRenderbuffer',(t,x)=>{rb=x});W('renderbufferStorage',(t,f,w,h)=>{if(rb)R.set(rb,w*h*by(f))});W('renderbufferStorageMultisample',(t,s,f,w,h)=>{if(rb)R.set(rb,w*h*by(f)*Math.max(1,s))});W('deleteRenderbuffer',(x)=>{R.delete(x)});
window.__mb=()=>{const s=(M)=>{let q=0;for(const v of M.values())q+=v;return +(q/1048576).toFixed(1)};return {texturen:s(T),puffer:s(B),zwischen:s(R)}}})();try{localStorage.setItem('terra.auftakt','aus')}catch{}"""

HILF = r"""window.__M={
 /** Woraus die Zeit eines Bilds besteht, während sich alles bewegt: Welt (Spiel, Gelände, Bewuchs), Hochladen, Übersetzen, Absetzen der Befehle, Bildpunkte. Dazu, was der Rechenfaden der Bauhütte baut */
 async anteile(n,dt){const a=__terra,e=a.engine,g=e.renderer.getContext(),B=a.genesis.spiel.bauh,E={welt:[],hoch:[],ueber:[],ab:[],punkte:[],mb:[],bau:[]},weg=[];let H=0,U=0,by=0,R=0,innen=0,Hr=0,Ur=0;
  const um=(L,f)=>{for(const k of L){const o=g[k];if(!o)continue;g[k]=function(...x){const t=performance.now();try{return o.apply(g,x)}finally{f(performance.now()-t,x)}};weg.push(()=>{delete g[k]})}},gr=(x)=>{let s=0;for(const q of x)if(q&&q.byteLength)s=Math.max(s,q.byteLength);return s};
  um(['bufferData','bufferSubData','texImage2D','texSubImage2D','texImage3D','texSubImage3D','texStorage2D','texStorage3D','generateMipmap'],(t,x)=>{H+=t;by+=gr(x);if(innen)Hr+=t});um(['compileShader','linkProgram','getProgramParameter','getShaderParameter','getProgramInfoLog','getShaderInfoLog','getActiveUniform','getActiveAttrib'],(t)=>{U+=t;if(innen)Ur+=t});
  const rw=e.renderWorld;e.renderWorld=function(...x){const t=performance.now();innen=1;try{return rw.apply(e,x)}finally{innen=0;R+=performance.now()-t}};weg.push(()=>{delete e.renderWorld});const J=new Map(),re=B._rechne,ko=B._kommt;B._rechne=function(...x){const r=re.apply(B,x);J.set(B.nr,performance.now());return r};B._kommt=function(q){const t=J.get(q.nr);if(t){E.bau.push(performance.now()-t);J.delete(q.nr)}return ko.apply(B,arguments)};weg.push(()=>{delete B._rechne;delete B._kommt});
  try{for(let i=0;i<n;i++){H=U=by=R=Hr=Ur=0;const t0=performance.now();a.step(dt);const t1=performance.now();__M.fertig();const t2=performance.now();E.hoch.push(H);E.ueber.push(U);E.ab.push(Math.max(0,R-Hr-Ur));E.welt.push(Math.max(0,t1-t0-R-(H-Hr)-(U-Ur)));E.punkte.push(t2-t1);E.mb.push(by/1048576);await new Promise((r)=>setTimeout(r,0))}}finally{for(const f of weg)f()}return E},
 async lauf(n,dt,zeichne){const a=__terra,e=a.engine;if(!zeichne)e.renderWorld=()=>{};try{for(let i=0;i<n;i++){a.step(dt);if(i%4===3)await new Promise((r)=>setTimeout(r,0))}}finally{if(!zeichne)delete e.renderWorld}},
 // Der Regler steht still, die innere Auflösung ist in beiden Ständen dieselbe
 gleich(k){const e=__terra.engine,g=e.governor;g.sample=()=>null;g.ratio=Math.min(k,g.out);if(g.temporal)e.post.setScale(g.ratio/g.out);return e.usePost?[e.post.iw,e.post.ih,e.post.w,e.post.h]:[e.renderer.domElement.width,e.renderer.domElement.height,e.renderer.domElement.width,e.renderer.domElement.height]},
 stell(s){const a=__terra,w=a.world,p=a.player;if(a.autopilot)a.autopilot.active=false;const g=w.ground(s.x,s.z);let y=s.y!==undefined?s.y:g+(s.agl||0);if(s.under!==undefined)y=Math.max(w.bed(s.x,s.z)+0.6,(w.own?.snap.land.sea||0)-s.under);p.spawn(s.x,s.z,y,s.b||0,s.mode||'glide');if(s.under!==undefined){p.under=true;p.depth=s.under}p._halt=y;a.rig.pitch=s.p??0.2;a.rig.zoom=s.zoom||6;a.rig.snap(p);a.rig.bearing=s.b||0;p.vel.x=p.vel.y=p.vel.z=0;a.engine.cut?.();if(s.uhr!==undefined&&a.genesis.spiel.leben)a.genesis.spiel.phase=s.uhr-(a.genesis.spiel.leben.t%24)},
 async baue(s){const a=__terra,P=a.world.own,p=a.player,halt=()=>{p.pos.x=s.x;p.pos.z=s.z;p.pos.y=p._halt};if(P)P.eilig=true;for(let i=0;i<(s.setz||80);i++){await __M.lauf(1,0.05,false);halt()}if(P)P.eilig=false;await __M.lauf(4,0.05,false);halt();a.rig.snap(p);a.rig.bearing=s.b||0;a.rig.pitch=s.p??0.2},
 fertig(){const g=__terra.engine.renderer.getContext(),px=(__M.px||=new Uint8Array(4));g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px)},
 /** Vier Bilder am Stück, davor eines zum Warmwerden: So kommt jede Schattenkarte einmal an die Reihe */
 async reihe(vor,n,dt){const a=__terra,Z=[];for(let i=0;i<vor;i++){a.step(dt);__M.fertig()}for(let i=0;i<n;i++){const t0=performance.now();a.step(dt);__M.fertig();Z.push(performance.now()-t0)}return Z},
 /** n Bilder: Bildzeit bis zum letzten Bildpunkt, Anteil des Hauptfadens, Befehle und Dreiecke samt Schatten; danach m Bilder, deren Zeichenbefehle ins Leere gehen: reine Rechenzeit in JavaScript */
 async messe(n,m,dt,vor=8){const a=__terra,r=a.engine.renderer,g=r.getContext(),E={zeit:[],faden:[],js:[],rufe:[],drei:[]},auto=r.info.autoReset;for(let i=0;i<vor;i++){a.step(dt);__M.fertig()}r.info.autoReset=false;try{for(let i=0;i<n;i++){r.info.reset();const t0=performance.now();a.step(dt);const t1=performance.now();__M.fertig();const t2=performance.now();E.zeit.push(t2-t0);E.faden.push(t1-t0);E.rufe.push(r.info.render.calls);E.drei.push(r.info.render.triangles);if(i%4===3)await new Promise((q)=>setTimeout(q,0))}
  const L=['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'];for(const k of L)g[k]=()=>{};try{for(let i=0;i<m;i++){const t0=performance.now();a.step(dt);E.js.push(performance.now()-t0);if(i%8===7)await new Promise((q)=>setTimeout(q,0))}}finally{for(const k of L)delete g[k]}}finally{r.info.autoReset=auto}
  globalThis.gc?.();await new Promise((q)=>setTimeout(q,50));return {...E,programme:r.info.programs.length,texturen:r.info.memory.textures,netze:r.info.memory.geometries,karte:__mb(),js_mb:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null}},
};"""


def git(*a): return subprocess.run(['git', '-C', WURZEL, *a], capture_output=True, text=True, check=True).stdout.strip()


class Stand:
    """Ein Stand der App, ausgepackt und ausgeliefert"""
    def __init__(self, marke):
        self.marke = marke; self.ordner = tempfile.mkdtemp(prefix='messen-')
        if marke == 'jetzt': self.commit = git('rev-parse', '--short', 'HEAD') + ('+' if git('status', '--porcelain', 'app') else ''); os.symlink(os.path.join(WURZEL, 'app'), os.path.join(self.ordner, 'Terra112'))
        else:
            self.commit = git('rev-parse', '--short', f'{marke}^{{commit}}'); os.makedirs(os.path.join(self.ordner, 'aus')); a = subprocess.Popen(['git', '-C', WURZEL, 'archive', self.commit, 'app'], stdout=subprocess.PIPE); subprocess.run(['tar', '-x', '-C', os.path.join(self.ordner, 'aus')], stdin=a.stdout, check=True); a.wait(); os.symlink(os.path.join(self.ordner, 'aus', 'app'), os.path.join(self.ordner, 'Terra112'))
        class H(http.server.SimpleHTTPRequestHandler):
            extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json'}
            def log_message(self, *a): pass
        class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
        self.server = S(('127.0.0.1', 0), functools.partial(H, directory=self.ordner)); threading.Thread(target=self.server.serve_forever, daemon=True).start(); self.url = f'http://127.0.0.1:{self.server.server_address[1]}/Terra112/'
    def zu(self): self.server.shutdown(); shutil.rmtree(self.ordner, ignore_errors=True)


class Seite:
    def __init__(self, pw, stand, mehr, stufe, breite=390, hoehe=844, dpr=2, test=True, vorweg=''):
        self.b = pw.chromium.launch(executable_path=CHROME, args=FLAGGEN); c = self.b.new_context(viewport={'width': breite, 'height': hoehe}, device_scale_factor=dpr, has_touch=True, is_mobile=True, locale='de-DE'); self.p = p = c.new_page(); self.fehler = []
        p.on('pageerror', lambda e: self.fehler.append(str(e)[:300])); p.on('console', lambda m: self.fehler.append(m.text[:300]) if m.type == 'error' and 'Failed to load resource' not in m.text else None); c.add_init_script(ZAEHLER + vorweg)
        p.goto(f"{stand.url}?{'test&' if test else ''}lang=de&q={stufe}{mehr}", wait_until='commit'); self.wahr("window.__terra&&__terra.genesis&&__terra.genesis.spiel&&['orbit','world'].includes(__terra.state)", 90); p.evaluate(HILF)
    def js(self, f, a=None): return self.p.evaluate(f, a) if a is not None else self.p.evaluate(f)
    def wahr(self, f, s, takt=150): self.p.wait_for_function(f, timeout=s * 1000, polling=takt)
    def zu(self): self.b.close()


def zahlen(L):
    S = sorted(L); q = lambda t: S[min(len(S) - 1, int(t * len(S)))] if S else 0
    return {'n': len(S), 'median': round(q(.5), 1), 'p95': round(q(.95), 1), 'p99': round(q(.99), 1), 'max': round(S[-1], 1) if S else 0}
def fasse(r):
    f, z = zahlen(r['faden']), zahlen(r['zeit']); return {'zeit': z, 'faden': f, 'js': zahlen(r['js']), 'anteil': round(100 * f['median'] / max(z['median'], .01)), 'rufe': zahlen(r['rufe']), 'drei': zahlen(r['drei']), **{k: r[k] for k in ('programme', 'texturen', 'netze', 'karte', 'js_mb')}}


def miss_land(pw, stand, o):
    """Vier Ansichten in der Welt, in der man ankommt"""
    s = Seite(pw, stand, '', o.stufe); s.js("()=>{if(__terra.state==='orbit')__terra.genesis.enter()}"); s.wahr("__terra.state==='world'||(__M.lauf(6,0.05,false),false)", 200, 120); innen = s.js("()=>__M.gleich(1.08)"); R = {}
    for a in [a for a in ANSICHTEN if a['welt'] == 'lusome']: s.js("(s)=>{__M.stell(s)}", a); s.js("(s)=>__M.baue(s)", a); R[a['n']] = {**fasse(s.js("(n)=>__M.messe(n,60,1/60)", o.bilder)), 'innen': innen}; print(a['n'], R[a['n']]['zeit'], R[a['n']]['rufe']['median'], round(R[a['n']]['drei']['median']), flush=True); bild(s, stand, a['n'], o)
    F = s.fehler; s.zu(); return {'ansichten': R, 'fehler': F}
def zur_kueste(pw, stand, o, t='0'):
    s = Seite(pw, stand, f'&pruefung=kueste&t={t}&licht=mittag', o.stufe); s.wahr("(__terra.genesis.pruefung&&__terra.genesis.pruefung.bereit)||(__M.lauf(3,0.05,false),false)", 240); return s, s.js("()=>__M.gleich(1.08)")
def miss_kueste(pw, stand, o):
    """Vier Ansichten an der Kalkküste; die Höhle nur, wo es sie schon gibt"""
    s, innen = zur_kueste(pw, stand, o); R = {}
    for a in [a for a in ANSICHTEN if a['welt'] != 'lusome']:
        if a['welt'] == 'hoehle':
            if not s.js("()=>!!__terra.genesis.spiel.schoepf.region?.hplan"): R[a['n']] = None; continue
            s.js("()=>{__terra.genesis.spiel.schoepf.region.inHoehle('tor')}"); s.wahr("(__terra.genesis.unten&&!__terra.genesis.spiel.tiefe.geht)||(__M.lauf(3,0.05,false),false)", 120); s.js("()=>__M.lauf(70,0.05,false)"); s.js("()=>{__terra.rig.pitch=0.06;__terra.rig.zoom=5}")
        elif 'fahrt' in a: s.js("(t)=>{const P=__terra.genesis.pruefung;P.halt=t;P.t=t*29;if(!P.an)P.fuehre();return __M.lauf(110,0.05,false)}", a['fahrt'])
        else: s.js("()=>{const P=__terra.genesis.pruefung;if(P.an)P.ende()}"); s.js("(s)=>{__M.stell(s)}", a); s.js("(s)=>__M.baue(s)", a)
        R[a['n']] = {**fasse(s.js("(n)=>__M.messe(n,60,1/60)", o.bilder)), 'innen': innen}; print(a['n'], R[a['n']]['zeit'], R[a['n']]['rufe']['median'], round(R[a['n']]['drei']['median']), flush=True); bild(s, stand, a['n'], o)
    F = s.fehler; s.zu(); return {'ansichten': R, 'fehler': F}
def miss_fahrt(pw, stand, o):
    """Die Messfahrt (pruefung/index.js), 29 Sekunden in Schritten von einer Zehntelsekunde"""
    s, innen = zur_kueste(pw, stand, o); s.js("()=>{const P=__terra.genesis.pruefung;P.halt=0;P.t=0;if(!P.an)P.fuehre();return __M.lauf(110,0.05,false)}"); s.js("()=>{const P=__terra.genesis.pruefung;P.halt=null;P.t=0}")
    r = fasse(s.js("()=>__M.messe(286,0,0.1,2)")); r['innen'] = innen; print('fahrt', r['zeit'], r['rufe'], r['drei'], flush=True); F = s.fehler; s.zu(); return {'fahrt': r, 'fehler': F}
def miss_anteile(pw, stand, o):
    """Dieselbe Fahrt noch einmal, jeder Teil eines Bilds einzeln gestoppt"""
    s, innen = zur_kueste(pw, stand, o); s.js("()=>{const P=__terra.genesis.pruefung;P.halt=0;P.t=0;if(!P.an)P.fuehre();return __M.lauf(110,0.05,false)}"); s.js("()=>{const P=__terra.genesis.pruefung;P.halt=null;P.t=0}")
    E = s.js("()=>__M.anteile(286,0.1)"); r = {k: zahlen(E[k]) for k in ('welt', 'hoch', 'ueber', 'ab', 'punkte', 'bau')}; r['mb'] = {**zahlen(E['mb']), 'summe': round(sum(E['mb']), 1)}; r['innen'] = innen; print('anteile', {k: (v['median'], v['p95']) for k, v in r.items() if isinstance(v, dict)}, flush=True); F = s.fehler; s.zu(); return {'anteile': r, 'fehler': F}
MASS, ZEITLUPE = 6, 3
def miss_regler(pw, stand, o):
    """Die Fahrt im gewöhnlichen Lauf mit arbeitender Regelung. Software-Grafik ist so langsam, dass die Regelung nur ihr letztes Mittel kennt. Damit sie dort arbeitet, wo sie auf
    einem Telefon arbeitet, bekommt sie ein Sechstel der Zeit gemeldet, als wäre die Grafik sechsmal so schnell; die Fahrt läuft in Zeitlupe, damit ihr genug Bilder bleiben"""
    s = Seite(pw, stand, '&pruefung=kueste&t=0&licht=mittag', o.stufe, 195, 422, 1, test=False); s.wahr("__terra.genesis.pruefung&&__terra.genesis.pruefung.bereit", 240, 50); s.p.wait_for_timeout(5000)
    s.js("""([K,L])=>{const a=__terra,P=a.genesis.pruefung,g=a.engine.governor,alt=Object.getPrototypeOf(a)._tick,R=window.__R={z:[],f:[],k:[],s:[],st:[],von:g.min,bis:g.max};if(P.an)P.ende();P.fuehre();P.halt=null;P.t=0;const G=a.guide,tick=G.tick;G.tick=(dt)=>{if(P.t<28.9)tick(dt/L);else R.fertig=true};
      for(const [o,n] of [[a,'_guardTick'],[a.genesis,'report'],[a.engine,'tick']]){const f=Object.getPrototypeOf(o)[n];o[n]=function(ms){return f.call(this,ms/K)}}let l=0;
      a._tick=function(now){const t=performance.now();if(l&&!R.fertig)R.z.push((now-l)/K);l=now;alt.call(a,now);if(R.fertig)return;R.f.push(performance.now()-t);R.k.push(g.ratio);R.s.push((a.evolution||a.genesis.evo)?.steer?.levelOf?.()??1);R.innen=a.engine.usePost?[a.engine.post.iw,a.engine.post.ih]:null;R.st.push(a.engine.level)}}""", [MASS, ZEITLUPE]); s.wahr("__R.fertig", 600, 500); R = s.js("()=>__R"); m = lambda L: round(sorted(L)[len(L) // 2], 2); h = len(R['s']) // 2
    r = {'mass': MASS, 'zeit': zahlen(R['z']), 'faden': zahlen(R['f']), 'anfang': round(R['k'][0], 2), 'ende': round(R['k'][-1], 2), 'mitte': m(R['k']), 'von': R['von'], 'bis': R['bis'], 'pegel': [round(R['s'][0], 2), m(R['s'][h:]), round(R['s'][-1], 2)], 'innen': R['innen'], 'stufen': [R['st'][0], R['st'][-1]], 'haelfte': zahlen(R['z'][h:])}; print('regler', r, flush=True); F = s.fehler; s.zu(); return {'regler': r, 'fehler': F}
def miss_laden(pw, stand, o):
    """Vom Aufruf der Adresse bis zur stehenden Küste, im gewöhnlichen Lauf und in einem kleinen Fenster, damit vor allem der Hauptfaden zählt"""
    horch = "window.__lt=[];new PerformanceObserver((l)=>{for(const e of l.getEntries())__lt.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({entryTypes:['longtask']});"
    s = Seite(pw, stand, '&pruefung=kueste&t=0&licht=mittag', o.stufe, 195, 422, 1, test=False, vorweg=horch); s.wahr("__terra.state==='world'", 240, 50); welt = s.js("()=>performance.now()"); s.wahr("__terra.genesis.pruefung&&__terra.genesis.pruefung.bereit", 240, 50); da = s.js("()=>performance.now()"); s.p.wait_for_timeout(6000); L = [d for t, d in s.js("()=>__lt") if t < da + 6000]
    r = {'welt_ms': round(welt), 'bauten': s.js("()=>__terra.genesis.spiel.bauh.s.L.length"), 'bis_ms': round(da), 'ueber50': sum(1 for d in L if d > 50), 'summe_ms': sum(L), 'laengste_ms': max(L, default=0), 'programme': s.js("()=>__terra.engine.renderer.info.programs.length")}
    # Zweiter Besuch im selben Browser: Dateien, Bibliothek und Welt liegen jetzt auf dem Gerät
    s.p.wait_for_timeout(15000); s.p.reload(wait_until='commit'); s.wahr("window.__terra&&__terra.state==='world'", 240, 50); welt = s.js("()=>performance.now()"); s.wahr("__terra.genesis&&__terra.genesis.pruefung&&__terra.genesis.pruefung.bereit", 240, 50); da = s.js("()=>performance.now()"); s.p.wait_for_timeout(6000); L = [d for t, d in s.js("()=>__lt") if t < da + 6000]; r['erneut'] = {'welt_ms': round(welt), 'bis_ms': round(da), 'ueber50': sum(1 for d in L if d > 50), 'summe_ms': sum(L), 'laengste_ms': max(L, default=0)}
    print('laden', r, flush=True); F = s.fehler; s.zu(); return {'laden': r, 'fehler': F}


def paarweise(S, runden, vor, n, dt):
    """Beide Stände zeichnen im Wechsel; wer anfängt, wechselt auch. @returns Zeiten beider und das Verhältnis je Runde"""
    Z = [[], []]; V = []
    for i in range(runden):
        q = [0, 0]
        for k in ((0, 1) if i % 2 else (1, 0)): t = S[k].js("([v,n,dt])=>__M.reihe(v,n,dt)", [vor, n, dt]); Z[k] += t; q[k] = sum(t)
        V.append(q[1] / q[0])
    V.sort(); return {'alt': zahlen(Z[0]), 'neu': zahlen(Z[1]), 'mal': round(st.median(V), 3), 'von': round(V[len(V) // 4], 3), 'bis': round(V[(3 * len(V)) // 4], 3), 'summe': round(sum(Z[1]) / sum(Z[0]), 3), 'runden': runden}
def paar(o):
    ST = [Stand(o.alt), Stand(o.neu)]; W = {'alt': ST[0].commit, 'neu': ST[1].commit, 'am': date.today().isoformat(), 'ansichten': {}}; f = os.path.join(WERTE, f'paar-{o.stufe}.json')
    def beide(js, a=None): return [s.js(js, a) if a is not None else s.js(js) for s in S]
    try:
        with sync_playwright() as pw:
            S = [Seite(pw, q, '', o.stufe) for q in ST]
            for s in S: s.js("()=>{if(__terra.state==='orbit')__terra.genesis.enter()}"); s.wahr("__terra.state==='world'||(__M.lauf(6,0.05,false),false)", 240, 120)
            innen = beide("()=>__M.gleich(1.08)"); assert innen[0] == innen[1], innen
            for a in [a for a in ANSICHTEN if a['welt'] == 'lusome']:
                beide("(s)=>{__M.stell(s)}", a); beide("(s)=>__M.baue(s)", a); beide("()=>__M.reihe(0,6,1/60)"); W['ansichten'][a['n']] = paarweise(S, 12, 1, 4, 1 / 60); print(a['n'], W['ansichten'][a['n']], flush=True)
            for s in S: s.zu()
            S = [zur_kueste(pw, q, o)[0] for q in ST]
            for a in [a for a in ANSICHTEN if a['welt'] not in ('lusome', 'hoehle')]:
                if 'fahrt' in a: beide("(t)=>{const P=__terra.genesis.pruefung;P.halt=t;P.t=t*29;if(!P.an)P.fuehre();return __M.lauf(110,0.05,false)}", a['fahrt'])
                else: beide("()=>{const P=__terra.genesis.pruefung;if(P.an)P.ende()}"); beide("(s)=>{__M.stell(s)}", a); beide("(s)=>__M.baue(s)", a)
                beide("()=>__M.reihe(0,6,1/60)"); W['ansichten'][a['n']] = paarweise(S, 12, 1, 4, 1 / 60); print(a['n'], W['ansichten'][a['n']], flush=True)
            for s in S: s.zu()
            S = [zur_kueste(pw, q, o)[0] for q in ST]; beide("()=>{const P=__terra.genesis.pruefung;P.halt=0;P.t=0;if(!P.an)P.fuehre();return __M.lauf(110,0.05,false)}"); beide("()=>{const P=__terra.genesis.pruefung;P.halt=null;P.t=0}")
            W['fahrt'] = paarweise(S, 72, 0, 4, 0.1); print('fahrt', W['fahrt'], flush=True); F = [q.fehler for q in S]
            for s in S: s.zu()
            json.dump(W, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print('Meldungen', F)
    finally:
        for q in ST: q.zu()


def bild(s, stand, n, o):
    if o.bild: os.makedirs(o.bild, exist_ok=True); s.p.screenshot(path=os.path.join(o.bild, f'{stand.marke} {n}.png'))
def datei(marke, stufe): return os.path.join(WERTE, f"{re.sub(r'[^A-Za-z0-9]+', '-', marke)}-{stufe}.json")


def messe(o):
    os.makedirs(WERTE, exist_ok=True); stand = Stand(o.marke); f = datei(o.marke, o.stufe); W = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}
    if W.get('commit') != stand.commit: W = {}
    W.update(marke=o.marke, commit=stand.commit, stufe=o.stufe, am=date.today().isoformat(), grafik='SwiftShader (Software)', kerne=os.cpu_count()); W.setdefault('ansichten', {})
    try:
        with sync_playwright() as pw:
            for t in o.teil.split(','):
                t0 = time.time(); r = {'laden': miss_laden, 'land': miss_land, 'kueste': miss_kueste, 'fahrt': miss_fahrt, 'anteile': miss_anteile, 'regler': miss_regler}[t](pw, stand, o); W['ansichten'].update(r.pop('ansichten', {})); F = r.pop('fehler'); W.update(r)
                if F: W.setdefault('fehler', {})[t] = list(dict.fromkeys(F))[:6]; print('Meldungen', F[:4])
                json.dump(W, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print(t, 'fertig nach', round(time.time() - t0), 's', flush=True)
    finally: stand.zu()


OFFEN = """## Was nur ein echtes Gerät zeigt – offen

| Offen | Warum hier nicht messbar | So lässt es sich messen |
|---|---|---|
| Bilder je Sekunde und Grafikzeit auf dem iPhone 13 | Hier rechnet der Prozessor jeden Bildpunkt | Menü → GENESIS → Kalkküste → „Messfahrt“, Text kopieren |
| Wärme und Drosselung | Kein Gehäuse, kein Akku | dort „Dauerlauf, 15 Minuten“ |
| Speichergrenze von Safari | Chrome beendet keine Seite wegen Grafikspeicher | Messfahrt, danach zehn Minuten spielen; lädt die Seite von selbst neu, war es zu viel |
| Übersetzen der Schattierer unter Metal | ANGLE übersetzt hier für SwiftShader | kalter Start in der Messfahrt, erste Zeile |
| Takt des Bildschirms, Ruckler durch das System | Hier gibt es keinen Bildtakt | Messfahrt: Bilder über 33 ms und über 50 ms |

Bis diese Werte vorliegen, ist jede Aussage über die Geschwindigkeit auf einem Telefon eine Schätzung.
"""


ARTEN = """## Ziel, Schätzung, gemessen

| Was | Art |
|---|---|
| 30 stabile Bilder je Sekunde im Sparprofil (33,3 ms je Bild) | **Ziel** aus dem Auftrag, auf keinem Telefon geprüft |
| 60 Bilder je Sekunde im starken Profil (16,7 ms je Bild) | **Ziel** aus dem Auftrag, auf keinem Telefon geprüft |
| Grafikspeicher | **Schätzung**, gezählt an den WebGL-Aufrufen |
| Zeichenbefehle, Dreiecke, Programme, Texturen, hochgeladene Megabyte | **gemessen**, gilt für jedes Gerät |
| Rechenzeit im Hauptfaden und im Rechenfaden der Bauhütte | **gemessen** auf diesem Computer; ein Telefon ist anders schnell |
| Bildzeiten | **gemessen**, aber mit Software-Grafik: nur zum Vergleich der beiden Spalten |
| Zeit auf der Grafikkarte | **offen**, hier gibt es keine; gestoppt ist stattdessen, wie lange der Prozessor an den Bildpunkten rechnet |
"""


def bericht(o):
    A, B = (json.load(open(datei(m, o.stufe), encoding='utf-8')) for m in (o.alt, o.neu)); k = lambda x: f'{round(x / 1000)}k'; T = []; d = lambda a, b: '–' if not a else f'{round(100 * (b - a) / a):+d} %'
    for a in ANSICHTEN:
        x, y = A['ansichten'].get(a['n']), B['ansichten'].get(a['n'])
        if x and y and x['innen'] != y['innen']: sys.exit(f"{a['n']}: innere Auflösung verschieden, {x['innen']} und {y['innen']}")
        T.append((a['titel'], x, y))
    T.append(('Messfahrt', A.get('fahrt'), B.get('fahrt'))); innen = next(y['innen'] for _, _, y in T if y); p = lambda x, f: f(x) if x else '–'
    pf = os.path.join(WERTE, f'paar-{o.stufe}.json'); PA = json.load(open(pf, encoding='utf-8')) if os.path.exists(pf) else {}; PA = PA if PA.get('alt') == A['commit'] and PA.get('neu') == B['commit'] else {}; pro = lambda v: f'{round(100 * (v - 1)):+d} %'
    Z = [f"# Messung\n\nVergleich zweier Stände unter gleichen Bedingungen. Geschrieben von `tools/messen/messen.py bericht {o.alt} {o.neu}` aus den Zahlen in `tools/messen/werte/`.\n",
         f"| | {o.alt} | {o.neu} |\n|---|---|---|\n| Commit | `{A['commit']}` | `{B['commit']}` |\n| Gemessen am | {A['am']} | {B['am']} |\n| Stufe | {A['stufe']} | {B['stufe']} |\n",
         f"Fenster 390 × 844 bei zwei Bildpunkten je Punkt; gezeichnet werden innen {innen[0]} × {innen[1]} Punkte, daraus wird ein Bild von {innen[2]} × {innen[3]}. Der Auflösungsregler steht still.\n\n**Grafik: SwiftShader, also Software auf {B['kerne']} Prozessorkernen, die sich die Messung mit anderer Arbeit teilt.** Zeichenbefehle, Dreiecke, Programme, Texturen und Speicher gelten für jedes Gerät. Bildzeiten taugen nur zum Vergleich der beiden Spalten.\n",
         ARTEN,
         "## Bildzeit (Software-Grafik)\n\nMillisekunden bis zum letzten Bildpunkt: Median / 95. / 99. Perzentil. Hauptfaden: Anteil am Median, den JavaScript und das Absetzen der Befehle brauchen. JS: Rechenzeit, wenn alle Zeichenbefehle ins Leere gehen (Median / 95. Perzentil).\n", f"| Ansicht | {o.alt} | {o.neu} | Median | Hauptfaden | JS vorher | JS jetzt |\n|---|---|---|---|---|---|---|"]
    drei = lambda x: f"{x['zeit']['median']:.0f} / {x['zeit']['p95']:.0f} / {x['zeit']['p99']:.0f}"; js = lambda x: f"{x['js']['median']} / {x['js']['p95']}" if x['js']['n'] else '–'
    if PA:
        dz = lambda q: f"{q['median']:.0f} / {q['p95']:.0f} / {q['p99']:.0f}"; Z.pop(); Z.pop(); PL = [(a['titel'], PA['ansichten'][a['n']]) for a in ANSICHTEN if a['n'] in PA['ansichten']] + [('Messfahrt', PA['fahrt'])]
        Z += ["## Bildzeit (Software-Grafik)\n\nMillisekunden bis zum letzten Bildpunkt: Median / 95. / 99. Perzentil. Beide Stände liefen gleichzeitig in zwei Browsern und zeichneten abwechselnd je vier Bilder, damit Schwankungen des Rechners beide treffen. Unterschied: Median über die Runden, in Klammern die mittlere Hälfte der Runden.\n", f"| Ansicht | {o.alt} | {o.neu} | Unterschied |\n|---|---|---|---|", *[f"| {t} | {dz(q['alt'])} | {dz(q['neu'])} | **{pro(q['mal'])}** ({pro(q['von'])} bis {pro(q['bis'])}) |" for t, q in PL]]
        Z += ["\n### Arbeit im Hauptfaden\n\nWas JavaScript und das Absetzen der Befehle brauchen, einzeln gemessen. Anteil am Bild; JS: Rechenzeit in Millisekunden, wenn alle Zeichenbefehle ins Leere gehen (Median / 95. Perzentil).\n", "| Ansicht | Anteil | JS vorher | JS jetzt |\n|---|---|---|---|", *[f"| {t} | {p(x, lambda q: str(q['anteil']))} → {p(y, lambda q: str(q['anteil']))} % | {p(x, js)} | {p(y, js)} |" for t, x, y in T]]
    else:
      for t, x, y in T: Z.append(f"| {t} | {p(x, drei)} | {p(y, drei)} | {d(x['zeit']['median'], y['zeit']['median']) if x and y else '–'} | {p(x, lambda q: str(q['anteil']))} → {p(y, lambda q: str(q['anteil']))} % | {p(x, js)} | {p(y, js)} |")
    Z += ["\n## Was gezeichnet wird\n\nJe Bild, Schatten und Nachbearbeitung eingeschlossen; Median, in Klammern das 95. Perzentil.\n", f"| Ansicht | Zeichenbefehle {o.alt} | {o.neu} | Dreiecke {o.alt} | {o.neu} | Programme | Texturen |\n|---|---|---|---|---|---|---|"]
    ru = lambda x: f"{x['rufe']['median']:.0f} ({x['rufe']['p95']:.0f})"; dr = lambda x: f"{k(x['drei']['median'])} ({k(x['drei']['p95'])})"
    for t, x, y in T: Z.append(f"| {t} | {p(x, ru)} | {p(y, ru)} | {p(x, dr)} | {p(y, dr)} | {p(x, lambda q: str(q['programme']))} → {p(y, lambda q: str(q['programme']))} | {p(x, lambda q: str(q['texturen']))} → {p(y, lambda q: str(q['texturen']))} |")
    Z += ["\n## Speicher\n\nGrafikspeicher ist geschätzt: gezählt an den WebGL-Aufrufen, Texturen mit Verkleinerungen, Puffer und Zwischenbilder. Was der Treiber zusätzlich hält, fehlt. JS-Speicher nach dem Aufräumen.\n", f"| Ansicht | Grafik {o.alt} | {o.neu} | JS {o.alt} | {o.neu} |\n|---|---|---|---|---|"]
    gr = lambda x: f"{sum(x['karte'].values()):.0f} MB"; jm = lambda x: f"{x['js_mb']:.0f} MB" if x['js_mb'] else '–'
    for t, x, y in T: Z.append(f"| {t} | {p(x, gr)} | {p(y, gr)} | {p(x, jm)} | {p(y, jm)} |")
    a, b = A.get('laden'), B.get('laden')
    if a and b: Z += ["\n## Laden (Software-Grafik)\n\nVom Aufruf der Adresse bis zur fertigen Kalkküste, dazu sechs Sekunden danach; Fenster 195 × 422, damit vor allem der Hauptfaden zählt.\n", f"| | {o.alt} | {o.neu} |\n|---|---|---|\n| Bis man in der Welt steht | {a['welt_ms'] / 1000:.1f} s | {b['welt_ms'] / 1000:.1f} s |\n| Bis alle Bauwerke der Küste stehen | {a['bis_ms'] / 1000:.1f} s | {b['bis_ms'] / 1000:.1f} s |\n| Bauwerke dort | {a['bauten']} | {b['bauten']} |\n| Ruckler über 50 ms im Hauptfaden | {a['ueber50']} | {b['ueber50']} |\n| deren Summe | {a['summe_ms'] / 1000:.1f} s | {b['summe_ms'] / 1000:.1f} s |\n| der längste | {a['laengste_ms']} ms | {b['laengste_ms']} ms |\n| Programme danach | {a['programme']} | {b['programme']} |"]
    if a and b and 'erneut' in a and 'erneut' in b: x, y = a['erneut'], b['erneut']; Z += ["\nZweiter Besuch im selben Browser, eine halbe Minute später:\n", f"| | {o.alt} | {o.neu} |\n|---|---|---|\n| Bis man in der Welt steht | {x['welt_ms'] / 1000:.1f} s | {y['welt_ms'] / 1000:.1f} s |\n| Bis alle Bauwerke der Küste stehen | {x['bis_ms'] / 1000:.1f} s | {y['bis_ms'] / 1000:.1f} s |\n| Ruckler über 50 ms im Hauptfaden | {x['ueber50']} | {y['ueber50']} |\n| deren Summe | {x['summe_ms'] / 1000:.1f} s | {y['summe_ms'] / 1000:.1f} s |\n| der längste | {x['laengste_ms']} ms | {y['laengste_ms']} ms |"]
    a, b = A.get('anteile'), B.get('anteile')
    if a and b:
        zz = lambda q: f"{q['median']} / {q['p95']} / {q['p99']}"; N = [('welt', 'Welt: Spiel, Gelände, Bewuchs (Hauptfaden)'), ('hoch', 'Hochladen auf die Grafikkarte'), ('ueber', 'Schattierer übersetzen'), ('ab', 'Szene durchgehen, Befehle absetzen'), ('punkte', 'Bildpunkte rechnen (hier der Prozessor)')]
        Z += ["\n## Woraus ein Bild der Fahrt besteht\n\nMillisekunden je Bild, Median / 95. / 99. Perzentil. Erzeugen, Hochladen und Darstellen getrennt gestoppt.\n", f"| Teil | {o.alt} | {o.neu} |\n|---|---|---|", *[f"| {t} | {zz(a[k])} | {zz(b[k])} |" for k, t in N], f"| Hochgeladen, ganze Fahrt | {a['mb']['summe']:.0f} MB | {b['mb']['summe']:.0f} MB |", f"| Netze, die der Rechenfaden der Bauhütte baut: Anzahl, Median, längstes | {a['bau']['n']}, {a['bau']['median']:.0f} ms, {a['bau']['max']:.0f} ms | {b['bau']['n']}, {b['bau']['median']:.0f} ms, {b['bau']['max']:.0f} ms |"]
    a, b = A.get('regler'), B.get('regler')
    if a and b and 'mass' in a and 'mass' in b:
        R3 = lambda q: f"{q['median']} / {q['p95']} / {q['p99']} ms"
        Z += [f"\n## Mit arbeitender Regelung\n\nDieselbe Fahrt im gewöhnlichen Lauf, Fenster 195 × 422. **Das ist ein Versuch im Maßstab, keine Vorhersage:** Software-Grafik ist so langsam, dass die Regelung hier nur ihr letztes Mittel kennt. Darum bekommt sie ein Sechstel der Zeit gemeldet, als wäre die Grafik sechsmal so schnell, und die Zeiten hier sind ebenso geteilt. Sie strebt 16,7 ms an. Zuerst nimmt sie Fernes und Unscheinbares zurück, dann die Auflösung. Wo sie auf einem Telefon steht, zeigt erst die Messfahrt dort.{' Gemessen ist der neue Stand hier mit der danach nachgebesserten Regelung, Commit `' + b['commit'] + '`; an der Darstellung ändert sie nichts.' if b.get('commit') else ''}\n", f"| | {o.alt} | {o.neu} |\n|---|---|---|", f"| Bildzeit, Median / 95. / 99. | {R3(a['zeit'])} | {R3(b['zeit'])} |", f"| … in der zweiten Hälfte | {R3(a['haelfte'])} | {R3(b['haelfte'])} |", f"| Pegel der Regelung, 1 = alles: Anfang, zweite Hälfte, Ende | {a['pegel'][0]}, {a['pegel'][1]}, {a['pegel'][2]} | {b['pegel'][0]}, {b['pegel'][1]}, {b['pegel'][2]} |", f"| Auflösung: Anfang, Median, Ende (Spanne {b['von']} … {b['bis']}) | {a['anfang']}, {a['mitte']}, {a['ende']} | {b['anfang']}, {b['mitte']}, {b['ende']} |", f"| Grafikstufe: Anfang, Ende | {a['stufen'][0]}, {a['stufen'][1]} | {b['stufen'][0]}, {b['stufen'][1]} |", f"| Hauptfaden je Bild, Median | {a['faden']['median']} ms | {b['faden']['median']} ms |"]
    F = {**{f'{o.alt}: {t}': v for t, v in A.get('fehler', {}).items()}, **{f'{o.neu}: {t}': v for t, v in B.get('fehler', {}).items()}}; Z += ['\n## Meldungen der Konsole\n', '\n'.join(f'- {t}: {"; ".join(v)}' for t, v in F.items()) if F else 'Keine.', '\n' + OFFEN]
    if o.hinweis: Z.insert(3, open(o.hinweis, encoding='utf-8').read().strip() + '\n')
    Z += ["## Wiederholen\n\n```\n" + '\n'.join(f'python3 tools/messen/messen.py messe {m} --teil {t}' for m in (o.alt, o.neu) for t in TEILE) + f"\npython3 tools/messen/messen.py paar {o.alt} {o.neu}\npython3 tools/messen/messen.py bericht {o.alt} {o.neu}\n```\n\nJeder Teil dauert unter fünf Minuten, der Vergleich im Wechsel rund eine Viertelstunde. `--stufe high` misst die hohe Stufe, `--bild <ordner>` legt zu jeder Ansicht ein Bild ab. Die Ansichten stehen in `tools/messen/ansichten.json`."]
    open(os.path.join(WURZEL, 'docs', 'messung.md'), 'w', encoding='utf-8').write('\n'.join(Z) + '\n'); print('docs/messung.md geschrieben')


if __name__ == '__main__':
    P = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); U = P.add_subparsers(dest='was', required=True); m = U.add_parser('messe'); m.add_argument('marke'); m.add_argument('--teil', default=','.join(TEILE)); m.add_argument('--bilder', type=int, default=40); m.add_argument('--bild', default=''); b = U.add_parser('bericht'); b.add_argument('alt'); b.add_argument('neu'); b.add_argument('--hinweis', default=''); c = U.add_parser('paar'); c.add_argument('alt'); c.add_argument('neu')
    for q in (m, b, c): q.add_argument('--stufe', default='medium', choices=['low', 'medium', 'high'])
    o = P.parse_args(); {'messe': messe, 'paar': paar, 'bericht': bericht}[o.was](o)
