/* =====================================================================
   HOLLOWMERE V3 — THE LOOK
   Light, air and camera. index.html builds the house; this file makes it look lit.

   LIGHT VOLUME   every candle, every window and what bounces off the walls, worked out once for tonight's
                  house and kept in small 3D textures. Each standard material reads it, so a room is lit by
                  all its flames and by the next room's doorway, at the price of three texture reads.
   MOONLIGHT      the beams that fall through the window panes, found per pixel from the house's plan.
   CAMERA         contact shadows, lit air (torch, flames, moon), a wide bloom, an eye that adapts and a
                  film-like tone curve.

   Tone curve: AgX by Troy Sobotka, in the short form published by Benjamin Wrensch (MIT). See CREDITS.md.
   ===================================================================== */
export default function makeLook(THREE){
const V3=THREE.Vector3,V2=THREE.Vector2;
const NYF=8;                      /* light volume: slices per floor */
const black3=()=>{const t=new THREE.Data3DTexture(new Uint8Array(4),1,1,1);t.needsUpdate=true;return t;};
const black2=()=>{const t=new THREE.DataTexture(new Uint8Array(4),1,1);t.needsUpdate=true;return t;};
const U={
  uGI0:{value:black3()},uGI1:{value:black3()},uGI2:{value:black3()},
  uGIs:{value:new THREE.Vector4(1,1,1,0)},          /* W*CS, D*CS, floor height, volume ready */
  uPlan:{value:black2()},uPlanS:{value:new THREE.Vector4(1,1,1,2.2)},   /* W, D, NF, CS */
  uMoonD:{value:new V3(-0.44,0.56,0.70).normalize()},uMoonC:{value:new V3(0.05,0.065,0.1)},
  uCand:{value:1},uDead0:{value:new THREE.Vector4(0,-99,0,0)},uDead1:{value:new THREE.Vector4(0,-99,0,0)},uWin:{value:new V3(0.35,0.45,0.7)},uAmb:{value:new V3(0.010,0.013,0.019)},
  uTm:{value:0},uSpecK:{value:1}};

/* ---------- what every surface asks of the light ---------- */
const GLSL_VOL=`
precision highp sampler3D;
uniform sampler3D uGI0,uGI1,uGI2;uniform vec4 uGIs,uPlanS;uniform sampler2D uPlan;
uniform vec3 uMoonD,uMoonC,uWin,uAmb;uniform float uCand,uTm,uSpecK;
vec3 hmUV(vec3 p){float f=clamp(floor(p.y/uGIs.z+0.0005),0.0,uPlanS.z-1.0);
  float y=clamp((p.y-f*uGIs.z)/5.2*${NYF}.0,0.5,${NYF}.0-0.5);
  return vec3(p.x/uGIs.x,(f*${NYF}.0+y)/(${NYF}.0*uPlanS.z),p.z/uGIs.y);}
/* flames fail where the dead stand */
uniform vec4 uDead0,uDead1;
float hmDead(vec3 p){vec3 a=p-uDead0.xyz,b=p-uDead1.xyz;a.y*=1.6;b.y*=1.6;return (1.0-uDead0.w*(1.0-smoothstep(2.5,9.5,length(a))))*(1.0-uDead1.w*(1.0-smoothstep(2.5,9.5,length(b))));}
float hmFlick(vec3 p){float k=floor(p.x*0.16)+floor(p.z*0.16)*7.0+floor(p.y*0.18)*13.0;
  return 0.93+0.05*sin(uTm*9.7+k)+0.03*sin(uTm*23.0+k*2.1)+0.025*sin(uTm*4.1+k*3.7);}
/* the plan: r = wall, g = window in this outside wall cell, b = attic window */
vec4 hmPlan(float f,vec2 c){return texture2D(uPlan,vec2((c.x+0.5)/uPlanS.x,(f*uPlanS.y+c.y+0.5)/(uPlanS.y*uPlanS.z)));}
/* how much of the moon's disc a point sees through the panes */
float hmMoon(vec3 p){
  vec3 L=uMoonD;float cs=uPlanS.w,f=floor(p.y/uGIs.z+0.0005);if(f<0.5)return 0.0;
  float tx=(cs-p.x)/L.x,tz=((uPlanS.y-1.0)*cs-p.z)/L.z;          /* L.x<0, L.z>0: west and south walls */
  bool west=tx<tz;float t=west?tx:tz;if(t<0.0||t>16.0)return 0.0;
  vec3 h=p+L*t;float ly=h.y-f*uGIs.z;if(ly>3.5)return 0.0;
  vec2 cell=west?vec2(0.0,floor(h.z/cs)):vec2(floor(h.x/cs),uPlanS.y-1.0);
  vec4 w=hmPlan(f,cell);if(w.g<0.5)return 0.0;bool at=w.b>0.5;
  float along=(west?h.z:h.x)-(((west?cell.y:cell.x)+0.5)*cs);
  vec2 half2=at?vec2(0.4):vec2(0.575,1.05);vec2 q=vec2(along,ly-(at?1.7:2.35));
  float pen=0.012+t*0.012;vec2 e=smoothstep(half2+pen,half2-pen,abs(q));float v=e.x*e.y;if(v<=0.0)return 0.0;
  /* glazing bars: one upright, three across */
  float bx=smoothstep(0.018-pen*0.5,0.018+pen,abs(q.x));
  float ry=(q.y/half2.y*0.5+0.5)*4.0,by=smoothstep(0.018-pen*0.5,0.018+pen,abs(fract(ry+0.5)-0.5)*half2.y*0.5);
  v*=bx*mix(1.0,by,step(0.4,ry)*step(ry,3.6));
  /* walls in between */
  for(int i=1;i<6;i++){vec3 s=p+L*(t*(float(i)-0.4)/6.0);if(hmPlan(f,floor(s.xz/cs)).r>0.5)return 0.0;}
  return v;}
`;
const GLSL_SURF=`
#if defined( RE_IndirectDiffuse )
{ vec3 hW=(vec4(-vViewPosition,0.0)*viewMatrix).xyz+cameraPosition;
  vec3 hN=inverseTransformDirection(geometryNormal,viewMatrix),hV=inverseTransformDirection(geometryViewDir,viewMatrix);
  if(uGIs.w>0.5){
    vec3 hu=hmUV(hW+hN*0.22);vec4 g0=texture(uGI0,hu);vec3 d1=texture(uGI1,hu).xyz*2.0-1.0,d2=texture(uGI2,hu).xyz*2.0-1.0;
    float m1=min(length(d1),0.96),m2=min(length(d2),0.96);vec3 n1=d1/max(m1,1e-3),n2=d2/max(m2,1e-3);
    vec3 fl=hmFlick(hW)*hmDead(hW)*uCand*vec3(0.92,1.0,1.12);
    float p1=1.0+2.0*m1,a1=(1.0-m1)/(1.0+m1),q1=0.5+0.5*dot(n1,hN);
    float p2=1.0+2.0*m2,a2=(1.0-m2)/(1.0+m2),q2=0.5+0.5*dot(n2,hN);
    vec3 e1=g0.rgb*fl,e2=uWin*g0.a;
    vec3 E=e1*(a1+(1.0-a1)*(p1+1.0)*pow(q1,p1))+e2*(a2+(1.0-a2)*(p2+1.0)*pow(q2,p2));
    irradiance+=E+uAmb*(0.75+0.25*hN.y);
    #if defined( RE_IndirectSpecular )
    vec3 all=e1+e2+uAmb;
    radiance*=all*3.2;iblIrradiance=vec3(0.0);
    /* the strongest direction the light comes from, as a soft highlight */
    PhysicalMaterial hm=material;hm.roughness=max(material.roughness,0.28);
    vec3 l1=normalize((viewMatrix*vec4(n1,0.0)).xyz),l2=normalize((viewMatrix*vec4(n2,0.0)).xyz);
    reflectedLight.directSpecular+=uSpecK*(e1*4.0*m1*m1*saturate(dot(geometryNormal,l1))*BRDF_GGX(l1,geometryViewDir,geometryNormal,hm)
      +e2*4.0*m2*m2*saturate(dot(geometryNormal,l2))*BRDF_GGX(l2,geometryViewDir,geometryNormal,hm));
    #endif
    #ifdef HM_MOON
    float mn=dot(hN,uMoonD);
    if(mn>0.0){float mv=hmMoon(hW+hN*0.01);if(mv>0.0){IncidentLight ml;ml.color=uMoonC*mv;ml.direction=normalize((viewMatrix*vec4(uMoonD,0.0)).xyz);ml.visible=true;
      RE_Direct(ml,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}}
    #endif
  }else{irradiance+=uAmb*4.0;}
}
#endif
`;
const LOOK={U,GLSL_VOL,moon:true,air:{dens:0.0048,mist:0.021,beam:0.015,expo:0.72}};
/* every MeshStandardMaterial made after this reads the light volume, whatever its own shader patch does */
LOOK.patch=function(){
  const P=THREE.MeshStandardMaterial.prototype;
  Object.defineProperty(P,'onBeforeCompile',{configurable:true,
    get(){const user=this._hmOBC,self=this;return function(sh,r){if(user)user.call(self,sh,r);
      Object.assign(sh.uniforms,U);
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+(LOOK.moon?'#define HM_MOON\n':'')+GLSL_VOL)
        .replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n'+GLSL_SURF);};},
    set(f){this._hmOBC=f;}});
  P.customProgramCacheKey=function(){return (this._hmOBC?this._hmOBC.toString():'std')+(LOOK.moon?'m':'');};};

/* ---------- baking the light volume (runs in a worker) ---------- */
function bakeWorker(P){
  const {W,D,NF,CS,FH,NYF}=P,LX=W*CS,LZ=D*CS;
  const cell=P.cell;           /* per floor cell: 1 wall, 2 doorway (solid above the lintel), 4 no floor slab above */
  const solid=(x,y,z)=>{if(x<0||z<0||x>=LX||z>=LZ||y<0||y>=NF*FH)return true;
    const f=(y/FH)|0,ly=y-f*FH,c=cell[(f*D+((z/CS)|0))*W+((x/CS)|0)];
    if(c&1)return true;if(ly>5.2)return !(c&4);if((c&2)&&ly>2.75)return true;return false;};
  const clear=(x0,y0,z0,x1,y1,z1)=>{const dx=x1-x0,dy=y1-y0,dz=z1-z0,l=Math.hypot(dx,dy,dz),n=Math.ceil(l/0.24);
    for(let i=1;i<n;i++){const t=i/n;if(solid(x0+dx*t,y0+dy*t,z0+dz*t))return false;}return true;};
  const grid=(sx,sy)=>{const nx=W*sx,nz=D*sx,ny=NF*sy,n=nx*ny*nz,g={nx,ny,nz,n,hx:CS/sx,hy:5.2/sy,sy,
      c:new Float32Array(n*3),w:new Float32Array(n),d1:new Float32Array(n*3),d2:new Float32Array(n*3),open:new Uint8Array(n)};
    g.pos=i=>{const x=i%nx,y=((i/nx)|0)%ny,z=(i/(nx*ny))|0;return[(x+.5)*g.hx,((y/sy)|0)*FH+((y%sy)+.5)*g.hy,(z+.5)*g.hx];};
    for(let i=0;i<n;i++){const p=g.pos(i);g.open[i]=solid(p[0],p[1],p[2])?0:1;}
    g.at=(x,y,z)=>{const f=Math.min(NF-1,(y/FH)|0),yy=Math.min(sy-1,Math.max(0,((y-f*FH)/g.hy)|0));
      return (((z/g.hx)|0)*ny+f*sy+yy)*nx+((x/g.hx)|0);};return g;};
  function direct(g){
    for(const L of P.lights){const R=L.r,[lr,lg,lb]=L.col,lum=lr*.3+lg*.59+lb*.11;
      const x0=Math.max(0,((L.x-R)/g.hx)|0),x1=Math.min(g.nx-1,((L.x+R)/g.hx)|0),z0=Math.max(0,((L.z-R)/g.hx)|0),z1=Math.min(g.nz-1,((L.z+R)/g.hx)|0);
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)for(let y=0;y<g.ny;y++){const i=(z*g.ny+y)*g.nx+x;if(!g.open[i])continue;
        const p=g.pos(i),dx=L.x-p[0],dy=L.y-p[1],dz=L.z-p[2],d2=dx*dx+dy*dy+dz*dz;if(d2>R*R)continue;
        if(!clear(L.x,L.y,L.z,p[0],p[1],p[2]))continue;
        const d=Math.sqrt(d2)||1,w=1-Math.pow(d/R,4),e=0.25*w*w/(d2+0.18);
        g.c[i*3]+=lr*e;g.c[i*3+1]+=lg*e;g.c[i*3+2]+=lb*e;const s=lum*e/d;g.d1[i*3]+=dx*s;g.d1[i*3+1]+=dy*s;g.d1[i*3+2]+=dz*s;}}
    for(const w of P.windows){const R=9.5;
      const x0=Math.max(0,((w.x-R)/g.hx)|0),x1=Math.min(g.nx-1,((w.x+R)/g.hx)|0),z0=Math.max(0,((w.z-R)/g.hx)|0),z1=Math.min(g.nz-1,((w.z+R)/g.hx)|0);
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)for(let y=0;y<g.ny;y++){const i=(z*g.ny+y)*g.nx+x;if(!g.open[i])continue;
        const p=g.pos(i),dx=w.x-p[0],dy=w.y-p[1],dz=w.z-p[2],d2=dx*dx+dy*dy+dz*dz;if(d2>R*R)continue;const d=Math.sqrt(d2)||1;
        const c=-(dx*w.nx+dz*w.nz)/d;if(c<=0)continue;if(!clear(w.x+w.nx*.1,w.y,w.z+w.nz*.1,p[0],p[1],p[2]))continue;
        const f=1-Math.pow(d/R,4),e=0.25*w.a*c*f*f/(d2+0.6);g.w[i]+=e;const s=e/d;g.d2[i*3]+=dx*s;g.d2[i*3+1]+=dy*s;g.d2[i*3+2]+=dz*s;}}}
  const fine=grid(4,NYF),co=grid(2,4);direct(fine);direct(co);
  /* bounces: from every open spot, look around and gather what the surfaces there send back */
  const RN=44,rays=[];for(let i=0;i<RN;i++){const y=1-(i+.5)/RN*2,r=Math.sqrt(1-y*y),a=i*2.399963;rays.push([Math.cos(a)*r,y,Math.sin(a)*r]);}
  const alb=P.albedo;let src=co;
  for(let b=0;b<2;b++){const dst=grid(2,4);
    for(let i=0;i<dst.n;i++){if(!dst.open[i])continue;const p=dst.pos(i);
      for(const r of rays){let x=p[0],y=p[1],z=p[2],k=0,px=x,py=y,pz=z,hit=false;
        for(;k<34;k++){px=x;py=y;pz=z;x+=r[0]*0.4;y+=r[1]*0.4;z+=r[2]*0.4;if(solid(x,y,z)){hit=true;break;}}
        if(!hit)continue;const j=src.at(px,py,pz);if(j<0||j>=src.n||!src.open[j])continue;
        const f=Math.min(NF-1,(py/FH)|0),ly=py-f*FH,sf=f===0?0:f===NF-1?3:f===1?1:2;
        const A=alb[sf][ly>4.7?2:(ly<0.5?1:0)];
        let nx=0,ny=0,nz=0;if(solid(x,py,pz))nx=-Math.sign(r[0]);else if(solid(px,py,z))nz=-Math.sign(r[2]);else ny=-Math.sign(r[1]);
        const lu=src.c[j*3]*.3+src.c[j*3+1]*.59+src.c[j*3+2]*.11,c1=lu>1e-7?Math.max(0,1+(src.d1[j*3]*nx+src.d1[j*3+1]*ny+src.d1[j*3+2]*nz)/lu*1.6):0;
        const wv=src.w[j],c2=wv>1e-7?Math.max(0,1+(src.d2[j*3]*nx+src.d2[j*3+1]*ny+src.d2[j*3+2]*nz)/wv*1.6):0;
        const m=1.25/RN,cr=src.c[j*3]*c1*A[0]*m,cg=src.c[j*3+1]*c1*A[1]*m,cb=src.c[j*3+2]*c1*A[2]*m,l=cr*.3+cg*.59+cb*.11,wa=wv*c2*A[1]*m;
        dst.c[i*3]+=cr;dst.c[i*3+1]+=cg;dst.c[i*3+2]+=cb;dst.d1[i*3]+=r[0]*l;dst.d1[i*3+1]+=r[1]*l;dst.d1[i*3+2]+=r[2]*l;
        dst.w[i]+=wa;dst.d2[i*3]+=r[0]*wa;dst.d2[i*3+1]+=r[1]*wa;dst.d2[i*3+2]+=r[2]*wa;}}
    /* add to the fine grid, blending between the coarse cells that are open */
    for(let i=0;i<fine.n;i++){if(!fine.open[i])continue;const p=fine.pos(i),f=Math.min(NF-1,(p[1]/FH)|0);
      const gx=p[0]/dst.hx-.5,gz=p[2]/dst.hx-.5,gy=Math.max(0,Math.min(dst.sy-1,(p[1]-f*FH)/dst.hy-.5)),xi=Math.floor(gx),zi=Math.floor(gz),yi=Math.min(dst.sy-2,gy|0);
      let ws=0;const S=[0,0,0,0,0,0,0,0,0,0];
      for(let q=0;q<8;q++){const ox=q&1,oy=(q>>1)&1,oz=q>>2,X=xi+ox,Z=zi+oz;if(X<0||Z<0||X>=dst.nx||Z>=dst.nz)continue;
        const j=(Z*dst.ny+f*dst.sy+yi+oy)*dst.nx+X;if(!dst.open[j])continue;
        const wt=(ox?gx-xi:1-gx+xi)*(oz?gz-zi:1-gz+zi)*(oy?gy-yi:1-gy+yi);if(wt<=0)continue;ws+=wt;
        for(let c=0;c<3;c++){S[c]+=dst.c[j*3+c]*wt;S[3+c]+=dst.d1[j*3+c]*wt;S[6+c]+=dst.d2[j*3+c]*wt;}S[9]+=dst.w[j]*wt;}
      if(ws>0)for(let c=0;c<3;c++){fine.c[i*3+c]+=S[c]/ws;fine.d1[i*3+c]+=S[3+c]/ws;fine.d2[i*3+c]+=S[6+c]/ws;}
      if(ws>0)fine.w[i]+=S[9]/ws;}
    src=dst;}
  /* walls take the light of the air in front of them, so filtering never pulls darkness out of the stone */
  const nb=[1,-1,fine.nx*fine.ny,-fine.nx*fine.ny,fine.nx,-fine.nx];
  for(let pass=0;pass<2;pass++){const add=[];
    for(let i=0;i<fine.n;i++){if(fine.open[i])continue;let n=0;const S=[0,0,0,0,0,0,0,0,0,0];
      for(let q=0;q<6;q++){const j=i+nb[q];if(j<0||j>=fine.n||!fine.open[j])continue;if(q>3&&(((j/fine.nx)|0)%fine.ny/NYF|0)!==(((i/fine.nx)|0)%fine.ny/NYF|0))continue;
        n++;for(let c=0;c<3;c++){S[c]+=fine.c[j*3+c];S[3+c]+=fine.d1[j*3+c];S[6+c]+=fine.d2[j*3+c];}S[9]+=fine.w[j];}
      if(n)add.push([i,S.map(v=>v/n)]);}
    for(const[i,S]of add){fine.open[i]=1;for(let c=0;c<3;c++){fine.c[i*3+c]=S[c];fine.d1[i*3+c]=S[3+c];fine.d2[i*3+c]=S[6+c];}fine.w[i]=S[9];}}
  /* pack: half floats for the light, bytes for the directions */
  const fb=new Float32Array(1),ib=new Uint32Array(fb.buffer),half=v=>{fb[0]=v;const x=ib[0],e=(x>>>23)&255,m=x&0x7fffff;if(e<103)return 0;if(e>142)return 0x7bff;
    if(e<113)return ((m|0x800000)>>(126-e));return((e-112)<<10)|(m>>13);};
  const T0=new Uint16Array(fine.n*4),T1=new Uint8Array(fine.n*4),T2=new Uint8Array(fine.n*4);
  for(let i=0;i<fine.n;i++){for(let c=0;c<3;c++)T0[i*4+c]=half(fine.c[i*3+c]);T0[i*4+3]=half(fine.w[i]);
    const lu=(fine.c[i*3]*.3+fine.c[i*3+1]*.59+fine.c[i*3+2]*.11)||1,wv=fine.w[i]||1;
    for(let c=0;c<3;c++){T1[i*4+c]=127.5+127.5*Math.max(-1,Math.min(1,fine.d1[i*3+c]/lu));T2[i*4+c]=127.5+127.5*Math.max(-1,Math.min(1,fine.d2[i*3+c]/wv));}T1[i*4+3]=T2[i*4+3]=255;}
  return{T0,T1,T2,nx:fine.nx,ny:fine.ny,nz:fine.nz};}
/* H: {W,D,NF,CS,FH,cell,plan,lights,windows,albedo} */
LOOK.bake=function(H,onDone){
  U.uGIs.value.set(H.W*H.CS,H.D*H.CS,H.FH,0);U.uPlanS.value.set(H.W,H.D,H.NF,H.CS);
  const pt=new THREE.DataTexture(H.plan,H.W,H.D*H.NF);pt.needsUpdate=true;U.uPlan.value=pt;
  const P={W:H.W,D:H.D,NF:H.NF,CS:H.CS,FH:H.FH,NYF,cell:H.cell,lights:H.lights,windows:H.windows,albedo:H.albedo};
  const t0=Date.now(),fin=r=>{
    const mk=(d,type)=>{const t=new THREE.Data3DTexture(d,r.nx,r.ny,r.nz);t.format=THREE.RGBAFormat;t.type=type;t.magFilter=t.minFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t;};
    U.uGI0.value=mk(r.T0,THREE.HalfFloatType);U.uGI1.value=mk(r.T1,THREE.UnsignedByteType);U.uGI2.value=mk(r.T2,THREE.UnsignedByteType);
    U.uGIs.value.w=1;console.log('Hollowmere: light worked out in '+(Date.now()-t0)+' ms, '+H.lights.length+' flames, '+H.windows.length+' windows');if(onDone)onDone();};
  const here=()=>setTimeout(()=>{try{fin(bakeWorker(P));}catch(e){console.warn('light volume unavailable',e);}},30);
  try{const src='onmessage=e=>{const r=('+bakeWorker.toString()+')(e.data);postMessage(r,[r.T0.buffer,r.T1.buffer,r.T2.buffer]);};';
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'})),w=new Worker(url);let ok=false;
    w.onmessage=e=>{ok=true;w.terminate();URL.revokeObjectURL(url);fin(e.data);};w.onerror=e=>{e.preventDefault&&e.preventDefault();w.terminate();if(!ok)here();};w.postMessage(P);
  }catch(e){here();}};

/* ================= THE CAMERA ================= */
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const pass=(fs,un,def)=>new THREE.ShaderMaterial({toneMapped:false,depthTest:false,depthWrite:false,vertexShader:VS,fragmentShader:fs,uniforms:un,defines:def||{}});
const tv=()=>({value:null}),nv=v=>({value:v});
const HEAD=`precision highp float;varying vec2 vUv;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715))));}
uniform sampler2D tD;uniform vec4 uPj;   /* near, far, tan x, tan y */
float viewZ(vec2 uv){float d=texture2D(tD,uv).r;return uPj.x*uPj.y/(uPj.y-d*(uPj.y-uPj.x));}
vec3 viewP(vec2 uv){float z=viewZ(uv);return vec3((uv*2.0-1.0)*uPj.zw*z,-z);}
`;
LOOK.camera=function(renderer){
  const C={ok:false,rt:null},scn=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  tri.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2));
  const quad=new THREE.Mesh(tri,null);quad.frustumCulled=false;scn.add(quad);
  const draw=(m,t)=>{quad.material=m;renderer.setRenderTarget(t);renderer.render(scn,cam);};
  const pj=nv(new THREE.Vector4()),tD=tv(),frame=nv(0);
  /* contact shadows: how much of the sky above a point its neighbours hide (horizon based, half size) */
  const mAO=pass(HEAD+`uniform vec2 px;uniform float fr;
    void main(){vec3 p=viewP(vUv);if(-p.z>40.0){gl_FragColor=vec4(1.0,1.0,0.0,1.0);return;}
      vec3 r=viewP(vUv+vec2(px.x,0.0)),l=viewP(vUv-vec2(px.x,0.0)),t=viewP(vUv+vec2(0.0,px.y)),b=viewP(vUv-vec2(0.0,px.y));
      vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;vec3 n=normalize(cross(dx,dy));
      float a0=ign(gl_FragCoord.xy)*3.14159,j=ign(gl_FragCoord.yx+17.3);float occ=0.0;
      for(int d=0;d<DIRS;d++){float a=a0+float(d)*3.14159/float(DIRS);vec2 dir=vec2(cos(a),sin(a));
        for(int s=-1;s<=1;s+=2){float top=0.0;for(int k=0;k<STEPS;k++){float rr=(float(k)+0.35+0.65*j)/float(STEPS);rr*=rr;
          vec2 o=dir*float(s)*rr*RAD/(-p.z)/uPj.zw*0.5;vec3 q=viewP(vUv+o)-p;float L=length(q);
          float h=(dot(q,n)-0.012*(-p.z)*0.35-0.008)/max(L,1e-4);top=max(top,h*clamp(1.0-L*L/(RAD*RAD),0.0,1.0));}occ+=top;}}
      float ao=clamp(1.0-occ/float(DIRS*2)*1.25,0.0,1.0);gl_FragColor=vec4(ao,0.0,0.0,1.0);}`,
    {tD,uPj:pj,px:nv(new V2()),fr:frame},{DIRS:3,STEPS:5,RAD:'0.85'});
  /* lit air: march from the eye to the surface and add what the flames, the moon and the torch light up on the way */
  const mAir=pass(HEAD+`#include <packing>
    `+GLSL_VOL.replace('precision highp sampler3D;','precision highp sampler3D;\n')+`
    uniform mat4 camW,shM;uniform vec3 camP,fP,fD,fC;uniform float fr,dens,mist;uniform sampler2D shT;uniform float shOn;
    float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);vec4 h=vec4(0.0,57.0,113.0,170.0)+dot(i,vec3(1.0,57.0,113.0));
      vec4 a=fract(sin(h)*43758.5453),b=fract(sin(h+1.0)*43758.5453);vec4 m=mix(a,b,f.x);vec2 q=mix(m.xz,m.yw,f.y);return mix(q.x,q.y,f.z);}
    void main(){float z=viewZ(vUv);vec3 vd=vec3((vUv*2.0-1.0)*uPj.zw,-1.0);float k=length(vd);vec3 rd=(camW*vec4(vd/k,0.0)).xyz;
      float mx=min(z*k,24.0),j=fract(ign(gl_FragCoord.xy)+fr);vec3 sum=vec3(0.0);float T=1.0,prev=0.0;
      for(int i=0;i<STEPS;i++){float u=(float(i)+j)/float(STEPS),t=mx*(0.35*u+0.65*u*u),dt=t-prev;prev=t;vec3 p=camP+rd*t;
        float ly=p.y-floor(p.y/uGIs.z)*uGIs.z,cel=step(p.y,uGIs.z);
        float d=dens*(0.65+0.7*n3(p*0.9+vec3(uTm*0.05,uTm*0.02,-uTm*0.04)));
        d+=mist*cel*exp(-ly*2.6)*(0.3+1.4*n3(p*vec3(1.3,2.2,1.3)+vec3(uTm*0.07,0.0,uTm*0.05)));
        vec3 L=uAmb;if(uGIs.w>0.5){vec4 g=texture(uGI0,hmUV(p));L+=g.rgb*uCand*hmDead(p)*1.5+uWin*g.a*1.2;}
        #ifdef MOONAIR
        float mv=hmMoon(p);if(mv>0.0){float c=dot(rd,uMoonD);L+=uMoonC*mv*(0.5+1.4*pow(max(c,0.0),4.0));}
        #endif
        vec3 q=p-fP;float r=length(q),c=dot(q/r,fD);float cone=smoothstep(0.868,0.985,c);
        if(cone>0.0&&fC.r+fC.g>0.0){float s=1.0;if(shOn>0.5){vec4 sc=shM*vec4(p,1.0);vec3 su=sc.xyz/sc.w;
            if(su.x>0.0&&su.x<1.0&&su.y>0.0&&su.y<1.0)s=step(su.z-0.0015,unpackRGBAToDepth(texture2D(shT,su.xy)));}
          float ph=0.35+0.9*pow(max(dot(rd,-q/r)*-1.0,0.0),6.0);L+=fC*cone*s*ph/(r*r+0.7);}
        float a=1.0-exp(-d*dt);sum+=T*L*a;T*=1.0-a;}
      gl_FragColor=vec4(sum,T);}`,
    Object.assign({tD,uPj:pj,fr:frame,camW:nv(new THREE.Matrix4()),shM:nv(new THREE.Matrix4()),camP:nv(new V3()),fP:nv(new V3()),fD:nv(new V3(0,0,1)),fC:nv(new V3()),
      dens:nv(0.03),mist:nv(0.10),shT:tv(),shOn:nv(0)},U),{STEPS:14,MOONAIR:1});
  const mBlur=pass(HEAD+`uniform sampler2D t;uniform vec2 dir;void main(){float z0=viewZ(vUv);vec4 s=vec4(0.0);float w=0.0;
      for(int i=-3;i<=3;i++){vec2 uv=vUv+dir*float(i);float z=viewZ(uv),k=exp(-float(i*i)*0.16)*exp(-abs(z-z0)*8.0/(0.4+z0*0.25));s+=texture2D(t,uv)*k;w+=k;}
      gl_FragColor=s/w;}`,{tD,uPj:pj,t:tv(),dir:nv(new V2())});
  /* bloom: five sizes down, five up */
  const mDown=pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;void main(){
      vec4 a=texture2D(t,vUv+px*vec2(-1.,-1.)),b=texture2D(t,vUv+px*vec2(1.,-1.)),c=texture2D(t,vUv+px*vec2(-1.,1.)),d=texture2D(t,vUv+px*vec2(1.,1.)),m=texture2D(t,vUv);
      vec3 s;if(first>0.5){vec4 w=vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b)));w=1.0/(1.0+w*0.5);
        s=(min(a.rgb,60.0)*w.x+min(b.rgb,60.0)*w.y+min(c.rgb,60.0)*w.z+min(d.rgb,60.0)*w.w)/dot(w,vec4(1.0));}
      else s=(a.rgb+b.rgb+c.rgb+d.rgb)*0.125+m.rgb*0.5;gl_FragColor=vec4(max(s,0.0),1.0);}`,{t:tv(),px:nv(new V2()),first:nv(0)});
  const mUp=pass(`varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){
      vec3 s=texture2D(b,vUv).rgb*4.0;s+=(texture2D(b,vUv+vec2(px.x,0.)).rgb+texture2D(b,vUv-vec2(px.x,0.)).rgb+texture2D(b,vUv+vec2(0.,px.y)).rgb+texture2D(b,vUv-vec2(0.,px.y)).rgb)*2.0;
      s+=texture2D(b,vUv+px).rgb+texture2D(b,vUv-px).rgb+texture2D(b,vUv+vec2(px.x,-px.y)).rgb+texture2D(b,vUv+vec2(-px.x,px.y)).rgb;
      gl_FragColor=vec4(mix(texture2D(t,vUv).rgb,s/16.0,k),1.0);}`,{t:tv(),b:tv(),px:nv(new V2()),k:nv(0.62)});
  /* the eye: a slow average of the picture's light, bright things counting more than empty dark */
  const mEye=pass(`varying vec2 vUv;uniform sampler2D t,old;uniform float dt,snap;uniform vec2 lim;void main(){float s=0.0,w=0.0;
      for(int y=0;y<10;y++)for(int x=0;x<14;x++){vec2 p=(vec2(x,y)+0.5)/vec2(14.0,10.0);float l=dot(texture2D(t,p).rgb,vec3(0.2126,0.7152,0.0722));
        vec2 q=p*2.0-1.0;float k=(1.0-0.4*dot(q,q)*0.5)*(0.05+pow(max(l,1e-5),0.35));s+=log(clamp(l,0.0008,8.0))*k;w+=k;}
      float want=clamp(0.42/pow(exp(s/w),0.62),lim.x,lim.y),o=texture2D(old,vec2(0.5)).r;
      gl_FragColor=vec4(snap>0.5||!(o>0.0)?want:mix(o,want,1.0-exp(-dt*(want<o?3.0:0.9))),0.0,0.0,1.0);}`,{t:tv(),old:tv(),dt:nv(0.016),snap:nv(1),lim:nv(new V2(0.55,4.5))});
  const mOut=pass(HEAD+`uniform sampler2D tS,tB,tE,tA,tV;uniform vec2 res;uniform float time,gamma,grain,vig,ca,desat,red,bloom,aoK,airK,expo,sharp;
    vec3 agx(vec3 c){c=mat3(0.842479062253094,0.0423282422610123,0.0423756549057051,0.0784335999999992,0.878468636469772,0.0784336,0.0792237451477643,0.0791661274605434,0.879142973793104)*c;
      c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.0,1.0);vec3 x2=c*c,x4=x2*x2;
      c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+0.4298*x2+0.1191*c-0.00232;
      float l=dot(c,vec3(0.2126,0.7152,0.0722));c=pow(max(c,0.0),vec3(1.32));l=pow(max(l,0.0),1.32);c=l+(c-l)*1.28;
      return clamp(mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438,-0.0980208811401368,1.15190312990417,-0.0980434501171241,-0.0990297440797205,-0.0989611768448433,1.15107367264116)*c,0.0,1.0);}
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    vec3 sc(vec2 uv){vec3 c=min(texture2D(tS,uv).rgb,vec3(200.0));return c;}
    void main(){vec2 c=vUv-0.5;float r2=dot(c,c);vec2 o=c*ca*(1.0+r2*4.0),px=1.0/res;
      vec3 col=vec3(sc(vUv+o).r,sc(vUv).g,sc(vUv-o).b);
      #ifdef SHARP
      vec3 n=sc(vUv+vec2(0.,px.y)),s=sc(vUv-vec2(0.,px.y)),e=sc(vUv+vec2(px.x,0.)),w=sc(vUv-vec2(px.x,0.));
      vec3 mn=min(col,min(min(n,s),min(e,w))),mxx=max(col,max(max(n,s),max(e,w))),amp=sqrt(clamp(mn/max(mxx,vec3(1e-4)),0.0,1.0))*-0.13*sharp;
      col=max((col+(n+s+e+w)*amp)/(1.0+4.0*amp),0.0);
      #endif
      #ifdef AO
      float a=texture2D(tA,vUv).r;float bl=dot(col,vec3(0.3,0.59,0.11));col*=mix(1.0,a,aoK*(1.0-smoothstep(0.6,3.0,bl)));
      #endif
      #ifdef AIR
      vec4 v=texture2D(tV,vUv);col=col*mix(1.0,v.a,airK)+v.rgb*airK;
      #endif
      #ifdef BLOOM
      col=mix(col,texture2D(tB,vUv).rgb,bloom);
      #endif
      float ex=1.0;
      #ifdef EYE
      ex=texture2D(tE,vec2(0.5)).r;
      #endif
      float ln=dot(col,vec3(0.2126,0.7152,0.0722));col=mix(col,ln*vec3(0.82,0.98,1.22),(0.55*smoothstep(0.03,0.0015,ln)));
      col*=ex*expo;float vg=length(c*vec2(1.0,0.82));col*=1.0-vig*smoothstep(0.28,0.86,vg);
      col=agx(col);float l=dot(col,vec3(0.2126,0.7152,0.0722));col=mix(col,vec3(l),desat);
      col=mix(col,vec3(l*1.35,l*0.22,l*0.18),red);
      col=pow(col,vec3(1.0/gamma));
      float g=hash(gl_FragCoord.xy+fract(time*7.13)*611.7)+hash(gl_FragCoord.xy+31.0+fract(time*3.71)*377.3)-1.0;
      col+=g*grain*(0.35+0.65*(1.0-l))*smoothstep(-0.02,0.06,l)+g/255.0;
      gl_FragColor=vec4(col,1.0);}`,
    {tD,uPj:pj,tS:tv(),tB:tv(),tE:tv(),tA:tv(),tV:tv(),res:nv(new V2(1,1)),time:nv(0),gamma:nv(1),grain:nv(0.02),vig:nv(0.5),ca:nv(0.0008),desat:nv(0),red:nv(0),bloom:nv(0.09),aoK:nv(0.9),airK:nv(1),expo:nv(1),sharp:nv(1)});
  const H=THREE.HalfFloatType,mkRT=(type,depth)=>new THREE.WebGLRenderTarget(4,4,{type,depthBuffer:!!depth,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  let q=null,all=[],mips=[],ups=[],eye=[],ao=[],air=[],flip=0,w=0,h=0;
  C.free=function(){all.forEach(t=>{if(t.depthTexture)t.depthTexture.dispose();t.dispose();});all=[];C.ok=false;C.rt=null;};
  /* q: {msaa, ao:[dirs,steps]|null, air:steps|0, airDiv, bloom, eye, sharp} */
  C.setup=function(Q){C.free();q=Q;const reg=t=>{all.push(t);return t;};
    try{C.rt=reg(new THREE.WebGLRenderTarget(4,4,{type:H,samples:q.msaa||0,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}));
      if(q.ao||q.air){const d=new THREE.DepthTexture(4,4);d.type=THREE.UnsignedIntType;d.minFilter=d.magFilter=THREE.NearestFilter;C.rt.depthTexture=d;}
      mips=[];ups=[];if(q.bloom||q.eye)for(let i=0;i<6;i++){mips.push(reg(mkRT(H)));ups.push(reg(mkRT(H)));}
      eye=q.eye?[0,1].map(()=>{const t=reg(new THREE.WebGLRenderTarget(1,1,{type:H,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}));return t;}):[];
      ao=q.ao?[reg(mkRT(THREE.UnsignedByteType)),reg(mkRT(THREE.UnsignedByteType))]:[];air=q.air?[reg(mkRT(H)),reg(mkRT(H))]:[];
      if(q.ao){mAO.defines.DIRS=q.ao[0];mAO.defines.STEPS=q.ao[1];mAO.needsUpdate=true;}
      if(q.air){mAir.defines.STEPS=q.air;if(LOOK.moon)mAir.defines.MOONAIR=1;else delete mAir.defines.MOONAIR;mAir.needsUpdate=true;}
      const d=mOut.defines={};if(q.ao)d.AO=1;if(q.air)d.AIR=1;if(q.bloom)d.BLOOM=1;if(q.eye)d.EYE=1;if(q.sharp)d.SHARP=1;mOut.needsUpdate=true;
      mEye.uniforms.snap.value=1;C.ok=true;C.size();}
    catch(e){console.warn('camera effects unavailable',e);C.free();}};
  C.size=function(){if(!C.ok)return;const v=renderer.getDrawingBufferSize(new V2()),k=C.scale||1;w=Math.max(2,Math.round(v.x*k));h=Math.max(2,Math.round(v.y*k));C.rt.setSize(w,h);
    let a=w,b=h;for(let i=0;i<mips.length;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);mips[i].setSize(a,b);ups[i].setSize(a,b);}
    ao.forEach(t=>t.setSize(Math.max(2,w>>1),Math.max(2,h>>1)));const dv=q.airDiv||2;air.forEach(t=>t.setSize(Math.max(2,(w/dv)|0),Math.max(2,(h/dv)|0)));mOut.uniforms.res.value.set(w,h);};
  /* one frame. S: {flash:{light,pos,dir,on}, dt, time, gamma, danger, hunt, caught, dens, mist} */
  C.render=function(scene,camera,S){
    renderer.setRenderTarget(C.rt);renderer.render(scene,camera);
    const o=mOut.uniforms;tD.value=C.rt.depthTexture;pj.value.set(camera.near,camera.far,Math.tan(camera.fov*Math.PI/360)*camera.aspect,Math.tan(camera.fov*Math.PI/360));frame.value=(frame.value+0.618034)%1;
    if(q.ao){mAO.uniforms.px.value.set(1/w,1/h);draw(mAO,ao[0]);const bu=mBlur.uniforms;bu.t.value=ao[0].texture;bu.dir.value.set(1/ao[0].width,0);draw(mBlur,ao[1]);bu.t.value=ao[1].texture;bu.dir.value.set(0,1/ao[0].height);draw(mBlur,ao[0]);o.tA.value=ao[0].texture;}
    if(q.air){const u=mAir.uniforms,L=S.flash.light;u.camW.value.copy(camera.matrixWorld);u.camP.value.setFromMatrixPosition(camera.matrixWorld);u.fP.value.copy(S.flash.pos);u.fD.value.copy(S.flash.dir);
      u.fC.value.set(L.color.r,L.color.g,L.color.b).multiplyScalar(L.visible?L.intensity*(S.beam||0.5):0);const sm=L.castShadow&&L.shadow.map;u.shOn.value=sm&&renderer.shadowMap.enabled?1:0;u.shT.value=sm?L.shadow.map.texture:null;u.shM.value.copy(L.shadow.matrix);
      u.dens.value=S.dens;u.mist.value=S.mist;draw(mAir,air[0]);const bu=mBlur.uniforms;bu.t.value=air[0].texture;bu.dir.value.set(1/air[0].width,0);draw(mBlur,air[1]);bu.t.value=air[1].texture;bu.dir.value.set(0,1/air[0].height);draw(mBlur,air[0]);o.tV.value=air[0].texture;}
    if(mips.length){for(let i=0;i<mips.length;i++){const s=i?mips[i-1]:C.rt;mDown.uniforms.t.value=s.texture;mDown.uniforms.px.value.set(1/s.width,1/s.height);mDown.uniforms.first.value=i?0:1;draw(mDown,mips[i]);}
      if(q.bloom){const N=mips.length;for(let i=N-2;i>=0;i--){const lo=i===N-2?mips[N-1]:ups[i+1];mUp.uniforms.t.value=mips[i].texture;mUp.uniforms.b.value=lo.texture;mUp.uniforms.px.value.set(1/lo.width,1/lo.height);draw(mUp,ups[i]);}o.tB.value=ups[0].texture;}
      if(q.eye){const a=eye[flip],b=eye[flip^=1];mEye.uniforms.t.value=mips[Math.min(3,N3())].texture;mEye.uniforms.old.value=a.texture;mEye.uniforms.dt.value=S.dt;draw(mEye,b);mEye.uniforms.snap.value=0;o.tE.value=b.texture;}}
    o.tS.value=C.rt.texture;o.time.value=S.time;o.gamma.value=S.gamma;o.grain.value=0.018+S.danger*0.02;o.vig.value=0.55+S.danger*0.3;o.ca.value=0.0006+S.danger*0.003+S.caught*0.009;
    o.desat.value=S.hunt*0.25;o.red.value=S.caught*0.5;o.expo.value=S.expo||1;draw(mOut,null);};
  const N3=()=>mips.length-1;
  C.snap=()=>{mEye.uniforms.snap.value=1;};
  C.debug={mOut,mAir,mAO,mEye,eye:()=>{const b=new Uint16Array(4);renderer.readRenderTargetPixels(eye[flip],0,0,1,1,b);return THREE.DataUtils.fromHalfFloat(b[0]);}};
  return C;};
return LOOK;}
