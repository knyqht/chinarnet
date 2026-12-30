/* ChinarNet introduction reel no. 2 (41 s): "Loved Kashmir in a game? Now explore the real one."
   One unbroken camera flight over the real map: Dal Lake and Srinagar -> the Situation Room -> earthquakes -> out to the
   Mediterranean for the disturbance tracker -> back home for the news feed, exams, recruitment and reports -> closing card.
   Runs inside render.html (uses its helpers: g, cv, glass, redTag, brand, fitHead...). GI.setup() then GI.frame(t), in order.
   Pictures: NASA HLS (Landsat/Sentinel-2) and Blue Marble, public domain; OpenStreetMap streets and buildings; AWS terrain.
   No borders are drawn, on purpose. Every figure comes from data.json, disturb.json or the USGS catalogue. */
window.GI=(()=>{
const DUR=41,B0=3.4,C0=10.8,D0=16.2,E0=25.4,F0=30.6,G0=36.2,W=1080,H=1920;
const ML='https://unpkg.com/maplibre-gl@5.24.2/dist/maplibre-gl.js',ML_SRI='sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF';
const GIBS=(l,d,lv,ext)=>`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${l}/default/${d}/GoogleMapsCompatible_Level${lv}/{z}/{y}/{x}.${ext}`;
const HLS='HLS_S30_Nadir_BRDF_Adjusted_Reflectance';
// tiles are kept in memory (NASA's server is slow, and each tile is needed for many frames); a missing tile is simply empty
const TC=new Map(),lost=[],wait=[];let EMPTY,busy=0,STORE;
async function get(u){   // at most 12 at a time; kept on this computer between runs
  if(!STORE)STORE=await caches.open('cn-reel-tiles');const h=await STORE.match(u);if(h)return h.status===204?null:h.arrayBuffer();
  if(busy>=12)await new Promise(k=>wait.push(k));busy++;
  try{for(let i=0;i<4;i++){try{const r=await fetch(u,{signal:AbortSignal.timeout(30000)});if(r.ok){const b=await r.arrayBuffer();await STORE.put(u,new Response(b.slice(0)));return b}
      if([400,403,404].includes(r.status)){await STORE.put(u,new Response(null,{status:204}));return null}}catch(e){}await new Promise(k=>setTimeout(k,500*(i+1)))}
    lost.push(u);return null}finally{busy--;const k=wait.shift();if(k)k()}}
// one satellite tile: 18 October 2026 (fresh snow on the peaks), its gaps filled from two clear days before
async function sat(u){const [z,x,y]=u.split('/').slice(-3).map(Number),c=new OffscreenCanvas(256,256),q=c.getContext('2d',{willReadFrequently:true});q.globalCompositeOperation='destination-over';
  for(const d of ['2026-10-18','2026-10-03','2026-10-08']){const b=await get(GIBS(HLS,d,12,'png').replace('{z}',z).replace('{y}',y).replace('{x}',x));if(!b)continue;q.drawImage(await createImageBitmap(new Blob([b])),0,0);
    const p=q.getImageData(0,0,256,256).data;let holes=0;for(let i=3;i<p.length;i+=64)holes+=p[i]<250;if(!holes)break}
  return(await c.convertToBlob()).arrayBuffer()}
function tile(u){if(!TC.has(u))TC.set(u,u.startsWith('hls/')?sat(u):get(u));return TC.get(u)}

let map,D,J,G,Q=[],QN=0,ROADS=[],P=[],HD={},ST=[],F={};
const COL={open:'#4fe08a',closed:'#ff5a5f',unknown:'#ffc93c'};
/* ---------- camera: time, lon, lat, zoom, pitch, bearing ---------- */
const CAM=[[0,74.868,34.098,12.75,74,62],[3.4,74.852,34.092,12.9,72,108],[5.6,74.818,34.081,15.1,66,150],[7.5,74.70,34.065,12.2,66,235],[9.3,74.42,34.05,11.7,66,262],
  [10.8,74.70,34.06,8.9,42,330],[12.3,74.75,32.6,5.75,0,360],[16,74.75,32.6,5.85,0,360],[18.2,55,19.5,3.3,0,360],[23.5,55.6,19.5,3.33,0,360],[24.6,73.9,32.9,5.5,12,361],
  [26,74.90,34.07,10.6,58,372],[30.6,74.86,34.12,10.9,62,392],[36.2,74.86,34.12,12.1,72,420],[41,74.868,34.098,12.7,75,436]];
function cam(t){   // monotone cubic through the keyframes, so nothing overshoots
  let i=0;while(i<CAM.length-2&&t>CAM[i+1][0])i++;const a=CAM[i],b=CAM[i+1],h=b[0]-a[0],u=clamp((t-a[0])/h);
  const sl=(k,c)=>(CAM[k+1][c]-CAM[k][c])/(CAM[k+1][0]-CAM[k][0]),tan=(k,c)=>{if(k<=0||k>=CAM.length-1)return 0;const p=sl(k-1,c),q=sl(k,c);return p*q<=0?0:2*p*q/(p+q)};
  const v=c=>{const m0=tan(i,c)*h,m1=tan(i+1,c)*h,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*a[c]+(u3-2*u2+u)*m0+(-2*u3+3*u2)*b[c]+(u3-u2)*m1};
  return{lon:v(1),lat:v(2),z:v(3),p:v(4),b:v(5)}}
/* ---------- the forecast grid ---------- */
const unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function fld(key,k,lon,lat){const x=clamp((lon-G.lon0)/G.d,0,G.nx-1.001),y=clamp((lat-G.lat0)/G.d,0,G.ny-1.001),i=x|0,j=y|0,fx=x-i,fy=y-j,k0=Math.min(G.n-2,Math.max(0,k|0)),fk=clamp(k-k0),S=G.nx*G.ny,a=G[key];
  const at=q=>{const o=q*S+j*G.nx+i;return(a[o]*(1-fx)+a[o+1]*fx)*(1-fy)+(a[o+G.nx]*(1-fx)+a[o+G.nx+1]*fx)*fy};return at(k0)*(1-fk)+at(k0+1)*fk}
const my=la=>Math.log(Math.tan(Math.PI/4+la*Math.PI/360)),iy=y=>(2*Math.atan(Math.exp(y))-Math.PI/2)*180/Math.PI;
const FW=140,FH=86,fc=Object.assign(document.createElement('canvas'),{width:FW,height:FH});
const kNow=()=>(D.at-G.t0)/216e5;
const kAt=t=>lerp(kNow(),(F.s.peak-G.t0)/216e5,eio(clamp((t-18)/4.6)));

async function setup(){
  RS={kind:'reel'};cv.width=W;cv.height=H;
  const lib=await import('./lib.mjs');
  [D,J]=await Promise.all(['../disturb.json','../data.json'].map(u=>fetch(u).then(r=>r.json())));
  G={...D.grid};for(const k of 'zjwr')G[k]=unb(D.grid[k]);
  F.s=D.spells[0];F.T=D.tracks[F.s.track];F.r=D.record[0];
  const y10=new Date(D.at-3652*864e5).toISOString().slice(0,10);
  const qj=await(await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${y10}&minmagnitude=4&minlatitude=30&maxlatitude=38&minlongitude=68.5&maxlongitude=81&orderby=time-asc`)).json();
  Q=qj.features.map(f=>({lon:f.geometry.coordinates[0],lat:f.geometry.coordinates[1],d:f.geometry.coordinates[2],m:f.properties.mag,t:f.properties.time}));QN=Q.length;
  const geo=await(await fetch('../roads.geojson')).json(),st=Object.fromEntries(J.roads.map(r=>[r.id,r.status]));
  geo.features.forEach(f=>{f.properties.c=COL[st[f.properties.id]]||COL.unknown;ROADS.push({c:f.properties.c,pts:f.geometry.coordinates})});
  const wx=n=>J.weather.find(w=>w.place===n);
  P=['Srinagar','Gulmarg','Pahalgam','Sonamarg','Budgam','Baramulla','Ganderbal'].map(n=>({n,...wx(n)})).filter(p=>p.lon);
  // the feed: non-sensitive stories carried by at least two outlets, none about deaths or crime
  const SAD=/police|crime|kill|dead|died|dies|death|tragedy|bod(y|ies)|grief|passes away|attack|injur|arrest|toll|trapped|avalanche|chargesheet|gandhi|mehbooba/i,seen={};
  ST=J.stories.filter(s=>!s.sensitive&&!SAD.test(s.title)&&s.sources.length>=2&&s.title.length<105).filter(s=>(seen[s.cat]=(seen[s.cat]||0)+1)<=2).sort((a,b)=>b.sources.length-a.sources.length).map((s,i,A)=>({s,o:A.slice(0,i).filter(x=>x.cat===s.cat).length})).sort((a,b)=>a.o-b.o).map(x=>x.s).slice(0,7)
    .map(s=>({cat:s.cat,t:lib.cleanTitle?lib.cleanTitle(s.title):s.title,n:s.sources.length,src:s.sources.slice(0,3).map(x=>x.name).join(' · ')}));
  // the 3D map, drawn off screen at the reel's own size
  if(!window.maplibregl)await loadJS(ML,ML_SRI);
  EMPTY=await(await new Promise(k=>Object.assign(document.createElement('canvas'),{width:1,height:1}).toBlob(k))).arrayBuffer();
  maplibregl.addProtocol('cn',async q=>{const b=await tile(q.url.slice(5));if(!b&&q.url.includes('terrarium'))throw new Error('no height tile');return{data:(b||EMPTY).slice(0)}});
  const el=document.createElement('div');el.style.cssText=`position:absolute;left:0;top:3000px;width:${W}px;height:${H}px`;document.body.append(el);
  const ras=(u,mz,o={})=>({type:'raster',tiles:['cn://'+u],tileSize:256,maxzoom:mz,...o});
  map=new maplibregl.Map({container:el,interactive:false,attributionControl:false,canvasContextAttributes:{preserveDrawingBuffer:true},pixelRatio:1,fadeDuration:0,maxPitch:85,center:[74.86,34.1],zoom:12,
    style:{version:8,sources:{
      bm:ras(GIBS('BlueMarble_NextGeneration','2004-12-01',8,'jpeg'),8),
      hls:ras('hls/{z}/{x}/{y}',12,{bounds:[73.2,32.6,76.6,35.4]}),
      dem:{type:'raster-dem',tiles:['cn://https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'],tileSize:256,maxzoom:12,encoding:'terrarium'},
      dem2:{type:'raster-dem',tiles:['cn://https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'],tileSize:256,maxzoom:12,encoding:'terrarium'},
      omt:{type:'vector',url:'https://tiles.openfreemap.org/planet'},hwy:{type:'geojson',data:geo}},
    layers:[{id:'bg',type:'background',paint:{'background-color':'#0a1018'}},
      {id:'bm',type:'raster',source:'bm',paint:{'raster-fade-duration':0,'raster-saturation':.1,'raster-contrast':.1}},
      {id:'hls',type:'raster',source:'hls',minzoom:8,paint:{'raster-fade-duration':0,'raster-opacity':['interpolate',['linear'],['zoom'],8.2,0,9.1,1],'raster-saturation':.14,'raster-contrast':.1,'raster-brightness-min':.05}},
      {id:'hs',type:'hillshade',source:'dem2',minzoom:7,paint:{'hillshade-exaggeration':.32,'hillshade-shadow-color':'#06101e','hillshade-highlight-color':'#ffe9c4','hillshade-illumination-direction':300,'hillshade-illumination-anchor':'map'}},
      {id:'water',type:'fill',source:'omt','source-layer':'water',minzoom:8,paint:{'fill-color':'#2f78a8','fill-opacity':['interpolate',['linear'],['zoom'],8.5,0,9.5,.82]}},
      {id:'road',type:'line',source:'omt','source-layer':'transportation',minzoom:10.5,filter:['in',['get','class'],['literal',['motorway','trunk','primary','secondary','tertiary','minor']]],
        paint:{'line-color':'rgba(255,226,170,.75)','line-width':['interpolate',['linear'],['zoom'],11,.5,14,2,16,5],'line-opacity':['interpolate',['linear'],['zoom'],10.5,0,12,.8]}},
      {id:'hg',type:'line',source:'hwy',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','c'],'line-width':['interpolate',['linear'],['zoom'],8,10,13,24],'line-blur':9,'line-opacity':0}},
      {id:'hw',type:'line',source:'hwy',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','c'],'line-width':['interpolate',['linear'],['zoom'],8,3,13,7],'line-opacity':0}},
      {id:'bld',type:'fill-extrusion',source:'omt','source-layer':'building',minzoom:13,paint:{'fill-extrusion-height':['*',1.5,['coalesce',['get','render_height'],7]],'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],13,0,13.5,.92],'fill-extrusion-vertical-gradient':true,
        'fill-extrusion-color':['interpolate',['linear'],['coalesce',['get','render_height'],6],0,'#e8dcc6',12,'#f4c987',30,'#f2a03b']}}],
      terrain:{source:'dem',exaggeration:1.45},
      sky:{'sky-color':'#2f7fd6','horizon-color':'#d3e6f7','fog-color':'#c3d7ea','fog-ground-blend':.8,'horizon-fog-blend':.55,'sky-horizon-blend':.9,'atmosphere-blend':0}}});
  map.on('error',e=>console.warn('map',e.error&&e.error.message));
  await new Promise(r=>map.once('style.load',r));
  const head=(k,t,hi,sz=[78,70,62])=>HD[k]=fitHead(t,hi,900,3,sz);
  head('a1','Loved exploring Kashmir in a game?',5,[104,96,88]);head('a2','Now explore the real one. Live.',3,[104,96,88]);
  head('b','Fly over the whole valley, live in 3D',4);HD.c=fitHead('Ten years of earthquakes, mapped',3,900,2,[78,72,66,60]);
  head('d','Snow, seen coming from the Black Sea',5);head('e','All of Kashmir’s news in one feed',5);head('f','Exams, jobs and reports, all here too',1);
  const r=(s=>()=>(s=s*16807%2147483647)/2147483647)(77);
  PT=Array.from({length:620},()=>({lon:20+r()*70,lat:16+r()*33,a:r(),h:[]}));rnd=r;lastK=null;
  return{fps:30,duration:DUR,outro:G0+.2,cues:[B0,C0,D0,E0,F0],cover:.9}}
let PT=[],rnd,lastK,terr=true;
const tick=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0)});
async function mapFrame(t){const c=cam(t);
  const want=c.z>6.2;if(want!==terr){map.setTerrain(want?{source:'dem',exaggeration:1.45}:null);terr=want}
  const ra=ss(6.6,7.6,t)*(1-ss(11,12,t));map.setPaintProperty('hw','line-opacity',ra);map.setPaintProperty('hg','line-opacity',ra*.55);
  map.jumpTo({center:[c.lon,c.lat],zoom:c.z,pitch:Math.max(0,c.p),bearing:c.b});map.redraw();
  const t0=performance.now();let ok=0;while(performance.now()-t0<90000){await tick();if(map.areTilesLoaded()&&map.isStyleLoaded()){map.redraw();if(map.areTilesLoaded()&&++ok>1)break}else{ok=0;if(performance.now()-t0>30)await new Promise(r=>setTimeout(r,8));map.redraw()}}
  if(!ok)late.push(+t.toFixed(2));
  g.drawImage(map.getCanvas(),0,0,W,H);return c}
const late=[];
// fetch the pictures the flight will need all at once, before drawing starts
async function warm(on){const U=new Set(),src={hls:'hls/{z}/{x}/{y}',dem:'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'};
  for(let t=0;t<=DUR;t+=.25){const c=cam(t);if(c.z<7.5)continue;map.jumpTo({center:[c.lon,c.lat],zoom:c.z,pitch:Math.max(0,c.p),bearing:c.b});map.redraw();
    for(const k in src)for(const q of Object.values(map.style.sourceCaches[k]._tiles)){const{x,y,z}=q.tileID.canonical;U.add(src[k].replace('{z}',z).replace('{x}',x).replace('{y}',y))}if(t%2===0)await tick()}
  let n=0;await Promise.all([...U].map(u=>tile(u).then(()=>on&&on(++n,U.size))));return U.size}
/* ---------- pieces ---------- */
const txt=(s,x,y,f,c,al='left',a=1)=>{g.save();g.globalAlpha*=a;g.font=f;g.fillStyle=c;g.textAlign=al;g.fillText(s,x,y);g.restore()};
const fade=(t,a,b,i=.4,o=.35)=>ss(a,a+i,t)*(1-ss(b-o,b,t));
function head(k,x,y,t,t0,a){const L=HD[k];L.lines.forEach((l,j)=>{const q=eo(clamp((t-t0-j*.1)/.45));g.save();g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=22;drawWords(l,x,y+j*L.lh+(1-q)*34,a*q);g.restore()});return y+(L.lines.length-1)*L.lh}
function pips(t){const S=[B0,C0,D0,E0,F0,G0],N=['MAP','QUAKES','WEATHER','NEWS','EXAMS'],a=fade(t,B0,G0);if(a<=0)return;g.save();g.globalAlpha=a;
  for(let i=0;i<5;i++){const x=78+i*188,p=clamp((t-S[i])/(S[i+1]-S[i]));g.fillStyle='rgba(255,255,255,.28)';g.beginPath();g.roundRect(x,1500,172,7,4);g.fill();if(p>0){g.fillStyle=GOLD;g.beginPath();g.roundRect(x,1500,172*p,7,4);g.fill()}
    g.font='700 19px Poppins';g.fillStyle=p>0&&p<1?'#fff':'rgba(235,238,244,.6)';spaced(N[i],x,1538,2.6,'left')}g.restore()}
function floor(y0,y1,a){const q=g.createLinearGradient(0,y0,0,y1);q.addColorStop(0,'rgba(4,7,12,0)');q.addColorStop(1,`rgba(4,7,12,${a})`);g.fillStyle=q;g.fillRect(0,y0,W,H-y0)}
function minimap(t,c,a){if(a<=0)return;const x=196,y=356,r=116,k=9;g.save();g.globalAlpha=a;g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='rgba(8,14,22,.78)';g.fill();g.save();g.clip();g.translate(x,y);g.rotate(-c.b*Math.PI/180);
  const pj=p=>[(p[0]-c.lon)*92.3*k*.62,(c.lat-p[1])*111*k*.62];
  g.lineJoin=g.lineCap='round';
  g.strokeStyle='#3f8fd0';g.lineWidth=6;g.beginPath();[[75.15,33.73],[75.02,33.80],[74.93,33.95],[74.83,34.06],[74.79,34.09],[74.70,34.16],[74.62,34.30],[74.5,34.28],[74.34,34.2]].forEach((p,i)=>{const q=pj(p);i?g.lineTo(...q):g.moveTo(...q)});g.stroke();
  const dl=pj([74.862,34.115]);g.fillStyle='#3f8fd0';g.beginPath();g.ellipse(dl[0],dl[1],14,19,0,0,7);g.fill();
  for(const R of ROADS){g.strokeStyle=R.c;g.lineWidth=5;g.beginPath();R.pts.forEach((p,i)=>{const q=pj(p);i?g.lineTo(...q):g.moveTo(...q)});g.stroke()}
  g.fillStyle='#fff';for(const p of P){const q=pj([p.lon,p.lat]);g.beginPath();g.arc(q[0],q[1],5,0,7);g.fill()}
  g.restore();g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=5;g.beginPath();g.arc(x,y,r,0,7);g.stroke();
  const an=-c.b*Math.PI/180-Math.PI/2,nx=x+Math.cos(an)*r,ny=y+Math.sin(an)*r;g.fillStyle='#0b1220';g.beginPath();g.arc(nx,ny,19,0,7);g.fill();txt('N',nx,ny+8,'800 23px Poppins','#fff','center');
  g.translate(x,y);g.fillStyle=GOLD;g.strokeStyle='#0b1220';g.lineWidth=3;g.beginPath();g.moveTo(0,-19);g.lineTo(13,14);g.lineTo(0,7);g.lineTo(-13,14);g.closePath();g.fill();g.stroke();g.restore()}
function pins(t,a){if(a<=0)return;const out=[];for(const p of P){const q=map.project([p.lon,p.lat]),b=map.unproject([q.x,q.y]);
    if(q.x<120||q.x>960||q.y<330||q.y>1040||Math.hypot(b.lng-p.lon,b.lat-p.lat)>.05)continue;if(out.some(o=>Math.abs(o.x-q.x)<270&&Math.abs(o.y-q.y)<92))continue;out.push({p,x:q.x,y:q.y})}
  for(const o of out){const v=(o.p.temp<0?'−':'')+Math.abs(Math.round(o.p.temp))+'°';g.save();g.globalAlpha=a;g.font='600 28px Poppins';const w1=g.measureText(o.p.n).width;g.font='700 32px "Space Grotesk"';const w=w1+g.measureText(v).width+62,x=clamp(o.x-w/2,40,W-40-w),y=o.y-112;
    g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(o.x,y+56);g.lineTo(o.x,o.y);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(o.x,o.y,7,0,7);g.fill();
    g.fillStyle='rgba(8,14,22,.86)';g.beginPath();g.roundRect(x,y,w,58,29);g.fill();g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1.5;g.stroke();
    txt(o.p.n,x+24,y+39,'600 28px Poppins','#fff');txt(v,x+w-24,y+40,'700 32px "Space Grotesk"','#9fdcff','right');g.restore()}}
function block(k,tag,sub,t,t0,t1,y){const a=fade(t,t0,t1);if(a<=0)return;g.save();g.globalAlpha=a;redTag(tag,78,y,1,ss(t0,t0+.5,t));g.restore();const L=HD[k],ye=head(k,78,y+62+L.size,t,t0+.1,a);
  if(sub)txt(sub,78,ye+62,'500 32px Poppins','#e6e9ee','left',a*ss(t0+.5,t0+.9,t));return ye}
/* ---------- scenes ---------- */
function hook(t,c){floor(820,1700,.7);const a1=1-ss(1.75,1.95,t),a2=fade(t,1.95,B0+.1,.3,.3);
  if(a1>0){const L=HD.a1;L.lines.forEach((l,j)=>{g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=26;drawWords(l,78,1080+j*L.lh,a1);g.restore()})}
  if(a2>0)head('a2',78,1080,t,1.9,a2)}
function room(t){floor(860,1400,.88);pins(t,ss(4,4.5,t)*(1-ss(10.6,11,t)));
  block('b','THE SITUATION ROOM','Roads, snow, weather and news, on the real land.',t,B0+.1,C0,1090);
  const a=fade(t,7.1,C0,.4,.3);if(a>0){g.save();g.globalAlpha=a;g.font='600 25px Poppins';let x=78;for(const [s,l] of [['open','Road open'],['closed','Road closed'],['unknown','No fresh report']]){g.fillStyle=COL[s];g.beginPath();g.roundRect(x,1451,34,10,5);g.fill();g.fillStyle='#fff';g.fillText(l,x+46,1465);x+=g.measureText(l).width+92}g.restore()}}
const qc=d=>d<35?'#ffb03a':d<100?'#ff5a4d':'#a78bfa';
function quakes(t){const a=fade(t,C0+.9,D0+.5,.5,.6);floor(980,1330,.92*fade(t,C0,D0+.8));
  if(a>0){const p=clamp((t-12.2)/2.5),n=Math.floor(QN*p);g.save();for(let i=0;i<n;i++){const q=Q[i],s=map.project([q.lon,q.lat]),age=(p*QN-i)/QN*2.5,r=2.2+Math.pow(q.m-3.6,1.7)*4.2;
      g.globalAlpha=a*.5;g.fillStyle=qc(q.d);g.beginPath();g.arc(s.x,s.y,r,0,7);g.fill();if(age<.5||(q.m>=6)){const w=q.m>=6?((t*.8+i)%1):age/.5;g.globalAlpha=a*(1-w)*.9;g.strokeStyle=qc(q.d);g.lineWidth=2.5;g.beginPath();g.arc(s.x,s.y,r+w*(q.m>=6?46:20),0,7);g.stroke()}}g.restore();
    const s=map.project([74.8,34.08]);g.save();g.globalAlpha=a;g.fillStyle='#fff';g.beginPath();g.arc(s.x,s.y,8,0,7);g.fill();g.shadowColor='#000';g.shadowBlur=10;txt('Srinagar',s.x+18,s.y+9,'700 28px Poppins','#fff');g.restore();
    g.save();g.globalAlpha=a;const yr=new Date(Q[Math.max(0,n-1)].t).getUTCFullYear();txt(String(yr),78,400,'800 84px "Space Grotesk"','#fff');g.restore()}
  const n=Math.floor(QN*clamp((t-12.2)/2.5));
  block('c','EARTHQUAKE MAP',null,t,C0+.2,D0,1090);const b=fade(t,12,D0);if(b>0){g.save();g.globalAlpha=b;txt(inFmt(n),78,1410,'800 66px "Space Grotesk"',GOLD);g.font='800 66px "Space Grotesk"';const w=g.measureText(inFmt(QN)).width;txt('quakes of magnitude 4+, as catalogued by USGS',100+w,1390,'500 27px Poppins','#e6e9ee');
    let x=100+w;for(const [c,l] of [['#ffb03a','shallow'],['#ff5a4d','deeper'],['#a78bfa','over 100 km deep']]){g.fillStyle=c;g.beginPath();g.arc(x+9,1423,9,0,7);g.fill();txt(l,x+27,1431,'500 23px Poppins','rgba(230,233,238,.85)');g.font='500 23px Poppins';x+=g.measureText(l).width+54}g.restore()}}
function track(t){const a=fade(t,17.5,24.1,.7,.45),k=kAt(t);floor(880,1260,.96*fade(t,D0+.6,24.7,.8,.7));
  if(a>0){// moisture, then rain and snow, from the forecast grid
    const X=fc.getContext('2d'),im=X.createImageData(FW,FH),d=im.data,y0=my(15),y1=my(50);
    for(let j=0;j<FH;j++){const la=iy(lerp(y1,y0,(j+.5)/FH));for(let i=0;i<FW;i++){const lo=20+70*(i+.5)/FW,w=fld('w',k,lo,la)/3,r=(fld('r',k,lo,la)/25)**2,o=(j*FW+i)*4;
      const e=Math.min(1,i/9,(FW-1-i)/9,j/9,(FH-1-j)/9),m=clamp((w-7)/26),q=clamp((r-.6)/7);
      d[o]=lerp(30,235,q);d[o+1]=lerp(120+60*m,250,q);d[o+2]=lerp(215,255,q);d[o+3]=255*e*Math.max(m*.62,q*.92)}}X.putImageData(im,0,0);
    const A=map.project([20,50]),B=map.project([90,15]);g.save();g.globalAlpha=a;g.imageSmoothingQuality='high';g.drawImage(fc,A.x,A.y,B.x-A.x,B.y-A.y);
    // the wind: it runs along the height lines of the 500 hPa chart
    g.lineCap='round';for(const p of PT){for(let n=0;n<2;n++){const e=.8,gx=fld('z',k,p.lon+e,p.lat)-fld('z',k,p.lon-e,p.lat),gy=fld('z',k,p.lon,p.lat+e)-fld('z',k,p.lon,p.lat-e);p.v=Math.hypot(gx,gy);p.lon+=-gy*.021;p.lat+=gx*.017}
      p.h.push([p.lon,p.lat]);if(p.h.length>9)p.h.shift();p.a+=.012;if(p.a>1||p.lon<20||p.lon>90||p.lat<15.5||p.lat>49.5){p.lon=20+rnd()*68;p.lat=17+rnd()*31;p.a=0;p.h=[]}
      if(p.h.length>2){const q=p.h.map(h=>map.project(h));g.globalAlpha=a*Math.sin(Math.PI*clamp(p.a))*clamp(p.v/14)*.75;g.strokeStyle='#fff';g.lineWidth=1.8;g.beginPath();q.forEach((s,i)=>i?g.lineTo(s.x,s.y):g.moveTo(s.x,s.y));g.stroke()}}
    // the disturbance's own path
    const T=F.T.pts,at=q=>{for(let i=1;i<T.length;i++)if(q<=T[i][0]){const u=clamp((q-T[i-1][0])/(T[i][0]-T[i-1][0]));return[lerp(T[i-1][1],T[i][1],u),lerp(T[i-1][2],T[i][2],u)]}return T[T.length-1].slice(1,3)};
    const kn=kNow(),ke=T[T.length-1][0],ln=(f,to)=>{g.beginPath();for(let i=0;i<=60;i++){const s=map.project(at(lerp(f,to,i/60)));i?g.lineTo(s.x,s.y):g.moveTo(s.x,s.y)}g.stroke()};
    g.globalAlpha=a*.55;g.strokeStyle=GOLD;g.lineWidth=4;g.setLineDash([4,13]);ln(kn,ke);g.setLineDash([]);g.globalAlpha=a;g.lineWidth=8;g.shadowColor=GOLD;g.shadowBlur=18;if(k>kn+.05)ln(kn,Math.min(k,ke));g.shadowBlur=0;
    const s=map.project(at(k));for(const w of [0,.5]){const u=(t*.9+w)%1;g.globalAlpha=a*(1-u);g.strokeStyle=GOLD;g.lineWidth=4;g.beginPath();g.arc(s.x,s.y,22+u*50,0,7);g.stroke()}
    g.globalAlpha=a;g.translate(s.x,s.y);g.rotate(-t*3);g.strokeStyle='#fff';g.lineWidth=7;for(const o of [0,Math.PI]){g.beginPath();for(let i=0;i<=16;i++){const u=i/16,an=o+u*3.4,R=6+u*22;i?g.lineTo(Math.cos(an)*R,Math.sin(an)*R):g.moveTo(Math.cos(an)*R,Math.sin(an)*R)}g.stroke()}g.restore();
    const K=map.project([74.8,34.08]);g.save();g.globalAlpha=a;g.fillStyle='#ff4d5a';g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.arc(K.x,K.y,11,0,7);g.fill();g.stroke();g.shadowColor='#000';g.shadowBlur=12;txt('KASHMIR',K.x+4,K.y+46,'800 28px Poppins','#fff','center');
    const dt=new Date(G.t0+k*216e5+198e5),DN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MN='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    txt(`${DN[dt.getUTCDay()]} ${dt.getUTCDate()} ${MN[dt.getUTCMonth()]}`,78,404,'800 58px "Space Grotesk"','#fff');txt(k<kn+.3?'Now':'Forecast',78,344,'700 30px Poppins',GOLD);g.restore()}
  block('d','DISTURBANCE TRACKER',null,t,D0+1.5,24.3,1016);
  const s=F.s,rows=[[`${s.chance}%`,'chance of rain or snow','at the peak, Sunday 3 January'],[String(D.models.rows.length),'forecast models compared','Europe, America and Asia'],[`${F.r.hit}/${F.r.wet}`,'wet days foreseen','a day ahead, past 90 days']];
  rows.forEach(([n,l,m],i)=>{const q=eo(clamp((t-19.6-i*.3)/.45))*(1-ss(23.9,24.2,t));if(q<=0)return;const x=60+i*324;glass(x,1300+(1-q)*30,312,172,26,q);g.save();g.globalAlpha=q;txt(n,x+24,1370+(1-q)*30,'800 58px "Space Grotesk"',GOLD);
    g.font='600 20px Poppins';g.fillStyle='#fff';g.fillText(l,x+24,1410+(1-q)*30);g.font='500 17.5px Poppins';g.fillStyle='rgba(225,229,236,.8)';g.fillText(m,x+24,1441+(1-q)*30);g.restore()})}
const CC={weather:'#6fb7ff',roads:'#ffb03a',education:'#b79bff',employment:'#4fe08a',news:'#ff6b6b',agri:'#8fd16a',life:'#5ee0c8'},CN={weather:'WEATHER',roads:'ROADS',education:'EDUCATION',employment:'JOBS',news:'NEWS',agri:'AGRI',life:'DAILY LIFE'};
function chk(x,y,r=15){g.fillStyle='#4ccf6a';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='#08110b';g.lineWidth=3.6;g.beginPath();g.moveTo(x-7,y);g.lineTo(x-2,y+6);g.lineTo(x+7,y-6);g.stroke()}
function feed(t){const a=fade(t,E0,F0+.1);if(a<=0)return;g.save();g.fillStyle=`rgba(4,7,12,${.5*a})`;g.fillRect(0,0,W,H);g.restore();
  g.save();g.beginPath();g.rect(0,640,W,840);g.clip();
  let y=690+(1-eo(clamp((t-E0-.2)/.8)))*600-Math.max(0,t-E0-1.2)*150;
  for(const s of ST){const L=s.L||(s.L=fits(layout([{t:s.t,font:'600 36px Poppins',color:'#fff'}],850)).slice(0,3)),h=190+L.length*48;if(y>-300&&y<1500){glass(60,y,960,h,32,a);g.save();g.globalAlpha=a;
      g.fillStyle=CC[s.cat]||GOLD;g.beginPath();g.arc(118,y+58,24,0,7);g.fill();txt((CN[s.cat]||'NEWS')[0],118,y+68,'800 28px Poppins','#0b0c0e','center');txt(CN[s.cat]||'NEWS',158,y+55,'700 23px Poppins',CC[s.cat]||GOLD);txt(inClip(s.src,'500 20px Poppins',560),158,y+82,'500 20px Poppins','rgba(225,229,236,.7)');
      L.forEach((l,j)=>drawWords(l,96,y+138+j*48,1));const yy=y+h-32;chk(112,yy-8);txt(`Reported by ${s.n} outlets`,140,yy,'600 24px Poppins','#8be39d');
      txt('Save',840,yy,'600 24px Poppins','rgba(235,238,244,.85)');txt('Share',930,yy,'600 24px Poppins','rgba(235,238,244,.85)');g.restore()}
    y+=h+24}
  g.restore();
  g.save();const q=g.createLinearGradient(0,0,0,745);q.addColorStop(0,"rgba(4,7,12,0)");q.addColorStop(.42,`rgba(4,7,12,${.82*a})`);q.addColorStop(.88,`rgba(4,7,12,${.97*a})`);q.addColorStop(1,'rgba(4,7,12,0)');g.fillStyle=q;g.fillRect(0,0,W,745);g.restore();
  block('e','NEWS FEED',`${J.stats.sources} sources read. Duplicates removed.`,t,E0+.1,F0+.1,330)}
function exams(t){const a=fade(t,F0,G0+.1);if(a<=0)return;g.fillStyle=`rgba(4,7,12,${.6*a})`;g.fillRect(0,0,W,H);
  block('f','FOR ASPIRANTS',null,t,F0+.1,G0+.1,330);
  const S=[['EXAMS','#b79bff',[['JKSSB','Sub-Inspector (Telecom)','Answer key'],['JKSSB','Constable (Telecom)','Exam dates']]],
    ['RECRUITMENT','#4fe08a',[['JKSSB','Constable, J&K Police','New · 28 Dec'],['JKSSB','288 posts of Warder','Apply now'],['KU · IUST','University posts','New jobs']]],
    ['REPORTS','#6fb7ff',[['IMD','Daily weather bulletin','PDF'],['IMD','Farm advisory (Agromet)','PDF'],['JKBOSE','Date sheets and results','Official']]]];
  let y=650;S.forEach(([n,c,R],i)=>{const q=eo(clamp((t-F0-.6-i*.55)/.5)),h=84+R.length*62;if(q>0){const x=60+(1-q)*120;glass(x,y,960,h,30,a*q);g.save();g.globalAlpha=a*q;g.fillStyle=c;g.beginPath();g.roundRect(x,y+26,8,h-52,4);g.fill();
      g.font='800 25px Poppins';spaced(n,x+38,y+52,4,'left');
      R.forEach(([o,l,m],j)=>{const u=eo(clamp((t-F0-.9-i*.55-j*.16)/.35)),yy=y+106+j*62;g.save();g.globalAlpha*=u;txt(o,x+38,yy,'700 26px Poppins',c);txt(inClip(l,'600 31px Poppins',500),x+210,yy,'600 31px Poppins','#fff');txt(m,x+925,yy,'500 23px Poppins','rgba(225,229,236,.85)','right');g.restore()});g.restore()}
    y+=h+22})}
function close(t){const a=ss(G0,G0+.6,t);if(a<=0)return;{const q=g.createLinearGradient(0,0,0,H);[[0,.12],[.2,.3],[.42,.68],[.8,.72],[1,.45]].forEach(([o,v])=>q.addColorStop(o,`rgba(4,7,12,${v*a})`));g.fillStyle=q;g.fillRect(0,0,W,H)}
  const p=clamp((t-G0-.25)/.55),sc=p<.6?lerp(.55,1.08,eo(p/.6)):lerp(1.08,1,eio((p-.6)/.4)),cx=W/2,cy=640,sz=210*sc;if(p<=0)return;
  closing(cx,cy,clamp(p*2),t);g.save();g.globalAlpha=clamp(p*2);g.beginPath();g.roundRect(cx-sz/2,cy-sz/2,sz,sz,sz*.22);g.clip();g.drawImage(ICON,cx-sz/2,cy-sz/2,sz,sz);g.restore();
  const b=ss(G0+.7,G0+1.1,t),c=ss(G0+1.1,G0+1.5,t),d=ss(G0+1.6,G0+2,t);
  txt('ChinarNet',cx,866,'700 84px "Space Grotesk"','#fff','center',b);txt('The real Kashmir, live.',cx,940,'600 44px Poppins',GOLD,'center',b);
  txt('Map · Earthquakes · Weather',cx,1030,'500 34px Poppins','#e6e9ee','center',c);txt('News · Exams · Jobs · Reports',cx,1078,'500 34px Poppins','#e6e9ee','center',c);
  g.save();g.globalAlpha=d;g.font='700 29px Poppins';g.fillStyle='#fff';spaced('WEBSITE & APP LAUNCHING SOON',cx,1190,4,'center');g.fillStyle=GOLD;g.font='700 27px Poppins';spaced('FOLLOW FOR DAILY UPDATES',cx,1240,4,'center');g.restore();
  ['Pictures: NASA HLS and Blue Marble; contains modified Copernicus Sentinel data 2026','Map: © OpenStreetMap contributors, OpenFreeMap · Terrain: AWS Terrain Tiles, Mapzen','Earthquakes: USGS · Forecast: Open-Meteo · Example data: 29 December 2026'].forEach((s,i)=>txt(s,cx,1400+i*30,'400 20px Poppins','rgba(225,229,236,.72)','center',d))}
async function frame(t){g.globalAlpha=1;g.textAlign='left';const c=await mapFrame(t);
  const q=g.createLinearGradient(0,0,0,460);q.addColorStop(0,'rgba(4,14,34,.34)');q.addColorStop(1,'rgba(4,7,12,0)');g.fillStyle=q;g.fillRect(0,0,W,460);
  if(t<B0+.1)hook(t,c);if(t>=B0&&t<C0+.2)room(t);if(t>=C0&&t<D0+.9)quakes(t);if(t>=D0&&t<E0+.1)track(t);feed(t);exams(t);
  minimap(t,c,(1-ss(10.4,10.9,t)));pips(t);if(t<G0+.3)brand(1-ss(G0,G0+.3,t),W);close(t)}
return{setup,frame,warm,late,lost,TC,DUR,get map(){return map},info:()=>({QN,ST,F})}})();
