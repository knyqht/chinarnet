/* ChinarNet reel for JK aspirants: one place for the news, without the junk. Run by hand in the preview, not by the robot:
   open render.html?season=winter, load this script, AS.open(), AS.capture(), then AS.frame(t).
   The phone screens are the real app, opened in a hidden frame and turned into pictures (snap). Publishers' photos are never used. */
window.AS=(()=>{
const W=1080,H=1920,PW=390,K=2.6;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(f,ms=15000,what='')=>{const t=performance.now();for(;;){let v;try{v=f()}catch(e){}if(v)return v;if(performance.now()-t>ms)throw new Error('waited too long: '+(what||f));await wait(60)}};
const b64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
const U=new Map(),dataUrl=u=>{u=String(u);if(!U.has(u))U.set(u,fetch(u).then(r=>r.ok?r.blob():Promise.reject(u)).then(b64));return U.get(u)};
let CSS='',win,doc;const S={};
const SAD=/dead|dies|died|death|kill|bod(y|ies)|avalanche|victim|injur|missing|raid|uapa|arrest|militan|terror|accident|murder|rape|suicide|drown|strike|attack|encounter|narco|drug|snowstorm|damag|law university|toll|fraud network|kichloo|waheed|sinha|\bMPs?\b|\bMLAs?\b|mehbooba|omar|modi\b|BJP|congress|\bNC\b|PDP|scam/i;
async function css(){
  let out='';for(const s of doc.styleSheets){if(/leaflet|sit\.css|quake\.css|disturb\.css/.test(s.href||''))continue;
    if(/fonts\.googleapis/.test(s.href||'')){const t=await(await fetch(s.href)).text();
      const F=t.split('/*').filter(x=>x.startsWith(' latin */')).map(x=>'/*'+x);
      out+=(await Promise.all(F.map(async f=>{const u=f.match(/url\(([^)]+)\)/)[1];return f.replace(u,await dataUrl(u))}))).join('\n');continue}
    out+=[...s.cssRules].map(r=>r.cssText).join('\n')}
  return out.replace(/:root/g,'html')+'\n*{animation:none!important;transition:none!important}'}
const HIDE='#tabbar,#toast,.up,.tipbox{display:none!important}.topbar{position:static!important}.logo .lt b span{background:none!important;-webkit-text-fill-color:#3b7bff!important;color:#3b7bff!important}';
// the app as it stands now, as a picture h app pixels tall
async function snap(h,extra=''){
  const c=doc.documentElement.cloneNode(true);c.querySelectorAll('script,link,iframe,style,video,canvas,#boot').forEach(e=>e.remove());
  const a=[...doc.querySelectorAll('input')],b=[...c.querySelectorAll('input')];b.forEach((e,i)=>a[i]&&e.setAttribute('value',a[i].value));
  await Promise.all([...c.querySelectorAll('img')].map(async i=>{const s=i.getAttribute('src')||'';i.removeAttribute('loading');
    if(s.startsWith('data:'))return;const u=new URL(s,win.location.href);
    try{if(!s||u.origin!==location.origin)throw 0;i.setAttribute('src',await dataUrl(u))}catch(e){i.remove()}}));
  await Promise.all([...c.querySelectorAll('[style*="url("]')].map(async e=>{const s=e.getAttribute('style'),m=s.match(/url\(['"]?([^'")]+)['"]?\)/);if(!m||m[1].startsWith('data:'))return;const u=new URL(m[1],win.location.href);if(u.origin===location.origin)e.setAttribute('style',s.replace(m[0],`url('${await dataUrl(u)}')`))}));
  const st=document.createElement('style');st.textContent=CSS+HIDE+extra;c.querySelector('head').replaceChildren(st);
  c.setAttribute('style',(c.getAttribute('style')||'')+`;display:block;width:${PW}px;height:${h}px;overflow:hidden`);
  const x=new XMLSerializer().serializeToString(c);
  const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${h}"><foreignObject width="${PW}" height="${h}">${x}</foreignObject></svg>`);await im.decode();
  const o=document.createElement('canvas');o.width=PW*K;o.height=h*K;const q=o.getContext('2d');q.scale(K,K);
  for(let i=0;i<2;i++){q.clearRect(0,0,PW,h);q.drawImage(im,0,0,PW,h);await wait(120)}   // twice: fonts and pictures inside may arrive after the first
  o.h=h;return o}
async function open(){
  localStorage.setItem('cn-theme','light');for(const k of ['cn-follow','vb-data','cn-seen-slides-guest'])localStorage.removeItem(k);
  const f=document.createElement('iframe');f.style.cssText=`position:fixed;left:0;top:0;width:${PW}px;height:844px;border:0;z-index:9;opacity:.01;pointer-events:none`;
  f.src='../index.html#/home';document.body.append(f);await new Promise(r=>f.onload=r);win=f.contentWindow;doc=f.contentDocument;
  await until(()=>doc.querySelector('#feed .post'),20000,'the feed');
  {const s=doc.createElement('style');s.textContent='html{scrollbar-width:none}';doc.head.append(s)}
  // the same news, minus accidents, crime and conflict, and without publishers' photos: the app then shows its free library photos
  const real=win.fetch.bind(win);let served=0;win.fetch=async(u,o)=>{u=String(u);if(o&&o.method==='HEAD')return real(u,o);
    if(u.startsWith('data.json')){const j=await(await real(u,o)).json();j.updated=new Date(+new Date(j.updated)+1000).toISOString();
      j.stories=j.stories.filter(s=>/merit scholarship/i.test(s.title)||!SAD.test(s.title+' '+s.sources.map(x=>(x.title||'')+(x.lede||'')).join(' ')));j.stories.forEach(s=>{s.image=null;s.video=null});j.longvideos=[];served|=1;return new Response(JSON.stringify(j))}
    if(u.startsWith('lens.json')){const j=await(await real(u,o)).json();j.kashmir=[/El Ni/,/payment frauds/,/UPI merchant/,/aviation duopoly/].map(p=>j.kashmir.find(s=>p.test(s.title))).filter(Boolean);j.world=j.world.filter(s=>!SAD.test(s.title+(s.lede||'')));served|=2;return new Response(JSON.stringify(j))}
    return real(u,o)};
  const btn=await until(()=>doc.querySelector('header [data-refresh]:not(:disabled)'));btn.click();
  await until(()=>served===3,20000,'the news');await wait(1200);CSS=await css()}
const $=q=>doc.querySelector(q),rect=q=>{const e=typeof q==='string'?$(q):q,r=e.getBoundingClientRect();return{x:r.left,y:r.top+win.scrollY,w:r.width,h:r.height}};
const go=async h=>{win.location.hash=h;await wait(500);win.scrollTo(0,0);await wait(100)};
async function capture(){
  const x=$('[data-up-x]');if(x)x.click();
  await go('#/home');$('#live').style.display='none';
  const all=[...doc.querySelectorAll('#feed>*')],P=all.find(e=>e.matches('.post')&&/coaching/i.test(e.innerText));if(!P)throw new Error('coaching story is not in the feed');
  const after=all.slice(all.indexOf(P)+1).filter(e=>e.matches('.post'));all.forEach(e=>{if(e!==P&&!after.includes(e))e.style.display='none'});$('#feed').prepend(P);
  S.r={row:rect('#storyrow'),post:rect(P),car:rect(P.querySelector('.car')),sto:[...doc.querySelectorAll('.sto')].map(e=>({n:e.innerText.trim(),...rect(e)}))};
  S.n=P.querySelectorAll('.sl').length;
  S.car=await Promise.all(Array.from({length:Math.min(S.n,4)},(_,i)=>snap(1900,i?`#feed .post:first-child .track{overflow:visible!important}#feed .inner{background:#fff!important}#feed .post:first-child .sl{transform:translateX(-${i*100}%)}`:'')));S.home=S.car[0];S.row=await snap(200,'#storyrow .sto{transform:translateX(-390px)}');
  S.st=[];for(const n of ['Education','Employment','Agri','Weather']){const b=[...doc.querySelectorAll('.sto')].find(e=>e.innerText.trim()===n);if(!b)continue;b.click();await wait(500);
    const bars=[...doc.querySelectorAll('#sbars i')].map(e=>{let x=0,y=0;for(let q=e;q&&q.id!=='sv';q=q.offsetParent){x+=q.offsetLeft;y+=q.offsetTop}return{x,y,w:e.offsetWidth,h:e.offsetHeight}}),txt=$('#sslide').innerText,im=await snap(844,'#sbars b{transform:scaleX(0)!important}.app{visibility:hidden}');Object.assign(im,{bars,txt,name:n});S.st.push(im);$('#sclose').click();await until(()=>!$('#sov').classList.contains('on'));await wait(100)}
  await go('#/insights');S.lens=await snap(1500);S.r.lens=[...doc.querySelectorAll('.lcard')].map(rect);
  await go('#/prep');S.r.dates=rect('.pdates');S.r.input=rect('#finput');S.prep=await snap(3600);
  $('#finput').value='Constable';S.typed=await snap(3600);{const c=S.prep.getContext('2d').getImageData(230*K,(S.r.input.y+20)*K,1,1).data;S.field=`rgb(${c[0]},${c[1]},${c[2]})`}$('#ffollow').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));await wait(200);S.mine=await snap(3600);S.r.follow=rect('#ffollow');
  localStorage.setItem('cn-follow','[]');
  const d=await(await fetch('../data.json')).json();S.stats=d.stats;S.credits=[...new Set([P.querySelector('.cr'),...S.st.filter(x=>x.name==='Agri'||x.name==='Education').map(x=>({textContent:x.txt}))].map(e=>(e.textContent.match(/Representative photo: [^\n]*/)||[''])[0]))];S.at=d.updated;const c={};d.stories.forEach(s=>s.sources.forEach(x=>c[x.name]=(c[x.name]||0)+1));
  S.names=Object.entries(c).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).filter(n=>n.length<22).slice(0,30);
  return{credits:S.credits,r:S.r,n:S.n,st:S.st.map(s=>[s.name,s.txt]),stats:S.stats,names:S.names}}
/* ---------- the reel ---------- */
const T1=4.5,A0=6.9,B0=12.6,C0=18.9,D0=25.6,E0=33.4,DUR=38.5,SH=844,BAR=38;   // turn, one feed, stories, analysis, aspirants, close
const HD={},JUNK=[['WAIT FOR IT…','99% of people miss this','😱','#ff2d78','#ff9a00'],['VIRAL VIDEO','You won’t believe the end','🤯','#7a00ff','#ff00c8'],['PART 1 OF 48','Follow for part 2','👀','#00b3a4','#c6ff00'],['SHOCKING!!','He did WHAT?','🚨','#ff3b00','#ffd500'],['RATE THIS','from 1 to 10','🔥','#0062ff','#00ffd0'],['DON’T SCROLL','or bad luck for 7 years','💀','#c800ff','#ff5e5e'],['ONLY 1% CAN','solve this puzzle','🧠','#ff007a','#5b00ff'],['OMG!!!','Sound on. Trust me.','🙉','#ff8a00','#e60073']];
const txt=(s,x,y,f,c,al='left',a=1)=>{g.save();g.globalAlpha*=a;g.font=f;g.fillStyle=c;g.textAlign=al;g.fillText(s,x,y);g.restore()};
const fade=(t,a,b,i=.4,o=.35)=>ss(a,a+i,t)*(1-ss(b-o,b,t));
const step=(t,a,d=.6)=>eio(clamp((t-a)/d));
function setup(){
  RS={kind:'reel'};cv.width=W;cv.height=H;const h=(k,t,hi,sz=[80,74,68,62])=>HD[k]=fitHead(t,hi,920,2,sz);
  HD.a1=fitHead('You opened your phone for one exam notice.',6,920,3,[88,80]);HD.a2=fitHead('Forty minutes later, still scrolling.',1,920,3,[88,80]);
  HD.t=fitHead('Aspirants deserve better than brainrot.',2,920,3,[112,104,96]);
  h('b',`${S.stats.sources} sources. One feed.`,0);h('c','The scroll you know, minus the slop.',4);h('d','See what each outlet says.',4);h('d2','And why it matters to Kashmir.',3);h('e','Recruitment and exam notices, sorted.',4);h('e2','Follow a post. Get its notices together.',2);
  const r=(s=>()=>(s=s*16807%2147483647)/2147483647)(41);S.snow=Array.from({length:70},()=>[r()*W,r()*H,1+r()*2.6,30+r()*50,r()*6]);
  return{fps:30,duration:DUR,outro:E0+.2,cues:[T1,A0,B0,C0,D0]}}
function head(k,y,t,t0,a){if(a<=0)return;const L=HD[k];L.lines.forEach((l,j)=>{const q=eo(clamp((t-t0-j*.1)/.45));g.save();g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=20;drawWords(l,78,y+j*L.lh+(1-q)*34,a*q);g.restore()})}
function back(t){const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#0a1730');q.addColorStop(.5,'#0b1220');q.addColorStop(1,'#05080f');g.fillStyle=q;g.fillRect(0,0,W,H);
  for(const [x,y,r,c,s] of [[200,700,700,'47,107,255',.5],[900,1300,760,'120,190,255',.34]]){const X=x+Math.sin(t*s)*90,Y=y+Math.cos(t*s*.8)*80,l=g.createRadialGradient(X,Y,0,X,Y,r);l.addColorStop(0,`rgba(${c},.26)`);l.addColorStop(1,`rgba(${c},0)`);g.fillStyle=l;g.fillRect(0,0,W,H)}
  g.fillStyle='#fff';for(const [x,y,r,v,p] of S.snow){g.globalAlpha=.16+r*.07;g.beginPath();g.arc(x+Math.sin(t*.7+p)*24,(y+v*t)%H,r,0,7);g.fill()}g.globalAlpha=1}
// a phone: C = {x,y,s} is the screen's top left corner and its size; paint() draws in app pixels
function phone(C,clock,dark,paint,a=1){const w=PW*C.s,h=(SH+BAR)*C.s,r=44*C.s,b=9*C.s;g.save();g.globalAlpha=a;
  if(C.rot){g.translate(C.x+w/2,C.y+h/2);g.rotate(C.rot);g.translate(-C.x-w/2,-C.y-h/2)}
  g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=70;g.shadowOffsetY=26;g.fillStyle='#0c0e12';g.beginPath();g.roundRect(C.x-b,C.y-b,w+2*b,h+2*b,r+b);g.fill();g.restore();
  g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=2.5;g.beginPath();g.roundRect(C.x-b,C.y-b,w+2*b,h+2*b,r+b);g.stroke();
  g.beginPath();g.roundRect(C.x,C.y,w,h,r);g.clip();g.translate(C.x,C.y);g.scale(C.s,C.s);g.fillStyle=dark?'#000':'#fff';g.fillRect(0,0,PW,SH+BAR);
  g.save();g.translate(0,BAR);g.beginPath();g.rect(0,0,PW,SH);g.clip();paint();g.restore();
  const ink=dark?'#fff':'#0b1220';txt(clock,34,26,'700 16px Poppins',ink);g.fillStyle='#000';g.beginPath();g.roundRect(PW/2-48,8,96,24,12);g.fill();
  g.strokeStyle=ink;g.lineWidth=1.4;g.beginPath();g.roundRect(PW-58,13,24,13,4);g.stroke();g.fillStyle=ink;g.beginPath();g.roundRect(PW-55.5,15.5,16,8,2);g.fill();
  g.restore()}
const pic=(im,sy=0,dx=0,dy=0,h=SH)=>{h=Math.min(h,im.h-sy);if(h>0)g.drawImage(im,0,sy*K,PW*K,h*K,dx,dy,PW,h)};
function tap(x,y,t,t0){const u=(t-t0)/.55;if(u<0||u>1)return;g.save();g.globalAlpha=(1-u)*.75;g.fillStyle='#2f6bff';g.beginPath();g.arc(x,y,12+u*30,0,7);g.fill();g.globalAlpha=1-u;g.fillStyle='rgba(255,255,255,.9)';g.beginPath();g.arc(x,y,11,0,7);g.fill();g.restore()}
/* 1. the junk feed (drawn here, nobody's real posts) */
function junk(i,y){const [a,b,e,c1,c2]=JUNK[((i%8)+8)%8],q=g.createLinearGradient(0,y,PW,y+SH);q.addColorStop(0,c1);q.addColorStop(1,c2);g.fillStyle=q;g.fillRect(0,y,PW,SH);
  g.save();g.translate(PW/2,y+330);g.fillStyle='rgba(255,255,255,.13)';for(let k=0;k<14;k++){g.rotate(Math.PI/7);g.beginPath();g.moveTo(0,0);g.lineTo(-46,-700);g.lineTo(46,-700);g.fill()}g.restore();
  txt(e,PW/2,y+400,'150px "Segoe UI Emoji","Noto Color Emoji",sans-serif','#fff','center');
  g.save();g.translate(PW/2,y+190);g.rotate(i%2?-.05:.05);g.font='800 46px Poppins';g.textAlign='center';g.lineWidth=12;g.lineJoin='round';g.strokeStyle='#000';g.strokeText(a,0,0);g.fillStyle='#fff';g.fillText(a,0,0);g.restore();
  g.font='700 23px Poppins';const w=g.measureText(b).width+30;g.fillStyle='#ffe600';g.fillRect(PW/2-w/2,y+470,w,42);txt(b,PW/2,y+499,'700 23px Poppins','#000','center')}
function hook(t){const n=t<.5?0:t<4?Math.pow((t-.5)/3.5,1.7)*30:30,f=Math.floor(n),p=n-f,slow=n<4?eio(p):p,y=-slow*SH;
  const m=10+Math.round(40*clamp((t-.5)/3.4)),fall=clamp((t-4)/.55);
  phone({x:(W-PW*1.62)/2+Math.sin(t*40)*(t>3.2&&t<4?5:0),y:720+fall*fall*1500,s:1.62,rot:fall*fall*.35},`9:${m}`,true,()=>{junk(f,y);junk(f+1,y+SH)});
  const a1=1-ss(1.95,2.15,t),a2=fade(t,2.15,4.4,.25,.35);if(a1>0)HD.a1.lines.forEach((l,j)=>drawWords(l,78,390+j*HD.a1.lh,a1));head('a2',390,t,2.1,a2)}
/* 2. the turn */
function turn(t){const a=fade(t,T1-.1,A0-.1,.3,.35);head('t',860,t,T1-.1,a)}
/* 3-6. the app */
const PH={x:150,y:640,s:2};
const kf=(t,...k)=>{let v=k[0][1];for(const [a,b,d] of k.slice(1))v=lerp(v,b,step(t,a,d||.7));return v};
function app(t){
  const up=eo(clamp((t-A0+.35)/.8)),out=ss(E0-.1,E0+.4,t),z=step(t,14.3,.6)*(1-step(t,18.15,.6)),cs=lerp(PH.s,1.32,z),C={x:(W-PW*cs)/2,y:lerp(PH.y,600,z)+(1-up)*1400+out*1500,s:cs};
  const R0=S.r,post=R0.post.y-8,car=R0.car,full=t>14.75&&t<18.25;
  phone(C,'9:10',full,()=>{
    if(t<C0+4.1){   // home
      const y=t<B0?kf(t,[0,post],[1,post]):kf(t,[0,post],[B0-.1,0,.9],[C0-.3,post,.9]);
      const u=t<C0+.9?0:t<C0+2.4?step(t,C0+.9,.45):t<C0+9?1+step(t,C0+2.4,.45):0;   // which slide of the post is in front
      pic(S.home,y);const i=Math.floor(u),p=u-i,cy=car.y-y;
      if(u>0){g.save();g.beginPath();g.rect(0,cy,PW,car.h);g.clip();g.fillStyle='#fff';g.fillRect(0,cy,PW,car.h);const sl=[S.car[0],S.car[1],S.car[3]];pic(sl[i],car.y,-p*PW,cy,car.h);if(p>0)pic(sl[i+1],car.y,(1-p)*PW,cy,car.h);g.restore()}
      if(t>B0&&t<C0){const m=step(t,B0+.9,.6)*200;if(m>0&&y<200){const r=R0.row;g.save();g.beginPath();g.rect(0,r.y-y,PW,r.h);g.clip();g.fillStyle='#f3f5fa';g.fillRect(0,r.y-y,PW,r.h);pic(S.home,r.y,-m,r.y-y,r.h);pic(S.row,r.y,PW-m,r.y-y,r.h);g.restore()}
        const ag=R0.sto.find(s=>s.n==='Agri');tap(ag.x-200+37,ag.y+34-y,t,B0+1.65)}
      }
    if(t>14.45&&t<18.6){   // a story, full screen, then the next one
      const o=step(t,14.5,.4)*(1-step(t,18.2,.35)),sw=step(t,16.3,.42);if(o>=.99){g.fillStyle='#000';g.fillRect(-4,-4,PW+8,SH+8)}if(o>0){g.save();g.globalAlpha*=clamp(o*1.6);const z=lerp(.25,1,o),cx=lerp(201,PW/2,o),cy=lerp(102,SH/2,o);g.translate(cx,cy);g.scale(z,z);g.translate(-PW/2,-SH/2);
        const A=S.st.find(s=>s.name==='Agri'),B=S.st.find(s=>s.name==='Education');[[A,0,14.8,1.6],[B,1,16.6,1.7]].forEach(([im,k,t0,len])=>{const dx=(k-sw)*(PW+12);if(Math.abs(dx)>=PW+11)return;pic(im,0,dx,0);const b=im.bars[0];g.fillStyle='#fff';g.beginPath();g.roundRect(b.x+dx,b.y,Math.max(3,b.w*clamp((t-t0)/len)),b.h,2);g.fill()});g.restore()}}
    if(t>C0+3.7&&t<D0+.6){   // the Global lens slides in
      const o=step(t,C0+3.75,.45),y=kf(t,[0,0],[C0+4.3,170,.9]);pic(S.lens,y,(1-o)*PW)}
    if(t>D0-.2){const o=step(t,D0-.15,.45),fy=S.r.input.y,y=kf(t,[0,0],[D0+1.6,560,1],[D0+4.1,fy-120,1.1]);const im=t<D0+5.35?S.prep:t<D0+6?S.typed:S.mine;
      g.save();g.translate((1-o)*PW,0);pic(im,y);
      if(t>=D0+5.35&&t<D0+6){const q=clamp((t-D0-5.35)/.4);g.fillStyle=S.field;g.fillRect(28+88*q,fy-y+7,110*(1-q),28);if(q<1){g.fillStyle='#2f6bff';g.fillRect(29+88*q,fy-y+11,2,21)}}
      tap(340,fy-y+22,t,D0+5.8);g.restore()}
  });
  // out towards the bottom, where Instagram puts its own text
  const q=g.createLinearGradient(0,1540,0,H);q.addColorStop(0,'rgba(5,8,15,0)');q.addColorStop(1,`rgba(5,8,15,${.7*up*(1-out)})`);g.fillStyle=q;g.fillRect(0,1540,W,380);
  chips(t);
  head('b',420,t,A0,fade(t,A0,B0-.05,.3,.3));head('c',420,t,B0,fade(t,B0,C0-.05,.3,.3));head('d',420,t,C0,fade(t,C0,C0+3.75,.3,.3));head('d2',420,t,C0+3.8,fade(t,C0+3.8,D0-.05,.3,.3));head('e',420,t,D0,fade(t,D0,D0+4.05,.3,.3));head('e2',420,t,D0+4.1,fade(t,D0+4.1,E0,.3,.3));
  counts(t);boards(t)}
// the outlets' names fly into the one feed
function chips(t){const N=S.names.length;S.names.forEach((n,i)=>{const u=clamp((t-A0-.15-i*.045)/1.15);if(u<=0||u>=1)return;const an=i*2.4,R=900*(1-eio(u)),x=540+Math.cos(an)*R*.75,y=1160+Math.sin(an)*R,a=Math.min(1,u*5)*(1-ss(.8,1,u)),s=1-.45*u*u;
    g.save();g.globalAlpha=a;g.translate(x,y);g.scale(s,s);g.font='600 30px Poppins';const w=g.measureText(n).width+48;g.fillStyle='rgba(13,24,48,.94)';g.beginPath();g.roundRect(-w/2,-31,w,62,31);g.fill();g.strokeStyle='rgba(159,220,255,.55)';g.lineWidth=2;g.stroke();txt(n,0,11,'600 30px Poppins','#fff','center');g.restore()})}
function card(x,y,w,h,a){g.save();g.globalAlpha=a;g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=34;g.fillStyle='rgba(10,18,36,.96)';g.beginPath();g.roundRect(x,y,w,h,28);g.fill();g.shadowBlur=0;g.strokeStyle='rgba(159,220,255,.35)';g.lineWidth=2;g.stroke();g.restore()}
function counts(t){const s=S.stats,R=[[s.fetched,'reports read'],[s.duplicates,'repeats merged'],[s.lowQuality,'junk & off-topic out']],o=1-ss(B0-.4,B0-.1,t);
  R.forEach(([n,l],i)=>{const t0=A0+2.3+i*.55,q=eo(clamp((t-t0)/.45))*o;if(q<=0)return;const w=300,x=60+i*330,y=1090+(1-q)*40;card(x,y,w,164,q);txt(inFmt(Math.round(n*eo(clamp((t-t0)/.9)))),x+w/2,y+86,'800 68px "Space Grotesk"',GOLD,'center',q);txt(l,x+w/2,y+132,'600 24px Poppins','#fff','center',q)})}
// who it is for: boards whose notices the app gathers, or whose official site it links to
function boards(t){const a=fade(t,D0+.7,D0+4.05,.35,.3);if(a<=0)return;card(60,1236,960,250,a);txt('Notices and official links for every JK aspirant',540,1290,'600 28px Poppins','#fff','center',a);
  [['JKSSB','JKPSC','J&K Police','JKBOSE'],['UPSC','SSC','Bank exams','Universities']].forEach((R,r)=>{g.font='700 28px Poppins';const w=R.map(s=>g.measureText(s).width+48);let x=540-(w.reduce((p,q)=>p+q,0)+14*(R.length-1))/2;R.forEach((s,i)=>{const q=eo(clamp((t-D0-.9-(r*4+i)*.09)/.35))*a,y=1318+r*78;g.save();g.globalAlpha=q;g.fillStyle='rgba(47,107,255,.3)';g.strokeStyle=GOLD;g.lineWidth=2;g.beginPath();g.roundRect(x,y+(1-q)*16,w[i],60,30);g.fill();g.stroke();txt(s,x+w[i]/2,y+40+(1-q)*16,'700 28px Poppins','#fff','center');g.restore();x+=w[i]+14})})}
function close(t){const a=ss(E0,E0+.5,t);if(a<=0)return;const p=clamp((t-E0-.25)/.55),sc=p<.6?lerp(.55,1.08,eo(p/.6)):lerp(1.08,1,eio((p-.6)/.4)),cx=W/2,cy=640,sz=230*sc;if(p<=0)return;
  closing(cx,cy,clamp(p*2),t);g.save();g.globalAlpha=clamp(p*2);g.beginPath();g.roundRect(cx-sz/2,cy-sz/2,sz,sz,sz*.22);g.clip();g.drawImage(ICON,cx-sz/2,cy-sz/2,sz,sz);g.restore();
  const b=ss(E0+.7,E0+1.1,t),c=ss(E0+1.1,E0+1.5,t),d=ss(E0+1.6,E0+2,t);
  txt('ChinarNet',cx,880,'700 92px "Space Grotesk"','#fff','center',b);txt('Kashmir Live and checked!',cx,956,'600 46px Poppins',GOLD,'center',b);
  txt('News · Analysis · Jobs · Exams',cx,1052,'500 36px Poppins','#e6e9ee','center',c);txt('For every JK aspirant. No brainrot.',cx,1104,'500 36px Poppins','#e6e9ee','center',c);
  g.save();g.globalAlpha=d;g.font='700 30px Poppins';g.fillStyle='#fff';spaced('WEBSITE & APP LAUNCHING SOON',cx,1220,4,'center');g.fillStyle=GOLD;g.font='700 27px Poppins';spaced('FOLLOW FOR DAILY UPDATES',cx,1272,4,'center');g.restore();
  ['Screens: ChinarNet, 30 December 2026. Figures: one update that day.','Always confirm dates and eligibility in the official notice.','Photos in the app: Wikimedia Commons, credits in the caption'].forEach((s,i)=>txt(s,cx,1400+i*32,'400 21px Poppins','rgba(225,229,236,.75)','center',d))}
function frame(t){g.globalAlpha=1;g.textAlign='left';back(t);if(t<T1+.1)hook(t);if(t>T1-.2&&t<A0)turn(t);if(t>A0-.4&&t<E0+.5)app(t);if(t>A0-.4&&t<E0+.3)brand(fade(t,A0-.3,E0+.3),W);close(t)}
return{open,capture,setup,frame,snap,S,DUR}})();
