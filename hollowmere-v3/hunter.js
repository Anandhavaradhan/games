/* =====================================================================
   HOLLOWMERE V3 — THE HUNTER
   One sculpted body (assets/m/hunter.bin) hung on the joints that index.html already moves: hips, spine, chest,
   neck, head, jaw, arms and legs, plus one more for the hair. The face is the one from the jumpscare, laid over
   the front of the skull. Until the body arrives, or if it never does, the one built in code stands in.
   ===================================================================== */
export default function makeHunter(THREE,opt){
  const H={list:[],ready:false},base='assets/m/';let geo=null,mat=null,man=null,gmat=null;
  const image=(url,srgb,rep)=>new Promise((ok,no)=>{const im=new Image();im.decoding='async';im.onload=()=>{let src=im;
      if(opt.max&&im.width>opt.max){src=document.createElement('canvas');src.width=src.height=opt.max;src.getContext('2d').drawImage(im,0,0,opt.max,opt.max);}
      const t=new THREE.Texture(src);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=opt.aniso||4;t.needsUpdate=true;ok(t);};
    im.onerror=()=>no(new Error('missing '+url));im.src=url;});
  /* wet black strands, four locks side by side */
  function strands(){const c=document.createElement('canvas');c.width=512;c.height=512;const g=c.getContext('2d');let s=9;const R=()=>{s=(s*16807)%2147483647;return s/2147483647;};
    for(let q=0;q<4;q++){for(let i=0;i<150;i++){const n=(R()+R()+R())/3,x=q*128+8+n*112,cl=(Math.floor(R()*5)+.5)/5*96+16+q*128,len=512*(0.5+R()*0.5)*(1-Math.abs(n-.5)*.5),b=18+Math.pow(R(),1.7)*237|0;
        g.strokeStyle='rgba('+b+','+b+','+b+','+(0.65+R()*0.35)+')';g.lineWidth=0.8+R()*1.5;g.beginPath();g.moveTo(x,0);const w=R()*6.28,a=R()*4;
        for(let y=0;y<=len;y+=16){const t=y/512;g.lineTo(x+(cl-x)*t*t*0.75+Math.sin(t*7+w)*a*t,y);}g.stroke();}}
    /* keep the colour under the gaps, so the edges do not go pale */
    const d=g.getImageData(0,0,512,512),p=d.data;for(let i=0;i<p.length;i+=4)if(p[i+3]<8){p[i]=p[i+1]=p[i+2]=90;p[i+3]=1;}g.putImageData(d,0,0);
    const t=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=opt.aniso||4;return t;}
  const VERT=s=>s.replace('#include <common>','#include <common>\nvarying vec3 vBd,vBn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBd=position;vBn=normal;')
    .replace('#include <color_vertex>','#include <color_vertex>\n#ifdef USE_COLOR\nvColor*=vColor;\n#endif');
  const RIM=k=>'#include <emissivemap_fragment>\n{float fr=1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);totalEmissiveRadiance+=uRim*'+k.toFixed(3)+'*(0.02+pow(fr,3.0));}';
  const SKIN='varying vec3 vBd,vBn;uniform vec3 uRim;uniform sampler2D tSkin;vec4 gSk;vec3 gSn;\n'+
    'void hmSkin(){vec3 w=pow(abs(normalize(vBn)),vec3(4.0));w/=w.x+w.y+w.z;vec3 p=vBd*3.4;vec3 a=texture2D(tSkin,p.zy).xyz,b=texture2D(tSkin,p.xz).xyz,c=texture2D(tSkin,p.xy).xyz;'+
    'gSk.w=a.z*w.x+b.z*w.y+c.z*w.z;a=a*2.0-1.0;b=b*2.0-1.0;c=c*2.0-1.0;gSn=vec3(0.0,a.y,a.x)*w.x+vec3(b.x,0.0,b.y)*w.y+vec3(c.x,c.y,0.0)*w.z;}\n'+
    /* the bump is known on the body at rest: carry it over to the body as it stands now */
    'vec3 hmBump(vec3 n,vec3 vp,float k){vec3 d1=dFdx(vBd),d2=dFdy(vBd),p1=dFdx(-vp),p2=dFdy(-vp);float a=dot(d1,d1),b=dot(d1,d2),c=dot(d2,d2),e=dot(gSn,d1),f=dot(gSn,d2),q=a*c-b*b;'+
    'if(q<1e-20)return n;vec3 t=(p1*(e*c-f*b)+p2*(f*a-e*b))/q;return normalize(n+k*t);}\n';
  function skinMat(face){const m=new THREE.MeshStandardMaterial({vertexColors:true,color:0xa8a8a8,roughness:0.55,metalness:0});
    m.onBeforeCompile=face?sh=>{sh.uniforms.uRim=opt.rim;sh.uniforms.tSkin={value:H.tSkin};sh.uniforms.tFace=H.uFace;sh.uniforms.uFaceK=H.uFaceK;sh.vertexShader=VERT(sh.vertexShader);
      sh.fragmentShader='#define HM_FACE\nuniform sampler2D tFace;uniform float uFaceK;\n'+SKIN+FRAG(sh.fragmentShader);}
      :sh=>{sh.uniforms.uRim=opt.rim;sh.uniforms.tSkin={value:H.tSkin};sh.vertexShader=VERT(sh.vertexShader);sh.fragmentShader=SKIN+FRAG(sh.fragmentShader);};
    return m;}
  const FRAG=s=>s.replace('#include <color_fragment>','#include <color_fragment>\nhmSkin();diffuseColor.rgb*=0.45+1.1*gSk.w;float hmF=0.0;\n#ifdef HM_FACE\n{vec2 q=vec2((vBd.x/0.00024+655.0)/1280.0,(153.0-(vBd.y-2.135)/0.00024)/720.0);vec2 e=(q*vec2(1280.0,720.0)-vec2(655.0,345.0))/vec2(1.0,1.42);'+
      'hmF=uFaceK*(1.0-smoothstep(215.0,345.0,length(e)))*smoothstep(0.12,0.5,normalize(vBn).z)*smoothstep(0.0,0.03,vBd.z)*smoothstep(0.01,0.13,q.y);vec3 f=texture2D(tFace,q).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,f*1.25,hmF*0.9);}\n#endif\n')
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughness+(gSk.w-0.5)*0.35-(1.0-clamp(vColor.r*6.0,0.0,1.0))*0.25,0.2,1.0);')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=hmBump(normal,vViewPosition,0.55*(1.0-hmF*0.6));').replace('#include <emissivemap_fragment>',RIM(0.10));
  function plain(o,k){const m=new THREE.MeshStandardMaterial(o);
    m.onBeforeCompile=sh=>{sh.uniforms.uRim=opt.rim;sh.vertexShader=VERT(sh.vertexShader);sh.fragmentShader='uniform vec3 uRim;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',RIM(k));};
    m.customProgramCacheKey=()=>'hunter'+k;return m;}
  H.load=async function(){
    const[r1,r2]=await Promise.all([fetch(base+'hunter.json'),fetch(base+'hunter.bin')]);if(!r1.ok||!r2.ok)throw new Error('no hunter');
    man=await r1.json();const b=await r2.arrayBuffer();
    const[sk,cl,li]=await Promise.all([image(base+'h_skin.webp'),image(base+'h_cloth.webp',true),image(base+'h_linen.webp')]);
    H.tSkin=sk;H.uFace={value:null};H.uFaceK={value:0};
    const im=opt.face,put=()=>{const t=new THREE.Texture(im);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;H.uFace.value=t;H.uFaceK.value=1;};
    H.uFace.value=sk;if(im&&im.complete&&im.naturalWidth)put();else if(im)im.addEventListener('load',put,{once:true});
    geo={};for(const k in man.parts){const p=man.parts[k],G=new THREE.BufferGeometry(),a=new Uint16Array(b,p.p,p.n*4),pos=new Float32Array(p.n*3);
      for(let i=0;i<p.n;i++)for(let c=0;c<3;c++)pos[i*3+c]=a[i*4+c]/65535*man.sz[c]+man.lo[c];
      G.setAttribute('position',new THREE.BufferAttribute(pos,3));
      G.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(b,p.nr,p.n*4),4),3,0,true));
      G.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(b,p.uv,p.n*2),2,true));
      G.setAttribute('color',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(b,p.c,p.n*4),4),3,0,true));
      G.setAttribute('skinWeight',new THREE.BufferAttribute(new Uint8Array(b,p.w,p.n*4),4,true));G.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(b,p.b,p.n*4),4));
      G.setIndex(new THREE.BufferAttribute(p.n>65535?new Uint32Array(b,p.ix,p.i):new Uint16Array(b,p.ix,p.i),1));geo[k]=G;}
    const D=THREE.DoubleSide,V2=(x,y)=>new THREE.Vector2(x,y===undefined?x:y);
    mat={skin:skinMat(false),face:skinMat(true),bone:plain({vertexColors:true,roughness:0.28},0.05),
      cloth:plain({vertexColors:true,color:0x67635b,map:cl,normalMap:li,normalScale:V2(1.1),roughness:0.93,alphaTest:0.5,side:D},0.10),
      hair:plain({vertexColors:true,map:strands(),color:0x1d1814,roughness:0.5,alphaTest:0.34,side:D},0.02)};
    mat.veil=mat.hair;H.ready=true;H.list.forEach(hang);H.list=[];};
  const SPH=new THREE.Sphere(new THREE.Vector3(0,1.1,0),1.9);
  function hang(mon){
    const old=[];mon.g.traverse(o=>{if(o.isMesh)old.push(o);});old.forEach(o=>{o.visible=false;});
    const hb=new THREE.Group();hb.position.set(0,0.46,-0.02);mon.chestG.add(hb);
    /* measure the joints as they were when the body was cast: standing straight, mouth open */
    const A=mon.arms,L=mon.legs,B=[mon.hips,mon.spine,mon.chestG,mon.neckG,mon.headG,mon.jaw,L[0].th,L[0].kn,L[0].an,L[1].th,L[1].kn,L[1].an,A[0].sh,A[0].el,A[0].wr,A[1].sh,A[1].el,A[1].wr,hb];
    const keep=B.map(o=>[o.position.clone(),o.quaternion.clone(),o.scale.clone()]);
    B.forEach(o=>{o.quaternion.identity();o.scale.set(1,1,1);});mon.hips.position.set(0,1.12,0);mon.jaw.rotation.x=0.55;
    const inv=B.map(o=>{const m=new THREE.Matrix4();for(let p=o;p!==mon.g;p=p.parent){p.updateMatrix();m.premultiply(p.matrix);}return m.invert();});
    B.forEach((o,i)=>{o.position.copy(keep[i][0]);o.quaternion.copy(keep[i][1]);o.scale.copy(keep[i][2]);});
    const sk=new THREE.Skeleton(B,inv),I=new THREE.Matrix4();mon.body={};
    for(const k in geo){const m=new THREE.SkinnedMesh(geo[k],mat[k]);m.bind(sk,I);m.boundingSphere=SPH;m.castShadow=k!=='bone';m.receiveShadow=k!=='hair'&&k!=='veil';mon.g.add(m);mon.body[k]=m;}
    mon.hair=hb;mon.real=true;if(mon.onBody)mon.onBody();}
  /* the same body as something that is not quite there: cold, pale, and it comes and goes like smoke */
  function ghostly(m,name){const g=m.clone(),old=m.onBeforeCompile,key=m.customProgramCacheKey;
    g.color.multiply(new THREE.Color(name==='hair'||name==='veil'?0xffffff:name==='face'?0x8f9aa8:0xb8c8dc));if(name==='skin'||name==='face')g.roughness=0.82;
    g.onBeforeCompile=(sh,r)=>{(m._hmOBC||old).call(g,sh,r);sh.uniforms.uSm=H.uSm;sh.uniforms.uSt=H.uSt;sh.uniforms.uGl=H.uGl;
      sh.fragmentShader='uniform float uSm,uSt,uGl;\n'+(/varying vec3 vBd/.test(sh.fragmentShader)?'':'varying vec3 vBd,vBn;\n')+
        'float hmH(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat hmN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(hmH(i),hmH(i+vec3(1,0,0)),f.x),mix(hmH(i+vec3(0,1,0)),hmH(i+vec3(1,1,0)),f.x),f.y),mix(mix(hmH(i+vec3(0,0,1)),hmH(i+vec3(1,0,1)),f.x),mix(hmH(i+vec3(0,1,1)),hmH(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+
        sh.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nfloat smN=hmN(vBd*vec3(17.0,3.5,17.0)+vec3(0.0,-uSt*0.6,0.0))*0.55+hmN(vBd*vec3(60.0,14.0,60.0)+uSt*0.4)*0.25+hmH(vec3(gl_FragCoord.xy*0.37,fract(uSt)*9.0))*0.20;float smK=uSm*1.25-0.12-0.55*(1.0-smoothstep(0.0,0.95,vBd.y));if(smN>smK)discard;')
        .replace('#include <opaque_fragment>','outgoingLight+=vec3(0.10,0.15,0.22)*uSm*uGl*('+(name==='hair'||name==='veil'?'0.006':'0.012+0.11*pow(1.0-saturate(dot(normal,normalize(vViewPosition))),2.5)')+'+0.02*smoothstep(0.10,0.0,smK-smN));\n#include <opaque_fragment>');};
    g.customProgramCacheKey=()=>'ghost'+name;return g;}
  H.uSm={value:1};H.uGl={value:1};H.uSt={value:0};
  H.ghost=function(mon){const go=()=>{if(!gmat){gmat={};for(const k in mat)gmat[k]=ghostly(mat[k],k);}for(const k in mon.body){mon.body[k].material=gmat[k];mon.body[k].castShadow=false;}mon.spirit=true;};
    if(mon.body)go();else mon.onBody=go;return mon;};
  H.put=function(mon){if(H.ready)hang(mon);else H.list.push(mon);return mon;};
  return H;}
