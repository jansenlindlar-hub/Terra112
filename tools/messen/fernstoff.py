#!/usr/bin/env python3
"""Lohnt sich für Bauwerke in der Ferne ein eigener, schlanker Schattierer? Vergleicht ihn mit dem Stoff, der überall gilt.

  fernstoff.py [--stufe medium]        schreibt docs/fernstoff.md, rund neun Minuten
  fernstoff.py --fahrt                 zählt nur neu, was auf der Messfahrt in der Ferne steht, und schreibt den Bericht

Der schlanke Schattierer steht nur hier und ist nicht Teil der App. Er kennt weder Gewebe noch Rauschen, Fugen, Kanten, Moos und Fackeln, nur Farbe je Stoff,
Nässe, Glanz von Metall und leuchtende Fenster. Damit er aus der Ferne dieselbe mittlere Farbe trifft, wird er an sechs Burgen eingestellt und an sechs
anderen geprüft. Gemessen wird viererlei:

  Kosten       hundertmal dieselbe Burg in kleinen Kacheln, abwechselnd mit beiden Stoffen; Bildpunkte und Entfernung sind wie im Spiel
  Anteil       was davon in einem ganzen Bild des Spiels übrig bleibt; mehr kann kein Schattierer sparen
  Vorkommen    wie viele Bauwerke auf der Messfahrt in der Fernstufe zu sehen sind und wie viele Bildpunkte sie zusammen füllen
  Unterschied  dasselbe fertige Bild mit beiden Stoffen, dazu zweimal mit demselben, damit man weiß, was allein die Zeit ausmacht

Gerechnet wird mit SwiftShader auf dem Prozessor. Das Verhältnis der beiden Stoffe ist damit ein Anhalt, die Millisekunden sind keiner für ein Telefon."""
import argparse, json, os, statistics as st, time
from playwright.sync_api import sync_playwright
from messen import Seite, Stand, WURZEL, zur_kueste

SCHLANK = r"""
uniform vec3 uFak[64];
void werk(vec3 w, vec3 N, vec3 V, vec3 T, float dist, float uhr, out vec3 al, out float ao, out float ra, out float me, out vec3 n, out vec3 em) {
  float L = floor(vS.x + 0.5), g = vS.y; n = N; ao = 1.0; ra = 0.86; me = 0.0; em = vec3(0.0); al = vC * uFak[int(clamp(L, 0.0, 63.0))];
  if (L > 14.5 && L < 20.5) { if (g > 0.4 && g < 0.7) { em = vC * (0.05 + 1.5 * uGlut) * 0.8; ra = 0.2; } else { em = vC * mix(0.35 + 0.65 * uGlut, 2.2, g); ra = 0.25; } }
  else if (L > 21.5 && L < 22.5) { me = 1.0; ra = 0.36; }
  else if (L < 11.5 || (L > 35.5 && L < 37.5)) { al = mix(al, vec3(0.085, 0.066, 0.045), 0.25 * exp(-max(w.y - uFuss, 0.0) * 1.9) * (1.0 - smoothstep(0.25, 0.7, abs(N.y)))); vec3 nw = nass(w.y - uNass.x, N.y, 0.3, 0.5, ra); al *= nw.x; ra = nw.y; }
}
"""

JS = r"""window.__F={
 async los(basis,schlank){const F=this,T=F.T=await import(basis+'vendor/three.min.js'),E=await import(basis+'src/features/genesis/bauhuette/entwuerfe.js'),a=__terra;F.a=a;F.E=E;F.B=a.genesis.spiel.bauh;F.fak={value:Array.from({length:64},()=>new T.Vector3(1,1,1))};F.nur={value:-1};F.quelle=schlank;const P=a.genesis.pruefung;if(P.an)P.ende();for(const b of [...F.B.s.L])if(b.was==='burg'&&b.w===a.genesis.spiel.place.welt)F.B.streiche(b);
  F.rt=new T.WebGLRenderTarget(800,800,{type:T.FloatType,depthBuffer:true});},
 // Die Richtung mit dem freiesten Blick: Nirgends steht ein Hügel dazwischen
 frei(){const F=this,b=F.b,O=F.B.place;let best=-1e9;for(let k=0;k<48;k++){const w=k*0.1309,x=Math.sin(w),z=Math.cos(w);let m=1e9;for(let d=b.R+10;d<2400;d+=30)m=Math.min(m,b.y+10+(4+d*0.09)*0.9-O.h(b.x+x*d,b.z+z*d));if(m>best){best=m;F.richtung=[x,z]}}return [F.richtung,best]},
 burg(s){const F=this,b=F.B.setze({g:{...F.E.wuerfle({was:'burg'},F.E.zufall(s)),v:2},x:-20,z:-72,d:0.4,name:{de:'Probe',en:'Probe'},von:'Probe'});b.f=1;b.stk=1;b.e=1;b.e2=1;return F.b=b},
 // Kamera über dem Wasser, so weit weg, dass die Burg px Bildpunkte breit ist; der Blick ist fest
 blick(px){const F=this,a=F.a,b=F.b,e=a.engine,H=e.renderer.domElement.height,d=(b.R/px/Math.tan((e.camera.fov||60)*Math.PI/360))*H,ri=F.richtung,x=b.x+ri[0]*d,z=b.z+ri[1]*d,y=b.y+14+d*0.09,zy=b.y+10,yaw=Math.atan2(b.x-x,-(b.z-z)),pitch=Math.atan2(zy-y,Math.hypot(b.x-x,b.z-z)),p=a.player;
  a.guide={active:true,tick(){},arrived(){},shifted(){},climbRate:0,ascentSeconds:0,loadAt:null,drive:()=>{p._setMode('glide');p.agl=Math.max(0,y-F.B.place.h(x,z));p.vel.x=p.vel.y=p.vel.z=0;p.pos.x=x;p.pos.y=y-1.2;p.pos.z=z;p.speed=0;p.firstPerson=true;return true},shoot:(dt)=>{a.rig.film(dt,{x,y,z,yaw,pitch:-pitch,roll:0},1,d)}};return d},
 netze(){const R=this.B.R.get(this.b.i);return (R&&(R.weit||R.fern)&&(R.weit||R.fern).netze||[]).filter((q)=>q.isMesh)},
 stoff(art){const F=this;for(const q of F.netze()){const m=q.userData.stoff||(q.userData.stoff=q.material);q.__v||=new Map();if(art==='wie es ist'){q.material=m;continue}if(!q.__v.has(art)){const n=m.clone(),schl=art.includes('schlank'),nur=art.includes('nur');
   n.onBeforeCompile=(s,r)=>{m.onBeforeCompile(s,r);let f=s.fragmentShader;if(schl){const i=f.indexOf('void werk('),j=f.indexOf('#include',i);f=f.slice(0,i)+F.quelle+f.slice(j);const k=f.indexOf('for (int i = 0; i < 6; i++) { vec4 q = uLa[i]'),l=f.indexOf('diffuseColor.rgb = al * ao',k);if(k<0||l<0)throw new Error('Fackeln nicht gefunden');f=f.slice(0,k)+f.slice(l);s.uniforms.uFak=F.fak}if(nur){f=f.replace('vec3 bN = normalize(vTerraN)','if(abs(floor(vS.x+0.5)-uNur)>0.5)discard; vec3 bN = normalize(vTerraN)').replace('void main() {','uniform float uNur;\nvoid main() {');s.uniforms.uNur=F.nur}s.fragmentShader=f};
   n.customProgramCacheKey=()=>m.customProgramCacheKey()+'|'+art;q.__v.set(art,n)}q.material=q.__v.get(art)}},
 // Nur die Burg, in n Kacheln von px Bildpunkten, mit derselben Winkelgröße je Bildpunkt wie im Spiel
 kacheln(px,n){const F=this,a=F.a,e=a.engine,R=e.renderer,c0=e.camera,c=new F.T.PerspectiveCamera(2*Math.atan(px*Math.tan(c0.fov*Math.PI/360)/R.domElement.height)*180/Math.PI,1,c0.near,c0.far),b=F.b,weg=[],je=Math.floor(800/px);c.position.copy(c0.position);c.lookAt(b.x,b.y+10,b.z);c.updateMatrixWorld();
  const M=new Set(F.netze());for(const q of e.scene.children)if(q.visible&&!q.isLight&&!M.has(q)){q.visible=false;weg.push(q)}const s=R.shadowMap.autoUpdate,ac=R.autoClear,alt=R.getRenderTarget();R.shadowMap.autoUpdate=false;R.autoClear=false;R.setRenderTarget(F.rt);F.rt.viewport.set(0,0,800,800);F.rt.scissorTest=false;R.setClearColor(0x000000,0);R.clear();
  try{for(let i=0;i<n;i++){F.rt.viewport.set((i%je)*px,Math.floor(i/je)%je*px,px,px);R.setRenderTarget(F.rt);R.render(e.scene,c)}}finally{R.autoClear=ac;R.shadowMap.autoUpdate=s;for(const q of weg)q.visible=true;}
  return ()=>{F.rt.viewport.set(0,0,800,800);R.setRenderTarget(alt)}},
 lies(px){const F=this,R=F.a.engine.renderer,A=new Float32Array(px*px*4);R.readRenderTargetPixels(F.rt,0,0,px,px,A);return A},
 mittel(px){const A=this.lies(px),s=[0,0,0];let n=0;for(let i=0;i<A.length;i+=4)if(A[i+3]>0){n++;for(let k=0;k<3;k++)s[k]+=A[i+k]}return [n,s.map((v)=>v/Math.max(1,n))]},
 kosten(px,n){const F=this,t0=performance.now(),zu=F.kacheln(px,n);F.lies(1);const t=performance.now()-t0;zu();return t},
 klassen(){const S=new Map();for(const q of this.netze()){const A=q.geometry.getAttribute('aS').array,I=q.geometry.index.array;for(const i of I){const L=A[i*4]%64;S.set(L,(S.get(L)||0)+1)}}return [...S].sort((a,b)=>b[1]-a[1]).map((q)=>q[0])},
 // Das fertige Bild rund um die Burg
 kasten(px){__terra.step(1/60);/* in demselben Zug zeichnen und lesen: Danach darf der Browser die Leinwand leeren */const F=this,e=F.a.engine,g=e.renderer.getContext(),W=e.renderer.domElement.width,H=e.renderer.domElement.height,v=new F.T.Vector3(F.b.x,F.b.y+10,F.b.z).project(e.camera),n=Math.round(px*1.25),x=Math.round((v.x*0.5+0.5)*W-n/2),y=Math.round((v.y*0.5+0.5)*H-n/2),A=new Uint8Array(n*n*4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(x,y,n,n,g.RGBA,g.UNSIGNED_BYTE,A);return {n,A:Array.from(A)}}
};"""


def schritte(s, n, dt=1 / 60): s.js("async([n,dt])=>{for(let i=0;i<n;i++){__terra.step(dt);if(i%3===2)await new Promise(r=>setTimeout(r,0))}}", [n, dt])
def bereit(s):
    for _ in range(200):
        s.js("()=>__M.lauf(3,0.05,false)")
        if s.js("()=>{const F=__F;return F.netze().length>0&&!!F.B.R.get(F.b.i).weit}"): return
        s.p.wait_for_timeout(120)
    raise SystemExit('Die Fernstufe kommt nicht')
def rgb(k): return [k['A'][i:i + 3] for i in range(0, len(k['A']), 4)]
def unterschied(a, b):
    A, B = rgb(a), rgb(b); d = [max(abs(x - y) for x, y in zip(p, q)) for p, q in zip(A, B)]; d.sort(); m = lambda L: [sum(p[k] for p in L) / len(L) for k in range(3)]; ma, mb = m(A), m(B)
    return {'mittel': sum(d) / len(d), 'p95': d[int(.95 * len(d))], 'farbe': [round(y - x, 2) for x, y in zip(ma, mb)]}


ZAEHLE = r"""()=>{const a=__terra,e=a.engine,B=a.genesis.spiel.bauh,c=e.camera,H=e.post?.ih||e.renderer.domElement.height,V=c.position,f=Math.tan(c.fov*Math.PI/360);let n=0,px=0;const M=c.projectionMatrix.clone().multiply(c.matrixWorldInverse);for(const b of B.s.L){const R=B.R.get(b.i);if(!R||!R.klein||!(R.weit||R.fern))continue;const p=V.clone().set(b.x,b.y+b.R*0.6,b.z).applyMatrix4(M);if(p.z>1||Math.abs(p.x)>1.1||Math.abs(p.y)>1.1)continue;const w=2*b.R/Math.hypot(b.x-V.x,b.y-V.y,b.z-V.z)/f/2*H;n++;px+=w*w}return [n,px]}"""
def fahrt(pw, stand, o, E):
    """Hält an neun Stellen der Messfahrt an. Welchen Teil seines Quadrats ein Bauwerk füllt, ist an den sechs Prüfburgen gemessen"""
    s, innen = zur_kueste(pw, stand, o); E['fahrt'] = []; f = st.mean(r['bildpunkte'] for r in E['kosten']) / 78 ** 2
    for t in (.08, .2, .32, .45, .55, .66, .79, .87, .945): s.js("(t)=>{const P=__terra.genesis.pruefung;P.halt=t;P.t=t*29;if(!P.an)P.fuehre();return __M.lauf(90,0.05,false)}", t); n, q = s.js(ZAEHLE); E['fahrt'].append([t, n, round(q * f)]); print(t, n, round(q * f), flush=True)
    s.zu()


def los(o):
    stand = Stand('jetzt'); E = {'commit': stand.commit, 'stufe': o.stufe, 'px': {}, 'kosten': []}
    try:
        with sync_playwright() as pw:
            s, innen = zur_kueste(pw, stand, o); E['innen'] = innen; s.p.evaluate(JS); s.js("([b,q])=>__F.los(b,q)", [stand.url, SCHLANK]); print('Blick', s.js("()=>{__F.burg(1);const r=__F.frei();return r}"), flush=True)
            def burg(n, px): s.js("(s)=>{if(__F.b)__F.B.streiche(__F.b);__F.burg(s)}", n); s.js("(px)=>__F.blick(px)", px); bereit(s); schritte(s, 4)
            # 1  Einstellen an sechs Burgen: Farbe je Stoff so, dass die Mitte stimmt
            summe = {}
            for n in range(1, 2 if o.probe else 7):
                burg(n, 78)
                for L in s.js("()=>__F.klassen()"):
                    s.js("(L)=>{__F.nur.value=L}", L); w = {}
                    for art, f in (('nur', 1), ('schlank nur', 1), ('schlank nur', .5)): s.js("([a,f])=>{__F.stoff(a);for(const v of __F.fak.value)v.setScalar(f)}", [art, f]); w[art, f] = s.js("()=>{const zu=__F.kacheln(78,1),m=__F.mittel(78);zu();return m}")
                    z = w['nur', 1][0]
                    if z < 3: continue
                    q = summe.setdefault(int(L), [0, [0, 0, 0], [0, 0, 0]]); q[0] += z
                    for k in range(3): m1, m5 = w['schlank nur', 1][1][k], w['schlank nur', .5][1][k]; q[1][k] += z * (w['nur', 1][1][k] - (2 * m5 - m1)); q[2][k] += z * 2 * (m1 - m5)
                s.js("()=>__F.stoff('wie es ist')")
            fak = {L: [max(0.05, min(3, a / b)) if b > 1e-6 else 1 for a, b in zip(q[1], q[2])] for L, q in summe.items()}; E['stoffe'] = {L: [q[0], [round(v, 3) for v in fak[L]]] for L, q in summe.items()}; print('Farben', E['stoffe'], flush=True)
            s.js("(F)=>{__F.fak.value.forEach((v)=>v.setScalar(0.8));for(const [L,f] of Object.entries(F))__F.fak.value[+L].set(...f)}", {str(L): v for L, v in fak.items()})
            # 2  Prüfen an sechs anderen
            for px in ((78,) if o.probe else (78, 48, 28)):
                U = {'schlank': [], 'zeit': []}
                for n in range(201, 202 if o.probe else 207):
                    burg(n, px); schritte(s, 10); K = []
                    for art in ('wie es ist', 'schlank', 'wie es ist'): s.js("(a)=>__F.stoff(a)", art); schritte(s, 10); K.append(s.js("(px)=>__F.kasten(px)", px))
                    U['schlank'].append(unterschied(K[0], K[1])); U['zeit'].append(unterschied(K[0], K[2]))
                    if px == 78 and o.bild: s.p.screenshot(path=os.path.join(o.bild, f'fernstoff {n}.png'))
                E['px'][px] = U; print(px, {k: [round(st.mean(u[q] for u in L), 2) for q in ('mittel', 'p95')] for k, L in U.items()}, flush=True)
            # 3  Kosten: Kacheln abwechselnd, dazu das ganze Bild
            for n in range(201, 202 if o.probe else 207):
                burg(n, 78); zeiten = {'wie es ist': [], 'schlank': []}
                for art in zeiten: s.js("(a)=>__F.stoff(a)", art); s.js("()=>__F.kosten(78,100)")
                for i in range(9):
                    for art in (list(zeiten) if i % 2 else list(zeiten)[::-1]): s.js("(a)=>__F.stoff(a)", art); zeiten[art].append(s.js("()=>__F.kosten(78,100)") / 100)
                s.js("()=>{__F.stoff('wie es ist')}"); schritte(s, 3); ganz = s.js("()=>__M.messe(12,0,1/60)")['zeit']; deckt = s.js("()=>{const zu=__F.kacheln(78,1),m=__F.mittel(78);zu();return m[0]}"); r = {'burg': n, 'jetzt': st.median(zeiten['wie es ist']), 'schlank': st.median(zeiten['schlank']), 'ganz': st.median(ganz), 'bildpunkte': deckt}; E['kosten'].append(r); print(r, flush=True)
            E['fehler'] = s.fehler; s.zu(); fahrt(pw, stand, o, E)
    finally: stand.zu()
    json.dump(E, open(os.path.join(WURZEL, 'tools/messen/werte/fernstoff.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1); return E


def de(x, n=1): return f'{x:.{n}f}'.replace('.', ',')


def urteil(E, spar, bp, ganz, U):
    L = E['fahrt']; viel = max(L, key=lambda x: x[2]); punkte = E['innen'][0] * E['innen'][1]; teil = 100 * spar * viel[2] / bp / ganz; px = max(U)
    T = f'''## Wie viel davon auf der Messfahrt vorkommt

| Stelle der Fahrt | Bauwerke in der Fernstufe im Bild | Bildpunkte zusammen |
|---:|---:|---:|
''' + '\n'.join(f'| {de(100 * t, 0)} % | {n} | {q} |' for t, n, q in L) + f'''

Gezeichnet werden innen {E['innen'][0]} × {E['innen'][1]} = {punkte} Bildpunkte. Im ungünstigsten Fall füllen die fernen Bauwerke {viel[2]} davon, das sind {de(100 * viel[2] / punkte, 1)} %.

## Urteil

'''
    sicht = f"Bei {px} Bildpunkten Breite weicht der schlanke Stoff im Mittel um {de(U[px]['schlank'][0], 1)} Stufen ab, derselbe Stoff ein paar Bilder später um {de(U[px]['zeit'][0], 1)}: Zu sehen ist der Wechsel nicht."
    if teil < 2: return T + f'''**Kein eigener Schattierer für die Ferne.** {sicht} Er halbiert ungefähr die Kosten einer Burg, aber auf der ganzen Fahrt wären das höchstens
**{de(teil, 1)} % eines Bilds**, weil alle fernen Bauwerke zusammen so wenig Fläche haben. Dafür käme ein weiteres Programm hinzu, das beim ersten Auftauchen
übersetzt werden muss, und zwei Stoffe, die bei jeder Änderung gleich gehalten werden müssten. In der Ferne spart TERRA deshalb an Dreiecken und Zeichenbefehlen.

Das gilt für die Küste, wie sie ist. Stünden dort hunderte Bauwerke, wäre neu zu messen.
'''
    return T + f'''**Es lohnt sich.** {sicht} Auf der Fahrt spart er bis zu {de(teil, 1)} % eines Bilds.
'''


def bericht(E):
    K = E['kosten']; m = lambda k: st.mean(r[k] for r in K); spar = [(r['jetzt'] - r['schlank']) for r in K]; ant = [100 * a / r['ganz'] for a, r in zip(spar, K)]; ganz = [100 * r['jetzt'] / r['ganz'] for r in K]; U = {px: {k: [st.mean(u[q] for u in L) for q in ('mittel', 'p95')] for k, L in v.items()} for px, v in E['px'].items()}
    Z = [f"| {px} | {de(u['schlank'][0], 2)} | {de(u['zeit'][0], 2)} | {de(u['schlank'][1], 1)} | {de(u['zeit'][1], 1)} |" for px, u in U.items()]
    T = f'''# Ein schlanker Schattierer für die Ferne: verglichen

Aus `tools/messen/fernstoff.py`, Stand {E['commit']}, Stufe {E['stufe']}. Verglichen wird der Stoff, der für alle Bauwerke gilt, mit einem schlanken, der weder
Gewebe noch Rauschen, Fugen, Kanten, Moos und Fackeln kennt. Eingestellt an sechs Burgen, geprüft an sechs anderen. Gerechnet mit SwiftShader auf dem Prozessor:
**Das Verhältnis ist ein Anhalt, die Millisekunden sagen nichts über ein Telefon.**

## Kosten einer Burg unter 80 Bildpunkten Breite

| | gemessen, Mittel aus {len(K)} Burgen |
|---|---:|
| Stoff wie überall | {de(m('jetzt'), 2)} ms |
| schlanker Stoff | {de(m('schlank'), 2)} ms |
| gespart je Burg | {de(st.mean(spar), 2)} ms ({de(100 * st.mean(spar) / m('jetzt'), 0)} %) |
| ganzes Bild des Spiels | {de(m('ganz'), 0)} ms |
| Anteil der Burg am ganzen Bild | {de(st.mean(ganz), 2)} % |
| Ersparnis am ganzen Bild | {de(st.mean(ant), 2)} % je Burg |
| gezeichnete Bildpunkte je Burg | {de(m('bildpunkte'), 0)} |

## Unterschied im fertigen Bild

Abweichung je Bildpunkt in Stufen von 255, im Kasten um die Burg. „Allein durch die Zeit“ heißt: zweimal derselbe Stoff, ein paar Bilder später; Wolken und
Wasser haben sich inzwischen bewegt. So viel Unterschied gibt es also auch ohne jede Änderung.

| Breite in Bildpunkten | schlank, Mittel | allein durch die Zeit, Mittel | schlank, 95 % | allein durch die Zeit, 95 % |
|---:|---:|---:|---:|---:|
''' + '\n'.join(Z) + '\n\n' + urteil(E, st.mean(spar), m('bildpunkte'), m('ganz'), U)
    open(os.path.join(WURZEL, 'docs/fernstoff.md'), 'w', encoding='utf-8').write(T)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('--stufe', default='medium'); p.add_argument('--bild'); p.add_argument('--probe', action='store_true'); p.add_argument('--fahrt', action='store_true'); o = p.parse_args(); t0 = time.time(); D = os.path.join(WURZEL, 'tools/messen/werte/fernstoff.json')
    if o.fahrt:
        E = json.load(open(D, encoding='utf-8')); E['px'] = {int(k): v for k, v in E['px'].items()}; stand = Stand('jetzt'); E['innen'] = E.get('innen') or [421, 912]
        try:
            with sync_playwright() as pw: fahrt(pw, stand, o, E)
        finally: stand.zu()
        json.dump(E, open(D, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    else: E = los(o)
    o.probe or bericht(E); print('Meldungen', E['fehler'][:5], 'nach', round(time.time() - t0), 's')
