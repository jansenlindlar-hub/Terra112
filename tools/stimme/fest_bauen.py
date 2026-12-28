"""Spricht die feststehenden Sätze der Tiefe einmal vor und legt sie als kleine Tondateien ab (app/assets/library/stimme/fest, Verzeichnis in app/src/stimme/fest.js).

Auf dem Telefon muss dafür kein Stimmenmodell geladen werden. Neu bauen, wenn sich ein Satz in unten/worte.js oder der Klang der Stimme (stimme.js, werk.js, klang.js) ändert;
bis dahin spricht wie bisher das Modell, denn der Dateiname hängt am Satz und seinen Einstellungen. Braucht Chrome (playwright) und ffmpeg."""
import base64, http.server, os, socketserver, subprocess, tempfile, threading
from playwright.sync_api import sync_playwright
os.environ.setdefault('NO_PROXY', '127.0.0.1,localhost'); APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'app'); ZIEL = APP + '/assets/library/stimme/fest'
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm'}
    def __init__(s, *a, **k): super().__init__(*a, directory=APP, **k)
    def log_message(s, *a): pass
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True; allow_reuse_address = True
srv = S(('127.0.0.1', 8783), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = r"""async()=>{
 const g='/src/features/genesis/',{Stimme}=await import('/src/stimme/stimme.js'),{sag}=await import(g+'geschichten.js');await import(g+'unten/worte.js');
 const ctx=new AudioContext(),st=new Stimme({scape:{ctx}});window.__st=st;st.festAus=true;const L=[];
 const tief=(l,leise)=>{const q=st.profil({a:77,g:1,s:0},l,{fluestern:leise,tief:leise?0:0.55});if(!leise){q.hoehe=0.72;q.tempo=1.02}return q};
 for(const l of ['de','en']){const alle=(k,q)=>{const war=new Set();for(let i=0;i<6;i++){const x=sag(k,{},l,i);if(!x||war.has(x))continue;war.add(x);L.push({k,l,x,q})}};
  for(const k of ['e_korb1','e_korb2','e_korb3','e_ohne','e_getan','e_verrat'])alle(k,tief(l,true));for(const k of ['e_gruss','e_gefangen','e_geh','e_lauf','e_wahl','x_tor','x_siegel','x_rat'])alle(k,tief(l,false));
  for(const n of [1,3,5,7,8,9])alle('p'+n,st.profil({a:3+n*7,g:n===2||n===8?0:1,s:-0.6},l,{laune:'traurig'}));}
 window.__L=L;return L.map(e=>[e.k,e.l,e.x,st._schluessel(e.x,e.q)])}"""
EINS = r"""async(i)=>{const e=__L[i],b=await __st.bereite(e.x,e.q);if(!b)return null;const a=b.getChannelData(0),o=new Int16Array(a.length);let m=0;for(let k=0;k<a.length;k++){m=Math.max(m,Math.abs(a[k]));o[k]=Math.max(-32768,Math.min(32767,Math.round(a[k]*32767)))}const B=new Uint8Array(o.buffer);let s='';for(let k=0;k<B.length;k+=32768)s+=String.fromCharCode.apply(null,B.subarray(k,k+32768));return {sr:b.sampleRate,d:b.duration,m,b:btoa(s)}}"""
TMP = tempfile.mkdtemp()
def streu(s):
    h = 0x811c9dc5
    for c in s.encode('utf-16-le'): h = ((h ^ c) * 0x01000193) & 0xffffffff
    return f'{h:08x}'
os.makedirs(ZIEL, exist_ok=True); [os.remove(f'{ZIEL}/{f}') for f in os.listdir(ZIEL)]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required']); p = b.new_page(); p.on('pageerror', lambda e: print('FEHLER', str(e)[:300])); p.goto('http://127.0.0.1:8783/manifest.webmanifest')
    L = p.evaluate(JS); print(len(L), 'Sätze'); N = {}; ges = 0; dauer = 0
    for i, (k, l, x, key) in enumerate(L):
        r = p.evaluate(EINS, i)
        if not r: print('KEIN TON', k, l, x); continue
        h = streu(key); assert h not in N, (h, key, N.get(h)); N[h] = [k, l, x, key]; roh = os.path.join(TMP, h + '.s16'); open(roh, 'wb').write(base64.b64decode(r['b']))
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(int(r['sr'])), '-ac', '1', '-i', roh, '-c:a', 'libmp3lame', '-b:a', '48k', '-write_xing', '1', f'{ZIEL}/{h}.mp3'], check=True)
        ges += os.path.getsize(f'{ZIEL}/{h}.mp3'); dauer += r['d']; print(k, l, h, f"{r['d']:.1f} s, Spitze {r['m']:.2f}, {x[:50]}", flush=True)
    b.close()
H = list(N); FJ = APP + '/src/stimme/fest.js'; alt = open(FJ).read(); i, j = alt.index('new Set(`') + 9, alt.index('`.split'); open(FJ, 'w').write(alt[:i] + '\n'.join(' '.join(H[k:k + 20]) for k in range(0, len(H), 20)) + alt[j:]); print(len(N), 'Dateien', round(ges / 1024), 'kB,', round(dauer), 's'); srv.shutdown()
