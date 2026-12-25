/* =====================================================================
   HOLLOWMERE V3 — THE FURNITURE
   Antiques modelled from life (Poly Haven, CC0), cut down to a few thousand triangles each and packed as
   small binary meshes plus webp textures in assets/m. index.html says where a piece stands; this file fetches
   it after the title is up. If a piece does not come, the plain one drawn in code takes its place.
   ===================================================================== */
export default function makeProps(THREE,opt){
  const P={q:[],roots:[],lib:new Map(),left:0,done:false},base='assets/m/';
  const TINT={ArmChair_01:0xa8967e,GothicBed_01:0xb0a596,wheelchair_01:0x7d7466,wooden_bookshelf_worn:0x6d5642,antique_ceramic_vase_01:0xa9a08c,horse_statue_01:0x9d958a,
    marble_bust_01:0xc0b8aa,fancy_picture_frame_01:0x9a8a74,fancy_picture_frame_02:0xa08c6c,jug_01:0xa89c88,vintage_suitcase:0xa09078,gothic_statue:0xb0aaa0};
  /* stand piece `name` in `par`; fb() draws the plain one instead */
  P.put=function(par,name,x,y,z,ry,s,o){o=o||{};const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry||0;
    if(Array.isArray(s))g.scale.set(s[0],s[1],s[2]);else g.scale.setScalar(s||1);par.add(g);P.q.push({g,name,o});return g;};
  const image=(url,srgb,max)=>new Promise((ok,no)=>{const im=new Image();im.decoding='async';im.onload=()=>{let src=im;
      if(max&&im.width>max){src=document.createElement('canvas');src.width=src.height=max;src.getContext('2d').drawImage(im,0,0,max,max);}
      const t=new THREE.Texture(src);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=opt.aniso||4;t.needsUpdate=true;ok(t);};
    im.onerror=()=>no(new Error('missing '+url));im.src=url;});
  const texs=new Map(),tex=(f,srgb)=>{if(!f)return Promise.resolve(null);if(!texs.has(f))texs.set(f,image(base+f,srgb,opt.max));return texs.get(f);};
  async function piece(name,m){
    const r=await fetch(base+name+'.bin');if(!r.ok)throw new Error('missing '+name);const b=await r.arrayBuffer(),out=[];
    for(const p of m.parts){const G=new THREE.BufferGeometry(),a=new Uint16Array(b,p.p,p.n*4),n=new Int8Array(b,p.nr,p.n*4),u=new Uint16Array(b,p.uv,p.n*2);
      const pos=new Float32Array(p.n*3),nor=new Int8Array(p.n*4),uv=new Float32Array(p.n*2),cv=/canvas/.test(p.mat||'');nor.set(n);
      for(let i=0;i<p.n;i++){for(let c=0;c<3;c++)pos[i*3+c]=a[i*4+c]/65535*m.sz[c]+m.lo[c];uv[i*2]=u[i*2]/65535*p.u[1]+p.u[0];uv[i*2+1]=u[i*2+1]/65535*p.u[3]+p.u[2];}
      if(cv){let x0=9,x1=-9,y0=9,y1=-9;for(let i=0;i<p.n;i++){x0=Math.min(x0,pos[i*3]);x1=Math.max(x1,pos[i*3]);y0=Math.min(y0,pos[i*3+1]);y1=Math.max(y1,pos[i*3+1]);}
        G.userData.pic=new Float32Array(p.n*2);for(let i=0;i<p.n;i++){G.userData.pic[i*2]=(pos[i*3]-x0)/(x1-x0);G.userData.pic[i*2+1]=1-(pos[i*3+1]-y0)/(y1-y0);}}
      G.setAttribute('position',new THREE.BufferAttribute(pos,3));G.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      G.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor,4),3,0,true));
      G.setIndex(new THREE.BufferAttribute(p.n>65535?new Uint32Array(b,p.ix,p.i):new Uint16Array(b,p.ix,p.i),1));
      const[c,nm,ar]=await Promise.all([tex(p.c,true),tex(p.nm),tex(p.a)]);
      const M=new THREE.MeshStandardMaterial({map:c,normalMap:nm,roughnessMap:ar,metalnessMap:ar,aoMap:ar,roughness:1,metalness:ar?1:0,color:TINT[name]||0xffffff});
      if(p.al){M.transparent=true;M.depthWrite=false;M.opacity=0.35;M.roughness=0.2;}
      if(!p.c&&p.col)M.color.setRGB(p.col[0],p.col[1],p.col[2]);
      out.push({G,M,canvas:cv,glass:!!p.al});}
    return out;}
  function build(it,parts){const o=it.o;
    for(const p of parts){let G=p.G,M=p.M;
      if(o.paint!=null&&p.canvas){G=G.clone();G.setAttribute('uv',new THREE.BufferAttribute(p.G.userData.pic,2));M=P.paint[o.paint]||M;}
      if(o.tint){const k='t'+o.tint;M=p[k]||(p[k]=Object.assign(p.M.clone(),{color:new THREE.Color(o.tint)}));}
      const m=new THREE.Mesh(G,M);m.castShadow=!p.glass&&o.cast!==false;m.receiveShadow=true;it.g.add(m);}
    if(o.done)o.done(it.g);}
  P.paint=[];
  P.load=async function(){
    let man;try{const r=await fetch(base+'models.json');if(!r.ok)throw new Error('no list');man=await r.json();}catch(e){console.warn('furniture drawn plain:',e.message);P.q.forEach(it=>{if(it.o.fb)it.o.fb();});P.q=[];P.done=true;return;}
    await Promise.all([0,1,2].map(i=>image(base+'paint'+i+'.webp',true).then(t=>{P.paint[i]=new THREE.MeshStandardMaterial({map:t,roughness:0.42,metalness:0});}).catch(()=>{})));
    const by=new Map();P.q.forEach(it=>{if(!by.has(it.name))by.set(it.name,[]);by.get(it.name).push(it);});P.q=[];P.left=by.size;
    const names=[...by.keys()];let k=0;
    const one=async()=>{while(k<names.length){const n=names[k++];try{const parts=await piece(n,man[n]);
          for(const p of parts)for(const t of[p.M.map,p.M.normalMap,p.M.roughnessMap])if(t&&!t._up){t._up=true;opt.renderer.initTexture(t);await new Promise(r=>setTimeout(r,8));}
          by.get(n).forEach(it=>{build(it,parts);P.roots.push(it.g);});}
        catch(e){console.warn('piece drawn plain:',n,e.message);by.get(n).forEach(it=>{if(it.o.fb)it.o.fb();});}P.left--;}};
    await Promise.all([one(),one(),one(),one()]);P.done=true;console.log('Hollowmere: furniture in, '+P.roots.length+' pieces');};
  /* pieces far away or on other floors are not drawn */
  const v=new THREE.Vector3();
  P.cull=function(x,y,z,FH){for(const g of P.roots){if(!g._w){g.updateWorldMatrix(true,false);g._w=new THREE.Vector3().setFromMatrixPosition(g.matrixWorld);}
      v.copy(g._w);g.visible=Math.abs(v.y-y)<FH*1.35&&(v.x-x)*(v.x-x)+(v.z-z)*(v.z-z)<30*30;}};
  return P;}
