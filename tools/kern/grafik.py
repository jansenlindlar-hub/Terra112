#!/usr/bin/env python3
"""Praxistest Grafik: dieselben Bauwerke, dieselbe Kamera, dasselbe Licht – einmal wie bisher, einmal mit den Regeln aus der Bibliothek.

  grafik.py laden  <aus.json> [--runden N] [--szene Dorf] [--regeln bauhuette.reihenfolge]     Wie schnell stimmt das Bild? Drei Ankünfte mit zwölf bis vierzehn Bauwerken auf einmal, wechselnde Reihenfolge
  grafik.py bilder <aus.json> [--ordner X]     Bildvergleich bei eingefrorener Zeit: nah, Seitenbewegung, Entfernung, unbenutztes Bauwerk, ungünstigster Blick; Durchgänge und Zusammenstoß
  grafik.py zeiten <aus.json>                  Bildzeiten im Wechsel zweier Browser: Median, p95, p99; Speicher auf der Grafikkarte
  grafik.py planung <aus.json>                 der Erfinder und das Gespräch im Browser, mit und ohne Regeln
  grafik.py aufnahmen <aus.json> --ordner X    Bilder 0,1 / 0,3 / 0,6 Sekunden nach der Ankunft, beide Fassungen
  grafik.py engpass <aus.json>                 GENESIS schaltet Teile ab und sucht den größten Posten, an dem sie etwas ändern darf

Gezeichnet wird mit SwiftShader auf dem Prozessor. Bildzeiten taugen nur zum Vergleich auf demselben Rechner; für ein Telefon sagen sie nichts."""
import argparse, json, os, statistics as st, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'messen'))
from messen import Stand, Seite, paarweise, zahlen
from playwright.sync_api import sync_playwright

NEU, ALT = '&kern=nur:bauhuette.reihenfolge,bauhuette.nahstufe', '&kern=aus'
# Art, Startwert, Größe, seitlich, voraus. Die mit * kamen in keiner Lernmessung vor
SZENE = [['tor', 5, 1, 4, 20], ['burg', 97, .86, -32, 60], ['haus', 311, 1, 26, 34], ['haus', 83, 1.1, 40, 62], ['turm', 23, 1, -8, 120], ['kirche', 31, 1, 62, 130], ['muehle', 41, 1, -70, 140], ['arena*', 7, .9, 20, 215], ['palast*', 19, .7, -95, 235], ['leuchtturm', 61, 1, 100, 230], ['tempel', 71, .8, -30, 300], ['burg', 451, .7, 90, 340], ['haus', 512, 1, -130, 330], ['turm', 613, 1.1, 30, 420]]
FERNES = [['burg', 97, .86, -40, 205], ['palast*', 19, .7, 30, 222], ['arena*', 7, .9, 100, 200], ['kirche', 31, 1, -115, 212]]
# Zwei weitere Ankünfte, beim Entwickeln nie gemessen: mitten im Dorf, und auf der Anhöhe, von der alles fern liegt
DORF = [['haus', 21, 1, -14, 26], ['haus', 22, .9, 18, 30], ['muehle', 23, 1, 38, 55], ['haus', 24, 1.1, -34, 58], ['kirche', 25, .9, 4, 88], ['haus', 26, 1, 52, 96], ['haus', 27, 1, -62, 100], ['turm', 28, .8, 30, 140], ['haus', 29, 1, -20, 150], ['tor', 30, 1, 70, 165], ['burg', 32, .8, -60, 260], ['palast*', 33, .7, 80, 330]]
ANHOEHE = [['burg', 41, .9, -20, 150], ['kirche', 42, 1, 60, 170], ['haus', 43, 1, -80, 130], ['haus', 44, 1, 20, 190], ['arena*', 45, .9, -110, 220], ['turm', 46, 1, 90, 230], ['muehle', 47, 1, -40, 260], ['tempel', 48, .9, 40, 290], ['leuchtturm', 49, 1, 130, 310], ['haus', 50, 1, -130, 340], ['palast*', 51, .8, 0, 380], ['turm', 52, 1.1, -70, 430]]
RAEUME = "()=>{const B=__terra.genesis.spiel.bauh;for(const b of B.s.L.slice())B._weg(b);B.s.L.length=0}"
ORT = {'x': -134, 'z': -4058.7, 'agl': 0, 'b': 3.338, 'p': 0.04, 'zoom': 6, 'mode': 'walk', 'uhr': 11, 'setz': 40}
SETZE = """(L)=>{const S=__terra.genesis.spiel,B=S.bauh,p=__terra.player.pos,c=__terra.engine.camera;const v=new c.position.constructor();c.getWorldDirection(v);const l=Math.hypot(v.x,v.z)||1,fx=v.x/l,fz=v.z/l;window.__P=[];for(const [w,s,gross,quer,vor] of L){const was=w.replace('*',''),g={was,v:2,s,gross,hoch:1,schlank:1,ecken:4,tuerme:was==='palast'?4:0,spitz:1,dach:1,schmuck:0.6,fahnen:1,garten:0,brunnen:0,statue:0,licht:0.7,eigen:0.5,stoff:null,farbe:null,stimmung:null};
 const x=p.x+fx*vor-fz*quer,z=p.z+fz*vor+fx*quer,b=B.setze({g,x,z,d:Math.atan2(p.x-x,p.z-z),name:{de:w,en:w},von:'Probe'});b.f=1;b.e=1;__P.push(b)}return __P.map(b=>[b.was,b.R])}"""
WELT = "()=>{if(__terra.state==='orbit')__terra.genesis.enter()}"

def oeffne(pw, stand, mehr, breite=390, hoehe=844, dpr=1.08):
    s = Seite(pw, stand, mehr, 'medium', breite, hoehe, dpr); s.js(WELT); s.wahr("__terra.state==='world'||(__M.lauf(6,0.05,false),false)", 240, 120); s.js("()=>__M.gleich(1.08)"); s.js("(s)=>{__M.stell(s)}", ORT); s.js("(s)=>__M.baue(s)", ORT)
    s.js("async()=>{const S=__terra.genesis.spiel,B=S.bauh;S.schoepf.bauer&&(S.schoepf.bauer.frame=()=>{});S.schoepf.geist&&(S.schoepf.geist.frame=()=>{});await B._stoffOben();for(const b of B.s.L.slice())B._weg(b);B.s.L.length=0}"); s.js("()=>__M.lauf(20,0.05,true)"); return s

MODUL = "import(new URL('src/kern/einsatz.js',location.href).href)"
# Die Uhr der Welt steht, nur die Bauhütte arbeitet. Gemerkt wird, wann welche Stufe da ist. takt 0: jedes Bild wird gezeichnet; sonst alle takt Millisekunden ein Schritt ohne Zeichnen
LAUF = """async([an,takt,T])=>{const M=await """+MODUL+""";M.schalte('alles',an);const a=__terra,E=a.engine,B=a.genesis.spiel.bauh;for(const b of __P){B._weg(b);B.R.set(b.i,{})}B.lohn=null;await new Promise(r=>setTimeout(r,120));const Erst=__P.map(()=>({})),t0=performance.now(),dt=[];let ruhig=0,l=t0,k=0;
 if(takt)E.renderWorld=()=>{};try{while(performance.now()-t0<T*1000){a.step(0);if(!takt)__M.fertig();const n=performance.now();dt.push(n-l);l=n;const t=n-t0;let offen=B.jobs.size>0;__P.forEach((b,i)=>{const R=B.R.get(b.i);for(const q of ['weit','fern','nah'])if(R?.[q]&&!(q in Erst[i]))Erst[i][q]=Math.round(t);if(R?.laedt||R?.wnah)offen=true});ruhig=offen?0:ruhig+1;if(ruhig>(takt?90:10))break;k++;const w=takt?t0+k*takt-performance.now():0;await new Promise(r=>setTimeout(r,Math.max(0,w)))}}finally{if(takt)delete E.renderWorld}
 dt.sort((x,y)=>x-y);return {erst:Erst,bild:Math.round(dt[dt.length>>1]*10)/10,bilder:k,puffer:__mb().puffer,dreiecke:__P.reduce((s,b)=>{const R=B.R.get(b.i);return s+['nah','fern','weit'].reduce((q,z)=>q+(R?.[z]?.dreiecke||0),0)},0),rechen:Object.fromEntries(B.lohn?.mittel||[])}}"""
# Danach wird jeder Zustand einzeln gezeichnet (ohne Nachbearbeitung, damit nichts nachzieht) und mit dem Zielbild verglichen: alles so fein, wie es bisher am Ende steht
ZUSTAND = """async([L,ziel])=>{const a=__terra,E=a.engine,B=a.genesis.spiel.bauh,g=E.renderer.getContext(),W=g.drawingBufferWidth,H=g.drawingBufferHeight,cam=E.camera,K=2,w=W>>1,h=H>>1,buf=new Uint8Array(W*H*4);
 // Was für das Zielbild fehlt, wird nachgerechnet
 for(const [i,z] of ziel.entries()){const b=__P[i],R=()=>B.R.get(b.i);for(const k of ['weit','fern','nah'])for(let q=0;q<900&&!R()?.[k];q++){if(!B.R.get(b.i))B.R.set(b.i,{});if(!R()['w'+k]&&!R().laedt)B._rechne(b,k);B.lader?.frame();await new Promise(r=>setTimeout(r,8))}}
 const zeig=(Z)=>__P.forEach((b,i)=>{const R=B.R.get(b.i);for(const k of ['nah','fern','weit'])for(const x of R[k]?.netze||[]){x.visible=k===Z[i];if(x.userData.stoff&&k===Z[i])x.material=x.userData.stoff}if(R[Z[i]])B._stell(b,R[Z[i]],1,9)});
 const lies=(Z)=>{zeig(Z);E.renderer.shadowMap.needsUpdate=true;E.renderer.setRenderTarget(null);E.renderer.clear(true,true,true);E.renderer.render(E.scene,cam);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,buf);const o=new Float32Array(w*h);for(let y=0;y<h*K;y++)for(let x=0;x<w*K;x++){const q=(y*W+x)*4;o[(y>>1)*w+(x>>1)]+=(0.299*buf[q]+0.587*buf[q+1]+0.114*buf[q+2])/4}return o};
 const R=lies(ziel),F=L.map(Z=>{const o=lies(Z);let s=0;for(let i=0;i<o.length;i++)s+=Math.abs(o[i]-R[i]);return +(s/o.length).toFixed(3)});return F}"""

def zustaende(erst):
    """Aus den Ankunftszeiten die Folge der sichtbaren Zustände: je Bauwerk die feinste Stufe, die schon da ist"""
    rang = {'weit': 1, 'fern': 2, 'nah': 3}; E = sorted((t, i, k) for i, x in enumerate(erst) for k, t in x.items()); Z = [None] * len(erst); L = [(0, list(Z))]
    for t, i, k in E:
        if Z[i] and rang[Z[i]] >= rang[k]: continue
        Z[i] = k
        if L[-1][0] == t: L[-1] = (t, list(Z))
        else: L.append((t, list(Z)))
    return L
def laden(pw, stand, o):
    """Eine Seite, drei Ankünfte, beide Fassungen im Wechsel; vor jedem Lauf wird alles abgeräumt, auch was die Bauhütte über Dauern gelernt hat"""
    s = oeffne(pw, stand, NEU, 390, 844, 1.08); aus = {'szenen': {'Burgtor': SZENE, 'Dorf': DORF, 'Anhöhe': ANHOEHE}, 'takte': {'17': [], '33': [], '0': []}}
    for name, szene in aus['szenen'].items():
        if o.szene and name not in o.szene.split(','): continue
        s.js(RAEUME); s.js("(s)=>{__M.stell(s)}", ORT); s.js(SETZE, szene); s.js(LAUF, [False, 17, 20])          # einmal vorweg, damit Rechenfaden und Stoffe warm sind
        for takt, T in ((17, 4000), (33, 4000), (0, 8000)):
            for r in range(o.runden if takt else max(1, o.runden // 2)):
                z = {'szene': name}; E = {}
                for an in ((False, True) if r % 2 else (True, False)): E[an] = s.js(LAUF, [an, takt, 40])
                ziel = [Z or 'weit' for Z in zustaende(E[False]['erst'])[-1][1]]
                for an in (False, True):
                    L = zustaende(E[an]['erst']); F = s.js(ZUSTAND, [[q[1] for q in L], ziel]); S = 0
                    for (t, _), (n, _), f in zip(L, L[1:] + [(1e9, None)], F): S += f * max(0, min(T, n) - min(T, t))
                    da = [min(x.values()) if x else None for x in E[an]['erst']]; z['neu' if an else 'alt'] = {'fehler_zeit': round(S / (F[0] * T), 4), 'alles_da_ms': max(x for x in da if x), 'halb_ms': next((t for (t, _), f in zip(L, F) if f <= F[0] / 2), None), 'zehntel_ms': next((t for (t, _), f in zip(L, F) if f <= F[0] / 10), None), 'fertig_ms': L[-1][0], 'schluss': F[-1], 'leer': F[0], 'nah': sum(1 for x in E[an]['erst'] if 'nah' in x), **{k: E[an][k] for k in ('bild', 'puffer', 'dreiecke', 'erst')}, 'kurve': [[t, f] for (t, _), f in zip(L, F)]}
                aus['takte'][str(takt)].append(z); print(name, takt, r, {k: {x: z[k][x] for x in ('fehler_zeit', 'alles_da_ms', 'halb_ms', 'zehntel_ms', 'fertig_ms', 'schluss', 'nah', 'bild', 'puffer')} for k in ('alt', 'neu')}, flush=True)
    aus['fehlermeldungen'] = s.fehler[:5]; s.zu(); return aus

# ───────────────────────────────────────────────────────────────────────────── Engpass ──
TEILE = """()=>{const e=__terra.engine,S=e.scene,B=__terra.genesis.spiel.bauh,O=__terra.world.own||__terra.genesis.spiel.place;const sicht=(f)=>{const L=[];S.traverse(x=>{if((x.isMesh||x.isPoints)&&x.visible&&f(x))L.push(x)});return {aus(){for(const x of L)x.visible=false},an(){for(const x of L)x.visible=true}}};const vor=(x,f)=>{for(let q=x;q;q=q.parent)if(f(q))return true;return false};
 const weg=(o,k,f=()=>{})=>{let alt;return {aus(){alt=o[k];o[k]=f},an(){o[k]=alt}}};window.__T={Nachbearbeitung:weg(e.post,'render'),Schatten:weg(e.renderer.shadowMap,'render'),Bauwerke:sicht(x=>x.userData.bau!==undefined),'Gelände':sicht(x=>x.userData.bau===undefined&&/boden|ground|terrain|erde/i.test((x.name||'')+(x.material?.name||'')+(x.parent?.name||''))||x===O?.terrain?.mesh||vor(x,q=>q===O?.terrain?.group)),'Übriges in der Szene':sicht(x=>x.userData.bau===undefined&&!vor(x,q=>q===O?.terrain?.group))};if(e.clouds)__T.Wolken=weg(e.clouds,'render',()=>true);return Object.keys(__T)}"""
ENGPASS = """async([teile,paare,orte])=>{const {engpass}=await import(new URL('src/kern/rundgang.js',location.href).href);return engpass(teile,async(t)=>{if(t)__T[t].aus();try{const z=await __M.reihe(1,3,1/60);z.sort((a,b)=>a-b);return z[1]}finally{if(t)__T[t].an()}},{paare,orte})}"""
ENGPASS2 = """async([paare,orte])=>{const {engpass}=await import(new URL('src/kern/rundgang.js',location.href).href),B=__terra.genesis.spiel.bauh,lauf=%s;return engpass(['Nahstufe rechnen','Fernstufe rechnen','Vorstufe rechnen'],async(t)=>{const k={'Nahstufe rechnen':'nah','Fernstufe rechnen':'fern','Vorstufe rechnen':'weit'}[t],alt=B._will;if(t)B._will=function(b,art,d){if(art!==k)alt.call(this,b,art,d)};try{const x=await lauf([false,17,20]);return Math.max(0,...x.erst.flatMap(q=>Object.values(q)))}finally{if(t)delete B._will}},{paare,orte})}""" % LAUF
def engpass(pw, stand, o):
    s = oeffne(pw, stand, ALT); s.js(SETZE, SZENE); s.js(LAUF, [False, 17, 20]); s.js("()=>__M.reihe(0,4,1/60)"); T = s.js(TEILE); bild = s.js(ENGPASS, [T, 5, {'Bauwerke': 'bauhuette.nahstufe'}])
    for x in bild['liste']: print(f"  je Bild   {x['teil']:24s} {x['ms']:7.1f} ms  {100 * x['anteil']:5.1f} %  {x['dafuer']}/{x['paare']}", x['ort'] or '', flush=True)
    an = s.js(ENGPASS2, [5, {'Nahstufe rechnen': 'bauhuette.nahstufe', 'Fernstufe rechnen': 'bauhuette.reihenfolge', 'Vorstufe rechnen': 'bauhuette.reihenfolge'}])
    for x in an['liste']: print(f"  Ankunft   {x['teil']:24s} {x['ms']:7.1f} ms  {100 * x['anteil']:5.1f} %  {x['dafuer']}/{x['paare']}", x['ort'] or '', flush=True)
    F = s.fehler[:3]; s.zu(); return {'bild': bild, 'ankunft': an, 'fehlermeldungen': F}

# ──────────────────────────────────────────────────────────────────────────── Bildvergleich ──
VERGLEICH = """async([i,D,W,seite])=>{const M=await """+MODUL+""",{Aufwand}=await import(new URL('src/features/genesis/bauhuette/aufwand.js',location.href).href);M.schalte('alles',true);const a=__terra,E=a.engine,B=a.genesis.spiel.bauh,b=__P[i],R=B.R.get(b.i),g=E.renderer.getContext(),X=g.drawingBufferWidth,Y=g.drawingBufferHeight,cam=E.camera,r=M.regel('bauhuette.nahstufe'),h=R.nah.hoehe;
 for(const p of __P)for(const k of ['nah','fern','weit'])for(const x of B.R.get(p.i)?.[k]?.netze||[])x.visible=false;const zeig=(k)=>{for(const q of ['nah','fern','weit'])for(const x of R[q]?.netze||[]){x.visible=q===k;if(x.userData.stoff&&q===k)x.material=x.userData.stoff}if(R[k])B._stell(b,R[k],1,9)};
 const lies=(k)=>{zeig(k);E.renderer.shadowMap.needsUpdate=true;E.renderer.setRenderTarget(null);E.renderer.clear(true,true,true);E.renderer.render(E.scene,cam);const p=new Uint8Array(X*Y*4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,X,Y,g.RGBA,g.UNSIGNED_BYTE,p);const o=new Float32Array(X*Y);for(let q=0;q<X*Y;q++)o[q]=0.299*p[q*4]+0.587*p[q*4+1]+0.114*p[q*4+2];return o};
 const stell=(d,w,q=0)=>{const cx=b.x+Math.sin(w)*(b.R+d)+Math.cos(w)*q,cz=b.z+Math.cos(w)*(b.R+d)-Math.sin(w)*q;cam.position.set(cx,b.y+1.7,cz);cam.lookAt(b.x+Math.cos(w)*q,b.y+h*0.42,b.z-Math.sin(w)*q);cam.updateMatrixWorld(true)};
 const grobW={};const vgl=(A,N,leer)=>{const da=(o,q)=>Math.abs(o[q]-leer[q])>3;let n=0,s=0;for(let y=0;y+1<Y;y+=2)for(let x=0;x+1<X;x+=2){const q=y*X+x,I=[q,q+1,q+X,q+X+1];if(!I.some(j=>da(A,j)||da(N,j)))continue;n++;s+=Math.abs(I.reduce((t,j)=>t+A[j]-N[j],0))/4}return s/(n||1)};for(const w of W){stell(250,w);const l=lies('kein');grobW[w]=vgl(lies('nah'),lies('fern'),l)}
 const L=[];for(const d of D)for(const w of W){stell(d,w);const px=(b.R/(d+b.R)/Math.tan(cam.fov*Math.PI/360))*E.renderer.domElement.height,klein=px<80,alt=klein?'weit':d<250?'nah':'fern',neu=klein?'weit':d<40?'nah':d<250&&r(Aufwand.dichte(E,b,{fern:R.fern},d))?'nah':'fern';if(alt===neu){L.push({d,w,alt,neu,grob:0,stark:0,rand:0,loch:0,ueber:0});continue}
  const leer=lies('kein'),A=lies(alt),N=lies(neu),da=(o,q)=>Math.abs(o[q]-leer[q])>3;let n=0,s=0,st=0,ra=0,lo=0;for(let y=0;y+1<Y;y+=2)for(let x=0;x+1<X;x+=2){const q=y*X+x,I=[q,q+1,q+X,q+X+1];if(!I.some(j=>da(A,j)||da(N,j)))continue;n++;const e=Math.abs(I.reduce((t,j)=>t+A[j]-N[j],0))/4;s+=e;if(e>16)st++;for(const j of I){const u=da(A,j),v=da(N,j);if(u!==v)ra+=0.25;if(u&&!v&&x>2&&da(A,q-2)&&da(A,q+3)&&da(A,q-X*2>0?q-X*2:q))lo+=0.25}}
  L.push({d,w,alt,neu,ueber:+(s/(n||1)-grobW[w]).toFixed(2),grob:+(s/(n||1)).toFixed(2),stark:+(st/(n||1)).toFixed(4),rand:+(ra/(n||1)).toFixed(4),loch:+(lo/(n||1)).toFixed(4)})}
 let S=null;if(seite){const Z=(k)=>{let v=null;const O=[];for(let q=0;q<12;q++){stell(seite[0],seite[1],q*0.5);const o=lies(k);if(v){let s=0,n=0;for(let j=0;j<o.length;j+=3){const e=Math.abs(o[j]-v[j]);if(e>0.5){s+=e;n++}}O.push(s/(o.length/3))}v=o}return O.reduce((x,y)=>x+y,0)/O.length};S={alt:+Z('nah').toFixed(3),neu:+Z('fern').toFixed(3)}}return {was:b.was,name:b.n.de,L,seite:S}}"""
FEST = """async()=>{const M=await """+MODUL+""",a=__terra,B=a.genesis.spiel.bauh,O={};for(const an of [false,true]){M.schalte('alles',an);const L=[];for(const b of __P.filter(b=>['tor','burg'].includes(b.was)&&Math.hypot(b.x-a.player.pos.x,b.z-a.player.pos.z)<120)){B._weg(b);B.R.set(b.i,{});const alt=[a.player.pos.x,a.player.pos.z],s=Math.sin(b.d),c=Math.cos(b.d);a.player.pos.x=b.x+s*(b.R+8);a.player.pos.z=b.z+c*(b.R+8);for(let k=0;k<900&&!(B.R.get(b.i)?.nah&&B.R.get(b.i)?.fest);k++){const p=a.player.pos,x=b.x+s*(b.R+8),z=b.z+c*(b.R+8);p.x=x;p.z=z;a.step(0);await new Promise(r=>setTimeout(r,4))}
   const R=B.R.get(b.i),W=[],q={x:b.x+s*(b.R+3),y:b.y,z:b.z+c*(b.R+3)};for(let k=0;k<90;k++){q.x-=s*0.35;q.z-=c*0.35;B.schieb(q,0.3,b.y,b.y+1.7);W.push(+(q.x-b.x).toFixed(3),+(q.z-b.z).toFixed(3))}const hin=(q.x-b.x)*s+(q.z-b.z)*c;L.push({was:b.was,fest:R?.fest?JSON.stringify(R.fest).length:0,abdruck:R?.fest?JSON.stringify(R.fest):'',weg:W.join(),durch:+hin.toFixed(2),halb:b.R});a.player.pos.x=alt[0];a.player.pos.z=alt[1]}O[an]=L}
 return O.false.map((x,i)=>({was:x.was,koerper:x.fest,gleicheKoerper:x.abdruck===O.true[i].abdruck&&x.fest>0,gleicherWeg:x.weg===O.true[i].weg,durch:[x.durch,O.true[i].durch],halb:x.halb}))}"""
def bilder(pw, stand, o):
    s = oeffne(pw, stand, NEU); s.js(SETZE, SZENE); F = s.js(FEST); print('Durchgänge und Zusammenstoß', F, flush=True); s.js(ZUSTAND, [[], ['nah'] * len(SZENE)]); W = [0.35 + k * 0.785 for k in range(8)]; O = []
    for i in (0, 1, 2, 4, 7, 8):
        x = s.js(VERGLEICH, [i, [12, 30, 60, 100, 140, 170, 200, 240], W, [200, 0.35]]); O.append(x); v = [q for q in x['L'] if q['alt'] != q['neu']]; m = max(v, key=lambda q: q['ueber'], default=None)
        print(x['name'], 'anders in', len(v), 'von', len(x['L']), 'Blicken; ungünstigster', m, 'Seitenbewegung', x['seite'], flush=True)
        if o.ordner and m:
            os.makedirs(o.ordner, exist_ok=True)
    E = s.fehler[:3]; s.zu(); return {'bauten': O, 'fest': F, 'fehlermeldungen': E}

# ───────────────────────────────────────────────────────────────────────────── Bildzeiten ──
def zeiten(pw, stand, o):
    """Zwei Browser zeichnen im Wechsel je vier Bilder. Keine Aufnahme nebenher"""
    S = [oeffne(pw, stand, m) for m in (ALT, NEU)]; aus = {}
    for s in S: s.js(SETZE, SZENE); s.js("()=>__M.lauf(260,0.02,false)")
    def beide(js, a=None): return [s.js(js, a) if a is not None else s.js(js) for s in S]
    AN = "([i,d,q])=>{const b=__P[i],a=__terra,s=Math.sin(b.d),c=Math.cos(b.d),x=b.x+s*(b.R+d)+c*q,z=b.z+c*(b.R+d)-s*q;__M.stell({x,z,agl:0,b:Math.atan2(b.x-x,b.z-z),p:0.04,zoom:5,mode:'walk',uhr:11});return __M.lauf(140,0.02,false)}"
    LAGE = "()=>{const B=__terra.genesis.spiel.bauh;return {nah:__P.filter(b=>B.R.get(b.i)?.nah).length,mb:__mb().puffer,drei:__P.reduce((s,b)=>{const R=B.R.get(b.i);return s+['nah','fern','weit'].reduce((q,z)=>q+(R?.[z]?.dreiecke||0),0)},0)}}"
    for n, a in (('Burgtor nah', [0, 9, 0]), ('Burg, Seitenbewegung', [1, 25, -6]), ('Burg aus 205 m', [1, 205, 0]), ('Palast (unbenutzt) aus 215 m', [8, 215, 0])):
        beide(AN, a); beide("()=>__M.reihe(0,5,1/60)")
        if 'Seiten' in n: beide("()=>{const p=__terra.player.pos;__M.__v=()=>{p.x+=0.12};const r=__M.reihe;__M.__r=r;__M.reihe=async(v,n,dt)=>{const Z=[];for(let i=0;i<n;i++){__M.__v();const t=performance.now();__terra.step(dt);__M.fertig();Z.push(performance.now()-t)}return Z}}")
        aus[n] = {**paarweise(S, o.runden * 2, 1, 4, 1 / 60), 'lage': beide(LAGE)}
        if 'Seiten' in n: beide("()=>{__M.reihe=__M.__r}")
        print(n, {k: aus[n][k] for k in ('alt', 'neu', 'mal', 'von', 'bis')}, aus[n]['lage'], flush=True)
    # Der günstigste Fall für die Nahstufen-Regel: Alles steht um 205 m, bisher würden drei davon in der feinsten Stufe gezeichnet
    beide(RAEUME); beide("(s)=>{__M.stell(s)}", ORT); beide(SETZE, FERNES); beide("()=>__M.lauf(260,0.02,false)"); beide("()=>__M.reihe(0,5,1/60)")
    n = 'Nur Fernes: Burg, Palast, Arena, Kirche um 205 m'; aus[n] = {**paarweise(S, o.runden * 2, 1, 4, 1 / 60), 'lage': beide(LAGE)}; print(n, {k: aus[n][k] for k in ('alt', 'neu', 'mal', 'von', 'bis')}, aus[n]['lage'], flush=True)
    aus['fehlermeldungen'] = [s.fehler[:3] for s in S]
    for s in S: s.zu()
    return aus

# ─────────────────────────────────────────────────────────── Planung und Sprache im Browser ──
PLANUNG = """async([n,ab])=>{const h=(p)=>import(new URL(p,location.href).href),M=await h('src/kern/einsatz.js'),{Suche}=await h('src/features/genesis/schoepfung/erfinder.js'),{aufgabe}=await h('src/features/genesis/schoepfung/netz.js'),{Erfahrung}=await h('src/features/genesis/schoepfung/erfahrung.js'),{START}=await h('src/features/genesis/schoepfung/erfahrung_start.js'),{zufall}=await h('src/features/genesis/bauhuette/werkzeug.js'),erf=Erfahrung.aus(START),R={hin:M.regel('erfinder.hinstellen'),rang:M.regel('erfinder.reihenfolge')};
 const F={bisher:[null,null],hinstellen:[R.hin,null],beide:[R.hin,R.rang]},N=Object.keys(F),O=Object.fromEntries(N.map(k=>[k,{ms:[],w:[],g:0}]));for(let i=0;i<n;i++){for(let j=0;j<N.length;j++){const k=N[(i+j)%N.length],w=ab+i,S=new Suche(aufgabe(zufall(9000+w)),{},zufall(w*13+5),{versuche:260,lernt:false,erfahrung:erf,regel:F[k][0],rang:F[k][1]}),t=performance.now();while(!S.fertig)S.schritt();O[k].ms.push(performance.now()-t);O[k].w.push(S.best?.w??-1);O[k].g+=S.gespart}await new Promise(r=>setTimeout(r,0))}
 const m=L=>L.reduce((a,b)=>a+b,0)/L.length;return {n,...Object.fromEntries(N.map(k=>[k,{ms:+m(O[k].ms).toFixed(2),wert:+m(O[k].w).toFixed(4),gespart:+(O[k].g/n/260).toFixed(3),schlechter:O.bisher.w.filter((v,i)=>O[k].w[i]<v-Math.abs(v)*0.01-1e-9).length}]))}}"""
SPRACHE = """async()=>{const h=(p)=>import(new URL(p,location.href).href),M=await h('src/kern/einsatz.js'),G=await h('src/features/genesis/gespraech_muster.js');const S=['wo wohnst du','was amchst du hier','erzaehl mir eine geschihcte','der dackel ist im garten','wie heisst dein bruedr'];const O={regel:!!M.regel('gespraech.tippfehler'),saetze:[]};for(const s of S)O.saetze.push([s,G.woerter(s,'de').join(' ')]);return O}"""
def planung(pw, stand, o):
    s = oeffne(pw, stand, '&kern=nur:erfinder.hinstellen,erfinder.reihenfolge,gespraech.tippfehler', 195, 422, 1); r = {'browser': s.js(PLANUNG, [o.runden * 20, 40000]), 'sprache': s.js(SPRACHE), 'fehlermeldungen': s.fehler[:3]}; s.zu(); print(json.dumps(r, ensure_ascii=False), flush=True); return r

# ───────────────────────────────────────────────────────────────────────────── Aufnahmen ──
ZEIG = """async(Z)=>{const a=__terra,B=a.genesis.spiel.bauh;window.__zeige||=B._zeige;B._zeige=()=>{};__P.forEach((b,i)=>{const R=B.R.get(b.i);for(const k of ['nah','fern','weit'])for(const x of R?.[k]?.netze||[]){x.visible=k===Z[i];if(x.userData.stoff&&k===Z[i])x.material=x.userData.stoff}if(Z[i]&&R?.[Z[i]])B._stell(b,R[Z[i]],1,9)});for(let i=0;i<9;i++)a.step(0);__M.fertig()}"""
def aufnahmen(pw, stand, o):
    """Was der Ankommende 0,1 / 0,3 / 0,6 Sekunden nach der Ankunft sieht: volle Auflösung, derselbe Ausschnitt, nichts nachbearbeitet. Getrennt von allen Messungen"""
    s = oeffne(pw, stand, NEU, 390, 844, 2); os.makedirs(o.ordner, exist_ok=True); aus = {}
    for name, szene in (('burgtor', SZENE), ('dorf', DORF)):
        s.js("()=>{const B=__terra.genesis.spiel.bauh;if(window.__zeige)B._zeige=window.__zeige}"); s.js(RAEUME); s.js("(s)=>{__M.stell(s)}", ORT); s.js(SETZE, szene); s.js(LAUF, [False, 17, 20]); E = {an: zustaende(s.js(LAUF, [an, 17, 40])['erst']) for an in (True, False)}; ziel = [z or 'weit' for z in E[False][-1][1]]; s.js(ZUSTAND, [[], ziel])
        for ms in (100, 300, 600):
            for an in (False, True): Z = [q[1] for q in E[an] if q[0] <= ms][-1]; s.js(ZEIG, Z); s.p.screenshot(path=os.path.join(o.ordner, f"{name}-{ms}-{'neu' if an else 'alt'}.png")); aus[f"{name}-{ms}-{'neu' if an else 'alt'}"] = Z
        s.js(ZEIG, ziel); s.p.screenshot(path=os.path.join(o.ordner, f'{name}-fertig.png'))
    s.zu(); return aus

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('was'); a.add_argument('aus'); a.add_argument('--runden', type=int, default=6); a.add_argument('--ordner', default=None); a.add_argument('--regeln', default='bauhuette.reihenfolge,bauhuette.nahstufe', help='welche Regeln in der neuen Fassung arbeiten'); a.add_argument('--szene', default='', help='nur diese Ankünfte, mit Komma getrennt'); o = a.parse_args(); NEU = '&kern=nur:' + o.regeln; stand = Stand('jetzt')
    try:
        with sync_playwright() as pw: r = {'laden': laden, **{k: v for k, v in globals().items() if k in ('bilder', 'zeiten', 'engpass', 'planung', 'aufnahmen')}}[o.was](pw, stand, o)
        json.dump(r, open(o.aus, 'w'), ensure_ascii=False)
    finally: stand.zu()
