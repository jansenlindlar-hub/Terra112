"""Wie sehr sieht man den Unterschied zwischen Nah-, Fern- und Weitstufe? Echter Renderer, eingefrorene Zeit, je Bauwerk mehrere Abstände.
  python3 stufen.py <aus.json>      Rohwerte; werte/stufen.json ist die auf das Nötige gekürzte Fassung davon."""
import json, os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'messen'))
from messen import *
stand = Stand('jetzt'); AUS = sys.argv[1]
BAUTEN = [['burg', 97, .86], ['haus', 11, 1], ['turm', 23, 1], ['kirche', 31, 1], ['muehle', 41, 1], ['tor', 53, 1], ['leuchtturm', 61, 1], ['tempel', 71, .8], ['haus', 83, 1.1], ['burg', 45, .7]]
SETZE = """([was,s,gross,i])=>{const S=__terra.genesis.spiel,B=S.bauh,p=__terra.player.pos;const g={was,v:2,s,gross,hoch:1,schlank:1,ecken:4,tuerme:0,spitz:1,dach:1,schmuck:0.6,fahnen:1,garten:0,brunnen:0,statue:0,licht:0.7,eigen:0.5,stoff:null,farbe:null,stimmung:null};const X=window.__X||(window.__X=[p.x,p.z]);const b=B.setze({g,x:X[0]+(i%4)*110-160,z:X[1]+Math.floor(i/4)*110-110,d:0,name:{de:'P'+i,en:'P'+i},von:'Probe'});b.f=1;b.e=1;(window.__P||(window.__P=[])).push(b);return [b.i,b.R,b.x,b.y,b.z]}"""
BAU = """async(i)=>{const B=__terra.genesis.spiel.bauh,b=__P[i];if(!B.R.get(b.i))B.R.set(b.i,{});const R=()=>B.R.get(b.i);const Z={};for(const a of ['weit','fern','nah']){if(R()[a])continue;const t=performance.now();B._rechne(b,a);for(let k=0;k<4000&&!R()[a];k++){B.lader?.frame();await new Promise(r=>setTimeout(r,5));if(!R()['w'+a]&&!R()[a]&&!R().laedt)B._rechne(b,a)}Z[a]=Math.round(performance.now()-t)}const D=(m)=>m?Math.round(((m.a?.geometry.index.count||0)+(m.c?.geometry.index.count||0))/3):0;return {ms:Z,drei:{nah:D(R().nah),fern:D(R().fern),weit:D(R().weit)},hoehe:R().nah?.hoehe}}"""
MISS = """([i,d,w,hoch])=>{const T=__terra,E=T.engine,B=T.genesis.spiel.bauh,b=__P[i],R=B.R.get(b.i),g=E.renderer.getContext(),W=g.drawingBufferWidth,H=g.drawingBufferHeight;
 const alle=__P.map(q=>B.R.get(q.i)).filter(Boolean);for(const q of alle)for(const a of ['nah','fern','weit'])for(const x of q[a]?.netze||[])x.visible=false;
 for(const c of E.scene.children)if(!c.isLight&&!c.userData?.probe){c.userData.war??=c.visible}
 const h=(R.nah.hoehe||10),cx=b.x+Math.sin(w)*(b.R+d),cz=b.z+Math.cos(w)*(b.R+d),cy=b.y+hoch;const cam=E.camera;cam.position.set(cx,cy,cz);cam.lookAt(b.x,b.y+h*0.42,b.z);cam.updateMatrixWorld(true);
 const zeig=(a)=>{for(const k of ['nah','fern','weit'])for(const x of R[k]?.netze||[]){x.visible=k===a;if(x.userData.stoff&&k===a)x.material=x.userData.stoff}for(const k of [a]){const m=R[k];if(m)B._stell(b,m,1,9)}};
 const bild=(a)=>{zeig(a);E._frame=0;E.requestShadowUpdate?.();E.renderer.shadowMap.needsUpdate=true;E.renderer.setRenderTarget(null);E.renderer.clear(true,true,true);E.renderer.render(E.scene,cam);const p=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,p);return p};
 const leer=(()=>{for(const k of ['nah','fern','weit'])for(const x of R[k]?.netze||[])x.visible=false;E.renderer.setRenderTarget(null);E.renderer.clear(true,true,true);E.renderer.render(E.scene,cam);const p=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,p);return p})();
 const N=bild('nah'),F=bild('fern'),V=bild('weit'),N2=bild('nah');const ab=(P,q)=>Math.abs(P[q]-leer[q])+Math.abs(P[q+1]-leer[q+1])+Math.abs(P[q+2]-leer[q+2])>6;
 const vgl=(P)=>{let n=0,s=0,s2=0,stark=0,rand=0;for(let q=0;q<W*H*4;q+=4){const a=ab(N,q),c=ab(P,q);if(!a&&!c)continue;n++;if(a!==c)rand++;const l=0.299*(N[q]-P[q])+0.587*(N[q+1]-P[q+1])+0.114*(N[q+2]-P[q+2]),e=Math.abs(l);s+=e;s2+=l*l;if(e>16)stark++}return {n,mittel:s/(n||1),rms:Math.sqrt(s2/(n||1)),stark:stark/(n||1),rand:rand/(n||1)}};
 // Was das Auge auf Armlänge zusammenzieht: dieselbe Rechnung auf Kästchen von zwei mal zwei Bildpunkten
 const grob=(P)=>{let n=0,s=0;for(let y=0;y+1<H;y+=2)for(let x=0;x+1<W;x+=2){let a=0,c=0,da=false;for(const o of [0,1,W,W+1]){const q=(y*W+x+o)*4;if(ab(N,q)||ab(P,q))da=true;a+=0.299*N[q]+0.587*N[q+1]+0.114*N[q+2];c+=0.299*P[q]+0.587*P[q+1]+0.114*P[q+2]}if(!da)continue;n++;s+=Math.abs(a-c)/4}return s/(n||1)};
 return {W,H,fern:{...vgl(F),grob:grob(F)},weit:{...vgl(V),grob:grob(V)},nichts:{...vgl(leer),grob:grob(leer)},ruhe:vgl(N2),pxm:H/(2*Math.tan(cam.fov*Math.PI/360)*d)}}"""
with sync_playwright() as pw:
    s = Seite(pw, stand, '', 'medium', 390, 844, 1.08); s.js("()=>{if(__terra.state==='orbit')__terra.genesis.enter()}"); s.wahr("__terra.state==='world'||(__M.lauf(6,0.05,false),false)", 240, 120); s.js("()=>__M.gleich(1.08)"); s.js("(s)=>{__M.stell(s)}", {'x': -134, 'z': -4058.7, 'agl': 0, 'b': 3.338, 'p': 0.12, 'zoom': 6, 'mode': 'walk', 'uhr': 11, 'setz': 40}); s.js("(s)=>__M.baue(s)", {'x': -134, 'z': -4058.7, 'setz': 40}); s.js("()=>__M.lauf(20,0.05,false)")
    s.js("()=>{const B=__terra.genesis.spiel.bauh;B._zeige=()=>{};__terra.genesis.spiel.schoepf.bauer&&(__terra.genesis.spiel.schoepf.bauer.frame=()=>{})}")
    O = []; t0 = time.time()
    for i, (was, saat, gross) in enumerate(BAUTEN): b = s.js(SETZE, [was, saat, gross, i]); r = s.js(BAU, i); O.append({'was': was, 'saat': saat, 'R': b[1], **r}); print(was, round(b[1], 1), r, round(time.time() - t0), 's', flush=True)
    s.js("()=>__M.lauf(30,0.05,false)")
    # Alles andere weg: Boden, Himmel, Bauwerk bleiben
    s.js("""()=>{const S=__terra.engine.scene,B=__terra.genesis.spiel.bauh;for(const c of S.children){if(c.isLight)continue;let bau=false;c.traverse?.(x=>{if(x.userData?.bau!==undefined)bau=true});if(bau||c.userData?.bau!==undefined)continue;const n=c.children?.length||0;if(c.isGroup&&n>20)continue;if(c===__terra.engine.sky?.group)continue;c.visible=false}}""")
    D = []
    for i, q in enumerate(O):
        for d in (12, 20, 32, 48, 70, 100, 140, 190, 250, 360, 520):
            for w in (0.35,):
                m = s.js(MISS, [i, d, w, 1.7]); D.append({'bau': i, 'd': d, 'w': w, **m})
        z = [x for x in D if x['bau'] == i and x['w'] == 0.35]; print(q['was'], ' '.join(f"{x['d']}m {x['pxm']:.1f}px/m F{x['fern']['grob']:.1f}/{x['fern']['rand']*100:.1f}% W{x['weit']['grob']:.1f}/{x['weit']['rand']*100:.1f}% r{x['ruhe']['mittel']:.2f}" for x in z), round(time.time() - t0), 's', flush=True)
    json.dump({'bauten': O, 'daten': D}, open(AUS, 'w')); print('Fehler', s.fehler[:3]); s.zu()
stand.zu()
