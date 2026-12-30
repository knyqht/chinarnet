/* Turns a hand-made reel into an MP4 inside the preview browser (no ffmpeg on this PC): H.264 + AAC through WebCodecs.
   saveVideo({fps, duration, frame:t=>draws on cv, wav:ArrayBuffer (16-bit stereo), bitrate}) -> Blob. */
window.saveVideo=async({fps,duration,frame,wav,bitrate=3.8e6,on})=>{
  const n=Math.round(fps*duration),V=[],A=[];let vd,ad,err;
  const ve=new VideoEncoder({output:(c,m)=>{if(m&&m.decoderConfig&&m.decoderConfig.description)vd=new Uint8Array(m.decoderConfig.description);const b=new Uint8Array(c.byteLength);c.copyTo(b);V.push({b,k:c.type==='key',ts:c.timestamp})},error:e=>err=e});
  ve.configure({codec:'avc1.640028',width:cv.width,height:cv.height,bitrate,framerate:fps,latencyMode:'quality',avc:{format:'avc'}});
  // sound: evened out to a normal loudness, with soft peaks
  const dv=new DataView(wav),sr=dv.getUint32(24,true),N=(wav.byteLength-44)>>2,L=new Float32Array(N),R2=new Float32Array(N);let e=0;
  for(let i=0;i<N;i++){L[i]=dv.getInt16(44+i*4,true)/32768;R2[i]=dv.getInt16(46+i*4,true)/32768;e+=L[i]*L[i]+R2[i]*R2[i]}
  const k=Math.min(6,.13/Math.sqrt(e/N/2)),lim=v=>Math.tanh(v*k)*.88;for(let i=0;i<N;i++){L[i]=lim(L[i]);R2[i]=lim(R2[i])}
  const ae=new AudioEncoder({output:(c,m)=>{if(m&&m.decoderConfig&&m.decoderConfig.description)ad=new Uint8Array(m.decoderConfig.description);const b=new Uint8Array(c.byteLength);c.copyTo(b);A.push({b,k:true})},error:e=>err=e});
  ae.configure({codec:'mp4a.40.2',sampleRate:sr,numberOfChannels:2,bitrate:160000});
  for(let i=0;i<N;i+=sr){const m=Math.min(sr,N-i),d=new Float32Array(m*2);d.set(L.subarray(i,i+m));d.set(R2.subarray(i,i+m),m);const x=new AudioData({format:'f32-planar',sampleRate:sr,numberOfFrames:m,numberOfChannels:2,timestamp:i/sr*1e6,data:d});ae.encode(x);x.close()}
  for(let i=0;i<n;i++){if(err)throw err;await frame(i/fps);const f=new VideoFrame(cv,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});ve.encode(f,{keyFrame:i%(fps*2)===0});f.close();while(ve.encodeQueueSize>4)await new Promise(r=>setTimeout(r,2));if(i%15===0){on&&on(i,n);await new Promise(r=>setTimeout(r))}}
  await Promise.all([ve.flush(),ae.flush()]);if(err)throw err;if(V.length!==n||V.some((v,i)=>i&&v.ts<=V[i-1].ts))throw new Error('frames missing or out of order');
  /* the MP4 container, index first so it starts playing at once */
  const u32=(...a)=>a.flatMap(x=>[x>>>24&255,x>>>16&255,x>>>8&255,x&255]),u16=(...a)=>a.flatMap(x=>[x>>8&255,x&255]),str=s=>[...s].map(c=>c.charCodeAt(0));
  const cat=P=>{let l=0;P.forEach(p=>l+=p.length);const o=new Uint8Array(l);l=0;P.forEach(p=>{o.set(p,l);l+=p.length});return o};
  const box=(t,...p)=>{const b=cat(p);return cat([u32(b.length+8),str(t),b])},full=(t,f,...p)=>box(t,u32(f),...p),mat=u32(65536,0,0,0,65536,0,0,0,1073741824);
  const W=cv.width,H=cv.height,vn=V.length,an=A.length,vs=90000/fps,step=fps/2,parts=[];   // interleaved: half a second of picture, then its sound
  let ai=0;for(let i=0;i<vn;i+=step){const v=V.slice(i,i+step),to=i+step>=vn?an:Math.min(an,Math.round((i+step)/fps*sr/1024));parts.push([v,A.slice(ai,to)]);ai=to}
  const stsc=k=>{const o=[];let c=0;parts.forEach((p,i)=>{if(p[k].length!==o.at(-1)?.[1])o.push([i+1,p[k].length])});return full('stsc',0,u32(o.length),o.flatMap(([i,l])=>u32(i,l,1)))};
  const full2=parts.every(p=>p[1].length);if(!full2)throw new Error('sound shorter than the picture');
  const desc=(tag,b)=>[tag,b.length,...b],esds=full('esds',0,desc(3,[0,2,0,...desc(4,[0x40,0x15,0,0,0,...u32(160000,160000),...desc(5,[...ad])]),...desc(6,[2])]));
  const vst=box('avc1',[0,0,0,0,0,0],u16(1),u32(0,0,0,0),u16(W,H),u32(0x480000,0x480000,0),u16(1),new Uint8Array(32),u16(24,65535),box('avcC',vd)),ast=box('mp4a',[0,0,0,0,0,0],u16(1),u32(0,0),u16(2,16,0,0),u32(sr*65536>>>0),esds);
  const ms=Math.round(vn/fps*1000),moov=off=>{
    let p=off;const vo=[],ao=[];parts.forEach(([v,a])=>{vo.push(p);v.forEach(x=>p+=x.b.length);ao.push(p);a.forEach(x=>p+=x.b.length)});
    const trak=(id,vol,w,h,ts,dur,hd,name,mh,st,stts,extra,S,offs,k)=>box('trak',full('tkhd',3,u32(0,0,id,0,ms,0,0),u16(0,0,vol,0),mat,u32(w*65536,h*65536)),box('mdia',full('mdhd',0,u32(0,0,ts,dur),u16(0x55c4,0)),full('hdlr',0,u32(0),str(hd),u32(0,0,0),str(name),[0]),
      box('minf',mh,box('dinf',full('dref',0,u32(1),full('url ',1))),box('stbl',full('stsd',0,u32(1),st),full('stts',0,u32(1,...stts)),...extra,stsc(k),full('stsz',0,u32(0,S.length),S.flatMap(x=>u32(x.b.length))),full('stco',0,u32(offs.length),offs.flatMap(x=>u32(x)))))));
    const keys=V.flatMap((v,i)=>v.k?[i+1]:[]);
    return box('moov',full('mvhd',0,u32(0,0,1000,ms,65536),u16(256,0),u32(0,0),mat,u32(0,0,0,0,0,0,3)),
      trak(1,0,W,H,90000,vn*vs,'vide','Video',full('vmhd',1,u32(0,0)),vst,[vn,vs],[full('stss',0,u32(keys.length,...keys))],V,vo,0),
      trak(2,256,0,0,sr,an*1024,'soun','Sound',full('smhd',0,u32(0)),ast,[an,1024],[],A,ao,1))};
  const ftyp=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41')),size=moov(0).length,data=parts.flatMap(([v,a])=>[...v,...a].map(x=>x.b)),len=data.reduce((s,b)=>s+b.length,0);
  return new Blob([ftyp,moov(ftyp.length+size+8),cat([u32(len+8),str('mdat')]),...data],{type:'video/mp4'})};
