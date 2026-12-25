/* =====================================================================
   HOLLOWMERE V3 — THE SOUND OF THE HOUSE
   Real recordings (public domain, see CREDITS.md) in assets/a, cut and treated for this house. index.html keeps its
   own made-up sounds: each one plays only while the recording it stands in for has not arrived.
     SND.play('creak1',{vol,rate,pan,delay,echo,out})     in your ears
     SND.play('sob1',{at:[x,y,z],vol,far,wall})            somewhere in the house
     SND.loop('wind',gainNode,vol)                         a bed that never ends
   ===================================================================== */
export default function makeSound(){
  const S={buf:new Map(),ac:null,want:[],left:0,last:{}},base='assets/a/';
  const N=(p,n)=>Array.from({length:n},(_,i)=>p+(i+1));
  const FIRST=['title','ui','bed1','bed0','drone','wind','rain','face','heart',...N('stone',4),...N('wood',5),...N('bare',5),'scream1','its','scared'];
  const REST=[...N('creak',5),...N('door',3),'slam','knock','bang','runabove','drag','rasp','inhale',...N('whisper',3),'sleep','murmur','sing','hum','lullaby','laugh1','laugh2','giggle',
    'sob1','sob2','scream2','scream3','distant',...N('sting',3),'riser','strings','closer',...N('bone',3),'neck','tick','chime','blow','match','musicbox','thunder1','thunder2',
    'bed2','bed3','voices','dread','child1','child2','wail','gasp','toll','piano1','piano2','gate','scrape','chains','growl','rats','crows','torchdie','torchon','ember','memory','unseal','dawn','glass'];
  /* recordings that came out quiet, brought level with the rest */
  const TRIM={neck:2.6,bone1:1.8,bone2:2.2,bone3:1.8,creak2:1.3,creak4:1.6,creak5:1.8,drag:2,match:2,stone1:1.6,stone2:1.9,stone3:1.6,stone4:1.9,blow:1.3,scared:1.3};
  S.has=n=>S.buf.has(n);
  /* the files are fetched while the title is up; they are opened once the first tap has woken the sound */
  const raw=new Map();
  S.fetch=async function(){const q=[...FIRST,...REST];S.left=q.length;const one=async()=>{while(q.length){const n=q.shift();
      try{const r=await fetch(base+n+'.mp3');if(!r.ok)throw 0;const b=await r.arrayBuffer();if(S.ac)await open(n,b);else raw.set(n,b);}catch(e){}S.left--;}};
    await Promise.all([one(),one(),one(),one()]);};
  /* kept at the rate they were made at (the low, slow beds at half), not blown up to the speaker's: a third to a half less memory */
  const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext,DC={},LOW=/^(bed|title|voices|dread|drone|wind|toll|unseal)/;
  const dec=n=>{const r=LOW.test(n)?16000:32000;if(!(r in DC)){try{DC[r]=new OC(1,1,r);}catch(e){DC[r]=S.ac;}}return DC[r];};
  const open=(n,b)=>new Promise(ok=>{try{dec(n).decodeAudioData(b,x=>{S.buf.set(n,x);S.want=S.want.filter(w=>{if(w[0]!==n)return true;w[1]();return false;});ok();},()=>ok());}catch(e){ok();}});
  S.wake=async function(ac,master,echo){if(S.ac===ac)return;S.ac=ac;S.master=master;S.echo=echo;for(const[n,b]of raw){raw.delete(n);await open(n,b);}};
  S.when=(n,f)=>{if(S.buf.has(n))f();else S.want.push([n,f]);};
  /* one of a family, never the same twice running */
  S.pick=(p,n)=>{let k;do k=1+(Math.random()*n|0);while(n>1&&k===S.last[p]);S.last[p]=k;return p+k;};
  S.play=function(n,o){const b=S.buf.get(n),A=S.ac;if(!b||!A)return null;o=o||{};const t=A.currentTime+(o.delay||0),s=A.createBufferSource(),g=A.createGain();
    s.buffer=b;s.playbackRate.value=(o.rate||1)*(o.vary===0?1:1+(Math.random()-.5)*(o.vary||0.06));const V=(o.vol==null?1:o.vol)*(TRIM[n]||1);g.gain.value=V;
    if(o.fadeIn){g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(V,t+o.fadeIn);}
    let end=g;s.connect(g);
    if(o.wall){const f=A.createBiquadFilter();f.type='lowpass';f.frequency.value=o.wall;end.connect(f);end=f;}
    if(o.at){const p=A.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=o.ref||1.8;p.rolloffFactor=o.roll||1.1;p.maxDistance=80;
      if(p.positionX){p.positionX.value=o.at[0];p.positionY.value=o.at[1];p.positionZ.value=o.at[2];}else p.setPosition(o.at[0],o.at[1],o.at[2]);end.connect(p);end=p;s._p=p;}
    else if(o.pan&&A.createStereoPanner){const p=A.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,o.pan));end.connect(p);end=p;}
    end.connect(o.out||S.master);if(o.echo&&S.echo){const e=A.createGain();e.gain.value=o.echo;end.connect(e);e.connect(S.echo);}
    s.start(t,o.from||0);if(o.dur)s.stop(t+o.dur);
    return{src:s,g,pan:s._p,move(x,y,z){const p=s._p;if(p&&p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;}},
      stop(f){f=f||0.3;try{g.gain.cancelScheduledValues(A.currentTime);g.gain.setTargetAtTime(0.0001,A.currentTime,f/3);s.stop(A.currentTime+f*1.5);}catch(e){}}};};
  S.loop=function(n,out,vol,rate){const g=S.ac.createGain();g.gain.value=vol;g.connect(out);let src=null,dead=false;
    S.when(n,()=>{if(dead)return;src=S.ac.createBufferSource();src.buffer=S.buf.get(n);src.loop=true;src.loopStart=0.03;src.loopEnd=src.buffer.duration-0.05;src.playbackRate.value=rate||1;src.connect(g);src.start(0,Math.random()*src.buffer.duration*0.8);});
    return{g,rate(v){if(src)src.playbackRate.setTargetAtTime(v,S.ac.currentTime,0.4);},vol(v,k){g.gain.setTargetAtTime(v,S.ac.currentTime,k||0.6);},stop(){dead=true;try{g.gain.setTargetAtTime(0.0001,S.ac.currentTime,0.5);if(src)src.stop(S.ac.currentTime+3);}catch(e){}}};};
  return S;}
