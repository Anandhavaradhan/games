/* =====================================================================
   HOLLOWMERE V3 — THE GHOST
   Not the thing that hunts you: the woman it used to be. She cannot hurt you, she is not in the rules, and nobody
   else in a co-op night sees yours. She is a second body (hunter.js, H.ghost) moved by small scenes written as
   generators: each `yield` is one frame. The director at the bottom chooses when, never the same scene twice running,
   more often and closer as the night goes on, always with quiet before and after.
     HAUNT.tick(dt,t)   once a frame while you play        HAUNT.stop()   when the night ends or the real one hunts
     HAUNT.play(name)   run one scene now (testing)
   JUMPSCARES off: sounds and failing lights only, she is never shown. PHOTOSENSITIVITY reduced: no lightning scene,
   and the torch fades instead of stuttering (index.html does that).
   ===================================================================== */
const lerp=(a,b,k)=>a+(b-a)*k,TAU=Math.PI*2,wrap=a=>a-TAU*Math.round(a/TAU),rnd=(a,b)=>a+Math.random()*(b-a);
/* ---- how she holds herself. r: the rig, p: the pose, t: time, k: how fast she gets there (1 = at once) ---- */
export function pose(r,p,t,k,o){o=o||{};const s=(g,x,y,z)=>{const R=g.rotation;R.x=lerp(R.x,x||0,k);R.y=lerp(R.y,y||0,k);R.z=lerp(R.z,z||0,k);};
  const br=Math.sin(t*1.1)*0.012,g=o.gait||0,H=r.hips;let hy=1.13,hx=0,hz=0,hp=0,face=false,jaw=0.1;
  const L=r.legs,A=r.arms;
  if(p==='stand'){const tl=o.tilt==null?0.3:o.tilt;hx=0;
    s(L[0].th,-0.02,0,-0.02);s(L[0].kn,0.03);s(L[1].th,0.05,0,0.03);s(L[1].kn,0.10);s(L[0].an,0);s(L[1].an,-0.1);
    s(r.spine,0.07+br,0.05,0.07);s(r.chestG,0.12+br,-0.05,0.06);s(r.neckG,0.32,0,tl*0.4);s(r.headG,0.24,o.turn||0,tl);
    s(A[0].sh,-0.14,0.2,-0.02);s(A[1].sh,-0.12,-0.25,-0.13);s(A[0].el,-0.10);s(A[1].el,-0.16);s(A[0].wr,0.15);s(A[1].wr,0.05);}
  else if(p==='look'){/* the head comes up, the hair falls away */ face=true;jaw=o.jaw==null?0.55:o.jaw;
    s(L[0].th,-0.02,0,-0.02);s(L[1].th,0.05,0,0.03);s(L[0].kn,0.03);s(L[1].kn,0.10);
    s(r.spine,0.04);s(r.chestG,0.06);s(r.neckG,-0.06,0,0.05);s(r.headG,-0.10,0,0.16+Math.sin(t*31)*0.03);
    s(A[0].sh,-0.10,0,-0.05);s(A[1].sh,-0.05,0,0.08);s(A[0].el,-0.1);s(A[1].el,-0.2);}
  else if(p==='rush'){face=true;jaw=1.0+Math.sin(t*37)*0.05;hy=1.02;hx=0.16;
    s(L[0].th,0.25,0,-0.03);s(L[0].kn,0.35);s(L[1].th,0.45,0,0.03);s(L[1].kn,0.55);s(L[0].an,0.5);s(L[1].an,0.5);
    s(r.spine,0.20);s(r.chestG,0.18);s(r.neckG,-0.25);s(r.headG,-0.22+Math.sin(t*43)*0.05,Math.sin(t*29)*0.10,Math.sin(t*37)*0.12);
    s(A[0].sh,-1.55,0,-0.30);s(A[1].sh,-1.35,0,0.34);s(A[0].el,-0.55);s(A[1].el,-0.75);s(A[0].wr,-0.5);s(A[1].wr,-0.5);}
  else if(p==='crawl'){/* on hands and feet, knees out, head up */ face=!!o.face;jaw=0.5;hy=0.60+Math.abs(Math.sin(g))*0.03;hx=1.30;hz=Math.sin(g)*0.10;hp=Math.sin(g)*0.12;
    L.forEach((l,i)=>{const c=Math.sin(g+(i?Math.PI:0)),z=i?1:-1;s(l.th,-2.25-c*0.45,0,z*0.55);s(l.kn,1.75+c*0.35);s(l.an,-0.2);});
    s(r.spine,0.10,Math.sin(g)*0.08);s(r.chestG,-0.06,-Math.sin(g)*0.12);s(r.neckG,-0.72);s(r.headG,-0.55,0,0.35+Math.sin(t*19)*0.06);
    A.forEach((a,i)=>{const c=Math.sin(g+(i?0:Math.PI)),z=i?1:-1;s(a.sh,-1.45-c*0.50,0,z*0.42);s(a.el,-0.35-Math.max(0,c)*0.5);s(a.wr,-0.9);});}
  else if(p==='weep'){/* folded up on the floor, face in her hands */ const so=Math.sin(t*7.5)*0.03*(o.still?0:1);hy=0.20;hx=0.1;hp=-0.05;
    s(L[0].th,-2.15,0,-0.10);s(L[0].kn,2.35);s(L[1].th,-2.0,0,0.14);s(L[1].kn,2.25);s(L[0].an,0.3);s(L[1].an,0.3);
    s(r.spine,0.35+so);s(r.chestG,0.42+so*1.5);s(r.neckG,0.35+so,(o.turn||0)*0.45);s(r.headG,0.35-Math.abs(o.turn||0)*0.25,(o.turn||0)*0.55,(o.turn||0)*0.12);
    s(A[0].sh,-1.15,0,0.12);s(A[1].sh,-1.10,0,-0.12);s(A[0].el,-1.75);s(A[1].el,-1.8);s(A[0].wr,-0.3);s(A[1].wr,-0.3);}
  H.position.y=lerp(H.position.y,hy,k);s(H,hx,hp,hz);r.jaw.rotation.x=lerp(r.jaw.rotation.x,jaw,k);
  if(r.body&&r.body.veil)r.body.veil.visible=!face;
  if(r.hair)r.hair.rotation.x=lerp(r.hair.rotation.x,p==='rush'?-0.35:p==='crawl'?-0.5:0,k);
  if(r.skirt)r.skirt.forEach((q,i)=>{q.rotation.x=L[i].th.rotation.x*0.5+0.04;});if(r.eyes)r.eyes.forEach(e=>{e.material.opacity=0;});}

export default function makeHaunt(X){
  const T=X.THREE,H={on:false,scene:null,name:'',log:[]},r=X.body,U=X.dead;
  const G={x:0,y:0,z:0,yaw:0,p:'stand',o:{},k:1,sm:0,to:0,v:3,vis:false,roll:0,sc:0.86};H.G=G;
  const now=()=>X.now(),P=X.P,snd=(n,o)=>X.SND?X.SND.play(n,o):null,pick=(p,n)=>X.SND?X.SND.pick(p,n):p+'1';
  const base=()=>P.floor*X.FH;
  let dt=0,t=0,live=[];                     /* live: sounds to end if the scene is cut short */
  const keep=h=>{if(h)live.push(h);return h;};
  /* ---- small words the scenes are written in ---- */
  function show(x,z,yaw,p,o){G.x=x;G.z=z;G.y=base();G.yaw=yaw;G.p=p;G.o=o||{};G.k=1;G.sm=1;G.to=1;G.vis=true;G.roll=0;place(1);}
  function gone(v){G.to=0;G.v=v||4;if(v===0||v>50)G.sm=0;}
  function place(k){r.g.visible=G.vis&&G.sm>0.01;if(!r.g.visible)return;r.g.position.set(G.x,G.y,G.z);r.g.rotation.set(0,G.yaw,G.roll);r.g.scale.setScalar(G.sc);pose(r,G.p,t,k,G.o);}
  const facing=(x,z)=>Math.atan2(P.x-x,P.z-z);
  const dist=()=>Math.hypot(P.x-G.x,P.z-G.z);
  const fv=new T.Vector3(),_v=new T.Vector3(),_d=new T.Vector3();
  function looking(){X.camera.getWorldDirection(_d);_v.set(G.x,G.y+1.4,G.z).sub(X.camera.position);const l=_v.length()||1;return _v.dot(_d)/l;}
  const seen=c=>looking()>(c||0.86)&&X.clear(P.floor,P.x,P.z,G.x,G.z);
  function*wait(s){while(s>0){s-=dt;yield;}}
  function*until(f,max){while(max>0){if(f())return true;max-=dt;yield;}return false;}
  /* looked at for `s` seconds in all */
  function*watched(s,max,c){while(max>0){if(seen(c))s-=dt;if(s<=0)return true;max-=dt;yield;}return false;}
  /* cells you can see, by distance and by how far they are from where you look */
  function cells(d0,d1,a0,a1,hidden){const o=[],n=Math.ceil(d1/X.CS),[pc,pr]=X.cellOf(P.x,P.z);
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const c=pc+i,q=pr+j;if(!X.open(P.floor,c,q))continue;const x=(c+.5)*X.CS,z=(q+.5)*X.CS,d=Math.hypot(x-P.x,z-P.z);if(d<d0||d>d1)continue;
      let a=Math.abs(Math.atan2(x-P.x,z-P.z)-X.yaw())%TAU;if(a>Math.PI)a=TAU-a;if(a<a0||a>a1)continue;const c1=X.clear(P.floor,P.x,P.z,x,z);if(hidden?c1:!c1)continue;o.push({x,z,d,a});}
    return o;}
  const any=l=>l[Math.random()*l.length|0];
  const at=(h)=>[G.x,G.y+(h||1.5),G.z];
  const ear=(b,d)=>{const a=X.yaw()+(b||0);return[P.x+Math.sin(a)*(d||0.7),X.camera.position.y,P.z+Math.cos(a)*(d||0.7)];};
  const calm=()=>X.MP()||X.level()<1;            /* co-op and the easiest night: she never comes right up to you */
  /* she is on you, and then there is nothing there */
  function*lunge(cry){if(calm()){X.dark(0.9);gone(99);yield*wait(0.5);snd('giggle',{vol:.7,at:ear(Math.PI,1.2)});return;}
    G.p='rush';G.k=0.6;H.face=fv;H.glow=0.2;const d0=Math.min(2.4,Math.max(1.4,dist())),e=0.25,C=X.camera.position;
    X.shake(0.5);snd('face',{vol:1.25,vary:.02});snd(cry||'scream2',{vol:.9});let q=0,ox=0,oz=0,oy=G.y;
    while(q<0.72){q+=dt;const k=Math.min(1,q/0.2),d=lerp(d0,e,k*k),b=X.yaw(),fx=Math.sin(b),fz=Math.cos(b);G.yaw=b+Math.PI;
      /* it is her face that has to meet yours, wherever the pose has put it */
      G.x=C.x+fx*d+ox;G.z=C.z+fz*d+oz;G.y=oy+Math.sin(q*50)*0.012;yield;
      r.headG.getWorldPosition(_v);fv.copy(_v);fv.y+=0.03;ox=G.x-_v.x;oz=G.z-_v.z;oy+=(C.y+0.03-_v.y)*Math.min(1,k*0.7);}
    H.face=null;X.dark(1.1);gone(99);X.after(0.7);}

  /* ================= THE SCENES ================= */
  const S={
    /* at the far end of the room. each time the light fails she is nearer */
    closer:{fig:1,min:1,big:1,ok:()=>cells(9,17,0,0.45).length,*run(){
      const far=cells(9,17,0,0.45).sort((a,b)=>b.d-a.d)[0];show(far.x,far.z,facing(far.x,far.z),'stand');G.sm=0;G.to=1;G.v=0.8;
      keep(snd('hum',{vol:1.1,at:at(),fadeIn:2,echo:.6,rate:.86}));
      if(!(yield*watched(1.0,13))){gone(1);return;}
      snd('sting3',{vol:.35});yield*wait(0.35);
      for(const f of[0.58,0.3]){X.dark(0.95);X.hush(4);yield*wait(0.25);snd(pick('bone',3),{vol:.8,at:at()});snd(pick('bare',5),{vol:.7,at:at(0),delay:.2,rate:.7});
        const x=lerp(P.x,G.x,f),z=lerp(P.z,G.z,f),[c,q]=X.cellOf(x,z);if(X.open(P.floor,c,q)&&X.clear(P.floor,P.x,P.z,x,z)){G.x=x;G.z=z;}G.yaw=facing(G.x,G.z);G.o={tilt:f<0.5?-0.5:0.45};G.k=1;yield*wait(0.75);
        if(!(yield*watched(0.7,5)))break;}
      if(dist()<6&&seen(0.8)){G.p='look';G.k=0.25;snd('neck',{vol:.9,at:at()});snd('inhale',{vol:1,at:at(),delay:.1});fv.set(G.x,G.y+1.62,G.z);yield*wait(0.55);yield*lunge('scream1');}
      else{X.dark(0.8);gone(99);yield*wait(1.2);snd('giggle',{vol:.6,at:ear(Math.PI,2)});}}},
    /* something on all fours goes across, fast */
    crawler:{fig:1,min:0,ok:()=>track(),*run(){const p=track();if(!p)return;const n=Math.hypot(p.bx-p.ax,p.bz-p.az),T0=n/6.2;show(p.ax,p.az,Math.atan2(p.bx-p.ax,p.bz-p.az),'crawl',{gait:0});G.sm=0.2;G.to=1;G.v=9;
      snd('sting2',{vol:.5});let q=0,st=0;while(q<T0){q+=dt;const k=q/T0;G.x=lerp(p.ax,p.bx,k);G.z=lerp(p.az,p.bz,k);G.o.gait+=dt*21;st-=dt;if(st<=0){st=0.085;snd(pick('bare',5),{vol:.8,rate:1.15,at:at(0)});}if(k>0.85)gone(9);yield;}
      snd('bang',{vol:.7,at:at(.5),wall:1400});X.after(0.5);}},
    /* over your head */
    ceiling:{fig:1,min:1,ok:()=>cells(5,9,0,0.35).length,*run(){const c=any(cells(5,9,0,0.35));const top=X.top();
      for(let i=0;i<3;i++){snd('drag',{vol:.9,rate:1.3,at:[c.x,base()+top,c.z]});yield*wait(0.45+i*0.1);}
      show(c.x,c.z,facing(c.x,c.z)+Math.PI,'crawl',{gait:0});G.roll=Math.PI;G.y=base()+top-0.02;G.sm=0;G.to=1;G.v=1.2;keep(snd('rasp',{vol:1.1,at:at(-.5),rate:.75}));
      const x0=G.x,z0=G.z;let q=0,was=false;while(q<4.5){q+=dt;if(seen(0.8))was=true;const go=Math.max(0,q-1.3)/3.2,k=go*0.75;G.x=lerp(x0,P.x,k);G.z=lerp(z0,P.z,k);G.yaw=facing(G.x,G.z)+Math.PI;if(go>0){G.o.gait+=dt*8;if(Math.random()<dt*7)snd(pick('bare',5),{vol:.5,at:at(0)});}if(dist()<1.9)break;yield;}
      X.dark(1.2);gone(99);yield*wait(0.3);snd(pick('bare',5),{vol:1,rate:.6,at:ear(Math.PI,1)});snd('slam',{vol:.4,rate:.7});if(was)snd('laugh1',{vol:.6,at:ear(Math.PI*0.8,1.4),delay:.5});}},
    /* breath on your neck. turn round */
    behind:{fig:1,min:0,ok:()=>X.first()&&cells(1.4,3.4,2.6,Math.PI).length,*run(){X.hush(6);yield*wait(1.2);snd('scared',{vol:.5,dur:2.2,rate:.7,at:ear(Math.PI,.8),fadeIn:.4});snd(pick('whisper',3),{vol:.8,at:ear(Math.PI+0.5,.6),delay:1});
      const c=cells(1.4,3.4,2.4,Math.PI)[0];if(!c)return;show(c.x,c.z,facing(c.x,c.z),'stand',{tilt:0.5});
      if(!(yield*until(()=>looking()>0.72,7))){gone(99);snd('giggle',{vol:.5,at:at()});return;}
      G.yaw=facing(G.x,G.z);X.shake(0.25);snd('sting1',{vol:.8});snd('gasp',{vol:.9,at:at()});yield*wait(0.12);G.p='look';G.k=0.3;snd('inhale',{vol:1.2,at:at()});yield*wait(0.42);
      if(Math.random()<0.45)yield*lunge('scream3');else{gone(3.2);snd('whisper2',{vol:.8,at:at()});X.after(.3);}}},
    /* only the lightning shows her */
    storm:{fig:1,min:0,ok:()=>!X.calmLight()&&P.floor>0&&cells(5,12,0,0.5).length>2,*run(){const l=cells(5,12,0,0.5).sort((a,b)=>b.d-a.d);G.vis=false;
      const flashOn=function*(c,o){show(c.x,c.z,facing(c.x,c.z),'stand',o);X.strike();yield*wait(0.08);yield*until(()=>X.bolt()<0.06,0.8);gone(99);};
      yield*flashOn(l[0],{tilt:.2});yield*wait(rnd(1.3,2.2));const m=cells(5,9,0,0.45);yield*flashOn(any(m.length?m:l),{tilt:-.45});yield*wait(rnd(0.9,1.6));
      const n=cells(2.2,4.5,0,0.3);if(n.length&&!calm()){const c=any(n);show(c.x,c.z,facing(c.x,c.z),'look',{jaw:.8});X.strike();snd('sting1',{vol:.8});X.shake(.3);yield*wait(0.45);X.dark(1);gone(99);}}},
    /* someone is crying */
    weeper:{fig:1,min:0,ok:()=>cells(6,14,0,Math.PI).length>2,*run(){const l=cells(6,14,0,Math.PI).filter(c=>X.wallBy(P.floor,c.x,c.z)!=null),c=any(l.length?l:cells(6,14,0,Math.PI));const w=X.wallBy(P.floor,c.x,c.z);
      show(c.x,c.z,w==null?facing(c.x,c.z)+Math.PI:w,'weep');G.sm=0;G.to=1;G.v=1;let cry=keep(snd('sob1',{vol:1.9,at:at(.7),ref:2.4,echo:.5,fadeIn:1.5})),next=7,q=0;
      while(q<34&&!(dist()<4.2&&seen(0.8))){q+=dt;next-=dt;if(next<=0){next=7;cry=keep(snd(Math.random()<.5?'sob1':'sob2',{vol:1.9,at:at(.7),ref:2.4,echo:.5}));}if(dist()<1.3)break;yield;}
      if(q>=34){gone(0.8);if(cry)cry.stop(1.5);return;}
      if(cry)cry.stop(0.1);X.hush(5);G.o={still:1};yield*wait(1.5);snd('neck',{vol:1.1,at:at(.8)});
      let a=0;const sd=Math.random()<.5?1:-1;while(a<1){a+=dt/0.9;G.k=0.5;G.o={still:1,turn:sd*Math.min(1,a)*2.5};if(Math.random()<dt*9)snd(pick('bone',3),{vol:.6,at:at(.8)});yield;}
      yield*wait(0.35);if(dist()<6&&seen(0.7)){X.dark(0.55);yield*wait(0.4);const b=X.yaw();G.x=P.x+Math.sin(b)*1.7;G.z=P.z+Math.cos(b)*1.7;yield*lunge('scream2');}else{gone(3);snd('laugh2',{vol:.6,at:at()});}}},
    /* the candles go out, one after another, towards you */
    candles:{fig:0,min:0,ok:()=>P.floor>0,*run(){X.hush(9);const a=X.yaw(),fx=Math.sin(a),fz=Math.cos(a);G.vis=false;G.y=base();let d=15;snd('blow',{vol:.6,at:[P.x+fx*d,base()+1.6,P.z+fz*d]});
      while(d>1){d-=dt*3.4;G.x=P.x+fx*d;G.z=P.z+fz*d;H.snuff=1;if(Math.random()<dt*2.6)snd('blow',{vol:.8,rate:rnd(.8,1.1),at:[G.x+rnd(-2,2),base()+1.6,G.z+rnd(-2,2)]});yield;}
      X.dark(3.0);H.blackout=true;H.glow=1.8;yield*wait(0.5);
      if(X.shows()){const c=any(cells(3,6.5,0,0.5));if(c){show(c.x,c.z,facing(c.x,c.z),'stand',{tilt:.4});G.sm=0;G.to=1;G.v=1.2;}}
      snd('sleep',{vol:.9,rate:.86,at:ear(1.7,.5)});yield*wait(2.3);H.snuff=0;H.blackout=false;if(G.vis){gone(99);X.after(.4);snd('match',{vol:.4});}}},
    /* she finds the crack in the door you hide behind */
    peep:{fig:1,min:0,hide:1,ok:()=>P.hiding,*run(){
      /* she comes the way you can see out: the open cell nearest the middle of your view */
      const l=cells(1.4,7,0,0.7).sort((a,b)=>a.a-b.a||b.d-a.d),far=l.filter(c=>c.a<(l[0]?l[0].a:0)+0.2).sort((a,b)=>b.d-a.d)[0];if(!far)return;X.hush(12);
      const a0=Math.atan2(far.x-P.x,far.z-P.z);show(far.x,far.z,a0+Math.PI/2,'stand',{tilt:.1});G.sm=0;G.to=1;G.v=1;H.glow=4;const hum=keep(snd('lullaby',{vol:.7,at:at(),rate:.84,fadeIn:1.5,echo:.4}));yield*wait(1.4);
      const C=X.camera.position,y0=base();let q=0;while(q<1&&P.hiding){q+=dt/3.6;const k=Math.min(1,q),d=lerp(far.d,1.05,k),b=lerp(a0,a0+wrap(X.yaw()-a0),k);G.x=P.x+Math.sin(b)*d;G.z=P.z+Math.cos(b)*d;G.yaw=lerp(a0+Math.PI/2,b+Math.PI,Math.min(1,k*2));
        /* and stoops until her face is level with the gap */ G.y=y0-Math.max(0,k-.6)/.4*Math.max(0,1.55-(C.y-y0));yield;}
      if(hum)hum.stop(.15);yield*wait(1.3);if(!P.hiding){gone(99);return;}G.o={tilt:-.75};G.k=.1;snd('bone1',{vol:.7,at:at()});yield*wait(1.5);
      if(!calm()&&P.hiding){H.lamp=1.1;G.p='look';G.k=.5;snd('sting1',{vol:.7});snd('inhale',{vol:.9,at:at()});yield*wait(.4);H.lamp=0;}snd('whisper3',{vol:.9,at:at()});gone(1.6);yield*wait(1);}},
    /* ---------- and these are only heard ---------- */
    follow:{min:0,ok:()=>true,*run(){let q=0,d=0,px=P.x,pz=P.z,lag=[],n=0;while(q<14){q+=dt;d+=Math.hypot(P.x-px,P.z-pz);px=P.x;pz=P.z;if(d>0.95){d=0;lag.push(0.42);}
        for(let i=lag.length;i--;){lag[i]-=dt;if(lag[i]<=0){lag.splice(i,1);n++;snd(pick('bare',5),{vol:.55+Math.min(.5,n*.03),rate:.8,at:ear(Math.PI,Math.max(1.3,3.6-n*.1)).map((v,k)=>k===1?base():v)});}}yield;}
      if(n>5){yield*wait(.8);snd(pick('bare',5),{vol:1,rate:.75,at:ear(Math.PI,1)});snd('inhale',{vol:.7,at:ear(Math.PI,.7),delay:.35});}}},
    lure:{min:0,ok:()=>cells(8,16,0,Math.PI,1).length,*run(){const c=any(cells(8,16,0,Math.PI,1));const n=any(['musicbox','lullaby','hum','sing','murmur','child1']);G.vis=false;const s=keep(snd(n,{vol:n==='musicbox'?1.4:1.9,at:[c.x,base()+1.3,c.z],ref:2.6,roll:.9,echo:.6,fadeIn:1.5,rate:rnd(.84,.95),wall:3200}));
      let q=0;const L=n==='murmur'||n==='child1'?6:14;while(q<L&&Math.hypot(P.x-c.x,P.z-c.z)>4)q+=dt,yield;if(s)s.stop(.12);if(q<L){X.hush(5);yield*wait(1.4);snd(Math.random()<.5?'slam':'laugh2',{vol:.9,at:ear(Math.PI,3)});X.shake(.15);}}},
    knock:{min:0,ok:()=>true,*run(){const a=rnd(0,TAU),e=[P.x+Math.sin(a)*4,base()+1.3,P.z+Math.cos(a)*4];X.hush(5);snd('knock',{vol:1.1,at:e,wall:2200});yield*wait(3);snd('bang',{vol:1.2,at:[P.x-Math.sin(a)*2.5,base()+1.3,P.z-Math.cos(a)*2.5],wall:2600});X.shake(.2);}},
    above:{min:0,ok:()=>P.floor<X.NF-1,*run(){const a=rnd(0,TAU);const s=snd('runabove',{vol:1.6,at:[P.x+Math.sin(a)*5,base()+X.FH,P.z+Math.cos(a)*5],wall:700,ref:3});let q=0;while(q<2.4){q+=dt;if(s)s.move(P.x+Math.sin(a)*(5-q*4),base()+X.FH,P.z+Math.cos(a)*(5-q*4));yield;}snd(pick('creak',5),{vol:1,rate:.7,at:[P.x,base()+X.FH-1,P.z]});}},
    slam:{min:0,ok:()=>true,*run(){snd(pick('door',3),{vol:.9,rate:.8,at:ear(rnd(2.2,4),7),echo:.5});yield*wait(rnd(2.2,3.4));snd('slam',{vol:1.3,at:ear(rnd(2.2,4),6),echo:.6});X.shake(.18);X.after(.25);}},
    voice:{min:0,ok:()=>true,*run(){X.hush(5);yield*wait(1);const n=any(['sleep','whisper1','whisper3','murmur']);snd(n,{vol:.95,rate:.85,at:ear(Math.random()<.5?1.6:-1.6,.45)});X.say(any(['\u2026don\u2019t fall asleep\u2026','\u2026she is behind the door\u2026','\u2026you came back\u2026','\u2026it can hear you breathing\u2026','\u2026we never left either\u2026']));yield*wait(2);}},
    child:{min:0,ok:()=>true,*run(){X.hush(5);const a=rnd(0,TAU);snd('child1',{vol:1.5,at:ear(a,8),wall:2600,echo:.6,ref:2.4});yield*wait(rnd(4.5,6));X.hush(4);snd('child2',{vol:1.2,at:ear(a+rnd(2,4),1.1)});X.say('\u2026mommy?\u2026');yield*wait(2.5);}},
    wail:{min:1,ok:()=>true,*run(){const a=rnd(0,TAU),s=keep(snd('wail',{vol:1.7,at:ear(a,12),echo:.7,ref:2.6,wall:3200}));let q=0;while(q<5){q+=dt;if(s){const e=ear(a+q*.35,12-q*1.7);s.move(e[0],e[1],e[2]);}yield;}X.after(.3);}},
    toll:{min:0,ok:()=>P.floor>0,*run(){for(let i=0;i<3;i++){snd('toll',{vol:1.1-.15*i,vary:0,wall:1800,echo:.4});yield*wait(3.1);}X.hush(4);yield*wait(1.6);snd('gasp',{vol:1,at:ear(Math.PI,.6)});}},
    piano:{min:0,ok:()=>P.floor>0,*run(){const a=rnd(0,TAU);snd('piano1',{vol:1.5,at:ear(a,9),ref:2.6,wall:2400,echo:.5});yield*wait(3.4);X.hush(4);yield*wait(1);snd('piano2',{vol:1.6,at:ear(a,6),ref:2.6,wall:3200,echo:.5});}},
    scrape:{min:0,ok:()=>true,*run(){const a=rnd(0,TAU),s=snd('scrape',{vol:1.2,at:ear(a,3),wall:3000,echo:.4});let q=0;while(q<3){q+=dt;if(s){const e=ear(a+q*.7,3);s.move(e[0],e[1],e[2]);}yield;}}},
    cry:{min:1,ok:()=>true,*run(){snd('distant',{vol:1,at:ear(rnd(0,TAU),12),wall:1500,echo:.8,rate:.85});yield*wait(2);}},
    laugh:{min:1,ok:()=>true,*run(){const a=rnd(0,TAU);snd(any(['giggle','laugh1','laugh2']),{vol:.9,at:ear(a,9),echo:.7,wall:3000});yield*wait(rnd(4,6));snd('giggle',{vol:.7,at:ear(a+Math.PI,3),echo:.3});}},
    dead:{min:0,ok:()=>true,*run(){X.dark(2.2);yield*wait(.5);snd('rasp',{vol:.9,at:ear(1.2,.8)});yield*wait(1.3);snd('neck',{vol:.8,at:ear(-1.2,.7)});}}
  };H.S=S;
  /* a straight way across in front of you, from one side to the other */
  function track(){const y=X.yaw(),rx=Math.cos(y),rz=-Math.sin(y);for(const d of[6.5,8,5,9.5]){const cx=P.x+Math.sin(y)*d,cz=P.z+Math.cos(y)*d,[c,q]=X.cellOf(cx,cz);if(!X.open(P.floor,c,q)||!X.clear(P.floor,P.x,P.z,cx,cz))continue;
      const run=s=>{let k=0;for(;k<6;k+=.5){const[a,b]=X.cellOf(cx+rx*s*(k+.5),cz+rz*s*(k+.5));if(!X.open(P.floor,a,b))break;}return k;};const a=run(1),b=run(-1);if(a+b<4.5)continue;const s=Math.random()<.5?1:-1,f=s>0?a:b,g=s>0?b:a;
      return{ax:cx+rx*s*f,az:cz+rz*s*f,bx:cx-rx*s*g,bz:cz-rz*s*g};}return null;}

  /* ================= WHEN ================= */
  let dim=0,glow=1,next=0,nextFig=0,hideT=0,peepT=0,hist=[];
  H.reset=()=>{H.stop();next=rnd(12,18);nextFig=rnd(32,44);peepT=rnd(3,6);hist=[];H.T=0;};
  H.stop=()=>{if(H.scene)H.scene.return&&H.scene.return();H.scene=null;H.name='';H.face=null;H.lamp=0;H.snuff=0;H.blackout=false;H.glow=1;live.forEach(s=>s.stop(.4));live=[];if(G.vis)gone(8);};
  H.play=n=>{H.stop();G.vis=false;G.sm=0;H.name=n;H.log.push(n);if(H.log.length>40)H.log.shift();H.scene=S[n].run();};
  const stage=()=>(H.T>75?1:0)+(X.far()>0.35?1:0);
  function choose(fig){const st=stage(),l=Object.keys(S).filter(n=>{const s=S[n];return!!s.fig===fig&&!s.hide&&s.min<=st&&hist.indexOf(n)<0&&s.ok();});return l.length?any(l):null;}
  H.tick=(d,tt)=>{dt=d;t=tt;H.T+=dt;
    const hunted=X.hunted(),near=X.near();
    if(H.scene){if((hunted||P.floor!==H.floor||near<7)&&!H.pin)H.stop();else{let e;try{e=H.scene.next();}catch(x){console.warn('haunt',H.name,x);e={done:true};}
        if(e.done){H.scene=null;H.name='';H.face=null;H.lamp=0;H.snuff=0;H.blackout=false;H.glow=1;live=[];}}}
    else{H.floor=P.floor;const calmNow=!hunted&&near>11;
      if(P.hiding){hideT+=dt;if(hideT>peepT&&calmNow&&X.shows()){peepT=1e9;H.play('peep');}}else{if(hideT>0&&peepT>1e8)peepT=rnd(40,90);else if(hideT>0)peepT=Math.max(4,peepT);if(peepT<1e8&&!P.hiding&&peepT>6)peepT-=dt;hideT=0;}
      const E=X.every();next-=dt;nextFig-=dt;
      if(calmNow&&!P.hiding&&!X.busy()){
        if(nextFig<=0&&X.shows()){const n=choose(true);if(n){H.play(n);hist.push(n);while(hist.length>5)hist.shift();nextFig=rnd(30,54)*E;next=rnd(12,18);}else nextFig=2;}
        else if(next<=0){const n=choose(false);if(n){H.play(n);hist.push(n);while(hist.length>5)hist.shift();next=rnd(13,23)*E;nextFig=Math.max(nextFig,8);}else next=4;}}
      else{next=Math.max(next,5);nextFig=Math.max(nextFig,6);}}
    if(G.sm!==G.to)G.sm=G.to>G.sm?Math.min(G.to,G.sm+dt*G.v):Math.max(G.to,G.sm-dt*G.v);if(G.sm<=0&&G.to<=0)G.vis=false;
    dim+=((H.snuff||0)-dim)*Math.min(1,dt*(H.snuff?0.9+(H.snuff>=1?0:0):1.4));if(H.blackout)dim=1;X.dim(Math.max(0,dim));glow+=((H.glow||1)-glow)*Math.min(1,dt*4);X.glow(glow);X.smoke(G.sm,t);place(Math.min(1,G.k*dt*60));G.k=Math.max(G.k===1?0.12:G.k,0.05);
    const on=H.snuff?1:(G.vis?0.9*G.sm:0);U.set(G.x,G.y+1.2,G.z,lerp(U.w,on,Math.min(1,dt*(on>U.w?5:1.6))));};
  H.idle=(d)=>{if(H.scene||G.vis){H.stop();G.vis=false;G.sm=0;r.g.visible=false;}U.w=lerp(U.w,0,Math.min(1,d*2));dim=0;X.dim(0);};
  H.reset();return H;}
