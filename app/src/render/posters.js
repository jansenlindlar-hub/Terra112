// Kulturplakate: zwölf entworfene, fiktive Motive – auf eine Zeichenfläche gemalt, ein gemeinsames Bild je Sprache.
// Der Zeichencode stammt aus dem Begleitpaket des Projekts (Material/plakate.mjs) und ist unverändert übernommen;
// darunter stehen die englischen Texte und die Anbindung an TERRA (posterAtlas).

// TERRA • 12 entworfene, fiktive Motive. Kein Netz. Einmal laden oder auf einen Canvas zeichnen.
// Lokalisierung über labels = { jazz: ['JAZZ', 'AM FLUSS', 'QUARTETT'], ... }.
// Für das mitgelieferte PNG ist dieser Generator zur Laufzeit nicht nötig.
export const posters = [
 ['jazz','JAZZ','AM FLUSS','KONZERTREIHE','#d53522','#f7e6bd','#1d1b1b'],
 ['film','SEEKINO','UNTER STERNEN','FILM AM UFER','#183358','#f9e4b7','#f9b336'],
 ['market','MARKT','AM PLATZ','BROT UND OBST','#ffe2a6','#154b38','#db4423'],
 ['art','FORM','ATELIERS','OFFENE TÜREN','#ede4d7','#1d2226','#d35436'],
 ['theatre','BÜHNE','ZWEI STIMMEN','SCHAUSPIEL','#452e48','#ffdaba','#e35f58'],
 ['alps','BERGLUFT','AUF DEM GRAT','WANDERWEGE','#316576','#f0eadc','#fe8f4c'],
 ['wheels','VELO','AM SONNTAG','GEMEINSAM ROLLEN','#f0c84b','#1c3240','#c64427'],
 ['quai','QUAI','KLANG AM WASSER','OPEN AIR','#122d32','#fbe6c5','#6fbba9'],
 ['swim','FREIBAD','AB INS WASSER','SOMMER AM SEE','#187b99','#fff1d2','#ff7a56'],
 ['cafe','KAFFEE','FRISCH GERÖSTET','HAUSMISCHUNG','#663928','#f5e3bf','#e6894e'],
 ['print','DRUCK','FARBE AUF PAPIER','GRAFIKWERKSTATT','#e9dfc9','#273b78','#e64834'],
 ['forest','WALD','LEISE PFADE','NATUR ERLEBEN','#16493d','#f2dc98','#8eae6d']
];
// Bildursprung links oben. Ausschneiden mit Abstand zur Nachbarzelle, innen 2:3.
export function uvRect(i){
 if(!Number.isInteger(i)||i<0||i>=posters.length)throw RangeError('Ungültiger Plakatindex')
 const u=(i%4)*256, v=Math.floor(i/4)*384;
 return [(u+6)/1024,(v+9)/1152,(u+250)/1024,(v+375)/1152];
}
export function paintPosters(canvas,labels={}){
 canvas.width=1024;canvas.height=1152;
 const c=canvas.getContext('2d');
 function rect(x,y,w,h,t){c.fillStyle=t;c.fillRect(x,y,w,h)}
 function cir(x,y,r,t){c.fillStyle=t;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 function poly(t,...pts){c.fillStyle=t;c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);c.closePath();c.fill()}
 function line(t,w,...pts){c.strokeStyle=t;c.lineWidth=w;c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);c.stroke()}
 function label(word,x,y,width,size,t,weight=900){
   c.fillStyle=t;c.textAlign='left';c.textBaseline='alphabetic'
   const face=n=>weight+' '+n+'px "Helvetica Neue",Arial,"DejaVu Sans",sans-serif';
   c.font=face(size);const scale=Math.min(1,width/Math.max(1,c.measureText(word).width));c.font=face(size*scale);
   c.fillText(word,x,y,width)
 }
 for(let i=0;i<posters.length;i++){
   const [key,title,sub,footer,bg,fg,ac]=posters[i], words=labels[key]||[title,sub,footer]
   c.save();c.translate((i%4)*256,Math.floor(i/4)*384);c.beginPath();c.rect(0,0,256,384);c.clip()
   rect(0,0,256,384,bg);rect(14,17,228,350,fg);rect(17,20,222,344,bg)
   label(words[0],key==='jazz'?33:26,key==='jazz'?79:88,197,72,fg)
   label(words[1],28,109,200,12,fg,700);rect(28,118,200,2,fg)
   c.save();c.beginPath();c.rect(18,124,220,202);c.clip()
   if(key==='jazz'){
     poly(ac,36,283,178,137,231,173,141,245,221,264,200,309,38,311)
     c.save();c.translate(42,265);c.rotate(.15);for(let j=0;j<14;j++){rect(11*j,0,9,38,fg);if(![2,6].includes(j%7))rect(11*j+7,0,6,23,ac)}c.restore()
     cir(67,167,20,fg);cir(67,167,14,bg)
   }else if(key==='film'){
     cir(157,201,60,ac);poly(fg,13,251,68,198,116,237,157,221,242,257,242,273,10,296)
     poly(bg,13,265,68,210,120,246,165,225,249,258,245,350,8,350)
     for(let j=0;j<7;j++)poly(ac,43+j*7,257+j*10,185-j*6,251+j*10,123-j*3,263+j*10)
     poly(fg,165,293,225,292,211,301,172,301);poly(fg,166,287,194,238,193,288);poly(fg,200,286,199,251,218,285)
   }else if(key==='market'){
     for(const x of [63,131,199]){cir(x,254,45,ac);cir(x-11,239,8,bg);line(fg,6,x,216,x-8,181);c.save();c.translate(x,194);c.rotate(-.53);c.scale(1,.38);cir(25,0,30,fg);c.restore()}
     rect(15,298,228,10,fg)
   }else if(key==='art'){
     cir(101,212,80,ac);rect(105,188,109,120,fg)
     for(let j=0;j<6;j++)line(bg,4,36,300-j*11,189,145-j*11)
   }else if(key==='theatre'){
     poly(ac,28,139,145,158,130,243,79,296,51,255);poly(fg,117,185,225,149,223,272,170,316,135,286)
     for(const x of [58,105,143,190])cir(x,x<130?191:221,9,bg)
     line(bg,7,63,246,80,232,102,238);line(bg,7,153,264,172,277,201,259)
   }else if(key==='alps'){
     cir(181,184,47,ac);poly(fg,0,312,91,139,144,238,178,190,256,309,256,340,0,340)
     poly(bg,12,318,86,181,70,230,102,195,96,260,134,239,165,284,180,216,239,312,168,325)
     poly(ac,13,306,81,275,239,311,239,335,15,335)
   }else if(key==='wheels'){
     for(const x of [71,181]){cir(x,248,49,fg);cir(x,248,41,bg);cir(x,248,6,fg)}
     line(ac,9,71,248,106,187,154,187,129,248,71,248,106,187,129,248)
     line(fg,7,181,248,150,167,174,157);line(fg,8,89,181,119,181)
   }else if(key==='quai'){
     for(let j=0;j<20;j++){const h=22+Math.pow(Math.cos(j*.41),2)*108;rect(30+j*10,264-h,6,h,j<10?ac:fg);rect(30+j*10,272,6,h*.34,j<10?fg:ac)}
   }else if(key==='swim'){
     cir(158,181,52,ac)
     for(let j=0;j<6;j++){let pts=[];for(let x=0;x<270;x+=2)pts.push(x,219+j*17+6*Math.cos(x*.074+j*.61));line(fg,6,...pts)}
     line(fg,6,42,208,42,161,53,152,68,152,74,164,74,209)
   }else if(key==='cafe'){
     cir(202,242,32,fg);cir(202,242,24,bg);
     cir(119,208,80,fg);rect(22,124,174,82,bg);rect(36,207,166,6,fg);rect(32,292,188,6,ac)
     for(let j=0;j<3;j++){let x=88+j*32;line(ac,5,x,191,x+8,177,x-3,159,x+3,135)}
   }else if(key==='print'){
     for(let j=0;j<7;j++){poly(j%2?fg:ac,26+j*28,152,48+j*28,152,103+j*28,292,81+j*28,292)}
     cir(85,240,40,bg);cir(85,240,28,fg)
   }else{
     cir(130,178,46,fg)
     for(let j=0;j<6;j++){const x=26+j*42;poly(j%2?ac:bg,x-45,298,x,146+(j%3)*26,x+45,298)}
     poly(fg,86,330,138,246,128,280,161,330)
   }
   c.restore();rect(28,333,200,2,fg);label(words[2],28,354,190,11,fg,700)
   let h=6345+i
   for(let j=0;j<1900;j++){h=(Math.imul(1664525,h)+1013904223)>>>0;rect(17+(h%221),19+((h>>>10)%345),1,1,h%2?'#ffffff19':'#00000019')}
   c.restore()
 }
 return canvas;
}

/** Englische Texte der zwölf Motive (Titel, Unterzeile, Fußzeile). */
export const POSTER_LABELS_EN = {
  jazz: ['JAZZ', 'BY THE RIVER', 'CONCERT SERIES'], film: ['LAKE CINEMA', 'UNDER THE STARS', 'FILM ON THE SHORE'],
  market: ['MARKET', 'ON THE SQUARE', 'BREAD AND FRUIT'], art: ['FORM', 'STUDIOS', 'OPEN DOORS'],
  theatre: ['STAGE', 'TWO VOICES', 'DRAMA'], alps: ['SUMMITS', 'ON THE RIDGE', 'HIKING TRAILS'],
  wheels: ['CYCLE', 'ON SUNDAY', 'RIDE TOGETHER'], quai: ['QUAY', 'SOUND ON THE WATER', 'OPEN AIR'],
  swim: ['LIDO', 'INTO THE WATER', 'SUMMER AT THE LAKE'], cafe: ['COFFEE', 'FRESHLY ROASTED', 'HOUSE BLEND'],
  print: ['PRINT', 'COLOUR ON PAPER', 'GRAPHIC WORKSHOP'], forest: ['FOREST', 'QUIET PATHS', 'DISCOVER NATURE'],
};

/** Zeichenfläche mit allen zwölf Motiven in der Sprache der App (1024 × 1152, Ursprung oben links). */
export function posterCanvas(lang = 'de') {
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1024, 1152) : Object.assign(document.createElement('canvas'), { width: 1024, height: 1152 });
  return paintPosters(canvas, lang === 'de' ? {} : POSTER_LABELS_EN);
}
