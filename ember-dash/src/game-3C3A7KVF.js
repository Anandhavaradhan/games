var Ss=i=>(i-1)*2.4;var x0={bramble:{len:.5,hits:i=>i.y<.7},ink:{len:1.7,hits:i=>i.y<.12},beam:{len:.45,hits:i=>i.rolling<=0&&i.y<3.1},totem:{len:.8,hits:i=>i.y<3},wisp:{len:.6,hits:i=>i.y<2.2}},_0={pull:0,mend:50,sparks:72,comet:4.5,power:{lodestone:9,twin:10,kite:5},luck:1,bell:!1,jar:!1,wind:!1,start:!1};function yi(i){let t=i>>>0;return()=>{t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}var Zs=class{constructor({seed:t=Date.now(),warmup:e=!1,gear:n={}}={}){this.gear={..._0,...n},this.random=yi(t),this.time=0,this.s=0,this.speed=13,this.hero={lane:1,x:0,y:0,vy:0,rolling:0,grounded:!0,lean:0,from:1,moved:-9,late:0},this.floor=0,this.unhurt=0,this.health=3,this.invuln=0,this.stagger=0,this.charge=0,this.comet=0,this.sparks=0,this.sinceHeal=0,this.streak=0,this.points=0,this.power={lodestone:0,twin:0,bell:0,kite:0},this.over=!1,this.warmup=e,this.obstacles=[],this.items=[],this.decks=[],this.rows=[],this.events=[],this.nextId=1,this.safe=1,this.nextRow=46,this.nextPower=150,this.buffered=null,this.bufferTime=0,e||this.outfit()}outfit(){this.charge=this.gear.jar?1:0,this.power.bell=this.gear.bell?1:0,this.gear.start&&this.fly()}get multiplier(){return Math.min(6,1+Math.floor(this.streak/10))*(this.power.twin>0?2:1)}get score(){return Math.floor(this.points)}emit(t,e={}){this.events.push({type:t,...e})}drain(){let t=this.events;return this.events=[],t}endWarmup(){this.warmup&&(this.warmup=!1,this.nextRow=this.s+62,this.nextPower=this.s+170,this.outfit())}setLane(t){if(t=Math.max(0,Math.min(2,t)),this.over||t===this.hero.lane)return;let e=this.hero;this.emit("lane",{dir:Math.sign(t-e.lane)}),e.from=e.lane,e.moved=this.time,e.lane=t}left(){this.setLane(this.hero.lane-1)}right(){this.setLane(this.hero.lane+1)}jump(){let t=this.hero;if(!(this.over||this.power.kite>0)){if(!t.grounded&&t.late<=0){this.buffered="jump",this.bufferTime=.18;return}t.late=0,t.vy=13.4,t.grounded=!1,t.rolling=0,this.emit("jump")}}roll(){let t=this.hero;if(!(this.over||this.power.kite>0)){if(!t.grounded){t.vy=Math.min(t.vy,-26),this.buffered="roll",this.bufferTime=1;return}t.rolling=.72,this.emit("roll")}}flare(){return this.over||this.comet>0?!1:this.charge<1&&!this.warmup?(this.emit("notready"),!1):(this.charge=0,this.comet=this.warmup?1.6:this.gear.comet,this.emit("comet"),!0)}fly(){let t=this.hero,e=this.gear.power.kite,n=Math.max(this.speed,15),s=this.power.kite>0;if(this.power.kite=e,this.invuln=Math.max(this.invuln,.9),t.grounded=!1,t.rolling=0,t.vy=0,t.late=0,this.buffered=null,s)return;let r=t.lane,a=this.s+n*.8,o=this.s+n*(e-.15);for(let l=a,c=1;l<o;l+=3.4,c++)this.item("spark",r,l,6.4+.8),c%8===0&&(r=r===1?this.random()<.5?0:2:1)}ground(t,e){let n=0;for(let s of this.decks)Math.abs(e-s.x)<1.2&&(n=Math.max(n,this.rise(s,t)));return n}rise(t,e){return e<t.from||e>=t.to?0:1.7*Math.min(1,(e-t.from)/6)}reach(){let t=this.hero,e=Ss(t.lane);for(let n of this.decks){let s=Math.sign(e-t.x);!s||Math.abs(t.x-n.x)<1.2||(n.x-t.x)*s<0||(e-n.x)*s<-.1||this.rise(n,this.s)<=t.y+.45||(e=n.x-s*(2.4-.3),n.bumped||(n.bumped=!0,this.emit("bump",{dir:s})))}return e}update(t){if(this.over)return;this.time+=t;let e=this.hero,s=this.warmup?13:15+17*(1-Math.exp(-this.s/2400));this.stagger>0&&(s*=.62),this.comet>0&&(s*=1.65),this.speed+=(s-this.speed)*(1-Math.exp(-t*5));let r=this.s;this.s+=this.speed*t;let a=this.comet>0;this.comet=Math.max(0,this.comet-t),a&&this.comet===0&&(this.invuln=Math.max(this.invuln,1.1),this.emit("cometend")),this.invuln=Math.max(0,this.invuln-t),this.stagger=Math.max(0,this.stagger-t),this.power.lodestone=Math.max(0,this.power.lodestone-t),this.power.twin=Math.max(0,this.power.twin-t);let o=this.power.kite>0;this.power.kite=Math.max(0,this.power.kite-t),o&&!this.power.kite&&(this.invuln=Math.max(this.invuln,1.5),this.emit("kiteend"));let l=this.reach(),c=e.x;e.x+=(l-e.x)*(1-Math.exp(-t*23)),e.lean=(e.x-c)/Math.max(t,1e-4);let h=this.floor=this.ground(this.s,e.x);if(e.late=Math.max(0,e.late-t),this.power.kite>0?(e.y+=(6.4-e.y)*(1-Math.exp(-t*5)),e.vy=0):e.grounded?e.y-h>.3?(e.grounded=!1,e.vy=0,e.late=.12):e.y=h:(e.vy-=42*t,e.y+=e.vy*t,e.y<=h&&e.vy<=0&&(e.y=h,e.vy=0,e.grounded=!0,this.emit("land"))),e.grounded&&h>=1.7){let f=this.decks.find(u=>!u.used&&Math.abs(e.x-u.x)<1.2&&this.rise(u,this.s)>=1.7);f&&(f.used=!0,this.emit("deck"))}if(e.rolling=Math.max(0,e.rolling-t),this.buffered)if(this.bufferTime-=t,e.grounded){let f=this.buffered;this.buffered=null,f==="jump"?this.jump():this.roll()}else this.bufferTime<=0&&(this.buffered=null);if(!this.warmup)for(this.points+=(this.s-r)*this.multiplier,this.unhurt+=this.s-r;this.nextRow<this.s+230;)this.spawnRow();this.collide(r,t),this.obstacles=this.obstacles.filter(f=>f.s>this.s-12&&!f.gone),this.items=this.items.filter(f=>f.s>this.s-6&&!f.gone),this.decks=this.decks.filter(f=>f.to>this.s-12),this.rows=this.rows.filter(f=>f.s>this.s-6)}collide(t,e){let n=this.hero;for(let r of this.rows)!r.passed&&r.s<this.s&&(r.passed=!0,this.streak++,this.streak%10===0&&this.streak<=50&&this.emit("multiplier",{value:this.multiplier}));for(let r of this.obstacles){if(r.kind==="wisp"&&(r.x=Ss(r.a)+(Ss(r.b)-Ss(r.a))*(.5-.5*Math.cos(this.time*2.6+r.phase))),r.broken)continue;let a=x0[r.kind],o=n.y-(r.y??0);if(r.s<this.s&&!r.past&&(r.past=!0,r.lane===n.from&&r.lane!==n.lane&&this.time-n.moved<.34&&Math.abs(n.x-r.x)>1.2&&this.invuln<=0&&this.comet<=0&&a.hits({y:o,rolling:0})&&(this.points+=40*this.multiplier,this.emit("close",{o:r}))),!(r.s-a.len>this.s+.3||r.s+(r.kind==="ink"?a.len:0)<t)&&!(Math.abs(n.x-r.x)>1.2||!a.hits({y:o,rolling:n.rolling}))){if(this.comet>0){if(r.kind==="ink")continue;r.broken=!0,this.points+=50*this.multiplier,this.emit("smash",{o:r})}else if(this.invuln<=0&&(r.broken=!0,this.hurt(r),this.over))return}}let s=this.power.lodestone>0||this.comet>0;for(let r of this.items){if(r.gone)continue;let a=s?r.s-this.s<15:this.gear.pull&&r.s-this.s<6&&Math.abs(r.x-n.x)<this.gear.pull;if(r.kind==="spark"&&a&&r.s>this.s-2){let o=1-Math.exp(-e*11);r.x+=(n.x-r.x)*o,r.y+=(n.y+.8-r.y)*o,r.s+=(this.s+.4-r.s)*o}if(!(r.s>this.s+.8||r.s<t-.8||Math.abs(r.x-n.x)>1.2)){if(r.kind==="bloom"){n.y<.9&&!r.used&&(r.used=!0,n.vy=21,n.grounded=!1,n.rolling=0,this.buffered=null,this.emit("bloom",{it:r}));continue}if(!(Math.abs(r.y-(n.y+.8))>1.35))if(r.gone=!0,r.kind==="spark"){if(this.sparks++,this.points+=10*this.multiplier,this.comet<=0){let o=this.charge;this.charge=Math.min(1,this.charge+1/this.gear.sparks),o<1&&this.charge>=1&&this.emit("charged")}this.health<3&&++this.sinceHeal>=this.gear.mend&&this.heal(),this.emit("spark",{it:r})}else r.kind==="kindling"?this.heal():r.kind==="kite"?this.fly():this.power[r.kind]=this.gear.power[r.kind]??1,this.emit("power",{kind:r.kind,it:r})}}}heal(){this.sinceHeal=0,this.health<3&&(this.health++,this.emit("heal"))}hurt(t){if(this.streak=0,this.unhurt=0,this.invuln=1.7,this.stagger=.7,this.power.bell){this.power.bell=0,this.emit("bellbreak",{o:t});return}this.health--,this.sinceHeal=0,this.emit("hurt",{o:t}),!(this.health>0)&&(this.gear.wind?(this.gear.wind=!1,this.health=2,this.invuln=2.6,this.emit("wind")):(this.over=!0,this.emit("over")))}pick(t){let e=0;for(let[,s]of t)e+=s;let n=this.random()*e;for(let[s,r]of t)if((n-=r)<=0)return s;return t[0][0]}put(t,e,n,s={}){this.obstacles.push({id:this.nextId++,kind:t,lane:e,x:Ss(e),s:n,...s})}item(t,e,n,s=.8,r={}){this.items.push({id:this.nextId++,kind:t,x:Ss(e),y:s,s:n,...r})}spawnRow(){let t=this.random,e=this.nextRow,n=Math.min(1,e/2600),s=15+17*(1-Math.exp(-e/2400)),r=s*(1.3-.42*n)+3,a=this.safe;if(t()<.62){let d=[a-1,a+1].filter(p=>p>=0&&p<=2);this.safe=d[Math.floor(t()*d.length)]}let o=this.safe,l=[0,1,2].filter(d=>d!==o),c=this.pick([["scatter",5],["wall",1.5+3*n],["bramble",2],["beam",2],["wisp",e>500?1.6:0],["bloom",e>250?1.1:0],["deck",e>160?1.7:0]]),h=null,f=0;if(c==="deck")return this.spawnDecks(e,o,r,s,n);if(c==="bloom"){let p=e+s*1*.5;this.item("bloom",o,e,0),l.forEach(_=>this.put("totem",_,p)),this.put("bramble",o,p);for(let _=1;_<9;_++){let m=1*_/9;this.item("spark",o,e+s*m,.8+21*m-42*m*m/2)}this.rows.push({s:e,safe:o,action:null},{s:p,safe:o,action:"jump"}),this.nextRow=e+s*1+r;return}if(c==="wisp")this.put("wisp",l[0],e,{a:l[0],b:l[1],phase:t()*6.28}),l[1]-l[0]===2&&(h="jump-or-clear");else if(c==="bramble"||c==="beam")[0,1,2].forEach(d=>this.put(c,d,e)),h=c==="bramble"?"jump":"roll";else{let d=c==="wall"?1:.68;for(let p of l)t()<d&&this.put(this.pick([["totem",4],["bramble",1.4],["beam",1.4],["ink",1.6]]),p,e);if(t()<.16+.34*n){let p=this.pick([["bramble",2],["beam",2],["ink",1.6]]);this.put(p,o,e),h=p==="beam"?"roll":"jump"}}h==="jump-or-clear"&&(this.obstacles.pop(),l.forEach(d=>this.put("totem",d,e)),h=null),this.rows.push({s:e,safe:o,action:h});let u=e>this.nextPower&&!h;if(!u&&t()<.85){let p=h==="jump",_=p?s*.62:r*.5;for(let m=0;m<7;m++){let g=m/6;f=p?.8+4*1.9*g*(1-g):h==="roll"?.55:.8,this.item("spark",o,e+(g-.5)*_,f)}}else if(u){let d=this.health<3&&t()<.6?"kindling":this.pick([["lodestone",3],["twin",3],["bell",2.4],["kite",e>350?3:0]]);this.item(d,o,e,1),this.nextPower=e+(270+t()*160)*this.gear.luck}this.nextRow=e+r*(.95+t()*.35)}spawnDecks(t,e,n,s,r){let a=this.random,o=0;for(let l=a()<.45?1:0;;l--){let c=t+6+4*Math.round(s*(2.3+a()*1.3)/4),h={id:this.nextId++,lane:e,x:Ss(e),from:t,to:c};this.decks.push(h),this.rows.push({s:t,safe:e,action:null});let f=[];for(let d=Math.max(t+6+n*.75,o);d<c-(l>0?28:9);d+=n){let p=[0,1,2].filter(g=>g!==e&&!this.decks.some(v=>v!==h&&v.lane===g&&d>v.from-6&&d<v.to+6)),_=e===1?0:1;for(let g of p){if(a()>.55+.25*r)continue;let v=this.pick([["totem",_*4],["bramble",2],["beam",2],["ink",1.6]]);v==="totem"&&(_=0),this.put(v,g,d)}let m=a()<.3+.3*r;m&&(this.put("bramble",e,d,{y:1.7}),f.push(d)),this.rows.push({s:d,safe:e,action:m?"jump":null})}let u=s*.31;for(let d=t+6;d<c-2;d+=3){let p=f.find(m=>Math.abs(m-d)<u),_=p===void 0?0:1-((d-p)/u)**2;this.item("spark",e,d,1.7+.8+1.9*_)}if(this.safe=e,l<=0){this.nextRow=c+n*1.05;return}e=e===1?a()<.5?0:2:1,t=c-16,o=c+n*.8}}};var $r=class i{constructor(t=2.4,e=14){this.minCut=t,this.beta=e,this.x=null,this.v=0}static k(t,e){return 1/(1+1/(2*Math.PI*t*e))}next(t,e){if(this.x===null)return this.x=t,t;let n=(t-this.x)/e;return this.v+=(n-this.v)*i.k(9,e),this.x+=(t-this.x)*i.k(this.minCut+this.beta*Math.abs(this.v),e),this.x}},vh=(i,t,e)=>Math.max(t,Math.min(e,i)),v0=[0,5,9,13,17];function yh(i,t){let e=l=>[(1-i[l].x)*t,i[l].y],n=(l,c)=>Math.hypot(e(l)[0]-e(c)[0],e(l)[1]-e(c)[1]),s=0,r=0;for(let l of v0)s+=e(l)[0]/5,r+=e(l)[1]/5;let a=Math.max(n(0,9),n(5,17)*1.35),o=0;for(let[l,c]of[[8,6],[12,10],[16,14],[20,18]])n(0,l)<n(0,c)*1.02&&o++;return{x:s,y:r,size:a,curled:o}}var _o=class{constructor({sensitivity:t=1}={}){this.sensitivity=t,this.centre=null,this.lead=.07,this.reset()}reset(){this.fx=new $r,this.fy=new $r,this.fs=new $r(.8,.3),this.t=null,this.lane=1,this.vert="rest",this.lockUntil=0,this.lastVert=null,this.shut=!1,this.shiftUntil=0,this.fist=!1,this.fistFrames=0,this.openFrames=0,this.restY=null,this.hand=null}calibrate(t){this.centre=t}update(t,e,n){if(!t)return null;let s=yh(t,e);this.t!==null&&n-this.t>.5&&this.reset();let r=this.t===null?1/30:Math.max(.004,n-this.t);this.t=n;let a=this.fx.next(s.x,r),o=this.fy.next(s.y,r),l=this.fs.next(s.size,r),c=[],h=this.centre??e/2,f=1/this.sensitivity,u=s.curled>=3||this.shut&&s.curled>=2;u!==this.shut&&(this.shut=u,this.shiftUntil=n+.16);let d=n<this.shiftUntil,p=vh(l*.52*f,.075,e*.17),_=a+this.fx.v*this.lead-h,m=p*.62,g=this.lane,v=(a-h)/p;d||(_<-p&&v<-.4?g=0:_>p&&v>.4?g=2:(this.lane===0&&_>-m||this.lane===2&&_<m)&&(g=1)),g!==this.lane&&(this.lane=g,c.push("lane")),g===1&&this.centre!==null&&!d&&Math.abs(this.fx.v)<l*.6&&Math.abs(a-h)<p*.6&&(this.centre=vh(h+(a-h)*(1-Math.exp(-r/5)),e*.3,e*.7)),(this.restY===null||d&&this.vert==="rest")&&(this.restY=o);let M=vh(l*.56*f,.065,.2),y=this.restY-o,T=y-this.fy.v*this.lead;if(this.vert==="rest")for(let[x,b]of[["up",1],["down",-1]]){let C=this.lastVert&&this.lastVert!==x&&n<this.lockUntil?1.7:1;if(b*T>M*C&&b*y>M*.25*C){this.vert=x,c.push(x);break}}else Math.abs(y)<M*.5&&(this.lastVert=this.vert,this.vert="rest",this.lockUntil=n+.28);let S=this.vert==="rest"?.7:1.1;return this.restY+=(o-this.restY)*(1-Math.exp(-r/S)),s.curled>=4?(this.fistFrames++,this.openFrames=0):s.curled<=2&&(this.openFrames++,this.fistFrames=0),!this.fist&&this.fistFrames>=2&&(this.fist=!0,c.push("fist")),this.fist&&this.openFrames>=2&&(this.fist=!1),this.hand={x:a,y:o,vx:this.fx.v,vy:this.fy.v,size:l,centre:h,edge:p,reach:M,restY:this.restY},{lane:this.lane,fist:this.fist,vert:this.vert,moves:c,...this.hand}}};var vo=i=>new URL(i,import.meta.url).href,Mh="../vendor/mediapipe/",Vd={wasm:9574032,model:7819105},Js=class{constructor(){this.video=document.createElement("video"),this.video.muted=!0,this.video.playsInline=!0,this.view=this.video,this.onhand=()=>{},this.live=!1}async start(t){if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error("no camera api"),{name:"Unsupported"});let e=await navigator.mediaDevices.getUserMedia({audio:!1,video:{facingMode:"user",width:{ideal:640},height:{ideal:480},frameRate:{ideal:60}}}).catch(n=>{if(n.name!=="OverconstrainedError")throw n;return navigator.mediaDevices.getUserMedia({audio:!1,video:!0})});try{this.stream=e,this.video.srcObject=e,await this.video.play(),this.worker||await this.load(t)}catch(n){throw this.stop(),n}this.live=!0,this.busy=!1,this.lag=.07,this.pump()}async load(t){let e={wasm:0,model:0},n=async(l,c)=>{let h=await fetch(vo(Mh+c));if(!h.ok)throw new Error(`${c}: ${h.status}`);let f=h.body.getReader(),u=[];for(;;){let{done:d,value:p}=await f.read();if(d)break;u.push(p),e[l]+=p.length,t?.(Math.min(1,(e.wasm+e.model)/(Vd.wasm+Vd.model)))}return new Blob(u,{type:l==="wasm"?"application/wasm":""})},[s,r]=await Promise.all([n("wasm","vision_wasm_internal.wasm"),n("model","hand_landmarker.task")]);t?.(1);let a=await r.arrayBuffer(),o=new Worker(vo("./hand-worker.js"));await new Promise((l,c)=>{o.onmessage=({data:h})=>h.type==="ready"?l():c(new Error(h.message)),o.onerror=h=>c(new Error(h.message||"worker failed")),o.postMessage({type:"load",model:a,wasm:URL.createObjectURL(s),bundle:vo(`${Mh}vision_bundle.js`),loader:vo(`${Mh}vision_wasm_internal.js`)},[a])}),o.onmessage=({data:l})=>{this.busy=!1;let c=(l.t-performance.timeOrigin)/1e3,h=performance.now()/1e3-c;this.lag+=(h-this.lag)*.1,this.ms=l.ms,this.on=l.on,this.live&&this.onhand(l.landmarks,this.video.videoWidth/this.video.videoHeight,c),this.grab?.()},this.worker=o}pump(){if(typeof MediaStreamTrackProcessor=="function")try{this.track=this.stream.getVideoTracks()[0].clone();let{readable:r}=new MediaStreamTrackProcessor({track:this.track,maxBufferSize:1});this.worker.postMessage({type:"stream",stream:r},[r]);return}catch{this.track?.stop()}let t=this.video,e=!1;this.grab=async()=>{if(!this.live||this.busy||!e||t.readyState<2)return;e=!1,this.busy=!0;let r=performance.timeOrigin+performance.now();try{let a=await createImageBitmap(t,{resizeWidth:320,resizeHeight:Math.round(320*t.videoHeight/t.videoWidth),resizeQuality:"low"});this.worker.postMessage({type:"frame",frame:a,t:r},[a])}catch{this.busy=!1}};let n=-1,s=()=>{this.live&&(t.currentTime!==n&&(n=t.currentTime,e=!0,this.grab()),t.requestVideoFrameCallback?t.requestVideoFrameCallback(s):requestAnimationFrame(s))};s()}stop(){this.live=!1,this.grab=null,this.track?.stop(),this.track=null,this.stream?.getTracks().forEach(t=>t.stop()),this.stream=null,this.video.srcObject=null}};var Ks=window.EmberCam,bh=!!Ks,yo=class{constructor(){this.view=document.createElement("div"),this.view.className="live",this.onhand=()=>{},this.lag=.07,this.native=!0,window.emberCam={ready:()=>this.settle?.ok(),failed:t=>this.settle?this.settle.no(Object.assign(new Error(t),{name:t})):this.onlost?.(),hand:(t,e,n)=>{if(!this.live)return;this.lag+=(n/1e3-this.lag)*.1;let s=t&&Array.from({length:21},(r,a)=>({x:t[a*2],y:t[a*2+1]}));this.onhand(s,e,(performance.now()-n)/1e3)}}}async start(t){if(this.spare)return this.spare.start(t);t?.(1);try{await new Promise((e,n)=>{this.settle={ok:e,no:n},setTimeout(()=>n(Object.assign(new Error("slow"),{name:"Native"})),6e4),Ks.start()}),this.live=!0,this.timer=setInterval(()=>this.place(),100)}catch(e){if(Ks.stop(),e.name!=="Native")throw e;this.spare=new Js,this.spare.onhand=(...n)=>{this.lag=this.spare.lag,this.onhand(...n)},this.view.replaceWith(this.spare.view),this.view=this.spare.view,this.native=!1,await this.spare.start(t)}finally{this.settle=null}}place(){let t=this.view.getBoundingClientRect(),e=[t.x,t.y,t.width,t.height,innerWidth].join();e!==this.key&&(this.key=e,Ks.place(t.x,t.y,t.width,t.height,innerWidth,t.width>0))}draw(t){Ks.draw(JSON.stringify(t))}stop(){this.live=!1,this.key=null,clearInterval(this.timer),this.spare?this.spare.stop():Ks.stop()}};var ws=i=>440*2**((i-69)/12),Mo=[0,2,4,7,9],Wd=[0,3,5,7,10],Sh=[{roots:[50,47,43,45],scale:Mo,wave:"sine",ring:3.01,bpm:0},{roots:[48,53,50,43],scale:Mo,wave:"triangle",ring:2,bpm:4},{roots:[45,41,48,43],scale:Wd,wave:"sine",ring:2.76,bpm:-4},{roots:[52,48,55,50],scale:Wd,wave:"sine",ring:5.4,bpm:2},{roots:[53,50,46,48],scale:Mo,wave:"triangle",ring:4,bpm:8}],bo=class{constructor(){this.muted=!1,this.loud={music:.8,effects:.8},this.tune=this.nextTune=Sh[0],this.level=0,this.step=0,this.pitch=0,this.pitchAt=0}start(){if(this.ctx){this.ctx.resume?.();return}let t=window.AudioContext||window.webkitAudioContext;if(!t)return;let e=this.ctx=new t;this.out=e.createGain(),this.out.gain.value=this.muted?0:.8;let n=e.createDynamicsCompressor();this.out.connect(n).connect(e.destination),this.music=e.createGain(),this.music.gain.value=this.bed,this.filter=e.createBiquadFilter(),this.filter.type="lowpass",this.filter.frequency.value=1400,this.music.connect(this.filter).connect(this.out);let s=e.createDelay(1),r=e.createGain(),a=e.createGain();s.delayTime.value=.33,r.gain.value=.36,a.gain.value=.28,this.send=e.createGain(),this.send.connect(s).connect(r).connect(s),s.connect(a).connect(this.out);let o=e.createBuffer(1,e.sampleRate,e.sampleRate),l=o.getChannelData(0);for(let c=0;c<l.length;c++)l[c]=Math.random()*2-1;this.noiseBuf=o,this.nextTime=e.currentTime+.1,this.motif=this.compose(),this.timer=setInterval(()=>this.schedule(),60)}mute(t){this.muted=t,this.ctx&&this.out.gain.setTargetAtTime(t?0:.8,this.ctx.currentTime,.03)}get bed(){return .62*this.loud.music*(this.ducked?.32:1)}volume(t,e){this.loud[t]=e,this.ctx&&this.music.gain.setTargetAtTime(this.bed,this.ctx.currentTime,.05)}land(t){this.nextTune=Sh[t%Sh.length]}mood(t){!this.ctx||t===this.level||(this.level=t,this.filter.frequency.setTargetAtTime([1400,4200,7500,14e3][t],this.ctx.currentTime,.4))}duck(t){this.ducked=t,this.ctx&&this.music.gain.setTargetAtTime(this.bed,this.ctx.currentTime,.12)}share(t){return t===this.out?this.loud.effects*1.25:1}tone(t,e,n,{type:s="sine",gain:r=.2,to:a,attack:o=.004,dest:l=this.music,send:c=0}={}){let h=this.ctx,f=h.createOscillator(),u=h.createGain();if(r*=this.share(l),l===this.music&&(c*=this.loud.music*1.25),!(r<.001)){if(f.type=s,f.frequency.setValueAtTime(t,e),a&&f.frequency.exponentialRampToValueAtTime(a,e+n),u.gain.setValueAtTime(0,e),u.gain.linearRampToValueAtTime(r,e+o),u.gain.exponentialRampToValueAtTime(8e-4,e+n),f.connect(u).connect(l),c){let d=h.createGain();d.gain.value=c,u.connect(d).connect(this.send)}f.start(e),f.stop(e+n+.02)}}noise(t,e,{gain:n=.2,from:s=4e3,to:r=800,type:a="bandpass",q:o=.8,dest:l=this.music}={}){let c=this.ctx,h=c.createBufferSource(),f=c.createBiquadFilter(),u=c.createGain();n*=this.share(l),!(n<.001)&&(h.buffer=this.noiseBuf,h.loop=!0,f.type=a,f.Q.value=o,f.frequency.setValueAtTime(s,t),f.frequency.exponentialRampToValueAtTime(r,t+e),u.gain.setValueAtTime(n,t),u.gain.exponentialRampToValueAtTime(8e-4,t+e),h.connect(f).connect(u).connect(l),h.start(t,Math.random()*.5),h.stop(t+e+.02))}compose(){let t=5+Math.floor(Math.random()*3);return Array.from({length:32},(e,n)=>(t=Math.max(2,Math.min(12,t+[-2,-1,-1,0,1,1,2][Math.floor(Math.random()*7)])),Math.random()<(n%4===0?.9:n%2?.34:.6)?t:null))}schedule(){let t=this.ctx;if(t.state==="running")for(this.nextTime<t.currentTime-.3&&(this.nextTime=t.currentTime+.05);this.nextTime<t.currentTime+.18;)this.play(this.step,this.nextTime),this.nextTime+=60/(this.level?116+this.level*6+this.tune.bpm:92)/4,++this.step%128===0&&(this.motif=this.compose())}play(t,e){let n=t%16,s=Math.floor(t/16)%4,r=this.level;n||(this.tune=this.nextTune);let{roots:a,scale:o,wave:l,ring:c}=this.tune,h=a[s],f=d=>ws(h+12+12*Math.floor(d/5)+o[d%5]),u=this.motif[t%32];if(u!==null){let d=f(u);this.tone(d,e,.55,{gain:.15,send:.5,type:l}),this.tone(d*c,e,.12,{gain:.045,type:"triangle"})}if(n===0)for(let d of[12,19,26])this.tone(ws(h+d),e,2.2,{gain:.035,type:"triangle",attack:.5,send:.3});r&&([0,3,6,10,12].includes(n)&&this.tone(ws(h-12+(n===10?7:0)),e,.24,{gain:.26,type:"triangle"}),(n%8===0||r>1&&n===10)&&this.tone(130,e,.2,{to:42,gain:.5}),n%8===4&&this.noise(e,.13,{gain:.16,from:2400,to:1100}),(n%2===0||r>1)&&this.noise(e,.035,{gain:n%4===2?.075:.035,from:9e3,to:7e3,type:"highpass"}),r>1&&n%4===2&&this.tone(f(7+t%5),e,.16,{gain:.05,type:"square",send:.4}))}fx(t,e){if(!this.ctx)return;let n=this.ctx.currentTime,s=this.out,r=(a,o,l,c)=>a.forEach((h,f)=>this.tone(ws(h),n+f*o,l,{dest:s,...c}));switch(t){case"spark":this.pitch=n-this.pitchAt<.6?Math.min(this.pitch+1,14):0,this.pitchAt=n,this.tone(ws(74+12*Math.floor(this.pitch/5)+Mo[this.pitch%5]),n,.2,{gain:.11,dest:s,send:.25});break;case"jump":this.tone(260,n,.2,{to:640,gain:.13,type:"triangle",dest:s});break;case"roll":this.noise(n,.3,{gain:.2,from:900,to:260,dest:s});break;case"lane":this.noise(n,.12,{gain:.1,from:1500,to:3200,dest:s});break;case"land":this.tone(120,n,.1,{to:60,gain:.2,dest:s});break;case"bloom":this.tone(220,n,.45,{to:1180,gain:.16,type:"triangle",dest:s,send:.4});break;case"hurt":this.tone(210,n,.42,{to:52,gain:.3,type:"sawtooth",dest:s}),this.noise(n,.3,{gain:.35,from:1800,to:160,dest:s});break;case"smash":this.noise(n,.35,{gain:.4,from:3200,to:200,dest:s}),this.tone(150,n,.25,{to:48,gain:.4,dest:s});break;case"comet":this.noise(n,.9,{gain:.3,from:400,to:7e3,dest:s}),r([62,69,74,81],.05,.4,{gain:.12,type:"triangle",send:.5});break;case"charged":r([74,78,81],.07,.35,{gain:.12,send:.5});break;case"power":r([69,74,81],.06,.3,{gain:.13,type:"triangle",send:.4});break;case"good":r([74,81],.08,.35,{gain:.14,send:.4});break;case"tick":this.tone(ws(e?81:69),n,.14,{gain:.14,dest:s});break;case"over":r([69,66,62,57],.17,.6,{gain:.15,type:"triangle",send:.6});break;case"best":r([74,78,81,86,90],.09,.5,{gain:.13,type:"triangle",send:.5});break;case"deck":this.tone(330,n,.12,{to:495,gain:.1,type:"triangle",dest:s}),this.noise(n,.08,{gain:.14,from:1400,to:500,dest:s});break;case"bump":this.tone(105,n,.13,{to:58,gain:.26,dest:s}),this.noise(n,.09,{gain:.16,from:700,to:240,dest:s});break;case"close":this.noise(n,.22,{gain:.2,from:5200,to:900,dest:s}),this.tone(ws(86),n+.03,.22,{gain:.09,dest:s,send:.4});break;case"kite":this.noise(n,.7,{gain:.2,from:500,to:4200,dest:s}),r([69,74,78,81],.08,.4,{gain:.12,send:.5});break;case"kiteend":this.noise(n,.45,{gain:.16,from:3600,to:420,dest:s});break;case"goal":r([78,81,86],.09,.4,{gain:.13,type:"triangle",send:.5});break;case"pass":r([81,86],.07,.3,{gain:.11,send:.4});break;case"no":this.tone(150,n,.12,{gain:.1,type:"triangle",dest:s});break}}};var Y=i=>document.getElementById(i),Zr="M34 92c-9-8-16-20-20-29-3-7 5-11 10-6l9 10V27c0-8 11-8 11 0v24-32c0-8 12-8 12 0v32-28c0-8 11-8 11 0v30-19c0-8 11-8 11 0v32c0 14-4 20-9 26z",y0="M30 88c-8-8-12-18-12-28 0-7 3-11 8-12-1-9 10-12 14-5 3-7 13-6 15 1 4-5 13-3 13 4 6-1 10 3 10 9v11c0 9-4 15-9 20z M27 50l1 13 M41 44v17 M55 45v16 M68 49v13",M0={right:[Zr,"M66 14h24m-9-9 9 9-9 9","translate(13px,0)"],left:[Zr,"M34 14H10m9-9-9 9 9 9","translate(-9px,0)"],up:[Zr,"M90 40V14m-8 9 8-9 8 9","translate(0,-14px)"],down:[Zr,"M90 56v26m-8-9 8 9 8-9","translate(0,12px)"],side:[Zr,"M10 12h80M19 4l-9 8 9 8M81 4l9 8-9 8","translate(9px,0)"],fist:[y0,"M8 34l7 6M48 14v13M90 32l-8 6","scale(1.06)"]},wh=i=>{let[t,e,n]=M0[i];return`<svg class="hand" viewBox="-4 -4 108 104" aria-hidden="true"><path class="a" d="${e}"/><g class="go" style="--to:${n};transform-origin:50px 60px"><path class="h" d="${t}"/></g></svg>`},b0='<svg viewBox="0 0 27 33" aria-hidden="true"><path d="M14 1c1 7 11 10 11 20a11 11 0 0 1-23 0c0-6 5-8 5-13 3 1 4 3 5 5 2-3 3-7 2-12z" fill="#ff5a2a"/><path d="M14 15c0 4 5 5 5 10a5 5 0 0 1-11 0c0-4 5-5 6-10z" fill="#ffe08a"/></svg>',S0={lodestone:"Lodestone",twin:"Twin flame, double points",bell:"Glass bell, blocks one hit",kite:"Kite"},w0=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]],Yi=matchMedia("(pointer: coarse)").matches,Jr={hand:"By hand",keys:Yi?"By swiping":"With keys"},wo=i=>Object.entries(Jr).map(([t,e])=>{let n=document.createElement("span"),s=document.createElement("b");return s.textContent=i.tops[t]?i.tops[t].toLocaleString("en"):"no run yet",n.append(`${e} `,s),n}),So=class{constructor(){this.cache={},Y("health").innerHTML=b0.repeat(3),Y("moves").innerHTML=[["side","Slide to change lane"],["up","Lift to jump"],["down","Drop to roll"],["fist","Fist for comet"]].map(([t,e])=>`<li>${wh(t)}${e}</li>`).join(""),this.cam=Y("camview").getContext("2d")}screen(t){document.body.dataset.screen=t}set(t,e){this.cache[t]!==e&&(this.cache[t]=e,Y(t).textContent=e)}toast(t){let e=Y("toast");e.textContent=t,e.classList.remove("show"),e.offsetWidth,e.classList.add("show")}goals(t){let e=t.map(()=>'<li><p></p><span class="sparks"><i></i><b></b></span><div><i></i><em></em></div></li>').join("");for(let n of document.querySelectorAll(".goals"))n.children.length!==t.length&&(n.innerHTML=e),t.forEach((s,r)=>{let a=n.children[r],o=l=>l.toLocaleString("en");a.querySelector("p").textContent=s.text,a.querySelector("b").textContent=s.reward,a.querySelector("div i").style.width=`${100*s.have/s.n}%`,a.querySelector("em").textContent=`${o(s.have)} of ${o(s.n)}`})}met(t){let e=Y("goalcard"),n=document.createElement("p"),s=document.createElement("span");n.textContent=t.text,s.className="sparks",s.innerHTML="<i></i>",s.append(`+${t.reward}`),e.replaceChildren(n,s),e.classList.remove("show"),e.offsetWidth,e.classList.add("show")}rival(t,e=!1){this.set("rival",t),Y("rival").classList.toggle("won",e)}hud(t){this.set("score",t.score.toLocaleString("en")),this.set("dist",`${Math.floor(t.s)} m`),this.set("sparks",String(t.sparks));let e=`\xD7${t.multiplier}`;this.cache.mult!==e&&(this.set("mult",e),Y("mult").classList.remove("pop"),Y("mult").offsetWidth,Y("mult").classList.add("pop")),this.cache.health!==t.health&&(this.cache.health=t.health,[...Y("health").children].forEach((a,o)=>a.classList.toggle("out",o>=t.health)),Y("health").setAttribute("aria-label",`${t.health} of 3 flames`),Y("ink").style.opacity=[1,.75,.32,0][t.health]);let n=t.comet>0;Y("ring").style.strokeDasharray=`${Math.round((n?t.comet/t.gear.comet:t.charge)*100)} 100`,Y("flare").classList.toggle("ready",t.charge>=1),Y("speed").style.opacity=n?.9:0;let s=Object.entries(t.power).filter(([,a])=>a>0),r=s.map(([a])=>a).join();this.cache.powers!==r&&(this.cache.powers=r,Y("powers").innerHTML=s.map(([a])=>`<span>${S0[a]}<i id="p-${a}"></i></span>`).join(""));for(let[a,o]of s)Y(`p-${a}`).style.width=a==="bell"?"100%":`${o/t.gear.power[a]*100}%`}camera(t,e,n,{progress:s=0,calibrating:r=!1,lead:a=0,draw:o}={}){let h=Math.max(320,240*t),f=h/t,u=(320-h)/2,d=(240-f)/2,p=g=>u+g/t*h,_=g=>d+g*f,m={};if(n&&!r&&Object.assign(m,{lane:n.lane,l:p(n.centre-n.edge),r:p(n.centre+n.edge),up:_(n.restY-n.reach),down:_(n.restY+n.reach)}),e){let[g,v]=n?[n.vx*a,n.vy*a]:[0,0];m.p=e.flatMap(M=>[Math.round(p((1-M.x)*t+g)),Math.round(_(M.y+v))]),m.fist=!!n?.fist,r&&(m.ring=s)}o?o(m):this.paint(m,320,240)}paint(t,e,n){let s=this.cam;if(s.clearRect(0,0,e,n),"l"in t){let[c,h]=[[0,t.l],[t.l,t.r],[t.r,e]][t.lane];s.fillStyle="#4df0d04d",s.fillRect(c,0,h-c,n),s.strokeStyle="#fff6e6b0",s.lineWidth=2,s.beginPath(),s.moveTo(t.l,0),s.lineTo(t.l,n),s.moveTo(t.r,0),s.lineTo(t.r,n),s.stroke(),s.setLineDash([5,6]),s.beginPath(),s.moveTo(0,t.up),s.lineTo(e,t.up),s.moveTo(0,t.down),s.lineTo(e,t.down),s.stroke(),s.setLineDash([])}if(!t.p)return;let r=c=>[t.p[c*2],t.p[c*2+1]];s.lineCap="round",s.lineWidth=5,s.strokeStyle=t.fist?"#ff4d7d":"#ffb52e",s.beginPath();for(let[c,h]of w0)s.moveTo(...r(c)),s.lineTo(...r(h));s.stroke(),s.fillStyle="#fff6e6";for(let c=0;c<21;c++)s.beginPath(),s.arc(...r(c),3.4,0,7),s.fill();if(!("ring"in t))return;let a=(r(0)[0]+r(9)[0])/2,o=(r(0)[1]+r(9)[1])/2,l=62;s.lineWidth=9,s.strokeStyle="#fff6e660",s.beginPath(),s.arc(a,o,l,0,7),s.stroke(),s.strokeStyle="#4df0d0",s.beginPath(),s.arc(a,o,l,-1.571,-1.571+t.ring*6.284),s.stroke()}};var Pf=0,lu=1,If=2;var Ha=1,Lf=2,Tr=3,ss=0,je=1,Qe=2,Bs=0,Ar=1,Ui=2,cu=3,hu=4,Df=5;var ks=100,Nf=101,Uf=102,Ff=103,Of=104,Bf=200,kf=201,zf=202,Hf=203,uu=204,du=205,Gf=206,Vf=207,Wf=208,Xf=209,qf=210,Yf=211,$f=212,Zf=213,Jf=214,il=0,sl=1,rl=2,fr=3,al=4,ol=5,ll=6,cl=7,Bl=0,Kf=1,jf=2,hi=0,fu=1,pu=2,mu=3,gu=4,xu=5,_u=6,Ga=7;var vu=300,Fi=301,rs=302,Va=303,Wa=304,pr=1e3,On=1001,hl=1002,Ne=1003,kl=1004;var yu=1005;var Ke=1006,Qf=1007;var Oi=1008;var yn=1009,Mu=1010,bu=1011,Rr=1012,zl=1013,Qn=1014,Rn=1015,Cn=1016,Hl=1017,Gl=1018,zs=1020,Su=35902,wu=35899,Eu=1021,Tu=1022,ti=1023,ai=1026,ui=1027,Vl=1028,Wl=1029,as=1030,Xl=1031;var ql=1033,Xa=33776,qa=33777,Ya=33778,$a=33779,Yl=35840,$l=35841,Zl=35842,Jl=35843,Kl=36196,jl=37492,Ql=37496,tc=37488,ec=37489,Za=37490,nc=37491,ic=37808,sc=37809,rc=37810,ac=37811,oc=37812,lc=37813,cc=37814,hc=37815,uc=37816,dc=37817,fc=37818,pc=37819,mc=37820,gc=37821,xc=36492,_c=36494,vc=36495,yc=36283,Mc=36284,Ja=36285,bc=36286;var la=2300,ul=2301,el=2302,Jh=2303,Kh=2400,jh=2401,Qh=2402;var tp=3200;var Sc=0,ep=1,Bi="",dn="srgb",ca="srgb-linear",ha="linear",ve="srgb";var nl=7680;var np=519,ip=512,sp=513,rp=514,Au=515,ap=516,op=517,Ru=518,Cu=519,Pu=35044,Ka=35048;var Iu="300 es",Bn=2e3,mr=2001;function E0(i){for(let t=i.length-1;t>=0;--t)if(i[t]>=65535)return!0;return!1}var T0={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(T0.Float16Array=Float16Array);function A0(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}function ua(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function lp(){let i=ua("canvas");return i.style.display="block",i}var Xd={},gr=null;function da(...i){let t="THREE."+i.shift();gr?gr("log",t,...i):console.log(t,...i)}function cp(i){let t=i[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=i[1];e&&e.isStackTrace?i[0]+=" "+e.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function Vt(...i){i=cp(i);let t="THREE."+i.shift();if(gr)gr("warn",t,...i);else{let e=i[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...i)}}function Gt(...i){i=cp(i);let t="THREE."+i.shift();if(gr)gr("error",t,...i);else{let e=i[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...i)}}function ri(...i){let t=i.join(" ");t in Xd||(Xd[t]=!0,Vt(...i))}function hp(i,t,e){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(t,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:n()}}setTimeout(r,e)})}var up={[il]:il,[rl]:ll,[al]:al,[fr]:ol,[sl]:sl,[ll]:rl,[cl]:cl,[ol]:fr},oi=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[t]===void 0&&(n[t]=[]),n[t].indexOf(e)===-1&&n[t].push(e)}hasEventListener(t,e){let n=this._listeners;return n===void 0?!1:n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){let n=this._listeners;if(n===void 0)return;let s=n[t];if(s!==void 0){let r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let n=e[t.type];if(n!==void 0){t.target=this;let s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,t);t.target=null}}},rn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],qd=1234567,sa=Math.PI/180,xr=180/Math.PI;function ki(){let i=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(rn[i&255]+rn[i>>8&255]+rn[i>>16&255]+rn[i>>24&255]+"-"+rn[t&255]+rn[t>>8&255]+"-"+rn[t>>16&15|64]+rn[t>>24&255]+"-"+rn[e&63|128]+rn[e>>8&255]+"-"+rn[e>>16&255]+rn[e>>24&255]+rn[n&255]+rn[n>>8&255]+rn[n>>16&255]+rn[n>>24&255]).toLowerCase()}function jt(i,t,e){return Math.max(t,Math.min(e,i))}function Lu(i,t){return(i%t+t)%t}function R0(i,t,e,n,s){return n+(i-t)*(s-n)/(e-t)}function C0(i,t,e){return i!==t?(e-i)/(t-i):0}function ra(i,t,e){return(1-e)*i+e*t}function P0(i,t,e,n){return ra(i,t,1-Math.exp(-e*n))}function I0(i,t=1){return t-Math.abs(Lu(i,t*2)-t)}function L0(i,t,e){return i<=t?0:i>=e?1:(i=(i-t)/(e-t),i*i*(3-2*i))}function D0(i,t,e){return i<=t?0:i>=e?1:(i=(i-t)/(e-t),i*i*i*(i*(i*6-15)+10))}function N0(i,t){return i+Math.floor(Math.random()*(t-i+1))}function U0(i,t){return i+Math.random()*(t-i)}function F0(i){return i*(.5-Math.random())}function O0(i){i!==void 0&&(qd=i);let t=qd+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function B0(i){return i*sa}function k0(i){return i*xr}function z0(i){return i>0&&Number.isInteger(i)&&2**Math.round(Math.log2(i))===i}function H0(i){return Math.pow(2,Math.ceil(Math.log2(i)))}function ja(i){return Math.pow(2,Math.floor(Math.log2(i)))}function G0(i,t,e,n,s){let r=Math.cos,a=Math.sin,o=r(e/2),l=a(e/2),c=r((t+n)/2),h=a((t+n)/2),f=r((t-n)/2),u=a((t-n)/2),d=r((n-t)/2),p=a((n-t)/2);switch(s){case"XYX":i.set(o*h,l*f,l*u,o*c);break;case"YZY":i.set(l*u,o*h,l*f,o*c);break;case"ZXZ":i.set(l*f,l*u,o*h,o*c);break;case"XZX":i.set(o*h,l*p,l*d,o*c);break;case"YXY":i.set(l*d,o*h,l*p,o*c);break;case"ZYZ":i.set(l*p,l*d,o*h,o*c);break;default:Vt("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function wc(i){switch(i.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Du(i,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return i;let e=wc(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(i/e,-1)}function Nu(i,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return i;let e=wc(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(i*e)}var zn={DEG2RAD:sa,RAD2DEG:xr,generateUUID:ki,clamp:jt,euclideanModulo:Lu,mapLinear:R0,inverseLerp:C0,lerp:ra,damp:P0,pingpong:I0,smoothstep:L0,smootherstep:D0,randInt:N0,randFloat:U0,randFloatSpread:F0,seededRandom:O0,degToRad:B0,radToDeg:k0,isPowerOfTwo:z0,ceilPowerOfTwo:H0,floorPowerOfTwo:ja,setQuaternionFromProperEuler:G0,normalize:Nu,denormalize:Du},rt=class{static{this.prototype.isVector2=!0}constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,n=this.y,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6],this.y=s[1]*e+s[4]*n+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=jt(this.x,t.x,e.x),this.y=jt(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=jt(this.x,t,e),this.y=jt(this.y,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(jt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(jt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let n=Math.cos(e),s=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*n-a*s+t.x,this.y=r*s+a*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},kn=class{constructor(t=0,e=0,n=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=s}static slerpFlat(t,e,n,s,r,a,o){let l=n[s+0],c=n[s+1],h=n[s+2],f=n[s+3],u=r[a+0],d=r[a+1],p=r[a+2],_=r[a+3];if(f!==_||l!==u||c!==d||h!==p){let m=l*u+c*d+h*p+f*_;m<0&&(u=-u,d=-d,p=-p,_=-_,m=-m);let g=1-o;if(m<.9995){let v=Math.acos(m),M=Math.sin(v);g=Math.sin(g*v)/M,o=Math.sin(o*v)/M,l=l*g+u*o,c=c*g+d*o,h=h*g+p*o,f=f*g+_*o}else{l=l*g+u*o,c=c*g+d*o,h=h*g+p*o,f=f*g+_*o;let v=1/Math.sqrt(l*l+c*c+h*h+f*f);l*=v,c*=v,h*=v,f*=v}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=f}static multiplyQuaternionsFlat(t,e,n,s,r,a){let o=n[s],l=n[s+1],c=n[s+2],h=n[s+3],f=r[a],u=r[a+1],d=r[a+2],p=r[a+3];return t[e]=o*p+h*f+l*d-c*u,t[e+1]=l*p+h*u+c*f-o*d,t[e+2]=c*p+h*d+o*u-l*f,t[e+3]=h*p-o*f-l*u-c*d,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,s){return this._x=t,this._y=e,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let n=t._x,s=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(s/2),f=o(r/2),u=l(n/2),d=l(s/2),p=l(r/2);switch(a){case"XYZ":this._x=u*h*f+c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f-u*d*p;break;case"YXZ":this._x=u*h*f+c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f+u*d*p;break;case"ZXY":this._x=u*h*f-c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f-u*d*p;break;case"ZYX":this._x=u*h*f-c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f+u*d*p;break;case"YZX":this._x=u*h*f+c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f-u*d*p;break;case"XZY":this._x=u*h*f-c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f+u*d*p;break;default:Vt("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let n=e/2,s=Math.sin(n);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,n=e[0],s=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],f=e[10],u=n+o+f;if(u>0){let d=.5/Math.sqrt(u+1);this._w=.25/d,this._x=(h-l)*d,this._y=(r-c)*d,this._z=(a-s)*d}else if(n>o&&n>f){let d=2*Math.sqrt(1+n-o-f);this._w=(h-l)/d,this._x=.25*d,this._y=(s+a)/d,this._z=(r+c)/d}else if(o>f){let d=2*Math.sqrt(1+o-n-f);this._w=(r-c)/d,this._x=(s+a)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+f-n-o);this._w=(a-s)/d,this._x=(r+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;return n<1e-8?(n=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=n):(this._x=0,this._y=-t.z,this._z=t.y,this._w=n)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(jt(this.dot(t),-1,1)))}rotateTowards(t,e){let n=this.angleTo(t);if(n===0)return this;let s=Math.min(1,e/n);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=n*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-n*c,this._z=r*h+a*c+n*l-s*o,this._w=a*h-n*o-s*l-r*c,this._onChangeCallback(),this}slerp(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(n=-n,s=-s,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+n*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+n*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(t),s*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},N=class{static{this.prototype.isVector3=!0}constructor(t=0,e=0,n=0){this.x=t,this.y=e,this.z=n}set(t,e,n){return n===void 0&&(n=this.z),this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Yd.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Yd.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*n+r[6]*s,this.y=r[1]*e+r[4]*n+r[7]*s,this.z=r[2]*e+r[5]*n+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=t.elements,a=1/(r[3]*e+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*e+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*e+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(t){let e=this.x,n=this.y,s=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*s-o*n),h=2*(o*e-r*s),f=2*(r*n-a*e);return this.x=e+l*c+a*f-o*h,this.y=n+l*h+o*c-r*f,this.z=s+l*f+r*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*n+r[8]*s,this.y=r[1]*e+r[5]*n+r[9]*s,this.z=r[2]*e+r[6]*n+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=jt(this.x,t.x,e.x),this.y=jt(this.y,t.y,e.y),this.z=jt(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=jt(this.x,t,e),this.y=jt(this.y,t,e),this.z=jt(this.z,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(jt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let n=t.x,s=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=s*l-r*o,this.y=r*a-n*l,this.z=n*o-s*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return Eh.copy(this).projectOnVector(t),this.sub(Eh)}reflect(t){return this.sub(Eh.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(jt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y,s=this.z-t.z;return e*e+n*n+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){let s=Math.sin(e)*t;return this.x=s*Math.sin(n),this.y=Math.cos(e)*t,this.z=s*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,n=Math.sqrt(1-e*e);return this.x=n*Math.cos(t),this.y=e,this.z=n*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Eh=new N,Yd=new kn,qt=class{static{this.prototype.isMatrix3=!0}constructor(t,e,n,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c)}set(t,e,n,s,r,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=s,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],f=n[7],u=n[2],d=n[5],p=n[8],_=s[0],m=s[3],g=s[6],v=s[1],M=s[4],y=s[7],T=s[2],S=s[5],x=s[8];return r[0]=a*_+o*v+l*T,r[3]=a*m+o*M+l*S,r[6]=a*g+o*y+l*x,r[1]=c*_+h*v+f*T,r[4]=c*m+h*M+f*S,r[7]=c*g+h*y+f*x,r[2]=u*_+d*v+p*T,r[5]=u*m+d*M+p*S,r[8]=u*g+d*y+p*x,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-n*r*h+n*o*l+s*r*c-s*a*l}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],f=h*a-o*c,u=o*l-h*r,d=c*r-a*l,p=e*f+n*u+s*d;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let _=1/p;return t[0]=f*_,t[1]=(s*c-h*n)*_,t[2]=(o*n-s*a)*_,t[3]=u*_,t[4]=(h*e-s*l)*_,t[5]=(s*r-o*e)*_,t[6]=d*_,t[7]=(n*l-c*e)*_,t[8]=(a*e-n*r)*_,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+t,-s*c,s*l,-s*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return ri("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Th.makeScale(t,e)),this}rotate(t){return ri("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Th.makeRotation(-t)),this}translate(t,e){return ri("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Th.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<9;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}},Th=new qt,$d=new qt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Zd=new qt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function V0(){let i={enabled:!0,workingColorSpace:ca,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===ve&&(s.r=Ti(s.r),s.g=Ti(s.g),s.b=Ti(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===ve&&(s.r=dr(s.r),s.g=dr(s.g),s.b=dr(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Bi?ha:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[ca]:{primaries:t,whitePoint:n,transfer:ha,toXYZ:$d,fromXYZ:Zd,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:dn},outputColorSpaceConfig:{drawingBufferColorSpace:dn}},[dn]:{primaries:t,whitePoint:n,transfer:ve,toXYZ:$d,fromXYZ:Zd,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:dn}}}),i}var oe=V0();function Ti(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function dr(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var js,dl=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let n;if(t instanceof HTMLCanvasElement)n=t;else{js===void 0&&(js=ua("canvas")),js.width=t.width,js.height=t.height;let s=js.getContext("2d");t instanceof ImageData?s.putImageData(t,0,0):s.drawImage(t,0,0,t.width,t.height),n=js}return n.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=ua("canvas");e.width=t.width,e.height=t.height;let n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);let s=n.getImageData(0,0,t.width,t.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Ti(r[a]/255)*255;return n.putImageData(s,0,0),e}else if(t.data){let e=t.data.slice(0);for(let n=0;n<e.length;n++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[n]=Math.floor(Ti(e[n]/255)*255):e[n]=Ti(e[n]);return{data:e,width:t.width,height:t.height}}else return Vt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},W0=0,_r=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:W0++}),this.uuid=ki(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(Ah(s[a].image)):r.push(Ah(s[a]))}else r=Ah(s);n.url=r}return e||(t.images[this.uuid]=n),n}};function Ah(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?dl.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(Vt("Texture: Unable to serialize Texture."),{})}var X0=0,Rh=new N,vn=class i extends oi{constructor(t=i.DEFAULT_IMAGE,e=i.DEFAULT_MAPPING,n=On,s=On,r=Ke,a=Oi,o=ti,l=yn,c=i.DEFAULT_ANISOTROPY,h=Bi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:X0++}),this.uuid=ki(),this.name="",this.source=new _r(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new rt(0,0),this.repeat=new rt(1,1),this.center=new rt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new qt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Rh).x}get height(){return this.source.getSize(Rh).y}get depth(){return this.source.getSize(Rh).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let n=t[e];if(n===void 0){Vt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Vt(`Texture.setValues(): property '${e}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),e||(t.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==vu)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case pr:t.x=t.x-Math.floor(t.x);break;case On:t.x=t.x<0?0:1;break;case hl:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case pr:t.y=t.y-Math.floor(t.y);break;case On:t.y=t.y<0?0:1;break;case hl:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};vn.DEFAULT_IMAGE=null;vn.DEFAULT_MAPPING=vu;vn.DEFAULT_ANISOTROPY=1;var Me=class{static{this.prototype.isVector4=!0}constructor(t=0,e=0,n=0,s=1){this.x=t,this.y=e,this.z=n,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,s){return this.x=t,this.y=e,this.z=n,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*e+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*e+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*e+a[7]*n+a[11]*s+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){let e=jt(t.w,-1,1);this.w=2*Math.acos(e);let n=Math.sqrt(1-e*e);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/n,this.y=t.y/n,this.z=t.z/n),this}setAxisAngleFromRotationMatrix(t){let e,n,s,r,l=t.elements,c=l[0],h=l[4],f=l[8],u=l[1],d=l[5],p=l[9],_=l[2],m=l[6],g=l[10];if(Math.abs(h-u)<.01&&Math.abs(f-_)<.01&&Math.abs(p-m)<.01){if(Math.abs(h+u)<.1&&Math.abs(f+_)<.1&&Math.abs(p+m)<.1&&Math.abs(c+d+g-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let M=(c+1)/2,y=(d+1)/2,T=(g+1)/2,S=(h+u)/4,x=(f+_)/4,b=(p+m)/4;return M>y&&M>T?M<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(M),s=S/n,r=x/n):y>T?y<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),n=S/s,r=b/s):T<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(T),n=x/r,s=b/r),this.set(n,s,r,e),this}let v=Math.sqrt((m-p)*(m-p)+(f-_)*(f-_)+(u-h)*(u-h));return Math.abs(v)<.001&&(v=1),this.x=(m-p)/v,this.y=(f-_)/v,this.z=(u-h)/v,this.w=Math.acos((c+d+g-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=jt(this.x,t.x,e.x),this.y=jt(this.y,t.y,e.y),this.z=jt(this.z,t.z,e.z),this.w=jt(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=jt(this.x,t,e),this.y=jt(this.y,t,e),this.z=jt(this.z,t,e),this.w=jt(this.w,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(jt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},fl=class extends oi{constructor(t=1,e=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Ke,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=n.depth,this.scissor=new Me(0,0,t,e),this.scissorTest=!1,this.viewport=new Me(0,0,t,e),this.textures=[];let s=n.count;for(let r=0;r<s;r++)this.textures[r]=new vn({width:t,height:e,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:Ke,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,n=1){if(this.width!==t||this.height!==e||this.depth!==n){this.width=t,this.height=e,this.depth=n;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=t,l.height=e,l.depth=n,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=t,s.image.height=e,s.image.depth=n),this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,n=t.textures.length;e<n;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let s=Object.assign({},t.textures[e].image);this.textures[e].source=new _r(s)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},fn=class extends fl{constructor(t=1,e=1,n={}){super(t,e,n),this.isWebGLRenderTarget=!0}},fa=class extends vn{constructor(t=null,e=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=Ne,this.minFilter=Ne,this.wrapR=On,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var pl=class extends vn{constructor(t=null,e=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=Ne,this.minFilter=Ne,this.wrapR=On,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}};var he=class i{static{this.prototype.isMatrix4=!0}constructor(t,e,n,s,r,a,o,l,c,h,f,u,d,p,_,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c,h,f,u,d,p,_,m)}set(t,e,n,s,r,a,o,l,c,h,f,u,d,p,_,m){let g=this.elements;return g[0]=t,g[4]=e,g[8]=n,g[12]=s,g[1]=r,g[5]=a,g[9]=o,g[13]=l,g[2]=c,g[6]=h,g[10]=f,g[14]=u,g[3]=d,g[7]=p,g[11]=_,g[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new i().fromArray(this.elements)}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){let e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),n.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,n=t.elements,s=1/Qs.setFromMatrixColumn(t,0).length(),r=1/Qs.setFromMatrixColumn(t,1).length(),a=1/Qs.setFromMatrixColumn(t,2).length();return e[0]=n[0]*s,e[1]=n[1]*s,e[2]=n[2]*s,e[3]=0,e[4]=n[4]*r,e[5]=n[5]*r,e[6]=n[6]*r,e[7]=0,e[8]=n[8]*a,e[9]=n[9]*a,e[10]=n[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,n=t.x,s=t.y,r=t.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),f=Math.sin(r);if(t.order==="XYZ"){let u=a*h,d=a*f,p=o*h,_=o*f;e[0]=l*h,e[4]=-l*f,e[8]=c,e[1]=d+p*c,e[5]=u-_*c,e[9]=-o*l,e[2]=_-u*c,e[6]=p+d*c,e[10]=a*l}else if(t.order==="YXZ"){let u=l*h,d=l*f,p=c*h,_=c*f;e[0]=u+_*o,e[4]=p*o-d,e[8]=a*c,e[1]=a*f,e[5]=a*h,e[9]=-o,e[2]=d*o-p,e[6]=_+u*o,e[10]=a*l}else if(t.order==="ZXY"){let u=l*h,d=l*f,p=c*h,_=c*f;e[0]=u-_*o,e[4]=-a*f,e[8]=p+d*o,e[1]=d+p*o,e[5]=a*h,e[9]=_-u*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let u=a*h,d=a*f,p=o*h,_=o*f;e[0]=l*h,e[4]=p*c-d,e[8]=u*c+_,e[1]=l*f,e[5]=_*c+u,e[9]=d*c-p,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let u=a*l,d=a*c,p=o*l,_=o*c;e[0]=l*h,e[4]=_-u*f,e[8]=p*f+d,e[1]=f,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=d*f+p,e[10]=u-_*f}else if(t.order==="XZY"){let u=a*l,d=a*c,p=o*l,_=o*c;e[0]=l*h,e[4]=-f,e[8]=c*h,e[1]=u*f+_,e[5]=a*h,e[9]=d*f-p,e[2]=p*f-d,e[6]=o*h,e[10]=_*f+u}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(q0,t,Y0)}lookAt(t,e,n){let s=this.elements;return wn.subVectors(t,e),wn.lengthSq()===0&&(wn.z=1),wn.normalize(),$i.crossVectors(n,wn),$i.lengthSq()===0&&(Math.abs(n.z)===1?wn.x+=1e-4:wn.z+=1e-4,wn.normalize(),$i.crossVectors(n,wn)),$i.normalize(),Eo.crossVectors(wn,$i),s[0]=$i.x,s[4]=Eo.x,s[8]=wn.x,s[1]=$i.y,s[5]=Eo.y,s[9]=wn.y,s[2]=$i.z,s[6]=Eo.z,s[10]=wn.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],f=n[5],u=n[9],d=n[13],p=n[2],_=n[6],m=n[10],g=n[14],v=n[3],M=n[7],y=n[11],T=n[15],S=s[0],x=s[4],b=s[8],C=s[12],A=s[1],I=s[5],F=s[9],U=s[13],O=s[2],G=s[6],X=s[10],z=s[14],K=s[3],W=s[7],et=s[11],dt=s[15];return r[0]=a*S+o*A+l*O+c*K,r[4]=a*x+o*I+l*G+c*W,r[8]=a*b+o*F+l*X+c*et,r[12]=a*C+o*U+l*z+c*dt,r[1]=h*S+f*A+u*O+d*K,r[5]=h*x+f*I+u*G+d*W,r[9]=h*b+f*F+u*X+d*et,r[13]=h*C+f*U+u*z+d*dt,r[2]=p*S+_*A+m*O+g*K,r[6]=p*x+_*I+m*G+g*W,r[10]=p*b+_*F+m*X+g*et,r[14]=p*C+_*U+m*z+g*dt,r[3]=v*S+M*A+y*O+T*K,r[7]=v*x+M*I+y*G+T*W,r[11]=v*b+M*F+y*X+T*et,r[15]=v*C+M*U+y*z+T*dt,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[4],s=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],f=t[6],u=t[10],d=t[14],p=t[3],_=t[7],m=t[11],g=t[15],v=l*d-c*u,M=o*d-c*f,y=o*u-l*f,T=a*d-c*h,S=a*u-l*h,x=a*f-o*h;return e*(_*v-m*M+g*y)-n*(p*v-m*T+g*S)+s*(p*M-_*T+g*x)-r*(p*y-_*S+m*x)}determinantAffine(){let t=this.elements,e=t[0],n=t[4],s=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-n*(r*h-o*l)+s*(r*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){let s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=n),this}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],f=t[9],u=t[10],d=t[11],p=t[12],_=t[13],m=t[14],g=t[15],v=e*o-n*a,M=e*l-s*a,y=e*c-r*a,T=n*l-s*o,S=n*c-r*o,x=s*c-r*l,b=h*_-f*p,C=h*m-u*p,A=h*g-d*p,I=f*m-u*_,F=f*g-d*_,U=u*g-d*m,O=v*U-M*F+y*I+T*A-S*C+x*b;if(O===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let G=1/O;return t[0]=(o*U-l*F+c*I)*G,t[1]=(s*F-n*U-r*I)*G,t[2]=(_*x-m*S+g*T)*G,t[3]=(u*S-f*x-d*T)*G,t[4]=(l*A-a*U-c*C)*G,t[5]=(e*U-s*A+r*C)*G,t[6]=(m*y-p*x-g*M)*G,t[7]=(h*x-u*y+d*M)*G,t[8]=(a*F-o*A+c*b)*G,t[9]=(n*A-e*F-r*b)*G,t[10]=(p*S-_*y+g*v)*G,t[11]=(f*y-h*S-d*v)*G,t[12]=(o*C-a*I-l*b)*G,t[13]=(e*I-n*C+s*b)*G,t[14]=(_*M-p*T-m*v)*G,t[15]=(h*T-f*M+u*v)*G,this}scale(t){let e=this.elements,n=t.x,s=t.y,r=t.z;return e[0]*=n,e[4]*=s,e[8]*=r,e[1]*=n,e[5]*=s,e[9]*=r,e[2]*=n,e[6]*=s,e[10]*=r,e[3]*=n,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,s))}makeTranslation(t,e,n){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let n=Math.cos(e),s=Math.sin(e),r=1-n,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+n,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+n,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,s,r,a){return this.set(1,n,r,0,t,1,a,0,e,s,1,0,0,0,0,1),this}compose(t,e,n){let s=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,f=o+o,u=r*c,d=r*h,p=r*f,_=a*h,m=a*f,g=o*f,v=l*c,M=l*h,y=l*f,T=n.x,S=n.y,x=n.z;return s[0]=(1-(_+g))*T,s[1]=(d+y)*T,s[2]=(p-M)*T,s[3]=0,s[4]=(d-y)*S,s[5]=(1-(u+g))*S,s[6]=(m+v)*S,s[7]=0,s[8]=(p+M)*x,s[9]=(m-v)*x,s[10]=(1-(u+_))*x,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,n){let s=this.elements;t.x=s[12],t.y=s[13],t.z=s[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),e.identity(),this;let a=Qs.set(s[0],s[1],s[2]).length(),o=Qs.set(s[4],s[5],s[6]).length(),l=Qs.set(s[8],s[9],s[10]).length();r<0&&(a=-a),qn.copy(this);let c=1/a,h=1/o,f=1/l;return qn.elements[0]*=c,qn.elements[1]*=c,qn.elements[2]*=c,qn.elements[4]*=h,qn.elements[5]*=h,qn.elements[6]*=h,qn.elements[8]*=f,qn.elements[9]*=f,qn.elements[10]*=f,e.setFromRotationMatrix(qn),n.x=a,n.y=o,n.z=l,this}makePerspective(t,e,n,s,r,a,o=Bn,l=!1){let c=this.elements,h=2*r/(e-t),f=2*r/(n-s),u=(e+t)/(e-t),d=(n+s)/(n-s),p,_;if(l)p=r/(a-r),_=a*r/(a-r);else if(o===Bn)p=-(a+r)/(a-r),_=-2*a*r/(a-r);else if(o===mr)p=-a/(a-r),_=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=f,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=_,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,n,s,r,a,o=Bn,l=!1){let c=this.elements,h=2/(e-t),f=2/(n-s),u=-(e+t)/(e-t),d=-(n+s)/(n-s),p,_;if(l)p=1/(a-r),_=a/(a-r);else if(o===Bn)p=-2/(a-r),_=-(a+r)/(a-r);else if(o===mr)p=-1/(a-r),_=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=u,c[1]=0,c[5]=f,c[9]=0,c[13]=d,c[2]=0,c[6]=0,c[10]=p,c[14]=_,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<16;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}},Qs=new N,qn=new he,q0=new N(0,0,0),Y0=new N(1,1,1),$i=new N,Eo=new N,wn=new N,Jd=new he,Kd=new kn,Kn=class i{constructor(t=0,e=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,s=this._order){return this._x=t,this._y=e,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){let s=t.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],f=s[2],u=s[6],d=s[10];switch(e){case"XYZ":this._y=Math.asin(jt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-jt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-f,r),this._z=0);break;case"ZXY":this._x=Math.asin(jt(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-f,d),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-jt(f,-1,1)),Math.abs(f)<.9999999?(this._x=Math.atan2(u,d),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(jt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-f,r)):(this._x=0,this._y=Math.atan2(o,d));break;case"XZY":this._z=Math.asin(-jt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,d),this._y=0);break;default:Vt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,n===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,n){return Jd.makeRotationFromQuaternion(t),this.setFromRotationMatrix(Jd,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return Kd.setFromEuler(this),this.setFromQuaternion(Kd,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Kn.DEFAULT_ORDER="XYZ";var pa=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},$0=0,jd=new N,tr=new kn,Mi=new he,To=new N,Kr=new N,Z0=new N,J0=new kn,Qd=new N(1,0,0),tf=new N(0,1,0),ef=new N(0,0,1),nf={type:"added"},K0={type:"removed"},er={type:"childadded",child:null},Ch={type:"childremoved",child:null},Ph=!0,Ih=!0,pn=class i extends oi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:$0++}),this.uuid=ki(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let t=new N,e=new Kn,n=new kn,s=new N(1,1,1);function r(){n.setFromEuler(e,!1)}function a(){e.setFromQuaternion(n,void 0,!1)}e._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new he},normalMatrix:{value:new qt}}),this.matrix=new he,this.matrixWorld=new he,this.matrixAutoUpdate=Ph,this.matrixWorldAutoUpdate=Ih,this.matrixWorldNeedsUpdate=!1,this.layers=new pa,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return tr.setFromAxisAngle(t,e),this.quaternion.multiply(tr),this}rotateOnWorldAxis(t,e){return tr.setFromAxisAngle(t,e),this.quaternion.premultiply(tr),this}rotateX(t){return this.rotateOnAxis(Qd,t)}rotateY(t){return this.rotateOnAxis(tf,t)}rotateZ(t){return this.rotateOnAxis(ef,t)}translateOnAxis(t,e){return jd.copy(t).applyQuaternion(this.quaternion),this.position.add(jd.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(Qd,t)}translateY(t){return this.translateOnAxis(tf,t)}translateZ(t){return this.translateOnAxis(ef,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Mi.copy(this.matrixWorld).invert())}lookAt(t,e,n){t.isVector3?To.copy(t):To.set(t,e,n);let s=this.parent;this.updateWorldMatrix(!0,!1),Kr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Mi.lookAt(Kr,To,this.up):Mi.lookAt(To,Kr,this.up),this.quaternion.setFromRotationMatrix(Mi),s&&(Mi.extractRotation(s.matrixWorld),tr.setFromRotationMatrix(Mi),this.quaternion.premultiply(tr.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(Gt("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(nf),er.child=t,this.dispatchEvent(er),er.child=null):Gt("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(K0),Ch.child=t,this.dispatchEvent(Ch),Ch.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Mi.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Mi.multiply(t.parent.matrixWorld)),t.applyMatrix4(Mi),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(nf),er.child=t,this.dispatchEvent(er),er.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,s=this.children.length;n<s;n++){let a=this.children[n].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,n=[]){this[t]===e&&n.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(t,e,n);return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Kr,t,Z0),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Kr,J0,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,n=t.y,s=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*n-r[8]*s,r[13]+=n-r[1]*e-r[5]*n-r[9]*s,r[14]+=s-r[2]*e-r[6]*n-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].updateMatrixWorld(t)}updateWorldMatrix(t,e,n=!1){let s=this.parent;if(t===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(n=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),e===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,n)}return n}toJSON(t){let e=t===void 0||typeof t=="string",n={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(t))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(t),s.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let f=l[c];r(t.shapes,f)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));s.material=o}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),f=a(t.shapes),u=a(t.skeletons),d=a(t.animations),p=a(t.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),f.length>0&&(n.shapes=f),u.length>0&&(n.skeletons=u),d.length>0&&(n.animations=d),p.length>0&&(n.nodes=p)}return n.object=s,n;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){let s=t.children[n];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return ri('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Ph}static set DEFAULT_MATRIX_AUTO_UPDATE(t){ri('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Ph=t}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return ri('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Ih}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(t){ri('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Ih=t}};pn.DEFAULT_UP=new N(0,1,0);var ln=class extends pn{constructor(){super(),this.isGroup=!0,this.type="Group"}},j0={type:"move"},vr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new ln,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new ln,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new N,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new N),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new ln,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new N,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new N,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,n){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let _ of t.hand.values()){let m=e.getJointPose(_,n),g=this._getHandJoint(c,_);m!==null&&(g.matrix.fromArray(m.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=m.radius),g.visible=m!==null}let h=c.joints["index-finger-tip"],f=c.joints["thumb-tip"],u=h.position.distanceTo(f.position),d=.02,p=.005;c.inputState.pinching&&u>d+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&u<=d-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(s=e.getPose(t.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(j0)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let n=new ln;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}},dp={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Yn={h:0,s:0,l:0},Es={h:0,s:0,l:0};function Lh(i,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?i+(t-i)*6*e:e<1/2?t:e<2/3?i+(t-i)*6*(2/3-e):i}var It=class{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){let s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=dn){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,oe.colorSpaceToWorking(this,e),this}setRGB(t,e,n,s=oe.workingColorSpace){return this.r=t,this.g=e,this.b=n,oe.colorSpaceToWorking(this,s),this}setHSL(t,e,n,s=oe.workingColorSpace){if(t=Lu(t,1),e=jt(e,0,1),n=jt(n,0,1),e===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+e):n+e-n*e,a=2*n-r;this.r=Lh(a,r,t+1/3),this.g=Lh(a,r,t),this.b=Lh(a,r,t-1/3)}return oe.colorSpaceToWorking(this,s),this}setStyle(t,e=dn){function n(r){r!==void 0&&parseFloat(r)<1&&Vt("Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Vt("Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);Vt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=dn){let n=dp[t.toLowerCase()];return n!==void 0?this.setHex(n,e):Vt("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Ti(t.r),this.g=Ti(t.g),this.b=Ti(t.b),this}copyLinearToSRGB(t){return this.r=dr(t.r),this.g=dr(t.g),this.b=dr(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=dn){return oe.workingToColorSpace(an.copy(this),t),Math.round(jt(an.r*255,0,255))*65536+Math.round(jt(an.g*255,0,255))*256+Math.round(jt(an.b*255,0,255))}getHexString(t=dn){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=oe.workingColorSpace){oe.workingToColorSpace(an.copy(this),e);let n=an.r,s=an.g,r=an.b,a=Math.max(n,s,r),o=Math.min(n,s,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let f=a-o;switch(c=h<=.5?f/(a+o):f/(2-a-o),a){case n:l=(s-r)/f+(s<r?6:0);break;case s:l=(r-n)/f+2;break;case r:l=(n-s)/f+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=oe.workingColorSpace){return oe.workingToColorSpace(an.copy(this),e),t.r=an.r,t.g=an.g,t.b=an.b,t}getStyle(t=dn){oe.workingToColorSpace(an.copy(this),t);let e=an.r,n=an.g,s=an.b;return t!==dn?`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(t,e,n){return this.getHSL(Yn),this.setHSL(Yn.h+t,Yn.s+e,Yn.l+n)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){this.getHSL(Yn),t.getHSL(Es),Yn.s===0&&(Yn.h=Es.h),Es.s===0&&(Es.h=Yn.h);let n=ra(Yn.h,Es.h,e),s=ra(Yn.s,Es.s,e),r=ra(Yn.l,Es.l,e);return this.setHSL(n,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,n=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*n+r[6]*s,this.g=r[1]*e+r[4]*n+r[7]*s,this.b=r[2]*e+r[5]*n+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},an=new It;It.NAMES=dp;var ma=class i{constructor(t,e=1,n=1e3){this.isFog=!0,this.name="",this.color=new It(t),this.near=e,this.far=n}clone(){return new i(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},ji=class extends pn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Kn,this.environmentIntensity=1,this.environmentRotation=new Kn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},$n=new N,bi=new N,Dh=new N,Si=new N,nr=new N,ir=new N,sf=new N,Nh=new N,Uh=new N,Fh=new N,Oh=new Me,Bh=new Me,kh=new Me,ga=class i{constructor(t=new N,e=new N,n=new N){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,s){s.subVectors(n,e),$n.subVectors(t,e),s.cross($n);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,n,s,r){$n.subVectors(s,e),bi.subVectors(n,e),Dh.subVectors(t,e);let a=$n.dot($n),o=$n.dot(bi),l=$n.dot(Dh),c=bi.dot(bi),h=bi.dot(Dh),f=a*c-o*o;if(f===0)return r.set(0,0,0),null;let u=1/f,d=(c*l-o*h)*u,p=(a*h-o*l)*u;return r.set(1-d-p,p,d)}static containsPoint(t,e,n,s){return this.getBarycoord(t,e,n,s,Si)===null?!1:Si.x>=0&&Si.y>=0&&Si.x+Si.y<=1}static getInterpolation(t,e,n,s,r,a,o,l){return this.getBarycoord(t,e,n,s,Si)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Si.x),l.addScaledVector(a,Si.y),l.addScaledVector(o,Si.z),l)}static getInterpolatedAttribute(t,e,n,s,r,a){return Oh.setScalar(0),Bh.setScalar(0),kh.setScalar(0),Oh.fromBufferAttribute(t,e),Bh.fromBufferAttribute(t,n),kh.fromBufferAttribute(t,s),a.setScalar(0),a.addScaledVector(Oh,r.x),a.addScaledVector(Bh,r.y),a.addScaledVector(kh,r.z),a}static isFrontFacing(t,e,n,s){return $n.subVectors(n,e),bi.subVectors(t,e),$n.cross(bi).dot(s)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,s){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,n,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return $n.subVectors(this.c,this.b),bi.subVectors(this.a,this.b),$n.cross(bi).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return i.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return i.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,n,s,r){return i.getInterpolation(t,this.a,this.b,this.c,e,n,s,r)}containsPoint(t){return i.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return i.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let n=this.a,s=this.b,r=this.c,a,o;nr.subVectors(s,n),ir.subVectors(r,n),Nh.subVectors(t,n);let l=nr.dot(Nh),c=ir.dot(Nh);if(l<=0&&c<=0)return e.copy(n);Uh.subVectors(t,s);let h=nr.dot(Uh),f=ir.dot(Uh);if(h>=0&&f<=h)return e.copy(s);let u=l*f-h*c;if(u<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),e.copy(n).addScaledVector(nr,a);Fh.subVectors(t,r);let d=nr.dot(Fh),p=ir.dot(Fh);if(p>=0&&d<=p)return e.copy(r);let _=d*c-l*p;if(_<=0&&c>=0&&p<=0)return o=c/(c-p),e.copy(n).addScaledVector(ir,o);let m=h*p-d*f;if(m<=0&&f-h>=0&&d-p>=0)return sf.subVectors(r,s),o=(f-h)/(f-h+(d-p)),e.copy(s).addScaledVector(sf,o);let g=1/(m+_+u);return a=_*g,o=u*g,e.copy(n).addScaledVector(nr,a).addScaledVector(ir,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},li=class{constructor(t=new N(1/0,1/0,1/0),e=new N(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(Zn.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(Zn.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=Zn.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let n=t.geometry;if(n!==void 0){let r=n.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,Zn):Zn.fromBufferAttribute(r,a),Zn.applyMatrix4(t.matrixWorld),this.expandByPoint(Zn);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Ao.copy(t.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Ao.copy(n.boundingBox)),Ao.applyMatrix4(t.matrixWorld),this.union(Ao)}let s=t.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return t.isEmpty()?!1:(this.clampPoint(t.center,Zn),Zn.distanceToSquared(t.center)<=t.radius*t.radius)}intersectsPlane(t){let e,n;return t.normal.x>0?(e=t.normal.x*this.min.x,n=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,n=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z),e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty()||(this.getCenter(jr),Ro.subVectors(this.max,jr),sr.subVectors(t.a,jr),rr.subVectors(t.b,jr),ar.subVectors(t.c,jr),!zh(Q0,sr,rr,ar,Ro)))return!1;Zi.subVectors(rr,sr),Ji.subVectors(ar,rr),Ts.subVectors(sr,ar);let e=[0,-Zi.z,Zi.y,0,-Ji.z,Ji.y,0,-Ts.z,Ts.y,Zi.z,0,-Zi.x,Ji.z,0,-Ji.x,Ts.z,0,-Ts.x,-Zi.y,Zi.x,0,-Ji.y,Ji.x,0,-Ts.y,Ts.x,0];return zh(e,sr,rr,ar,Ro)?(Co.crossVectors(Zi,Ji),e=[Co.x,Co.y,Co.z],zh(e,sr,rr,ar,Ro)):!1}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Zn).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Zn).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(wi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),wi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),wi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),wi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),wi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),wi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),wi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),wi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(wi),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},wi=[new N,new N,new N,new N,new N,new N,new N,new N],Zn=new N,Ao=new li,sr=new N,rr=new N,ar=new N,Zi=new N,Ji=new N,Ts=new N,jr=new N,Ro=new N,Co=new N,As=new N,Q0=[1,0,0,0,1,0,0,0,1];function zh(i,t,e,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){As.fromArray(i,r);let o=s.x*Math.abs(As.x)+s.y*Math.abs(As.y)+s.z*Math.abs(As.z),l=t.dot(As),c=e.dot(As),h=n.dot(As);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var Ve=new N,Po=new rt,tg=0,Ae=class extends oi{constructor(t,e,n=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:tg++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=Pu,this.updateRanges=[],this.gpuType=Rn,this.version=0,this._normalizationScale=t!==void 0?wc(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[n+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)Po.fromBufferAttribute(this,e),Po.applyMatrix3(t),this.setXY(e,Po.x,Po.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)Ve.fromBufferAttribute(this,e),Ve.applyMatrix3(t),this.setXYZ(e,Ve.x,Ve.y,Ve.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)Ve.fromBufferAttribute(this,e),Ve.applyMatrix4(t),this.setXYZ(e,Ve.x,Ve.y,Ve.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)Ve.fromBufferAttribute(this,e),Ve.applyNormalMatrix(t),this.setXYZ(e,Ve.x,Ve.y,Ve.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)Ve.fromBufferAttribute(this,e),Ve.transformDirection(t),this.setXYZ(e,Ve.x,Ve.y,Ve.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];return this.normalized&&(n=this._denormalize(n)),n}setComponent(t,e,n){return this.normalized&&(n=this._normalize(n)),this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n)),this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,s){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Du(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Nu(t,this.array)}};var xa=class extends Ae{constructor(t,e,n){super(new Uint16Array(t),e,n)}};var _a=class extends Ae{constructor(t,e,n){super(new Uint32Array(t),e,n)}};var le=class extends Ae{constructor(t,e,n){super(new Float32Array(t),e,n)}},eg=new li,Qr=new N,Hh=new N,Ai=class{constructor(t=new N,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let n=this.center;e!==void 0?n.copy(e):eg.setFromPoints(t).getCenter(n);let s=0;for(let r=0,a=t.length;r<a;r++)s=Math.max(s,n.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return this.radius>=0&&t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){if(this.isEmpty()||t.isEmpty())return!1;let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let n=this.center.distanceToSquared(t);return e.copy(t),n>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;Qr.subVectors(t,this.center);let e=Qr.lengthSq();if(e>this.radius*this.radius){let n=Math.sqrt(e),s=(n-this.radius)*.5;this.center.addScaledVector(Qr,s/n),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(Hh.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(Qr.copy(t.center).add(Hh)),this.expandByPoint(Qr.copy(t.center).sub(Hh))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},ng=0,Fn=new he,Gh=new pn,or=new N,En=new li,ta=new li,ii=new N,Io=new N,Lo=new N,Ee=class i extends oi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:ng++}),this.uuid=ki(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(E0(t)?_a:xa)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new qt().getNormalMatrix(t);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return Fn.makeRotationFromQuaternion(t),this.applyMatrix4(Fn),this}rotateX(t){return Fn.makeRotationX(t),this.applyMatrix4(Fn),this}rotateY(t){return Fn.makeRotationY(t),this.applyMatrix4(Fn),this}rotateZ(t){return Fn.makeRotationZ(t),this.applyMatrix4(Fn),this}translate(t,e,n){return Fn.makeTranslation(t,e,n),this.applyMatrix4(Fn),this}scale(t,e,n){return Fn.makeScale(t,e,n),this.applyMatrix4(Fn),this}lookAt(t){return Gh.lookAt(t),Gh.updateMatrix(),this.applyMatrix4(Gh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(or).negate(),this.translate(or.x,or.y,or.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let n=[];for(let s=0,r=t.length;s<r;s++){let a=t[s];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new le(n,3))}else{let n=Math.min(t.length,e.count);for(let s=0;s<n;s++){let r=t[s];e.setXYZ(s,r.x,r.y,r.z||0)}t.length>e.count&&Vt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new li);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Gt("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new N(-1/0,-1/0,-1/0),new N(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,s=e.length;n<s;n++){let r=e[n];En.setFromBufferAttribute(r),this.morphTargetsRelative?(Io.addVectors(this.boundingBox.min,En.min),Lo.addVectors(this.boundingBox.max,En.max),this.boundingBox.expandByPoint(Io),this.boundingBox.expandByPoint(Lo)):(this.boundingBox.expandByPoint(En.min),this.boundingBox.expandByPoint(En.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Gt('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Ai);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Gt("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new N,1/0);return}if(t){let n=this.boundingSphere.center;if(En.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];ta.setFromBufferAttribute(o),this.morphTargetsRelative?(Io.addVectors(En.min,ta.min),Lo.addVectors(En.max,ta.max),En.expandByPoint(Io),En.expandByPoint(Lo)):(En.expandByPoint(ta.min),En.expandByPoint(ta.max))}En.getCenter(n);let s=0;for(let r=0,a=t.count;r<a;r++)ii.fromBufferAttribute(t,r),s=Math.max(s,n.distanceToSquared(ii));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)ii.fromBufferAttribute(o,c),l&&(or.fromBufferAttribute(t,c),ii.add(or)),s=Math.max(s,n.distanceToSquared(ii))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&Gt('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){Gt("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=e.position,s=e.normal,r=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==n.count)&&(a=new Ae(new Float32Array(4*n.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(n.count);for(let C=0;C<n.count;C++)o[C]=new N,l[C]=new N;let h=new N,f=new N,u=new N,d=new rt,p=new rt,_=new rt,m=new N,g=new N;function v(C,A,I){c[C]=c[A]=c[I]=1,h.fromBufferAttribute(n,C),f.fromBufferAttribute(n,A),u.fromBufferAttribute(n,I),d.fromBufferAttribute(r,C),p.fromBufferAttribute(r,A),_.fromBufferAttribute(r,I),f.sub(h),u.sub(h),p.sub(d),_.sub(d);let F=1/(p.x*_.y-_.x*p.y);isFinite(F)&&(m.copy(f).multiplyScalar(_.y).addScaledVector(u,-p.y).multiplyScalar(F),g.copy(u).multiplyScalar(p.x).addScaledVector(f,-_.x).multiplyScalar(F),o[C].add(m),o[A].add(m),o[I].add(m),l[C].add(g),l[A].add(g),l[I].add(g))}let M=this.groups;M.length===0&&(M=[{start:0,count:t.count}]);for(let C=0,A=M.length;C<A;++C){let I=M[C],F=I.start,U=I.count;for(let O=F,G=Math.min(t.count,F+U);O<G;O+=3)v(t.getX(O+0),t.getX(O+1),t.getX(O+2))}let y=new N,T=new N,S=new N,x=new N;function b(C){S.fromBufferAttribute(s,C),x.copy(S);let A=o[C];y.copy(A),y.sub(S.multiplyScalar(S.dot(A))).normalize(),y.lengthSq()===0&&(Math.abs(x.x)<.9?y.set(1,0,0):y.set(0,1,0),y.crossVectors(x,y).normalize()),T.crossVectors(x,A);let F=T.dot(l[C])<0?-1:1;a.setXYZW(C,y.x,y.y,y.z,F)}for(let C=0,A=n.count;C<A;++C)c[C]&&b(C);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==e.count)n=new Ae(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let u=0,d=n.count;u<d;u++)n.setXYZ(u,0,0,0);let s=new N,r=new N,a=new N,o=new N,l=new N,c=new N,h=new N,f=new N;if(t)for(let u=0,d=t.count;u<d;u+=3){let p=t.getX(u+0),_=t.getX(u+1),m=t.getX(u+2);s.fromBufferAttribute(e,p),r.fromBufferAttribute(e,_),a.fromBufferAttribute(e,m),h.subVectors(a,r),f.subVectors(s,r),h.cross(f),o.fromBufferAttribute(n,p),l.fromBufferAttribute(n,_),c.fromBufferAttribute(n,m),o.add(h),l.add(h),c.add(h),n.setXYZ(p,o.x,o.y,o.z),n.setXYZ(_,l.x,l.y,l.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let u=0,d=e.count;u<d;u+=3)s.fromBufferAttribute(e,u+0),r.fromBufferAttribute(e,u+1),a.fromBufferAttribute(e,u+2),h.subVectors(a,r),f.subVectors(s,r),h.cross(f),n.setXYZ(u+0,h.x,h.y,h.z),n.setXYZ(u+1,h.x,h.y,h.z),n.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)ii.fromBufferAttribute(t,e),ii.normalize(),t.setXYZ(e,ii.x,ii.y,ii.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,f=o.normalized,u=new c.constructor(l.length*h),d=0,p=0;for(let _=0,m=l.length;_<m;_++){o.isInterleavedBufferAttribute?d=l[_]*o.data.stride+o.offset:d=l[_]*h;for(let g=0;g<h;g++)u[p++]=c[d++]}return new Ae(u,h,f)}if(this.index===null)return Vt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new i,n=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=t(l,n);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,f=c.length;h<f;h++){let u=c[h],d=t(u,n);l.push(d)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let n=this.attributes;for(let l in n){let c=n[l];t.data.attributes[l]=c.toJSON(t.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let f=0,u=c.length;f<u;f++){let d=c[f];h.push(d.toJSON(t.data))}h.length>0&&(s[l]=h,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let n=t.index;n!==null&&this.setIndex(n.clone());let s=t.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(e))}let r=t.morphAttributes;for(let c in r){let h=[],f=r[c];for(let u=0,d=f.length;u<d;u++)h.push(f[u].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let f=a[c];this.addGroup(f.start,f.count,f.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},va=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=Pu,this.updateRanges=[],this.version=0,this.uuid=ki()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,n){t*=this.stride,n*=e.stride;for(let s=0,r=this.stride;s<r;s++)this.array[t+s]=e.array[n+s];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=rf(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=this.array.slice(0).buffer);let n=new this.array.constructor(t.arrayBuffers[e]),s=new this.constructor(n,this.stride);return s.setUsage(this.usage),s}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=rf(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let n={uuid:this.uuid,buffer:e,type:this.array.constructor.name,stride:this.stride};return n.usage=this.usage,n}};function rf(i){return i.buffer._uuid===void 0&&(i.buffer._uuid=ki()),i.byteOffset===0&&i.byteLength===i.buffer.byteLength?i.buffer._uuid:i.buffer._uuid+":"+i.byteOffset+":"+i.byteLength}var un=new N,ya=class i{constructor(t,e,n,s=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=n,this.normalized=s,this._normalizationScale=t!==void 0?wc(t.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,n=this.data.count;e<n;e++)un.fromBufferAttribute(this,e),un.applyMatrix4(t),this.setXYZ(e,un.x,un.y,un.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)un.fromBufferAttribute(this,e),un.applyNormalMatrix(t),this.setXYZ(e,un.x,un.y,un.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)un.fromBufferAttribute(this,e),un.transformDirection(t),this.setXYZ(e,un.x,un.y,un.z);return this}getComponent(t,e){let n=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(n=this._denormalize(n)),n}setComponent(t,e,n){return this.normalized&&(n=this._normalize(n)),this.data.array[t*this.data.stride+this.offset+e]=n,this}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=this._denormalize(e)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=this._denormalize(e)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=this._denormalize(e)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=this._denormalize(e)),e}setXY(t,e,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),n=this._normalize(n)),this.data.array[t+0]=e,this.data.array[t+1]=n,this}setXYZ(t,e,n,s){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=s,this.data.array[t+3]=r,this}clone(t){if(t===void 0){da("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let n=0;n<this.count;n++){let s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[s+r])}return new Ae(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new i(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){da("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let n=0;n<this.count;n++){let s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[s+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Du(t,this.data.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Nu(t,this.data.array)}},Vh=new N,ig=new N,sg=new qt,Jn=class{constructor(t=new N(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,s){return this.normal.set(t,e,n),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){let s=Vh.subVectors(n,e).cross(ig.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,n=!0){let s=t.delta(Vh),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/r;return n===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(s,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let n=e||sg.getNormalMatrix(t),s=this.coplanarPoint(Vh).applyMatrix4(t),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},rg=0,Ri=class extends oi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:rg++}),this.uuid=ki(),this.name="",this.type="Material",this.blending=Ar,this.side=ss,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=uu,this.blendDst=du,this.blendEquation=ks,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new It(0,0,0),this.blendAlpha=0,this.depthFunc=fr,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=np,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=nl,this.stencilZFail=nl,this.stencilZPass=nl,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let n=t[e];if(n===void 0){Vt(`Material: parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Vt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector2&&n&&n.isVector2||s&&s.isEuler&&n&&n.isEuler||s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=s(t.textures),a=s(t.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new It().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance===null?1/0:t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(n=>new Jn().fromJSON(n))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let n=t.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new rt().fromArray(n)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new rt().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,n=null;if(e!==null){let s=e.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=e[r].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}};var Ei=new N,Wh=new N,Do=new N,No=new N,Ma=class{constructor(t=new N,e=new N(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Ei)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let n=e.dot(this.direction);return n<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=Ei.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Ei.copy(this.origin).addScaledVector(this.direction,e),Ei.distanceToSquared(t))}distanceSqToSegment(t,e,n,s){Wh.copy(t).add(e).multiplyScalar(.5),Do.copy(e).sub(t).normalize(),No.copy(this.origin).sub(Wh);let r=t.distanceTo(e)*.5,a=-this.direction.dot(Do),o=No.dot(this.direction),l=-No.dot(Do),c=No.lengthSq(),h=Math.abs(1-a*a),f,u,d,p;if(h>0)if(f=a*l-o,u=a*o-l,p=r*h,f>=0)if(u>=-p)if(u<=p){let _=1/h;f*=_,u*=_,d=f*(f+a*u+2*o)+u*(a*f+u+2*l)+c}else u=r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;else u=-r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;else u<=-p?(f=Math.max(0,-(-a*r+o)),u=f>0?-r:Math.min(Math.max(-r,-l),r),d=-f*f+u*(u+2*l)+c):u<=p?(f=0,u=Math.min(Math.max(-r,-l),r),d=u*(u+2*l)+c):(f=Math.max(0,-(a*r+o)),u=f>0?r:Math.min(Math.max(-r,-l),r),d=-f*f+u*(u+2*l)+c);else u=a>0?-r:r,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,f),s&&s.copy(Wh).addScaledVector(Do,u),d}intersectSphere(t,e){if(t.radius<0)return null;Ei.subVectors(t.center,this.origin);let n=Ei.dot(this.direction),s=Ei.dot(Ei)-n*n,r=t.radius*t.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){let n=this.distanceToPlane(t);return n===null?null:this.at(n,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let n,s,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,f=1/this.direction.z,u=this.origin;return c>=0?(n=(t.min.x-u.x)*c,s=(t.max.x-u.x)*c):(n=(t.max.x-u.x)*c,s=(t.min.x-u.x)*c),h>=0?(r=(t.min.y-u.y)*h,a=(t.max.y-u.y)*h):(r=(t.max.y-u.y)*h,a=(t.min.y-u.y)*h),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),f>=0?(o=(t.min.z-u.z)*f,l=(t.max.z-u.z)*f):(o=(t.max.z-u.z)*f,l=(t.min.z-u.z)*f),n>l||o>s)||((o>n||n!==n)&&(n=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,e)}intersectsBox(t){return this.intersectBox(t,Ei)!==null}intersectTriangle(t,e,n,s,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,f=t.x-a.x,u=t.y-a.y,d=t.z-a.z,p=e.x-a.x,_=e.y-a.y,m=e.z-a.z,g=n.x-a.x,v=n.y-a.y,M=n.z-a.z,y=Math.abs(l),T=Math.abs(c),S=Math.abs(h),x,b,C,A,I,F,U,O,G,X,z,K;if(y>=T&&y>=S?(C=l,F=f,G=p,K=g,l>=0?(x=c,b=h,A=u,I=d,U=_,O=m,X=v,z=M):(x=h,b=c,A=d,I=u,U=m,O=_,X=M,z=v)):T>=S?(C=c,F=u,G=_,K=v,c>=0?(x=h,b=l,A=d,I=f,U=m,O=p,X=M,z=g):(x=l,b=h,A=f,I=d,U=p,O=m,X=g,z=M)):(C=h,F=d,G=m,K=M,h>=0?(x=l,b=c,A=f,I=u,U=p,O=_,X=g,z=v):(x=c,b=l,A=u,I=f,U=_,O=p,X=v,z=g)),C===0)return null;let W=x/C,et=b/C,dt=1/C,wt=A-W*F,$t=I-et*F,$=U-W*G,_t=O-et*G,Tt=X-W*K,Ot=z-et*K,vt=Tt*_t-Ot*$,Bt=wt*Ot-$t*Tt,Re=$*$t-_t*wt;if(s){if(vt<0||Bt<0||Re<0)return null}else if((vt<0||Bt<0||Re<0)&&(vt>0||Bt>0||Re>0))return null;let kt=vt+Bt+Re;if(kt===0)return null;let te=dt*(vt*F+Bt*G+Re*K);return(kt>0?te<0:te>0)?null:this.at(te/kt,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},jn=class extends Ri{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new It(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Kn,this.combine=Bl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},af=new he,Rs=new Ma,Uo=new Ai,of=new N,Fo=new N,Oo=new N,Bo=new N,lf=new N,cf=new N,hf=new N,ko=new rt,zo=new rt,Ho=new rt,Xh=new Me,Go=new Me,uf=new N,Vo=new N,ce=class extends pn{constructor(t=new Ee,e=new jn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this.count=t.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){return this.getVertexAttribute("position",t,e)}getVertexAttribute(t,e,n){let s=this.geometry,r=s.attributes[t],a=s.morphAttributes[t],o=s.morphTargetsRelative;n.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(a&&l){Go.setScalar(0);for(let c=0,h=a.length;c<h;c++){let f=l[c];f!==0&&(Xh.fromBufferAttribute(a[c],e),o?Go.addScaledVector(Xh,f):Go.addScaledVector(Xh.sub(n),f))}n.add(Go)}return n}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),Uo.copy(n.boundingSphere),Uo.applyMatrix4(r),Rs.copy(t.ray).recast(t.near),!(Uo.containsPoint(Rs.origin)===!1&&(Rs.intersectSphere(Uo,of)===null||Rs.origin.distanceToSquared(of)>(t.far-t.near)**2))&&(af.copy(r).invert(),Rs.copy(t.ray).applyMatrix4(af),!(n.boundingBox!==null&&Rs.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(t,e,Rs)))}_computeIntersections(t,e,n){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,f=r.attributes.normal,u=r.groups,d=r.drawRange;if(o!==null)if(Array.isArray(a))for(let p=0,_=u.length;p<_;p++){let m=u[p],g=a[m.materialIndex],v=Math.max(m.start,d.start),M=Math.min(o.count,Math.min(m.start+m.count,d.start+d.count));for(let y=v,T=M;y<T;y+=3){let S=o.getX(y),x=o.getX(y+1),b=o.getX(y+2);s=Wo(this,g,t,n,c,h,f,S,x,b),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{let p=Math.max(0,d.start),_=Math.min(o.count,d.start+d.count);for(let m=p,g=_;m<g;m+=3){let v=o.getX(m),M=o.getX(m+1),y=o.getX(m+2);s=Wo(this,a,t,n,c,h,f,v,M,y),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let p=0,_=u.length;p<_;p++){let m=u[p],g=a[m.materialIndex],v=Math.max(m.start,d.start),M=Math.min(l.count,Math.min(m.start+m.count,d.start+d.count));for(let y=v,T=M;y<T;y+=3){let S=y,x=y+1,b=y+2;s=Wo(this,g,t,n,c,h,f,S,x,b),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{let p=Math.max(0,d.start),_=Math.min(l.count,d.start+d.count);for(let m=p,g=_;m<g;m+=3){let v=m,M=m+1,y=m+2;s=Wo(this,a,t,n,c,h,f,v,M,y),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}}};function ag(i,t,e,n,s,r,a,o){let l;if(t.side===je?l=n.intersectTriangle(a,r,s,!0,o):l=n.intersectTriangle(s,r,a,t.side===ss,o),l===null)return null;Vo.copy(o),Vo.applyMatrix4(i.matrixWorld);let c=e.ray.origin.distanceTo(Vo);return c<e.near||c>e.far?null:{distance:c,point:Vo.clone(),object:i}}function Wo(i,t,e,n,s,r,a,o,l,c){i.getVertexAttribute("position",o,Fo),i.getVertexAttribute("position",l,Oo),i.getVertexAttribute("position",c,Bo);let h=ag(i,t,e,n,Fo,Oo,Bo,uf);if(h){let f=new N;ga.getBarycoord(uf,Fo,Oo,Bo,f),s&&(i.getVertexAttribute("uv",o,ko),i.getVertexAttribute("uv",l,zo),i.getVertexAttribute("uv",c,Ho),h.uv=new rt().addScaledVector(ko,f.x).addScaledVector(zo,f.y).addScaledVector(Ho,f.z)),r&&(i.getVertexAttribute("uv1",o,ko),i.getVertexAttribute("uv1",l,zo),i.getVertexAttribute("uv1",c,Ho),h.uv1=new rt().addScaledVector(ko,f.x).addScaledVector(zo,f.y).addScaledVector(Ho,f.z)),a&&(i.getVertexAttribute("normal",o,lf),i.getVertexAttribute("normal",l,cf),i.getVertexAttribute("normal",c,hf),h.normal=new N().addScaledVector(lf,f.x).addScaledVector(cf,f.y).addScaledVector(hf,f.z),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let u={a:o,b:l,c,normal:new N,materialIndex:0};ga.getNormal(Fo,Oo,Bo,u.normal),h.face=u,h.barycoord=f}return h}var Is=class extends vn{constructor(t=null,e=1,n=1,s,r,a,o,l,c=Ne,h=Ne,f,u){super(null,a,o,l,c,h,s,r,f,u),this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var ba=class extends Ae{constructor(t,e,n,s=1){super(t,e,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},lr=new he,df=new he,Xo=[],ff=new li,og=new he,ea=new ce,na=new Ai,Ci=class extends ce{constructor(t,e,n){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new ba(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<n;s++)this.setMatrixAt(s,og)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new li),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,lr),ff.copy(t.boundingBox).applyMatrix4(lr),this.boundingBox.union(ff)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new Ai),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,lr),na.copy(t.boundingSphere).applyMatrix4(lr),this.boundingSphere.union(na)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),this.morphTexture=t.morphTexture!==null?t.morphTexture.clone():null,this.instanceColor=t.instanceColor!==null?t.instanceColor.clone():null,this.count=t.count,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){let n=e.morphTargetInfluences,s=this.morphTexture.source.data.data,r=n.length+1,a=t*r+1;for(let o=0;o<n.length;o++)n[o]=s[a+o]}raycast(t,e){let n=this.matrixWorld,s=this.count;if(ea.geometry=this.geometry,ea.material=this.material,ea.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),na.copy(this.boundingSphere),na.applyMatrix4(n),t.ray.intersectsSphere(na)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,lr),df.multiplyMatrices(n,lr),ea.matrixWorld=df,ea.raycast(t,Xo);for(let a=0,o=Xo.length;a<o;a++){let l=Xo[a];l.instanceId=r,l.object=this,e.push(l)}Xo.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new ba(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){let n=e.morphTargetInfluences,s=n.length+1;this.morphTexture===null&&(this.morphTexture=new Is(new Float32Array(s*this.count),s,this.count,Vl,Rn));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<n.length;c++)a+=n[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=s*t;return r[l]=o,r.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},Cs=new Ai,lg=new rt(.5,.5),qo=new N,Qi=class{constructor(t=new Jn,e=new Jn,n=new Jn,s=new Jn,r=new Jn,a=new Jn){this.planes=[t,e,n,s,r,a]}set(t,e,n,s,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=Bn,n=!1){let s=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],f=r[5],u=r[6],d=r[7],p=r[8],_=r[9],m=r[10],g=r[11],v=r[12],M=r[13],y=r[14],T=r[15];if(s[0].setComponents(c-a,d-h,g-p,T-v).normalize(),s[1].setComponents(c+a,d+h,g+p,T+v).normalize(),s[2].setComponents(c+o,d+f,g+_,T+M).normalize(),s[3].setComponents(c-o,d-f,g-_,T-M).normalize(),n)s[4].setComponents(l,u,m,y).normalize(),s[5].setComponents(c-l,d-u,g-m,T-y).normalize();else if(s[4].setComponents(c-l,d-u,g-m,T-y).normalize(),e===Bn)s[5].setComponents(c+l,d+u,g+m,T+y).normalize();else if(e===mr)s[5].setComponents(l,u,m,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),Cs.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),Cs.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(Cs)}intersectsSprite(t){Cs.center.set(0,0,0);let e=lg.distanceTo(t.center);return Cs.radius=.7071067811865476+e,Cs.applyMatrix4(t.matrixWorld),this.intersectsSphere(Cs)}intersectsSphere(t){let e=this.planes,n=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(t){let e=this.planes;for(let n=0;n<6;n++){let s=e[n];if(qo.x=s.normal.x>0?t.max.x:t.min.x,qo.y=s.normal.y>0?t.max.y:t.min.y,qo.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(qo)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},pf=new he,ml=class i{constructor(){this.coordinateSystem=Bn,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,n=this._frustums;for(let s=0;s<e.length;s++){let r=e[s];pf.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[s]===void 0&&(n[s]=new Qi),n[s].setFromProjectionMatrix(pf,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,n=t._frustums;for(let s=0;s<t._count;s++)e[s]===void 0&&(e[s]=new Qi),e[s].copy(n[s]);return this._count=t._count,this}clone(){return new i().copy(this)}};var gl=class extends Ri{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new It(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},mf=new he,tu=new Ma,Yo=new Ai,$o=new N,Pi=class extends pn{constructor(t=new Ee,e=new gl){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,s=this.matrixWorld,r=t.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Yo.copy(n.boundingSphere),Yo.applyMatrix4(s),Yo.radius+=r,t.ray.intersectsSphere(Yo)===!1)return;mf.copy(s).invert(),tu.copy(t.ray).applyMatrix4(mf);let o=r/s.getMaxScaleOnAxis(),l=o*o,c=n.index,f=n.attributes.position;if(c!==null){let u=Math.max(0,a.start),d=Math.min(c.count,a.start+a.count);for(let p=u,_=d;p<_;p++){let m=c.getX(p);$o.fromBufferAttribute(f,m),gf($o,m,l,s,t,e,this)}}else{let u=Math.max(0,a.start),d=Math.min(f.count,a.start+a.count);for(let p=u,_=d;p<_;p++)$o.fromBufferAttribute(f,p),gf($o,p,l,s,t,e,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function gf(i,t,e,n,s,r,a){let o=tu.distanceSqToPoint(i);if(o<e){let l=new N;tu.closestPointToPoint(i,l),l.applyMatrix4(n);let c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:t,face:null,faceIndex:null,barycoord:null,object:a})}}var Sa=class extends vn{constructor(t=[],e=Fi,n,s,r,a,o,l,c,h){super(t,e,n,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}};var Ii=class extends vn{constructor(t,e,n=Qn,s,r,a,o=Ne,l=Ne,c,h=ai,f=1){if(h!==ai&&h!==ui)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let u={width:t,height:e,depth:f};super(u,s,r,a,o,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new _r(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},wa=class extends Ii{constructor(t,e=Qn,n=Fi,s,r,a=Ne,o=Ne,l,c=ai){let h={width:t,height:t,depth:1},f=[h,h,h,h,h,h];super(t,t,e,n,s,r,a,o,l,c),this.image=f,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},Ea=class extends vn{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},ci=class i extends Ee{constructor(t=1,e=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],f=[],u=0,d=0;p("z","y","x",-1,-1,n,e,t,a,r,0),p("z","y","x",1,-1,n,e,-t,a,r,1),p("x","z","y",1,1,t,n,e,s,a,2),p("x","z","y",1,-1,t,n,-e,s,a,3),p("x","y","z",1,-1,t,e,n,s,r,4),p("x","y","z",-1,-1,t,e,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new le(c,3)),this.setAttribute("normal",new le(h,3)),this.setAttribute("uv",new le(f,2));function p(_,m,g,v,M,y,T,S,x,b,C){let A=y/x,I=T/b,F=y/2,U=T/2,O=S/2,G=x+1,X=b+1,z=0,K=0,W=new N;for(let et=0;et<X;et++){let dt=et*I-U;for(let wt=0;wt<G;wt++){let $t=wt*A-F;W[_]=$t*v,W[m]=dt*M,W[g]=O,c.push(W.x,W.y,W.z),W[_]=0,W[m]=0,W[g]=S>0?1:-1,h.push(W.x,W.y,W.z),f.push(wt/x),f.push(1-et/b),z+=1}}for(let et=0;et<b;et++)for(let dt=0;dt<x;dt++){let wt=u+dt+G*et,$t=u+dt+G*(et+1),$=u+(dt+1)+G*(et+1),_t=u+(dt+1)+G*et;l.push(wt,$t,_t),l.push($t,$,_t),K+=6}o.addGroup(d,K,C),d+=K,u+=z}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}};var Li=class i extends Ee{constructor(t=1,e=32,n=0,s=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:t,segments:e,thetaStart:n,thetaLength:s},e=Math.max(3,e);let r=[],a=[],o=[],l=[],c=new N,h=new rt;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let f=0,u=3;f<=e;f++,u+=3){let d=n+f/e*s;c.x=t*Math.cos(d),c.y=t*Math.sin(d),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[u]/t+1)/2,h.y=(a[u+1]/t+1)/2,l.push(h.x,h.y)}for(let f=1;f<=e;f++)r.push(f,f+1,0);this.setIndex(r),this.setAttribute("position",new le(a,3)),this.setAttribute("normal",new le(o,3)),this.setAttribute("uv",new le(l,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.segments,t.thetaStart,t.thetaLength)}},ts=class i extends Ee{constructor(t=1,e=1,n=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:n,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],f=[],u=[],d=[],p=0,_=[],m=n/2,g=0;v(),a===!1&&(t>0&&M(!0),e>0&&M(!1)),this.setIndex(h),this.setAttribute("position",new le(f,3)),this.setAttribute("normal",new le(u,3)),this.setAttribute("uv",new le(d,2));function v(){let y=new N,T=new N,S=0,x=(e-t)/n;for(let b=0;b<=r;b++){let C=[],A=b/r,I=A*(e-t)+t;for(let F=0;F<=s;F++){let U=F/s,O=U*l+o,G=Math.sin(O),X=Math.cos(O);T.x=I*G,T.y=-A*n+m,T.z=I*X,f.push(T.x,T.y,T.z),y.set(G,x,X).normalize(),u.push(y.x,y.y,y.z),d.push(U,1-A),C.push(p++)}_.push(C)}for(let b=0;b<s;b++)for(let C=0;C<r;C++){let A=_[C][b],I=_[C+1][b],F=_[C+1][b+1],U=_[C][b+1];(t>0||C!==0)&&(h.push(A,I,U),S+=3),(e>0||C!==r-1)&&(h.push(I,F,U),S+=3)}c.addGroup(g,S,0),g+=S}function M(y){let T=p,S=new rt,x=new N,b=0,C=y===!0?t:e,A=y===!0?1:-1;for(let F=1;F<=s;F++)f.push(0,m*A,0),u.push(0,A,0),d.push(.5,.5),p++;let I=p;for(let F=0;F<=s;F++){let O=F/s*l+o,G=Math.cos(O),X=Math.sin(O);x.x=C*X,x.y=m*A,x.z=C*G,f.push(x.x,x.y,x.z),u.push(0,A,0),S.x=G*.5+.5,S.y=X*.5*A+.5,d.push(S.x,S.y),p++}for(let F=0;F<s;F++){let U=T+F,O=I+F;y===!0?h.push(O,O+1,U):h.push(O+1,O,U),b+=3}c.addGroup(g,b,y===!0?1:2),g+=b}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},yr=class i extends ts{constructor(t=1,e=1,n=32,s=1,r=!1,a=0,o=Math.PI*2){super(0,t,e,n,s,r,a,o),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:n,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(t){return new i(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},Ta=class i extends Ee{constructor(t=[],e=[],n=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:n,detail:s};let r=[],a=[];o(s),c(n),h(),this.setAttribute("position",new le(r,3)),this.setAttribute("normal",new le(r.slice(),3)),this.setAttribute("uv",new le(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(v){let M=new N,y=new N,T=new N;for(let S=0;S<e.length;S+=3)d(e[S+0],M),d(e[S+1],y),d(e[S+2],T),l(M,y,T,v)}function l(v,M,y,T){let S=T+1,x=[];for(let b=0;b<=S;b++){x[b]=[];let C=v.clone().lerp(y,b/S),A=M.clone().lerp(y,b/S),I=S-b;for(let F=0;F<=I;F++)F===0&&b===S?x[b][F]=C:x[b][F]=C.clone().lerp(A,F/I)}for(let b=0;b<S;b++)for(let C=0;C<2*(S-b)-1;C++){let A=Math.floor(C/2);C%2===0?(u(x[b][A+1]),u(x[b+1][A]),u(x[b][A])):(u(x[b][A+1]),u(x[b+1][A+1]),u(x[b+1][A]))}}function c(v){let M=new N;for(let y=0;y<r.length;y+=3)M.x=r[y+0],M.y=r[y+1],M.z=r[y+2],M.normalize().multiplyScalar(v),r[y+0]=M.x,r[y+1]=M.y,r[y+2]=M.z}function h(){let v=new N;for(let M=0;M<r.length;M+=3){v.x=r[M+0],v.y=r[M+1],v.z=r[M+2];let y=m(v)/2/Math.PI+.5,T=g(v)/Math.PI+.5;a.push(y,1-T)}p(),f()}function f(){for(let v=0;v<a.length;v+=6){let M=a[v+0],y=a[v+2],T=a[v+4],S=Math.max(M,y,T),x=Math.min(M,y,T);S>.9&&x<.1&&(M<.2&&(a[v+0]+=1),y<.2&&(a[v+2]+=1),T<.2&&(a[v+4]+=1))}}function u(v){r.push(v.x,v.y,v.z)}function d(v,M){let y=v*3;M.x=t[y+0],M.y=t[y+1],M.z=t[y+2]}function p(){let v=new N,M=new N,y=new N,T=new N,S=new rt,x=new rt,b=new rt;for(let C=0,A=0;C<r.length;C+=9,A+=6){v.set(r[C+0],r[C+1],r[C+2]),M.set(r[C+3],r[C+4],r[C+5]),y.set(r[C+6],r[C+7],r[C+8]),S.set(a[A+0],a[A+1]),x.set(a[A+2],a[A+3]),b.set(a[A+4],a[A+5]),T.copy(v).add(M).add(y).divideScalar(3);let I=m(T);_(S,A+0,v,I),_(x,A+2,M,I),_(b,A+4,y,I)}}function _(v,M,y,T){T<0&&v.x===1&&(a[M]=v.x-1),y.x===0&&y.z===0&&(a[M]=T/2/Math.PI+.5)}function m(v){return Math.atan2(v.z,-v.x)}function g(v){return Math.atan2(-v.y,Math.sqrt(v.x*v.x+v.z*v.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.vertices,t.indices,t.radius,t.detail)}};var Tn=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){Vt("Curve: .getPoint() not implemented.")}getPointAt(t,e){let n=this.getUtoTmapping(t);return this.getPoint(n,e)}getPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return e}getSpacedPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPointAt(n/t));return e}getLength(){let t=this.getLengths();return t[t.length-1]}getLengths(t=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===t+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let e=[],n,s=this.getPoint(0),r=0;e.push(0);for(let a=1;a<=t;a++)n=this.getPoint(a/t),r+=n.distanceTo(s),e.push(r),s=n;return this.cacheArcLengths=e,e}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(t,e=null){let n=this.getLengths(),s=0,r=n.length,a;e?a=e:a=t*n[r-1];let o=0,l=r-1,c;for(;o<=l;)if(s=Math.floor(o+(l-o)/2),c=n[s]-a,c<0)o=s+1;else if(c>0)l=s-1;else{l=s;break}if(s=l,n[s]===a)return s/(r-1);let h=n[s],u=n[s+1]-h,d=(a-h)/u;return(s+d)/(r-1)}getTangent(t,e){let s=t-1e-4,r=t+1e-4;s<0&&(s=0),r>1&&(r=1);let a=this.getPoint(s),o=this.getPoint(r),l=e||(a.isVector2?new rt:new N);return l.copy(o).sub(a).normalize(),l}getTangentAt(t,e){let n=this.getUtoTmapping(t);return this.getTangent(n,e)}computeFrenetFrames(t,e=!1){let n=new N,s=[],r=[],a=[],o=new N,l=new he;for(let d=0;d<=t;d++){let p=d/t;s[d]=this.getTangentAt(p,new N)}r[0]=new N,a[0]=new N;let c=Number.MAX_VALUE,h=Math.abs(s[0].x),f=Math.abs(s[0].y),u=Math.abs(s[0].z);h<=c&&(c=h,n.set(1,0,0)),f<=c&&(c=f,n.set(0,1,0)),u<=c&&n.set(0,0,1),o.crossVectors(s[0],n).normalize(),r[0].crossVectors(s[0],o),a[0].crossVectors(s[0],r[0]);for(let d=1;d<=t;d++){if(r[d]=r[d-1].clone(),a[d]=a[d-1].clone(),o.crossVectors(s[d-1],s[d]),o.length()>Number.EPSILON){o.normalize();let p=Math.acos(jt(s[d-1].dot(s[d]),-1,1));r[d].applyMatrix4(l.makeRotationAxis(o,p))}a[d].crossVectors(s[d],r[d])}if(e===!0){let d=Math.acos(jt(r[0].dot(r[t]),-1,1));d/=t,s[0].dot(o.crossVectors(r[0],r[t]))>0&&(d=-d);for(let p=1;p<=t;p++)r[p].applyMatrix4(l.makeRotationAxis(s[p],d*p)),a[p].crossVectors(s[p],r[p])}return{tangents:s,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(t){return this.arcLengthDivisions=t.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let t={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return t.arcLengthDivisions=this.arcLengthDivisions,t.type=this.type,t}fromJSON(t){return this.arcLengthDivisions=t.arcLengthDivisions,this.cacheArcLengths=null,this}},Mr=class extends Tn{constructor(t=0,e=0,n=1,s=1,r=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=t,this.aY=e,this.xRadius=n,this.yRadius=s,this.aStartAngle=r,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(t,e=new rt){let n=e,s=Math.PI*2,r=this.aEndAngle-this.aStartAngle,a=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=s;for(;r>s;)r-=s;r<Number.EPSILON&&(a?r=0:r=s),this.aClockwise===!0&&!a&&(r===s?r=-s:r=r-s);let o=this.aStartAngle+t*r,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),f=Math.sin(this.aRotation),u=l-this.aX,d=c-this.aY;l=u*h-d*f+this.aX,c=u*f+d*h+this.aY}return n.set(l,c)}copy(t){return super.copy(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}toJSON(){let t=super.toJSON();return t.aX=this.aX,t.aY=this.aY,t.xRadius=this.xRadius,t.yRadius=this.yRadius,t.aStartAngle=this.aStartAngle,t.aEndAngle=this.aEndAngle,t.aClockwise=this.aClockwise,t.aRotation=this.aRotation,t}fromJSON(t){return super.fromJSON(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}},xl=class extends Mr{constructor(t,e,n,s,r,a){super(t,e,n,n,s,r,a),this.isArcCurve=!0,this.type="ArcCurve"}};function Uu(){let i=0,t=0,e=0,n=0;function s(r,a,o,l){i=r,t=o,e=-3*r+3*a-2*o-l,n=2*r-2*a+o+l}return{initCatmullRom:function(r,a,o,l,c){s(a,o,c*(o-r),c*(l-a))},initNonuniformCatmullRom:function(r,a,o,l,c,h,f){let u=(a-r)/c-(o-r)/(c+h)+(o-a)/h,d=(o-a)/h-(l-a)/(h+f)+(l-o)/f;u*=h,d*=h,s(a,o,u,d)},calc:function(r){let a=r*r,o=a*r;return i+t*r+e*a+n*o}}}var xf=new N,_f=new N,qh=new Uu,Yh=new Uu,$h=new Uu,_l=class extends Tn{constructor(t=[],e=!1,n="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=t,this.closed=e,this.curveType=n,this.tension=s}getPoint(t,e=new N){let n=e,s=this.points,r=s.length,a=(r-(this.closed?0:1))*t,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:l===0&&o===r-1&&(o=r-2,l=1);let c,h;this.closed||o>0?c=s[(o-1)%r]:(_f.subVectors(s[0],s[1]).add(s[0]),c=_f);let f=s[o%r],u=s[(o+1)%r];if(this.closed||o+2<r?h=s[(o+2)%r]:(xf.subVectors(s[r-1],s[r-2]).add(s[r-1]),h=xf),this.curveType==="centripetal"||this.curveType==="chordal"){let d=this.curveType==="chordal"?.5:.25,p=Math.pow(c.distanceToSquared(f),d),_=Math.pow(f.distanceToSquared(u),d),m=Math.pow(u.distanceToSquared(h),d);_<1e-4&&(_=1),p<1e-4&&(p=_),m<1e-4&&(m=_),qh.initNonuniformCatmullRom(c.x,f.x,u.x,h.x,p,_,m),Yh.initNonuniformCatmullRom(c.y,f.y,u.y,h.y,p,_,m),$h.initNonuniformCatmullRom(c.z,f.z,u.z,h.z,p,_,m)}else this.curveType==="catmullrom"&&(qh.initCatmullRom(c.x,f.x,u.x,h.x,this.tension),Yh.initCatmullRom(c.y,f.y,u.y,h.y,this.tension),$h.initCatmullRom(c.z,f.z,u.z,h.z,this.tension));return n.set(qh.calc(l),Yh.calc(l),$h.calc(l)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(s.clone())}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let s=this.points[e];t.points.push(s.toArray())}return t.closed=this.closed,t.curveType=this.curveType,t.tension=this.tension,t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(new N().fromArray(s))}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}};function vf(i,t,e,n,s){let r=(n-t)*.5,a=(s-e)*.5,o=i*i,l=i*o;return(2*e-2*n+r+a)*l+(-3*e+3*n-2*r-a)*o+r*i+e}function cg(i,t){let e=1-i;return e*e*t}function hg(i,t){return 2*(1-i)*i*t}function ug(i,t){return i*i*t}function aa(i,t,e,n){return cg(i,t)+hg(i,e)+ug(i,n)}function dg(i,t){let e=1-i;return e*e*e*t}function fg(i,t){let e=1-i;return 3*e*e*i*t}function pg(i,t){return 3*(1-i)*i*i*t}function mg(i,t){return i*i*i*t}function oa(i,t,e,n,s){return dg(i,t)+fg(i,e)+pg(i,n)+mg(i,s)}var Aa=class extends Tn{constructor(t=new rt,e=new rt,n=new rt,s=new rt){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=t,this.v1=e,this.v2=n,this.v3=s}getPoint(t,e=new rt){let n=e,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(oa(t,s.x,r.x,a.x,o.x),oa(t,s.y,r.y,a.y,o.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},vl=class extends Tn{constructor(t=new N,e=new N,n=new N,s=new N){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=t,this.v1=e,this.v2=n,this.v3=s}getPoint(t,e=new N){let n=e,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(oa(t,s.x,r.x,a.x,o.x),oa(t,s.y,r.y,a.y,o.y),oa(t,s.z,r.z,a.z,o.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},Ra=class extends Tn{constructor(t=new rt,e=new rt){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=t,this.v2=e}getPoint(t,e=new rt){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new rt){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},yl=class extends Tn{constructor(t=new N,e=new N){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=t,this.v2=e}getPoint(t,e=new N){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new N){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Ca=class extends Tn{constructor(t=new rt,e=new rt,n=new rt){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new rt){let n=e,s=this.v0,r=this.v1,a=this.v2;return n.set(aa(t,s.x,r.x,a.x),aa(t,s.y,r.y,a.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Ml=class extends Tn{constructor(t=new N,e=new N,n=new N){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new N){let n=e,s=this.v0,r=this.v1,a=this.v2;return n.set(aa(t,s.x,r.x,a.x),aa(t,s.y,r.y,a.y),aa(t,s.z,r.z,a.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Pa=class extends Tn{constructor(t=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=t}getPoint(t,e=new rt){let n=e,s=this.points,r=(s.length-1)*t,a=Math.floor(r),o=r-a,l=s[a===0?a:a-1],c=s[a],h=s[a>s.length-2?s.length-1:a+1],f=s[a>s.length-3?s.length-1:a+2];return n.set(vf(o,l.x,c.x,h.x,f.x),vf(o,l.y,c.y,h.y,f.y)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(s.clone())}return this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let s=this.points[e];t.points.push(s.toArray())}return t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(new rt().fromArray(s))}return this}},eu=Object.freeze({__proto__:null,ArcCurve:xl,CatmullRomCurve3:_l,CubicBezierCurve:Aa,CubicBezierCurve3:vl,EllipseCurve:Mr,LineCurve:Ra,LineCurve3:yl,QuadraticBezierCurve:Ca,QuadraticBezierCurve3:Ml,SplineCurve:Pa}),bl=class extends Tn{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(t){this.curves.push(t)}closePath(){let t=this.curves[0].getPoint(0),e=this.curves[this.curves.length-1].getPoint(1);if(!t.equals(e)){let n=t.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new eu[n](e,t))}return this}getPoint(t,e){let n=t*this.getLength(),s=this.getCurveLengths(),r=0;for(;r<s.length;){if(s[r]>=n){let a=s[r]-n,o=this.curves[r],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,e)}r++}return null}getLength(){let t=this.getCurveLengths();return t[t.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let t=[],e=0;for(let n=0,s=this.curves.length;n<s;n++)e+=this.curves[n].getLength(),t.push(e);return this.cacheLengths=t,t}getSpacedPoints(t=40){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return this.autoClose&&e.push(e[0]),e}getPoints(t=12){let e=[],n;for(let s=0,r=this.curves;s<r.length;s++){let a=r[s],o=a.isEllipseCurve?t*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?t*a.points.length:t,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];n&&n.equals(h)||(e.push(h),n=h)}}return this.autoClose&&e.length>1&&!e[e.length-1].equals(e[0])&&e.push(e[0]),e}copy(t){super.copy(t),this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let s=t.curves[e];this.curves.push(s.clone())}return this.autoClose=t.autoClose,this.cacheLengths=null,this}toJSON(){let t=super.toJSON();t.autoClose=this.autoClose,t.curves=[];for(let e=0,n=this.curves.length;e<n;e++){let s=this.curves[e];t.curves.push(s.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.autoClose=t.autoClose,this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let s=t.curves[e];this.curves.push(new eu[s.type]().fromJSON(s))}return this.cacheLengths=null,this}},Ia=class extends bl{constructor(t){super(),this.type="Path",this.currentPoint=new rt,t&&this.setFromPoints(t)}setFromPoints(t){this.moveTo(t[0].x,t[0].y);for(let e=1,n=t.length;e<n;e++)this.lineTo(t[e].x,t[e].y);return this}moveTo(t,e){return this.currentPoint.set(t,e),this}lineTo(t,e){let n=new Ra(this.currentPoint.clone(),new rt(t,e));return this.curves.push(n),this.currentPoint.set(t,e),this}quadraticCurveTo(t,e,n,s){let r=new Ca(this.currentPoint.clone(),new rt(t,e),new rt(n,s));return this.curves.push(r),this.currentPoint.set(n,s),this}bezierCurveTo(t,e,n,s,r,a){let o=new Aa(this.currentPoint.clone(),new rt(t,e),new rt(n,s),new rt(r,a));return this.curves.push(o),this.currentPoint.set(r,a),this}splineThru(t){let e=[this.currentPoint.clone()].concat(t),n=new Pa(e);return this.curves.push(n),this.currentPoint.copy(t[t.length-1]),this}arc(t,e,n,s,r,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(t+o,e+l,n,s,r,a),this}absarc(t,e,n,s,r,a){return this.absellipse(t,e,n,n,s,r,a),this}ellipse(t,e,n,s,r,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(t+c,e+h,n,s,r,a,o,l),this}absellipse(t,e,n,s,r,a,o,l){let c=new Mr(t,e,n,s,r,a,o,l);if(this.curves.length>0){let f=c.getPoint(0);f.equals(this.currentPoint)||this.lineTo(f.x,f.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(t){return super.copy(t),this.currentPoint.copy(t.currentPoint),this}toJSON(){let t=super.toJSON();return t.currentPoint=this.currentPoint.toArray(),t}fromJSON(t){return super.fromJSON(t),this.currentPoint.fromArray(t.currentPoint),this}},br=class extends Ia{constructor(t){super(t),this.uuid=ki(),this.type="Shape",this.holes=[]}getPointsHoles(t){let e=[];for(let n=0,s=this.holes.length;n<s;n++)e[n]=this.holes[n].getPoints(t);return e}extractPoints(t){return{shape:this.getPoints(t),holes:this.getPointsHoles(t)}}copy(t){super.copy(t),this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let s=t.holes[e];this.holes.push(s.clone())}return this}toJSON(){let t=super.toJSON();t.uuid=this.uuid,t.holes=[];for(let e=0,n=this.holes.length;e<n;e++){let s=this.holes[e];t.holes.push(s.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.uuid=t.uuid,this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let s=t.holes[e];this.holes.push(new Ia().fromJSON(s))}return this}};function gg(i,t,e=2){let n=t&&t.length,s=n?t[0]*e:i.length,r=fp(i,0,s,e,!0),a=[];if(!r||r.next===r.prev)return a;let o,l,c;if(n&&(r=Mg(i,t,r,e)),i.length>80*e){o=i[0],l=i[1];let h=o,f=l;for(let u=e;u<s;u+=e){let d=i[u],p=i[u+1];d<o&&(o=d),p<l&&(l=p),d>h&&(h=d),p>f&&(f=p)}c=Math.max(h-o,f-l),c=c!==0?32767/c:0}return La(r,a,e,o,l,c,0),a}function fp(i,t,e,n,s){let r;if(s===Lg(i,t,e,n)>0)for(let a=t;a<e;a+=n)r=yf(a/n|0,i[a],i[a+1],r);else for(let a=e-n;a>=t;a-=n)r=yf(a/n|0,i[a],i[a+1],r);return r&&Sr(r,r.next)&&(Na(r),r=r.next),r}function Ls(i,t){if(!i)return i;t||(t=i);let e=i,n;do if(n=!1,!e.steiner&&(Sr(e,e.next)||De(e.prev,e,e.next)===0)){if(Na(e),e=t=e.prev,e===e.next)break;n=!0}else e=e.next;while(n||e!==t);return t}function La(i,t,e,n,s,r,a){if(!i)return;!a&&r&&Tg(i,n,s,r);let o=i;for(;i.prev!==i.next;){let l=i.prev,c=i.next;if(r?_g(i,n,s,r):xg(i)){t.push(l.i,i.i,c.i),Na(i),i=c.next,o=c.next;continue}if(i=c,i===o){a?a===1?(i=vg(Ls(i),t),La(i,t,e,n,s,r,2)):a===2&&yg(i,t,e,n,s,r):La(Ls(i),t,e,n,s,r,1);break}}}function xg(i){let t=i.prev,e=i,n=i.next;if(De(t,e,n)>=0)return!1;let s=t.x,r=e.x,a=n.x,o=t.y,l=e.y,c=n.y,h=Math.min(s,r,a),f=Math.min(o,l,c),u=Math.max(s,r,a),d=Math.max(o,l,c),p=n.next;for(;p!==t;){if(p.x>=h&&p.x<=u&&p.y>=f&&p.y<=d&&ia(s,o,r,l,a,c,p.x,p.y)&&De(p.prev,p,p.next)>=0)return!1;p=p.next}return!0}function _g(i,t,e,n){let s=i.prev,r=i,a=i.next;if(De(s,r,a)>=0)return!1;let o=s.x,l=r.x,c=a.x,h=s.y,f=r.y,u=a.y,d=Math.min(o,l,c),p=Math.min(h,f,u),_=Math.max(o,l,c),m=Math.max(h,f,u),g=nu(d,p,t,e,n),v=nu(_,m,t,e,n),M=i.prevZ,y=i.nextZ;for(;M&&M.z>=g&&y&&y.z<=v;){if(M.x>=d&&M.x<=_&&M.y>=p&&M.y<=m&&M!==s&&M!==a&&ia(o,h,l,f,c,u,M.x,M.y)&&De(M.prev,M,M.next)>=0||(M=M.prevZ,y.x>=d&&y.x<=_&&y.y>=p&&y.y<=m&&y!==s&&y!==a&&ia(o,h,l,f,c,u,y.x,y.y)&&De(y.prev,y,y.next)>=0))return!1;y=y.nextZ}for(;M&&M.z>=g;){if(M.x>=d&&M.x<=_&&M.y>=p&&M.y<=m&&M!==s&&M!==a&&ia(o,h,l,f,c,u,M.x,M.y)&&De(M.prev,M,M.next)>=0)return!1;M=M.prevZ}for(;y&&y.z<=v;){if(y.x>=d&&y.x<=_&&y.y>=p&&y.y<=m&&y!==s&&y!==a&&ia(o,h,l,f,c,u,y.x,y.y)&&De(y.prev,y,y.next)>=0)return!1;y=y.nextZ}return!0}function vg(i,t){let e=i;do{let n=e.prev,s=e.next.next;!Sr(n,s)&&mp(n,e,e.next,s)&&Da(n,s)&&Da(s,n)&&(t.push(n.i,e.i,s.i),Na(e),Na(e.next),e=i=s),e=e.next}while(e!==i);return Ls(e)}function yg(i,t,e,n,s,r){let a=i;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&Cg(a,o)){let l=gp(a,o);a=Ls(a,a.next),l=Ls(l,l.next),La(a,t,e,n,s,r,0),La(l,t,e,n,s,r,0);return}o=o.next}a=a.next}while(a!==i)}function Mg(i,t,e,n){let s=[];for(let r=0,a=t.length;r<a;r++){let o=t[r]*n,l=r<a-1?t[r+1]*n:i.length,c=fp(i,o,l,n,!1);c===c.next&&(c.steiner=!0),s.push(Rg(c))}s.sort(bg);for(let r=0;r<s.length;r++)e=Sg(s[r],e);return e}function bg(i,t){let e=i.x-t.x;if(e===0&&(e=i.y-t.y,e===0)){let n=(i.next.y-i.y)/(i.next.x-i.x),s=(t.next.y-t.y)/(t.next.x-t.x);e=n-s}return e}function Sg(i,t){let e=wg(i,t);if(!e)return t;let n=gp(e,i);return Ls(n,n.next),Ls(e,e.next)}function wg(i,t){let e=t,n=i.x,s=i.y,r=-1/0,a;if(Sr(i,e))return e;do{if(Sr(i,e.next))return e.next;if(s<=e.y&&s>=e.next.y&&e.next.y!==e.y){let f=e.x+(s-e.y)*(e.next.x-e.x)/(e.next.y-e.y);if(f<=n&&f>r&&(r=f,a=e.x<e.next.x?e:e.next,f===n))return a}e=e.next}while(e!==t);if(!a)return null;let o=a,l=a.x,c=a.y,h=1/0;e=a;do{if(n>=e.x&&e.x>=l&&n!==e.x&&pp(s<c?n:r,s,l,c,s<c?r:n,s,e.x,e.y)){let f=Math.abs(s-e.y)/(n-e.x);Da(e,i)&&(f<h||f===h&&(e.x>a.x||e.x===a.x&&Eg(a,e)))&&(a=e,h=f)}e=e.next}while(e!==o);return a}function Eg(i,t){return De(i.prev,i,t.prev)<0&&De(t.next,i,i.next)<0}function Tg(i,t,e,n){let s=i;do s.z===0&&(s.z=nu(s.x,s.y,t,e,n)),s.prevZ=s.prev,s.nextZ=s.next,s=s.next;while(s!==i);s.prevZ.nextZ=null,s.prevZ=null,Ag(s)}function Ag(i){let t,e=1;do{let n=i,s;i=null;let r=null;for(t=0;n;){t++;let a=n,o=0;for(let c=0;c<e&&(o++,a=a.nextZ,!!a);c++);let l=e;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||n.z<=a.z)?(s=n,n=n.nextZ,o--):(s=a,a=a.nextZ,l--),r?r.nextZ=s:i=s,s.prevZ=r,r=s;n=a}r.nextZ=null,e*=2}while(t>1);return i}function nu(i,t,e,n,s){return i=(i-e)*s|0,t=(t-n)*s|0,i=(i|i<<8)&16711935,i=(i|i<<4)&252645135,i=(i|i<<2)&858993459,i=(i|i<<1)&1431655765,t=(t|t<<8)&16711935,t=(t|t<<4)&252645135,t=(t|t<<2)&858993459,t=(t|t<<1)&1431655765,i|t<<1}function Rg(i){let t=i,e=i;do(t.x<e.x||t.x===e.x&&t.y<e.y)&&(e=t),t=t.next;while(t!==i);return e}function pp(i,t,e,n,s,r,a,o){return(s-a)*(t-o)>=(i-a)*(r-o)&&(i-a)*(n-o)>=(e-a)*(t-o)&&(e-a)*(r-o)>=(s-a)*(n-o)}function ia(i,t,e,n,s,r,a,o){return!(i===a&&t===o)&&pp(i,t,e,n,s,r,a,o)}function Cg(i,t){return i.next.i!==t.i&&i.prev.i!==t.i&&!Pg(i,t)&&(Da(i,t)&&Da(t,i)&&Ig(i,t)&&(De(i.prev,i,t.prev)||De(i,t.prev,t))||Sr(i,t)&&De(i.prev,i,i.next)>0&&De(t.prev,t,t.next)>0)}function De(i,t,e){return(t.y-i.y)*(e.x-t.x)-(t.x-i.x)*(e.y-t.y)}function Sr(i,t){return i.x===t.x&&i.y===t.y}function mp(i,t,e,n){let s=Jo(De(i,t,e)),r=Jo(De(i,t,n)),a=Jo(De(e,n,i)),o=Jo(De(e,n,t));return!!(s!==r&&a!==o||s===0&&Zo(i,e,t)||r===0&&Zo(i,n,t)||a===0&&Zo(e,i,n)||o===0&&Zo(e,t,n))}function Zo(i,t,e){return t.x<=Math.max(i.x,e.x)&&t.x>=Math.min(i.x,e.x)&&t.y<=Math.max(i.y,e.y)&&t.y>=Math.min(i.y,e.y)}function Jo(i){return i>0?1:i<0?-1:0}function Pg(i,t){let e=i;do{if(e.i!==i.i&&e.next.i!==i.i&&e.i!==t.i&&e.next.i!==t.i&&mp(e,e.next,i,t))return!0;e=e.next}while(e!==i);return!1}function Da(i,t){return De(i.prev,i,i.next)<0?De(i,t,i.next)>=0&&De(i,i.prev,t)>=0:De(i,t,i.prev)<0||De(i,i.next,t)<0}function Ig(i,t){let e=i,n=!1,s=(i.x+t.x)/2,r=(i.y+t.y)/2;do e.y>r!=e.next.y>r&&e.next.y!==e.y&&s<(e.next.x-e.x)*(r-e.y)/(e.next.y-e.y)+e.x&&(n=!n),e=e.next;while(e!==i);return n}function gp(i,t){let e=iu(i.i,i.x,i.y),n=iu(t.i,t.x,t.y),s=i.next,r=t.prev;return i.next=t,t.prev=i,e.next=s,s.prev=e,n.next=e,e.prev=n,r.next=n,n.prev=r,n}function yf(i,t,e,n){let s=iu(i,t,e);return n?(s.next=n.next,s.prev=n,n.next.prev=s,n.next=s):(s.prev=s,s.next=s),s}function Na(i){i.next.prev=i.prev,i.prev.next=i.next,i.prevZ&&(i.prevZ.nextZ=i.nextZ),i.nextZ&&(i.nextZ.prevZ=i.prevZ)}function iu(i,t,e){return{i,x:t,y:e,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function Lg(i,t,e,n){let s=0;for(let r=t,a=e-n;r<e;r+=n)s+=(i[a]-i[r])*(i[r+1]+i[a+1]),a=r;return s}var su=class{static triangulate(t,e,n=2){return gg(t,e,n)}},Ps=class i{static area(t){let e=t.length,n=0;for(let s=e-1,r=0;r<e;s=r++)n+=t[s].x*t[r].y-t[r].x*t[s].y;return n*.5}static isClockWise(t){return i.area(t)<0}static triangulateShape(t,e){let n=[],s=[],r=[];Mf(t),bf(n,t);let a=t.length;e.forEach(Mf);for(let l=0;l<e.length;l++)s.push(a),a+=e[l].length,bf(n,e[l]);let o=su.triangulate(n,s);for(let l=0;l<o.length;l+=3)r.push(o.slice(l,l+3));return r}};function Mf(i){let t=i.length;t>2&&i[t-1].equals(i[0])&&i.pop()}function bf(i,t){for(let e=0;e<t.length;e++)i.push(t[e].x),i.push(t[e].y)}var Ua=class i extends Ee{constructor(t=new br([new rt(.5,.5),new rt(-.5,.5),new rt(-.5,-.5),new rt(.5,-.5)]),e={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:t,options:e},t=Array.isArray(t)?t:[t];let n=this,s=[],r=[];for(let o=0,l=t.length;o<l;o++){let c=t[o];a(c)}this.setAttribute("position",new le(s,3)),this.setAttribute("uv",new le(r,2)),this.computeVertexNormals();function a(o){let l=[],c=e.curveSegments!==void 0?e.curveSegments:12,h=e.steps!==void 0?e.steps:1,f=e.depth!==void 0?e.depth:1,u=e.bevelEnabled!==void 0?e.bevelEnabled:!0,d=e.bevelThickness!==void 0?e.bevelThickness:.2,p=e.bevelSize!==void 0?e.bevelSize:d-.1,_=e.bevelOffset!==void 0?e.bevelOffset:0,m=e.bevelSegments!==void 0?e.bevelSegments:3,g=e.extrudePath,v=e.UVGenerator!==void 0?e.UVGenerator:Dg,M,y=!1,T,S,x,b;if(g){M=g.getSpacedPoints(h),y=!0,u=!1;let Q=g.isCatmullRomCurve3?g.closed:!1;T=g.computeFrenetFrames(h,Q),S=new N,x=new N,b=new N}u||(m=0,d=0,p=0,_=0);let C=o.extractPoints(c),A=C.shape,I=C.holes;!Ps.isClockWise(A)&&(A=A.reverse());for(let Q=0,ht=I.length;Q<ht;Q++){let ot=I[Q];Ps.isClockWise(ot)&&(I[Q]=ot.reverse())}function U(Q){let ot=10000000000000001e-36,Et=Q[0];for(let gt=1;gt<=Q.length;gt++){let Zt=gt%Q.length,Dt=Q[Zt],ne=Dt.x-Et.x,re=Dt.y-Et.y,me=ne*ne+re*re,D=Math.max(Math.abs(Dt.x),Math.abs(Dt.y),Math.abs(Et.x),Math.abs(Et.y)),He=ot*D*D;if(me<=He){Q.splice(Zt,1),gt--;continue}Et=Dt}}U(A),I.forEach(U);let O=I.length,G=A;for(let Q=0;Q<O;Q++){let ht=I[Q];A=A.concat(ht)}function X(Q,ht,ot){return ht||Gt("ExtrudeGeometry: vec does not exist"),Q.clone().addScaledVector(ht,ot)}let z=A.length;function K(Q,ht,ot){let Et,gt,Zt,Dt=Q.x-ht.x,ne=Q.y-ht.y,re=ot.x-Q.x,me=ot.y-Q.y,D=Dt*Dt+ne*ne,He=Dt*me-ne*re;if(Math.abs(He)>Number.EPSILON){let ie=Math.sqrt(D),Se=Math.sqrt(re*re+me*me),lt=ht.x-ne/ie,Be=ht.y+Dt/ie,zt=ot.x-me/Se,Yt=ot.y+re/Se,R=((zt-lt)*me-(Yt-Be)*re)/(Dt*me-ne*re);Et=lt+Dt*R-Q.x,gt=Be+ne*R-Q.y;let w=Et*Et+gt*gt;if(w<=2)return new rt(Et,gt);Zt=Math.sqrt(w/2)}else{let ie=!1;Dt>Number.EPSILON?re>Number.EPSILON&&(ie=!0):Dt<-Number.EPSILON?re<-Number.EPSILON&&(ie=!0):Math.sign(ne)===Math.sign(me)&&(ie=!0),ie?(Et=-ne,gt=Dt,Zt=Math.sqrt(D)):(Et=Dt,gt=ne,Zt=Math.sqrt(D/2))}return new rt(Et/Zt,gt/Zt)}let W=[];for(let Q=0,ht=G.length,ot=ht-1,Et=Q+1;Q<ht;Q++,ot++,Et++)ot===ht&&(ot=0),Et===ht&&(Et=0),W[Q]=K(G[Q],G[ot],G[Et]);let et=[],dt,wt=W.concat();for(let Q=0,ht=O;Q<ht;Q++){let ot=I[Q];dt=[];for(let Et=0,gt=ot.length,Zt=gt-1,Dt=Et+1;Et<gt;Et++,Zt++,Dt++)Zt===gt&&(Zt=0),Dt===gt&&(Dt=0),dt[Et]=K(ot[Et],ot[Zt],ot[Dt]);et.push(dt),wt=wt.concat(dt)}let $t;if(m===0)$t=Ps.triangulateShape(G,I);else{let Q=[],ht=[];for(let ot=0;ot<m;ot++){let Et=ot/m,gt=d*Math.cos(Et*Math.PI/2),Zt=p*Math.sin(Et*Math.PI/2)+_;for(let Dt=0,ne=G.length;Dt<ne;Dt++){let re=X(G[Dt],W[Dt],Zt);Bt(re.x,re.y,-gt),Et===0&&Q.push(re)}for(let Dt=0,ne=O;Dt<ne;Dt++){let re=I[Dt];dt=et[Dt];let me=[];for(let D=0,He=re.length;D<He;D++){let ie=X(re[D],dt[D],Zt);Bt(ie.x,ie.y,-gt),Et===0&&me.push(ie)}Et===0&&ht.push(me)}}$t=Ps.triangulateShape(Q,ht)}let $=$t.length,_t=p+_;for(let Q=0;Q<z;Q++){let ht=u?X(A[Q],wt[Q],_t):A[Q];y?(x.copy(T.normals[0]).multiplyScalar(ht.x),S.copy(T.binormals[0]).multiplyScalar(ht.y),b.copy(M[0]).add(x).add(S),Bt(b.x,b.y,b.z)):Bt(ht.x,ht.y,0)}for(let Q=1;Q<=h;Q++)for(let ht=0;ht<z;ht++){let ot=u?X(A[ht],wt[ht],_t):A[ht];y?(x.copy(T.normals[Q]).multiplyScalar(ot.x),S.copy(T.binormals[Q]).multiplyScalar(ot.y),b.copy(M[Q]).add(x).add(S),Bt(b.x,b.y,b.z)):Bt(ot.x,ot.y,f/h*Q)}for(let Q=m-1;Q>=0;Q--){let ht=Q/m,ot=d*Math.cos(ht*Math.PI/2),Et=p*Math.sin(ht*Math.PI/2)+_;for(let gt=0,Zt=G.length;gt<Zt;gt++){let Dt=X(G[gt],W[gt],Et);Bt(Dt.x,Dt.y,f+ot)}for(let gt=0,Zt=I.length;gt<Zt;gt++){let Dt=I[gt];dt=et[gt];for(let ne=0,re=Dt.length;ne<re;ne++){let me=X(Dt[ne],dt[ne],Et);y?Bt(me.x,me.y+M[h-1].y,M[h-1].x+ot):Bt(me.x,me.y,f+ot)}}}Tt(),Ot();function Tt(){let Q=s.length/3;if(u){let ht=0,ot=z*ht;for(let Et=0;Et<$;Et++){let gt=$t[Et];Re(gt[2]+ot,gt[1]+ot,gt[0]+ot)}ht=h+m*2,ot=z*ht;for(let Et=0;Et<$;Et++){let gt=$t[Et];Re(gt[0]+ot,gt[1]+ot,gt[2]+ot)}}else{for(let ht=0;ht<$;ht++){let ot=$t[ht];Re(ot[2],ot[1],ot[0])}for(let ht=0;ht<$;ht++){let ot=$t[ht];Re(ot[0]+z*h,ot[1]+z*h,ot[2]+z*h)}}n.addGroup(Q,s.length/3-Q,0)}function Ot(){let Q=s.length/3,ht=0;vt(G,ht),ht+=G.length;for(let ot=0,Et=I.length;ot<Et;ot++){let gt=I[ot];vt(gt,ht),ht+=gt.length}n.addGroup(Q,s.length/3-Q,1)}function vt(Q,ht){let ot=Q.length;for(;--ot>=0;){let Et=ot,gt=ot-1;gt<0&&(gt=Q.length-1);for(let Zt=0,Dt=h+m*2;Zt<Dt;Zt++){let ne=z*Zt,re=z*(Zt+1),me=ht+Et+ne,D=ht+gt+ne,He=ht+gt+re,ie=ht+Et+re;kt(me,D,He,ie)}}}function Bt(Q,ht,ot){l.push(Q),l.push(ht),l.push(ot)}function Re(Q,ht,ot){te(Q),te(ht),te(ot);let Et=s.length/3,gt=v.generateTopUV(n,s,Et-3,Et-2,Et-1);ue(gt[0]),ue(gt[1]),ue(gt[2])}function kt(Q,ht,ot,Et){te(Q),te(ht),te(Et),te(ht),te(ot),te(Et);let gt=s.length/3,Zt=v.generateSideWallUV(n,s,gt-6,gt-3,gt-2,gt-1);ue(Zt[0]),ue(Zt[1]),ue(Zt[3]),ue(Zt[1]),ue(Zt[2]),ue(Zt[3])}function te(Q){s.push(l[Q*3+0]),s.push(l[Q*3+1]),s.push(l[Q*3+2])}function ue(Q){r.push(Q.x),r.push(Q.y)}}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON(),e=this.parameters.shapes,n=this.parameters.options;return Ng(e,n,t)}static fromJSON(t,e){let n=[];for(let r=0,a=t.shapes.length;r<a;r++){let o=e[t.shapes[r]];n.push(o)}let s=t.options.extrudePath;return s!==void 0&&(t.options.extrudePath=new eu[s.type]().fromJSON(s)),new i(n,t.options)}},Dg={generateTopUV:function(i,t,e,n,s){let r=t[e*3],a=t[e*3+1],o=t[n*3],l=t[n*3+1],c=t[s*3],h=t[s*3+1];return[new rt(r,a),new rt(o,l),new rt(c,h)]},generateSideWallUV:function(i,t,e,n,s,r){let a=t[e*3],o=t[e*3+1],l=t[e*3+2],c=t[n*3],h=t[n*3+1],f=t[n*3+2],u=t[s*3],d=t[s*3+1],p=t[s*3+2],_=t[r*3],m=t[r*3+1],g=t[r*3+2];return Math.abs(o-h)<Math.abs(a-c)?[new rt(a,1-l),new rt(c,1-f),new rt(u,1-p),new rt(_,1-g)]:[new rt(o,1-l),new rt(h,1-f),new rt(d,1-p),new rt(m,1-g)]}};function Ng(i,t,e){if(e.shapes=[],Array.isArray(i))for(let n=0,s=i.length;n<s;n++){let r=i[n];e.shapes.push(r.uuid)}else e.shapes.push(i.uuid);return e.options=Object.assign({},t),t.extrudePath!==void 0&&(e.options.extrudePath=t.extrudePath.toJSON()),e}var Ds=class i extends Ta{constructor(t=1,e=0){let n=(1+Math.sqrt(5))/2,s=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}},Fa=class i extends Ee{constructor(t=[new rt(0,-.5),new rt(.5,0),new rt(0,.5)],e=12,n=0,s=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:t,segments:e,phiStart:n,phiLength:s},e=Math.floor(e),s=jt(s,0,Math.PI*2);let r=[],a=[],o=[],l=[],c=[],h=1/e,f=new N,u=new rt,d=new N,p=new N,_=new N,m=0,g=0;for(let v=0;v<=t.length-1;v++)switch(v){case 0:m=t[v+1].x-t[v].x,g=t[v+1].y-t[v].y,d.x=g*1,d.y=-m,d.z=g*0,_.copy(d),d.normalize(),l.push(d.x,d.y,d.z);break;case t.length-1:_.normalize(),l.push(_.x,_.y,_.z);break;default:m=t[v+1].x-t[v].x,g=t[v+1].y-t[v].y,d.x=g*1,d.y=-m,d.z=g*0,p.copy(d),d.x+=_.x,d.y+=_.y,d.z+=_.z,d.normalize(),l.push(d.x,d.y,d.z),_.copy(p)}for(let v=0;v<=e;v++){let M=n+v*h*s,y=Math.sin(M),T=Math.cos(M);for(let S=0;S<=t.length-1;S++){f.x=t[S].x*y,f.y=t[S].y,f.z=t[S].x*T,a.push(f.x,f.y,f.z),u.x=v/e,u.y=S/(t.length-1),o.push(u.x,u.y);let x=l[3*S+0]*y,b=l[3*S+1],C=l[3*S+0]*T;c.push(x,b,C)}}for(let v=0;v<e;v++)for(let M=0;M<t.length-1;M++){let y=M+v*t.length,T=y,S=y+t.length,x=y+t.length+1,b=y+1;r.push(T,S,b),r.push(x,b,S)}this.setIndex(r),this.setAttribute("position",new le(a,3)),this.setAttribute("uv",new le(o,2)),this.setAttribute("normal",new le(c,3))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.points,t.segments,t.phiStart,t.phiLength)}},Oa=class i extends Ta{constructor(t=1,e=0){let n=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],s=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(n,s,t,e),this.type="OctahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}},Di=class i extends Ee{constructor(t=1,e=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:s};let r=t/2,a=e/2,o=Math.floor(n),l=Math.floor(s),c=o+1,h=l+1,f=t/o,u=e/l,d=[],p=[],_=[],m=[];for(let g=0;g<h;g++){let v=g*u-a;for(let M=0;M<c;M++){let y=M*f-r;p.push(y,-v,0),_.push(0,0,1),m.push(M/o),m.push(1-g/l)}}for(let g=0;g<l;g++)for(let v=0;v<o;v++){let M=v+c*g,y=v+c*(g+1),T=v+1+c*(g+1),S=v+1+c*g;d.push(M,y,S),d.push(y,T,S)}this.setIndex(d),this.setAttribute("position",new le(p,3)),this.setAttribute("normal",new le(_,3)),this.setAttribute("uv",new le(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.widthSegments,t.heightSegments)}};var Ns=class i extends Ee{constructor(t=1,e=32,n=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:n,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),n=Math.max(2,Math.floor(n));let l=Math.min(a+o,Math.PI),c=0,h=[],f=new N,u=new N,d=[],p=[],_=[],m=[];for(let g=0;g<=n;g++){let v=[],M=g/n,y=a+M*o,T=t*Math.cos(y),S=Math.sqrt(t*t-T*T),x=0;g===0&&a===0?x=.5/e:g===n&&l===Math.PI&&(x=-.5/e);for(let b=0;b<=e;b++){let C=b/e,A=s+C*r;f.x=-S*Math.cos(A),f.y=T,f.z=S*Math.sin(A),p.push(f.x,f.y,f.z),u.copy(f).normalize(),_.push(u.x,u.y,u.z),m.push(C+x,1-M),v.push(c++)}h.push(v)}for(let g=0;g<n;g++)for(let v=0;v<e;v++){let M=h[g][v+1],y=h[g][v],T=h[g+1][v],S=h[g+1][v+1];(g!==0||a>0)&&d.push(M,y,S),(g!==n-1||l<Math.PI)&&d.push(y,T,S)}this.setIndex(d),this.setAttribute("position",new le(p,3)),this.setAttribute("normal",new le(_,3)),this.setAttribute("uv",new le(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};var wr=class i extends Ee{constructor(t=1,e=.4,n=12,s=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:n,tubularSegments:s,arc:r,thetaStart:a,thetaLength:o},n=Math.floor(n),s=Math.floor(s);let l=[],c=[],h=[],f=[],u=new N,d=new N,p=new N;for(let _=0;_<=n;_++){let m=a+_/n*o;for(let g=0;g<=s;g++){let v=g/s*r;d.x=(t+e*Math.cos(m))*Math.cos(v),d.y=(t+e*Math.cos(m))*Math.sin(v),d.z=e*Math.sin(m),c.push(d.x,d.y,d.z),u.x=t*Math.cos(v),u.y=t*Math.sin(v),p.subVectors(d,u).normalize(),h.push(p.x,p.y,p.z),f.push(g/s),f.push(_/n)}}for(let _=1;_<=n;_++)for(let m=1;m<=s;m++){let g=(s+1)*_+m-1,v=(s+1)*(_-1)+m-1,M=(s+1)*(_-1)+m,y=(s+1)*_+m;l.push(g,v,y),l.push(v,M,y)}this.setIndex(l),this.setAttribute("position",new le(c,3)),this.setAttribute("normal",new le(h,3)),this.setAttribute("uv",new le(f,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}};function Hs(i){let t={};for(let e in i){t[e]={};for(let n in i[e]){let s=i[e][n];if(Sf(s))s.isRenderTargetTexture?(Vt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][n]=null):t[e][n]=s.clone();else if(Array.isArray(s))if(Sf(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();t[e][n]=r}else t[e][n]=s.slice();else t[e][n]=s}}return t}function cn(i){let t={};for(let e=0;e<i.length;e++){let n=Hs(i[e]);for(let s in n)t[s]=n[s]}return t}function Sf(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function Ug(i){let t=[];for(let e=0;e<i.length;e++)t.push(i[e].clone());return t}function Fu(i){let t=i.getRenderTarget();return t===null?i.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:oe.workingColorSpace}var xp={clone:Hs,merge:cn},Fg=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Og=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Ue=class extends Ri{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Fg,this.fragmentShader=Og,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=Hs(t.uniforms),this.uniformsGroups=Ug(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.linewidth=t.linewidth,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?e.uniforms[s]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[s]={type:"m4",value:a.toArray()}:e.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(e.extensions=n),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let n in t.uniforms){let s=t.uniforms[n];switch(this.uniforms[n]={},s.type){case"t":this.uniforms[n].value=e[s.value]||null;break;case"c":this.uniforms[n].value=new It().setHex(s.value);break;case"v2":this.uniforms[n].value=new rt().fromArray(s.value);break;case"v3":this.uniforms[n].value=new N().fromArray(s.value);break;case"v4":this.uniforms[n].value=new Me().fromArray(s.value);break;case"m3":this.uniforms[n].value=new qt().fromArray(s.value);break;case"m4":this.uniforms[n].value=new he().fromArray(s.value);break;default:this.uniforms[n].value=s.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let n in t.extensions)this.extensions[n]=t.extensions[n];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Sl=class extends Ue{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var Ni=class extends Ri{constructor(t){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new It(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new It(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Sc,this.normalScale=new rt(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Kn,this.combine=Bl,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},wl=class extends Ri{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=tp,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},El=class extends Ri{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function cr(i,t){return!i||i.constructor===t?i:typeof t.BYTES_PER_ELEMENT=="number"?new t(i):Array.prototype.slice.call(i)}function Ko(i){return i!==void 0&&i.inTangents!==void 0&&i.outTangents!==void 0}var es=class{constructor(t,e,n,s){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new e.constructor(n),this.sampleValues=e,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,n=this._cachedIndex,s=e[n],r=e[n-1];n:{t:{let a;e:{i:if(!(t<s)){for(let o=n+2;;){if(s===void 0){if(t<r)break i;return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(r=s,s=e[++n],t<s)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(n=2,r=o);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(s=r,r=e[--n-1],t>=r)break t}a=n,n=0;break e}break n}for(;n<a;){let o=n+a>>>1;t<e[o]?a=o:n=o+1}if(s=e[n],r=e[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,t,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=t*s;for(let a=0;a!==s;++a)e[a]=n[r+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Tl=class extends es{constructor(t,e,n,s){super(t,e,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Kh,endingEnd:Kh}}intervalChanged_(t,e,n){let s=this.parameterPositions,r=t-2,a=t+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case jh:r=t,o=2*e-n;break;case Qh:r=s.length-2,o=e+s[r]-s[r+1];break;default:r=t,o=n}if(l===void 0)switch(this.getSettings_().endingEnd){case jh:a=t,l=2*n-e;break;case Qh:a=1,l=n+s[1]-s[0];break;default:a=t-1,l=e}let c=(n-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-n),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,f=this._offsetNext,u=this._weightPrev,d=this._weightNext,p=(n-e)/(s-e),_=p*p,m=_*p,g=-u*m+2*u*_-u*p,v=(1+u)*m+(-1.5-2*u)*_+(-.5+u)*p+1,M=(-1-d)*m+(1.5+d)*_+.5*p,y=d*m-d*_;for(let T=0;T!==o;++T)r[T]=g*a[h+T]+v*a[c+T]+M*a[l+T]+y*a[f+T];return r}},Al=class extends es{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(n-e)/(s-e),f=1-h;for(let u=0;u!==o;++u)r[u]=a[c+u]*f+a[l+u]*h;return r}},Rl=class extends es{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t){return this.copySampleValue_(t-1)}},Cl=class extends es{interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,f=this.outTangents;if(!h||!f){let p=(n-e)/(s-e),_=1-p;for(let m=0;m!==o;++m)r[m]=a[c+m]*_+a[l+m]*p;return r}let u=o*2,d=t-1;for(let p=0;p!==o;++p){let _=a[c+p],m=a[l+p],g=d*u+p*2,v=f[g],M=f[g+1],y=t*u+p*2,T=h[y],S=h[y+1],x=kg(n,e,v,T,s);r[p]=_p(x,_,M,S,m)}return r}};function _p(i,t,e,n,s){let r=1-i;return r*r*r*t+3*r*r*i*e+3*r*i*i*n+i*i*i*s}function Bg(i,t,e,n,s){let r=1-i;return 3*r*r*(e-t)+6*r*i*(n-e)+3*i*i*(s-n)}function kg(i,t,e,n,s){let r=(i-t)/(s-t);for(let a=0;a<8;a++){let o=_p(r,t,e,n,s)-i;if(Math.abs(o)<1e-10)break;let l=Bg(r,t,e,n,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var An=class{constructor(t,e,n,s){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=cr(e,this.TimeBufferType),this.values=cr(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,n;if(e.toJSON!==this.toJSON)n=e.toJSON(t);else{n={name:t.name,times:cr(t.times,Array),values:cr(t.values,Array)};let s=t.getInterpolation();s!==t.DefaultInterpolation&&(n.interpolation=s),Ko(t.settings)&&(n.settings={inTangents:cr(t.settings.inTangents,Array),outTangents:cr(t.settings.outTangents,Array)})}return n.type=t.ValueTypeName,n}InterpolantFactoryMethodDiscrete(t){return new Rl(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new Al(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Tl(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new Cl(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case la:e=this.InterpolantFactoryMethodDiscrete;break;case ul:e=this.InterpolantFactoryMethodLinear;break;case el:e=this.InterpolantFactoryMethodSmooth;break;case Jh:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return Vt("KeyframeTrack:",n),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return la;case this.InterpolantFactoryMethodLinear:return ul;case this.InterpolantFactoryMethodSmooth:return el;case this.InterpolantFactoryMethodBezier:return Jh}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]+=t;Ko(this.settings)&&(wf(this.settings.inTangents,t),wf(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]*=t;Ko(this.settings)&&(Ef(this.settings.inTangents,t),Ef(this.settings.outTangents,t))}return this}trim(t,e){let n=this.times,s=n.length,r=0,a=s-1;for(;r!==s&&n[r]<t;)++r;for(;a!==-1&&n[a]>e;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=n.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(Gt("KeyframeTrack: Invalid value size in track.",this),t=!1);let n=this.times,s=this.values,r=n.length;r===0&&(Gt("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=n[o];if(typeof l=="number"&&isNaN(l)){Gt("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){Gt("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(s!==void 0&&A0(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){Gt("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),n=this.getValueSize(),s=this.getInterpolation()===el,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(s)l=!0;else{let f=o*n,u=f-n,d=f+n;for(let p=0;p!==n;++p){let _=e[f+p];if(_!==e[u+p]||_!==e[d+p]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let f=o*n,u=a*n;for(let d=0;d!==n;++d)e[u+d]=e[f+d]}++a}}if(r>0){t[a]=t[r];for(let o=r*n,l=a*n,c=0;c!==n;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*n)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),n=this.constructor,s=new n(this.name,t,e);return s.createInterpolant=this.createInterpolant,Ko(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function wf(i,t){for(let e=0,n=i.length;e!==n;e+=2)i[e]+=t}function Ef(i,t){for(let e=0,n=i.length;e!==n;e+=2)i[e]*=t}An.prototype.ValueTypeName="";An.prototype.TimeBufferType=Float32Array;An.prototype.ValueBufferType=Float32Array;An.prototype.DefaultInterpolation=ul;var ns=class extends An{constructor(t,e,n){super(t,e,n)}};ns.prototype.ValueTypeName="bool";ns.prototype.ValueBufferType=Array;ns.prototype.DefaultInterpolation=la;ns.prototype.InterpolantFactoryMethodLinear=void 0;ns.prototype.InterpolantFactoryMethodSmooth=void 0;var Pl=class extends An{constructor(t,e,n,s){super(t,e,n,s)}};Pl.prototype.ValueTypeName="color";var Il=class extends An{constructor(t,e,n,s){super(t,e,n,s)}};Il.prototype.ValueTypeName="number";var Ll=class extends es{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(n-e)/(s-e),c=t*o;for(let h=c+o;c!==h;c+=4)kn.slerpFlat(r,0,a,c-o,a,c,l);return r}},Ba=class extends An{constructor(t,e,n,s){super(t,e,n,s)}InterpolantFactoryMethodLinear(t){return new Ll(this.times,this.values,this.getValueSize(),t)}};Ba.prototype.ValueTypeName="quaternion";Ba.prototype.InterpolantFactoryMethodSmooth=void 0;var is=class extends An{constructor(t,e,n){super(t,e,n)}};is.prototype.ValueTypeName="string";is.prototype.ValueBufferType=Array;is.prototype.DefaultInterpolation=la;is.prototype.InterpolantFactoryMethodLinear=void 0;is.prototype.InterpolantFactoryMethodSmooth=void 0;var Dl=class extends An{constructor(t,e,n,s){super(t,e,n,s)}};Dl.prototype.ValueTypeName="vector";var Nl=class{constructor(t,e,n){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=n,this._abortController=null,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,f){return c.push(h,f),this},this.removeHandler=function(h){let f=c.indexOf(h);return f!==-1&&c.splice(f,2),this},this.getHandler=function(h){for(let f=0,u=c.length;f<u;f+=2){let d=c[f],p=c[f+1];if(d.global&&(d.lastIndex=0),d.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},vp=new Nl,Ul=class{constructor(t){this.manager=t!==void 0?t:vp,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let n=this;return new Promise(function(s,r){n.load(t,s,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};Ul.DEFAULT_MATERIAL_NAME="__DEFAULT";var ka=class extends pn{static registerNode(t){this.prototype._lightNode=t}constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new It(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},Us=class extends ka{constructor(t,e,n){super(t,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(pn.DEFAULT_UP),this.updateMatrix(),this.groundColor=new It(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},Zh=new he,Tf=new N,Af=new N,Fl=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new rt(512,512),this.mapType=yn,this.map=null,this.mapPass=null,this.matrix=new he,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Qi,this._frameExtents=new rt(1,1),this._viewportCount=1,this._viewports=[new Me(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;Tf.setFromMatrixPosition(t.matrixWorld),e.position.copy(Tf),Af.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(Af),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,n,s){Zh.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),n.setFromProjectionMatrix(Zh,t.coordinateSystem,t.reversedDepth);let r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;t.coordinateSystem===mr||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(Zh)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.mapType=t.mapType,this.biasNode=t.biasNode,this.filterNode=t.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.autoUpdate=this.autoUpdate,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.mapType=this.mapType,t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},jo=new N,Qo=new kn,si=new N,Fs=class extends pn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new he,this.projectionMatrix=new he,this.projectionMatrixInverse=new he,this.coordinateSystem=Bn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(jo,Qo,si),si.x===1&&si.y===1&&si.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(jo,Qo,si.set(1,1,1)).invert()}updateWorldMatrix(t,e,n=!1){let s=super.updateWorldMatrix(t,e,n);return this.matrixWorld.decompose(jo,Qo,si),si.x===1&&si.y===1&&si.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(jo,Qo,si.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},Ki=new N,Rf=new rt,Cf=new rt,on=class extends Fs{constructor(t=50,e=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=xr*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(sa*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return xr*2*Math.atan(Math.tan(sa*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,n){Ki.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Ki.x,Ki.y).multiplyScalar(-t/Ki.z),Ki.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Ki.x,Ki.y).multiplyScalar(-t/Ki.z)}getViewSize(t,e){return this.getViewBounds(t,Rf,Cf),e.subVectors(Cf,Rf)}setViewOffset(t,e,n,s,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(sa*.5*this.fov)/this.zoom,n=2*e,s=this.aspect*n,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,e-=a.offsetY*n/c,s*=a.width/l,n*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-n,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}};var za=class extends Fs{constructor(t=-1,e=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-t,a=n+t,o=s+e,l=s-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},ru=class extends Fl{constructor(){super(new za(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Os=class extends ka{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(pn.DEFAULT_UP),this.updateMatrix(),this.target=new pn,this.shadow=new ru}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}};var hr=-90,ur=1,Er=class extends pn{constructor(t,e,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new on(hr,ur,t,e);s.layers=this.layers,this.add(s);let r=new on(hr,ur,t,e);r.layers=this.layers,this.add(r);let a=new on(hr,ur,t,e);a.layers=this.layers,this.add(a);let o=new on(hr,ur,t,e);o.layers=this.layers,this.add(o);let l=new on(hr,ur,t,e);l.layers=this.layers,this.add(l);let c=new on(hr,ur,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[n,s,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===Bn)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===mr)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,f=t.getRenderTarget(),u=t.getActiveCubeFace(),d=t.getActiveMipmapLevel(),p=t.xr.enabled;t.xr.enabled=!1;let _=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let m=!1;t.isWebGLRenderer===!0?m=t.state.buffers.depth.getReversed():m=t.reversedDepthBuffer,t.setRenderTarget(n,0,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(n,1,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(n,2,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(n,3,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(n,4,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),n.texture.mipmapsAutoUpdate=_,t.setRenderTarget(n,5,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(f,u,d),t.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},Ol=class extends on{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}};var Ou="\\[\\]\\.:\\/",zg=new RegExp("["+Ou+"]","g"),Bu="[^"+Ou+"]",Hg="[^"+Ou.replace("\\.","")+"]",Gg=/((?:WC+[\/:])*)/.source.replace("WC",Bu),Vg=/(WCOD+)?/.source.replace("WCOD",Hg),Wg=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Bu),Xg=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Bu),qg=new RegExp("^"+Gg+Vg+Wg+Xg+"$"),Yg=["material","materials","bones","map"],tl=["__proto__","constructor","prototype"],au=class{constructor(t,e,n){let s=n||Pe.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,s)}getValue(t,e){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(t,e)}setValue(t,e){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].unbind()}},Pe=class i{constructor(t,e,n){this.path=e,this.parsedPath=n||i.parseTrackName(e),this.node=i.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,n){return t&&t.isAnimationObjectGroup?new i.Composite(t,e,n):new i(t,e,n)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(zg,"")}static parseTrackName(t){let e=qg.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let n={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);Yg.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return n}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let n=t.skeleton.getBoneByName(e);if(n!==void 0)return n}if(t.children){let n=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=n(o.children);if(l)return l}return null},s=n(t.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)t[e++]=n[s]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,n=e.objectName,s=e.propertyName,r=e.propertyIndex;if(t||(t=i.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Vt("PropertyBinding: No target node found for track: "+this.path+".");return}if(tl.includes(n)||tl.includes(e.objectIndex)||tl.includes(s)||tl.includes(r)){Gt("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let c=e.objectIndex;switch(n){case"materials":if(!t.material){Gt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){Gt("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){Gt("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){Gt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){Gt("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[n]===void 0){Gt("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[n]}if(c!==void 0){if(t[c]===void 0){Gt("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[s];if(a===void 0){let c=e.nodeName;Gt("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!t.geometry){Gt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){Gt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}if(a[r]===void 0){Gt("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",t);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Pe.Composite=au;Pe.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Pe.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Pe.prototype.GetterByBindingType=[Pe.prototype._getValue_direct,Pe.prototype._getValue_array,Pe.prototype._getValue_arrayElement,Pe.prototype._getValue_toArray];Pe.prototype.SetterByBindingTypeAndVersioning=[[Pe.prototype._setValue_direct,Pe.prototype._setValue_direct_setNeedsUpdate,Pe.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Pe.prototype._setValue_array,Pe.prototype._setValue_array_setNeedsUpdate,Pe.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Pe.prototype._setValue_arrayElement,Pe.prototype._setValue_arrayElement_setNeedsUpdate,Pe.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Pe.prototype._setValue_fromArray,Pe.prototype._setValue_fromArray_setNeedsUpdate,Pe.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var nb=new Float32Array(1);var ou=class{static{this.prototype.isMatrix2=!0}constructor(t,e,n,s){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,n,s)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let n=0;n<4;n++)this.elements[n]=t[n+e];return this}set(t,e,n,s){let r=this.elements;return r[0]=t,r[2]=e,r[1]=n,r[3]=s,this}};function ku(i,t,e,n){let s=$g(n);switch(e){case Eu:return i*t;case Vl:return i*t/s.components*s.byteLength;case Wl:return i*t/s.components*s.byteLength;case as:return i*t*2/s.components*s.byteLength;case Xl:return i*t*2/s.components*s.byteLength;case Tu:return i*t*3/s.components*s.byteLength;case ti:return i*t*4/s.components*s.byteLength;case ql:return i*t*4/s.components*s.byteLength;case Xa:case qa:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case Ya:case $a:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case $l:case Jl:return Math.max(i,16)*Math.max(t,8)/4;case Yl:case Zl:return Math.max(i,8)*Math.max(t,8)/2;case Kl:case jl:case tc:case ec:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case Ql:case Za:case nc:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case ic:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case sc:return Math.floor((i+4)/5)*Math.floor((t+3)/4)*16;case rc:return Math.floor((i+4)/5)*Math.floor((t+4)/5)*16;case ac:return Math.floor((i+5)/6)*Math.floor((t+4)/5)*16;case oc:return Math.floor((i+5)/6)*Math.floor((t+5)/6)*16;case lc:return Math.floor((i+7)/8)*Math.floor((t+4)/5)*16;case cc:return Math.floor((i+7)/8)*Math.floor((t+5)/6)*16;case hc:return Math.floor((i+7)/8)*Math.floor((t+7)/8)*16;case uc:return Math.floor((i+9)/10)*Math.floor((t+4)/5)*16;case dc:return Math.floor((i+9)/10)*Math.floor((t+5)/6)*16;case fc:return Math.floor((i+9)/10)*Math.floor((t+7)/8)*16;case pc:return Math.floor((i+9)/10)*Math.floor((t+9)/10)*16;case mc:return Math.floor((i+11)/12)*Math.floor((t+9)/10)*16;case gc:return Math.floor((i+11)/12)*Math.floor((t+11)/12)*16;case xc:case _c:case vc:return Math.ceil(i/4)*Math.ceil(t/4)*16;case yc:case Mc:return Math.ceil(i/4)*Math.ceil(t/4)*8;case Ja:case bc:return Math.ceil(i/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function $g(i){switch(i){case yn:case Mu:return{byteLength:1,components:1};case Rr:case bu:case Cn:return{byteLength:2,components:1};case Hl:case Gl:return{byteLength:2,components:4};case Qn:case zl:case Rn:return{byteLength:4,components:1};case Su:case wu:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Vt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function Hp(){let i=null,t=!1,e=null,n=null;function s(r,a){n=i.requestAnimationFrame(s),e(r,a)}return{start:function(){t!==!0&&e!==null&&i!==null&&(n=i.requestAnimationFrame(s),t=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){i=r}}}function Jg(i){let t=new WeakMap;function e(l,c){let h=l.array,f=l.usage,u=h.byteLength,d=i.createBuffer();i.bindBuffer(c,d),i.bufferData(c,h,f),l.onUploadCallback();let p;if(h instanceof Float32Array)p=i.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)p=i.HALF_FLOAT;else if(h instanceof Uint16Array)p=i.UNSIGNED_SHORT;else if(h instanceof Int16Array)p=i.SHORT;else if(h instanceof Uint32Array)p=i.UNSIGNED_INT;else if(h instanceof Int32Array)p=i.INT;else if(h instanceof Int8Array)p=i.BYTE;else if(h instanceof Uint8Array)p=i.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)p=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:d,type:p,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:u}}function n(l,c,h){let f=c.array,u=c.updateRanges;if(i.bindBuffer(h,l),u.length===0)i.bufferSubData(h,0,f);else{u.sort(s);let d=0;for(let p=1;p<u.length;p++){let _=u[d],m=u[p];m.start<=_.start+_.count+1?_.count=Math.max(_.count,m.start+m.count-_.start):(++d,u[d]=m)}u.length=d+1;for(let p=0,_=u.length;p<_;p++){let m=u[p];i.bufferSubData(h,m.start*f.BYTES_PER_ELEMENT,f,m.start,m.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),t.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=t.get(l);c&&(i.deleteBuffer(c.buffer),t.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let f=t.get(l);(!f||f.version<l.version)&&t.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=t.get(l);if(h===void 0)t.set(l,e(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}var Kg=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,jg=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Qg=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,tx=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,ex=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,nx=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,ix=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,sx=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,rx=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,ax=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,ox=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,lx=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,cx=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,hx=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,ux=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,dx=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,fx=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,px=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,mx=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,gx=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,xx=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,_x=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,vx=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,yx=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Mx=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,bx=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Sx=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,wx=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Ex=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Tx="gl_FragColor = linearToOutputTexel( gl_FragColor );",Ax=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Rx=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,Cx=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Px=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Ix=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Lx=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Dx=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Nx=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Ux=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Fx=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Ox=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Bx=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,kx=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,zx=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Hx=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,Gx=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,Vx=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Wx=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Xx=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,qx=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Yx=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,$x=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,Zx=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Jx=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Kx=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,jx=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,Qx=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,t_=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,e_=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,n_=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,i_=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,s_=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,r_=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,a_=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,o_=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,l_=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,c_=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,h_=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,u_=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,d_=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,f_=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,p_=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,m_=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,g_=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,x_=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,__=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,v_=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,y_=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,M_=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,b_=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,S_=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,w_=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,E_=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,T_=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,A_=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,R_=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,C_=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,P_=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,I_=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,L_=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,D_=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,N_=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,U_=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,F_=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,O_=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,B_=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,k_=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,z_=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,H_=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,G_=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,V_=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,W_=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,X_=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,q_=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Y_=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,$_=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Z_=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,J_=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,K_=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,j_=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Q_=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,tv=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,ev=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,nv=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,iv=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,sv=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,rv=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,av=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,ov=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,lv=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,cv=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,hv=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,uv=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,dv=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,fv=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,pv=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,mv=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,gv=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,xv=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,_v=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,vv=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,yv=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Mv=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,bv=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Sv=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,wv=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,Ev=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Tv=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Av=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Rv=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Cv=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Qt={alphahash_fragment:Kg,alphahash_pars_fragment:jg,alphamap_fragment:Qg,alphamap_pars_fragment:tx,alphatest_fragment:ex,alphatest_pars_fragment:nx,aomap_fragment:ix,aomap_pars_fragment:sx,batching_pars_vertex:rx,batching_vertex:ax,begin_vertex:ox,beginnormal_vertex:lx,bsdfs:cx,iridescence_fragment:hx,bumpmap_pars_fragment:ux,clipping_planes_fragment:dx,clipping_planes_pars_fragment:fx,clipping_planes_pars_vertex:px,clipping_planes_vertex:mx,color_fragment:gx,color_pars_fragment:xx,color_pars_vertex:_x,color_vertex:vx,common:yx,defaultnormal_vertex:Mx,displacementmap_pars_vertex:bx,displacementmap_vertex:Sx,emissivemap_fragment:wx,emissivemap_pars_fragment:Ex,colorspace_fragment:Tx,colorspace_pars_fragment:Ax,envmap_fragment:Rx,envmap_common_pars_fragment:Cx,envmap_pars_fragment:Px,envmap_pars_vertex:Ix,envmap_physical_pars_fragment:Gx,envmap_vertex:Lx,fog_vertex:Dx,fog_pars_vertex:Nx,fog_fragment:Ux,fog_pars_fragment:Fx,gradientmap_pars_fragment:Ox,lightmap_pars_fragment:Bx,lights_lambert_fragment:kx,lights_lambert_pars_fragment:zx,lights_pars_begin:Hx,lights_toon_fragment:Vx,lights_toon_pars_fragment:Wx,lights_phong_fragment:Xx,lights_phong_pars_fragment:qx,lights_physical_fragment:Yx,lights_physical_pars_fragment:$x,lights_fragment_begin:Zx,lights_fragment_maps:Jx,lights_fragment_end:Kx,lightprobes_pars_fragment:jx,logdepthbuf_fragment:Qx,logdepthbuf_pars_fragment:t_,logdepthbuf_pars_vertex:e_,logdepthbuf_vertex:n_,map_fragment:i_,map_pars_fragment:s_,map_particle_fragment:r_,map_particle_pars_fragment:a_,metalnessmap_fragment:o_,metalnessmap_pars_fragment:l_,morphinstance_vertex:c_,morphcolor_vertex:h_,morphnormal_vertex:u_,morphtarget_pars_vertex:d_,morphtarget_vertex:f_,normal_fragment_begin:p_,normal_fragment_maps:m_,normal_pars_fragment:g_,normal_pars_vertex:x_,normal_vertex:__,normalmap_pars_fragment:v_,clearcoat_normal_fragment_begin:y_,clearcoat_normal_fragment_maps:M_,clearcoat_pars_fragment:b_,iridescence_pars_fragment:S_,opaque_fragment:w_,packing:E_,premultiplied_alpha_fragment:T_,project_vertex:A_,dithering_fragment:R_,dithering_pars_fragment:C_,roughnessmap_fragment:P_,roughnessmap_pars_fragment:I_,shadowmap_pars_fragment:L_,shadowmap_pars_vertex:D_,shadowmap_vertex:N_,shadowmask_pars_fragment:U_,skinbase_vertex:F_,skinning_pars_vertex:O_,skinning_vertex:B_,skinnormal_vertex:k_,specularmap_fragment:z_,specularmap_pars_fragment:H_,tonemapping_fragment:G_,tonemapping_pars_fragment:V_,transmission_fragment:W_,transmission_pars_fragment:X_,uv_pars_fragment:q_,uv_pars_vertex:Y_,uv_vertex:$_,worldpos_vertex:Z_,background_vert:J_,background_frag:K_,backgroundCube_vert:j_,backgroundCube_frag:Q_,cube_vert:tv,cube_frag:ev,depth_vert:nv,depth_frag:iv,distance_vert:sv,distance_frag:rv,equirect_vert:av,equirect_frag:ov,linedashed_vert:lv,linedashed_frag:cv,meshbasic_vert:hv,meshbasic_frag:uv,meshlambert_vert:dv,meshlambert_frag:fv,meshmatcap_vert:pv,meshmatcap_frag:mv,meshnormal_vert:gv,meshnormal_frag:xv,meshphong_vert:_v,meshphong_frag:vv,meshphysical_vert:yv,meshphysical_frag:Mv,meshtoon_vert:bv,meshtoon_frag:Sv,points_vert:wv,points_frag:Ev,shadow_vert:Tv,shadow_frag:Av,sprite_vert:Rv,sprite_frag:Cv},eo=class extends fn{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let n={width:t,height:t,depth:1},s=[n,n,n,n,n,n];this.texture=new Sa(s),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new ci(5,5,5),r=new Ue({name:"CubemapFromEquirect",uniforms:Hs(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:je,blending:Bs});r.uniforms.tEquirect.value=e;let a=new ce(s,r),o=e.minFilter;return e.minFilter===Oi&&(e.minFilter=Ke),new Er(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,n=!0,s=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,n,s);t.setRenderTarget(r)}},Ac=class{constructor(t,e){this._renderer=t,this._name=e,this._cubeCamera=new Er(1,10,null),this._boxMesh=new ce(new ci(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(t,e){let n;return t.mapping===Fi||t.mapping===rs?(this._cubemapMaterial===null&&(this._cubemapMaterial=Mp(this._name)),n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=yp(this._name)),n=this._equirectMaterial),n.uniforms.envMap.value=t,this.render(e,0,n),e}render(t,e,n){let s=this._boxMesh,r=this._cubeCamera;s.material=n,r.renderTarget=t,r.activeMipmapLevel=e;let a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,s),t.viewport.set(0,0,t.width,t.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Mp(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=yp(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function Rc(i,t,e){return new eo(i,{minFilter:Oi,generateMipmaps:t,type:Cn,colorSpace:ca,depthBuffer:e})}function Pr(i,t,e){return new Ue({name:i,uniforms:t,vertexShader:Qt.cube_vert,fragmentShader:e,side:je,blending:Bs,depthTest:!1,depthWrite:!1})}function yp(i){return Pr(i+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Mp(i){return Pr(i+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var Pv=256,bp=256,Iv=512,Gu=class{constructor(t){this._cubeMapGenerator=new Ac(t,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(t,e,n=null){let s=e*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,a=Math.min(Math.max(ja(6/r),16),Pv),o=Math.min(2*a,bp),l=2/o,c=2/a,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);n!==null&&n.width!==a&&(n.dispose(),n=null),n===null&&(n=Rc(a,!1,!1),n.texture.minFilter=Ke);let f=this._getSourceTarget(t);this._blurMaterial===null&&(this._blurMaterial=Lv());let u=this._blurMaterial.uniforms;return u.envMap.value=f.texture,u.falloff.value=-.5/(h*h),u.level.value=Math.log2(f.width/o),u.sourceSize.value=o,u.radius.value=a>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(t){let e=t.image,s=t.mapping===Fi||t.mapping===rs?e[0].width||e[0].image.width:e.width/8,r=Math.min(Math.max(ja(s),bp),Iv);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=Rc(r,!0,!1)),this._cubeMapGenerator.fromTexture(t,this._sourceTarget),this._sourceTarget}};function Lv(){return Pr("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}var bt={common:{diffuse:{value:new It(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new qt},alphaMap:{value:null},alphaMapTransform:{value:new qt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new qt}},envmap:{envMap:{value:null},envMapRotation:{value:new qt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new qt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new qt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new qt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new qt},normalScale:{value:new rt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new qt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new qt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new qt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new qt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new It(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new It(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new qt},alphaTest:{value:0},uvTransform:{value:new qt}},sprite:{diffuse:{value:new It(16777215)},opacity:{value:1},center:{value:new rt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new qt},alphaMap:{value:null},alphaMapTransform:{value:new qt},alphaTest:{value:0}}},fi={basic:{uniforms:cn([bt.common,bt.specularmap,bt.envmap,bt.aomap,bt.lightmap,bt.fog]),vertexShader:Qt.meshbasic_vert,fragmentShader:Qt.meshbasic_frag},lambert:{uniforms:cn([bt.common,bt.specularmap,bt.envmap,bt.aomap,bt.lightmap,bt.emissivemap,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.fog,bt.lights,{emissive:{value:new It(0)},envMapIntensity:{value:1}}]),vertexShader:Qt.meshlambert_vert,fragmentShader:Qt.meshlambert_frag},phong:{uniforms:cn([bt.common,bt.specularmap,bt.envmap,bt.aomap,bt.lightmap,bt.emissivemap,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.fog,bt.lights,{emissive:{value:new It(0)},specular:{value:new It(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Qt.meshphong_vert,fragmentShader:Qt.meshphong_frag},standard:{uniforms:cn([bt.common,bt.envmap,bt.aomap,bt.lightmap,bt.emissivemap,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.roughnessmap,bt.metalnessmap,bt.fog,bt.lights,{emissive:{value:new It(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Qt.meshphysical_vert,fragmentShader:Qt.meshphysical_frag},toon:{uniforms:cn([bt.common,bt.aomap,bt.lightmap,bt.emissivemap,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.gradientmap,bt.fog,bt.lights,{emissive:{value:new It(0)}}]),vertexShader:Qt.meshtoon_vert,fragmentShader:Qt.meshtoon_frag},matcap:{uniforms:cn([bt.common,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.fog,{matcap:{value:null}}]),vertexShader:Qt.meshmatcap_vert,fragmentShader:Qt.meshmatcap_frag},points:{uniforms:cn([bt.points,bt.fog]),vertexShader:Qt.points_vert,fragmentShader:Qt.points_frag},dashed:{uniforms:cn([bt.common,bt.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Qt.linedashed_vert,fragmentShader:Qt.linedashed_frag},depth:{uniforms:cn([bt.common,bt.displacementmap]),vertexShader:Qt.depth_vert,fragmentShader:Qt.depth_frag},normal:{uniforms:cn([bt.common,bt.bumpmap,bt.normalmap,bt.displacementmap,{opacity:{value:1}}]),vertexShader:Qt.meshnormal_vert,fragmentShader:Qt.meshnormal_frag},sprite:{uniforms:cn([bt.sprite,bt.fog]),vertexShader:Qt.sprite_vert,fragmentShader:Qt.sprite_frag},background:{uniforms:{uvTransform:{value:new qt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Qt.background_vert,fragmentShader:Qt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new qt}},vertexShader:Qt.backgroundCube_vert,fragmentShader:Qt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Qt.cube_vert,fragmentShader:Qt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Qt.equirect_vert,fragmentShader:Qt.equirect_frag},distance:{uniforms:cn([bt.common,bt.displacementmap,{referencePosition:{value:new N},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Qt.distance_vert,fragmentShader:Qt.distance_frag},shadow:{uniforms:cn([bt.lights,bt.fog,{color:{value:new It(0)},opacity:{value:1}}]),vertexShader:Qt.shadow_vert,fragmentShader:Qt.shadow_frag}};fi.physical={uniforms:cn([fi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new qt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new qt},clearcoatNormalScale:{value:new rt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new qt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new qt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new qt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new qt},sheen:{value:0},sheenColor:{value:new It(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new qt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new qt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new qt},transmissionSamplerSize:{value:new rt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new qt},attenuationDistance:{value:0},attenuationColor:{value:new It(0)},specularColor:{value:new It(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new qt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new qt},anisotropyVector:{value:new rt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new qt}}]),vertexShader:Qt.meshphysical_vert,fragmentShader:Qt.meshphysical_frag};var Ec={r:0,b:0,g:0},Dv=new he,Gp=new qt;Gp.set(-1,0,0,0,1,0,0,0,1);function Nv(i,t,e,n,s,r){let a=new It(0),o=s===!0?0:1,l,c,h=null,f=0,u=null,d=new WeakMap,p=null;function _(T){let S=T.isScene===!0?T.background:null;if(S&&S.isTexture){let x=S.mapping;(x===Fi||x===rs||x===Va||x===Wa)&&T.backgroundBlurriness>0&&S.isPMREMTexture===!1?S=m(T):S=t.get(S)}return S}function m(T){let S=T.background,x=d.get(T);x===void 0&&(x={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){x.texture.removeEventListener("dispose",x.onTextureDispose),x.texture=null,x.renderTarget.dispose(),x.renderTarget=null}},d.set(T,x));let b=T.backgroundBlurriness;if(x.texture!==S||x.version!==S.pmremVersion||x.blurriness!==b){let C=S.image;if(!(C&&(S.isCubeTexture===!0?C.length===6&&C.includes(void 0)===!1:C.height>0)))return null;p===null&&(p=new Gu(i)),x.renderTarget=p.fromTexture(S,b,x.renderTarget),x.texture!==S&&(x.texture!==null&&x.texture.removeEventListener("dispose",x.onTextureDispose),S.addEventListener("dispose",x.onTextureDispose),x.texture=S),x.version=S.pmremVersion,x.blurriness=b}return x.renderTarget.texture}function g(T){let S=!1,x=_(T);x===null?M(a,o):x&&x.isColor&&(M(x,1),S=!0);let b=i.xr.getEnvironmentBlendMode();b==="additive"?e.buffers.color.setClear(0,0,0,1,r):b==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(i.autoClear||S)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function v(T,S){let x=_(S);x&&x.isCubeTexture?(c===void 0&&(c=new ce(new ci(1,1,1),new Ue({name:"BackgroundCubeMaterial",uniforms:Hs(fi.backgroundCube.uniforms),vertexShader:fi.backgroundCube.vertexShader,fragmentShader:fi.backgroundCube.fragmentShader,side:je,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(b,C,A){this.matrixWorld.copyPosition(A.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=x,c.material.uniforms.backgroundBlurriness.value=S.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(Dv.makeRotationFromEuler(S.backgroundRotation)).transpose(),x.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(Gp),c.material.toneMapped=oe.getTransfer(x.colorSpace)!==ve,(h!==x||f!==x.version||u!==i.toneMapping)&&(c.material.needsUpdate=!0,h=x,f=x.version,u=i.toneMapping),c.layers.enableAll(),T.unshift(c,c.geometry,c.material,0,0,null)):x&&x.isTexture&&(l===void 0&&(l=new ce(new Di(2,2),new Ue({name:"BackgroundMaterial",uniforms:Hs(fi.background.uniforms),vertexShader:fi.background.vertexShader,fragmentShader:fi.background.fragmentShader,side:ss,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=x,l.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,l.material.toneMapped=oe.getTransfer(x.colorSpace)!==ve,x.matrixAutoUpdate===!0&&x.updateMatrix(),l.material.uniforms.uvTransform.value.copy(x.matrix),(h!==x||f!==x.version||u!==i.toneMapping)&&(l.material.needsUpdate=!0,h=x,f=x.version,u=i.toneMapping),l.layers.enableAll(),T.unshift(l,l.geometry,l.material,0,0,null))}function M(T,S){T.getRGB(Ec,Fu(i)),e.buffers.color.setClear(Ec.r,Ec.g,Ec.b,S,r)}function y(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),d=new WeakMap,p!==null&&(p.dispose(),p=null)}return{getClearColor:function(){return a},setClearColor:function(T,S=1){a.set(T),o=S,M(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(T){o=T,M(a,o)},render:g,addToRenderList:v,dispose:y}}function Uv(i,t){let e=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=u(null),r=s,a=!1;function o(I,F,U,O,G){let X=!1,z=f(I,O,U,F);r!==z&&(r=z,c(r.object)),X=d(I,O,U,G),X&&p(I,O,U,G),G!==null&&t.update(G,i.ELEMENT_ARRAY_BUFFER),(X||a)&&(a=!1,y(I,F,U,O),G!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,t.get(G).buffer))}function l(){return i.createVertexArray()}function c(I){return i.bindVertexArray(I)}function h(I){return i.deleteVertexArray(I)}function f(I,F,U,O){let G=O.wireframe===!0,X=n[F.id];X===void 0&&(X={},n[F.id]=X);let z=I.isInstancedMesh===!0?I.id:0,K=X[z];K===void 0&&(K={},X[z]=K);let W=K[U.id];W===void 0&&(W={},K[U.id]=W);let et=W[G];return et===void 0&&(et=u(l()),W[G]=et),et}function u(I){let F=[],U=[],O=[];for(let G=0;G<e;G++)F[G]=0,U[G]=0,O[G]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:F,enabledAttributes:U,attributeDivisors:O,object:I,attributes:{},index:null}}function d(I,F,U,O){let G=r.attributes,X=F.attributes,z=0,K=U.getAttributes();for(let W in K)if(K[W].location>=0){let dt=G[W],wt=X[W];if(wt===void 0&&(W==="instanceMatrix"&&I.instanceMatrix&&(wt=I.instanceMatrix),W==="instanceColor"&&I.instanceColor&&(wt=I.instanceColor)),dt===void 0||dt.attribute!==wt||wt&&dt.data!==wt.data)return!0;z++}return r.attributesNum!==z||r.index!==O}function p(I,F,U,O){let G={},X=F.attributes,z=0,K=U.getAttributes();for(let W in K)if(K[W].location>=0){let dt=X[W];dt===void 0&&(W==="instanceMatrix"&&I.instanceMatrix&&(dt=I.instanceMatrix),W==="instanceColor"&&I.instanceColor&&(dt=I.instanceColor));let wt={};wt.attribute=dt,dt&&dt.data&&(wt.data=dt.data),G[W]=wt,z++}r.attributes=G,r.attributesNum=z,r.index=O}function _(){let I=r.newAttributes;for(let F=0,U=I.length;F<U;F++)I[F]=0}function m(I){g(I,0)}function g(I,F){let U=r.newAttributes,O=r.enabledAttributes,G=r.attributeDivisors;U[I]=1,O[I]===0&&(i.enableVertexAttribArray(I),O[I]=1),G[I]!==F&&(i.vertexAttribDivisor(I,F),G[I]=F)}function v(){let I=r.newAttributes,F=r.enabledAttributes;for(let U=0,O=F.length;U<O;U++)F[U]!==I[U]&&(i.disableVertexAttribArray(U),F[U]=0)}function M(I,F,U,O,G,X,z){z===!0?i.vertexAttribIPointer(I,F,U,G,X):i.vertexAttribPointer(I,F,U,O,G,X)}function y(I,F,U,O){_();let G=O.attributes,X=U.getAttributes(),z=F.defaultAttributeValues;for(let K in X){let W=X[K];if(W.location>=0){let et=G[K];if(et===void 0&&(K==="instanceMatrix"&&I.instanceMatrix&&(et=I.instanceMatrix),K==="instanceColor"&&I.instanceColor&&(et=I.instanceColor)),et!==void 0){let dt=et.normalized,wt=et.itemSize,$t=t.get(et);if($t===void 0)continue;let $=$t.buffer,_t=$t.type,Tt=$t.bytesPerElement,Ot=_t===i.INT||_t===i.UNSIGNED_INT||et.gpuType===zl;if(et.isInterleavedBufferAttribute){let vt=et.data,Bt=vt.isInterleavedBuffer===!0?vt.stride:vt.itemSize,Re=et.offset;if(vt.isInstancedInterleavedBuffer||vt.isInstancedBufferAttribute){for(let kt=0;kt<W.locationSize;kt++)g(W.location+kt,vt.meshPerAttribute);I.isInstancedMesh!==!0&&O._maxInstanceCount===void 0&&(O._maxInstanceCount=vt.meshPerAttribute*vt.count)}else for(let kt=0;kt<W.locationSize;kt++)m(W.location+kt);i.bindBuffer(i.ARRAY_BUFFER,$);for(let kt=0;kt<W.locationSize;kt++)M(W.location+kt,wt/W.locationSize,_t,dt,Bt*Tt,(Re+wt/W.locationSize*kt)*Tt,Ot)}else{if(et.isInstancedBufferAttribute){for(let vt=0;vt<W.locationSize;vt++)g(W.location+vt,et.meshPerAttribute);I.isInstancedMesh!==!0&&O._maxInstanceCount===void 0&&(O._maxInstanceCount=et.meshPerAttribute*et.count)}else for(let vt=0;vt<W.locationSize;vt++)m(W.location+vt);i.bindBuffer(i.ARRAY_BUFFER,$);for(let vt=0;vt<W.locationSize;vt++)M(W.location+vt,wt/W.locationSize,_t,dt,wt*Tt,wt/W.locationSize*vt*Tt,Ot)}}else if(z!==void 0){let dt=z[K];if(dt!==void 0)switch(dt.length){case 2:i.vertexAttrib2fv(W.location,dt);break;case 3:i.vertexAttrib3fv(W.location,dt);break;case 4:i.vertexAttrib4fv(W.location,dt);break;default:i.vertexAttrib1fv(W.location,dt)}}}}v()}function T(){C();for(let I in n){let F=n[I];for(let U in F){let O=F[U];for(let G in O){let X=O[G];for(let z in X)h(X[z].object),delete X[z];delete O[G]}}delete n[I]}}function S(I){if(n[I.id]===void 0)return;let F=n[I.id];for(let U in F){let O=F[U];for(let G in O){let X=O[G];for(let z in X)h(X[z].object),delete X[z];delete O[G]}}delete n[I.id]}function x(I){for(let F in n){let U=n[F];for(let O in U){let G=U[O];if(G[I.id]===void 0)continue;let X=G[I.id];for(let z in X)h(X[z].object),delete X[z];delete G[I.id]}}}function b(I){for(let F in n){let U=n[F],O=I.isInstancedMesh===!0?I.id:0,G=U[O];if(G!==void 0){for(let X in G){let z=G[X];for(let K in z)h(z[K].object),delete z[K];delete G[X]}delete U[O],Object.keys(U).length===0&&delete n[F]}}}function C(){A(),a=!0,r!==s&&(r=s,c(r.object))}function A(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:C,resetDefaultState:A,dispose:T,releaseStatesOfGeometry:S,releaseStatesOfObject:b,releaseStatesOfProgram:x,initAttributes:_,enableAttribute:m,disableUnusedAttributes:v}}function Fv(i,t,e){let n;function s(l){n=l}function r(l,c){i.drawArrays(n,l,c),e.update(c,n,1)}function a(l,c,h){h!==0&&(i.drawArraysInstanced(n,l,c,h),e.update(c,n,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let u=0;for(let d=0;d<h;d++)u+=c[d];e.update(u,n,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function Ov(i,t,e,n){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){let x=t.get("EXT_texture_filter_anisotropic");s=i.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(x){return!(x!==ti&&n.convert(x)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(x){let b=x===Cn&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(x!==yn&&x!==Rn&&!b&&n.convert(x)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(x){if(x==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";x="mediump"}return x==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(Vt("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let f=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),u=e.logarithmicDepthBuffer===!0&&f===!1;e.reversedDepthBuffer===!0&&f===!1&&Vt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&f===!0&&Vt("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let d=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),p=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),_=i.getParameter(i.MAX_TEXTURE_SIZE),m=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),g=i.getParameter(i.MAX_VERTEX_ATTRIBS),v=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),M=i.getParameter(i.MAX_VARYING_VECTORS),y=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),T=i.getParameter(i.MAX_SAMPLES),S=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:u,reversedDepthBuffer:f,maxTextures:d,maxVertexTextures:p,maxTextureSize:_,maxCubemapSize:m,maxAttributes:g,maxVertexUniforms:v,maxVaryings:M,maxFragmentUniforms:y,maxSamples:T,samples:S}}function Bv(i){let t=this,e=null,n=0,s=!1,r=!1,a=new Jn,o=new qt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(f,u){let d=f.length!==0||u||n!==0||s;return s=u,n=f.length,d},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(f,u){e=h(f,u,0)},this.setState=function(f,u,d){let p=f.clippingPlanes,_=f.clipIntersection,m=f.clipShadows,g=i.get(f);if(!s||p===null||p.length===0||r&&!m)r?h(null):c();else{let v=r?0:n,M=v*4,y=g.clippingState||null;l.value=y,y=h(p,u,M,d);for(let T=0;T!==M;++T)y[T]=e[T];g.clippingState=y,this.numIntersection=_?this.numPlanes:0,this.numPlanes+=v}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=n>0),t.numPlanes=n,t.numIntersection=0}function h(f,u,d,p){let _=f!==null?f.length:0,m=null;if(_!==0){if(m=l.value,p!==!0||m===null){let g=d+_*4,v=u.matrixWorldInverse;o.getNormalMatrix(v),(m===null||m.length<g)&&(m=new Float32Array(g));for(let M=0,y=d;M!==_;++M,y+=4)a.copy(f[M]).applyMatrix4(v,o),a.normal.toArray(m,y),m[y+3]=a.constant}l.value=m,l.needsUpdate=!0}return t.numPlanes=_,t.numIntersection=0,m}}var Sp=256,kv=3,zv=20,Vp=256,Wp=16,Hv=3,Gv=new N,Vv=new It,Cc=class i{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Ac(t,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,n=.1,s=100,r={}){let{size:a=256,position:o=Gv}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);let f=l.autoClear,u=l.autoClearColor,d=l.autoClearDepth,p=l.autoClearStencil,_=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,_===null&&(t.background=l.getClearColor(Vv));let m=new Er(n,s,h);return m.position.copy(o),m.update(l,t),l.autoClear=f,l.autoClearColor=u,l.autoClearDepth=d,l.autoClearStencil=p,t.background=_,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(Sp,ja(t))}_fromTexture(t,e){t.mapping===Fi||t.mapping===rs?this._setSize(t.image.length===0?Sp:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);let n=e||this._allocateTarget();return this._cubeMapGenerator.fromTexture(t,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let t=this._cubeSize,e=Rc(t,!1,!1),n=Math.log2(t)-kv;for(let s=0;s<=n;s++)e.texture.mipmaps.push({width:t>>s,height:t>>s});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==e||t&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=Rc(e,!0,t)),this._sourceTarget}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=Wv(),this._integrationMaterial=Xv());let e=this._cubeSize,n=t.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/Wp);for(let a=0;a<=n;a++){let o=i.lodToRoughness(a,n);if(a>n-Hv)r.roughness.value=o,this._cubeMapGenerator.render(t,a,this._integrationMaterial);else{let l=o>0?Math.log2(e)+.5*Math.log2(6/(Vp*Math.pow(o,4)))+.5:0;s.roughness.value=o,s.lodBias.value=l,this._cubeMapGenerator.render(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=qv());let n=this._blurMaterial,s=n.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(t,0,n),s.envMap.value=t.texture,this._cubeMapGenerator.render(r,0,n)}};function Wv(){return Pr("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${Vp}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function Xv(){return Pr("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:Wp}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function qv(){return Pr("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${zv}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function Yv(i){let t=new WeakMap,e=new WeakMap,n=null;function s(u,d=!1){return u==null?null:d?a(u):r(u)}function r(u){if(u&&u.isTexture){let d=u.mapping;if(d===Va||d===Wa)if(t.has(u)){let p=t.get(u).texture;return o(p,u.mapping)}else{let p=u.image;if(p&&p.height>0){let _=new eo(p.height);return _.fromEquirectangularTexture(i,u),t.set(u,_),u.addEventListener("dispose",c),o(_.texture,u.mapping)}else return null}}return u}function a(u){if(u&&u.isTexture&&u.isPMREMTexture!==!0){let d=u.mapping,p=d===Va||d===Wa,_=d===Fi||d===rs;if(p||_){let m=e.get(u),g=m!==void 0?m.texture.pmremVersion:0;if(u.isRenderTargetTexture&&u.pmremVersion!==g)return n===null&&(n=new Cc(i)),m=p?n.fromEquirectangular(u,m):n.fromCubemap(u,m),m.texture.pmremVersion=u.pmremVersion,e.set(u,m),m.texture;if(m!==void 0)return m.texture;{let v=u.image;return p&&v&&v.height>0||_&&v&&l(v)?(n===null&&(n=new Cc(i)),m=p?n.fromEquirectangular(u):n.fromCubemap(u),m.texture.pmremVersion=u.pmremVersion,e.set(u,m),u.addEventListener("dispose",h),m.texture):null}}}return u}function o(u,d){return d===Va?u.mapping=Fi:d===Wa&&(u.mapping=rs),u}function l(u){let d=0,p=6;for(let _=0;_<p;_++)u[_]!==void 0&&d++;return d===p}function c(u){let d=u.target;d.removeEventListener("dispose",c);let p=t.get(d);p!==void 0&&(t.delete(d),p.dispose())}function h(u){let d=u.target;d.removeEventListener("dispose",h);let p=e.get(d);p!==void 0&&(e.delete(d),p.dispose())}function f(){t=new WeakMap,e=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:s,dispose:f}}function $v(i){let t={};function e(n){if(t[n]!==void 0)return t[n];let s=i.getExtension(n);return t[n]=s,s}return{has:function(n){return e(n)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(n){let s=e(n);return s===null&&ri("WebGLRenderer: "+n+" extension not supported."),s}}}function Zv(i,t,e,n){let s={},r=new WeakMap,a=new FinalizationRegistry(p=>delete s[p]);function o(p){l(p.target)}function l(p){p.index!==null&&t.remove(p.index);for(let m in p.attributes)t.remove(p.attributes[m]);p.removeEventListener("dispose",o),delete s[p.id],a.unregister(p);let _=r.get(p);_&&(t.remove(_),r.delete(p)),n.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,e.memory.geometries--}function c(p,_){return s[_.id]!==void 0||(_.addEventListener("dispose",o),s[_.id]=new WeakRef(_),a.register(_,_.id,_),e.memory.geometries++),_}function h(p){let _=p.attributes;for(let m in _)t.update(_[m],i.ARRAY_BUFFER)}function f(p){let _=p.index,m=p.attributes.position,g=0;if(m===void 0)return;let v=_!==null?_.count:m.count-1,M=m.count>=65535?_a:xa,y=new M(Math.ceil(v/3)*6,1),T=y.array;if(_!==null){let x=_.array;g=_.version;for(let b=0,C=0;b<v;b+=3){let A=x[b+0],I=x[b+1],F=x[b+2];T[C++]=A,T[C++]=I,T[C++]=I,T[C++]=F,T[C++]=F,T[C++]=A}}else{g=m.version;for(let x=0,b=0;x<v;x+=3){let C=x+0,A=x+1,I=x+2;T[b++]=C,T[b++]=A,T[b++]=A,T[b++]=I,T[b++]=I,T[b++]=C}}y.version=g;let S=r.get(p);S&&t.remove(S),r.set(p,y)}function u(p){let _=r.get(p);if(_){let m=p.index;m!==null&&_.version<m.version&&f(p)}else f(p);return r.get(p)}function d(){for(let p in s){let _=s[p].deref();_!==void 0&&l(_)}}return{get:c,update:h,getWireframeAttribute:u,dispose:d}}function Jv(i,t,e){let n;function s(f){n=f}let r,a;function o(f){r=f.type,a=f.bytesPerElement}function l(f,u){i.drawElements(n,u,r,f*a),e.update(u,n,1)}function c(f,u,d){d!==0&&(i.drawElementsInstanced(n,u,r,f*a,d),e.update(u,n,d))}function h(f,u,d){if(d===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,u,0,r,f,0,d);let _=0;for(let m=0;m<d;m++)_+=u[m];e.update(_,n,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function Kv(i){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(e.calls++,a){case i.TRIANGLES:e.triangles+=o*(r/3);break;case i.LINES:e.lines+=o*(r/2);break;case i.LINE_STRIP:e.lines+=o*(r-1);break;case i.LINE_LOOP:e.lines+=o*r;break;case i.POINTS:e.points+=o*r;break;default:Gt("WebGLInfo: Unknown draw mode:",a);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:n}}function jv(i,t,e){let n=new WeakMap,s=new Me;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,f=h!==void 0?h.length:0,u=n.get(o);if(u===void 0||u.count!==f){let C=function(){x.dispose(),n.delete(o),o.removeEventListener("dispose",C)};u!==void 0&&u.texture.dispose();let d=o.morphAttributes.position!==void 0,p=o.morphAttributes.normal!==void 0,_=o.morphAttributes.color!==void 0,m=o.morphAttributes.position||[],g=o.morphAttributes.normal||[],v=o.morphAttributes.color||[],M=0;d===!0&&(M=1),p===!0&&(M=2),_===!0&&(M=3);let y=o.attributes.position.count*M,T=1;y>t.maxTextureSize&&(T=Math.ceil(y/t.maxTextureSize),y=t.maxTextureSize);let S=new Float32Array(y*T*4*f),x=new fa(S,y,T,f);x.type=Rn,x.needsUpdate=!0;let b=M*4;for(let A=0;A<f;A++){let I=m[A],F=g[A],U=v[A],O=y*T*4*A;for(let G=0;G<I.count;G++){let X=G*b;d===!0&&(s.fromBufferAttribute(I,G),S[O+X+0]=s.x,S[O+X+1]=s.y,S[O+X+2]=s.z,S[O+X+3]=0),p===!0&&(s.fromBufferAttribute(F,G),S[O+X+4]=s.x,S[O+X+5]=s.y,S[O+X+6]=s.z,S[O+X+7]=0),_===!0&&(s.fromBufferAttribute(U,G),S[O+X+8]=s.x,S[O+X+9]=s.y,S[O+X+10]=s.z,S[O+X+11]=U.itemSize===4?s.w:1)}}u={count:f,texture:x,size:new rt(y,T)},n.set(o,u),o.addEventListener("dispose",C)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",a.morphTexture,e);else{let d=0;for(let _=0;_<c.length;_++)d+=c[_];let p=o.morphTargetsRelative?1:1-d;l.getUniforms().setValue(i,"morphTargetBaseInfluence",p),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",u.texture,e),l.getUniforms().setValue(i,"morphTargetsTextureSize",u.size)}return{update:r}}function Qv(i,t,e,n,s){let r=new WeakMap;function a(c){let h=s.render.frame,f=c.geometry,u=t.get(c,f);if(r.get(u)!==h&&(t.update(u),r.set(u,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,i.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let d=c.skeleton;r.get(d)!==h&&(d.update(),r.set(d,h))}return u}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}var ty={[fu]:"LINEAR_TONE_MAPPING",[pu]:"REINHARD_TONE_MAPPING",[mu]:"CINEON_TONE_MAPPING",[gu]:"ACES_FILMIC_TONE_MAPPING",[_u]:"AGX_TONE_MAPPING",[Ga]:"NEUTRAL_TONE_MAPPING",[xu]:"CUSTOM_TONE_MAPPING"};function ey(i,t,e,n,s,r){let a=new fn(t,e,{type:i,depthBuffer:s,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new Ee;h.setAttribute("position",new le([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new le([0,2,0,0,2,0],2));let f=new Sl({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),u=new ce(h,f),d=new za(-1,1,1,-1,0,1),p=null,_=null,m=!1,g,v=null,M=[],y=!1,T=performance.now();this.setSize=function(S,x){a.setSize(S,x),o!==null&&o.setSize(S,x),l!==null&&l.setSize(S,x);for(let b=0;b<M.length;b++){let C=M[b];C.setSize&&C.setSize(S,x)}},this.setEffects=function(S){M=S,y=M.length>0&&M[0].isRenderPass===!0;let x=a.width,b=a.height;M.length>0&&o===null&&(o=new fn(x,b,{type:Cn,depthBuffer:!1,stencilBuffer:!1}),l=new fn(x,b,{type:Cn,depthBuffer:!1,stencilBuffer:!1}));let C=s===!0&&M.some(A=>A.needsDepthTexture===!0);C!==(a.depthTexture!==null)&&(C===!0&&c===null&&(c=new Ii(x,b),r===!0&&(c.format=ui,c.type=zs)),a.dispose(),a.depthTexture=C?c:null,a.resolveDepthBuffer=C,a.storeMultisampledDepthBuffer=C);for(let A=0;A<M.length;A++){let I=M[A];I.setSize&&I.setSize(x,b),C&&I.needsDepthTexture===!0&&I.setDepthTexture&&I.setDepthTexture(c)}},this.begin=function(S,x){if(m||S.toneMapping===hi&&M.length===0)return!1;if(v=x,x!==null){let b=x.width,C=x.height;(a.width!==b||a.height!==C)&&this.setSize(b,C)}return y===!1&&S.setRenderTarget(a),g=S.toneMapping,S.toneMapping=hi,!0},this.hasRenderPass=function(){return y},this.end=function(S){S.toneMapping=g,m=!0;let x=performance.now(),b=(x-T)/1e3;T=x;let C=a,A=o;for(let I=0;I<M.length;I++){let F=M[I];F.enabled!==!1&&(F.render(S,A,C,b),F.needsSwap!==!1&&(C=A,A=A===o?l:o))}if(p!==S.outputColorSpace||_!==S.toneMapping){p=S.outputColorSpace,_=S.toneMapping,f.defines={},oe.getTransfer(p)===ve&&(f.defines.SRGB_TRANSFER="");let I=ty[_];I&&(f.defines[I]=""),f.needsUpdate=!0}f.uniforms.tDiffuse.value=C.texture,S.setRenderTarget(v),S.render(u,d),v=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),f.dispose()}}var Xp=new vn,qp=new Ii(1,1),Yp=new wa(1),$p=new fa,Zp=new pl,Jp=new Sa,wp=[],Ep=[],Tp=new Float32Array(16),Ap=new Float32Array(9),Rp=new Float32Array(4);function Ir(i,t,e){let n=i[0];if(n<=0||n>0)return i;let s=t*e,r=wp[s];if(r===void 0&&(r=new Float32Array(s),wp[s]=r),t!==0){n.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,i[a].toArray(r,o)}return r}function qe(i,t){if(i.length!==t.length)return!1;for(let e=0,n=i.length;e<n;e++)if(i[e]!==t[e])return!1;return!0}function Ye(i,t){for(let e=0,n=t.length;e<n;e++)i[e]=t[e]}function Ic(i,t){let e=Ep[t];e===void 0&&(e=new Int32Array(t),Ep[t]=e);for(let n=0;n!==t;++n)e[n]=i.allocateTextureUnit();return e}function ny(i,t){let e=this.cache;e[0]!==t&&(i.uniform1f(this.addr,t),e[0]=t)}function iy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(qe(e,t))return;i.uniform2fv(this.addr,t),Ye(e,t)}}function sy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(i.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(qe(e,t))return;i.uniform3fv(this.addr,t),Ye(e,t)}}function ry(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(qe(e,t))return;i.uniform4fv(this.addr,t),Ye(e,t)}}function ay(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(qe(e,t))return;i.uniformMatrix2fv(this.addr,!1,t),Ye(e,t)}else{if(qe(e,n))return;Rp.set(n),i.uniformMatrix2fv(this.addr,!1,Rp),Ye(e,n)}}function oy(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(qe(e,t))return;i.uniformMatrix3fv(this.addr,!1,t),Ye(e,t)}else{if(qe(e,n))return;Ap.set(n),i.uniformMatrix3fv(this.addr,!1,Ap),Ye(e,n)}}function ly(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(qe(e,t))return;i.uniformMatrix4fv(this.addr,!1,t),Ye(e,t)}else{if(qe(e,n))return;Tp.set(n),i.uniformMatrix4fv(this.addr,!1,Tp),Ye(e,n)}}function cy(i,t){let e=this.cache;t=Number(t),e[0]!==t&&(i.uniform1i(this.addr,t),e[0]=t)}function hy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(qe(e,t))return;i.uniform2iv(this.addr,t),Ye(e,t)}}function uy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(qe(e,t))return;i.uniform3iv(this.addr,t),Ye(e,t)}}function dy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(qe(e,t))return;i.uniform4iv(this.addr,t),Ye(e,t)}}function fy(i,t){let e=this.cache;e[0]!==t&&(i.uniform1ui(this.addr,t),e[0]=t)}function py(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(qe(e,t))return;i.uniform2uiv(this.addr,t),Ye(e,t)}}function my(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(qe(e,t))return;i.uniform3uiv(this.addr,t),Ye(e,t)}}function gy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(qe(e,t))return;i.uniform4uiv(this.addr,t),Ye(e,t)}}function Lc(i){return i.version===0&&(i.compareFunction=Cu,i.needsUpdate=!0),i}function xy(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?r=Lc(qp):r=Xp,e.setTexture2D(t||r,s)}function _y(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture3D(t||Zp,s)}function vy(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_CUBE_SHADOW?r=Lc(Yp):r=Jp,e.setTextureCube(t||r,s)}function yy(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture2DArray(t||$p,s)}function My(i){switch(i){case 5126:return ny;case 35664:return iy;case 35665:return sy;case 35666:return ry;case 35674:return ay;case 35675:return oy;case 35676:return ly;case 5124:case 35670:return cy;case 35667:case 35671:return hy;case 35668:case 35672:return uy;case 35669:case 35673:return dy;case 5125:return fy;case 36294:return py;case 36295:return my;case 36296:return gy;case 35678:case 36198:case 36298:case 36306:case 35682:return xy;case 35679:case 36299:case 36307:return _y;case 35680:case 36300:case 36308:case 36293:return vy;case 36289:case 36303:case 36311:case 36292:return yy}}function by(i,t){i.uniform1fv(this.addr,t)}function Sy(i,t){let e=Ir(t,this.size,2);i.uniform2fv(this.addr,e)}function wy(i,t){let e=Ir(t,this.size,3);i.uniform3fv(this.addr,e)}function Ey(i,t){let e=Ir(t,this.size,4);i.uniform4fv(this.addr,e)}function Ty(i,t){let e=Ir(t,this.size,4);i.uniformMatrix2fv(this.addr,!1,e)}function Ay(i,t){let e=Ir(t,this.size,9);i.uniformMatrix3fv(this.addr,!1,e)}function Ry(i,t){let e=Ir(t,this.size,16);i.uniformMatrix4fv(this.addr,!1,e)}function Cy(i,t){i.uniform1iv(this.addr,t)}function Py(i,t){i.uniform2iv(this.addr,t)}function Iy(i,t){i.uniform3iv(this.addr,t)}function Ly(i,t){i.uniform4iv(this.addr,t)}function Dy(i,t){i.uniform1uiv(this.addr,t)}function Ny(i,t){i.uniform2uiv(this.addr,t)}function Uy(i,t){i.uniform3uiv(this.addr,t)}function Fy(i,t){i.uniform4uiv(this.addr,t)}function Oy(i,t,e){let n=this.cache,s=t.length,r=Ic(e,s);qe(n,r)||(i.uniform1iv(this.addr,r),Ye(n,r));let a;this.type===i.SAMPLER_2D_SHADOW?a=Lc(qp):a=Xp;for(let o=0;o!==s;++o)e.setTexture2D(t[o]||a,r[o])}function By(i,t,e){let n=this.cache,s=t.length,r=Ic(e,s);qe(n,r)||(i.uniform1iv(this.addr,r),Ye(n,r));for(let a=0;a!==s;++a)e.setTexture3D(t[a]||Zp,r[a])}function ky(i,t,e){let n=this.cache,s=t.length,r=Ic(e,s);qe(n,r)||(i.uniform1iv(this.addr,r),Ye(n,r));let a;this.type===i.SAMPLER_CUBE_SHADOW?a=Lc(Yp):a=Jp;for(let o=0;o!==s;++o)e.setTextureCube(t[o]||a,r[o])}function zy(i,t,e){let n=this.cache,s=t.length,r=Ic(e,s);qe(n,r)||(i.uniform1iv(this.addr,r),Ye(n,r));for(let a=0;a!==s;++a)e.setTexture2DArray(t[a]||$p,r[a])}function Hy(i){switch(i){case 5126:return by;case 35664:return Sy;case 35665:return wy;case 35666:return Ey;case 35674:return Ty;case 35675:return Ay;case 35676:return Ry;case 5124:case 35670:return Cy;case 35667:case 35671:return Py;case 35668:case 35672:return Iy;case 35669:case 35673:return Ly;case 5125:return Dy;case 36294:return Ny;case 36295:return Uy;case 36296:return Fy;case 35678:case 36198:case 36298:case 36306:case 35682:return Oy;case 35679:case 36299:case 36307:return By;case 35680:case 36300:case 36308:case 36293:return ky;case 36289:case 36303:case 36311:case 36292:return zy}}var Vu=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.setValue=My(e.type)}},Wu=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=Hy(e.type)}},Xu=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(t,e[o.id],n)}}},zu=/(\w+)(\])?(\[|\.)?/g;function Cp(i,t){i.seq.push(t),i.map[t.id]=t}function Gy(i,t,e){let n=i.name,s=n.length;for(zu.lastIndex=0;;){let r=zu.exec(n),a=zu.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){Cp(e,c===void 0?new Vu(o,i,t):new Wu(o,i,t));break}else{let f=e.map[o];f===void 0&&(f=new Xu(o),Cp(e,f)),e=f}}}var Cr=class{constructor(t,e){this.seq=[],this.map={};let n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<n;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);Gy(o,l,this)}let s=[],r=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(t,e,n,s){let r=this.map[e];r!==void 0&&r.setValue(t,n,s)}setOptional(t,e,n){let s=e[n];s!==void 0&&this.setValue(t,n,s)}static upload(t,e,n,s){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,s)}}static seqWithValue(t,e){let n=[];for(let s=0,r=t.length;s!==r;++s){let a=t[s];a.id in e&&n.push(a)}return n}};function Pp(i,t,e){let n=i.createShader(t);return i.shaderSource(n,e),i.compileShader(n),n}var Vy=37297,Wy=0;function Xy(i,t){let e=i.split(`
`),n=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=s;a<r;a++){let o=a+1;n.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return n.join(`
`)}var Ip=new qt;function qy(i){oe._getMatrix(Ip,oe.workingColorSpace,i);let t=`mat3( ${Ip.elements.map(e=>e.toFixed(4))} )`;switch(oe.getTransfer(i)){case ha:return[t,"LinearTransferOETF"];case ve:return[t,"sRGBTransferOETF"];default:return Vt("WebGLProgram: Unsupported color space: ",i),[t,"LinearTransferOETF"]}}function Lp(i,t,e){let n=i.getShaderParameter(t,i.COMPILE_STATUS),r=(i.getShaderInfoLog(t)||"").trim();if(n&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+Xy(i.getShaderSource(t),o)}else return r}function Yy(i,t){let e=qy(t);return[`vec4 ${i}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var $y={[fu]:"Linear",[pu]:"Reinhard",[mu]:"Cineon",[gu]:"ACESFilmic",[_u]:"AgX",[Ga]:"Neutral",[xu]:"Custom"};function Zy(i,t){let e=$y[t];return e===void 0?(Vt("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var Tc=new N;function Jy(){oe.getLuminanceCoefficients(Tc);let i=Tc.x.toFixed(4),t=Tc.y.toFixed(4),e=Tc.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Ky(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(to).join(`
`)}function jy(i){let t=[];for(let e in i){let n=i[e];n!==!1&&t.push("#define "+e+" "+n)}return t.join(`
`)}function Qy(i,t){let e={},n=i.getProgramParameter(t,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(t,s),a=r.name,o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:i.getAttribLocation(t,a),locationSize:o}}return e}function to(i){return i!==""}function Dp(i,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Np(i,t){return i.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var tM=/^[ \t]*#include +<([\w\d./]+)>/gm;function qu(i){return i.replace(tM,eM)}function eM(i,t){let e=Qt[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return qu(e)}var nM=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Up(i){return i.replace(nM,iM)}function iM(i,t,e,n){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Fp(i){let t=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?t+=`
#define HIGH_PRECISION`:i.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var sM={[Ha]:"SHADOWMAP_TYPE_PCF",[Tr]:"SHADOWMAP_TYPE_VSM"};function rM(i){return sM[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var aM={[rs]:"ENVMAP_MODE_REFRACTION"};function oM(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":aM[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}var lM={[Bl]:"ENVMAP_BLENDING_MULTIPLY",[Kf]:"ENVMAP_BLENDING_MIX",[jf]:"ENVMAP_BLENDING_ADD"};function cM(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":lM[i.combine]||"ENVMAP_BLENDING_NONE"}function hM(i,t,e,n){let s=i.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=rM(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=oM(e),f=cM(e),u=Ky(e),d=jy(r),p=s.createProgram(),_,m,g=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(_=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,d].filter(to).join(`
`),_.length>0&&(_+=`
`),m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,d].filter(to).join(`
`),m.length>0&&(m+=`
`)):(_=[Fp(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,d,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(to).join(`
`),m=[Fp(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,d,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+f:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==hi?"#define TONE_MAPPING":"",e.toneMapping!==hi?Qt.tonemapping_pars_fragment:"",e.toneMapping!==hi?Zy("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",Qt.colorspace_pars_fragment,Yy("linearToOutputTexel",e.outputColorSpace),Jy(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(to).join(`
`)),a=qu(a),a=Dp(a,e),a=Np(a,e),o=qu(o),o=Dp(o,e),o=Np(o,e),a=Up(a),o=Up(o),e.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,_=[u,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+_,m=["#define varying in",e.glslVersion===Iu?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Iu?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let v=g+_+a,M=g+m+o,y=Pp(s,s.VERTEX_SHADER,v),T=Pp(s,s.FRAGMENT_SHADER,M);s.attachShader(p,y),s.attachShader(p,T),e.index0AttributeName!==void 0?s.bindAttribLocation(p,0,e.index0AttributeName):e.hasPositionAttribute===!0&&s.bindAttribLocation(p,0,"position"),s.linkProgram(p);function S(A){if(i.debug.checkShaderErrors){let I=s.getProgramInfoLog(p)||"",F=s.getShaderInfoLog(y)||"",U=s.getShaderInfoLog(T)||"",O=I.trim(),G=F.trim(),X=U.trim(),z=!0,K=!0;if(s.getProgramParameter(p,s.LINK_STATUS)===!1)if(z=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,p,y,T);else{let W=Lp(s,y,"vertex"),et=Lp(s,T,"fragment");Gt("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(p,s.VALIDATE_STATUS)+`

Material Name: `+A.name+`
Material Type: `+A.type+`

Program Info Log: `+O+`
`+W+`
`+et)}else O!==""?Vt("WebGLProgram: Program Info Log:",O):(G===""||X==="")&&(K=!1);K&&(A.diagnostics={runnable:z,programLog:O,vertexShader:{log:G,prefix:_},fragmentShader:{log:X,prefix:m}})}s.deleteShader(y),s.deleteShader(T),x=new Cr(s,p),b=Qy(s,p)}let x;this.getUniforms=function(){return x===void 0&&S(this),x};let b;this.getAttributes=function(){return b===void 0&&S(this),b};let C=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return C===!1&&(C=s.getProgramParameter(p,Vy)),C},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(p),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=Wy++,this.cacheKey=t,this.usedTimes=1,this.program=p,this.vertexShader=y,this.fragmentShader=T,this}var uM=0,Yu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,n){let s=this._getShaderCacheForMaterial(t);return s.has(e)===!1&&(s.add(e),e.usedTimes++),s.has(n)===!1&&(s.add(n),n.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let n of e)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,n=e.get(t);return n===void 0&&(n=new Set,e.set(t,n)),n}_getShaderStage(t){let e=this.shaderCache,n=e.get(t);return n===void 0&&(n=new $u(t),e.set(t,n)),n}},$u=class{constructor(t){this.id=uM++,this.code=t,this.usedTimes=0}};function dM(i){return i===as||i===Za||i===Ja}function fM(i,t,e,n,s,r){let a=new pa,o=new Yu,l=new Set,c=[],h=new Map,f=n.logarithmicDepthBuffer,u={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function d(x){return l.add(x),x===0?"uv":`uv${x}`}function p(x,b,C,A,I,F){let U=A.fog,O=I.geometry,G=x.isMeshStandardMaterial||x.isMeshLambertMaterial||x.isMeshPhongMaterial?A.environment:null,X=x.isMeshStandardMaterial||x.isMeshLambertMaterial&&!x.envMap||x.isMeshPhongMaterial&&!x.envMap,z=t.get(x.envMap||G,X),K=u[x.type],W=n.precision;x.precision!==null&&(W=n.getMaxPrecision(x.precision),W!==x.precision&&Vt("WebGLProgram.getParameters:",x.precision,"not supported, using",W,"instead."));let et=O.morphAttributes.position||O.morphAttributes.normal||O.morphAttributes.color,dt=et!==void 0?et.length:0,wt=0;O.morphAttributes.position!==void 0&&(wt=1),O.morphAttributes.normal!==void 0&&(wt=2),O.morphAttributes.color!==void 0&&(wt=3);let $t,$,_t,Tt;if(K){let Mt=fi[K];$t=Mt.vertexShader,$=Mt.fragmentShader}else{$t=x.vertexShader,$=x.fragmentShader;let Mt=o.getVertexShaderStage(x),Kt=o.getFragmentShaderStage(x);o.update(x,Mt,Kt),_t=Mt.id,Tt=Kt.id}let Ot=i.getRenderTarget(),vt=i.state.buffers.depth.getReversed(),Bt=I.isInstancedMesh===!0,Re=I.isBatchedMesh===!0,kt=!!x.map,te=!!x.matcap,ue=!!z,Q=ue&&z.isPMREMTexture===!0,ht=!!x.aoMap,ot=!!x.lightMap,Et=!!x.bumpMap&&x.wireframe===!1,gt=!!x.normalMap,Zt=!!x.displacementMap,Dt=!!x.emissiveMap,ne=!!x.metalnessMap,re=!!x.roughnessMap,me=x.anisotropy>0,D=x.clearcoat>0,He=x.diffuseRoughness>0,ie=x.dispersion>0,Se=x.retroreflectivity>0,lt=x.iridescence>0,Be=x.sheen>0,zt=x.transmission>0,Yt=me&&!!x.anisotropyMap,R=D&&!!x.clearcoatMap,w=D&&!!x.clearcoatNormalMap,B=D&&!!x.clearcoatRoughnessMap,nt=He&&!!x.diffuseRoughnessMap,j=lt&&!!x.iridescenceMap,ct=lt&&!!x.iridescenceThicknessMap,ft=Be&&!!x.sheenColorMap,Z=Be&&!!x.sheenRoughnessMap,J=!!x.specularMap,ut=!!x.specularColorMap,At=!!x.specularIntensityMap,P=zt&&!!x.transmissionMap,q=zt&&!!x.thicknessMap,it=!!x.gradientMap,at=!!x.alphaMap,xt=x.alphaTest>0,yt=!!x.alphaHash,Wt=!!x.extensions,st=hi;x.toneMapped&&(Ot===null||Ot.isXRRenderTarget===!0)&&(st=i.toneMapping);let Jt=Q?z.isCompressedCubeTexture?z.image[0].mipmaps:z.mipmaps:null,Lt={shaderID:K,shaderType:x.type,shaderName:x.name,vertexShader:$t,fragmentShader:$,defines:x.defines,customVertexShaderID:_t,customFragmentShaderID:Tt,isRawShaderMaterial:x.isRawShaderMaterial===!0,glslVersion:x.glslVersion,precision:W,batching:Re,batchingColor:Re&&I._colorsTexture!==null,instancing:Bt,instancingColor:Bt&&I.instanceColor!==null,instancingMorph:Bt&&I.morphTexture!==null,outputColorSpace:Ot===null?i.outputColorSpace:Ot.isXRRenderTarget===!0?Ot.texture.colorSpace:oe.workingColorSpace,alphaToCoverage:!!x.alphaToCoverage,map:kt,matcap:te,envMap:ue,envMapMode:ue&&z.mapping,envMapPMREM:Q,envMapMaxLod:Q?Jt.length-1:null,envMapSize:Q?Jt[0].width:null,aoMap:ht,lightMap:ot,bumpMap:Et,normalMap:gt,displacementMap:Zt,emissiveMap:Dt,normalMapObjectSpace:gt&&x.normalMapType===ep,normalMapTangentSpace:gt&&x.normalMapType===Sc,packedNormalMap:gt&&x.normalMapType===Sc&&dM(x.normalMap.format),metalnessMap:ne,roughnessMap:re,anisotropy:me,anisotropyMap:Yt,clearcoat:D,clearcoatMap:R,clearcoatNormalMap:w,clearcoatRoughnessMap:B,diffuseRoughness:He,diffuseRoughnessMap:nt,dispersion:ie,retroreflection:Se,iridescence:lt,iridescenceMap:j,iridescenceThicknessMap:ct,sheen:Be,sheenColorMap:ft,sheenRoughnessMap:Z,specularMap:J,specularColorMap:ut,specularIntensityMap:At,transmission:zt,transmissionMap:P,thicknessMap:q,gradientMap:it,opaque:x.transparent===!1&&x.blending===Ar&&x.alphaToCoverage===!1,alphaMap:at,alphaTest:xt,alphaHash:yt,combine:x.combine,mapUv:kt&&d(x.map.channel),aoMapUv:ht&&d(x.aoMap.channel),lightMapUv:ot&&d(x.lightMap.channel),bumpMapUv:Et&&d(x.bumpMap.channel),normalMapUv:gt&&d(x.normalMap.channel),displacementMapUv:Zt&&d(x.displacementMap.channel),emissiveMapUv:Dt&&d(x.emissiveMap.channel),metalnessMapUv:ne&&d(x.metalnessMap.channel),roughnessMapUv:re&&d(x.roughnessMap.channel),anisotropyMapUv:Yt&&d(x.anisotropyMap.channel),clearcoatMapUv:R&&d(x.clearcoatMap.channel),clearcoatNormalMapUv:w&&d(x.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:B&&d(x.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:nt&&d(x.diffuseRoughnessMap.channel),iridescenceMapUv:j&&d(x.iridescenceMap.channel),iridescenceThicknessMapUv:ct&&d(x.iridescenceThicknessMap.channel),sheenColorMapUv:ft&&d(x.sheenColorMap.channel),sheenRoughnessMapUv:Z&&d(x.sheenRoughnessMap.channel),specularMapUv:J&&d(x.specularMap.channel),specularColorMapUv:ut&&d(x.specularColorMap.channel),specularIntensityMapUv:At&&d(x.specularIntensityMap.channel),transmissionMapUv:P&&d(x.transmissionMap.channel),thicknessMapUv:q&&d(x.thicknessMap.channel),alphaMapUv:at&&d(x.alphaMap.channel),vertexTangents:!!O.attributes.tangent&&(gt||me),vertexNormals:!!O.attributes.normal,vertexColors:x.vertexColors,vertexAlphas:x.vertexColors===!0&&!!O.attributes.color&&O.attributes.color.itemSize===4,pointsUvs:I.isPoints===!0&&!!O.attributes.uv&&(kt||at),fog:!!U,useFog:x.fog===!0,fogExp2:!!U&&U.isFogExp2,flatShading:x.wireframe===!1&&(x.flatShading===!0||O.attributes.normal===void 0&&gt===!1&&(x.isMeshLambertMaterial||x.isMeshPhongMaterial||x.isMeshStandardMaterial||x.isMeshPhysicalMaterial)),sizeAttenuation:x.sizeAttenuation===!0,logarithmicDepthBuffer:f,reversedDepthBuffer:vt,skinning:I.isSkinnedMesh===!0,hasPositionAttribute:O.attributes.position!==void 0,morphTargets:O.morphAttributes.position!==void 0,morphNormals:O.morphAttributes.normal!==void 0,morphColors:O.morphAttributes.color!==void 0,morphTargetsCount:dt,morphTextureStride:wt,numSunLights:b.sun.length,numDirLights:b.directional.length,numPointLights:b.point.length,numSpotLights:b.spot.length,numSpotLightMaps:b.spotLightMap.length,numRectAreaLights:b.rectArea.length,numHemiLights:b.hemi.length,numSunLightShadows:b.sunShadowMap.length,numDirLightShadows:b.directionalShadowMap.length,numPointLightShadows:b.pointShadowMap.length,numSpotLightShadows:b.spotShadowMap.length,numSpotLightShadowsWithMaps:b.numSpotLightShadowsWithMaps,numLightProbeGrids:F.filter(Mt=>Mt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:x.dithering,shadowMapEnabled:i.shadowMap.enabled&&C.length>0,shadowMapType:i.shadowMap.type,toneMapping:st,decodeVideoTexture:kt&&x.map.isVideoTexture===!0&&oe.getTransfer(x.map.colorSpace)===ve,decodeVideoTextureEmissive:Dt&&x.emissiveMap.isVideoTexture===!0&&oe.getTransfer(x.emissiveMap.colorSpace)===ve,premultipliedAlpha:x.premultipliedAlpha,doubleSided:x.side===Qe,flipSided:x.side===je,useDepthPacking:x.depthPacking>=0,depthPacking:x.depthPacking||0,index0AttributeName:x.index0AttributeName,extensionClipCullDistance:Wt&&x.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Wt&&x.extensions.multiDraw===!0||Re)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:x.customProgramCacheKey()};return Lt.vertexUv1s=l.has(1),Lt.vertexUv2s=l.has(2),Lt.vertexUv3s=l.has(3),l.clear(),Lt}function _(x){let b=[];if(x.shaderID?b.push(x.shaderID):(b.push(x.customVertexShaderID),b.push(x.customFragmentShaderID)),x.defines!==void 0)for(let C in x.defines)b.push(C),b.push(x.defines[C]);return x.isRawShaderMaterial===!1&&(m(b,x),g(b,x)),b.push(x.customProgramCacheKey),b.join()}function m(x,b){x.push(b.precision),x.push(b.outputColorSpace),x.push(b.envMapMode),x.push(b.envMapPMREM),x.push(b.envMapMaxLod),x.push(b.envMapSize),x.push(b.mapUv),x.push(b.alphaMapUv),x.push(b.lightMapUv),x.push(b.aoMapUv),x.push(b.bumpMapUv),x.push(b.normalMapUv),x.push(b.displacementMapUv),x.push(b.emissiveMapUv),x.push(b.metalnessMapUv),x.push(b.roughnessMapUv),x.push(b.anisotropyMapUv),x.push(b.clearcoatMapUv),x.push(b.clearcoatNormalMapUv),x.push(b.clearcoatRoughnessMapUv),x.push(b.diffuseRoughnessMapUv),x.push(b.iridescenceMapUv),x.push(b.iridescenceThicknessMapUv),x.push(b.sheenColorMapUv),x.push(b.sheenRoughnessMapUv),x.push(b.specularMapUv),x.push(b.specularColorMapUv),x.push(b.specularIntensityMapUv),x.push(b.transmissionMapUv),x.push(b.thicknessMapUv),x.push(b.combine),x.push(b.fogExp2),x.push(b.sizeAttenuation),x.push(b.morphTargetsCount),x.push(b.numSunLights),x.push(b.numDirLights),x.push(b.numPointLights),x.push(b.numSpotLights),x.push(b.numSpotLightMaps),x.push(b.numHemiLights),x.push(b.numRectAreaLights),x.push(b.numSunLightShadows),x.push(b.numDirLightShadows),x.push(b.numPointLightShadows),x.push(b.numSpotLightShadows),x.push(b.numSpotLightShadowsWithMaps),x.push(b.numLightProbeGrids),x.push(b.shadowMapType),x.push(b.toneMapping),x.push(b.numClippingPlanes),x.push(b.numClipIntersection),x.push(b.depthPacking)}function g(x,b){a.disableAll(),b.instancing&&a.enable(0),b.instancingColor&&a.enable(1),b.instancingMorph&&a.enable(2),b.matcap&&a.enable(3),b.envMap&&a.enable(4),b.normalMapObjectSpace&&a.enable(5),b.normalMapTangentSpace&&a.enable(6),b.clearcoat&&a.enable(7),b.iridescence&&a.enable(8),b.alphaTest&&a.enable(9),b.vertexColors&&a.enable(10),b.vertexAlphas&&a.enable(11),b.vertexUv1s&&a.enable(12),b.vertexUv2s&&a.enable(13),b.vertexUv3s&&a.enable(14),b.vertexTangents&&a.enable(15),b.anisotropy&&a.enable(16),b.alphaHash&&a.enable(17),b.batching&&a.enable(18),b.dispersion&&a.enable(19),b.retroreflection&&a.enable(24),b.diffuseRoughness&&a.enable(25),b.batchingColor&&a.enable(20),b.gradientMap&&a.enable(21),b.packedNormalMap&&a.enable(22),b.vertexNormals&&a.enable(23),x.push(a.mask),a.disableAll(),b.fog&&a.enable(0),b.useFog&&a.enable(1),b.flatShading&&a.enable(2),b.logarithmicDepthBuffer&&a.enable(3),b.reversedDepthBuffer&&a.enable(4),b.skinning&&a.enable(5),b.morphTargets&&a.enable(6),b.morphNormals&&a.enable(7),b.morphColors&&a.enable(8),b.premultipliedAlpha&&a.enable(9),b.shadowMapEnabled&&a.enable(10),b.doubleSided&&a.enable(11),b.flipSided&&a.enable(12),b.useDepthPacking&&a.enable(13),b.dithering&&a.enable(14),b.transmission&&a.enable(15),b.sheen&&a.enable(16),b.opaque&&a.enable(17),b.pointsUvs&&a.enable(18),b.decodeVideoTexture&&a.enable(19),b.decodeVideoTextureEmissive&&a.enable(20),b.alphaToCoverage&&a.enable(21),b.numLightProbeGrids>0&&a.enable(22),b.hasPositionAttribute&&a.enable(23),x.push(a.mask)}function v(x){let b=u[x.type],C;if(b){let A=fi[b];C=xp.clone(A.uniforms)}else C=x.uniforms;return C}function M(x,b){let C=h.get(b);return C!==void 0?++C.usedTimes:(C=new hM(i,b,x,s),c.push(C),h.set(b,C)),C}function y(x){if(--x.usedTimes===0){let b=c.indexOf(x);c[b]=c[c.length-1],c.pop(),h.delete(x.cacheKey),x.destroy()}}function T(x){o.remove(x)}function S(){o.dispose()}return{getParameters:p,getProgramCacheKey:_,getUniforms:v,acquireProgram:M,releaseProgram:y,releaseShaderCache:T,programs:c,dispose:S}}function pM(){let i=new WeakMap;function t(a){return i.has(a)}function e(a){let o=i.get(a);return o===void 0&&(o={},i.set(a,o)),o}function n(a){i.delete(a)}function s(a,o,l){i.get(a)[o]=l}function r(){i=new WeakMap}return{has:t,get:e,remove:n,update:s,dispose:r}}function mM(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.material.id!==t.material.id?i.material.id-t.material.id:i.materialVariant!==t.materialVariant?i.materialVariant-t.materialVariant:i.z!==t.z?i.z-t.z:i.id-t.id}function Op(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.z!==t.z?t.z-i.z:i.id-t.id}function Bp(){let i=[],t=0,e=[],n=[],s=[];function r(){t=0,e.length=0,n.length=0,s.length=0}function a(u){let d=0;return u.isInstancedMesh&&(d+=2),u.isSkinnedMesh&&(d+=1),d}function o(u,d,p,_,m,g){let v=i[t];return v===void 0?(v={id:u.id,object:u,geometry:d,material:p,materialVariant:a(u),groupOrder:_,renderOrder:u.renderOrder,z:m,group:g},i[t]=v):(v.id=u.id,v.object=u,v.geometry=d,v.material=p,v.materialVariant=a(u),v.groupOrder=_,v.renderOrder=u.renderOrder,v.z=m,v.group=g),t++,v}function l(u,d,p,_,m,g,v){v.reversedDepth===!0&&(m=-m);let M=o(u,d,p,_,m,g);p.transmission>0?n.push(M):p.transparent===!0?s.push(M):e.push(M)}function c(u,d,p,_,m,g){let v=o(u,d,p,_,m,g);p.transmission>0?n.unshift(v):p.transparent===!0?s.unshift(v):e.unshift(v)}function h(u,d){e.length>1&&e.sort(u||mM),n.length>1&&n.sort(d||Op),s.length>1&&s.sort(d||Op)}function f(){for(let u=t,d=i.length;u<d;u++){let p=i[u];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:e,transmissive:n,transparent:s,init:r,push:l,unshift:c,finish:f,sort:h}}function gM(){let i=new WeakMap;function t(n,s){let r=i.get(n),a;return r===void 0?(a=new Bp,i.set(n,[a])):s>=r.length?(a=new Bp,r.push(a)):a=r[s],a}function e(){i=new WeakMap}return{get:t,dispose:e}}function xM(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new N,color:new It};break;case"SpotLight":e={position:new N,direction:new N,color:new It,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new N,color:new It,distance:0,decay:0};break;case"HemisphereLight":e={direction:new N,skyColor:new It,groundColor:new It};break;case"RectAreaLight":e={color:new It,position:new N,halfWidth:new N,halfHeight:new N};break}return i[t.id]=e,e}}}function _M(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new rt};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new rt};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new rt,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[t.id]=e,e}}}var vM=0;function yM(i,t){return(t.castShadow?2:0)-(i.castShadow?2:0)+(t.map?1:0)-(i.map?1:0)}function MM(i){let t=new xM,e=_M(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new N,r=new he,a=new he;function o(c){let h=0,f=0,u=0,d=0,p=0,_=0,m=0,g=0,v=0,M=0,y=0,T=0,S=0,x=0,b=0,C=0;c.sort(yM);for(let I=0,F=c.length;I<F;I++){let U=c[I],O=U.color,G=U.intensity,X=U.distance,z=null;if(U.shadow&&U.shadow.map&&(U.shadow.map.texture.format===as?z=U.shadow.map.texture:z=U.shadow.map.depthTexture||U.shadow.map.texture),U.isAmbientLight)h+=O.r*G,f+=O.g*G,u+=O.b*G;else if(U.isSunLight){let K=t.get(U);if(K.color.copy(U.color).multiplyScalar(U.intensity),U.castShadow){let W=U.shadow,et=e.get(U);et.shadowIntensity=W.intensity,et.shadowBias=W.bias,et.shadowNormalBias=W.normalBias,et.shadowRadius=W.radius,et.shadowMapSize.copy(W.mapSize).multiply(W.getFrameExtents()),n.sunShadow[p]=et,n.sunShadowMap[p]=z;let dt=W.getViewportCount();for(let wt=0;wt<dt;wt++)n.sunShadowMatrix[_+wt]=W.getMatrix(wt),n.sunShadowCascade[_+wt]=W._cascadeData[wt];_+=dt,p++}n.sun[d]=K,d++}else if(U.isDirectionalLight){let K=t.get(U);if(K.color.copy(U.color).multiplyScalar(U.intensity),U.castShadow){let W=U.shadow,et=e.get(U);et.shadowIntensity=W.intensity,et.shadowBias=W.bias,et.shadowNormalBias=W.normalBias,et.shadowRadius=W.radius,et.shadowMapSize=W.mapSize,n.directionalShadow[m]=et,n.directionalShadowMap[m]=z,n.directionalShadowMatrix[m]=U.shadow.matrix,T++}n.directional[m]=K,m++}else if(U.isSpotLight){let K=t.get(U);K.position.setFromMatrixPosition(U.matrixWorld),K.color.copy(O).multiplyScalar(G),K.distance=X,K.coneCos=Math.cos(U.angle),K.penumbraCos=Math.cos(U.angle*(1-U.penumbra)),K.decay=U.decay,n.spot[v]=K;let W=U.shadow;if(U.map&&(n.spotLightMap[b]=U.map,b++,W.updateMatrices(U),U.castShadow&&C++),n.spotLightMatrix[v]=W.matrix,U.castShadow){let et=e.get(U);et.shadowIntensity=W.intensity,et.shadowBias=W.bias,et.shadowNormalBias=W.normalBias,et.shadowRadius=W.radius,et.shadowMapSize=W.mapSize,n.spotShadow[v]=et,n.spotShadowMap[v]=z,x++}v++}else if(U.isRectAreaLight){let K=t.get(U);K.color.copy(O).multiplyScalar(G),K.halfWidth.set(U.width*.5,0,0),K.halfHeight.set(0,U.height*.5,0),n.rectArea[M]=K,M++}else if(U.isPointLight){let K=t.get(U);if(K.color.copy(U.color).multiplyScalar(U.intensity),K.distance=U.distance,K.decay=U.decay,U.castShadow){let W=U.shadow,et=e.get(U);et.shadowIntensity=W.intensity,et.shadowBias=W.bias,et.shadowNormalBias=W.normalBias,et.shadowRadius=W.radius,et.shadowMapSize=W.mapSize,et.shadowCameraNear=W.camera.near,et.shadowCameraFar=W.camera.far,n.pointShadow[g]=et,n.pointShadowMap[g]=z,n.pointShadowMatrix[g]=U.shadow.matrix,S++}n.point[g]=K,g++}else if(U.isHemisphereLight){let K=t.get(U);K.skyColor.copy(U.color).multiplyScalar(G),K.groundColor.copy(U.groundColor).multiplyScalar(G),n.hemi[y]=K,y++}}M>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=bt.LTC_FLOAT_1,n.rectAreaLTC2=bt.LTC_FLOAT_2):(n.rectAreaLTC1=bt.LTC_HALF_1,n.rectAreaLTC2=bt.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=f,n.ambient[2]=u;let A=n.hash;(A.sunLength!==d||A.directionalLength!==m||A.pointLength!==g||A.spotLength!==v||A.rectAreaLength!==M||A.hemiLength!==y||A.numSunShadows!==p||A.numDirectionalShadows!==T||A.numPointShadows!==S||A.numSpotShadows!==x||A.numSpotMaps!==b)&&(n.sun.length=d,n.directional.length=m,n.spot.length=v,n.rectArea.length=M,n.point.length=g,n.hemi.length=y,n.sunShadow.length=p,n.sunShadowMap.length=p,n.sunShadowMatrix.length=_,n.sunShadowCascade.length=_,n.directionalShadow.length=T,n.directionalShadowMap.length=T,n.directionalShadowMatrix.length=T,n.pointShadow.length=S,n.pointShadowMap.length=S,n.pointShadowMatrix.length=S,n.spotShadow.length=x,n.spotShadowMap.length=x,n.spotLightMatrix.length=x+b-C,n.spotLightMap.length=b,n.numSpotLightShadowsWithMaps=C,A.sunLength=d,A.directionalLength=m,A.pointLength=g,A.spotLength=v,A.rectAreaLength=M,A.hemiLength=y,A.numSunShadows=p,A.numDirectionalShadows=T,A.numPointShadows=S,A.numSpotShadows=x,A.numSpotMaps=b,n.version=vM++)}function l(c,h){let f=0,u=0,d=0,p=0,_=0,m=0,g=h.matrixWorldInverse;for(let v=0,M=c.length;v<M;v++){let y=c[v];if(y.isSunLight){let T=n.sun[f];T.direction.setFromMatrixPosition(y.matrixWorld),T.direction.transformDirection(g),f++}else if(y.isDirectionalLight){let T=n.directional[u];T.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),u++}else if(y.isSpotLight){let T=n.spot[p];T.position.setFromMatrixPosition(y.matrixWorld),T.position.applyMatrix4(g),T.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),p++}else if(y.isRectAreaLight){let T=n.rectArea[_];T.position.setFromMatrixPosition(y.matrixWorld),T.position.applyMatrix4(g),a.identity(),r.copy(y.matrixWorld),r.premultiply(g),a.extractRotation(r),T.halfWidth.set(y.width*.5,0,0),T.halfHeight.set(0,y.height*.5,0),T.halfWidth.applyMatrix4(a),T.halfHeight.applyMatrix4(a),_++}else if(y.isPointLight){let T=n.point[d];T.position.setFromMatrixPosition(y.matrixWorld),T.position.applyMatrix4(g),d++}else if(y.isHemisphereLight){let T=n.hemi[m];T.direction.setFromMatrixPosition(y.matrixWorld),T.direction.transformDirection(g),m++}}}return{setup:o,setupView:l,state:n}}function kp(i){let t=new MM(i),e=[],n=[],s=[];function r(f){h.camera=f,e.length=0,n.length=0,s.length=0}function a(f){f.isLightProbeGrid?s.push(f):e.push(f)}function o(f){n.push(f)}function l(){t.setup(e),s.sort((f,u)=>f.priority-u.priority||f.id-u.id)}function c(f){t.setupView(e,f)}let h={lightsArray:e,shadowsArray:n,lightProbeGridArray:s,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function bM(i){let t=new WeakMap;function e(s,r=0){let a=t.get(s),o;return a===void 0?(o=new kp(i),t.set(s,[o])):r>=a.length?(o=new kp(i),a.push(o)):o=a[r],o}function n(){t=new WeakMap}return{get:e,dispose:n}}var SM=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,wM=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,EM=[new N(1,0,0),new N(-1,0,0),new N(0,1,0),new N(0,-1,0),new N(0,0,1),new N(0,0,-1)],TM=[new N(0,-1,0),new N(0,-1,0),new N(0,0,1),new N(0,0,-1),new N(0,-1,0),new N(0,-1,0)],zp=new he,Qa=new N,Hu=new N;function AM(i,t,e){let n=new Qi,s=new rt,r=new rt,a=new Me,o=new wl,l=new El,c={},h=e.maxTextureSize,f={[ss]:je,[je]:ss,[Qe]:Qe},u=new Ue({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new rt},radius:{value:4}},vertexShader:SM,fragmentShader:wM}),d=u.clone();d.defines.HORIZONTAL_PASS=1;let p=new Ee;p.setAttribute("position",new Ae(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let _=new ce(p,u),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Ha;let g=this.type;this.render=function(S,x,b){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||S.length===0)return;this.type===Lf&&(Vt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=Ha);let C=i.getRenderTarget(),A=i.getActiveCubeFace(),I=i.getActiveMipmapLevel(),F=i.state;F.setBlending(Bs),F.buffers.depth.getReversed()===!0?F.buffers.color.setClear(0,0,0,0):F.buffers.color.setClear(1,1,1,1),F.buffers.depth.setTest(!0),F.setScissorTest(!1);let U=g!==this.type;U&&x.traverse(function(O){O.material&&(Array.isArray(O.material)?O.material.forEach(G=>G.needsUpdate=!0):O.material.needsUpdate=!0)});for(let O=0,G=S.length;O<G;O++){let X=S[O],z=X.shadow;if(z===void 0){Vt("WebGLShadowMap:",X,"has no shadow.");continue}if(z.autoUpdate===!1&&z.needsUpdate===!1)continue;s.copy(z.mapSize);let K=z.getFrameExtents();s.multiply(K),r.copy(z.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/K.x),s.x=r.x*K.x,z.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/K.y),s.y=r.y*K.y,z.mapSize.y=r.y));let W=i.state.buffers.depth.getReversed();if(z.camera._reversedDepth=W,z.map===null||U===!0){if(z.map!==null&&(z.map.depthTexture!==null&&(z.map.depthTexture.dispose(),z.map.depthTexture=null),z.map.dispose()),this.type===Tr){if(X.isPointLight){Vt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}z.map=new fn(s.x,s.y,{format:as,type:Cn,minFilter:Ke,magFilter:Ke,generateMipmaps:!1}),z.map.texture.name=X.name+".shadowMap",z.map.depthTexture=new Ii(s.x,s.y,Rn),z.map.depthTexture.name=X.name+".shadowMapDepth",z.map.depthTexture.format=ai,z.map.depthTexture.compareFunction=null,z.map.depthTexture.minFilter=Ne,z.map.depthTexture.magFilter=Ne}else X.isPointLight?(z.map=new eo(s.x),z.map.depthTexture=new wa(s.x,Qn)):(z.map=new fn(s.x,s.y),z.map.depthTexture=new Ii(s.x,s.y,Qn)),z.map.depthTexture.name=X.name+".shadowMap",z.map.depthTexture.format=ai,this.type===Ha?(z.map.depthTexture.compareFunction=W?Ru:Au,z.map.depthTexture.minFilter=Ke,z.map.depthTexture.magFilter=Ke):(z.map.depthTexture.compareFunction=null,z.map.depthTexture.minFilter=Ne,z.map.depthTexture.magFilter=Ne);z.camera.updateProjectionMatrix()}z.map.isWebGLCubeRenderTarget!==!0&&(z.map.width!==s.x||z.map.height!==s.y)&&z.map.setSize(s.x,s.y);let et=z.map.isWebGLCubeRenderTarget?6:z.getViewportCount();X.isPointLight!==!0&&z.updateMatrices(X,b);let dt=(z.camera.layers.mask&4294967294)!==0?z.camera.layers:b.layers;for(let wt=0;wt<et;wt++){let $t=z.getCamera(wt);if(X.isPointLight){let $=z.camera,_t=z.matrix,Tt=X.distance||$.far;Tt!==$.far&&($.far=Tt,$.updateProjectionMatrix()),Qa.setFromMatrixPosition(X.matrixWorld),$.position.copy(Qa),Hu.copy($.position),Hu.add(EM[wt]),$.up.copy(TM[wt]),$.lookAt(Hu),$.updateMatrixWorld(),_t.makeTranslation(-Qa.x,-Qa.y,-Qa.z),zp.multiplyMatrices($.projectionMatrix,$.matrixWorldInverse),z._frustum.setFromProjectionMatrix(zp,$.coordinateSystem,$.reversedDepth)}if(z.map.isWebGLCubeRenderTarget)i.setRenderTarget(z.map,wt),i.clear();else{wt===0&&(i.setRenderTarget(z.map),i.clear());let $=z.getViewport(wt);a.set(r.x*$.x,r.y*$.y,r.x*$.z,r.y*$.w),F.viewport(a)}n=z.getFrustum(wt),y(x,b,$t,X,dt,this.type)}z.isPointLightShadow!==!0&&this.type===Tr&&v(z,b),z.needsUpdate=!1}g=this.type,m.needsUpdate=!1,i.setRenderTarget(C,A,I)};function v(S,x){let b=t.update(_);u.defines.VSM_SAMPLES!==S.blurSamples&&(u.defines.VSM_SAMPLES=S.blurSamples,d.defines.VSM_SAMPLES=S.blurSamples,u.needsUpdate=!0,d.needsUpdate=!0),S.mapPass===null?S.mapPass=new fn(s.x,s.y,{format:as,type:Cn}):(S.mapPass.width!==S.map.width||S.mapPass.height!==S.map.height)&&S.mapPass.setSize(S.map.width,S.map.height),u.uniforms.shadow_pass.value=S.map.depthTexture,u.uniforms.resolution.value.set(S.map.width,S.map.height),u.uniforms.radius.value=S.radius,i.setRenderTarget(S.mapPass),i.clear(),i.renderBufferDirect(x,null,b,u,_,null),d.uniforms.shadow_pass.value=S.mapPass.texture,d.uniforms.resolution.value.set(S.map.width,S.map.height),d.uniforms.radius.value=S.radius,i.setRenderTarget(S.map),i.clear(),i.renderBufferDirect(x,null,b,d,_,null)}function M(S,x,b,C){let A=null,I=b.isPointLight===!0?S.customDistanceMaterial:S.customDepthMaterial;if(I!==void 0)A=I;else if(A=b.isPointLight===!0?l:o,i.localClippingEnabled&&x.clipShadows===!0&&Array.isArray(x.clippingPlanes)&&x.clippingPlanes.length!==0||x.displacementMap&&x.displacementScale!==0||x.alphaMap&&x.alphaTest>0||x.map&&x.alphaTest>0||x.alphaToCoverage===!0){let F=A.uuid,U=x.uuid,O=c[F];O===void 0&&(O={},c[F]=O);let G=O[U];G===void 0&&(G=A.clone(),O[U]=G,x.addEventListener("dispose",T)),A=G}if(A.visible=x.visible,A.wireframe=x.wireframe,C===Tr?A.side=x.shadowSide!==null?x.shadowSide:x.side:A.side=x.shadowSide!==null?x.shadowSide:f[x.side],A.alphaMap=x.alphaMap,A.alphaTest=x.alphaToCoverage===!0?.5:x.alphaTest,A.map=x.map,A.clipShadows=x.clipShadows,A.clippingPlanes=x.clippingPlanes,A.clipIntersection=x.clipIntersection,A.displacementMap=x.displacementMap,A.displacementScale=x.displacementScale,A.displacementBias=x.displacementBias,A.wireframeLinewidth=x.wireframeLinewidth,A.linewidth=x.linewidth,b.isPointLight===!0&&A.isMeshDistanceMaterial===!0){let F=i.properties.get(A);F.light=b}return A}function y(S,x,b,C,A,I){if(S.visible===!1)return;if(S.layers.test(A)&&(S.isMesh||S.isLine||S.isPoints)&&(S.castShadow||S.receiveShadow&&I===Tr)&&(!S.frustumCulled||S.intersectsFrustum(n))){S.modelViewMatrix.multiplyMatrices(b.matrixWorldInverse,S.matrixWorld);let O=t.update(S),G=S.material;if(Array.isArray(G)){let X=O.groups;for(let z=0,K=X.length;z<K;z++){let W=X[z],et=G[W.materialIndex];if(et&&et.visible){let dt=M(S,et,C,I);S.onBeforeShadow(i,S,x,b,O,dt,W),i.renderBufferDirect(b,null,O,dt,S,W),S.onAfterShadow(i,S,x,b,O,dt,W)}}}else if(G.visible){let X=M(S,G,C,I);S.onBeforeShadow(i,S,x,b,O,X,null),i.renderBufferDirect(b,null,O,X,S,null),S.onAfterShadow(i,S,x,b,O,X,null)}}let U=S.children;for(let O=0,G=U.length;O<G;O++)y(U[O],x,b,C,A,I)}function T(S){S.target.removeEventListener("dispose",T);for(let b in c){let C=c[b],A=S.target.uuid;A in C&&(C[A].dispose(),delete C[A])}}}function RM(i,t){function e(){let P=!1,q=new Me,it=null,at=new Me(0,0,0,0);return{setMask:function(xt){it!==xt&&!P&&(i.colorMask(xt,xt,xt,xt),it=xt)},setLocked:function(xt){P=xt},setClear:function(xt,yt,Wt,st,Jt){Jt===!0&&(xt*=st,yt*=st,Wt*=st),q.set(xt,yt,Wt,st),at.equals(q)===!1&&(i.clearColor(xt,yt,Wt,st),at.copy(q))},reset:function(){P=!1,it=null,at.set(-1,0,0,0)}}}function n(){let P=!1,q=!1,it=null,at=null,xt=null;return{setReversed:function(yt){if(q!==yt){let Wt=t.get("EXT_clip_control");yt?Wt.clipControlEXT(Wt.LOWER_LEFT_EXT,Wt.ZERO_TO_ONE_EXT):Wt.clipControlEXT(Wt.LOWER_LEFT_EXT,Wt.NEGATIVE_ONE_TO_ONE_EXT),q=yt;let st=xt;xt=null,this.setClear(st)}},getReversed:function(){return q},setTest:function(yt){yt?vt(i.DEPTH_TEST):Bt(i.DEPTH_TEST)},setMask:function(yt){it!==yt&&!P&&(i.depthMask(yt),it=yt)},setFunc:function(yt){if(q&&(yt=up[yt]),at!==yt){switch(yt){case il:i.depthFunc(i.NEVER);break;case sl:i.depthFunc(i.ALWAYS);break;case rl:i.depthFunc(i.LESS);break;case fr:i.depthFunc(i.LEQUAL);break;case al:i.depthFunc(i.EQUAL);break;case ol:i.depthFunc(i.GEQUAL);break;case ll:i.depthFunc(i.GREATER);break;case cl:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}at=yt}},setLocked:function(yt){P=yt},setClear:function(yt){xt!==yt&&(xt=yt,q&&(yt=1-yt),i.clearDepth(yt))},reset:function(){P=!1,it=null,at=null,xt=null,q=!1}}}function s(){let P=!1,q=null,it=null,at=null,xt=null,yt=null,Wt=null,st=null,Jt=null;return{setTest:function(Lt){P||(Lt?vt(i.STENCIL_TEST):Bt(i.STENCIL_TEST))},setMask:function(Lt){q!==Lt&&!P&&(i.stencilMask(Lt),q=Lt)},setFunc:function(Lt,Mt,Kt){(it!==Lt||at!==Mt||xt!==Kt)&&(i.stencilFunc(Lt,Mt,Kt),it=Lt,at=Mt,xt=Kt)},setOp:function(Lt,Mt,Kt){(yt!==Lt||Wt!==Mt||st!==Kt)&&(i.stencilOp(Lt,Mt,Kt),yt=Lt,Wt=Mt,st=Kt)},setLocked:function(Lt){P=Lt},setClear:function(Lt){Jt!==Lt&&(i.clearStencil(Lt),Jt=Lt)},reset:function(){P=!1,q=null,it=null,at=null,xt=null,yt=null,Wt=null,st=null,Jt=null}}}let r=new e,a=new n,o=new s,l={},c=new WeakMap,h={},f={},u={},d=new WeakMap,p=[],_=null,m=!1,g=null,v=null,M=null,y=null,T=null,S=null,x=null,b=new It(0,0,0),C=0,A=!1,I=null,F=null,U=null,O=null,G=null,X=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),z=!1,K=0,W=i.getParameter(i.VERSION);W.indexOf("WebGL")!==-1?(K=parseFloat(/^WebGL (\d)/.exec(W)[1]),z=K>=1):W.indexOf("OpenGL ES")!==-1&&(K=parseFloat(/^OpenGL ES (\d)/.exec(W)[1]),z=K>=2);let et=null,dt={},wt=i.getParameter(i.SCISSOR_BOX),$t=i.getParameter(i.VIEWPORT),$=new Me().fromArray(wt),_t=new Me().fromArray($t);function Tt(P,q,it,at){let xt=new Uint8Array(4),yt=i.createTexture();i.bindTexture(P,yt),i.texParameteri(P,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(P,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let Wt=0;Wt<it;Wt++)P===i.TEXTURE_3D||P===i.TEXTURE_2D_ARRAY?i.texImage3D(q,0,i.RGBA,1,1,at,0,i.RGBA,i.UNSIGNED_BYTE,xt):i.texImage2D(q+Wt,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,xt);return yt}let Ot={};Ot[i.TEXTURE_2D]=Tt(i.TEXTURE_2D,i.TEXTURE_2D,1),Ot[i.TEXTURE_CUBE_MAP]=Tt(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),Ot[i.TEXTURE_2D_ARRAY]=Tt(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),Ot[i.TEXTURE_3D]=Tt(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),vt(i.DEPTH_TEST),a.setFunc(fr),gt(!1),Zt(lu),vt(i.CULL_FACE),ot(Bs);function vt(P){h[P]!==!0&&(i.enable(P),h[P]=!0)}function Bt(P){h[P]!==!1&&(i.disable(P),h[P]=!1)}function Re(P,q){return P===i.FRAMEBUFFER?u[i.DRAW_FRAMEBUFFER]===q&&u[i.READ_FRAMEBUFFER]===q?!1:(i.bindFramebuffer(i.FRAMEBUFFER,q),u[i.DRAW_FRAMEBUFFER]=q,u[i.READ_FRAMEBUFFER]=q,!0):u[P]===q?!1:(i.bindFramebuffer(P,q),u[P]=q,!0)}function kt(P){return P===i.FRAMEBUFFER&&(P=i.DRAW_FRAMEBUFFER),u[P]||null}function te(P,q){let it=p,at=!1;if(P){it=d.get(q),it===void 0&&(it=[],d.set(q,it));let xt=P.textures;if(it.length!==xt.length||it[0]!==i.COLOR_ATTACHMENT0){for(let yt=0,Wt=xt.length;yt<Wt;yt++)it[yt]=i.COLOR_ATTACHMENT0+yt;it.length=xt.length,at=!0}}else it[0]!==i.BACK&&(it[0]=i.BACK,at=!0);at&&i.drawBuffers(it)}function ue(P){return _!==P?(i.useProgram(P),_=P,!0):!1}let Q={[ks]:i.FUNC_ADD,[Nf]:i.FUNC_SUBTRACT,[Uf]:i.FUNC_REVERSE_SUBTRACT};Q[Ff]=i.MIN,Q[Of]=i.MAX;let ht={[Bf]:i.ZERO,[kf]:i.ONE,[zf]:i.SRC_COLOR,[uu]:i.SRC_ALPHA,[qf]:i.SRC_ALPHA_SATURATE,[Wf]:i.DST_COLOR,[Gf]:i.DST_ALPHA,[Hf]:i.ONE_MINUS_SRC_COLOR,[du]:i.ONE_MINUS_SRC_ALPHA,[Xf]:i.ONE_MINUS_DST_COLOR,[Vf]:i.ONE_MINUS_DST_ALPHA,[Yf]:i.CONSTANT_COLOR,[$f]:i.ONE_MINUS_CONSTANT_COLOR,[Zf]:i.CONSTANT_ALPHA,[Jf]:i.ONE_MINUS_CONSTANT_ALPHA};function ot(P,q,it,at,xt,yt,Wt,st,Jt,Lt){if(P===Bs){m===!0&&(Bt(i.BLEND),m=!1);return}if(m===!1&&(vt(i.BLEND),m=!0),P!==Df){if(P!==g||Lt!==A){if((v!==ks||T!==ks)&&(i.blendEquation(i.FUNC_ADD),v=ks,T=ks),Lt)switch(P){case Ar:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Ui:i.blendFunc(i.ONE,i.ONE);break;case cu:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case hu:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:Gt("WebGLState: Invalid blending: ",P);break}else switch(P){case Ar:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Ui:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case cu:Gt("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case hu:Gt("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Gt("WebGLState: Invalid blending: ",P);break}M=null,y=null,S=null,x=null,b.set(0,0,0),C=0,g=P,A=Lt}return}xt=xt||q,yt=yt||it,Wt=Wt||at,(q!==v||xt!==T)&&(i.blendEquationSeparate(Q[q],Q[xt]),v=q,T=xt),(it!==M||at!==y||yt!==S||Wt!==x)&&(i.blendFuncSeparate(ht[it],ht[at],ht[yt],ht[Wt]),M=it,y=at,S=yt,x=Wt),(st.equals(b)===!1||Jt!==C)&&(i.blendColor(st.r,st.g,st.b,Jt),b.copy(st),C=Jt),g=P,A=!1}function Et(P,q){P.side===Qe?Bt(i.CULL_FACE):vt(i.CULL_FACE);let it=P.side===je;q&&(it=!it),gt(it),P.blending===Ar&&P.transparent===!1?ot(Bs):ot(P.blending,P.blendEquation,P.blendSrc,P.blendDst,P.blendEquationAlpha,P.blendSrcAlpha,P.blendDstAlpha,P.blendColor,P.blendAlpha,P.premultipliedAlpha),a.setFunc(P.depthFunc),a.setTest(P.depthTest),a.setMask(P.depthWrite),r.setMask(P.colorWrite);let at=P.stencilWrite;o.setTest(at),at&&(o.setMask(P.stencilWriteMask),o.setFunc(P.stencilFunc,P.stencilRef,P.stencilFuncMask),o.setOp(P.stencilFail,P.stencilZFail,P.stencilZPass)),ne(P.polygonOffset,P.polygonOffsetFactor,P.polygonOffsetUnits),P.alphaToCoverage===!0?vt(i.SAMPLE_ALPHA_TO_COVERAGE):Bt(i.SAMPLE_ALPHA_TO_COVERAGE)}function gt(P){I!==P&&(P?i.frontFace(i.CW):i.frontFace(i.CCW),I=P)}function Zt(P){P!==Pf?(vt(i.CULL_FACE),P!==F&&(P===lu?i.cullFace(i.BACK):P===If?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):Bt(i.CULL_FACE),F=P}function Dt(P){P!==U&&(z&&i.lineWidth(P),U=P)}function ne(P,q,it){P?(vt(i.POLYGON_OFFSET_FILL),(O!==q||G!==it)&&(O=q,G=it,a.getReversed()&&(q=-q,it=-it),i.polygonOffset(q,it))):Bt(i.POLYGON_OFFSET_FILL)}function re(P){P?vt(i.SCISSOR_TEST):Bt(i.SCISSOR_TEST)}function me(P){P===void 0&&(P=i.TEXTURE0+X-1),et!==P&&(i.activeTexture(P),et=P)}function D(P,q,it){it===void 0&&(et===null?it=i.TEXTURE0+X-1:it=et);let at=dt[it];at===void 0&&(at={type:void 0,texture:void 0},dt[it]=at),(at.type!==P||at.texture!==q)&&(et!==it&&(i.activeTexture(it),et=it),i.bindTexture(P,q||Ot[P]),at.type=P,at.texture=q)}function He(){let P=dt[et];P!==void 0&&P.type!==void 0&&(i.bindTexture(P.type,null),P.type=void 0,P.texture=void 0)}function ie(){try{i.compressedTexImage2D(...arguments)}catch(P){Gt("WebGLState:",P)}}function Se(){try{i.compressedTexImage3D(...arguments)}catch(P){Gt("WebGLState:",P)}}function lt(){try{i.texSubImage2D(...arguments)}catch(P){Gt("WebGLState:",P)}}function Be(){try{i.texSubImage3D(...arguments)}catch(P){Gt("WebGLState:",P)}}function zt(){try{i.compressedTexSubImage2D(...arguments)}catch(P){Gt("WebGLState:",P)}}function Yt(){try{i.compressedTexSubImage3D(...arguments)}catch(P){Gt("WebGLState:",P)}}function R(){try{i.texStorage2D(...arguments)}catch(P){Gt("WebGLState:",P)}}function w(){try{i.texStorage3D(...arguments)}catch(P){Gt("WebGLState:",P)}}function B(){try{i.texImage2D(...arguments)}catch(P){Gt("WebGLState:",P)}}function nt(){try{i.texImage3D(...arguments)}catch(P){Gt("WebGLState:",P)}}function j(P){return f[P]!==void 0?f[P]:i.getParameter(P)}function ct(P,q){f[P]!==q&&(i.pixelStorei(P,q),f[P]=q)}function ft(P){$.equals(P)===!1&&(i.scissor(P.x,P.y,P.z,P.w),$.copy(P))}function Z(P){_t.equals(P)===!1&&(i.viewport(P.x,P.y,P.z,P.w),_t.copy(P))}function J(P,q){let it=c.get(q);it===void 0&&(it=new WeakMap,c.set(q,it));let at=it.get(P);at===void 0&&(at=i.getUniformBlockIndex(q,P.name),i.uniformBlockBinding(q,at,at),it.set(P,at))}function ut(P,q,it){let xt=c.get(q).get(P);l[xt]!==it&&(i.bindBufferBase(i.UNIFORM_BUFFER,xt,it),l[xt]=it)}function At(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),a.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),h={},f={},et=null,dt={},u={},l={},d=new WeakMap,p=[],_=null,m=!1,g=null,v=null,M=null,y=null,T=null,S=null,x=null,b=new It(0,0,0),C=0,A=!1,I=null,F=null,U=null,O=null,G=null,$.set(0,0,i.canvas.width,i.canvas.height),_t.set(0,0,i.canvas.width,i.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:vt,disable:Bt,bindFramebuffer:Re,getBoundFramebuffer:kt,drawBuffers:te,useProgram:ue,setBlending:ot,setMaterial:Et,setFlipSided:gt,setCullFace:Zt,setLineWidth:Dt,setPolygonOffset:ne,setScissorTest:re,activeTexture:me,bindTexture:D,unbindTexture:He,compressedTexImage2D:ie,compressedTexImage3D:Se,texImage2D:B,texImage3D:nt,pixelStorei:ct,getParameter:j,updateUBOMapping:J,uniformBlockBinding:ut,texStorage2D:R,texStorage3D:w,texSubImage2D:lt,texSubImage3D:Be,compressedTexSubImage2D:zt,compressedTexSubImage3D:Yt,scissor:ft,viewport:Z,reset:At}}function CM(i,t,e,n,s,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new rt,h=new WeakMap,f=new Set,u,d=new WeakMap,p=new Set,_=new FinalizationRegistry(R=>p.delete(R)),m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(R,w){return m?new OffscreenCanvas(R,w):ua("canvas")}function v(R,w,B){let nt=1,j=Yt(R);if((j.width>B||j.height>B)&&(nt=B/Math.max(j.width,j.height)),nt<1)if(typeof HTMLImageElement<"u"&&R instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&R instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&R instanceof ImageBitmap||typeof VideoFrame<"u"&&R instanceof VideoFrame){let ct=Math.floor(nt*j.width),ft=Math.floor(nt*j.height);u===void 0&&(u=g(ct,ft));let Z=w?g(ct,ft):u;return Z.width=ct,Z.height=ft,Z.getContext("2d").drawImage(R,0,0,ct,ft),Vt("WebGLRenderer: Texture has been resized from ("+j.width+"x"+j.height+") to ("+ct+"x"+ft+")."),Z}else return"data"in R&&Vt("WebGLRenderer: Image in DataTexture is too big ("+j.width+"x"+j.height+")."),R;return R}function M(R){return R.type===Rn&&(t.has("OES_texture_float_linear")===!1||t.has("EXT_color_buffer_float")===!1)?!1:R.generateMipmaps}function y(R){i.generateMipmap(R)}function T(R){return R.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:R.isWebGL3DRenderTarget?i.TEXTURE_3D:R.isWebGLArrayRenderTarget||R.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function S(R,w,B,nt,j,ct=!1){if(R!==null){if(i[R]!==void 0)return i[R];Vt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+R+"'")}let ft;nt&&(ft=t.get("EXT_texture_norm16"),ft||Vt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let Z=w;if(w===i.RED&&(B===i.FLOAT&&(Z=i.R32F),B===i.HALF_FLOAT&&(Z=i.R16F),B===i.UNSIGNED_BYTE&&(Z=i.R8),B===i.UNSIGNED_SHORT&&ft&&(Z=ft.R16_EXT),B===i.SHORT&&ft&&(Z=ft.R16_SNORM_EXT)),w===i.RED_INTEGER&&(B===i.UNSIGNED_BYTE&&(Z=i.R8UI),B===i.UNSIGNED_SHORT&&(Z=i.R16UI),B===i.UNSIGNED_INT&&(Z=i.R32UI),B===i.BYTE&&(Z=i.R8I),B===i.SHORT&&(Z=i.R16I),B===i.INT&&(Z=i.R32I)),w===i.RG&&(B===i.FLOAT&&(Z=i.RG32F),B===i.HALF_FLOAT&&(Z=i.RG16F),B===i.UNSIGNED_BYTE&&(Z=i.RG8),B===i.UNSIGNED_SHORT&&ft&&(Z=ft.RG16_EXT),B===i.SHORT&&ft&&(Z=ft.RG16_SNORM_EXT)),w===i.RG_INTEGER&&(B===i.UNSIGNED_BYTE&&(Z=i.RG8UI),B===i.UNSIGNED_SHORT&&(Z=i.RG16UI),B===i.UNSIGNED_INT&&(Z=i.RG32UI),B===i.BYTE&&(Z=i.RG8I),B===i.SHORT&&(Z=i.RG16I),B===i.INT&&(Z=i.RG32I)),w===i.RGB_INTEGER&&(B===i.UNSIGNED_BYTE&&(Z=i.RGB8UI),B===i.UNSIGNED_SHORT&&(Z=i.RGB16UI),B===i.UNSIGNED_INT&&(Z=i.RGB32UI),B===i.BYTE&&(Z=i.RGB8I),B===i.SHORT&&(Z=i.RGB16I),B===i.INT&&(Z=i.RGB32I)),w===i.RGBA_INTEGER&&(B===i.UNSIGNED_BYTE&&(Z=i.RGBA8UI),B===i.UNSIGNED_SHORT&&(Z=i.RGBA16UI),B===i.UNSIGNED_INT&&(Z=i.RGBA32UI),B===i.BYTE&&(Z=i.RGBA8I),B===i.SHORT&&(Z=i.RGBA16I),B===i.INT&&(Z=i.RGBA32I)),w===i.RGB&&(B===i.UNSIGNED_SHORT&&ft&&(Z=ft.RGB16_EXT),B===i.SHORT&&ft&&(Z=ft.RGB16_SNORM_EXT),B===i.UNSIGNED_INT_5_9_9_9_REV&&(Z=i.RGB9_E5),B===i.UNSIGNED_INT_10F_11F_11F_REV&&(Z=i.R11F_G11F_B10F)),w===i.RGBA){let J=ct?ha:oe.getTransfer(j);B===i.FLOAT&&(Z=i.RGBA32F),B===i.HALF_FLOAT&&(Z=i.RGBA16F),B===i.UNSIGNED_BYTE&&(Z=J===ve?i.SRGB8_ALPHA8:i.RGBA8),B===i.UNSIGNED_SHORT&&ft&&(Z=ft.RGBA16_EXT),B===i.SHORT&&ft&&(Z=ft.RGBA16_SNORM_EXT),B===i.UNSIGNED_SHORT_4_4_4_4&&(Z=i.RGBA4),B===i.UNSIGNED_SHORT_5_5_5_1&&(Z=i.RGB5_A1)}return(Z===i.R16F||Z===i.R32F||Z===i.RG16F||Z===i.RG32F||Z===i.RGBA16F||Z===i.RGBA32F)&&t.get("EXT_color_buffer_float"),Z}function x(R,w){let B;return R?w===null||w===Qn||w===zs?B=i.DEPTH24_STENCIL8:w===Rn?B=i.DEPTH32F_STENCIL8:w===Rr&&(B=i.DEPTH24_STENCIL8,Vt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):w===null||w===Qn||w===zs?B=i.DEPTH_COMPONENT24:w===Rn?B=i.DEPTH_COMPONENT32F:w===Rr&&(B=i.DEPTH_COMPONENT16),B}function b(R,w){return M(R)===!0||R.isFramebufferTexture&&R.minFilter!==Ne&&R.minFilter!==Ke?Math.log2(Math.max(w.width,w.height))+1:R.mipmaps.length>0?R.mipmaps.length:R.isCompressedTexture&&Array.isArray(R.image)?w.mipmaps.length:1}function C(R){let w=new WeakRef(R);n.get(R).__ref=w,p.add(w),_.register(R,w,w)}function A(R){let w=n.get(R).__ref;w!==void 0&&(p.delete(w),_.unregister(w))}function I(R){U(R.target)}function F(R){O(R.target)}function U(R){R.removeEventListener("dispose",I),A(R),X(R),R.isVideoTexture&&h.delete(R),R.isHTMLTexture&&f.delete(R)}function O(R){R.removeEventListener("dispose",F),A(R),K(R)}function G(){for(let R of p){let w=R.deref();w!==void 0&&(w.isRenderTarget===!0?O(w):U(w))}p.clear(),f.clear()}function X(R){let w=n.get(R);if(w.__webglInit===void 0)return;let B=R.source,nt=d.get(B);if(nt){let j=nt[w.__cacheKey];j.usedTimes--,j.usedTimes===0&&z(R),Object.keys(nt).length===0&&d.delete(B)}n.remove(R)}function z(R){let w=n.get(R);i.deleteTexture(w.__webglTexture);let B=R.source,nt=d.get(B);delete nt[w.__cacheKey],a.memory.textures--}function K(R){let w=n.get(R);w.__depthDisposeCallback&&w.__depthDisposeCallback();let B=R.depthTexture;if(B&&B.renderTarget===R&&U(B),R.isWebGLCubeRenderTarget)for(let j=0;j<6;j++){if(Array.isArray(w.__webglFramebuffer[j]))for(let ct=0;ct<w.__webglFramebuffer[j].length;ct++)i.deleteFramebuffer(w.__webglFramebuffer[j][ct]);else i.deleteFramebuffer(w.__webglFramebuffer[j]);w.__webglDepthbuffer&&i.deleteRenderbuffer(w.__webglDepthbuffer[j])}else{if(Array.isArray(w.__webglFramebuffer))for(let j=0;j<w.__webglFramebuffer.length;j++)i.deleteFramebuffer(w.__webglFramebuffer[j]);else i.deleteFramebuffer(w.__webglFramebuffer);if(w.__webglDepthbuffer&&i.deleteRenderbuffer(w.__webglDepthbuffer),w.__webglMultisampledFramebuffer&&i.deleteFramebuffer(w.__webglMultisampledFramebuffer),w.__webglColorRenderbuffer)for(let j=0;j<w.__webglColorRenderbuffer.length;j++)w.__webglColorRenderbuffer[j]&&i.deleteRenderbuffer(w.__webglColorRenderbuffer[j]);w.__webglDepthRenderbuffer&&i.deleteRenderbuffer(w.__webglDepthRenderbuffer)}let nt=R.textures;for(let j=0,ct=nt.length;j<ct;j++){let ft=n.get(nt[j]);ft.__webglTexture&&(i.deleteTexture(ft.__webglTexture),a.memory.textures--),n.remove(nt[j])}n.remove(R)}let W=0;function et(){W=0}function dt(){return W}function wt(R){W=R}function $t(){let R=W;return R>=s.maxTextures&&Vt("WebGLTextures: Trying to use "+(R+1)+" texture units while this GPU supports only "+s.maxTextures),W+=1,R}function $(R){let w=[];return w.push(R.wrapS),w.push(R.wrapT),w.push(R.wrapR||0),w.push(R.magFilter),w.push(R.minFilter),w.push(R.anisotropy),w.push(R.internalFormat),w.push(R.format),w.push(R.type),w.push(R.generateMipmaps),w.push(R.mipmapsAutoUpdate),w.push(R.premultiplyAlpha),w.push(R.flipY),w.push(R.unpackAlignment),w.push(R.colorSpace),w.join()}function _t(R,w){let B=n.get(R);if(R.isVideoTexture&&Be(R),R.isRenderTargetTexture===!1&&R.isExternalTexture!==!0&&R.version>0&&B.__version!==R.version){let nt=R.image;if(nt===null)Vt("WebGLRenderer: Texture marked for update but no image data found.");else if(nt.complete===!1)Vt("WebGLRenderer: Texture marked for update but image is incomplete");else{ot(B,R,w);return}}else R.isExternalTexture&&(B.__webglTexture=R.sourceTexture?R.sourceTexture:null);e.bindTexture(i.TEXTURE_2D,B.__webglTexture,i.TEXTURE0+w)}function Tt(R,w){let B=n.get(R);if(R.isRenderTargetTexture===!1&&R.version>0&&B.__version!==R.version){ot(B,R,w);return}else R.isExternalTexture&&(B.__webglTexture=R.sourceTexture?R.sourceTexture:null);e.bindTexture(i.TEXTURE_2D_ARRAY,B.__webglTexture,i.TEXTURE0+w)}function Ot(R,w){let B=n.get(R);if(R.isRenderTargetTexture===!1&&R.version>0&&B.__version!==R.version){ot(B,R,w);return}e.bindTexture(i.TEXTURE_3D,B.__webglTexture,i.TEXTURE0+w)}function vt(R,w){let B=n.get(R);if(R.version>0&&B.__version!==R.version){Et(B,R,w);return}e.bindTexture(i.TEXTURE_CUBE_MAP,B.__webglTexture,i.TEXTURE0+w)}let Bt={[pr]:i.REPEAT,[On]:i.CLAMP_TO_EDGE,[hl]:i.MIRRORED_REPEAT},Re={[Ne]:i.NEAREST,[kl]:i.NEAREST_MIPMAP_NEAREST,[yu]:i.NEAREST_MIPMAP_LINEAR,[Ke]:i.LINEAR,[Qf]:i.LINEAR_MIPMAP_NEAREST,[Oi]:i.LINEAR_MIPMAP_LINEAR},kt={[ip]:i.NEVER,[Cu]:i.ALWAYS,[sp]:i.LESS,[Au]:i.LEQUAL,[rp]:i.EQUAL,[Ru]:i.GEQUAL,[ap]:i.GREATER,[op]:i.NOTEQUAL};function te(R,w){let B=w.magFilter,nt=w.minFilter;if(w.type===Rn&&w.format!==ai&&w.format!==ui&&t.has("OES_texture_float_linear")===!1&&((B!==Ne||nt!==Ne&&nt!==kl)&&ri("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),B=Ne,nt=nt!==Ne&&nt!==Ke&&w.mipmaps.length>0?kl:Ne),i.texParameteri(R,i.TEXTURE_WRAP_S,Bt[w.wrapS]),i.texParameteri(R,i.TEXTURE_WRAP_T,Bt[w.wrapT]),(R===i.TEXTURE_3D||R===i.TEXTURE_2D_ARRAY)&&i.texParameteri(R,i.TEXTURE_WRAP_R,Bt[w.wrapR]),i.texParameteri(R,i.TEXTURE_MAG_FILTER,Re[B]),i.texParameteri(R,i.TEXTURE_MIN_FILTER,Re[nt]),w.compareFunction&&(i.texParameteri(R,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(R,i.TEXTURE_COMPARE_FUNC,kt[w.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(w.magFilter===Ne||w.minFilter!==yu&&w.minFilter!==Oi||w.type===Rn&&t.has("OES_texture_float_linear")===!1)return;if(w.anisotropy>1||n.get(w).__currentAnisotropy){let j=t.get("EXT_texture_filter_anisotropic");i.texParameterf(R,j.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(w.anisotropy,s.getMaxAnisotropy())),n.get(w).__currentAnisotropy=w.anisotropy}}}function ue(R,w){let B=!1;R.__webglInit===void 0&&(R.__webglInit=!0,w.addEventListener("dispose",I),C(w));let nt=w.source,j=d.get(nt);j===void 0&&(j={},d.set(nt,j));let ct=$(w);if(ct!==R.__cacheKey){j[ct]===void 0&&(j[ct]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,B=!0),j[ct].usedTimes++;let ft=j[R.__cacheKey];ft!==void 0&&(j[R.__cacheKey].usedTimes--,ft.usedTimes===0&&z(w)),R.__cacheKey=ct,R.__webglTexture=j[ct].texture}return B}function Q(R,w,B){return Math.floor(Math.floor(R/B)/w)}function ht(R,w,B,nt){let ct=R.updateRanges;if(ct.length===0)e.texSubImage2D(i.TEXTURE_2D,0,0,0,w.width,w.height,B,nt,w.data);else{ct.sort((At,P)=>At.start-P.start);let ft=0;for(let At=1;At<ct.length;At++){let P=ct[ft],q=ct[At],it=P.start+P.count,at=Q(q.start,w.width,4),xt=Q(P.start,w.width,4);q.start<=it+1&&at===xt&&Q(q.start+q.count-1,w.width,4)===at?P.count=Math.max(P.count,q.start+q.count-P.start):(++ft,ct[ft]=q)}ct.length=ft+1;let Z=e.getParameter(i.UNPACK_ROW_LENGTH),J=e.getParameter(i.UNPACK_SKIP_PIXELS),ut=e.getParameter(i.UNPACK_SKIP_ROWS);e.pixelStorei(i.UNPACK_ROW_LENGTH,w.width);for(let At=0,P=ct.length;At<P;At++){let q=ct[At],it=Math.floor(q.start/4),at=Math.ceil(q.count/4),xt=it%w.width,yt=Math.floor(it/w.width),Wt=at,st=1;e.pixelStorei(i.UNPACK_SKIP_PIXELS,xt),e.pixelStorei(i.UNPACK_SKIP_ROWS,yt),e.texSubImage2D(i.TEXTURE_2D,0,xt,yt,Wt,st,B,nt,w.data)}R.clearUpdateRanges(),e.pixelStorei(i.UNPACK_ROW_LENGTH,Z),e.pixelStorei(i.UNPACK_SKIP_PIXELS,J),e.pixelStorei(i.UNPACK_SKIP_ROWS,ut)}}function ot(R,w,B){let nt=i.TEXTURE_2D;(w.isDataArrayTexture||w.isCompressedArrayTexture)&&(nt=i.TEXTURE_2D_ARRAY),w.isData3DTexture&&(nt=i.TEXTURE_3D);let j=ue(R,w),ct=w.source;e.bindTexture(nt,R.__webglTexture,i.TEXTURE0+B);let ft=n.get(ct);if(ct.version!==ft.__version||j===!0){if(e.activeTexture(i.TEXTURE0+B),(typeof ImageBitmap<"u"&&w.image instanceof ImageBitmap)===!1){let st=oe.getPrimaries(oe.workingColorSpace),Jt=w.colorSpace===Bi?null:oe.getPrimaries(w.colorSpace),Lt=w.colorSpace===Bi||st===Jt?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,w.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,Lt)}e.pixelStorei(i.UNPACK_ALIGNMENT,w.unpackAlignment);let J=v(w.image,!1,s.maxTextureSize);J=zt(w,J);let ut=r.convert(w.format,w.colorSpace),At=r.convert(w.type),P=S(w.internalFormat,ut,At,w.normalized,w.colorSpace,w.isVideoTexture);te(nt,w);let q,it=w.mipmaps,at=w.isVideoTexture!==!0,xt=ft.__version===void 0||j===!0,yt=ct.dataReady,Wt=b(w,J);if(w.isDepthTexture)P=x(w.format===ui,w.type),xt&&(at?e.texStorage2D(i.TEXTURE_2D,1,P,J.width,J.height):e.texImage2D(i.TEXTURE_2D,0,P,J.width,J.height,0,ut,At,null));else if(w.isDataTexture)if(it.length>0){at&&xt&&e.texStorage2D(i.TEXTURE_2D,Wt,P,it[0].width,it[0].height);for(let st=0,Jt=it.length;st<Jt;st++)q=it[st],at?yt&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,q.width,q.height,ut,At,q.data):e.texImage2D(i.TEXTURE_2D,st,P,q.width,q.height,0,ut,At,q.data);w.generateMipmaps=!1}else at?(xt&&e.texStorage2D(i.TEXTURE_2D,Wt,P,J.width,J.height),yt&&ht(w,J,ut,At)):e.texImage2D(i.TEXTURE_2D,0,P,J.width,J.height,0,ut,At,J.data);else if(w.isCompressedTexture)if(w.isCompressedArrayTexture){at&&xt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,Wt,P,it[0].width,it[0].height,J.depth);for(let st=0,Jt=it.length;st<Jt;st++)if(q=it[st],w.format!==ti)if(ut!==null)if(at){if(yt)if(w.layerUpdates.size>0){let Lt=ku(q.width,q.height,w.format,w.type);for(let Mt of w.layerUpdates){let Kt=q.data.subarray(Mt*Lt/q.data.BYTES_PER_ELEMENT,(Mt+1)*Lt/q.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,Mt,q.width,q.height,1,ut,Kt)}}else e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,0,q.width,q.height,J.depth,ut,q.data)}else e.compressedTexImage3D(i.TEXTURE_2D_ARRAY,st,P,q.width,q.height,J.depth,0,q.data,0,0);else Vt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else at?yt&&e.texSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,0,q.width,q.height,J.depth,ut,At,q.data):e.texImage3D(i.TEXTURE_2D_ARRAY,st,P,q.width,q.height,J.depth,0,ut,At,q.data);w.layerUpdates.size>0&&w.clearLayerUpdates()}else{at&&xt&&e.texStorage2D(i.TEXTURE_2D,Wt,P,it[0].width,it[0].height);for(let st=0,Jt=it.length;st<Jt;st++)q=it[st],w.format!==ti?ut!==null?at?yt&&e.compressedTexSubImage2D(i.TEXTURE_2D,st,0,0,q.width,q.height,ut,q.data):e.compressedTexImage2D(i.TEXTURE_2D,st,P,q.width,q.height,0,q.data):Vt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):at?yt&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,q.width,q.height,ut,At,q.data):e.texImage2D(i.TEXTURE_2D,st,P,q.width,q.height,0,ut,At,q.data)}else if(w.isDataArrayTexture)if(at){if(xt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,Wt,P,J.width,J.height,J.depth),yt)if(w.layerUpdates.size>0){let st=ku(J.width,J.height,w.format,w.type);for(let Jt of w.layerUpdates){let Lt=J.data.subarray(Jt*st/J.data.BYTES_PER_ELEMENT,(Jt+1)*st/J.data.BYTES_PER_ELEMENT);e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,Jt,J.width,J.height,1,ut,At,Lt)}w.clearLayerUpdates()}else e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,J.width,J.height,J.depth,ut,At,J.data)}else e.texImage3D(i.TEXTURE_2D_ARRAY,0,P,J.width,J.height,J.depth,0,ut,At,J.data);else if(w.isData3DTexture)at?(xt&&e.texStorage3D(i.TEXTURE_3D,Wt,P,J.width,J.height,J.depth),yt&&e.texSubImage3D(i.TEXTURE_3D,0,0,0,0,J.width,J.height,J.depth,ut,At,J.data)):e.texImage3D(i.TEXTURE_3D,0,P,J.width,J.height,J.depth,0,ut,At,J.data);else if(w.isFramebufferTexture){if(xt)if(at)e.texStorage2D(i.TEXTURE_2D,Wt,P,J.width,J.height);else{let st=J.width,Jt=J.height;for(let Lt=0;Lt<Wt;Lt++)e.texImage2D(i.TEXTURE_2D,Lt,P,st,Jt,0,ut,At,null),st>>=1,Jt>>=1}}else if(w.isHTMLTexture){if(typeof i.texElementSubImage2D=="function"){let st=i.canvas;if(st.getAttribute("content")!=="drawable"&&st.setAttribute("content","drawable"),J.hasAttribute("drawable")||J.setAttribute("drawable",""),J.parentNode!==st){st.appendChild(J),f.add(w),st.onpaint=Kt=>{let Ge=Kt.changedElements;for(let Wn of f)Ge.includes(Wn.image)&&(Wn.needsUpdate=!0)},st.requestPaint();return}let Jt;try{Jt=st.getElementImageDefaultSize(J)}catch(Kt){if(Kt.name!=="InvalidStateError")throw Kt;st.requestPaint();return}let Lt=Math.ceil(Jt.width),Mt=Math.ceil(Jt.height);if(Lt===0||Mt===0)return;(xt||R.__width!==Lt||R.__height!==Mt)&&(e.texImage2D(i.TEXTURE_2D,0,i.RGBA8,Lt,Mt,0,i.RGBA,i.UNSIGNED_BYTE,null),R.__width=Lt,R.__height=Mt),i.texElementSubImage2D(i.TEXTURE_2D,0,0,0,J,{width:Lt,height:Mt}),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(it.length>0){if(at&&xt){let st=Yt(it[0]);e.texStorage2D(i.TEXTURE_2D,Wt,P,st.width,st.height)}for(let st=0,Jt=it.length;st<Jt;st++)q=it[st],at?yt&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,ut,At,q):e.texImage2D(i.TEXTURE_2D,st,P,ut,At,q);w.generateMipmaps=!1}else if(at){if(xt){let st=Yt(J);e.texStorage2D(i.TEXTURE_2D,Wt,P,st.width,st.height)}yt&&e.texSubImage2D(i.TEXTURE_2D,0,0,0,ut,At,J)}else e.texImage2D(i.TEXTURE_2D,0,P,ut,At,J);M(w)&&w.mipmapsAutoUpdate===!0&&y(nt),ft.__version=ct.version,w.onUpdate&&w.onUpdate(w)}R.__version=w.version}function Et(R,w,B){if(w.image.length!==6)return;let nt=ue(R,w),j=w.source;e.bindTexture(i.TEXTURE_CUBE_MAP,R.__webglTexture,i.TEXTURE0+B);let ct=n.get(j);if(j.version!==ct.__version||nt===!0){e.activeTexture(i.TEXTURE0+B);let ft=oe.getPrimaries(oe.workingColorSpace),Z=w.colorSpace===Bi?null:oe.getPrimaries(w.colorSpace),J=w.colorSpace===Bi||ft===Z?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,w.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),e.pixelStorei(i.UNPACK_ALIGNMENT,w.unpackAlignment),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,J);let ut=w.isCompressedTexture||w.image[0].isCompressedTexture,At=w.image[0]&&w.image[0].isDataTexture,P=[];for(let Mt=0;Mt<6;Mt++)!ut&&!At?P[Mt]=v(w.image[Mt],!0,s.maxCubemapSize):P[Mt]=At?w.image[Mt].image:w.image[Mt],P[Mt]=zt(w,P[Mt]);let q=P[0],it=r.convert(w.format,w.colorSpace),at=r.convert(w.type),xt=S(w.internalFormat,it,at,w.normalized,w.colorSpace),yt=w.isVideoTexture!==!0,Wt=ct.__version===void 0||nt===!0,st=j.dataReady,Jt=b(w,q);te(i.TEXTURE_CUBE_MAP,w);let Lt;if(w.isDepthTexture){if(xt=x(w.format===ui,w.type),Wt)if(yt)e.texStorage2D(i.TEXTURE_CUBE_MAP,1,xt,q.width,q.height);else for(let Mt=0;Mt<6;Mt++)e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,xt,q.width,q.height,0,it,at,null)}else if(ut){yt&&Wt&&e.texStorage2D(i.TEXTURE_CUBE_MAP,Jt,xt,q.width,q.height);for(let Mt=0;Mt<6;Mt++){Lt=P[Mt].mipmaps;for(let Kt=0;Kt<Lt.length;Kt++){let Ge=Lt[Kt];w.format!==ti?it!==null?yt?st&&e.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Kt,0,0,Ge.width,Ge.height,it,Ge.data):e.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Kt,xt,Ge.width,Ge.height,0,Ge.data):Vt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):yt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Kt,0,0,Ge.width,Ge.height,it,at,Ge.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Kt,xt,Ge.width,Ge.height,0,it,at,Ge.data)}}}else{if(Lt=w.mipmaps,yt&&Wt){Lt.length>0&&Jt++;let Mt=Yt(P[0]);e.texStorage2D(i.TEXTURE_CUBE_MAP,Jt,xt,Mt.width,Mt.height)}for(let Mt=0;Mt<6;Mt++)if(At){yt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,0,0,P[Mt].width,P[Mt].height,it,at,P[Mt].data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,xt,P[Mt].width,P[Mt].height,0,it,at,P[Mt].data);for(let Kt=0;Kt<Lt.length;Kt++){let Wn=Lt[Kt].image[Mt].image;yt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Kt+1,0,0,Wn.width,Wn.height,it,at,Wn.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Kt+1,xt,Wn.width,Wn.height,0,it,at,Wn.data)}}else{yt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,0,0,it,at,P[Mt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,xt,it,at,P[Mt]);for(let Kt=0;Kt<Lt.length;Kt++){let Ge=Lt[Kt];yt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Kt+1,0,0,it,at,Ge.image[Mt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Kt+1,xt,it,at,Ge.image[Mt])}}}M(w)&&w.mipmapsAutoUpdate===!0&&y(i.TEXTURE_CUBE_MAP),ct.__version=j.version,w.onUpdate&&w.onUpdate(w)}R.__version=w.version}function gt(R,w,B,nt,j,ct){let ft=r.convert(B.format,B.colorSpace),Z=r.convert(B.type),J=S(B.internalFormat,ft,Z,B.normalized,B.colorSpace),ut=n.get(w),At=n.get(B);if(At.__renderTarget=w,!ut.__hasExternalTextures){let P=Math.max(1,w.width>>ct),q=Math.max(1,w.height>>ct);j===i.TEXTURE_3D||j===i.TEXTURE_2D_ARRAY?e.texImage3D(j,ct,J,P,q,w.depth,0,ft,Z,null):e.texImage2D(j,ct,J,P,q,0,ft,Z,null)}e.bindFramebuffer(i.FRAMEBUFFER,R),lt(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,nt,j,At.__webglTexture,0,Se(w)):(j===i.TEXTURE_2D||j>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&j<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,nt,j,At.__webglTexture,ct),e.bindFramebuffer(i.FRAMEBUFFER,null)}function Zt(R,w,B){if(i.bindRenderbuffer(i.RENDERBUFFER,R),w.depthBuffer){let nt=w.depthTexture,j=nt&&nt.isDepthTexture?nt.type:null,ct=x(w.stencilBuffer,j),ft=w.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;lt(w)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Se(w),ct,w.width,w.height):B?i.renderbufferStorageMultisample(i.RENDERBUFFER,Se(w),ct,w.width,w.height):i.renderbufferStorage(i.RENDERBUFFER,ct,w.width,w.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,ft,i.RENDERBUFFER,R)}else{let nt=w.textures;for(let j=0;j<nt.length;j++){let ct=nt[j],ft=r.convert(ct.format,ct.colorSpace),Z=r.convert(ct.type),J=S(ct.internalFormat,ft,Z,ct.normalized,ct.colorSpace);lt(w)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Se(w),J,w.width,w.height):B?i.renderbufferStorageMultisample(i.RENDERBUFFER,Se(w),J,w.width,w.height):i.renderbufferStorage(i.RENDERBUFFER,J,w.width,w.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function Dt(R,w,B){let nt=w.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(i.FRAMEBUFFER,R),!(w.depthTexture&&w.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let j=n.get(w.depthTexture);j.__renderTarget=w;let ct=nt?w.depthTexture.image[0]:w.depthTexture.image;(!j.__webglTexture||ct.width!==w.width||ct.height!==w.height)&&(ct.width=w.width,ct.height=w.height,w.depthTexture.needsUpdate=!0),nt?vt(w.depthTexture,0):_t(w.depthTexture,0);let ft=j.__webglTexture,Z=Se(w),J=nt?i.TEXTURE_CUBE_MAP_POSITIVE_X+B:i.TEXTURE_2D,ut=w.depthTexture.format===ui?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(w.depthTexture.format===ai)lt(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,ut,J,ft,0,Z):i.framebufferTexture2D(i.FRAMEBUFFER,ut,J,ft,0);else if(w.depthTexture.format===ui)lt(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,ut,J,ft,0,Z):i.framebufferTexture2D(i.FRAMEBUFFER,ut,J,ft,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function ne(R){let w=n.get(R),B=R.isWebGLCubeRenderTarget===!0;if(w.__boundDepthTexture!==R.depthTexture){let nt=R.depthTexture;if(w.__depthDisposeCallback&&w.__depthDisposeCallback(),nt){let j=()=>{delete w.__boundDepthTexture,delete w.__depthDisposeCallback,nt.removeEventListener("dispose",j)};nt.addEventListener("dispose",j),w.__depthDisposeCallback=j}w.__boundDepthTexture=nt}if(R.depthTexture&&!w.__autoAllocateDepthBuffer)if(B)for(let nt=0;nt<6;nt++)Dt(w.__webglFramebuffer[nt],R,nt);else R.texture.mipmaps.length>0?Dt(w.__webglFramebuffer[0],R,0):Dt(w.__webglFramebuffer,R,0);else if(B){w.__webglDepthbuffer=[];for(let nt=0;nt<6;nt++)if(e.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer[nt]),w.__webglDepthbuffer[nt]===void 0)w.__webglDepthbuffer[nt]=i.createRenderbuffer(),Zt(w.__webglDepthbuffer[nt],R,!1);else{let j=R.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ct=w.__webglDepthbuffer[nt];i.bindRenderbuffer(i.RENDERBUFFER,ct),i.framebufferRenderbuffer(i.FRAMEBUFFER,j,i.RENDERBUFFER,ct)}}else if(R.texture.mipmaps.length>0?e.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer[0]):e.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer),w.__webglDepthbuffer===void 0)w.__webglDepthbuffer=i.createRenderbuffer(),Zt(w.__webglDepthbuffer,R,!1);else{let j=R.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ct=w.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,ct),i.framebufferRenderbuffer(i.FRAMEBUFFER,j,i.RENDERBUFFER,ct)}e.bindFramebuffer(i.FRAMEBUFFER,null)}function re(R,w,B){let nt=n.get(R);w!==void 0&&gt(nt.__webglFramebuffer,R,R.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),B!==void 0&&ne(R)}function me(R){let w=R.texture,B=n.get(R),nt=n.get(w);R.addEventListener("dispose",F),C(R);let j=R.textures,ct=R.isWebGLCubeRenderTarget===!0,ft=j.length>1;if(ft||(nt.__webglTexture===void 0&&(nt.__webglTexture=i.createTexture()),nt.__version=w.version,a.memory.textures++),ct){B.__webglFramebuffer=[];for(let Z=0;Z<6;Z++)if(w.mipmaps.length>0){B.__webglFramebuffer[Z]=[];for(let J=0;J<w.mipmaps.length;J++)B.__webglFramebuffer[Z][J]=i.createFramebuffer()}else B.__webglFramebuffer[Z]=i.createFramebuffer()}else{if(w.mipmaps.length>0){B.__webglFramebuffer=[];for(let Z=0;Z<w.mipmaps.length;Z++)B.__webglFramebuffer[Z]=i.createFramebuffer()}else B.__webglFramebuffer=i.createFramebuffer();if(ft)for(let Z=0,J=j.length;Z<J;Z++){let ut=n.get(j[Z]);ut.__webglTexture===void 0&&(ut.__webglTexture=i.createTexture(),a.memory.textures++)}if(R.samples>0&&lt(R)===!1){B.__webglMultisampledFramebuffer=i.createFramebuffer(),B.__webglColorRenderbuffer=[],e.bindFramebuffer(i.FRAMEBUFFER,B.__webglMultisampledFramebuffer);for(let Z=0;Z<j.length;Z++){let J=j[Z];B.__webglColorRenderbuffer[Z]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,B.__webglColorRenderbuffer[Z]);let ut=r.convert(J.format,J.colorSpace),At=r.convert(J.type),P=S(J.internalFormat,ut,At,J.normalized,J.colorSpace,R.isXRRenderTarget===!0),q=Se(R);i.renderbufferStorageMultisample(i.RENDERBUFFER,q,P,R.width,R.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+Z,i.RENDERBUFFER,B.__webglColorRenderbuffer[Z])}i.bindRenderbuffer(i.RENDERBUFFER,null),R.depthBuffer&&(B.__webglDepthRenderbuffer=i.createRenderbuffer(),Zt(B.__webglDepthRenderbuffer,R,!0)),e.bindFramebuffer(i.FRAMEBUFFER,null)}}if(ct){e.bindTexture(i.TEXTURE_CUBE_MAP,nt.__webglTexture),te(i.TEXTURE_CUBE_MAP,w);for(let Z=0;Z<6;Z++)if(w.mipmaps.length>0)for(let J=0;J<w.mipmaps.length;J++)gt(B.__webglFramebuffer[Z][J],R,w,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,J);else gt(B.__webglFramebuffer[Z],R,w,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0);M(w)?y(i.TEXTURE_CUBE_MAP):w.mipmaps.length>0&&i.texParameteri(i.TEXTURE_CUBE_MAP,i.TEXTURE_MAX_LEVEL,w.mipmaps.length-1),e.unbindTexture()}else if(ft){for(let Z=0,J=j.length;Z<J;Z++){let ut=j[Z],At=n.get(ut),P=i.TEXTURE_2D;(R.isWebGL3DRenderTarget||R.isWebGLArrayRenderTarget)&&(P=R.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(P,At.__webglTexture),te(P,ut),gt(B.__webglFramebuffer,R,ut,i.COLOR_ATTACHMENT0+Z,P,0),M(ut)&&y(P)}e.unbindTexture()}else{let Z=i.TEXTURE_2D;if((R.isWebGL3DRenderTarget||R.isWebGLArrayRenderTarget)&&(Z=R.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(Z,nt.__webglTexture),te(Z,w),w.mipmaps.length>0)for(let J=0;J<w.mipmaps.length;J++)gt(B.__webglFramebuffer[J],R,w,i.COLOR_ATTACHMENT0,Z,J);else gt(B.__webglFramebuffer,R,w,i.COLOR_ATTACHMENT0,Z,0);M(w)?y(Z):w.mipmaps.length>0&&i.texParameteri(Z,i.TEXTURE_MAX_LEVEL,w.mipmaps.length-1),e.unbindTexture()}R.depthBuffer&&ne(R)}function D(R){let w=R.textures;for(let B=0,nt=w.length;B<nt;B++){let j=w[B];if(M(j)&&j.mipmapsAutoUpdate===!0){let ct=T(R),ft=n.get(j).__webglTexture;e.bindTexture(ct,ft),y(ct),e.unbindTexture()}}}let He=[];function ie(R){if(R.samples>0){if(lt(R)===!1){let w=R.textures,B=R.width,nt=R.height,j=i.COLOR_BUFFER_BIT,ct=R.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ft=n.get(R),Z=w.length>1;if(Z)for(let ut=0;ut<w.length;ut++)e.bindFramebuffer(i.FRAMEBUFFER,ft.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ut,i.RENDERBUFFER,null),e.bindFramebuffer(i.FRAMEBUFFER,ft.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+ut,i.TEXTURE_2D,null,0);e.bindFramebuffer(i.READ_FRAMEBUFFER,ft.__webglMultisampledFramebuffer),R.texture.mipmaps.length>0?e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ft.__webglFramebuffer[0]):e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ft.__webglFramebuffer);for(let ut=0;ut<w.length;ut++){if(R.resolveDepthBuffer&&(R.depthBuffer&&(j|=i.DEPTH_BUFFER_BIT),R.stencilBuffer&&R.resolveStencilBuffer&&(j|=i.STENCIL_BUFFER_BIT)),Z){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,ft.__webglColorRenderbuffer[ut]);let At=n.get(w[ut]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,At,0)}i.blitFramebuffer(0,0,B,nt,0,0,B,nt,j,i.NEAREST),l===!0&&(He.length=0,He.push(i.COLOR_ATTACHMENT0+ut),R.depthBuffer&&R.storeMultisampledDepthBuffer===!1&&He.push(ct),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,He))}if(e.bindFramebuffer(i.READ_FRAMEBUFFER,null),e.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),Z)for(let ut=0;ut<w.length;ut++){e.bindFramebuffer(i.FRAMEBUFFER,ft.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ut,i.RENDERBUFFER,ft.__webglColorRenderbuffer[ut]);let At=n.get(w[ut]).__webglTexture;e.bindFramebuffer(i.FRAMEBUFFER,ft.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+ut,i.TEXTURE_2D,At,0)}e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ft.__webglMultisampledFramebuffer)}else if(R.depthBuffer&&R.storeMultisampledDepthBuffer===!1&&l){let w=R.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[w])}}}function Se(R){return Math.min(s.maxSamples,R.samples)}function lt(R){let w=n.get(R);return R.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&w.__useRenderToTexture!==!1}function Be(R){let w=a.render.frame;h.get(R)!==w&&(h.set(R,w),R.update())}function zt(R,w){let B=R.colorSpace,nt=R.format,j=R.type;return R.isCompressedTexture===!0||R.isVideoTexture===!0||B!==ca&&B!==Bi&&(oe.getTransfer(B)===ve?(nt!==ti||j!==yn)&&Vt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Gt("WebGLTextures: Unsupported texture color space:",B)),w}function Yt(R){return typeof HTMLImageElement<"u"&&R instanceof HTMLImageElement?(c.width=R.naturalWidth||R.width,c.height=R.naturalHeight||R.height):typeof VideoFrame<"u"&&R instanceof VideoFrame?(c.width=R.displayWidth,c.height=R.displayHeight):(c.width=R.width,c.height=R.height),c}this.allocateTextureUnit=$t,this.resetTextureUnits=et,this.getTextureUnits=dt,this.setTextureUnits=wt,this.setTexture2D=_t,this.setTexture2DArray=Tt,this.setTexture3D=Ot,this.setTextureCube=vt,this.rebindTextures=re,this.setupRenderTarget=me,this.updateRenderTargetMipmap=D,this.updateMultisampleRenderTarget=ie,this.setupDepthRenderbuffer=ne,this.setupFrameBufferTexture=gt,this.useMultisampledRTT=lt,this.dispose=G}function PM(i,t){function e(n,s=Bi){let r,a=oe.getTransfer(s);if(n===yn)return i.UNSIGNED_BYTE;if(n===Hl)return i.UNSIGNED_SHORT_4_4_4_4;if(n===Gl)return i.UNSIGNED_SHORT_5_5_5_1;if(n===Su)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===wu)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===Mu)return i.BYTE;if(n===bu)return i.SHORT;if(n===Rr)return i.UNSIGNED_SHORT;if(n===zl)return i.INT;if(n===Qn)return i.UNSIGNED_INT;if(n===Rn)return i.FLOAT;if(n===Cn)return i.HALF_FLOAT;if(n===Eu)return i.ALPHA;if(n===Tu)return i.RGB;if(n===ti)return i.RGBA;if(n===ai)return i.DEPTH_COMPONENT;if(n===ui)return i.DEPTH_STENCIL;if(n===Vl)return i.RED;if(n===Wl)return i.RED_INTEGER;if(n===as)return i.RG;if(n===Xl)return i.RG_INTEGER;if(n===ql)return i.RGBA_INTEGER;if(n===Xa||n===qa||n===Ya||n===$a)if(a===ve)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===Xa)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===qa)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===Ya)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===$a)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===Xa)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===qa)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===Ya)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===$a)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===Yl||n===$l||n===Zl||n===Jl)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===Yl)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===$l)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===Zl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===Jl)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Kl||n===jl||n===Ql||n===tc||n===ec||n===Za||n===nc)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(n===Kl||n===jl)return a===ve?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===Ql)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===tc)return r.COMPRESSED_R11_EAC;if(n===ec)return r.COMPRESSED_SIGNED_R11_EAC;if(n===Za)return r.COMPRESSED_RG11_EAC;if(n===nc)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===ic||n===sc||n===rc||n===ac||n===oc||n===lc||n===cc||n===hc||n===uc||n===dc||n===fc||n===pc||n===mc||n===gc)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(n===ic)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===sc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===rc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===ac)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===oc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===lc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===cc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===hc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===uc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===dc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===fc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===pc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===mc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===gc)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===xc||n===_c||n===vc)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(n===xc)return a===ve?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===_c)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===vc)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===yc||n===Mc||n===Ja||n===bc)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(n===yc)return r.COMPRESSED_RED_RGTC1_EXT;if(n===Mc)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===Ja)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===bc)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===zs?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:e}}var IM=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,LM=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Zu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let n=new Ea(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=n}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,n=new Ue({vertexShader:IM,fragmentShader:LM,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new ce(new Di(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Ju=class extends oi{constructor(t,e){super();let n=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,f=null,u=null,d=null,p=null,_=typeof XRWebGLBinding<"u",m=new Zu,g={},v=e.getContextAttributes(),M=null,y=null,T=[],S=[],x=new rt,b=null,C=null,A=new on;A.viewport=new Me;let I=new on;I.viewport=new Me;let F=[A,I],U=new Ol,O=null,G=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function($){let _t=T[$];return _t===void 0&&(_t=new vr,T[$]=_t),_t.getTargetRaySpace()},this.getControllerGrip=function($){let _t=T[$];return _t===void 0&&(_t=new vr,T[$]=_t),_t.getGripSpace()},this.getHand=function($){let _t=T[$];return _t===void 0&&(_t=new vr,T[$]=_t),_t.getHandSpace()};function X($){let _t=S.indexOf($.inputSource);if(_t===-1)return;let Tt=T[_t];Tt!==void 0&&(Tt.update($.inputSource,$.frame,c||a),Tt.dispatchEvent({type:$.type,data:$.inputSource}))}function z(){s.removeEventListener("select",X),s.removeEventListener("selectstart",X),s.removeEventListener("selectend",X),s.removeEventListener("squeeze",X),s.removeEventListener("squeezestart",X),s.removeEventListener("squeezeend",X),s.removeEventListener("end",z),s.removeEventListener("inputsourceschange",K);for(let $=0;$<T.length;$++){let _t=S[$];_t!==null&&(S[$]=null,T[$].disconnect(_t))}O=null,G=null,m.reset();for(let $ in g)delete g[$];if(t.setRenderTarget(M),d=null,u=null,f=null,s=null,y=null,$t.stop(),n.isPresenting=!1,t.setPixelRatio(b),t.setSize(x.width,x.height,!1),C!==null){let $=C.camera;$.fov=C.fov,$.zoom=C.zoom,$.updateProjectionMatrix(),C=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function($){r=$,n.isPresenting===!0&&Vt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function($){o=$,n.isPresenting===!0&&Vt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function($){c=$},this.getBaseLayer=function(){return u!==null?u:d},this.getBinding=function(){return f===null&&_&&(f=new XRWebGLBinding(s,e)),f},this.getFrame=function(){return p},this.getSession=function(){return s},this.setSession=async function($){if(s=$,s!==null){if(M=t.getRenderTarget(),s.addEventListener("select",X),s.addEventListener("selectstart",X),s.addEventListener("selectend",X),s.addEventListener("squeeze",X),s.addEventListener("squeezestart",X),s.addEventListener("squeezeend",X),s.addEventListener("end",z),s.addEventListener("inputsourceschange",K),v.xrCompatible!==!0&&await e.makeXRCompatible(),b=t.getPixelRatio(),t.getSize(x),_&&"createProjectionLayer"in XRWebGLBinding.prototype){let Tt=null,Ot=null,vt=null;v.depth&&(vt=v.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,Tt=v.stencil?ui:ai,Ot=v.stencil?zs:Qn);let Bt={colorFormat:e.RGBA8,depthFormat:vt,scaleFactor:r};f=this.getBinding(),u=f.createProjectionLayer(Bt),s.updateRenderState({layers:[u]}),t.setPixelRatio(1),t.setSize(u.textureWidth,u.textureHeight,!1),y=new fn(u.textureWidth,u.textureHeight,{format:ti,type:yn,depthTexture:new Ii(u.textureWidth,u.textureHeight,Ot,void 0,void 0,void 0,void 0,void 0,void 0,Tt),stencilBuffer:v.stencil,colorSpace:t.outputColorSpace,samples:v.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}else{let Tt={antialias:v.antialias,alpha:!0,depth:v.depth,stencil:v.stencil,framebufferScaleFactor:r};d=new XRWebGLLayer(s,e,Tt),s.updateRenderState({baseLayer:d}),t.setPixelRatio(1),t.setSize(d.framebufferWidth,d.framebufferHeight,!1),y=new fn(d.framebufferWidth,d.framebufferHeight,{format:ti,type:yn,colorSpace:t.outputColorSpace,stencilBuffer:v.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),$t.setContext(s),$t.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function K($){for(let _t=0;_t<$.removed.length;_t++){let Tt=$.removed[_t],Ot=S.indexOf(Tt);Ot>=0&&(S[Ot]=null,T[Ot].disconnect(Tt))}for(let _t=0;_t<$.added.length;_t++){let Tt=$.added[_t],Ot=S.indexOf(Tt);if(Ot===-1){for(let Bt=0;Bt<T.length;Bt++)if(Bt>=S.length){S.push(Tt),Ot=Bt;break}else if(S[Bt]===null){S[Bt]=Tt,Ot=Bt;break}if(Ot===-1)break}let vt=T[Ot];vt&&vt.connect(Tt)}}function W($,_t){_t===null?$.matrixWorld.copy($.matrix):$.matrixWorld.multiplyMatrices(_t.matrixWorld,$.matrix),$.matrixWorldInverse.copy($.matrixWorld).invert()}this.updateCamera=function($){if(s===null)return;let _t=$.near,Tt=$.far;m.texture!==null&&(m.depthNear>0&&(_t=m.depthNear),m.depthFar>0&&(Tt=m.depthFar)),U.near=I.near=A.near=_t,U.far=I.far=A.far=Tt,(O!==U.near||G!==U.far)&&(s.updateRenderState({depthNear:U.near,depthFar:U.far}),O=U.near,G=U.far),U.layers.mask=$.layers.mask|6,A.layers.mask=U.layers.mask&-5,I.layers.mask=U.layers.mask&-3;let Ot=$.parent,vt=U.cameras;W(U,Ot);for(let Bt=0;Bt<vt.length;Bt++)W(vt[Bt],Ot);U.projectionMatrix.copy(A.projectionMatrix),U.projectionMatrixInverse.copy(A.projectionMatrixInverse),C===null&&$.isPerspectiveCamera&&(C={camera:$,fov:$.fov,zoom:$.zoom}),et($,U,Ot)};function et($,_t,Tt){Tt===null?$.matrix.copy(_t.matrixWorld):($.matrix.copy(Tt.matrixWorld),$.matrix.invert(),$.matrix.multiply(_t.matrixWorld)),$.matrix.decompose($.position,$.quaternion,$.scale),$.updateMatrixWorld(!0),$.projectionMatrix.copy(_t.projectionMatrix),$.projectionMatrixInverse.copy(_t.projectionMatrixInverse),$.isPerspectiveCamera&&($.fov=xr*2*Math.atan(1/$.projectionMatrix.elements[5]),$.zoom=1)}this.getCamera=function(){return U},this.getFoveation=function(){if(!(u===null&&d===null))return l},this.setFoveation=function($){l=$,u!==null&&(u.fixedFoveation=$),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=$)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(U)},this.getCameraTexture=function($){return g[$]};let dt=null;function wt($,_t){if(h=_t.getViewerPose(c||a),p=_t,h!==null){let Tt=h.views;d!==null&&(t.setRenderTargetFramebuffer(y,d.framebuffer),t.setRenderTarget(y));let Ot=!1;Tt.length!==U.cameras.length&&(U.cameras.length=0,Ot=!0);for(let kt=0;kt<Tt.length;kt++){let te=Tt[kt],ue=null;if(d!==null)ue=d.getViewport(te);else{let ht=f.getViewSubImage(u,te);ue=ht.viewport,kt===0&&(t.setRenderTargetTextures(y,ht.colorTexture,ht.depthStencilTexture),t.setRenderTarget(y))}let Q=F[kt];Q===void 0&&(Q=new on,Q.layers.enable(kt),Q.viewport=new Me,F[kt]=Q),Q.matrix.fromArray(te.transform.matrix),Q.matrix.decompose(Q.position,Q.quaternion,Q.scale),Q.projectionMatrix.fromArray(te.projectionMatrix),Q.projectionMatrixInverse.copy(Q.projectionMatrix).invert(),Q.viewport.set(ue.x,ue.y,ue.width,ue.height),kt===0&&(U.matrix.copy(Q.matrix),U.matrix.decompose(U.position,U.quaternion,U.scale)),Ot===!0&&U.cameras.push(Q)}let vt=s.enabledFeatures;if(vt&&vt.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&_){f=n.getBinding();let kt=f.getDepthInformation(Tt[0]);kt&&kt.isValid&&kt.texture&&m.init(kt,s.renderState)}if(vt&&vt.includes("camera-access")&&_){t.state.unbindTexture(),f=n.getBinding();for(let kt=0;kt<Tt.length;kt++){let te=Tt[kt].camera;if(te){let ue=g[te];ue||(ue=new Ea,g[te]=ue);let Q=f.getCameraImage(te);ue.sourceTexture=Q}}}}for(let Tt=0;Tt<T.length;Tt++){let Ot=S[Tt],vt=T[Tt];Ot!==null&&vt!==void 0&&vt.update(Ot,_t,c||a)}dt&&dt($,_t),_t.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:_t}),p=null}let $t=new Hp;$t.setAnimationLoop(wt),this.setAnimationLoop=function($){dt=$},this.dispose=function(){}}},DM=new he,Kp=new qt;Kp.set(-1,0,0,0,1,0,0,0,1);function NM(i,t){function e(m,g){m.matrixAutoUpdate===!0&&m.updateMatrix(),g.value.copy(m.matrix)}function n(m,g){g.color.getRGB(m.fogColor.value,Fu(i)),g.isFog?(m.fogNear.value=g.near,m.fogFar.value=g.far):g.isFogExp2&&(m.fogDensity.value=g.density)}function s(m,g,v,M,y){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(m,g):g.isMeshLambertMaterial?(r(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(m,g),f(m,g)):g.isMeshPhongMaterial?(r(m,g),h(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(m,g),u(m,g),g.isMeshPhysicalMaterial&&d(m,g,y)):g.isMeshMatcapMaterial?(r(m,g),p(m,g)):g.isMeshDepthMaterial?r(m,g):g.isMeshDistanceMaterial?(r(m,g),_(m,g)):g.isMeshNormalMaterial?r(m,g):g.isLineBasicMaterial?(a(m,g),g.isLineDashedMaterial&&o(m,g)):g.isPointsMaterial?l(m,g,v,M):g.isSpriteMaterial?c(m,g):g.isShadowMaterial?(m.color.value.copy(g.color),m.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(m,g){m.opacity.value=g.opacity,g.color&&m.diffuse.value.copy(g.color),g.emissive&&m.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(m.map.value=g.map,e(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.bumpMap&&(m.bumpMap.value=g.bumpMap,e(g.bumpMap,m.bumpMapTransform),m.bumpScale.value=g.bumpScale,g.side===je&&(m.bumpScale.value*=-1)),g.normalMap&&(m.normalMap.value=g.normalMap,e(g.normalMap,m.normalMapTransform),m.normalScale.value.copy(g.normalScale),g.side===je&&m.normalScale.value.negate()),g.displacementMap&&(m.displacementMap.value=g.displacementMap,e(g.displacementMap,m.displacementMapTransform),m.displacementScale.value=g.displacementScale,m.displacementBias.value=g.displacementBias),g.emissiveMap&&(m.emissiveMap.value=g.emissiveMap,e(g.emissiveMap,m.emissiveMapTransform)),g.specularMap&&(m.specularMap.value=g.specularMap,e(g.specularMap,m.specularMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest);let v=t.get(g),M=v.envMap,y=v.envMapRotation;M&&(m.envMap.value=M,m.envMapRotation.value.setFromMatrix4(DM.makeRotationFromEuler(y)).transpose(),M.isCubeTexture&&M.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(Kp),m.reflectivity.value=g.reflectivity,m.ior.value=g.ior,m.refractionRatio.value=g.refractionRatio),g.lightMap&&(m.lightMap.value=g.lightMap,m.lightMapIntensity.value=g.lightMapIntensity,e(g.lightMap,m.lightMapTransform)),g.aoMap&&(m.aoMap.value=g.aoMap,m.aoMapIntensity.value=g.aoMapIntensity,e(g.aoMap,m.aoMapTransform))}function a(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,g.map&&(m.map.value=g.map,e(g.map,m.mapTransform))}function o(m,g){m.dashSize.value=g.dashSize,m.totalSize.value=g.dashSize+g.gapSize,m.scale.value=g.scale}function l(m,g,v,M){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.size.value=g.size*v,m.scale.value=M*.5,g.map&&(m.map.value=g.map,e(g.map,m.uvTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function c(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.rotation.value=g.rotation,g.map&&(m.map.value=g.map,e(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function h(m,g){m.specular.value.copy(g.specular),m.shininess.value=Math.max(g.shininess,1e-4)}function f(m,g){g.gradientMap&&(m.gradientMap.value=g.gradientMap)}function u(m,g){m.metalness.value=g.metalness,g.metalnessMap&&(m.metalnessMap.value=g.metalnessMap,e(g.metalnessMap,m.metalnessMapTransform)),m.roughness.value=g.roughness,g.roughnessMap&&(m.roughnessMap.value=g.roughnessMap,e(g.roughnessMap,m.roughnessMapTransform)),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)}function d(m,g,v){m.ior.value=g.ior,g.diffuseRoughness>0&&(m.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=g.diffuseRoughnessMap,e(g.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),g.sheen>0&&(m.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),m.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(m.sheenColorMap.value=g.sheenColorMap,e(g.sheenColorMap,m.sheenColorMapTransform)),g.sheenRoughnessMap&&(m.sheenRoughnessMap.value=g.sheenRoughnessMap,e(g.sheenRoughnessMap,m.sheenRoughnessMapTransform))),g.clearcoat>0&&(m.clearcoat.value=g.clearcoat,m.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(m.clearcoatMap.value=g.clearcoatMap,e(g.clearcoatMap,m.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,e(g.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(m.clearcoatNormalMap.value=g.clearcoatNormalMap,e(g.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===je&&m.clearcoatNormalScale.value.negate())),g.dispersion>0&&(m.dispersion.value=g.dispersion),g.retroreflectivity>0&&(m.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(m.iridescence.value=g.iridescence,m.iridescenceIOR.value=g.iridescenceIOR,m.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(m.iridescenceMap.value=g.iridescenceMap,e(g.iridescenceMap,m.iridescenceMapTransform)),g.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=g.iridescenceThicknessMap,e(g.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),g.transmission>0&&(m.transmission.value=g.transmission,m.transmissionSamplerMap.value=v.texture,m.transmissionSamplerSize.value.set(v.width,v.height),g.transmissionMap&&(m.transmissionMap.value=g.transmissionMap,e(g.transmissionMap,m.transmissionMapTransform)),m.thickness.value=g.thickness,g.thicknessMap&&(m.thicknessMap.value=g.thicknessMap,e(g.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=g.attenuationDistance,m.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(m.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(m.anisotropyMap.value=g.anisotropyMap,e(g.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=g.specularIntensity,m.specularColor.value.copy(g.specularColor),g.specularColorMap&&(m.specularColorMap.value=g.specularColorMap,e(g.specularColorMap,m.specularColorMapTransform)),g.specularIntensityMap&&(m.specularIntensityMap.value=g.specularIntensityMap,e(g.specularIntensityMap,m.specularIntensityMapTransform))}function p(m,g){g.matcap&&(m.matcap.value=g.matcap)}function _(m,g){let v=t.get(g).light;m.referencePosition.value.setFromMatrixPosition(v.matrixWorld),m.nearDistance.value=v.shadow.camera.near,m.farDistance.value=v.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function UM(i,t,e,n){let s={},r={};function a(v,M){let y=M.program;n.uniformBlockBinding(v,y,s[v.id])}function o(v,M){let y=s[v.id];y===void 0&&(p(v),y=l(v),s[v.id]=y,v.addEventListener("dispose",m));let T=M.program;n.updateUBOMapping(v,T);let S=t.render.frame;r[v.id]!==S&&(c(v),r[v.id]=S)}function l(v){let M=i.createBuffer(),y=v.__size,T=v.usage;return i.bindBuffer(i.UNIFORM_BUFFER,M),i.bufferData(i.UNIFORM_BUFFER,y,T),i.bindBuffer(i.UNIFORM_BUFFER,null),M}function c(v){let M=s[v.id],y=v.uniforms,T=v.__cache;i.bindBuffer(i.UNIFORM_BUFFER,M);for(let S=0,x=y.length;S<x;S++){let b=y[S];if(Array.isArray(b))for(let C=0,A=b.length;C<A;C++)h(b[C],S,C,T);else h(b,S,0,T)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function h(v,M,y,T){if(u(v,M,y,T)===!0){let S=v.__offset,x=v.value;if(Array.isArray(x)){let b=0;for(let C=0;C<x.length;C++){let A=x[C],I=_(A,!0);f(A,v.__data,b),b+=I.storage/Float32Array.BYTES_PER_ELEMENT}}else f(x,v.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,S,v.__data)}}function f(v,M,y){typeof v=="number"||typeof v=="boolean"?M[y]=v:v.isMatrix3?(M[y]=v.elements[0],M[y+1]=v.elements[1],M[y+2]=v.elements[2],M[y+3]=0,M[y+4]=v.elements[3],M[y+5]=v.elements[4],M[y+6]=v.elements[5],M[y+7]=0,M[y+8]=v.elements[6],M[y+9]=v.elements[7],M[y+10]=v.elements[8],M[y+11]=0):ArrayBuffer.isView(v)?M.set(v.subarray(0,M.length-y),y):v.toArray(M,y)}function u(v,M,y,T){let S=v.value,x=M+"_"+y;if(Array.isArray(S)){T[x]===void 0&&(T[x]=[]);let b=T[x],C=!1;for(let A=0;A<S.length;A++)d(S[A],b,A)===!0&&(C=!0);return C}return d(S,T,x)}function d(v,M,y){if(M[y]===void 0)return typeof v=="number"||typeof v=="boolean"?M[y]=v:ArrayBuffer.isView(v)?M[y]=v.slice():M[y]=v.clone(),!0;{let T=M[y];if(typeof v=="number"||typeof v=="boolean"){if(T!==v)return M[y]=v,!0}else{if(ArrayBuffer.isView(v))return!0;if(T.equals(v)===!1)return T.copy(v),!0}}return!1}function p(v){let M=v.uniforms,y=0,T=16;for(let x=0,b=M.length;x<b;x++){let C=Array.isArray(M[x])?M[x]:[M[x]];for(let A=0,I=C.length;A<I;A++){let F=C[A],U=Array.isArray(F.value)?F.value:[F.value],O=Array.isArray(M[x])||Array.isArray(F.value),G=y;for(let z=0,K=U.length;z<K;z++){let W=U[z],et=_(W,O),dt=y%T,wt=dt%et.boundary,$t=dt+wt;y+=wt,$t!==0&&T-$t<et.storage&&(y+=T-$t),z===0&&(G=y),y+=et.storage}let X=F.type==="int"?Int32Array:F.type==="uint"?Uint32Array:Float32Array;F.__data=new X((y-G)/Float32Array.BYTES_PER_ELEMENT),F.__offset=G}}let S=y%T;return S>0&&(y+=T-S),v.__size=y,v.__cache={},this}function _(v,M){let y={boundary:0,storage:0};return typeof v=="number"||typeof v=="boolean"?(y.boundary=4,y.storage=4):v.isVector2?(y.boundary=8,y.storage=8):v.isVector3||v.isColor?(y.boundary=16,y.storage=12):v.isVector4?(y.boundary=16,y.storage=16):v.isMatrix3?(y.boundary=16,y.storage=48):v.isMatrix4?(y.boundary=16,y.storage=64):v.isTexture?Vt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(v)?(y.boundary=16,y.storage=v.byteLength):Vt("WebGLRenderer: Unsupported uniform value type.",v),M===!0&&(y.boundary=16,y.storage=Math.ceil(y.storage/16)*16),y}function m(v){let M=v.target;M.removeEventListener("dispose",m),i.deleteBuffer(s[M.id]),delete s[M.id],delete r[M.id]}function g(){for(let v in s)i.deleteBuffer(s[v]);s={},r={}}return{bind:a,update:o,dispose:g}}var FM=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),di=null;function OM(){return di===null&&(di=new Is(FM,16,16,as,Cn),di.name="DFG_LUT",di.minFilter=Ke,di.magFilter=Ke,di.wrapS=On,di.wrapT=On,di.generateMipmaps=!1,di.needsUpdate=!0),di}var Pc=class{constructor(t={}){let{canvas:e=lp(),context:n=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:f=!1,reversedDepthBuffer:u=!1,outputBufferType:d=yn}=t;this.isWebGLRenderer=!0;let p;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=n.getContextAttributes().alpha}else p=a;let _=d,m=new Set([ql,Xl,Wl]),g=new Set([yn,Qn,Rr,zs,Hl,Gl]),v=new Uint32Array(4),M=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[],intensity:[]},T=null,S=null,x=[],b=[],C=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=hi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let A=this,I=!1,F=null,U=null,O=null,G=null;this._outputColorSpace=dn;let X=0,z=0,K=null,W=-1,et=null,dt=new Me,wt=new Me,$t=null,$=new It(0),_t=0,Tt=e.width,Ot=e.height,vt=1,Bt=null,Re=null,kt=new Me(0,0,Tt,Ot),te=new Me(0,0,Tt,Ot),ue=!1,Q=new Qi,ht=new ml,ot=!1,Et=!1,gt=new he,Zt=new N,Dt=new Me,ne={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},re=!1;function me(){return K===null?vt:1}let D=n;function He(E,L){return e.getContext(E,L)}let ie,Se,lt,Be,zt,Yt,R,w,B,nt,j,ct,ft,Z,J,ut,At,P,q,it,at,xt,yt;try{let E={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:f};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"188"}`),e.addEventListener("webglcontextlost",Jt,!1),e.addEventListener("webglcontextrestored",Lt,!1),e.addEventListener("webglcontextcreationerror",Mt,!1),D===null){let L="webgl2";if(D=He(L,E),D===null)throw He(L)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Wt()}catch(E){throw e.removeEventListener("webglcontextlost",Jt,!1),e.removeEventListener("webglcontextrestored",Lt,!1),e.removeEventListener("webglcontextcreationerror",Mt,!1),Gt("WebGLRenderer: "+E.message),E}function Wt(){ie=new $v(D),ie.init(),at=new PM(D,ie),Se=new Ov(D,ie,t,at),lt=new RM(D,ie),Se.reversedDepthBuffer&&u&&lt.buffers.depth.setReversed(!0),U=D.createFramebuffer(),O=D.createFramebuffer(),G=D.createFramebuffer(),Be=new Kv(D),zt=new pM,Yt=new CM(D,ie,lt,zt,Se,at,Be),R=new Yv(A),w=new Jg(D),xt=new Uv(D,w),B=new Zv(D,w,Be,xt),nt=new Qv(D,B,w,xt,Be),P=new jv(D,Se,Yt),J=new Bv(zt),j=new fM(A,R,ie,Se,xt,J),ct=new NM(A,zt),ft=new gM,Z=new bM(ie),At=new Nv(A,R,lt,nt,p,l),ut=new AM(A,nt,Se),yt=new UM(D,Be,Se,lt),q=new Fv(D,ie,Be),it=new Jv(D,ie,Be),Be.programs=j.programs,A.capabilities=Se,A.extensions=ie,A.properties=zt,A.renderLists=ft,A.shadowMap=ut,A.state=lt,A.info=Be}_!==yn&&(C=new ey(_,e.width,e.height,o,s,r));let st=new Ju(A,D);this.xr=st,this.getContext=function(){return D},this.getContextAttributes=function(){return D.getContextAttributes()},this.forceContextLoss=function(){let E=ie.get("WEBGL_lose_context");E&&E.loseContext()},this.forceContextRestore=function(){let E=ie.get("WEBGL_lose_context");E&&E.restoreContext()},this.getPixelRatio=function(){return vt},this.setPixelRatio=function(E){E===void 0||E===vt||(vt=E,this.setSize(Tt,Ot,!1))},this.getSize=function(E){return E.set(Tt,Ot)},this.setSize=function(E,L,V=!0){if(st.isPresenting){Vt("WebGLRenderer: Can't change size while VR device is presenting.");return}Tt=E,Ot=L,e.width=Math.floor(E*vt),e.height=Math.floor(L*vt),V===!0&&(e.style.width=E+"px",e.style.height=L+"px"),C!==null&&C.setSize(e.width,e.height),this.setViewport(0,0,E,L)},this.getDrawingBufferSize=function(E){return E.set(Tt*vt,Ot*vt).floor()},this.setDrawingBufferSize=function(E,L,V){Tt=E,Ot=L,vt=V,e.width=Math.floor(E*V),e.height=Math.floor(L*V),C!==null&&C.setSize(e.width,e.height),this.setViewport(0,0,E,L)},this.setEffects=function(E){if(_===yn){Gt("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(E){for(let L=0;L<E.length;L++)if(E[L].isOutputPass===!0){Vt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}C.setEffects(E||[])},this.getCurrentViewport=function(E){return E.copy(dt)},this.getViewport=function(E){return E.copy(kt)},this.setViewport=function(E,L,V,k){E.isVector4?kt.set(E.x,E.y,E.z,E.w):kt.set(E,L,V,k),lt.viewport(dt.copy(kt).multiplyScalar(me()).round())},this.getScissor=function(E){return E.copy(te)},this.setScissor=function(E,L,V,k){E.isVector4?te.set(E.x,E.y,E.z,E.w):te.set(E,L,V,k),lt.scissor(wt.copy(te).multiplyScalar(me()).round())},this.getScissorTest=function(){return ue},this.setScissorTest=function(E){lt.setScissorTest(ue=E)},this.setOpaqueSort=function(E){Bt=E},this.setTransparentSort=function(E){Re=E},this.getClearColor=function(E){return E.copy(At.getClearColor())},this.setClearColor=function(){At.setClearColor(...arguments)},this.getClearAlpha=function(){return At.getClearAlpha()},this.setClearAlpha=function(){At.setClearAlpha(...arguments)},this.clear=function(E=!0,L=!0,V=!0){let k=0;if(E){let H=!1;if(K!==null){let pt=K.texture.format;H=m.has(pt)}if(H){let pt=K.texture.type,Rt=g.has(pt),mt=At.getClearColor(),St=At.getClearAlpha(),Ut=mt.r,Xt=mt.g,ae=mt.b;Rt?(v[0]=Ut,v[1]=Xt,v[2]=ae,v[3]=St,D.clearBufferuiv(D.COLOR,0,v)):(M[0]=Ut,M[1]=Xt,M[2]=ae,M[3]=St,D.clearBufferiv(D.COLOR,0,M))}else k|=D.COLOR_BUFFER_BIT}L&&(k|=D.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),V&&(k|=D.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),k!==0&&D.clear(k)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(E){E.setRenderer(this),F=E},this.dispose=function(){e.removeEventListener("webglcontextlost",Jt,!1),e.removeEventListener("webglcontextrestored",Lt,!1),e.removeEventListener("webglcontextcreationerror",Mt,!1),C!==null&&C.dispose(),At.dispose(),ft.dispose(),Z.dispose(),Yt.dispose(),zt.dispose(),R.dispose(),nt.dispose(),B.dispose(),xt.dispose(),yt.dispose(),j.dispose(),st.dispose(),st.removeEventListener("sessionstart",Dd),st.removeEventListener("sessionend",Nd),ys.stop()};function Jt(E){E.preventDefault(),da("WebGLRenderer: Context Lost."),I=!0}function Lt(){da("WebGLRenderer: Context Restored."),I=!1;let E=Be.autoReset,L=ut.enabled,V=ut.autoUpdate,k=ut.needsUpdate,H=ut.type;Wt(),Be.autoReset=E,ut.enabled=L,ut.autoUpdate=V,ut.needsUpdate=k,ut.type=H}function Mt(E){Gt("WebGLRenderer: A WebGL context could not be created. Reason: ",E.statusMessage)}function Kt(E){let L=E.target;L.removeEventListener("dispose",Kt),Ge(L)}function Ge(E){Wn(E),zt.remove(E)}function Wn(E){let L=zt.get(E).programs;L!==void 0&&(L.forEach(function(V){j.releaseProgram(V)}),(E.isShaderMaterial||E.isNodeMaterial)&&j.releaseShaderCache(E))}this.renderBufferDirect=function(E,L,V,k,H,pt){L===null&&(L=ne);let Rt=H.isMesh&&H.matrixWorld.determinantAffine()<0,mt=p0(E,L,V,k,H);lt.setMaterial(k,Rt);let St=V.index,Ut=1;if(k.wireframe===!0){if(St=B.getWireframeAttribute(V),St===void 0)return;Ut=2}let Xt=V.drawRange,ae=V.attributes.position,Pt=Xt.start*Ut,se=(Xt.start+Xt.count)*Ut;pt!==null&&(Pt=Math.max(Pt,pt.start*Ut),se=Math.min(se,(pt.start+pt.count)*Ut)),St!==null?(Pt=Math.max(Pt,0),se=Math.min(se,St.count)):ae!=null&&(Pt=Math.max(Pt,0),se=Math.min(se,ae.count));let ke=se-Pt;if(ke<0||ke===1/0)return;xt.setup(H,k,mt,V,St);let Te,we=q;if(St!==null&&(Te=w.get(St),we=it,we.setIndex(Te)),H.isMesh)k.wireframe===!0?(lt.setLineWidth(k.wireframeLinewidth*me()),we.setMode(D.LINES)):we.setMode(D.TRIANGLES);else if(H.isLine){let nn=k.linewidth;nn===void 0&&(nn=1),lt.setLineWidth(nn*me()),H.isLineSegments?we.setMode(D.LINES):H.isLineLoop?we.setMode(D.LINE_LOOP):we.setMode(D.LINE_STRIP)}else H.isPoints?we.setMode(D.POINTS):H.isSprite&&we.setMode(D.TRIANGLES);if(H.isBatchedMesh)if(ie.get("WEBGL_multi_draw"))we.renderMultiDraw(H._multiDrawStarts,H._multiDrawCounts,H._multiDrawCount);else{let nn=H._multiDrawStarts,Ct=H._multiDrawCounts,hn=H._multiDrawCount,xe=St?w.get(St).bytesPerElement:1,Ms=zt.get(k).currentProgram.getUniforms();for(let sn=0;sn<hn;sn++)Ms.setValue(D,"_gl_DrawID",sn),we.render(nn[sn]/xe,Ct[sn])}else if(H.isInstancedMesh)we.renderInstances(Pt,ke,H.count);else if(V.isInstancedBufferGeometry){let nn=V._maxInstanceCount!==void 0?V._maxInstanceCount:1/0,Ct=Math.min(V.instanceCount,nn);we.renderInstances(Pt,ke,Ct)}else we.render(Pt,ke)};function Ld(E,L,V,k){F!==null&&E.isNodeMaterial&&F.setObject(k,E),ot===!0&&J.setState(E,V,!1),E.transparent===!0&&E.side===Qe&&E.forceSinglePass===!1?(E.side=je,E.needsUpdate=!0,Yr(E,L,k),E.side=ss,E.needsUpdate=!0,Yr(E,L,k),E.side=Qe):Yr(E,L,k)}this.compile=function(E,L,V=null){V===null&&(V=E),F!==null&&F.renderStart(E,L,V),S=Z.get(V),S.init(L),b.push(S),V.traverseVisible(function(H){H.isLight&&H.layers.test(L.layers)&&(S.pushLight(H),H.castShadow&&S.pushShadow(H))}),E!==V&&E.traverseVisible(function(H){H.isLight&&H.layers.test(L.layers)&&(S.pushLight(H),H.castShadow&&S.pushShadow(H))}),S.setupLights(),F!==null&&F.updateLights(S.state.lightsArray),Et=this.localClippingEnabled,ot=J.init(this.clippingPlanes,Et),ot===!0&&J.setGlobalState(this.clippingPlanes,L),F!==null&&ut.render(S.state.shadowsArray,V,L);let k=new Set;return E.traverse(function(H){if(!(H.isMesh||H.isPoints||H.isLine||H.isSprite))return;let pt=H.material;if(pt)if(Array.isArray(pt))for(let Rt=0;Rt<pt.length;Rt++){let mt=pt[Rt];Ld(mt,V,L,H),k.add(mt)}else Ld(pt,V,L,H),k.add(pt)}),S=b.pop(),F!==null&&F.renderEnd(),k},this.compileAsync=function(E,L,V=null){let k=this.compile(E,L,V);return new Promise(H=>{function pt(){if(k.forEach(function(Rt){let St=zt.get(Rt).currentProgram;(St===void 0||St.isReady())&&k.delete(Rt)}),k.size===0){H(E);return}setTimeout(pt,10)}ie.get("KHR_parallel_shader_compile")!==null?pt():setTimeout(pt,10)})};let xh=null;function d0(E){xh&&xh(E)}function Dd(){ys.stop()}function Nd(){ys.start()}let ys=new Hp;ys.setAnimationLoop(d0),typeof self<"u"&&ys.setContext(self),this.setAnimationLoop=function(E){xh=E,st.setAnimationLoop(E),E===null?ys.stop():ys.start()},st.addEventListener("sessionstart",Dd),st.addEventListener("sessionend",Nd),this.render=function(E,L){if(L!==void 0&&L.isCamera!==!0){Gt("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(I===!0)return;F!==null&&F.renderStart(E,L);let V=st.enabled===!0&&st.isPresenting===!0,k=C!==null&&(K===null||V)&&C.begin(A,K);if(E.matrixWorldAutoUpdate===!0&&E.updateMatrixWorld(),L.parent===null&&L.matrixWorldAutoUpdate===!0&&L.updateMatrixWorld(),st.enabled===!0&&st.isPresenting===!0&&(C===null||C.isCompositing()===!1)&&(st.cameraAutoUpdate===!0&&st.updateCamera(L),L=st.getCamera()),E.isScene===!0&&E.onBeforeRender(A,E,L,K),S=Z.get(E,b.length),S.init(L),S.state.textureUnits=Yt.getTextureUnits(),b.push(S),gt.multiplyMatrices(L.projectionMatrix,L.matrixWorldInverse),L.isArrayCamera?ht.setFromArrayCamera(L):Q.setFromProjectionMatrix(gt,Bn,L.reversedDepth),Et=this.localClippingEnabled,ot=J.init(this.clippingPlanes,Et),T=ft.get(E,x.length),T.init(),x.push(T),this.info.render.frame++,st.enabled===!0&&st.isPresenting===!0){let Rt=A.xr.getDepthSensingMesh();Rt!==null&&_h(Rt,L,-1/0,A.sortObjects)}_h(E,L,0,A.sortObjects),T.finish(),F!==null&&F.updateLights(S.state.lightsArray),A.sortObjects===!0&&T.sort(Bt,Re),re=st.enabled===!1||st.isPresenting===!1||st.hasDepthSensing()===!1,re&&At.addToRenderList(T,E),this.info.autoReset===!0&&this.info.reset(),ot===!0&&J.beginShadows();let H=S.state.shadowsArray;if(ut.render(H,E,L),ot===!0&&J.endShadows(),(k&&C.hasRenderPass())===!1){let Rt=T.opaque,mt=T.transmissive;if(S.setupLights(),L.isArrayCamera){let St=L.cameras;if(mt.length>0)for(let Ut=0,Xt=St.length;Ut<Xt;Ut++){let ae=St[Ut];Fd(Rt,mt,E,ae)}re&&At.render(E);for(let Ut=0,Xt=St.length;Ut<Xt;Ut++){let ae=St[Ut];Ud(T,E,ae,ae.viewport)}}else mt.length>0&&Fd(Rt,mt,E,L),re&&At.render(E),Ud(T,E,L)}K!==null&&z===0&&(Yt.updateMultisampleRenderTarget(K),Yt.updateRenderTargetMipmap(K)),k&&C.end(A),E.isScene===!0&&E.onAfterRender(A,E,L),xt.resetDefaultState(),W=-1,et=null,b.pop(),b.length>0?(S=b[b.length-1],Yt.setTextureUnits(S.state.textureUnits),ot===!0&&J.setGlobalState(A.clippingPlanes,S.state.camera)):S=null,x.pop(),x.length>0?T=x[x.length-1]:T=null,F!==null&&F.renderEnd()};function _h(E,L,V,k){if(E.visible===!1)return;if(E.layers.test(L.layers)){if(E.isGroup)V=E.renderOrder;else if(E.isLOD)E.autoUpdate===!0&&E.update(L);else if(E.isLight)S.pushLight(E),E.castShadow&&S.pushShadow(E);else if(E.isSprite){let Rt=L.isArrayCamera?ht:Q;if(!E.frustumCulled||E.intersectsFrustum(Rt)){k&&Dt.setFromMatrixPosition(E.matrixWorld).applyMatrix4(gt);let mt=nt.update(E),St=E.material;St.visible&&T.push(E,mt,St,V,Dt.z,null,L)}}else if(E.isMesh||E.isLine||E.isPoints){let Rt=L.isArrayCamera?ht:Q;if(!E.frustumCulled||E.intersectsFrustum(Rt)){let mt=nt.update(E),St=E.material;if(k&&(E.boundingSphere!==void 0?(E.boundingSphere===null&&E.computeBoundingSphere(),Dt.copy(E.boundingSphere.center)):(mt.boundingSphere===null&&mt.computeBoundingSphere(),Dt.copy(mt.boundingSphere.center)),Dt.applyMatrix4(E.matrixWorld).applyMatrix4(gt)),Array.isArray(St)){let Ut=mt.groups;for(let Xt=0,ae=Ut.length;Xt<ae;Xt++){let Pt=Ut[Xt],se=St[Pt.materialIndex];se&&se.visible&&T.push(E,mt,se,V,Dt.z,Pt,L)}}else St.visible&&T.push(E,mt,St,V,Dt.z,null,L)}}}let pt=E.children;for(let Rt=0,mt=pt.length;Rt<mt;Rt++)_h(pt[Rt],L,V,k)}function Ud(E,L,V,k){let{opaque:H,transmissive:pt,transparent:Rt}=E;S.setupLightsView(V),ot===!0&&J.setGlobalState(A.clippingPlanes,V),k&&lt.viewport(dt.copy(k)),H.length>0&&go(H,L,V),pt.length>0&&go(pt,L,V),Rt.length>0&&go(Rt,L,V),lt.buffers.depth.setTest(!0),lt.buffers.depth.setMask(!0),lt.buffers.color.setMask(!0),lt.setPolygonOffset(!1)}function Fd(E,L,V,k){if((V.isScene===!0?V.overrideMaterial:null)!==null)return;if(S.state.transmissionRenderTarget[k.id]===void 0){let Pt=ie.has("EXT_color_buffer_half_float")||ie.has("EXT_color_buffer_float");S.state.transmissionRenderTarget[k.id]=new fn(1,1,{generateMipmaps:!0,type:Pt?Cn:yn,minFilter:Oi,samples:Math.max(4,Se.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:oe.workingColorSpace})}let pt=S.state.transmissionRenderTarget[k.id],Rt=k.viewport||dt;pt.setSize(Rt.z*A.transmissionResolutionScale,Rt.w*A.transmissionResolutionScale);let mt=A.getRenderTarget(),St=A.getActiveCubeFace(),Ut=A.getActiveMipmapLevel();A.setRenderTarget(pt),A.getClearColor($),_t=A.getClearAlpha(),_t<1&&A.setClearColor(16777215,.5),A.clear(),re&&At.render(V);let Xt=A.toneMapping;A.toneMapping=hi;let ae=k.viewport;if(k.viewport!==void 0&&(k.viewport=void 0),S.setupLightsView(k),ot===!0&&J.setGlobalState(A.clippingPlanes,k),go(E,V,k),Yt.updateMultisampleRenderTarget(pt),Yt.updateRenderTargetMipmap(pt),ie.has("WEBGL_multisampled_render_to_texture")===!1){let Pt=!1;for(let se=0,ke=L.length;se<ke;se++){let Te=L[se],{object:we,geometry:nn,material:Ct,group:hn}=Te;if(Ct.side===Qe&&we.layers.test(k.layers)){let xe=Ct.side;Ct.side=je,Ct.needsUpdate=!0,Od(we,V,k,nn,Ct,hn),Ct.side=xe,Ct.needsUpdate=!0,Pt=!0}}Pt===!0&&(Yt.updateMultisampleRenderTarget(pt),Yt.updateRenderTargetMipmap(pt))}A.setRenderTarget(mt,St,Ut),A.setClearColor($,_t),ae!==void 0&&(k.viewport=ae),A.toneMapping=Xt}function go(E,L,V){let k=L.isScene===!0?L.overrideMaterial:null;for(let H=0,pt=E.length;H<pt;H++){let Rt=E[H],{object:mt,geometry:St,group:Ut}=Rt,Xt=Rt.material;Xt.allowOverride===!0&&k!==null&&(Xt=k),mt.layers.test(V.layers)&&Od(mt,L,V,St,Xt,Ut)}}function Od(E,L,V,k,H,pt){F!==null&&H.isNodeMaterial&&F.setObject(E,H),E.onBeforeRender(A,L,V,k,H,pt),E.modelViewMatrix.multiplyMatrices(V.matrixWorldInverse,E.matrixWorld),E.normalMatrix.getNormalMatrix(E.modelViewMatrix),H.onBeforeRender(A,L,V,k,E,pt),H.transparent===!0&&H.side===Qe&&H.forceSinglePass===!1?(H.side=je,H.needsUpdate=!0,A.renderBufferDirect(V,L,k,H,E,pt),H.side=ss,H.needsUpdate=!0,A.renderBufferDirect(V,L,k,H,E,pt),H.side=Qe):A.renderBufferDirect(V,L,k,H,E,pt),E.onAfterRender(A,L,V,k,H,pt)}function Bd(E){let L=0;for(let V of E)V.texture!==null&&L++;return L}function Yr(E,L,V){L.isScene!==!0&&(L=ne);let k=zt.get(E),H=S.state.lights,pt=S.state.shadowsArray,Rt=H.state.version,mt=j.getParameters(E,H.state,pt,L,V,S.state.lightProbeGridArray),St=j.getProgramCacheKey(mt),Ut=k.programs;k.environment=E.isMeshStandardMaterial||E.isMeshLambertMaterial||E.isMeshPhongMaterial?L.environment:null,k.fog=L.fog;let Xt=E.isMeshStandardMaterial||E.isMeshLambertMaterial&&!E.envMap||E.isMeshPhongMaterial&&!E.envMap;k.envMap=R.get(E.envMap||k.environment,Xt),k.envMapRotation=k.environment!==null&&E.envMap===null?L.environmentRotation:E.envMapRotation,Ut===void 0&&(E.addEventListener("dispose",Kt),Ut=new Map,k.programs=Ut,k.programVariants=new Map);let ae=Ut.get(St);if(ae!==void 0){if(k.currentProgram===ae&&k.lightsStateVersion===Rt)return zd(E,mt),ae}else mt.uniforms=j.getUniforms(E),F!==null&&E.isNodeMaterial&&F.build(E,V,mt),E.onBeforeCompile(mt,A),ae=j.acquireProgram(mt,St),Ut.set(St,ae),k.uniforms=mt.uniforms;let Pt=k.uniforms;return(!E.isShaderMaterial&&!E.isRawShaderMaterial||E.clipping===!0)&&(Pt.clippingPlanes=J.uniform),zd(E,mt),k.needsLights=g0(E),k.lightsStateVersion=Rt,k.needsLights&&(Pt.ambientLightColor.value=H.state.ambient,Pt.sunLights.value=H.state.sun,Pt.sunLightShadows.value=H.state.sunShadow,Pt.directionalLights.value=H.state.directional,Pt.directionalLightShadows.value=H.state.directionalShadow,Pt.spotLights.value=H.state.spot,Pt.spotLightShadows.value=H.state.spotShadow,Pt.rectAreaLights.value=H.state.rectArea,Pt.ltc_1.value=H.state.rectAreaLTC1,Pt.ltc_2.value=H.state.rectAreaLTC2,Pt.pointLights.value=H.state.point,Pt.pointLightShadows.value=H.state.pointShadow,Pt.hemisphereLights.value=H.state.hemi,Pt.sunShadowMatrix.value=H.state.sunShadowMatrix,Pt.sunShadowCascade.value=H.state.sunShadowCascade,Pt.directionalShadowMatrix.value=H.state.directionalShadowMatrix,Pt.spotLightMatrix.value=H.state.spotLightMatrix,Pt.spotLightMap.value=H.state.spotLightMap,Pt.pointShadowMatrix.value=H.state.pointShadowMatrix),k.numLightProbeGrids=Bd(S.state.lightProbeGridArray),k.currentProgram=ae,k.uniformsList=null,ae}function f0(E,L,V,k,H){let pt=zt.get(E),Rt=pt.currentProgram.id+","+k+","+H,mt=pt.programVariants.get(Rt);return mt===void 0?(mt=Yr(E,L,V),pt.programVariants.set(Rt,mt)):(pt.currentProgram=mt,pt.uniformsList=null,pt.outputColorSpace=k,pt.toneMapping=H),mt}function kd(E){if(E.uniformsList===null){let L=E.currentProgram.getUniforms();E.uniformsList=Cr.seqWithValue(L.seq,E.uniforms)}return E.uniformsList}function zd(E,L){let V=zt.get(E);V.outputColorSpace=L.outputColorSpace,V.batching=L.batching,V.batchingColor=L.batchingColor,V.instancing=L.instancing,V.instancingColor=L.instancingColor,V.instancingMorph=L.instancingMorph,V.skinning=L.skinning,V.morphTargets=L.morphTargets,V.morphNormals=L.morphNormals,V.morphColors=L.morphColors,V.morphTargetsCount=L.morphTargetsCount,V.numClippingPlanes=L.numClippingPlanes,V.numIntersection=L.numClipIntersection,V.vertexAlphas=L.vertexAlphas,V.vertexTangents=L.vertexTangents,V.toneMapping=L.toneMapping}function p0(E,L,V,k,H){L.isScene!==!0&&(L=ne),Yt.resetTextureUnits();let pt=L.fog,Rt=k.isMeshStandardMaterial||k.isMeshLambertMaterial||k.isMeshPhongMaterial?L.environment:null,mt=K===null?A.outputColorSpace:K.isXRRenderTarget===!0?K.texture.colorSpace:oe.workingColorSpace,St=k.isMeshStandardMaterial||k.isMeshLambertMaterial&&!k.envMap||k.isMeshPhongMaterial&&!k.envMap,Ut=R.get(k.envMap||Rt,St),Xt=k.vertexColors===!0&&!!V.attributes.color&&V.attributes.color.itemSize===4,ae=!!V.attributes.tangent&&(!!k.normalMap||k.anisotropy>0),Pt=!!V.morphAttributes.position,se=!!V.morphAttributes.normal,ke=!!V.morphAttributes.color,Te=hi;k.toneMapped&&(K===null||K.isXRRenderTarget===!0)&&(Te=A.toneMapping);let we=V.morphAttributes.position||V.morphAttributes.normal||V.morphAttributes.color,nn=we!==void 0?we.length:0,Ct=zt.get(k),hn=S.state.lights;if(ot===!0&&(Et===!0||E!==et)){let Ce=E===et&&k.id===W;J.setState(k,E,Ce)}let xe=!1,Ms=!1;k.version===Ct.__version?Ct.needsLights&&Ct.lightsStateVersion!==hn.state.version||H.isBatchedMesh&&Ct.batching===!1||!H.isBatchedMesh&&Ct.batching===!0||H.isBatchedMesh&&Ct.batchingColor===!0&&H._colorsTexture===null||H.isBatchedMesh&&Ct.batchingColor===!1&&H._colorsTexture!==null||H.isInstancedMesh&&Ct.instancing===!1||!H.isInstancedMesh&&Ct.instancing===!0||H.isSkinnedMesh&&Ct.skinning===!1||!H.isSkinnedMesh&&Ct.skinning===!0||H.isInstancedMesh&&Ct.instancingColor===!0&&H.instanceColor===null||H.isInstancedMesh&&Ct.instancingColor===!1&&H.instanceColor!==null||H.isInstancedMesh&&Ct.instancingMorph===!0&&H.morphTexture===null||H.isInstancedMesh&&Ct.instancingMorph===!1&&H.morphTexture!==null||Ct.envMap!==Ut||k.fog===!0&&Ct.fog!==pt||Ct.numClippingPlanes!==void 0&&(Ct.numClippingPlanes!==J.numPlanes||Ct.numIntersection!==J.numIntersection)||Ct.vertexAlphas!==Xt||Ct.vertexTangents!==ae||Ct.morphTargets!==Pt||Ct.morphNormals!==se||Ct.morphColors!==ke||Ct.morphTargetsCount!==nn||Ct.numLightProbeGrids!==Bd(S.state.lightProbeGridArray)?xe=!0:(Ct.outputColorSpace!==mt||Ct.toneMapping!==Te)&&(Ms=!0):(xe=!0,Ct.__version=k.version);let sn=Ct.currentProgram;(xe===!0||Ms===!0)&&(sn=Ms===!0?f0(k,L,H,mt,Te):Yr(k,L,H),F&&k.isNodeMaterial&&F.onUpdateProgram(k,sn,Ct));let xo=!1,qi=!1,bs=!1,de=sn.getUniforms(),Ze=Ct.uniforms;if(lt.useProgram(sn.program)&&(xo=!0,qi=!0,bs=!0),k.id!==W&&(W=k.id,qi=!0),xo||et!==E){lt.buffers.depth.getReversed()&&E.reversedDepth!==!0&&(E._reversedDepth=!0,E.updateProjectionMatrix()),de.setValue(D,"projectionMatrix",E.projectionMatrix),de.setValue(D,"viewMatrix",E.matrixWorldInverse);let Xe=de.map.cameraPosition;Xe!==void 0&&Xe.setValue(D,Zt.setFromMatrixPosition(E.matrixWorld)),Se.logarithmicDepthBuffer&&de.setValue(D,"logDepthBufFC",2/(Math.log(E.far+1)/Math.LN2)),(k.isMeshPhongMaterial||k.isMeshToonMaterial||k.isMeshLambertMaterial||k.isMeshBasicMaterial||k.isMeshStandardMaterial||k.isShaderMaterial)&&de.setValue(D,"isOrthographic",E.isOrthographicCamera===!0),et!==E&&(et=E,qi=!0,bs=!0)}if(Ct.needsLights&&(hn.state.sunShadowMap.length>0&&de.setValue(D,"sunShadowMap",hn.state.sunShadowMap,Yt),hn.state.directionalShadowMap.length>0&&de.setValue(D,"directionalShadowMap",hn.state.directionalShadowMap,Yt),hn.state.spotShadowMap.length>0&&de.setValue(D,"spotShadowMap",hn.state.spotShadowMap,Yt),hn.state.pointShadowMap.length>0&&de.setValue(D,"pointShadowMap",hn.state.pointShadowMap,Yt)),H.isSkinnedMesh){de.setOptional(D,H,"bindMatrix"),de.setOptional(D,H,"bindMatrixInverse");let Ce=H.skeleton;Ce&&(Ce.boneTexture===null&&Ce.computeBoneTexture(),de.setValue(D,"boneTexture",Ce.boneTexture,Yt))}H.isBatchedMesh&&(de.setOptional(D,H,"batchingTexture"),de.setValue(D,"batchingTexture",H._matricesTexture,Yt),de.setOptional(D,H,"batchingIdTexture"),de.setValue(D,"batchingIdTexture",H._indirectTexture,Yt),de.setOptional(D,H,"batchingColorTexture"),H._colorsTexture!==null&&de.setValue(D,"batchingColorTexture",H._colorsTexture,Yt));let Xn=V.morphAttributes;if((Xn.position!==void 0||Xn.normal!==void 0||Xn.color!==void 0)&&P.update(H,V,sn),(qi||Ct.receiveShadow!==H.receiveShadow)&&(Ct.receiveShadow=H.receiveShadow,de.setValue(D,"receiveShadow",H.receiveShadow)),(k.isMeshStandardMaterial||k.isMeshLambertMaterial||k.isMeshPhongMaterial)&&k.envMap===null&&L.environment!==null&&(Ze.envMapIntensity.value=L.environmentIntensity),Ze.dfgLUT!==void 0&&(Ze.dfgLUT.value=OM()),qi){if(de.setValue(D,"toneMappingExposure",A.toneMappingExposure),Ct.needsLights&&m0(Ze,bs),pt&&k.fog===!0&&ct.refreshFogUniforms(Ze,pt),ct.refreshMaterialUniforms(Ze,k,vt,Ot,S.state.transmissionRenderTarget[E.id]),Ct.needsLights&&Ct.numLightProbeGrids>0){let Ce=y,Xe=0;for(let ni of S.state.lightProbeGridArray)ni.texture!==null&&(Ce.textures[Xe]=ni.texture,Ce.min[Xe]=ni.boundingBox.min,Ce.max[Xe]=ni.boundingBox.max,Ce.resolution[Xe]=ni.resolution,Ce.intensity[Xe]=ni.intensity,Xe++);for(let ni in Ce)Ce[ni].length=Xe;Ze.probesSH.value=Ce.textures,Ze.probesMin.value=Ce.min,Ze.probesMax.value=Ce.max,Ze.probesResolution.value=Ce.resolution,Ze.probesIntensity.value=Ce.intensity}Cr.upload(D,kd(Ct),Ze,Yt)}if(k.isShaderMaterial&&k.uniformsNeedUpdate===!0&&(Cr.upload(D,kd(Ct),Ze,Yt),k.uniformsNeedUpdate=!1),k.isSpriteMaterial&&de.setValue(D,"center",H.center),de.setValue(D,"modelViewMatrix",H.modelViewMatrix),de.setValue(D,"normalMatrix",H.normalMatrix),de.setValue(D,"modelMatrix",H.matrixWorld),k.uniformsGroups!==void 0){let Ce=k.uniformsGroups;for(let Xe=0,ni=Ce.length;Xe<ni;Xe++){let Gd=Ce[Xe];yt.update(Gd,sn),yt.bind(Gd,sn)}}return sn}function m0(E,L){E.ambientLightColor.needsUpdate=L,E.sunLights.needsUpdate=L,E.sunLightShadows.needsUpdate=L,E.directionalLights.needsUpdate=L,E.directionalLightShadows.needsUpdate=L,E.pointLights.needsUpdate=L,E.pointLightShadows.needsUpdate=L,E.spotLights.needsUpdate=L,E.spotLightShadows.needsUpdate=L,E.rectAreaLights.needsUpdate=L,E.hemisphereLights.needsUpdate=L}function g0(E){return E.isMeshLambertMaterial||E.isMeshToonMaterial||E.isMeshPhongMaterial||E.isMeshStandardMaterial||E.isShadowMaterial||E.isShaderMaterial&&E.lights===!0}this.getActiveCubeFace=function(){return X},this.getActiveMipmapLevel=function(){return z},this.getRenderTarget=function(){return K},this.setRenderTargetTextures=function(E,L,V){let k=zt.get(E);k.__autoAllocateDepthBuffer=E.resolveDepthBuffer===!1,k.__autoAllocateDepthBuffer===!1&&(k.__useRenderToTexture=!1),zt.get(E.texture).__webglTexture=L,zt.get(E.depthTexture).__webglTexture=k.__autoAllocateDepthBuffer?void 0:V,k.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(E,L){let V=zt.get(E);V.__webglFramebuffer=L,V.__useDefaultFramebuffer=L===void 0},this.setRenderTarget=function(E,L=0,V=0){K=E,X=L,z=V;let k=null,H=!1,pt=!1;if(E){let mt=zt.get(E);if(mt.__useDefaultFramebuffer!==void 0){lt.bindFramebuffer(D.FRAMEBUFFER,mt.__webglFramebuffer),dt.copy(E.viewport),wt.copy(E.scissor),$t=E.scissorTest,lt.viewport(dt),lt.scissor(wt),lt.setScissorTest($t),W=-1;return}else if(mt.__webglFramebuffer===void 0)Yt.setupRenderTarget(E);else if(mt.__hasExternalTextures)Yt.rebindTextures(E,zt.get(E.texture).__webglTexture,zt.get(E.depthTexture).__webglTexture);else if(E.depthBuffer){let Xt=E.depthTexture;if(mt.__boundDepthTexture!==Xt){if(Xt!==null&&zt.has(Xt)&&(E.width!==Xt.image.width||E.height!==Xt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Yt.setupDepthRenderbuffer(E)}}let St=E.texture;(St.isData3DTexture||St.isDataArrayTexture||St.isCompressedArrayTexture)&&(pt=!0);let Ut=zt.get(E).__webglFramebuffer;E.isWebGLCubeRenderTarget?(Array.isArray(Ut[L])?k=Ut[L][V]:k=Ut[L],H=!0):E.samples>0&&Yt.useMultisampledRTT(E)===!1?k=zt.get(E).__webglMultisampledFramebuffer:Array.isArray(Ut)?k=Ut[V]:k=Ut,dt.copy(E.viewport),wt.copy(E.scissor),$t=E.scissorTest}else dt.copy(kt).multiplyScalar(vt).round(),wt.copy(te).multiplyScalar(vt).round(),$t=ue;if(V!==0&&(k=U),lt.bindFramebuffer(D.FRAMEBUFFER,k)&&lt.drawBuffers(E,k),lt.viewport(dt),lt.scissor(wt),lt.setScissorTest($t),H){let mt=zt.get(E.texture);D.framebufferTexture2D(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_CUBE_MAP_POSITIVE_X+L,mt.__webglTexture,V)}else if(pt){let mt=L;for(let St=0;St<E.textures.length;St++){let Ut=zt.get(E.textures[St]);D.framebufferTextureLayer(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0+St,Ut.__webglTexture,V,mt)}}else if(E!==null&&V!==0){let mt=zt.get(E.texture);D.framebufferTexture2D(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,mt.__webglTexture,V)}W=-1};function Hd(E){let L=zt.get(E);return(L.__readFormat!==E.format||L.__readType!==E.type)&&(L.__readFormat=E.format,L.__readType=E.type,L.__formatReadable=Se.textureFormatReadable(E.format),L.__typeReadable=Se.textureTypeReadable(E.type)),L}this.readRenderTargetPixels=function(E,L,V,k,H,pt,Rt,mt=0){if(!(E&&E.isWebGLRenderTarget)){Gt("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let St=zt.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Rt!==void 0&&(St=St[Rt]),Array.isArray(St)&&(St=St[0]),St){let Ut=lt.getBoundFramebuffer(D.READ_FRAMEBUFFER);lt.bindFramebuffer(D.READ_FRAMEBUFFER,St);try{let Xt=E.textures[mt],ae=Xt.format,Pt=Xt.type;E.textures.length>1&&D.readBuffer(D.COLOR_ATTACHMENT0+mt);let se=Hd(Xt);if(se.__formatReadable===!1){Gt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(se.__typeReadable===!1){Gt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}L>=0&&L<=E.width-k&&V>=0&&V<=E.height-H&&D.readPixels(L,V,k,H,at.convert(ae),at.convert(Pt),pt)}finally{lt.bindFramebuffer(D.READ_FRAMEBUFFER,Ut)}}},this.readRenderTargetPixelsAsync=async function(E,L,V,k,H,pt,Rt,mt=0){if(!(E&&E.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let St=zt.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Rt!==void 0&&(St=St[Rt]),Array.isArray(St)&&(St=St[0]),St)if(L>=0&&L<=E.width-k&&V>=0&&V<=E.height-H){let Ut=lt.getBoundFramebuffer(D.READ_FRAMEBUFFER);lt.bindFramebuffer(D.READ_FRAMEBUFFER,St);let Xt=E.textures[mt],ae=Xt.format,Pt=Xt.type;E.textures.length>1&&D.readBuffer(D.COLOR_ATTACHMENT0+mt);let se=Hd(Xt);if(se.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(se.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let ke=D.createBuffer();D.bindBuffer(D.PIXEL_PACK_BUFFER,ke),D.bufferData(D.PIXEL_PACK_BUFFER,pt.byteLength,D.STREAM_READ),D.readPixels(L,V,k,H,at.convert(ae),at.convert(Pt),0),D.bindBuffer(D.PIXEL_PACK_BUFFER,null),lt.bindFramebuffer(D.READ_FRAMEBUFFER,Ut);let Te=D.fenceSync(D.SYNC_GPU_COMMANDS_COMPLETE,0);return D.flush(),await hp(D,Te,4),D.bindBuffer(D.PIXEL_PACK_BUFFER,ke),D.getBufferSubData(D.PIXEL_PACK_BUFFER,0,pt),D.bindBuffer(D.PIXEL_PACK_BUFFER,null),D.deleteBuffer(ke),D.deleteSync(Te),pt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(E,L=null,V=0){let k=Math.pow(2,-V),H=Math.floor(E.image.width*k),pt=Math.floor(E.image.height*k),Rt=L!==null?L.x:0,mt=L!==null?L.y:0;Yt.setTexture2D(E,0),lt.activeTexture(D.TEXTURE0),D.copyTexSubImage2D(D.TEXTURE_2D,V,0,0,Rt,mt,H,pt),lt.unbindTexture()},this.copyTextureToTexture=function(E,L,V=null,k=null,H=0,pt=0){let Rt,mt,St,Ut,Xt,ae,Pt,se,ke,Te=E.isCompressedTexture?E.mipmaps[pt]:E.image;if(V!==null)Rt=V.max.x-V.min.x,mt=V.max.y-V.min.y,St=V.isBox3?V.max.z-V.min.z:1,Ut=V.min.x,Xt=V.min.y,ae=V.isBox3?V.min.z:0;else{let de=Math.pow(2,-H);Rt=Math.floor(E.width*de),mt=Math.floor(E.height*de),E.isDataArrayTexture?St=Te.depth:E.isData3DTexture?St=Math.floor(Te.depth*de):St=1,Ut=0,Xt=0,ae=0}k!==null?(Pt=k.x,se=k.y,ke=k.z):(Pt=0,se=0,ke=0);let we=at.convert(L.format),nn=at.convert(L.type),Ct;L.isData3DTexture?(Yt.setTexture3D(L,0),Ct=D.TEXTURE_3D):L.isDataArrayTexture||L.isCompressedArrayTexture?(Yt.setTexture2DArray(L,0),Ct=D.TEXTURE_2D_ARRAY):(Yt.setTexture2D(L,0),Ct=D.TEXTURE_2D),lt.activeTexture(D.TEXTURE0),lt.pixelStorei(D.UNPACK_FLIP_Y_WEBGL,L.flipY),lt.pixelStorei(D.UNPACK_PREMULTIPLY_ALPHA_WEBGL,L.premultiplyAlpha),lt.pixelStorei(D.UNPACK_ALIGNMENT,L.unpackAlignment);let hn=lt.getParameter(D.UNPACK_ROW_LENGTH),xe=lt.getParameter(D.UNPACK_IMAGE_HEIGHT),Ms=lt.getParameter(D.UNPACK_SKIP_PIXELS),sn=lt.getParameter(D.UNPACK_SKIP_ROWS),xo=lt.getParameter(D.UNPACK_SKIP_IMAGES);lt.pixelStorei(D.UNPACK_ROW_LENGTH,Te.width),lt.pixelStorei(D.UNPACK_IMAGE_HEIGHT,Te.height),lt.pixelStorei(D.UNPACK_SKIP_PIXELS,Ut),lt.pixelStorei(D.UNPACK_SKIP_ROWS,Xt),lt.pixelStorei(D.UNPACK_SKIP_IMAGES,ae);let qi=E.isDataArrayTexture||E.isData3DTexture,bs=L.isDataArrayTexture||L.isData3DTexture;if(E.isDepthTexture){let de=zt.get(E),Ze=zt.get(L),Xn=zt.get(de.__renderTarget),Ce=zt.get(Ze.__renderTarget);lt.bindFramebuffer(D.READ_FRAMEBUFFER,Xn.__webglFramebuffer),lt.bindFramebuffer(D.DRAW_FRAMEBUFFER,Ce.__webglFramebuffer);for(let Xe=0;Xe<St;Xe++)qi&&(D.framebufferTextureLayer(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,zt.get(E).__webglTexture,H,ae+Xe),D.framebufferTextureLayer(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,zt.get(L).__webglTexture,pt,ke+Xe)),D.blitFramebuffer(Ut,Xt,Ut+Rt,Xt+mt,Pt,se,Pt+Rt,se+mt,D.DEPTH_BUFFER_BIT,D.NEAREST);lt.bindFramebuffer(D.READ_FRAMEBUFFER,null),lt.bindFramebuffer(D.DRAW_FRAMEBUFFER,null)}else if(H!==0||E.isRenderTargetTexture||zt.has(E)){let de=zt.get(E),Ze=zt.get(L);lt.bindFramebuffer(D.READ_FRAMEBUFFER,O),lt.bindFramebuffer(D.DRAW_FRAMEBUFFER,G);for(let Xn=0;Xn<St;Xn++)qi?D.framebufferTextureLayer(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,de.__webglTexture,H,ae+Xn):D.framebufferTexture2D(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,de.__webglTexture,H),bs?D.framebufferTextureLayer(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,Ze.__webglTexture,pt,ke+Xn):D.framebufferTexture2D(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,Ze.__webglTexture,pt),H!==0?D.blitFramebuffer(Ut,Xt,Ut+Rt,Xt+mt,Pt,se,Pt+Rt,se+mt,D.COLOR_BUFFER_BIT,D.NEAREST):bs?D.copyTexSubImage3D(Ct,pt,Pt,se,ke+Xn,Ut,Xt,Rt,mt):D.copyTexSubImage2D(Ct,pt,Pt,se,Ut,Xt,Rt,mt);lt.bindFramebuffer(D.READ_FRAMEBUFFER,null),lt.bindFramebuffer(D.DRAW_FRAMEBUFFER,null)}else bs?E.isDataTexture||E.isData3DTexture?D.texSubImage3D(Ct,pt,Pt,se,ke,Rt,mt,St,we,nn,Te.data):L.isCompressedArrayTexture?D.compressedTexSubImage3D(Ct,pt,Pt,se,ke,Te.width,Te.height,St,we,Te.data):D.texSubImage3D(Ct,pt,Pt,se,ke,Rt,mt,St,we,nn,Te):E.isDataTexture?D.texSubImage2D(D.TEXTURE_2D,pt,Pt,se,Rt,mt,we,nn,Te.data):E.isCompressedTexture?D.compressedTexSubImage2D(D.TEXTURE_2D,pt,Pt,se,Te.width,Te.height,we,Te.data):D.texSubImage2D(D.TEXTURE_2D,pt,Pt,se,Rt,mt,we,nn,Te);lt.pixelStorei(D.UNPACK_ROW_LENGTH,hn),lt.pixelStorei(D.UNPACK_IMAGE_HEIGHT,xe),lt.pixelStorei(D.UNPACK_SKIP_PIXELS,Ms),lt.pixelStorei(D.UNPACK_SKIP_ROWS,sn),lt.pixelStorei(D.UNPACK_SKIP_IMAGES,xo),pt===0&&L.generateMipmaps===!0&&L.mipmapsAutoUpdate===!0&&D.generateMipmap(Ct),lt.unbindTexture()},this.initRenderTarget=function(E){zt.get(E).__webglFramebuffer===void 0&&Yt.setupRenderTarget(E)},this.initTexture=function(E){E.isCubeTexture?Yt.setTextureCube(E,0):E.isData3DTexture?Yt.setTexture3D(E,0):E.isDataArrayTexture||E.isCompressedArrayTexture?Yt.setTexture2DArray(E,0):Yt.setTexture2D(E,0),lt.unbindTexture()},this.resetState=function(){X=0,z=0,K=null,lt.reset(),xt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Bn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=oe._getDrawingBufferColorSpace(t),e.unpackColorSpace=oe._getUnpackColorSpace()}};var BM="varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",Ku=(i={})=>new fn(4,4,{type:Cn,depthBuffer:!1,...i}),Dc=class{constructor(t){this.renderer=t,this.strength=.8,this.scene=Ku({depthBuffer:!0,samples:4}),this.a=Ku(),this.b=Ku();let e=(n,s)=>new Ue({uniforms:n,vertexShader:BM,fragmentShader:s,depthTest:!1,depthWrite:!1});this.bright=e({tex:{value:null},px:{value:new rt}},`
      varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
      vec3 pick(vec2 o) { vec3 c = min(texture2D(tex, vUv + o * px).rgb, vec3(4.0)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(0.95, 1.35, l); }
      void main() { gl_FragColor = vec4((pick(vec2(-1.0)) + pick(vec2(1.0, -1.0)) + pick(vec2(-1.0, 1.0)) + pick(vec2(1.0))) * 0.25, 1.0); }`),this.blur=e({tex:{value:null},dir:{value:new rt}},`
      varying vec2 vUv; uniform sampler2D tex; uniform vec2 dir;
      void main() {
        vec3 c = texture2D(tex, vUv).rgb * 0.227;
        c += (texture2D(tex, vUv + dir * 1.385).rgb + texture2D(tex, vUv - dir * 1.385).rgb) * 0.316;
        c += (texture2D(tex, vUv + dir * 3.231).rgb + texture2D(tex, vUv - dir * 3.231).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.0);
      }`),this.final=e({tex:{value:null},glow:{value:null},k:{value:.8}},`
      varying vec2 vUv; uniform sampler2D tex, glow; uniform float k;
      void main() {
        gl_FragColor = vec4(texture2D(tex, vUv).rgb + texture2D(glow, vUv).rgb * k, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`),this.quad=new ce(new Di(2,2),this.final),this.quad.frustumCulled=!1,this.flat=new ji,this.flat.add(this.quad),this.eye=new Fs}setSize(t,e){this.scene.setSize(t,e);let[n,s]=[Math.max(1,t>>2),Math.max(1,e>>2)];this.a.setSize(n,s),this.b.setSize(n,s),this.bright.uniforms.px.value.set(1/t,1/e),this.px=[1/n,1/s]}pass(t,e){this.quad.material=t,this.renderer.setRenderTarget(e),this.renderer.render(this.flat,this.eye)}render(t,e){let n=this.renderer,s=n.shadowMap.autoUpdate;n.setRenderTarget(this.scene),n.render(t,e),n.shadowMap.autoUpdate=!1,this.bright.uniforms.tex.value=this.scene.texture,this.pass(this.bright,this.a);for(let r of[1,2.6])this.blur.uniforms.tex.value=this.a.texture,this.blur.uniforms.dir.value.set(this.px[0]*r,0),this.pass(this.blur,this.b),this.blur.uniforms.tex.value=this.b.texture,this.blur.uniforms.dir.value.set(0,this.px[1]*r),this.pass(this.blur,this.a);this.final.uniforms.tex.value=this.scene.texture,this.final.uniforms.glow.value=this.a.texture,this.final.uniforms.k.value=this.strength,this.pass(this.final,null),n.shadowMap.autoUpdate=s}},Nc=class{constructor(t,e){this.n=170,this.p=new Float32Array(this.n*3),this.c=new Float32Array(this.n*4);let n=new Ee;n.setAttribute("position",new Ae(this.p,3)),n.setAttribute("cs",new Ae(this.c,4)),this.points=new Pi(n,new Ue({transparent:!0,depthWrite:!1,blending:Ui,uniforms:{uScale:e.scale,uBend:e.bend},vertexShader:`attribute vec4 cs; varying vec3 vC; uniform float uScale; ${e.glsl}
        void main() { vec4 mv = viewMatrix * bendWorld(vec4(position, 1.0)); vC = cs.rgb * smoothstep(-95.0, -50.0, mv.z); gl_Position = projectionMatrix * mv; gl_PointSize = min(uScale * cs.a / max(1.0, -mv.z), 420.0); }`,fragmentShader:"varying vec3 vC; void main() { float d = max(0.0, 1.0 - 2.0 * length(gl_PointCoord - 0.5)); gl_FragColor = vec4(vC * d * d, 1.0); }"})),this.points.frustumCulled=!1,this.points.visible=!1,t.add(this.points),this.i=0}begin(){this.i=0}add(t,e,n,s,r,a,o){if(this.i>=this.n)return;let l=this.i++;this.p[l*3]=t,this.p[l*3+1]=e,this.p[l*3+2]=n,this.c[l*4]=s,this.c[l*4+1]=r,this.c[l*4+2]=a,this.c[l*4+3]=o}end(){let t=this.points.geometry;t.setDrawRange(0,this.i),t.attributes.position.needsUpdate=t.attributes.cs.needsUpdate=!0}};var mi={value:new rt(0,9e-4)},Mn={value:0},os=`
  uniform vec2 uBend;
  vec4 bendWorld(vec4 w) {
    float d = min(0.0, w.z);
    w.x += uBend.x * d * d;
    w.y -= uBend.y * d * d;
    return w;
  }
`;function kM(){let e=new Uint8Array(262144),n=yi(4242),s=[0,1,2,3].map(a=>Float32Array.from({length:(8<<a)**2},n)),r=(a,o,l)=>{let c=8<<a,h=s[a],f=o/256*c,u=l/256*c,d=Math.floor(f),p=Math.floor(u),_=f-d,m=u-p;_=_*_*(3-2*_),m=m*m*(3-2*m);let g=(v,M)=>h[M%c*c+v%c];return(g(d,p)*(1-_)+g(d+1,p)*_)*(1-m)+(g(d,p+1)*(1-_)+g(d+1,p+1)*_)*m};for(let a=0;a<256;a++)for(let o=0;o<256;o++){let l=r(0,o,a)*.5+r(1,o,a)*.25+r(2,o,a)*.125+r(3,o,a)*.0625;e.set([l*255,r(0,o,a)*255,0,255],(a*256+o)*4)}return Qp(e,256,256,pr)}function Qp(i,t,e,n){let s=new Is(i,t,e);return s.wrapS=s.wrapT=n,s.magFilter=Ke,s.minFilter=Oi,s.generateMipmaps=!0,s.needsUpdate=!0,s}var ed=kM(),nd={value:1},id={value:new It(.3,.27,.24)};function io(i,{grain:t=0,edge:e=!1,leaf:n=!1}={}){return i.customProgramCacheKey=()=>`ember ${t} ${e} ${n}`,i.onBeforeCompile=s=>{Object.assign(s.uniforms,{uBend:mi,uTime:Mn,uNoise:{value:ed},uRim:id,uGrain:nd}),s.vertexShader=`${os} varying vec3 vAt; ${n?"attribute float sway; uniform float uTime;":""}
`+s.vertexShader.replace("#include <project_vertex>",`
      vAt = position;
      ${n?`float gust = 0.6 + 0.4 * sin(uTime * 0.55 + position.z * 0.12);
      transformed.x += sway * gust * (sin(uTime * 1.7 + position.z * 0.35 + position.y * 0.3) * 0.16 + sin(uTime * 5.3 + position.x * 2.1 + position.z * 1.7) * 0.035);
      transformed.y += sway * sin(uTime * 4.1 + position.x * 1.9 + position.z) * 0.03;`:""}
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      mvPosition = viewMatrix * bendWorld(modelMatrix * mvPosition);
      gl_Position = projectionMatrix * mvPosition;`);let r=s.fragmentShader;t&&(r=`varying vec3 vAt; uniform sampler2D uNoise; uniform float uGrain;
${r}`.replace("#include <color_fragment>",`#include <color_fragment>
      if (uGrain > 0.0) { float n = texture2D(uNoise, vAt.xz * 0.11 + vAt.yy * vec2(0.17, 0.09)).r - 0.47, m = texture2D(uNoise, vAt.xz * 0.6 + vAt.yx * 0.47).r - 0.47;
        diffuseColor.rgb *= 1.0 + ${t.toFixed(2)} * (n * 0.45 + m); }`)),n&&(r=`uniform vec3 uRim;
${r}`.replace("#include <opaque_fragment>",`outgoingLight = mix(outgoingLight, diffuseColor.rgb * uRim * 2.7, 0.5);
#include <opaque_fragment>`)),e&&(r=`uniform vec3 uRim;
${r}`.replace("#include <opaque_fragment>",`outgoingLight += uRim * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * (0.55 + 0.45 * normal.y);
#include <opaque_fragment>`)),n&&(r=r.replace("#include <normal_fragment_begin>","vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;").replace("#include <map_fragment>",`
      vec4 cut = texture2D(map, vMapUv);
      vec2 px = fwidth(vMapUv) * ${(Vs*256).toFixed(1)};
      cut.a *= 1.0 + 0.3 * max(0.0, log2(max(px.x, px.y)));
      diffuseColor *= cut;`)),s.fragmentShader=r},i}var ze={broad:0,blossom:1,frond:2,pine:3,grass:4,strand:5,fan:6,flower:7},Vs=4,Pn=256;function zM(){let i=Pn*Vs,t=Pn*2,e=yi(77),n=new Uint8Array(i*t*4),s=document.createElement("canvas");s.width=s.height=Pn;let r=s.getContext("2d",{willReadFrequently:!0}),a=u=>{let d=Math.round(255*(1-.34*(1-Math.min(1,u))));return`rgb(${d},${d},${d})`},o=Math.PI*2,l=(u,d,p,_,m,g,v)=>{r.save(),r.translate(u,d),r.rotate(p),r.beginPath(),r.moveTo(0,0),r.quadraticCurveTo(_*.45,-m,_,0),r.quadraticCurveTo(_*.45,m,0,0),r.fillStyle=g,r.fill(),v&&(r.strokeStyle=v,r.lineWidth=1.6,r.beginPath(),r.moveTo(_*.08,0),r.lineTo(_*.9,0),r.stroke()),r.restore()},c=(u,d,p)=>{r.strokeStyle=p,r.lineCap="round",r.lineWidth=d,r.beginPath(),u.forEach(([_,m],g)=>g?r.lineTo(_,m):r.moveTo(_,m)),r.stroke()},h={broad(){for(let u=0;u<46;u++){let d=e()*o,p=84*Math.sqrt(1-u/46),_=.56+.42*(u/46)+e()*.06;l(128+Math.cos(d)*p,128+Math.sin(d)*p,d+(e()-.5)*1.5,36+e()*14,13+e()*5,a(_),a(_*.84))}},blossom(){for(let u=0;u<27;u++){let d=e()*o,p=94*Math.sqrt(1-u/27),_=128+Math.cos(d)*p,m=128+Math.sin(d)*p,g=17+e()*9,v=.64+.36*(u/27),M=e()*o;for(let y=0;y<5;y++){let T=M+y/5*o;r.fillStyle=a(v-y%2*.05),r.beginPath(),r.ellipse(_+Math.cos(T)*g*.56,m+Math.sin(T)*g*.56,g*.58,g*.42,T,0,o),r.fill()}r.fillStyle=`rgb(255,${Math.round(232*v)},${Math.round(178*v)})`,r.beginPath(),r.arc(_,m,g*.2,0,o),r.fill()}},frond(){for(let u=0;u<27;u++)for(let d of[-1,1]){let p=u/27,_=250-p*232,m=118*Math.sin(Math.PI*(.13+.8*p))*(.9+e()*.16);l(128,_,d>0?-.5-p*.5:Math.PI+.5+p*.5,m,8.5,a(.68+e()*.3),a(.62))}c([[128,256],[128,12]],5,a(.95))},pine(){for(let u=0;u<2;u++)for(let d=0;d<52;d++)for(let p of[-1,1]){let _=d/52,m=252-_*240,g=92*(1-_*.75)*(.75+e()*.4),v=p>0?-.45-e()*.5:Math.PI+.45+e()*.5;u?e()<.62&&l(128,m-3,v,g*(.45+e()*.3),7.5,`rgb(${226+e()*28},${238+e()*16},255)`):l(128,m,v,g,4.5,`rgb(${74+e()*34},${142+e()*38},${152+e()*34})`)}c([[128,256],[128,16]],9,"#f4faff")},grass(){for(let u=0;u<34;u++){let d=128+(e()-.5)*96,p=(d-128)/90+(e()-.5)*.7,_=120+e()*118,m=[d+Math.sin(p)*_*.75,256-Math.cos(p)*_],g=6+e()*4;r.fillStyle=a(.55+u/34*.45),r.beginPath(),r.moveTo(d-g,256),r.quadraticCurveTo(d-g+(m[0]-d)*.25,256-_*.6,...m),r.quadraticCurveTo(d+g+(m[0]-d)*.25,256-_*.55,d+g,256),r.fill()}},strand(){for(let u of[58,128,198]){let d=Array.from({length:20},(p,_)=>[u+Math.sin(_*.5+u)*9,_/19*(u===128?256:222)]);c(d,3,a(.55));for(let[p,[_,m]]of d.entries())for(let g of[-1,1])l(_,m,Math.PI/2+g*(.75+e()*.3),30+e()*9,8.5,a(.62+e()*.2+p/19*.2))}},fan(){let u=(d,p,_,m,g)=>{if(g<2.2||m<9)return;let v=[d+Math.cos(_)*m,p+Math.sin(_)*m];if(!(Math.hypot(v[0]-128,v[1]-246)>238||v[0]<8||v[0]>248)){c([[d,p],v],g,a(1-g*.028));for(let M of[-1,1])u(...v,_+M*(.24+e()*.2),m*(.84+e()*.12),g*.8)}};for(let d of[-2.35,-1.95,-1.57,-1.2,-.8])u(128,252,d,42,13)},flower(){for(let u=0;u<9;u++){let d=26+u*25+(e()-.5)*12,p=60+e()*100,_=13+e()*7;c([[128+(d-128)*.35,256],[d+(e()-.5)*8,(p+256)/2],[d,p]],4.5,"#5f9a55"),l((d+128)/2,214,-1-e(),34,7,"#79b45f");for(let m=0;m<6;m++)r.fillStyle=m%2?"#ffffff":"#f1e6ee",r.beginPath(),r.ellipse(d+Math.cos(m*1.047)*_*.62,p+Math.sin(m*1.047)*_*.62,_*.56,_*.36,m*1.047,0,o),r.fill();r.fillStyle="#ffc93d",r.beginPath(),r.arc(d,p,_*.34,0,o),r.fill()}}};for(let[u,d]of Object.entries(ze)){r.clearRect(0,0,Pn,Pn),r.save(),["broad","blossom"].includes(u)&&(r.translate(5,5),r.scale(246/256,246/256)),h[u](),r.restore();let{data:p}=r.getImageData(0,0,Pn,Pn),_=d%Vs*Pn,m=Math.floor(d/Vs)*Pn,g=[0,0,0],v=0;for(let M=0;M<p.length;M+=4)if(p[M+3]>200){for(let y=0;y<3;y++)g[y]+=p[M+y];v++}g=g.map(M=>M/Math.max(1,v));for(let M=0;M<Pn;M++)for(let y=0;y<Pn;y++){let T=(M*Pn+y)*4,S=((m+Pn-1-M)*i+_+y)*4,x=p[T+3]<40;for(let b=0;b<3;b++)n[S+b]=x?g[b]:p[T+b];n[S+3]=p[T+3]}}let f=Qp(n,i,t,On);return f.colorSpace=dn,f.anisotropy=2,f}var Ws=io(new Ni({vertexColors:!0}),{grain:.34}),Xs=io(new Ni({vertexColors:!0}),{grain:.2,edge:!0}),Nr=io(new Ni({vertexColors:!0,map:zM(),alphaTest:.42,side:Qe}),{leaf:!0}),tn=io(new jn({vertexColors:!0})),tm=io(new jn({vertexColors:!0,transparent:!0,blending:Ui,depthWrite:!1})),We=new N,ju=new he,HM=new kn,GM=new Kn,jp=new qt,Qu=new Map,Nt=i=>{if(!Qu.has(i)){let t=new It(i);Qu.set(i,[t.r,t.g,t.b])}return Qu.get(i)},Fe=(i,t,e)=>[i[0]+(t[0]-i[0])*e,i[1]+(t[1]-i[1])*e,i[2]+(t[2]-i[2])*e],fe=(...i)=>{let t=i.map(Nt);return e=>{let n=Math.min(1,Math.max(0,e))*(t.length-1),s=Math.min(t.length-2,Math.floor(n));return Fe(t[s],t[s+1],n-s)}},_e=(i,t)=>[i[0]*t,i[1]*t,i[2]*t],td=(i,t)=>[i[0]-t[0],i[1]-t[1],i[2]-t[2]],no=(i,t)=>[i[1]*t[2]-i[2]*t[1],i[2]*t[0]-i[0]*t[2],i[0]*t[1]-i[1]*t[0]],mn=i=>{let t=Math.hypot(...i)||1;return[i[0]/t,i[1]/t,i[2]/t]},Lr=(i,t)=>Math.abs(i[0]-t[0])+Math.abs(i[1]-t[1])+Math.abs(i[2]-t[2])<1e-5,Dr=(i,t,e)=>[i[0]+t[0]*e,i[1]+t[1]*e,i[2]+t[2]*e];function Ur(i,t){let e=s=>i[Math.min(i.length-1,Math.max(0,s))],n=[];for(let s=0;s<=t;s++){let r=s/t*(i.length-1),a=Math.min(i.length-2,Math.floor(r)),o=r-a,[l,c,h,f]=[e(a-1),e(a),e(a+1),e(a+2)];n.push([0,1,2].map(u=>.5*(2*c[u]+(h[u]-l[u])*o+(2*l[u]-5*c[u]+4*h[u]-f[u])*o*o+(3*c[u]-l[u]-3*h[u]+f[u])*o*o*o)))}return n}var pi=class{constructor(t=Math.random){this.random=t,this.pos=[],this.nor=[],this.col=[],this.idx=[]}parts(t){let{random:e,pos:n,nor:s,col:r}=this;for(let[a,o,l={}]of t){let c=a.clone();if(l.j){let T=new Map,S=c.attributes.position;for(let x=0;x<S.count;x++){let b=`${S.getX(x).toFixed(3)},${S.getY(x).toFixed(3)},${S.getZ(x).toFixed(3)}`;T.has(b)||T.set(b,[(e()-.5)*l.j,(e()-.5)*l.j,(e()-.5)*l.j]);let C=T.get(b);S.setXYZ(x,S.getX(x)+C[0],S.getY(x)+C[1],S.getZ(x)+C[2])}}c.index&&(c=c.toNonIndexed());let h=l.s??1,[f,u,d]=Array.isArray(h)?h:[h,h,h];ju.compose(We.set(...l.p??[0,0,0]),HM.setFromEuler(GM.set(...l.r??[0,0,0])),new N(f,u,d)),jp.getNormalMatrix(ju),c.computeBoundingBox();let{min:p,max:_}=c.boundingBox,m=_e(Nt(o),l.boost??1),g=l.top?_e(Nt(l.top),l.boost??1):m,v=c.attributes.position,M=!l.j&&VM.has(a)&&c.attributes.normal,y=n.length;for(let T=0;T<v.count;T++){let S=(v.getY(T)-p.y)/Math.max(1e-6,_.y-p.y);We.fromBufferAttribute(v,T).applyMatrix4(ju),n.push(We.x,We.y,We.z),r.push(m[0]+(g[0]-m[0])*S,m[1]+(g[1]-m[1])*S,m[2]+(g[2]-m[2])*S),M&&(We.fromBufferAttribute(M,T).applyMatrix3(jp).normalize(),s.push(We.x,We.y,We.z))}M?this.count(y):this.flat(y)}return this}count(t){for(let e=t/3;e<this.pos.length/3;e++)this.idx.push(e)}flat(t){let{pos:e,nor:n}=this;for(let s=t;s<e.length;s+=9){let r=e[s+3]-e[s],a=e[s+4]-e[s+1],o=e[s+5]-e[s+2],l=e[s+6]-e[s],c=e[s+7]-e[s+1],h=e[s+8]-e[s+2],f=a*h-o*c,u=o*l-r*h,d=r*c-a*l,p=Math.hypot(f,u,d)||1;for(let _=0;_<3;_++)n.push(f/p,u/p,d/p)}this.count(t)}sheet(t,e,n,s,{flat:r=!1,closed:a=!1}={}){let o=[],l=[],c=[];for(let u=0;u<=e;u++)for(let d=0;d<=t;d++){let p=a&&d===t?o[u*(t+1)]:n(d/t,u/e);o.push(p),l.push(a&&d===t?l[u*(t+1)]:s(d/t,u/e,p)),c.push([0,0,0])}let h=[];for(let u=0;u<e;u++)for(let d=0;d<t;d++){let p=u*(t+1)+d,_=p+1,m=p+t+1,g=m+1;h.push([p,m,_],[_,m,g])}let f=this.pos.length;if(!r){for(let[u,d,p]of h){let _=no(td(o[d],o[u]),td(o[p],o[u]));for(let m of[u,d,p])for(let g=0;g<3;g++)c[m][g]+=_[g]}if(a)for(let u=0;u<=e;u++){let d=c[u*(t+1)],p=c[u*(t+1)+t];for(let _=0;_<3;_++)d[_]=p[_]=d[_]+p[_]}for(let u=0;u<c.length;u++)c[u]=mn(c[u])}if(r){for(let u of h)if(!(Lr(o[u[0]],o[u[1]])||Lr(o[u[1]],o[u[2]])||Lr(o[u[0]],o[u[2]])))for(let d of u)this.pos.push(...o[d]),this.col.push(...l[d]);this.flat(f)}else{for(let u=0;u<o.length;u++)this.pos.push(...o[u]),this.col.push(...l[u]),this.nor.push(...c[u]);for(let[u,d,p]of h)!Lr(o[u],o[d])&&!Lr(o[d],o[p])&&!Lr(o[u],o[p])&&this.idx.push(f/3+u,f/3+d,f/3+p)}return this}limb(t,e,n,{sides:s=6,steps:r=5,flat:a=!1}={}){let o=Ur(t,r),l=[],c=null;for(let h=0;h<=r;h++){let f=mn(td(o[Math.min(r,h+1)],o[Math.max(0,h-1)]));c||(c=mn(no(f,Math.abs(f[1])<.9?[0,1,0]:[1,0,0]))),c=mn(Dr(c,f,-(c[0]*f[0]+c[1]*f[1]+c[2]*f[2]))),l.push([c,no(f,c)])}return this.sheet(s,r,(h,f)=>{let u=Math.round(f*r),d=-h*Math.PI*2,p=Math.max(0,e(f,d)),[_,m]=l[u];return Dr(Dr(o[u],_,Math.cos(d)*p),m,Math.sin(d)*p)},(h,f)=>n(f,-h*Math.PI*2),{closed:!0,flat:a})}ball([t,e,n],s,r,a,{rough:o=0,around:l=8,up:c=4}={}){let[h,f,u]=Array.isArray(s)?s:[s,s,s],d=this.random()*9;return this.sheet(l,c,(p,_)=>{let m=p*Math.PI*2,g=(_-.5)*Math.PI,v=1+o*Math.sin(m*3+d+_*7)*Math.sin(_*Math.PI)+o*.6*Math.sin(m*5-d*2);return[t+Math.cos(m)*Math.cos(g)*h*v,e+Math.sin(g)*f,n+Math.sin(m)*Math.cos(g)*u*v]},(p,_)=>Fe(r,a,_),{closed:!0})}mesh(t){let e=this.idx.length;if(t){let s=this.pos.length/3;for(let r of["pos","nor","col"])for(let a of t[r])this[r].push(a);for(let r of t.idx)this.idx.push(r+s)}if(!this.pos.length)return null;let n=new Ee;return n.setAttribute("position",new le(this.pos,3)),n.setAttribute("normal",new le(this.nor,3)),n.setAttribute("color",new le(this.col,3)),n.setIndex(this.idx),n.userData={main:e,all:this.idx.length},n}},gn=(i,t)=>new pi(t).parts(i).mesh(),Uc=class{constructor(t){this.random=t,this.cards=[]}corner(t,e,n,s,r,a,o){return[...e,...n,...a,(t%Vs+.008+s*.984)/Vs,(Math.floor(t/Vs)+.008+r*.984)/2,o]}card(t,e,n,s,r,a,o,{up:l,sway:c=1,base:h=c,light:f=n,foot:u=!1}={}){let d=mn(n),p=mn(no(l??[this.random()-.5,this.random()-.5,this.random()-.5],d)),_=no(d,p),m=mn(f),g=(S,x)=>Dr(Dr(e,p,S*s*.5),_,(u?x+1:x)*r*.5),[v,M,y,T]=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([S,x])=>this.corner(t,g(S,x),m,(S+1)/2,(x+1)/2,x<0?a:o,x<0?h:c));this.cards.push([v,M,y,T])}strip(t,e,n,s,r,a,{steps:o=4,sway:l=1,light:c=[0,1,0],turned:h=!1}={}){let f=Ur(e,o),u=mn(n),d=mn(c),p=f.map((_,m)=>{let g=m/o;return[-1,1].map(v=>this.corner(t,Dr(_,u,v*s*.5),d,(v+1)/2,h?1-g:g,Fe(r,a,g),l*g))});this.cards.push(p.flat())}puff(t,[e,n,s],[r,a,o],l,c,h,{sway:f=1,lift:u=0,tall:d=1}={}){let p=this.random,_=p()*6.28;for(let m=0;m<l;m++){let g=1-(m+.5)/l*1.55,v=m*2.39996+_,M=Math.sqrt(Math.max(0,1-g*g)),y=[Math.cos(v)*M,g,Math.sin(v)*M],T=.86+p()*.2,S=mn([y[0]+(p()-.5)*.9,y[1]+(p()-.5)*.9,y[2]+(p()-.5)*.9]),x=u+(.5+.5*g)*d+(p()-.5)*.16,b=c*(.82+p()*.4);this.card(t,[e+y[0]*r*T,n+y[1]*a*T,s+y[2]*o*T],S,b,b,h(x-.1),h(x+.12),{sway:f,light:[y[0]*.6,y[1]*.6+.75,y[2]*.6+.3]})}}mesh(){let{cards:t,random:e}=this;if(!t.length)return null;for(let l=t.length-1;l>0;l--){let c=Math.floor(e()*(l+1));[t[l],t[c]]=[t[c],t[l]]}let n=new Float32Array(t.reduce((l,c)=>l+c.length,0)*12),s=[],r=0;for(let l of t){for(let c=0;c+3<l.length;c+=2){let h=r/12+c;s.push(h,h+1,h+2,h+1,h+3,h+2)}for(let c of l)n.set(c,r),r+=12}let a=new va(n,12),o=new Ee;for(let[l,c,h]of[["position",3,0],["normal",3,3],["color",3,6],["uv",2,9],["sway",1,11]])o.setAttribute(l,new ya(a,c,h));return o.setIndex(s),o}};function Fc({solid:i,glow:t},e=!0){let n=new ln;if(i){let s=new ce(i,Xs);s.castShadow=e,s.receiveShadow=!0,s.frustumCulled=!1,n.add(s)}if(t){let s=new ce(t,tn);s.frustumCulled=!1,n.add(s)}return n}var tt={box:new ci(1,1,1),ico:new Ds(1,1),ico0:new Ds(1,0),ball:new Ds(1,3),octa:new Oa(1,0),cone:new yr(1,1,7),cone4:new yr(1,1,4),tube:new ts(1,1,1,8),taper:new ts(.62,1,1,7),disc:new ts(1,1,1,14),ring:new wr(1,.1,6,22),arc:new wr(1,.13,6,12,Math.PI),wedge:new ci(1,1,1),soft:new ci(1,1,1,3,3,3)};{let i=tt.wedge.attributes.position;for(let t=0;t<i.count;t++)i.getY(t)>0&&i.getZ(t)>0&&i.setY(t,-.499)}{let{position:i,normal:t}=tt.soft.attributes,e=.13,n=new N;for(let s=0;s<i.count;s++){We.fromBufferAttribute(i,s);for(let r of"xyz")We[r]=Math.abs(We[r])<.3?Math.sign(We[r])*(.5-e):We[r],n[r]=Math.min(.5-e,Math.max(e-.5,We[r]));We.sub(n).normalize(),t.setXYZ(s,We.x,We.y,We.z),n.addScaledVector(We,e),i.setXYZ(s,n.x,n.y,n.z)}}var VM=new Set([tt.soft,tt.ball,tt.cone,tt.tube,tt.taper,tt.disc,tt.ring,tt.arc]);var ge=Math.PI*2,so=(i,t)=>t[Math.floor(i()*t.length)],Oc=i=>{let t=Nt(i);return()=>t},Ie=(i,t,e=0)=>[Math.cos(i)*t,e,Math.sin(i)*t],Ft=(i,t,e=1)=>[i[0]+t[0]*e,i[1]+t[1]*e,i[2]+t[2]*e];function am(i,t,e,n,s,r,a,o={}){let l=fe(r,a),c=t()*ge,h=3+Math.floor(t()*3);i.limb(e,(f,u)=>n*s*(1-f*.62+.95*Math.exp(-f*11)*(1+.45*Math.cos(u*h+c))+.09*Math.cos(u*5+f*6+c)),(f,u)=>_e(l(f*.9),.82+.26*(.5+.5*Math.cos(u*5+c+f*6))),{sides:8,steps:6,...o})}function em(i,t,e,n,s,r,a,{cell:o,tones:l,bark:c,spread:h=1,far:f}){let u=(2.3+e()*1.5)*a,d=e()*ge,p=(.2+e()*.5)*a,_=fe(...so(e,l)),m=[n+Math.cos(d)*p,s+u,r+Math.sin(d)*p],g=[n-Math.cos(d)*p*.45,s+u*.5,r-Math.sin(d)*p*.45];am(i,e,[[n,s-.25*a,r],g,m],a,.2,...c,f?{sides:5,steps:3}:{});let v=5+Math.floor(e()*2),M=[[m,.55,1.02]];for(let y=0;y<v;y++)M.push([Ft(m,Ie(d+y/v*ge+e()*.5,(.95+e()*.4)*h*a)),(e()-.35)*.75,.66+e()*.3]);for(let[y,T,S]of M){let x=[y[0],y[1]+T*a,y[2]],b=S*a,C=(T+.3)*.28;y!==m&&!f&&i.limb([Ft(g,[0,u*.18,0]),Ft(Fe(g,x,.55),[0,.12*a,0]),x],A=>a*.085*(1-A*.6),fe(...c),{sides:5,steps:3}),i.ball(x,[b*.74,b*.55,b*.74],_e(_(.2+C),1.25),_e(_(.6+C),1.1),{rough:.1,around:f?6:7,up:f?3:4}),t.puff(o,x,[b,b*.76,b],Math.round(18+S*11),b*1.1,_,{lift:C-.04,sway:.8})}}function WM(i,t,e,n,s,r,a){let o=(3.4+e()*2)*a,l=e()*ge,c=(.5+e()*.9)*a,h=Ft([n,s+o,r],Ie(l,c)),f=fe("#7a7350","#b8ad7c");i.limb([[n,s-.2,r],[n+Math.cos(l)*c*.12,s+o*.45,r+Math.sin(l)*c*.12],h],p=>a*(.17-p*.07+.12*Math.exp(-p*12))*(1+.16*(p*13%1)),p=>_e(f(p),.78+.3*(p*13%1)),{sides:7,steps:13});let u=10,d=fe("#0a6b4c","#2fae62","#c8f58a");for(let p=0;p<u;p++){let _=p/u*ge+e()*.35,m=Ie(_,1),g=(1.9+e()*.6)*a,v=(.5+p%2*.5)*a,M=T=>Ft(h,[m[0]*g*T,v*T*2.1-(1.5*a+v*1.7)*T*T,m[2]*g*T]),y=p%2*.2+e()*.15;t.strip(ze.frond,[M(0),M(.4),M(.75),M(1)],[-m[2],0,m[0]],1.15*a,d(.1+y),d(.68+y),{steps:5,sway:1.5,light:[m[0]*.55,1,m[2]*.55]})}for(let p=0;p<4;p++)i.ball(Ft(h,Ie(p*1.7,.17*a,-.14*a)),.12*a,Nt("#5a3b22"),Nt("#b0793f"),{around:6,up:4})}function XM(i,t,e,n,s,r,a){let o=(1.8+e()*2.4)*a,l=(1+e()*.7)*a,c=e()*ge,h=(e()-.5)*.8*a,f=Ft([n,s+o,r],Ie(c,h)),[u,d,p]=so(e,[["#0c7f78","#a6f5b0","#f3ffe0"],["#c2456a","#ffb59a","#fff3dc"],["#3a63b8","#9fe0ff","#f0fbff"]]),_=fe(u,d),m=fe("#9fcdb4","#f2ffe8");i.limb([[n,s-.15,r],Ft([n,s+o*.5,r],Ie(c,-h*.3)),f],v=>a*(.2-.07*Math.sin(v*Math.PI)+.12*Math.exp(-v*9)),m,{sides:8,steps:5});let g=(v,M)=>{let y=v*ge,T=M*1.62,S=Math.sin(Math.min(T,1.57))*l*(1+.035*Math.sin(y*5+c));return Ft(f,[Math.cos(y)*S,Math.cos(T)*l*.72-.04*a,Math.sin(y)*S])};i.sheet(18,6,(v,M)=>g(-v,M),(v,M)=>_(1-M*M),{closed:!0}),t.sheet(28,1,(v,M)=>Ft(f,[Math.cos(v*ge)*(.12*a+M*(l-.14*a)),-.06*a-M*.01,Math.sin(v*ge)*(.12*a+M*(l-.14*a))]),v=>_e(Nt("#c6ffc0"),Math.round(v*28)%2?.62:1),{closed:!0}),i.limb([Ft(f,[0,-o*.2,0]),Ft(f,[0,-o*.2-.1*a,0])],v=>a*(.16+v*.17),m,{sides:9,steps:1});for(let v=0;v<9;v++){let M=v*.382+e()*.05,y=g(M,.16+v/9*.68),T=(.07+e()*.09)*a;i.ball(y,[T*1.5,T*.6,T*1.5],Nt(p),Nt(p),{around:6,up:3})}}function qM(i,t,e,n,s,r,a,o=7){for(let l=0;l<o;l++){let c=l/o*ge+t()*.5,h=Ie(c,1),f=(.7+t()*.4)*r;i.strip(ze.frond,[[e,n,s],Ft([e,n+.55*f,s],h,f*.5),Ft([e,n+.3*f,s],h,f)],[-h[2],0,h[0]],.5*r,a(.15),a(.75),{steps:3,sway:.6,light:[h[0]*.4,1,h[2]*.4]})}}function nm(i,t,e,n,s,r,a,o){let l=fe(a,o),c=Array.from({length:6},()=>.8+t()*.4),h=mn(n);i.limb([e,Ft(e,h,s*.5),Ft(e,h,s)],f=>r*(f>.95?0:f>.7?1.05:.72+f*.4),(f,u)=>_e(l(f),c[Math.round(u/ge*6+6)%6]),{sides:6,steps:4,flat:!0})}function sd(i,t,e,n,s,r,a,o){let l=5+Math.floor(e()*3);for(let c=0;c<l;c++){let h=e()*ge,f=c?.22+e()*.5:.05,u=(c?.7+e()*1.7:2.6+e()*1.2)*a,[d,p]=o[c%o.length];nm(c===1?t:i,e,Ft([n,s-.2*a,r],Ie(h,c?.42*a:0)),[Math.cos(h)*f,1,Math.sin(h)*f],u,(.16+u*.075)*(c?1:1.1),d,p)}for(let c=0;c<7;c++){let h=e()*ge,f=(.7+e()*.7)*a;nm(i,e,Ft([n,s-.05,r],Ie(h,f)),[Math.cos(h)*.7,1,Math.sin(h)*.7],(.2+e()*.35)*a,.07*a,...o[c%o.length])}}function YM(i,t,e,n,s,r,a,o){let l=(2.9+n()*1.1)*o,c=n()*ge,h=fe(...so(n,[["#5b2a9c","#c45cf0","#ffc6f4"],["#8a2a7c","#ff6fb8","#ffd9c8"],["#2f49a8","#6fa8ff","#d8f0ff"]])),f=[s+Math.cos(c)*.3*o,r+l,a+Math.sin(c)*.3*o];am(i,n,[[s,r-.25*o,a],[s-Math.cos(c)*.35*o,r+l*.4,a-Math.sin(c)*.35*o],[s+Math.cos(c)*.15*o,r+l*.72,a+Math.sin(c)*.15*o],f],o,.24,"#5c3a86","#9468b2"),i.ball(Ft(f,[0,.12*o,0]),[1.05*o,.5*o,1.05*o],h(.05),h(.45),{rough:.12,around:9,up:5}),e.puff(ze.broad,Ft(f,[0,.15*o,0]),[1.35*o,.62*o,1.35*o],34,.95*o,h,{sway:.7});for(let u=0;u<9;u++){let d=c+u/9*ge+n()*.3,p=Ie(d,1),_=(1.15+n()*.55)*o,m=Ft(f,[p[0]*_,-.1*o,p[2]*_]),g=(1.2+n()*1.2)*o;i.limb([Ft(f,[0,-.3*o,0]),Ft(f,[p[0]*_*.55,.3*o,p[2]*_*.55]),m],v=>o*.07*(1-v*.7),Oc("#4a2a6a"),{sides:4,steps:3});for(let v=0;v<2;v++){let M=Ft(m,[(n()-.5)*.5*o,.1*o,(n()-.5)*.5*o]),y=n()*ge;e.strip(ze.strand,[M,Ft(M,[p[0]*.14*o,-g*.5,p[2]*.14*o]),Ft(M,[p[0]*.05*o,-g,p[2]*.05*o])],[Math.cos(y),0,Math.sin(y)],.7*o,h(.3),h(.95),{steps:3,sway:1.4,light:[p[0],.6,p[2]],turned:!0})}if(u%2){let v=Ft(m,[0,-.35*o,0]);t.ball(v,.13*o,_e(Nt("#ffb45e"),1.5),_e(Nt("#fff0b8"),1.5),{around:7,up:5}),i.limb([m,v],()=>.012*o,Oc("#2a1540"),{sides:3,steps:1})}}}function $M(i,t,e,n,s,r,a){let o=(3.4+e()*2.4)*a,l=(e()-.5)*.25*a,c=7,h=Nt("#3a7f93"),f=Nt("#a5cfdd");i.limb([[n,s-.2,r],[n+l,s+o,r]],u=>a*(.17*(1-u)+.12*Math.exp(-u*14)),fe("#6a6088","#8f82a2"),{sides:6,steps:4}),i.sheet(9,3,(u,d)=>{let p=u*ge,_=(1-d)*.8*a*(1+.12*Math.cos(p*4));return[n+l*d+Math.cos(p)*_,s+o*(.24+d*.7),r+Math.sin(p)*_]},(u,d)=>Fe(h,f,d*.7),{closed:!0});for(let u=0;u<c;u++){let d=u/c,p=(1.5*(1-d)+.32)*a,_=[n+l*d,s+o*(.24+d*.7),r],m=Math.max(5,11-u);for(let g=0;g<m;g++){let v=g/m*ge+u*.7+e()*.2,M=Ie(v,1),y=.74+d*.26,T=[y*.8,y*.86,y*.95];t.strip(ze.pine,[Ft(_,[0,.16*a,0]),Ft(_,[M[0]*p*.55,.03*a,M[2]*p*.55]),Ft(_,[M[0]*p,-.3*p,M[2]*p])],[-M[2],0,M[0]],(.92-d*.3)*a,T,[1,1,1],{steps:2,sway:.45,light:[M[0]*.6,1,M[2]*.6]})}}for(let u of[0,1.57])t.card(ze.pine,[n+l,s+o*.9,r],Ie(u,1),.7*a,.95*a,[.9,.95,1],[1,1,1],{up:[0,1,0],sway:.4,light:[0,1,0]})}var ZM=[["#d43d5c","#ff8a7d","#ffe0c8"],["#e06a2c","#ffb052","#fff0b0"],["#7a3fb8","#d082f0","#ffd6f6"],["#d8407e","#ff8fb8","#ffe6ee"],["#1f8fa8","#6fe0d8","#e6fff4"]];function JM(i,t,e,n,s,r,a,o,l){let c=n(),h=fe(...so(n,ZM));if(c<.42){let f=(u,d,p,_,m,g)=>{let v=mn(d),M=Ft(u,v,p),y=Ft(Ft(u,v,p*.5),[(n()-.5)*.2*p,0,(n()-.5)*.2*p]);if(i.limb([u,y,M],x=>_*(1-x*.28),x=>h(g+x*.3),{sides:l?4:6,steps:l?1:2}),!m)return void i.ball(M,_*.92,h(g+.3),h(1),{around:l?4:6,up:l?2:3});let T=2+(n()<.45?1:0),S=n()*ge;for(let x=0;x<T;x++)f(M,Ft(v,Ie(S+x/T*ge,.62),1),p*(.68+n()*.2),_*.72,m-1,g+.3)};for(let u=0;u<4;u++){let d=u*1.57+n();f(Ft([s,r-.1,a],Ie(d,.16*o)),[Math.cos(d)*.55,1,Math.sin(d)*.55],(.75+n()*.5)*o,.17*o,2,0)}}else if(c<.68){let f=n()*ge;for(let u=0;u<3;u++){let d=f+(u-1)*.65,p=(2.2+n()*1.3)*o;e.card(ze.fan,Ft([s,r-.08,a],Ie(f,(u-1)*.4*o)),Ie(d,1),p*1.1,p,h(.1),h(.85),{up:[0,1,0],sway:1.2,base:0,foot:!0,light:[Math.cos(d)*.3,.8,Math.sin(d)*.3+.5]})}}else if(c<.86){i.limb([[s,r-.1,a],[s,r+.75*o,a]],f=>o*(.6-.16*Math.sin(f*3.1)+.05),f=>h(f*.6),{sides:12,steps:4});for(let f=0;f<22;f++){let u=f*2.4,d=.12+.4*Math.sqrt(f/22),p=Ie(u,1),_=Ft([s,r+.7*o,a],p,d*o),m=(.75+n()*.3)*o;(f%3?i:t).limb([_,Ft(_,[p[0]*d*.5*o,m*.6,p[2]*d*.5*o]),Ft(_,[p[0]*d*1.5*o,m,p[2]*d*1.5*o])],g=>o*.062*(1-g*.45),g=>g>.8?Nt("#ffffff"):Fe(Nt("#38c6b8"),Nt("#b8fff0"),g),{sides:5,steps:3})}}else for(let f=0;f<6;f++){let u=f*1.05+n()*.4,d=(.9+n()*1.7)*o,p=(.17+n()*.1)*o,_=Ft([s,r-.1,a],Ie(u,(f?.42:0)*o)),m=Ft(_,[Math.cos(u)*.14*d,d,Math.sin(u)*.14*d]);i.limb([_,Ft(Fe(_,m,.5),[0,0,.04]),m],g=>p*(.8+g*.35),g=>h(.05+g*.75),{sides:9,steps:4}),i.sheet(9,1,(g,v)=>Ft(m,[Math.cos(-g*ge)*p*1.15*v,-.02*o*(1-v),Math.sin(-g*ge)*p*1.15*v]),(g,v)=>Fe(_e(h(0),.45),h(.95),v**3),{closed:!0})}}function KM(i,t,e,n,s,r){let a=fe("#0f6f6a","#3fbf8a","#d6f59a");for(let o=0;o<4;o++){let l=Ft([e,n-.1,s],Ie(o*1.6,.25*r)),c=(2+t()*1.8)*r,h=t()*ge;i.strip(ze.frond,[l,Ft(l,[.25*r,c*.35,0]),Ft(l,[-.2*r,c*.7,.1]),Ft(l,[.15*r,c,0])],Ie(h,1),.6*r,a(.1),a(.9),{steps:5,sway:2.4,light:[Math.sin(h),.7,Math.cos(h)]})}}function im(i,t,e,n,s,r,a,[o,l,c]){let h=fe(l,c),f=e()*1.5,u=([p,_,m])=>[n+p*Math.cos(f)+m*Math.sin(f),_,r-p*Math.sin(f)+m*Math.cos(f)],d=s-.2;i.parts([[tt.box,"#7a5a66",{p:[n,d+.2*a,r],s:[2.5*a,.5*a,2.5*a],r:[0,f,0],top:"#c9a59a"}]]),d+=.42*a;for(let p=0;p<3;p++){let _=(.86-p*.2)*a,m=(.95-p*.12)*a;i.parts([[tt.box,o,{p:[n,d+m/2,r],s:[_*2,m,_*2],r:[0,f,0]}]]);for(let M=0;M<4;M++){let y=M*1.5708,T=[Math.sin(y),Math.cos(y)];for(let S of[-.42,.42])t.parts([[tt.box,"#ffb45e",{p:u([T[0]*_*1.005+T[1]*S*_,d+m*.52,T[1]*_*1.005-T[0]*S*_]),s:[.36*_,m*.46,.03],r:[0,y+f,0],top:"#ffe6a6",boost:1.05}]])}d+=m;let g=_*1.95,v=.62*a;i.sheet(16,4,(M,y)=>{let T=-M*ge+.785,S=1/Math.max(Math.abs(Math.cos(T)),Math.abs(Math.sin(T))),x=(.12*a+y*(g-.12*a))*(.5+.5*S)*.82;return u([Math.cos(T)*x,d+v*(1-y)**1.7+(y>.9?(S-1)*.42*a:0),Math.sin(T)*x])},(M,y)=>_e(h(1-y),Math.round(M*16)%2?.9:1.06),{closed:!0}),i.sheet(16,1,(M,y)=>{let T=M*ge+.785,S=1/Math.max(Math.abs(Math.cos(T)),Math.abs(Math.sin(T))),x=g*(.4+.6*y)*(.5+.5*S)*.82;return u([Math.cos(T)*x,d-.03+(y?(S-1)*.42*a:0),Math.sin(T)*x])},Oc("#5a3140"),{closed:!0}),d+=v*.42}i.limb([[n,d,r],[n,d+1.05*a,r]],p=>a*(p>.95?0:.05+.05*Math.abs(Math.sin(p*9))),Oc("#ffc65c"),{sides:7,steps:9})}function sm(i,t,e,n,s,r,a,o,l){let c=fe(...o),h=e()*ge,f=[];for(let m=0;m<5;m++){let g=Ft([n,s-.2,r],Ie(h+m/5*ge,1.35*a)),v=(m<2?2.7:.8+e()*1.6)*a;i.limb([g,Ft(g,[0,v,0])],(M,y)=>a*(.27+(M<.08||M>.92&&m<2?.1:0)-.02*Math.cos(y*10)),(M,y)=>_e(c(.2+M*.7),.88+.16*Math.cos(y*10)),{sides:10,steps:12}),i.ball(Ft(g,[0,v,0]),[.3*a,.08*a,.3*a],c(.6),c(1),{rough:.15,around:8,up:3}),f.push(Ft(g,[0,v,0]));for(let M=0;M<2;M++){let y=e()*ge,T=Ft(g,Ie(y,.3*a,v*(.7+e()*.3)));t.strip(ze.strand,[T,Ft(T,[Math.cos(y)*.08,-.5*a,Math.sin(y)*.08]),Ft(T,[Math.cos(y)*.02,-1.1*a,Math.sin(y)*.02])],[-Math.sin(y),0,Math.cos(y)],.5*a,l(.3),l(.8),{steps:2,sway:.5,light:[Math.cos(y),.5,Math.sin(y)],turned:!0})}}let[u,d]=f,p=[d[0]-u[0],0,d[2]-u[2]],_=Math.hypot(...p);i.parts([[tt.box,o[0],{p:[(u[0]+d[0])/2,u[1]+.2*a,(u[2]+d[2])/2],s:[_+.9*a,.36*a,.62*a],r:[0,-Math.atan2(p[2],p[0]),0],j:.05,top:o[1]}]])}var jM=[["#dc3672","#ff6f9c","#ffb0c6"],["#ea5c38","#ff9358","#ffcb80"],["#c54ca4","#f680c2","#ffbfe2"]],om=[["#168562","#37b56f","#c8f58e"],["#148a80","#3cc09a","#d2ffb8"]],lm=[["#4f93e0","#e8f8ff"],["#8fcaff","#ffffff"],["#5f86d8","#cfe9ff"]],QM=[["#5a34c8","#e0b8ff"],["#d43f98","#ffd0ec"],["#3f74e0","#c4ecff"]],rd=[(i,t,e,n,s,r,a,o,l)=>em(i,e,n,s,r,a,o,{far:l,cell:ze.blossom,tones:jM,bark:["#8a5555","#bd8672"]}),(i,t,e,n,s,r,a,o,l)=>{let c=n();c<.4?WM(i,e,n,s,r,a,o):c<.7?XM(i,t,n,s,r,a,o):em(i,e,n,s,r,a,o,{far:l,cell:ze.broad,tones:om,bark:["#5a7f6c","#9ab58c"],spread:1.15})},(i,t,e,n,s,r,a,o)=>{n()<.42?sd(i,t,n,s,r,a,o,QM):YM(i,t,e,n,s,r,a,o)},(i,t,e,n,s,r,a,o)=>{n()<.76?$M(i,e,n,s,r,a,o):sd(i,t,n,s,r,a,o,lm)},(i,t,e,n,s,r,a,o,l)=>{n()<.8?JM(i,t,e,n,s,r,a,o,l):KM(e,n,s,r,a,o*1.2)}],cm=[(i,t,e,n,s,r,a,o)=>im(i,t,n,s,r,a,o,["#ffe9cc","#c23f4a","#ff9a70"]),(i,t,e,n,s,r,a,o)=>sm(i,e,n,s,r,a,o,["#6fa596","#e2f5dc"],fe(...om[0])),(i,t,e,n,s,r,a,o)=>im(i,t,n,s,r,a,o,["#a98fd0","#3a2470","#9a62d8"]),(i,t,e,n,s,r,a,o)=>sd(i,t,n,s,r,a,o*1.7,lm),(i,t,e,n,s,r,a,o)=>sm(i,e,n,s,r,a,o,["#cf9a90","#ffeccc"],fe("#0f6f6a","#3fbf8a","#d6f59a"))],rm=[["#4f8f5c","#a3cf72","#f3f2a8"],["#0b6b50","#2fb573","#c9ff94"],["#4a2f86","#9a5ac0","#f0a6e0"],["#7f9fc8","#cfe0f4","#ffffff"],["#1f8a80","#64cfa0","#e8ffb4"]].map(i=>fe(...i)),t1=[["#ffffff","#ffe0ea"],["#ffd0e6","#fff6c8"],["#ffc4f4","#c8b8ff"],["#dff0ff","#ffffff"],["#ffd8b8","#ffc8dc"]];function ad(i,t,e,n,s,r,a,o,l,c=1){let h=()=>{let p=n()*ge,_=Math.sqrt(n())*a*.86;return[Math.cos(p)*_,Math.sin(p)*_*o]},f=([p,_])=>[s+p,l(p,_)-.03,r+_],u=rm[i],d=Math.round(a*(i===3?3.5:8)*c);for(let p=0;p<d;p++){let _=.55+n()*.5,m=n()*.25;t.card(ze.grass,f(h()),Ie(n()*ge,1),_*1.05,_,u(m),u(.62+m),{up:[0,1,0],foot:!0,base:0,sway:.5,light:[0,1,.2]})}if(i!==3)for(let p=0;p<Math.round(a*2*c);p++){let _=.5+n()*.35,m=Nt(so(n,t1[i]));t.card(ze.flower,f(h()),Ie(n()*ge,1),_,_,m,m,{up:[0,1,0],foot:!0,base:0,sway:.5,light:[0,1,.2]})}if(i===1)for(let p=0;p<Math.round(a*.6*c);p++)qM(t,n,...f(h()),.9+n()*.5,rm[1]);if(i===3)for(let p=0;p<Math.round(a*.9*c);p++){let _=.3+n()*.5;e.ball(f(h()),[_*1.5,_*.5,_*1.2],Nt("#b9cdea"),Nt("#ffffff"),{rough:.12,around:8,up:4})}}var In=40,Fr=6,Bc=[0,1,2,4],e1=720,Hn=[{name:"Apricot Terraces",top:"#2a7f9e",mid:"#ffc59a",low:"#ffdcb8",sun:"#fff1c4",cloud:"#fff3e6",cloudShade:"#f0a08e",light:"#ffe6bf",sky:"#f0e4e2",ground:"#dfa598",power:2.6,ambient:1.7,stars:0,sunY:.17,mote:"#ff9db4",moteFall:.5,road:["#f7e3c8","#efd3b8","#fbeed8"],base:"#b9737a",grass:"#7fb58a",grassTop:"#d6dc8c",rock:"#bd7480"},{name:"Jade Monsoon",top:"#06555f",mid:"#8fe0c0",low:"#d8f7da",sun:"#f4ffd8",cloud:"#e4fff0",cloudShade:"#4fae9f",light:"#f6ffdc",sky:"#d2f5e4",ground:"#6cb8a8",power:2.3,ambient:1.75,stars:0,sunY:.3,mote:"#e2ff9a",moteFall:-.3,road:["#cfe3cf","#bcd8c6","#dcefd8"],base:"#2f6d6b",grass:"#238a6b",grassTop:"#7fe08e",rock:"#42858a"},{name:"Plum Night",top:"#170d3a",mid:"#a8407f",low:"#ff8f86",sun:"#ffd9e6",cloud:"#c86a9f",cloudShade:"#3a1c5e",light:"#ffc6da",sky:"#a58cf0",ground:"#8a4c9c",power:1.7,ambient:1.65,stars:1,sunY:.24,mote:"#ffe58a",moteFall:-.12,road:["#b9a2cf","#a78fc2","#cbb5dc"],base:"#4d2c68",grass:"#5b3b8c",grassTop:"#b46bc4",rock:"#6a3f8e"},{name:"Frostlight Pass",top:"#2c62b4",mid:"#a9d4f7",low:"#dcebfb",sun:"#ffffff",cloud:"#f4faff",cloudShade:"#8fb0dc",light:"#fff4e6",sky:"#dcebff",ground:"#8fa4d4",power:2.1,ambient:1.95,stars:.4,sunY:.14,mote:"#ffffff",moteFall:1.2,road:["#d3deee","#c3d1e8","#e2eaf6"],base:"#6f88b8",grass:"#cfdff2",grassTop:"#eef6ff",rock:"#6b82b0"},{name:"Coral Shallows",top:"#0b4a8c",mid:"#3cc4d2",low:"#b4f0e0",sun:"#fff6cf",cloud:"#dcfff6",cloudShade:"#2a93ae",light:"#fff8e4",sky:"#e2f4ec",ground:"#86bcc4",power:2.3,ambient:1.75,stars:0,sunY:.4,mote:"#d6fbff",moteFall:-.9,road:["#efd6bd","#e4c3aa","#f6e4cf"],base:"#c06f86",grass:"#dba77f",grassTop:"#ffdfae",rock:"#bd6e88"}],Ln=Math.PI*2,gi=.86;function hm(i,t,e,n,s,r,a,o){let l=Hn[n],[c,h,f]=[e()*Ln,e()*Ln,e()*Ln],u=o*(1.15+e()*.4),d=.12+o*.045,p=x=>o*(1+.13*Math.sin(x*2+c)+.08*Math.sin(x*3+h)+.05*Math.sin(x*5+f)),_=(x,b)=>.09*Math.sin(x*1.7+c)*Math.sin(b*1.9+h),m=(x,b)=>{let C=Math.hypot(x,b/gi)/p(Math.atan2(b/gi,x));return r+.22+d*Math.max(0,1-C*C)+_(x,b)},[g,v,M,y,T]=[l.grass,l.grassTop,l.rock,l.base,l.road[1]].map(Nt);i.sheet(20,5,(x,b)=>{let C=-x*Ln,A=b>.99,I=A?1.035:b*1.17,F=p(C)*Math.min(I,1),U=Math.cos(C)*F*(A?1.03:1),O=Math.sin(C)*F*gi*(A?1.03:1);return[s+U,A?r-.16-.2*Math.abs(Math.sin(C*6.5+f))-o*.03:m(U,O)-(b>.8?.05:0),a+O]},(x,b)=>_e(Fe(v,g,Math.min(1,b*b*1.1)),b>.99?.78:.94+e()*.12),{closed:!0}),i.sheet(15,7,(x,b)=>{let C=-x*Ln,A=p(C)*.97*((1-b)**.72*(.8+.2*Math.cos(b*17+c))+.02)*(.9+e()*.2);return[s+Math.cos(C)*A+b*b*o*.12*Math.cos(h),r-.1-u*b*(.94+e()*.08),a+Math.sin(C)*A*gi]},(x,b)=>{let C=Math.sin(b*21+c+Math.sin(x*Ln*2+h)*.8);return _e(Fe(Fe(M,y,.5+.5*Math.sin(b*9+h)),T,C>.55?.34:0),(1.08-b*.42)*(.94+e()*.12))},{closed:!0,flat:!0});let S=fe(l.grass,l.grassTop);for(let x=0;x<Math.round(o*2.2);x++){let b=e()*Ln,C=p(b),A=[s+Math.cos(b)*C,r-.1,a+Math.sin(b)*C*gi],I=.7+e()*o*.32,F=[Math.cos(b),0,Math.sin(b)];t.strip(ze.strand,[A,[A[0]+F[0]*.04,A[1]-I*.5,A[2]+F[2]*.04],[A[0]-F[0]*.12,A[1]-I,A[2]-F[2]*.12]],[-F[2],0,F[0]],.55,_e(S(.1),.85),S(.7),{steps:2,sway:.5,light:[F[0],.6,F[2]],turned:!0})}return m}var um=[[-1,-1],[1,-1],[1,1],[-1,1]];function kc(i,t,e,n,s,r,a,o){let c=_e(a,.66),h=um.map(([p,_])=>[t+p*(s/2-.075),e+(o()-.5)*.014,n+_*(r/2-.075)]),f=um.map(([p,_])=>[t+p*s/2,e-.07,n+_*r/2]),u=i.pos.length,d=(...p)=>{for(let[_,m]of p)i.pos.push(..._),i.col.push(...m)};d([h[0],a],[h[2],a],[h[1],a],[h[0],a],[h[3],a],[h[2],a]);for(let p=0;p<4;p++){let _=(p+1)%4;d([h[p],a],[h[_],a],[f[p],c],[h[_],a],[f[_],c],[f[p],c])}i.flat(u)}function*dm(i,t){let e=Hn[i],n=yi(t*977+i*31+3),s=new pi(n),r=new pi(n),a=new pi(n),o=new Uc(n),l=e.road.map(Nt),c=fe(e.grass,e.grassTop);for(let m=0;m<3;m++)for(let g=0;g<In;){let v=(m-1)*2.4,M=Math.min(In-g,[2,2,4][Math.floor(n()*3)]),y=M===2&&n()<.45,T=()=>_e(l[Math.floor(n()*3)],.93+n()*.12),S=()=>-n()*.02;if(y){let x=.9+n()*.5;kc(s,v-1.14+x/2,S(),-g-1,x-.03,M-.05,T(),n),kc(s,v+1.14-(2.28-x)/2,S(),-g-1,2.25-x,M-.05,T(),n)}else kc(s,v,S(),-g-M/2,2.27,M-.05,T(),n);g+=M}let h=_e(Nt(e.base),1.25),f=[];for(let m of[-1,1]){f.push([tt.box,e.base,{p:[m*1.2,-.06,-In/2],s:[.12,.1,In],top:`#${[0,1,2].map(g=>Math.round(255*Math.min(1,h[g])**.4545).toString(16).padStart(2,"0")).join("")}`}]);for(let g=0;g<In;g+=4){n()<.93&&kc(s,m*3.92,.3+n()*.03,-g-2,.5,3.2,_e(l[2],.98),n),f.push([tt.box,e.road[0],{p:[m*3.92,.06,-g-2],s:[.4,.42,3.1],r:[0,(n()-.5)*.03,0],top:e.road[2]}]),f.push([tt.box,e.road[1],{p:[m*3.92,.2,-g],s:[.56,.72,.56],j:.03,top:e.road[2]}],[tt.cone4,e.base,{p:[m*3.92,.68,-g],s:[.44,.24,.44],r:[0,Math.PI/4,0],top:e.road[1]}]);for(let v=0;v<3;v++){let M=.3+n()*.3,y=n()*.3;o.card(i===0&&n()<.4?ze.flower:ze.grass,[m*(3.62+n()*.06),-.05,-g-n()*4],[n()-.5,0,1],M*1.2,M,c(y),c(.6+y),{up:[0,1,0],foot:!0,base:0,sway:.3,light:[-m*.3,1,0]})}if(n()<.6){let v=-g-n()*4,M=.9+n()*1.6,y=m*4.2;o.strip(ze.strand,[[y,.3,v],[y+m*.12,.3-M*.5,v],[y+m*.04,.3-M,v]],[0,0,1],.75,c(.2),c(.8),{steps:2,sway:.4,light:[m,.6,0],turned:!0})}}}s.parts([...f,[tt.box,e.base,{p:[0,-.42,-In/2],s:[8.1,.6,In]}]]),yield;let u=fe(e.rock,e.base,e.road[1]);for(let m=0;m<8;m++){let g=3.4+n()*3.6,v=(n()-.5)*3,M=-(m+.5)*(In/8),y=2.4+n()*.9,T=n()*Ln;s.sheet(10,5,(S,x)=>{let b=-S*Ln,C=y*((1-x)**.8*(.85+.15*Math.cos(x*15+T))+.02)*(.88+n()*.24);return[v+Math.cos(b)*C,-.62-g*x,M+Math.sin(b)*C*1.15]},(S,x)=>_e(u(.5-x*.5+(Math.sin(x*18+T)>.5?.25:0)),.92+n()*.14),{closed:!0,flat:!0})}let d=fe("#33203c","#6d4468");for(let m of[-10,-30])for(let g of[-1,1]){s.limb([[g*4.5,-.3,m],[g*4.5,1.2,m],[g*4.52,2.35,m],[g*4.36,2.72,m],[g*4.16,2.62,m]],M=>.055+.09*Math.exp(-M*9)+(Math.abs(M-.32)<.05?.03:0),M=>d(M),{sides:5,steps:10}),s.sheet(6,3,(M,y)=>{let T=-M*Ln,S=.03+.34*y**1.5;return[g*4.16+Math.cos(T)*S,2.6-.26*y**.7,m+Math.sin(T)*S]},(M,y)=>Fe(Nt("#ffb07e"),Nt("#c23f4a"),y),{closed:!0,flat:!0});let v=[[tt.disc,"#c23f4a",{p:[g*4.16,1.72,m],s:[.2,.07,.2],top:"#ff9a72"}],[tt.cone,"#c23f4a",{p:[g*4.16,1.6,m],s:[.09,.18,.09],r:[Math.PI,0,0]}]];for(let M=0;M<4;M++){let y=M*1.5708+.785,T=g*4.16+Math.cos(y)*.19,S=m+Math.sin(y)*.19;r.limb([[T,1.73,S],[T,2.35,S]],()=>.015,()=>d(.5),{sides:3,steps:1})}r.parts(v)}yield;let p=(m,g,v,M)=>[tt.ico0,e.rock,{p:[m,g,v],s:[M*1.2,M*.8,M],r:[0,n()*6,0],j:.3,top:e.road[1]}];for(let m of[-1,1]){for(let x=0;x<3;x++){let b=2.5+n()*2.5,C=m*(6.4+b*1.15+n()*4+x%2*5),A=-1.8+n()*1.8,I=-6-x*13-n()*5,F=hm(s,o,n,i,C,A,I,b);yield;let U=b>3.4?2:1,O=n()*Ln;for(let X=0;X<U;X++){let z=Math.cos(O+X*Math.PI)*b*.42*(U-1+n()*.4),K=Math.sin(O+X*Math.PI)*b*.34*(U-1+n()*.4);rd[i](s,a,o,n,C+z,F(z,K),I+K,.78+n()*.42)}yield,ad(i,o,r,n,C,I,b,gi,F);let G=[];for(let X=0;X<4;X++){let z=n()*Ln,K=b*(.45+n()*.4);G.push(p(C+Math.cos(z)*K,F(Math.cos(z)*K,Math.sin(z)*K*gi)+.02,I+Math.sin(z)*K*gi,.16+n()*.3))}r.parts(G),yield}let g=7+n()*6,v=m*(32+n()*22),M=-9+n()*15,y=-n()*In,T=hm(s,o,n,i,v,M,y,g),S=n()<.6;yield,S&&cm[i](s,a,o,n,v,T(0,0),y,1.25+n()*.5);for(let x=0;x<5;x++){let b=x/5*Ln+n(),C=g*(S?.68:.3+n()*.4),A=Math.cos(b)*C,I=Math.sin(b)*C*gi;rd[i](s,a,o,n,v+A,T(A,I),y+I,1.2+n()*.8,!0),yield}if(ad(i,o,r,n,v,y,g,gi,T,.6),i===1){let x=v-m*g*.92;a.sheet(6,8,(b,C)=>{let A=C*24;return[x-m*(.3+Math.sqrt(C)*2.2),M+.25-A-(C<.05?-.1:0),y+(b-.5)*(1.8+C*1.6)*m]},(b,C)=>_e(Fe(Nt("#bff5e6"),Nt("#ffffff"),Math.round(b*6)%2?.85:.15),.86-C*.12))}}if(yield,t%3===0){let g=[];for(let v of[-1,1])for(let M=0;M<9;M++)g.push([tt.box,M%2?e.road[0]:e.road[1],{p:[v*(6.2+(n()-.5)*.06),-3.4+M*1.22,-20],s:[1.7-M*.045,1.16,1.9-M*.05],j:.05,top:e.road[2]}]);for(let v=0;v<13;v++){let M=v/12*Math.PI;g.push([tt.box,v%2?e.road[1]:e.road[0],{p:[Math.cos(M)*5.75,7.4+Math.sin(M)*3.1,-20],s:[1.5,v===6?1.35:1.02,1.75],r:[0,0,M-Math.PI/2],j:.05,top:e.road[2]}])}for(let v=0;v<10;v++)g.push([tt.box,e.road[v%3],{p:[-7.2+v*1.6,11.35+(n()-.5)*.05,-20],s:[1.55,.72,2.2],j:.05,top:e.road[2]}]);for(let v=0;v<7;v++)n()<.8&&g.push([tt.box,e.base,{p:[-6.9+v*2.3,11.95,-20+.75],s:[.5,.5,.5],j:.05,top:e.road[1]}]);s.parts(g);for(let v=0;v<20;v++){let M=-7+v*.74,y=.9+n()*2.1;o.strip(ze.strand,[[M,11.6,-20+1.13],[M,11.6-y*.5,-20+1.2],[M,11.6-y,-20+1.13]],[1,0,0],.95,c(.15),c(.85),{steps:3,sway:.7,light:[0,.6,1],turned:!0})}for(let v=0;v<16;v++)o.card(ze.grass,[-7+v*.93,11.65,-20+(n()-.5)*1.6],[0,0,1],.8,.7,c(.2),c(.9),{up:[0,1,0],foot:!0,base:0,sway:.5,light:[0,1,0]})}yield;let _=s.mesh(r);return yield,{solid:_,glow:a.mesh(),leaf:o.mesh()}}var fm=`
  uniform sampler2D uNoise;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { return texture2D(uNoise, p * 0.125).g; }
  float fbm(vec2 p) { return texture2D(uNoise, p * 0.125).r; }`,zc=new he,n1=new It;function i1(){let i=this.geometry;i.setDrawRange(0,Math.ceil(i.index.count*this.userData.part/6)*6)}function s1(){let i=this.geometry;i.setDrawRange(0,this.userData.far?i.userData.main:i.userData.all)}var Hc=class{constructor(t){this.scene=t,this.mix={};for(let a of["top","mid","low","sun","cloud","cloudShade","light","sky","ground","mote"])this.mix[a]=new It(Hn[0][a]);for(let a of["power","ambient","stars","sunY","moteFall"])this.mix[a]=Hn[0][a];t.fog=new ma(this.mix.low,55,205),this.hemi=new Us(this.mix.sky,this.mix.ground,1.5),this.sun=new Os(this.mix.light,2.4),this.sun.position.set(-9,17,9),this.sun.target.position.set(0,0,-14),this.sun.castShadow=!0,this.sun.shadow.mapSize.set(1536,1536),Object.assign(this.sun.shadow.camera,{left:-16,right:16,top:34,bottom:-18,near:1,far:70}),this.sun.shadow.bias=-8e-4,this.sun.shadow.normalBias=.03,t.add(this.hemi,this.sun,this.sun.target);let e=this.mix;this.skyUniforms={uNoise:{value:ed},uTime:Mn,uTop:{value:e.top},uMid:{value:e.mid},uLow:{value:e.low},uSun:{value:e.sun},uCloud:{value:e.cloud},uShade:{value:e.cloudShade},uStars:{value:0},uSunY:{value:.17},uBend:mi};let n=new ce(new Ns(500,32,20),new Ue({side:je,depthWrite:!1,uniforms:this.skyUniforms,vertexShader:"varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",fragmentShader:`
        varying vec3 vDir; uniform vec3 uTop, uMid, uLow, uSun, uCloud, uShade; uniform float uTime, uStars, uSunY; uniform vec2 uBend;
        ${fm}
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 c = mix(uLow, uMid, smoothstep(-0.02, 0.16, h));
          c = mix(c, uTop, smoothstep(0.1, 0.62, h));
          // hills far away, one range behind the other
          if (h < 0.3) {
            float way = atan(d.x, -d.z) - uBend.x * 160.0;
            for (int i = 0; i < 2; i++) {
              float k = float(i), n = texture2D(uNoise, vec2(way * (0.34 + k * 0.22) + k * 0.37, 0.21 + k * 0.4)).r, top = 0.02 + (0.26 - k * 0.12) * n * n * 1.7;
              c = mix(c, mix(uLow, mix(uMid, uShade, 0.55), (0.3 + k * 0.2) * smoothstep(-0.01, top + 0.05, h)), smoothstep(top + 0.004, top - 0.004, h));
            }
          }
          vec3 sd = normalize(vec3(0.26 - uBend.x * 160.0, uSunY, -1.0));
          float a = acos(clamp(dot(d, sd), -1.0, 1.0));
          c += uSun * (0.5 * exp(-a * 5.5) + 0.35 * exp(-a * 18.0));
          float disc = smoothstep(0.093, 0.088, a);
          float bands = uStars > 0.5 ? 1.0 - 0.16 * smoothstep(0.45, 0.62, noise(d.xy * 26.0)) : 1.0;
          c = mix(c, uSun * 1.35 * bands, disc);
          vec2 p = d.xz / (h + 0.16);
          float w = fbm(p * vec2(0.8, 1.7) + vec2(uTime * 0.012, 0.0));
          float cl = smoothstep(0.5, 0.78, w) * smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.55, 0.95, h));
          vec3 cc = mix(uShade, uCloud, smoothstep(0.5, 0.86, fbm(p * vec2(0.8, 1.7) + vec2(uTime * 0.012, 0.09))));
          c = mix(c, cc, cl * 0.78 * (1.0 - disc * 0.5));
          if (uStars > 0.01) {
            vec2 g = vec2(atan(d.x, -d.z) * 46.0, h * 60.0), id = floor(g);
            float n = hash(id);
            float s = smoothstep(0.12, 0.0, length(fract(g) - 0.5 - (vec2(hash(id + 3.0), hash(id + 7.0)) - 0.5) * 0.7)) * step(0.86, n);
            c += s * uStars * smoothstep(0.12, 0.4, h) * (0.6 + 0.6 * sin(uTime * 2.0 + n * 90.0)) * (1.0 - cl);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}));n.frustumCulled=!1,n.renderOrder=20,t.add(n),this.seaUniforms={...this.skyUniforms,uS:{value:0}};let s=new ce(new Di(900,460,60,60).rotateX(-Math.PI/2).translate(0,-21,-200),new Ue({uniforms:this.seaUniforms,vertexShader:`varying vec3 vW; ${os} void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * bendWorld(w); }`,fragmentShader:`
        varying vec3 vW; uniform vec3 uLow, uCloud, uShade, uMid; uniform float uTime, uS;
        ${fm}
        void main() {
          vec2 p = vec2(vW.x, vW.z - uS * 0.6) * 0.032;
          float n = fbm(p + fbm(p * 0.7 + uTime * 0.02) * 1.4);
          vec3 c = mix(uShade, mix(uMid, uCloud, 0.6), smoothstep(0.28, 0.72, n));
          c = mix(c, uLow, smoothstep(40.0, 190.0, length(vW.xz)));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}));s.frustumCulled=!1,s.renderOrder=10,t.add(s),this.bank=Hn.map(()=>[]),this.ready=!1,this.lush=1,this.chunks=Array.from({length:Fr},()=>{let a=new ce(this.piece(0,0).solid,Ws),o=new ce(this.piece(0,0).solid,tn),l=new ce(this.piece(0,0).leaf,Nr);return a.receiveShadow=!0,a.castShadow=!0,a.frustumCulled=o.frustumCulled=l.frustumCulled=!1,a.onBeforeRender=a.onBeforeShadow=s1,l.onBeforeRender=i1,t.add(a,o,l),{a,b:o,l,index:null}});let r=Fr*In/10;this.flames=new Ci(gn([[tt.ball,"#ff9a3d",{s:[.17,.24,.17],top:"#fff2b0",boost:1.9}]]),tn,r),this.pools=new Ci(r1(),tm,r);for(let a of[this.flames,this.pools])a.frustumCulled=!1,a.instanceMatrix.setUsage(Ka),t.add(a);this.motes=this.buildMotes(),t.add(this.motes),this.landIndex=0}buildMotes(){let e=new Float32Array(780),n=new Float32Array(260);for(let a=0;a<260;a++)e.set([Math.random()*44,Math.random()*16,Math.random()*70],a*3),n[a]=Math.random();let s=new Ee;s.setAttribute("position",new Ae(e,3)),s.setAttribute("k",new Ae(n,1)),this.moteUniforms={uTime:Mn,uS:{value:0},uFall:{value:0},uColour:{value:this.mix.mote},uScale:{value:900},uBend:mi};let r=new Pi(s,new Ue({transparent:!0,depthWrite:!1,uniforms:this.moteUniforms,vertexShader:`
        attribute float k; varying float vA; uniform float uTime, uS, uFall, uScale; ${os}
        void main() {
          vec3 p = position;
          p.x = mod(p.x + sin(uTime * 0.7 + k * 40.0) * 1.2, 44.0) - 22.0;
          p.y = mod(p.y - uFall, 16.0) - 2.0;
          p.z = mod(p.z + uS, 70.0) - 64.0;
          vec4 mv = viewMatrix * bendWorld(vec4(p, 1.0));
          vA = (0.55 + 0.45 * sin(uTime * 2.0 + k * 60.0)) * smoothstep(-64.0, -45.0, p.z) * smoothstep(-1.5, -5.0, mv.z);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uScale * (0.05 + 0.08 * k) / max(1.0, -mv.z);
        }`,fragmentShader:`varying float vA; uniform vec3 uColour; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColour * 1.25, smoothstep(0.5, 0.2, d) * vA * 0.85);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));return r.frustumCulled=!1,r}piece(t,e){let{bank:n}=this;if(!n[t][e]?.solid){let s=n[t][e]??dm(t,Bc[e]),r;do r=s.next();while(!r.done);n[t][e]=r.value}return n[t][e]}prepare(t,e=0){let n=performance.now()+t;for(let s=0;s<Hn.length;s++)for(let r=0;r<Bc.length;r++){let a=(e+s)%Hn.length;if(this.bank[a][r]?.solid)continue;let o=this.bank[a][r]??=dm(a,Bc[r]);do{let l=o.next();if(l.done){this.bank[a][r]=l.value;break}}while(performance.now()<n);if(performance.now()>=n)return!0}return!1}landAt(t){return Math.floor(Math.max(0,t)/e1)%Hn.length}update(t,e,n,s){this.ready||(this.ready=!this.prepare(s?5:2,this.landAt(t)));let r=Math.floor((t-14)/In);for(let h=0;h<Fr;h++){let f=r+h,u=this.chunks[(f%Fr+Fr)%Fr];if(u.index!==f){u.index=f;let d=this.piece(this.landAt(f*In),((f*7+5)%11+11)%11%Bc.length);u.a.geometry=d.solid,u.b.visible=!!d.glow,d.glow&&(u.b.geometry=d.glow),u.l.geometry=d.leaf}u.a.position.z=u.b.position.z=u.l.position.z=t-f*In,u.a.castShadow=h<2}for(let{a:h,l:f}of this.chunks){let u=-f.position.z;f.userData.part=this.lush*(u<50?1:u<90?.7:.45),h.userData.far=u>100*this.lush}let a=Math.floor((t-14)/20)*20+10;for(let h=0;h<this.flames.count;h++){let f=a+Math.floor(h/2)*20,u=(h%2?1:-1)*4.16,d=zn.clamp((t+26-f)/9,0,1),p=d*(1+Math.sin(d*Math.PI)*.7)*(1+Math.sin(Mn.value*11+h*2)*.07*d);zc.makeScale(p+1e-4,p+1e-4,p+1e-4).setPosition(u,2.04,t-f),this.flames.setMatrixAt(h,zc),n&&d>0&&n.add(u,2.04,t-f,.62*p,.27*p,.07*p,2.6),zc.makeScale(p+1e-4,1,p+1e-4).setPosition(u*.86,.035,t-f),this.pools.setMatrixAt(h,zc)}this.flames.instanceMatrix.needsUpdate=this.pools.instanceMatrix.needsUpdate=!0;let o=Hn[this.landAt(t+30)],l=1-Math.exp(-e*.9);for(let h in this.mix)this.mix[h].isColor?this.mix[h].lerp(n1.set(o[h]),l):this.mix[h]+=(o[h]-this.mix[h])*l;let c=this.mix;this.scene.fog.color.copy(c.low),this.hemi.color.copy(c.sky),this.hemi.groundColor.copy(c.ground),this.hemi.intensity=c.ambient,this.sun.color.copy(c.light),this.sun.intensity=c.power,id.value.copy(c.light).multiplyScalar(.42),this.skyUniforms.uStars.value=c.stars,this.skyUniforms.uSunY.value=c.sunY,this.seaUniforms.uS.value=t,this.moteUniforms.uS.value=t,this.moteUniforms.uFall.value+=c.moteFall*e*2,mi.value.x=Math.sin(t/170)*85e-5+Math.sin(t/71)*3e-4,mi.value.y=85e-5+Math.sin(t/240)*35e-5}};function r1(){let i=new Li(1.9,20).rotateX(-Math.PI/2),t=new Float32Array(i.attributes.position.count*3);return t.set([.55,.24,.07]),i.setAttribute("color",new Ae(t,3)),i}var cd="#1a1030",gm="#3a2560",ei="#e9d9c4",ls="#b79f94",a1="#e8fff4",Or="#ff4d7d",xm="#4df0d0",qs=(i,t,e,n=1,s=.35,r=1.6)=>[-1,1].map(a=>[tt.ball,a1,{p:[i+a*.2*n,t,e],s:[.11*n,.15*n,.05],r:[0,0,a*s],boost:r}]),Gc=(i,t,e,n,s)=>[-1,1].map(r=>[tt.box,s,{p:[i+r*.13,t,e],s:[.34,.09,.04],r:[0,0,-r*n*.75],boost:1.7}]),xn=Math.PI*2,zi=fe(cd,"#2a1a4a",gm),_m=fe("#2c1038","#6b2468","#b0508c"),Dn=(i,t)=>{let e=yi(i),n=new pi(e),s=new pi(e);return t(n,s,e),{solid:n.mesh(),glow:s.mesh()}},od=(i,t,e,n,s,r)=>i.limb([[t,e,n],[t,e-s*.5,n+.02],[t,e-s,n]],a=>a>.99?0:r*(.95-a*.6+.55*Math.exp(-(((a-.84)/.12)**2))),a=>zi(.35+a*.3),{sides:7,steps:9}),pm=(i,t,e,n,s,r,a,o)=>{let l=t()*xn;i.sheet(18,5,(c,h)=>{let f=-c*xn,u=Math.sin(h*1.75)*(1+.09*Math.sin(f*4+l)*h+.05*Math.sin(f*7+l)*h);return[e+Math.cos(f)*r*u,n+Math.cos(h*1.75)*a,s+Math.sin(f)*o*u]},(c,h)=>zi(1-h*.8),{closed:!0})},mm=(i,t,e,n={})=>i.limb(t,s=>e*(1-s*.82),(s,r)=>_e(_m(.15+s*.85),.85+.25*Math.cos(r)),{sides:7,steps:12,...n}),o1=(i,t,e,n,s)=>{for(let r=1;r<=e;r++){let a=Ur(t,e+1)[r],o=s()*2.4+.3,l=[Math.cos(o),Math.sin(o),(s()-.5)*1.2],c=mn(l);i.limb([a,[a[0]+c[0]*n*2.6,a[1]+c[1]*n*2.6,a[2]+c[2]*n*2.6]],h=>n*.5*(1-h),h=>Fe(Nt("#5a2560"),Nt(Or),h),{sides:5,steps:1})}},ld=(i,t)=>i.parts(t.map(([e,n,s,r=0,a="#fff1dc"])=>[tt.soft,e,{p:n,s,r:[0,r,0],top:a}])),vm={bramble:()=>Dn(5,(i,t,e)=>{for(let n=0;n<7;n++){let s=-1.02+n*.3,r=.62+e()*.34,a=(e()-.5)*.5,o=.42+e()*.12,l=[[s-o,-.08,a],[s-o*.75,r*.72,a+.1],[s+(e()-.5)*.2,r,a+(e()-.5)*.3],[s+o*.8,r*.66,a-.1],[s+o,-.08,a]];if(i.limb(l,c=>.062+.02*Math.sin(c*Math.PI),(c,h)=>_e(_m(.2+.6*Math.sin(c*Math.PI)),.85+.2*Math.cos(h*2)),{sides:7,steps:10}),o1(i,l,6,.075,e),n%2)for(let c=0;c<5;c++){let h=c/5*xn;t.parts([[tt.ball,c%2?"#ff6f98":Or,{p:[s+Math.cos(h)*.09,r+.09,a+.1+Math.sin(h)*.09],s:[.085,.035,.055],r:[0,-h,.5],boost:1.6}]])}n%2&&t.ball([s,r+.12,a+.1],.05,[2,1.5,.6],[2.2,1.9,1],{around:6,up:4})}t.parts(Gc(0,.42,.5,1,xm))}),ink:()=>Dn(9,(i,t,e)=>{for(let[n,s,r,a]of[[0,0,1.05,1.45],[-.35,.9,.7,.75],[.4,-.95,.68,.7],[.5,.7,.5,.6]]){let o=e()*xn,l=h=>1+.07*Math.sin(h*3+o)+.04*Math.sin(h*5-o),c=(h,f,u=0)=>(d,p)=>{let _=-d*xn,m=p*l(_);return[n+Math.cos(_)*(r+h)*m,f+u*(1-p*p),s+Math.sin(_)*(a+h)*m]};t.sheet(24,1,c(.075,.014),()=>_e(Nt("#a75cff"),1.15),{closed:!0}),i.sheet(24,3,c(0,.022,.05),(h,f)=>zi(.55-f*.55),{closed:!0})}for(let[n,s,r]of[[-.35,.3,.3],[.45,-.6,.21],[.55,.75,.12],[-.62,-.7,.14],[.1,1.15,.09]])i.ball([n,.05,s],[r,r*.72,r],zi(.1),zi(1),{around:10,up:6});t.parts([...qs(-.35,.18,.55,.55,-.2),...qs(.45,.13,-.42,.4,.2)])}),beam:()=>Dn(12,(i,t,e)=>{let n=fe("#7d3a3a","#c9604e","#ef9a74");for(let s of[-1,1])i.limb([[s*1.12,0,0],[s*1.1,1.6,0],[s*1.06,3.1,0]],r=>.15-r*.02+(r<.05?.09:0)+(Math.abs(r-.36)<.03?.035:0),r=>Math.abs(r-.36)<.05?Nt("#ffc65c"):n(r),{sides:10,steps:16}),ld(i,[[ls,[s*1.12,.1,0],[.5,.26,.5],.1*s]]);for(let s=0;s<5;s++)i.parts([[tt.soft,s%2?ei:"#dcc8b2",{p:[-.96+s*.48,1.84+(e()-.5)*.05,0],s:[.465,1.16,.3],top:"#fff1dc"}]]);i.parts([[tt.soft,"#a34a44",{p:[0,2.38,0],s:[2.62,.2,.44],top:"#e07a5c"}],[tt.soft,"#a34a44",{p:[0,1.32,0],s:[2.5,.13,.4],top:"#e07a5c"}]]),i.sheet(16,12,(s,r)=>{let a=s*xn,o=(r-.5)*2.72,l=Math.sqrt(Math.max(0,1-Math.abs(r*2-1)**5))*(1+.07*Math.sin(r*17)+.04*Math.sin(a*3));return[o,2.9+Math.sin(a)*.52*l,Math.cos(a)*.36*l]},s=>zi(.5+.5*Math.sin(s*xn)),{closed:!0});for(let s=0;s<9;s++)od(i,-1.14+s*.285+(e()-.5)*.08,2.66,.2+e()*.08,.3+e()*.55,.085+e()*.03);t.parts([...qs(0,2.95,.34,1.25,.4),...Gc(-.62,1.8,.17,-1,Or),...Gc(0,1.8,.17,-1,Or),...Gc(.62,1.8,.17,-1,Or)])}),totem:()=>Dn(21,(i,t,e)=>{ld(i,[[ls,[0,.14,0],[2.02,.32,1.62],.02,ei],[ei,[0,.72,0],[1.92,.92,1.46],-.05],[ls,[0,1.24,0],[2.04,.18,1.6],.03,ei],["#f0e0ca",[0,1.76,0],[1.82,.94,1.38],.03],[ls,[0,2.28,0],[2.02,.18,1.58],-.03,ei],[ei,[0,2.7,0],[1.9,.74,1.46],.05],[ei,[0,1.58,.72],[.26,.42,.24]],[ls,[-.46,2.06,.7],[.62,.16,.2]],[ls,[.46,2.06,.7],[.62,.16,.2]],[ei,[-1.02,1.7,0],[.22,.66,.5]],[ei,[1.02,1.7,0],[.22,.66,.5]]]),i.parts([[tt.soft,cd,{p:[0,.74,.7],s:[1.02,.42,.12]}]]);for(let n=0;n<5;n++)i.parts([[tt.soft,"#fff1dc",{p:[-.36+n*.18,.88-n%2*.29,.76],s:[.14,.18,.09]}]]);for(let n of[-1,1])i.limb([[n*.72,.9,.735],[n*.86,.72,.735],[n*.72,.52,.735],[n*.62,.7,.735]],()=>.022,()=>Nt("#c8705a"),{sides:5,steps:8});pm(i,e,0,3,0,1.08,.4,.84);for(let n=0;n<8;n++)od(i,-.94+n*.27,3,.74-Math.abs(n-3.5)*.02,.35+e()*.62,.09+e()*.04);t.parts(qs(0,1.78,.74,1.7,.45))}),totem1:()=>Dn(27,(i,t,e)=>{let n=fe("#b8745c","#e9c9a8","#fff1dc"),s=[[.62,0],[.74,.06],[.6,.24],[.78,.5],[1,.95],[1.04,1.35],[.9,1.85],[.62,2.2],[.52,2.38],[.6,2.54],[.78,2.62],[.74,2.7]],r=Ur(s.map(([a,o])=>[a,o,0]),30);i.sheet(26,30,(a,o)=>{let[l,c]=r[Math.round(o*30)],h=-a*xn;return[Math.cos(h)*l,c,Math.sin(h)*l*.86]},(a,o,[,l])=>{let c=Math.abs(a*13%1-.5)*.34;return l>.86&&l<.98||l>1.88&&l<1.99?Nt("#c0503f"):l>.5&&l<.56+c?Nt("#3f6f86"):n(.35+l*.25)},{closed:!0});for(let a of[-1,1])i.limb([[a*.86,1.32,0],[a*1.24,1.6,0],[a*1.16,2.18,0],[a*.72,2.34,0]],()=>.085,o=>Fe(Nt("#a8432f"),Nt("#ff9a72"),o),{sides:8,steps:10});pm(i,e,0,2.72,0,.74,.34,.64);for(let a=0;a<7;a++){let o=.45+a/6*2.25;od(i,Math.cos(o)*.76,2.72,Math.sin(o)*.66,.35+e()*.85,.08+e()*.04)}t.parts(qs(0,1.42,.92,1.5,.4))}),totem2:()=>Dn(29,(i,t,e)=>{ld(i,[[ls,[0,.15,0],[1.98,.32,1.62],0,ei],[ei,[0,.38,0],[1.76,.2,1.5]]]),i.limb([[0,.4,0],[.03,1.5,0],[0,2.66,0]],(n,s)=>(.8-n*.06)*(1-.045*Math.cos(s*14))*(n>.31&&n<.35||n>.66&&n<.7?.95:1),(n,s)=>_e(Fe(Nt("#d9c4ae"),Nt("#fff1dc"),n),.9+.12*Math.cos(s*14+Math.PI)),{sides:42,steps:24}),i.sheet(16,4,(n,s)=>{let r=-n*xn;return[Math.cos(r)*.76*s,2.64+(1-s)*.34+.2*Math.sin(r*2+1)*Math.sin(s*Math.PI)+(e()-.5)*.1*(1-s),Math.sin(r)*.76*s]},(n,s)=>Fe(Nt("#fff1dc"),Nt(ls),s*.7),{closed:!0,flat:!0});for(let[n,s,r]of[[2.2,.35,1],[.8,.5,-1],[1.7,2.1,1]])mm(i,Array.from({length:9},(a,o)=>{let l=o/8,c=n+r*l*4.2,h=.9+.05*Math.sin(l*9);return[Math.cos(c)*h,s+l*(s>1?.7:1.7),Math.sin(c)*h]}),.13,{steps:26});for(let n of[-1,1])mm(i,[[n*.4,1.4,.8],[n*.95,1.15,1],[n*1.12,1.55,.9],[n*.9,1.8,.86],[n*.82,1.6,.92]],.11);i.ball([0,1.5,.66],[.62,.56,.42],zi(0),zi(1),{around:16,up:10,rough:.02}),t.parts(qs(0,1.54,1.07,1.5,.15));for(let[n,s]of[[-.62,.72],[.64,1.02],[-.56,2.28],[.52,2.4]])t.parts([[tt.ball,Or,{p:[n,s,.72],s:.08,boost:1.7}]])}),wisp:()=>Dn(33,(i,t,e)=>{i.sheet(28,9,(n,s)=>{let r=-n*xn,a=Math.sin(s*1.95),o=s>.8?1+.07*Math.sin(r*9):1;return[Math.cos(r)*.86*a*o,1.12+Math.cos(s*1.95)*.86,Math.sin(r)*.76*a*o]},(n,s)=>Fe(Nt("#8a5ad8"),Nt(cd),Math.min(1,s*1.25)),{closed:!0}),i.sheet(20,2,(n,s)=>{let r=n*xn,a=.78*s;return[Math.cos(r)*a,.86+.14*(1-s),Math.sin(r)*a*.88]},()=>zi(.2),{closed:!0});for(let n=0;n<9;n++){let s=n/9*xn,r=.55,a=Math.cos(s),o=Math.sin(s),l=e()*xn;i.limb([[a*r,.9,o*r*.88],[a*r+Math.cos(l)*.1,.6,o*r+Math.sin(l)*.1],[a*r*1.15,.35,o*r],[a*r-Math.cos(l)*.12,.05,o*r-Math.sin(l)*.12]],c=>.085*(1-c*.8),c=>Fe(Nt(gm),Nt("#a75cff"),c),{sides:6,steps:8})}t.parts([...qs(0,1.32,.72,1.6,-.25),[tt.ring,"#a75cff",{p:[0,.83,0],s:[.8,.7,.45],r:[Math.PI/2,0,0],boost:1.6}]]);for(let n=0;n<5;n++){let s=n*1.3+.4;t.ball([Math.cos(s)*.5,1.68-n%2*.14,Math.sin(s)*.42],.045,[1.1,.6,1.9],[1.5,1.1,2.2],{around:6,up:4})}})},ym=4;function Mm(){let i=yi(41),t=[],e=[];t.push([tt.box,"#8a7f8c",{p:[0,.72,-2],s:[2.1,1.5,4],top:"#b9aeb6"}]);for(let n of[-.42,-3.58])t.push([tt.soft,"#cfc6ca",{p:[0,.72,n],s:[2.3,1.56,.7],top:"#f4eeee"}],[tt.soft,"#b9aeb6",{p:[0,.1,n],s:[2.4,.34,.84],top:"#e6dfe2"}]);for(let n of[-1,-3])t.push([tt.soft,"#d4cbd0",{p:[0,1.585,n],s:[2.38,.23,1.975],top:"#ffffff"}]);for(let n of[-1,1])t.push([tt.disc,"#5a4a62",{p:[n*1.05,.72,-2],s:[.46,.05,.46],r:[0,0,Math.PI/2]}],[tt.ring,"#f4eeee",{p:[n*1.06,.72,-2],s:[.48,.48,.7],r:[0,Math.PI/2,0]}]),e.push([tt.ball,"#ff9a3d",{p:[n*1.08,.68,-2],s:[.08,.2,.17],top:"#fff0a8",boost:1.5}],[tt.cone,"#ffb45a",{p:[n*1.08,.98,-2],s:[.06,.3,.12],top:"#fff0a8",boost:1.5}]),e.push([tt.box,"#ffcf7a",{p:[n*1.1,1.71,-2],s:[.07,.03,4],boost:1.25}]);return{solid:gn(t,i),glow:gn(e,i)}}function bm(){let i=[[tt.wedge,"#c9bfc4",{p:[0,.85,-3],s:[2.34,1.7,6],top:"#ffffff"}]],t=[],e=Math.atan(1.7/6);for(let n of[.24,.5,.76])for(let s of[-1,1])t.push([tt.box,xm,{p:[s*.36,1.7*n+.03,-6*n],s:[.92,.05,.2],r:[e,s*-.62,0],boost:1.5}]);for(let n of[-1,1])t.push([tt.box,"#ffcf7a",{p:[n*1.13,.865,-3],s:[.07,.05,6.1],r:[e,0,0],boost:1.25}]);return{solid:gn(i),glow:gn(t)}}var hd=()=>Dn(47,(i,t)=>{let e=[0,.72],n=.62,s=-.62;for(let[r,a,o]of[[-1,"#f2453f","#ff9a8a"],[1,"#ff9d1c","#fff0a8"]])for(let l of[1,-1]){let c=fe(a,o);i.sheet(4,6,(h,f)=>{let u=e[1]+(s-e[1])*f,d=(f<.36?f/.36:(1-f)/.64)*n,p=r*d*(l*r>0?h:1-h);return[p,u,-.2*(Math.abs(p)/n)**1.5]},(h,f)=>c(1-f),{})}i.limb([[0,e[1]+.03,.01],[0,s-.03,.01]],()=>.022,()=>Nt("#fff6e6"),{sides:6,steps:1}),i.limb([[-n,.24,-.2],[0,.24,.02],[n,.24,-.2]],()=>.02,()=>Nt("#fff6e6"),{sides:6,steps:6});for(let r of[-1,1])for(let a of[1,-1])i.parts([[tt.ball,"#2b1636",{p:[r*.17,.32,a*.03-.03],s:[.055,.085,.03]}]]);i.limb([[0,s,0],[.12,s-.25,0],[-.1,s-.55,0],[.06,s-.9,0]],()=>.012,()=>Nt("#fff6e6"),{sides:4,steps:9});for(let[r,a,o]of[[.09,-.2,"#4df0d0"],[-.04,-.45,"#ffd34d"],[-.02,-.72,"#4df0d0"]])for(let l of[-1,1])t.parts([[tt.cone,o,{p:[r+l*.075,s+a,0],s:[.055,.14,.03],r:[0,0,l*1.57],boost:1.4}]])}),Vc=(i,[t,e,n],s,r,a=0)=>{let o=(l,c,h)=>{let f=fe(c,h);i.limb([[t,e,n+(1-l)*r*.8],[t-a*.3,e+s*.45*l,n+(1-l)*r*.8],[t+a,e+s*l,n+(1-l)*r*.4]],u=>r*l*(Math.sin(Math.min(1,u*1.9+.12)*1.57)*(1-u)**.72*1.35),u=>_e(f(u),1.5),{sides:10,steps:9})};o(1,"#ff4a1c","#ffb347"),o(.62,"#ffd45e","#fff6cf")},Sm={kite:hd,bloom:()=>Dn(51,(i,t)=>{let e=fe("#e8407c","#ff8fb4","#ffe6ee");for(let[n,s,r,a]of[[9,1.12,.05,0],[7,.8,.3,.3]])for(let o=0;o<n;o++){let l=a+o/n*xn,c=Math.cos(l),h=Math.sin(l);i.sheet(5,5,(f,u)=>{let d=Math.sin(u**.8*Math.PI*.92+.12)*.3*s,p=(.5-f)*2,_=.16+u*s;return[c*_-h*p*d,.09+Math.sin(u*2.2)*r+p*p*.09+u*u*r*.5,h*_+c*p*d]},(f,u)=>e(u*.9+.1-Math.abs(f-.5)*.25))}for(let n=0;n<12;n++){let s=n*2.4,r=.1+.17*Math.sqrt(n/12);t.ball([Math.cos(s)*r,.24+.05*(n%2),Math.sin(s)*r],.06,[1.7,1.1,.25],[1.9,1.7,.8],{around:6,up:4})}t.parts([[tt.ball,"#ffe27a",{p:[0,.13,0],s:[.32,.14,.32],boost:1.4}],[tt.ring,"#ffb0c8",{p:[0,.04,0],s:[1.24,1.24,.3],r:[Math.PI/2,0,0],boost:1.5}]])}),lodestone:()=>Dn(53,(i,t,e)=>{let n=fe("#a81f3c","#ff5f6d");i.limb([[-.3,.42,0],[-.31,.05,0],[-.24,-.26,0],[0,-.4,0],[.24,-.26,0],[.31,.05,0],[.3,.42,0]],s=>.13*(s<.001||s>.999?.86:1),s=>s<.17||s>.83?Nt("#eaf6ff"):n(.3+.5*Math.sin(s*3.1)),{sides:12,steps:26});for(let s of[-1,1])i.ball([s*.3,.42,0],[.112,.03,.112],Nt("#cfe0ee"),Nt("#ffffff"),{around:12,up:3});for(let s=0;s<3;s++)t.limb([[-.27,.5,0],[0,.6+s*.12,(s-1)*.08],[.27,.5,0]],r=>.02*Math.sin(r*Math.PI)+.006,()=>[.6,1.6,2],{sides:5,steps:8});t.parts([[tt.octa,"#59d8ff",{p:[0,.12,0],s:[.12,.2,.12],boost:1.7}]])}),twin:()=>Dn(55,(i,t)=>{for(let e of[-1,1])Vc(t,[e*.23,-.36,e*.05],.98+e*.08,.23,e*.1)}),bell:()=>Dn(57,(i,t)=>{let e=fe("#4fc4a8","#a8f2da","#f0fffa"),n=Ur([[.56,-.38,0],[.5,-.3,0],[.4,-.08,0],[.34,.16,0],[.22,.32,0],[0,.38,0]],18);i.sheet(22,18,(s,r)=>{let[a,o]=n[Math.round(r*18)],l=s*xn;return[Math.cos(l)*a,o,Math.sin(l)*a]},(s,r,[,a])=>a>-.24&&a<-.16?Nt("#ffd76a"):e(r),{closed:!0}),i.parts([[tt.ring,"#ffd76a",{p:[0,.48,0],s:[.11,.11,.3]}],[tt.ring,"#e8fff6",{p:[0,-.38,0],s:[.55,.55,.5],r:[Math.PI/2,0,0]}]]),t.parts([[tt.ball,"#fff3b0",{p:[0,-.46,0],s:.13,boost:1.8}]])}),kindling:()=>Dn(59,(i,t,e)=>{for(let n=0;n<4;n++){let s=n/4*Math.PI+.3,r=Math.cos(s)*.46,a=Math.sin(s)*.46,o=-.42+n*.035;i.limb([[-r,o-.06,-a],[r,o+.1,a]],(l,c)=>.095+.008*Math.cos(c*5),(l,c)=>_e(Fe(Nt("#6b3a26"),Nt("#b9774c"),.5+.5*Math.cos(c*3)),1),{sides:9,steps:1});for(let l of[-1,1])i.ball([l*r,o+(l>0?.1:-.06),l*a],[.09,.09,.09],Nt("#e8b98a"),Nt("#ffdcb0"),{around:8,up:4})}Vc(t,[0,-.36,0],1.02,.3,.06),Vc(t,[-.2,-.36,.08],.62,.17,-.1),Vc(t,[.21,-.36,.06],.68,.18,.1)})},wm=()=>gn([[tt.octa,"#ffb52e",{s:[.2,.33,.2],top:"#fff6c9",boost:1.75}]]);var c1=(i,t)=>new Ue({transparent:!0,depthWrite:!1,side:Qe,uniforms:{uTime:Mn,uPower:{value:1},uBlow:{value:.5},uInner:{value:new It(i)},uOuter:{value:new It(t)}},vertexShader:`
    uniform float uTime, uPower, uBlow; varying float vH; varying vec3 vN, vV;
    void main() {
      vec3 p = position; float h = clamp(p.y, 0.0, 1.3); vH = h / 1.3;
      p.xz *= 0.75 + 0.25 * uPower;
      p.x += sin(uTime * 9.0 + h * 5.0) * 0.13 * h * h;
      p.z += (uBlow + sin(uTime * 12.0 + h * 6.0) * 0.12) * h * h;
      p.y *= uPower * (1.0 + 0.09 * sin(uTime * 17.0));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalMatrix * normal; vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,fragmentShader:`
    uniform vec3 uInner, uOuter; varying float vH; varying vec3 vN, vV;
    void main() {
      float f = abs(dot(normalize(vN), normalize(vV)));
      vec3 c = mix(uInner * 1.7, uOuter * 1.5, clamp(vH * 1.15 + (1.0 - f) * 0.55, 0.0, 1.0));
      gl_FragColor = vec4(c, (1.0 - smoothstep(0.72, 1.0, vH)) * smoothstep(0.0, 0.35, f));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}),Em=new Fa([[0,-.05],[.27,0],[.33,.16],[.27,.42],[.16,.72],[.07,1.02],[0,1.3]].map(i=>new rt(...i)),14),Hi=(i,t=Xs)=>{let e=new ce(gn(i),t);return e.castShadow=t===Xs,e},Wc=(i,...t)=>{let e=new ln;return e.position.set(...i),e.add(...t),e},h1=(()=>{let i=new br([[-.02,0],[.2,.36],[.05,.36],[.17,.72],[-.13,.72],[-.2,.27],[-.05,.27]].map(t=>new rt(...t)));return new Ua(i,{depth:.1,bevelEnabled:!1}).translate(0,0,-.05)})(),ro=i=>[-1,1].flatMap(i),u1={cinder:{light:[.55,.22,.05],limb:["#3b2436","#6d3a48","#ff7a2e"],shoe:["#d8574f","#ff8a68"],solid:[[tt.ball,"#3b2436",{p:[0,.02,0],s:[.45,.5,.41],top:"#6d3a48"}],[tt.ball,"#3b2436",{p:[0,.4,0],s:[.41,.34,.38],top:"#6d3a48"}],[tt.soft,"#d9b98c",{p:[0,0,.42],s:[.44,.42,.24],top:"#f8e8c8"}],[tt.soft,"#b83a3a",{p:[0,.13,.45],s:[.47,.18,.24],top:"#f0685a"}],[tt.ball,"#ffd45e",{p:[0,.05,.58],s:[.035,.035,.02]}],[tt.tube,"#5a8f86",{p:[0,.27,.42],s:[.1,.46,.1],r:[0,0,Math.PI/2],top:"#9fd6c4"}]],glow:[[tt.ball,"#ff7a2e",{p:[0,-.04,-.13],s:[.31,.31,.31],top:"#ffd27a",boost:1.35}],[tt.box,"#ff7a2e",{p:[.3,-.1,.25],s:[.05,.3,.05],r:[0,0,.5],boost:1.6}],[tt.box,"#ff7a2e",{p:[-.32,-.02,.22],s:[.05,.26,.05],r:[0,0,-.6],boost:1.6}],[tt.box,"#ff7a2e",{p:[.2,.52,.31],s:[.04,.2,.04],r:[.3,0,-.7],boost:1.6}],[tt.box,"#ff7a2e",{p:[-.12,.45,.36],s:[.04,.16,.04],r:[.2,0,.5],boost:1.6}]],flame:{colours:["#fff0a0","#ff4a1c"],at:[[0,.58,.02,1],[-.17,.54,.05,.66],[.18,.54,.06,.7]]}},pip:{light:[.3,.5,.06],limb:["#24507e","#4f8cc4","#ffd45e"],shoe:["#e7a52b","#ffd45e"],face:.44,arm:.33,solid:[[tt.ball,"#24507e",{p:[0,0,0],s:[.33,.44,.31],top:"#4f8cc4"}],[tt.ball,"#2f6496",{p:[0,.44,0],s:[.42,.35,.37],top:"#72b0e2"}],...ro(i=>[[tt.tube,"#1d3552",{p:[i*.17,.87,-.05],s:[.022,.3,.022],r:[-.25,0,-i*.35]}],[tt.ball,"#ff9f8a",{p:[i*.29,.34,-.25],s:[.06,.045,.03]}]])],glow:ro(i=>[[tt.ball,"#e8ff6a",{p:[i*.225,1.03,-.09],s:.065,boost:1.5}]]),build(i){let t=Wc([0,-.06,.24],Hi([[tt.ball,"#b8f23c",{p:[0,-.04,.2],s:[.3,.29,.36],top:"#f6ffb0",boost:1.45}]],tn),Hi([.08,.26].map(r=>[tt.ring,"#1d3552",{p:[0,-.04,r],s:[.29,.28,.5]}]))),e=new jn({color:"#d9fbff",transparent:!0,opacity:.62,side:Qe,depthWrite:!1}),n=new Li(1,18),s=ro(r=>[[.62,.3,.55],[.44,.2,.05]].map(([a,o,l])=>{let c=new ce(n,e);c.scale.set(a/2,o/2,1),c.position.x=r*a/2;let h=Wc([r*.1,.24,.27],c);return h.userData={k:r,tilt:l},[h]}).flat());return i.add(t,...s),({power:r,t:a,still:o})=>{t.scale.setScalar(.45+.62*r+Math.sin(a*6)*.02);for(let l of s)l.rotation.set(0,-l.userData.k*(.35+Math.sin(a*(o?16:70))*.4),l.userData.k*l.userData.tilt)}}},tuff:{light:[.55,.2,.32],limb:["#6b6f7d","#8f949e","#a9adb3"],shoe:["#5c8f3f","#8cc45c"],face:.33,solid:[[tt.ico,"#686c7a",{p:[0,.12,0],s:[.5,.56,.45],j:.14,top:"#a7abb4"}],[tt.ico,"#5c9a45",{p:[0,.55,.03],s:[.44,.2,.41],j:.12,top:"#a5d66a"}],[tt.ico,"#5c9a45",{p:[-.2,.18,.36],s:[.2,.15,.12],j:.1,top:"#8cc45c"}],[tt.ico,"#6fae4e",{p:[.24,-.1,.33],s:[.15,.12,.11],j:.1,top:"#a5d66a"}],[tt.tube,"#4c8a3a",{p:[0,.82,.02],s:[.035,.36,.035]}],...ro(i=>[[tt.ball,"#5fae45",{p:[i*.19,.87,.02],s:[.19,.035,.09],r:[0,0,i*.45],top:"#b7e876"}]])],glow:[],build(i){let t=[0,1,2,3,4].map(n=>n/5*6.283),e=Wc([0,1.02,.02],Hi([[tt.ball,"#ffe27a",{p:[0,.07,0],s:.1,boost:1.6}],...t.map(n=>[tt.ball,"#ff5f93",{p:[Math.cos(n)*.15,.06,Math.sin(n)*.15],s:[.12,.045,.085],r:[0,-n,.55],top:"#ffb8d0",boost:1.3}])],tn));return i.add(e),({power:n,t:s})=>{e.scale.setScalar(.3+1.05*n),e.rotation.set(Math.sin(s*3)*.12,s*.6,Math.sin(s*2.3)*.12)}}},wick:{light:[.6,.32,.1],limb:["#8a2531","#c0404a","#ffc36b"],shoe:["#2b1636","#54345f"],face:.3,eyes:"dark",solid:[[tt.disc,"#8a2531",{p:[0,.68,0],s:[.27,.11,.27],top:"#d8515a"}],[tt.disc,"#8a2531",{p:[0,-.33,0],s:[.27,.1,.27],top:"#d8515a"}],...[-.17,.02,.22,.42].map(i=>[tt.ring,"#d98a4a",{p:[0,i,0],s:[[.4,.475,.475,.41][Math.round((i+.17)/.195)],[.4,.475,.475,.41][Math.round((i+.17)/.195)],.16],r:[Math.PI/2,0,0]}]),[tt.box,"#ffc93d",{p:[0,-.02,.5],s:[.05,.26,.05]}],[tt.cone,"#ffc93d",{p:[0,-.24,.5],s:[.08,.24,.08],top:"#fff0b0"}]],glow:[[tt.ball,"#ffab5c",{p:[0,.14,0],s:[.47,.55,.45],top:"#fff3d6",boost:1.04}]],flame:{colours:["#fffbe0","#ffa31c"],at:[[0,.72,0,.72]]}},squall:{light:[.55,.45,.08],limb:["#4f4a7c","#8d86bd","#cfc9ee"],shoe:["#f0a81c","#ffd95e"],face:.32,solid:[[tt.ball,"#5d578e",{p:[0,.12,0],s:[.45,.48,.4],top:"#a9a2d6"}],...[[-.34,.1,.12,.25],[.35,.06,.1,.26],[-.25,.5,.06,.27],[.27,.5,.05,.25],[0,.64,.05,.29],[0,.22,.3,.3],[-.2,-.14,.22,.23],[.2,-.16,.22,.22]].map(([i,t,e,n])=>[tt.ball,"#7770a8",{p:[i,t,e],s:n,top:"#dcd7f5"}])],glow:[],build(i){let t=(n,s,r,a,o)=>{let l=Hi([[h1,"#ffc21c",{top:"#fff08a",boost:1.3}]],tn);return l.position.set(n,s,r),l.rotation.z=o,l.userData.k=a,l},e=[t(0,.84,0,1.05,0),t(-.25,.68,.05,.72,.6),t(.27,.68,.05,.72,-.6)];return i.add(...e),({power:n,t:s})=>e.forEach((r,a)=>r.scale.setScalar(r.userData.k*(.25+.85*n)*(Math.sin(s*13+a*2.1)>.82?1.2:1)))}},rime:{light:[.1,.34,.6],limb:["#4aa3d8","#a8e4ff","#eafcff"],shoe:["#2b5fa8","#6fb4f0"],face:.38,solid:[[tt.ico0,"#58b4e6",{p:[0,0,0],s:[.46,.54,.42],top:"#c4f0ff"}],[tt.ico0,"#7ecbf2",{p:[0,.42,0],s:[.45,.38,.4],r:[0,.6,0],top:"#effcff"}],...[[-.36,.62,.02,.34,.75],[.36,.62,.02,.34,-.75],[-.23,.74,.12,.4,.4],[.23,.74,.12,.4,-.4]].map(([i,t,e,n,s])=>[tt.cone4,"#6cc6f4",{p:[i,t,e],s:[.09,n,.09],r:[.2,0,s],top:"#ffffff"}]),...[[0,.3,.42,1.1],[0,.04,.46,1.25],[0,-.2,.42,1.4]].map(([i,t,e,n])=>[tt.cone4,"#6cc6f4",{p:[i,t,e],s:[.1,.3,.1],r:[n,0,0],top:"#ffffff"}])],glow:[[tt.octa,"#4db8ff",{p:[0,-.02,-.34],s:[.13,.19,.12],top:"#d8f6ff",boost:1.5}]],flame:{colours:["#f2fdff","#2f8dff"],at:[[0,.62,.02,.92],[-.12,.62,.05,.6],[.13,.62,.05,.62]]}}},d1=[new It("#ffffff"),new It("#ff2f7e")];function Xc(i){let t=u1[i],e=new ln;e.add(Hi(t.solid)),t.glow.length&&e.add(Hi(t.glow,tn));let n=t.face??.42,s=t.eyes==="dark",r=Hi(ro(g=>[...s?[]:[[tt.ball,"#fff8e8",{p:[g*.16,0,0],s:[.115,.145,.05],boost:.92}]],[tt.ball,"#2a1430",{p:[g*.15,-.01,-.04],s:s?[.075,.115,.03]:[.066,.092,.03]}],[tt.ball,"#ffffff",{p:[g*.15+.022,.03,-.065],s:s?.026:.02,boost:1.4}]]),tn);r.position.set(0,n,{cinder:-.36,pip:-.35,tuff:-.44,wick:-.42,squall:-.38,rime:-.39}[i]);let a=Hi([[tt.arc,s?"#8a2531":"#ffb25e",{s:[.085,.07,.3],r:[0,0,Math.PI],boost:s?1:1.3}]],tn);a.position.set(0,n-.15,r.position.z-.03),e.add(r,a);let[o,l,c]=t.limb,h=(g,v,M,y,T)=>{let S=Wc([g,v,0],Hi([[tt.tube,o,{p:[0,-M/2,0],s:[y,M,y],top:l}],[tt.ball,T?t.shoe[0]:l,{p:[0,-M,T?-.07:0],s:T?[.13,.1,.2]:[.1,.1,.1],top:T?t.shoe[1]:c}]]));return e.add(S),S},f=[h(-.19,-.32,.32,.085,!0),h(.19,-.32,.32,.085,!0)],u=[h(-(t.arm??.44),.12,.34,.065,!1),h(t.arm??.44,.12,.34,.065,!1)],d=[],p=null,_=null;t.flame&&(p=c1(...t.flame.colours),_=t.flame.colours.map(g=>new It(g)),d=t.flame.at.map(([g,v,M,y])=>{let T=new ce(Em,p);return T.position.set(g,v,M),T.scale.setScalar(y),T.rotation.z=-g*1.6,e.add(T),T}));let m=t.build?.(e);return{id:i,body:e,eyes:r,smile:a,legs:f,arms:u,light:t.light,tick(g){if(p){let v=p.uniforms,M=g.ready?d1:_;v.uPower.value=g.power,v.uBlow.value=g.still?.08:.55,v.uInner.value.lerp(M[0],.1),v.uOuter.value.lerp(M[1],.1);for(let y of d)y.visible=g.power>.04}m?.(g)},dispose(){e.traverse(g=>{g.geometry&&g.geometry!==Em&&g.geometry.dispose(),g.material&&g.material!==Xs&&g.material!==tn&&g.material.dispose()})}}}var Tm=new It,qc=class{constructor(t){this.root=new ln,this.pivot=new ln,this.pivot.position.y=.72,this.root.add(this.pivot),t.add(this.root),this.tail=Array.from({length:12},()=>new N);let e=new Ee;e.setAttribute("position",new Ae(new Float32Array(72),3));let n=[];for(let a=0;a<11;a++)n.push(a*2,a*2+1,a*2+2,a*2+1,a*2+3,a*2+2);e.setIndex(n),e.setAttribute("color",new Ae(new Float32Array(72),3)),this.ribbon=new ce(e,new Ni({vertexColors:!0,side:Qe,emissive:"#2b1420"})),this.ribbon.frustumCulled=!1,t.add(this.ribbon);let s=(a,o,l)=>new Ue({transparent:!0,depthWrite:!1,blending:Ui,uniforms:{uTime:Mn,uA:{value:0},uC:{value:new It(a).multiplyScalar(l)}},vertexShader:"varying vec3 vN, vV, vP; void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }",fragmentShader:`varying vec3 vN, vV, vP; uniform vec3 uC; uniform float uA, uTime; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), ${o}); float s = 0.75 + 0.25 * sin(vP.z * 9.0 - uTime * 26.0 + vP.x * 5.0); gl_FragColor = vec4(uC * f * s * uA * smoothstep(1.0, -0.35, vP.z), 1.0); }`}),r=new Ns(1,28,20);this.comet=new ce(r,s("#ff7a2a","1.6",2.2)),this.comet.scale.set(1.1,1.1,1.8),this.comet.position.set(0,.95,.75),this.bell=new ce(r,s("#6ff5d2","2.6",1.3)),this.bell.position.y=.85,this.root.add(this.comet,this.bell),this.kite=Fc(hd()),this.kite.children[0].add(...[-1,1].map(a=>{let o=new ce(gn([[tt.tube,"#fff6e6",{p:[0,0,0],s:[.014,.95,.014]}]]),Ws);return o.position.set(a*.24,-.72,.02),o.rotation.z=a*-.13,o})),this.kite.visible=!1,this.lift=0,this.root.add(this.kite),this.blob=new ce(new Li(.62,18).rotateX(-Math.PI/2),new jn({color:"#2b1636",transparent:!0,opacity:.38,depthWrite:!1})),this.blob.visible=!1,t.add(this.blob),this.wear("cinder",{colours:["#ff6a55","#ff8a68"]}),this.phase=0,this.spin=0,this.flip=0,this.squash=0,this.power=1,this.blink=2}wear(t,e){if(this.is?.id!==t&&(this.is&&(this.pivot.remove(this.is.body),this.is.dispose()),this.is=Xc(t),this.body=this.is.body,this.pivot.add(this.body),this.collar=null),this.scarf===e&&this.collar)return;this.scarf=e,this.collar&&(this.body.remove(this.collar),this.collar.geometry.dispose());let[n,s]={cinder:[.22,.45],pip:[.18,.31],tuff:[-.02,.53],wick:[-.05,.485],squall:[.02,.47],rime:[.17,.46]}[t];this.collar=new ce(gn([[tt.tube,e.colours[0],{p:[0,n,0],s:[s,.13,s*.92],top:e.colours[1]}]]),Xs),this.collar.castShadow=!0,this.body.add(this.collar),this.dye()}dye(t=0){let{colours:e,stripes:n,shift:s}=this.scarf,r=this.ribbon.geometry.attributes.color,[a,o]=e.map(l=>new It(l));for(let l=0;l<12;l++){let c=n?(l>>1)%2:l/11,h=s?Tm.setHSL((.45+.35*Math.sin(t*.9-l*.22)+1)%1,.85,.62):Tm.copy(a).lerp(o,c);r.setXYZ(l*2,h.r,h.g,h.b),r.setXYZ(l*2+1,h.r,h.g,h.b)}r.needsUpdate=!0}jump(){this.flip=Math.random()<.45?1:0,this.squash=.3}land(){this.flip=0,this.squash=-.35}update(t,e,{idle:n,dead:s}){let r=t.hero,a=Mn.value;this.root.position.set(r.x,r.y,0),this.blob.position.set(r.x,t.floor+.03,0),this.blob.scale.setScalar(1/(1+Math.max(0,r.y-t.floor)*.35));let o=t.power.kite>0;this.lift+=((o?1:0)-this.lift)*(1-Math.exp(-e*9)),this.kite.visible=this.lift>.03,this.kite.scale.setScalar(1.35*this.lift),this.kite.position.set(Math.sin(a*2.1)*.12-r.lean*.01,2.62+Math.sin(a*3.3)*.08,.1),this.kite.rotation.set(-.3,0,Math.sin(a*2.1)*.12-r.lean*.02);let l=r.rolling>0;this.phase+=e*(n?2.4:Math.min(25,t.speed*.86));let c=this.phase,h=!r.grounded;l?this.spin-=e*17:this.spin=0;let f=0;h&&this.flip&&(f=-Math.PI*2*zn.smoothstep(14-r.vy,1,25)),this.pivot.rotation.x=l?this.spin:n?0:f-.13,this.pivot.rotation.z=-zn.clamp(r.lean*.035,-.5,.5),this.pivot.rotation.y=-zn.clamp(r.lean*.03,-.45,.45),this.pivot.position.y=l?.42:.72+(h||n?Math.sin(a*2.4)*.02:Math.abs(Math.sin(c))*.11),this.squash+=(0-this.squash)*(1-Math.exp(-e*11));let u=l?.8:1;this.body.scale.set(u*(1-this.squash*.5),u*(1+this.squash),u*(1-this.squash*.5));let d=n?.06:h?.35:1,{legs:p,arms:_,eyes:m,smile:g}=this.is;p[0].rotation.x=l?1.9:h?.9:Math.sin(c)*1.15*d,p[1].rotation.x=l?1.9:h?-.5:-Math.sin(c)*1.15*d,_[0].rotation.set(l?1.6:h?.4:-Math.sin(c)*d,0,h?-2.2:-.32-(n?Math.sin(a*2.4)*.06:0)),_[1].rotation.set(l?1.6:h?.4:Math.sin(c)*d,0,h?2.2:n?2.45+Math.sin(a*7)*.3:.32),this.blink-=e,this.blink<-.12&&(this.blink=1.5+Math.random()*3),m.scale.y=this.blink<0||s?.12:1,g.rotation.z=s?Math.PI:0;let v=s?.02:[.3,.42,.72,1][Math.max(0,t.health)]+(t.comet>0?.55:0)+(t.charge>=1?.12:0);this.power+=(v-this.power)*(1-Math.exp(-e*6)),this.is.tick({power:this.power,t:a,still:n,ready:t.charge>=1||t.comet>0}),this.scarf.shift&&this.dye(a),this.root.visible=!(t.invuln>0&&t.comet<=0&&!o&&!s&&Math.sin(a*38)>.35);let M=this.comet.material.uniforms.uA;M.value+=((t.comet>0?Math.min(1,t.comet*2):0)-M.value)*.2,this.comet.visible=M.value>.01;let y=this.bell.material.uniforms.uA;y.value+=((t.power.bell?1:0)-y.value)*.15,this.bell.visible=y.value>.01,this.bell.scale.setScalar(1.12+Math.sin(a*4)*.03);let T=this.tail[0].set(r.x-.12,r.y+this.pivot.position.y+.22,.4),S=this.ribbon.geometry.attributes.position;for(let x=0;x<12;x++){if(x){let A=this.tail[x],I=this.tail[x-1],F=1-Math.exp(-e*26);A.x+=(I.x+Math.sin(a*8-x*.7)*.022*x*.5-A.x)*F,A.y+=(I.y-(n?.085:.012)+(n?0:Math.sin(a*13-x*.8)*.03)-A.y)*F,A.z=T.z+x*(n?.025:.125)}let b=this.tail[x],C=.09+x*.006;S.setXYZ(x*2,b.x-C,b.y+.03,b.z),S.setXYZ(x*2+1,b.x+C,b.y-.05,b.z)}S.needsUpdate=!0,this.ribbon.geometry.computeVertexNormals(),this.ribbon.visible=this.root.visible}},Yc=class{constructor(t){this.group=new ln,this.blobs=[];let e=gn([[tt.ball,"#0d0720",{top:"#3a2263"}]]);for(let s=0;s<34;s++){let r=s%2?1:-1,a=new ce(e,Ws);a.userData={x:r*(2.3+Math.random()*4.6),z:-1.5+Math.random()*4.6,r:.6+Math.random()*.85,k:Math.random()*6},this.group.add(a),this.blobs.push(a)}let n=gn([-1,1].map(s=>[tt.ball,"#dffff2",{p:[s*.2,0,0],s:[.1,.15,.04],r:[0,0,s*.3],boost:1.6}]));this.eyes=[[-3.2,.4],[3.3,.1],[-4.9,-1],[5,-.7]].map(([s,r],a)=>{let o=new ce(n,tn),l=this.blobs[a];return l.userData={x:s,z:r,r:1.15+a%2*.2,k:a*1.7},o.userData={host:l,k:a*1.7},this.group.add(o),o}),t.add(this.group),this.level=0}update(t,e,{idle:n,dead:s}){let r=n?0:s?1.9:(t.comet>0?0:(3-t.health)*.36)+(t.stagger>0?.35:0);if(this.level+=(r-this.level)*(1-Math.exp(-e*(s?1.6:2.6))),this.group.visible=this.level>.02,!this.group.visible)return;let a=Mn.value,o=this.level;for(let l of this.blobs){let c=l.userData,h=s?Math.max(0,o-.5)*.62:0;l.position.set(c.x*(1.25-.25*Math.min(1,o))*(1-h),-1.9+o*1.7+Math.sin(a*2.3+c.k)*.25,c.z+Math.sin(a*1.7+c.k)*.3),l.scale.setScalar(c.r*(.8+.2*Math.sin(a*3+c.k*2)))}for(let l of this.eyes){let c=l.userData,h=c.host.scale.x;l.position.copy(c.host.position).add({x:-Math.sign(c.host.position.x)*h*.3,y:h*.56,z:h*.76}),l.rotation.x=-.5,l.scale.y=Math.sin(a*.9+c.k*3)>.96?.1:1}}};var xi=1100,$c=class{constructor(t){this.p=new Float32Array(xi*3),this.c=new Float32Array(xi*3),this.a=new Float32Array(xi*2),this.v=new Float32Array(xi*3),this.life=new Float32Array(xi),this.max=new Float32Array(xi),this.size=new Float32Array(xi),this.g=new Float32Array(xi),this.next=0;let e=new Ee;e.setAttribute("position",new Ae(this.p,3)),e.setAttribute("color",new Ae(this.c,3)),e.setAttribute("sa",new Ae(this.a,2)),this.uniforms={uScale:{value:900},uBend:mi},this.points=new Pi(e,new Ue({transparent:!0,depthWrite:!1,uniforms:this.uniforms,vertexShader:`attribute vec3 color; attribute vec2 sa; varying vec3 vC; varying float vA; uniform float uScale; ${os}
        void main() { vC = color; vA = sa.y; vec4 mv = viewMatrix * bendWorld(vec4(position, 1.0)); gl_Position = projectionMatrix * mv; gl_PointSize = uScale * sa.x / max(0.6, -mv.z); }`,fragmentShader:`varying vec3 vC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC, smoothstep(0.5, 0.25, d) * vA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`})),this.points.frustumCulled=!1,t.add(this.points),this.colour=new It}emit(t,e,n,s,r,a,o,l,c,h=0,f=1.6){let u=this.next;this.next=(u+1)%xi,this.p.set([t,e,n],u*3),this.v.set([s,r,a],u*3),this.colour.set(o).multiplyScalar(f),this.c.set([this.colour.r,this.colour.g,this.colour.b],u*3),this.life[u]=this.max[u]=c,this.size[u]=l,this.g[u]=h}burst(t,e,n,s,r,{speed:a=5,up:o=3,size:l=.16,life:c=.6,gravity:h=12,boost:f=1.6}={}){for(let u=0;u<s;u++){let d=Math.random()*6.283,p=Math.random()*2-1,_=Math.sqrt(1-p*p),m=a*(.35+Math.random()*.65);this.emit(t,e,n,Math.cos(d)*_*m,p*m+o,Math.sin(d)*_*m,r[u%r.length],l*(.5+Math.random()),c*(.6+Math.random()*.7),h,f)}}update(t,e){for(let s=0;s<xi;s++){if(this.life[s]<=0){this.a[s*2+1]=0;continue}this.life[s]-=t;let r=Math.max(0,this.life[s]/this.max[s]);this.v[s*3+1]-=this.g[s]*t,this.p[s*3]+=this.v[s*3]*t,this.p[s*3+1]+=this.v[s*3+1]*t,this.p[s*3+2]+=this.v[s*3+2]*t+e,this.a[s*2]=this.size[s]*(.35+.65*r),this.a[s*2+1]=Math.min(1,r*1.8)}let n=this.points.geometry.attributes;n.position.needsUpdate=n.color.needsUpdate=n.sa.needsUpdate=!0}};var f1=[{id:"cinder",name:"Cinder",price:0,text:"A living ember. Steady, warm and ready for anything."},{id:"pip",name:"Pip",price:500,text:"A firefly with a long reach. Sparks drift in from the lane beside you.",gear:{pull:3}},{id:"tuff",name:"Tuff",price:900,text:"A mossy stone that mends. A lost flame comes back after 30 sparks, not 50.",gear:{mend:30}},{id:"wick",name:"Wick",price:1400,text:"A paper lantern that holds its glow. Power-ups last 40% longer.",gear:{stretch:1.4}},{id:"squall",name:"Squall",price:2e3,text:"A very small storm. The comet is ready after 54 sparks, not 72.",gear:{sparks:54}},{id:"rime",name:"Rime",price:2800,text:"An ice crystal with a cold fire. The comet burns for 6 seconds, not 4.5.",gear:{comet:6}}],p1=[{id:"coral",name:"Coral",price:0,colours:["#ff6a55","#ff8a68"],text:"The one you set out with."},{id:"tidewater",name:"Tidewater",price:150,colours:["#127a86","#5ff0d4"],text:"Deep teal that lightens to foam."},{id:"marigold",name:"Marigold",price:150,colours:["#ff9d1c","#ffe86b"],text:"Bright enough to be seen from the next island."},{id:"damson",name:"Damson",price:200,colours:["#5b2a86","#e06bd0"],text:"Dark plum with a pink edge."},{id:"candy",name:"Candy stripe",price:350,colours:["#ff3f6e","#fff6e6"],stripes:!0,text:"Stripes all the way down."},{id:"glacier",name:"Glacier",price:250,colours:["#2f7fd6","#e6fbff"],text:"Cold blue that fades to frost."},{id:"bumble",name:"Bumble",price:450,colours:["#ffc21c","#2b1636"],stripes:!0,text:"Yellow and black, for the busy."},{id:"aurora",name:"Aurora",price:700,colours:["#4df0d0","#a06bff"],shift:!0,text:"Never the same colour twice."}],ud=[{id:"embers",name:"Embers",price:0,colours:["#ff7a2e","#ffc04a"],text:"What every runner leaves behind."},{id:"petals",name:"Petals",price:250,colours:["#ff8fb4","#ffd3e0","#ff5f93"],size:1.5,fall:1.6,life:.9,text:"Blossom that drifts down after you."},{id:"snow",name:"Snowfall",price:350,colours:["#ffffff","#bfeaff","#8fd4ff"],size:1.1,fall:2.4,life:1,text:"Leaves a little winter on the road."},{id:"stardust",name:"Stardust",price:500,colours:["#fff3a8","#9fd0ff","#ffffff"],size:.8,fall:0,life:1.1,rate:1.7,text:"Fine, bright and slow to fade."},{id:"leaves",name:"Fallen leaves",price:400,colours:["#ffb52e","#f2452f","#b5531c"],size:1.5,fall:1.2,life:1,text:"It is always autumn just behind you."},{id:"bubbles",name:"Bubbles",price:600,colours:["#9ff5ff","#ffffff","#d6c4ff"],size:1.7,fall:-1.8,life:1.2,text:"They float up and pop."},{id:"prism",name:"Prism",price:900,colours:["#ff4d6d","#ffb52e","#f8ff5c","#4df0a0","#4db8ff","#b06bff"],size:1.2,fall:-.6,life:.9,rate:1.6,text:"Every colour at once."}],m1=[{id:"bell",name:"Glass bell",price:60,text:"Start a run with a bell that takes one hit for you."},{id:"jar",name:"Comet in a jar",price:80,text:"Start a run with the comet ready to go."},{id:"start",name:"Kite in a bag",price:100,text:"Start a run in the air, with a line of sparks to follow."},{id:"wind",name:"Second wind",price:150,text:"When your last flame goes out, two light again. Only used up when it saves you."}],g1=[{id:"lodestone",name:"Stronger lodestone",prices:[200,400,800,1600],text:"The lodestone pulls sparks for 2 more seconds a level."},{id:"twin",name:"Longer twin flame",prices:[200,400,800,1600],text:"Double points last 2.5 more seconds a level."},{id:"kite",name:"Longer kite",prices:[250,500,1e3],text:"The kite carries you for 1 more second a level."},{id:"luck",name:"Lucky road",prices:[300,600,1200],text:"Power-ups turn up more often."}],cs={runner:f1,scarf:p1,trail:ud,boost:m1,upgrade:g1},Gi=(i,t)=>cs[i].find(e=>e.id===t);function Am({runner:i="cinder",levels:t={}}={}){let{stretch:e=1,...n}=Gi("runner",i)?.gear??{};return{...n,power:{lodestone:(9+2*(t.lodestone??0))*e,twin:(10+2.5*(t.twin??0))*e,kite:(5+(t.kite??0))*e},luck:.85**(t.luck??0)}}var dd=matchMedia("(prefers-reduced-motion: reduce)").matches,Zc=new he,ao=new N,Rm=new It,Cm={totem:4.6,beam:4.6,wisp:3},Pm=300,hs=(i,t,e,n)=>i+(t-i)*(1-Math.exp(-e*n)),oo=[{glow:!0,dpr:1.5,mp:2.6,shadow:1536,lush:1,grit:1},{glow:!0,dpr:1.15,mp:1.5,shadow:1024,lush:1,grit:1},{glow:!1,dpr:1.35,mp:1.1,shadow:1024,lush:1,grit:1},{glow:!1,dpr:1,mp:.8,shadow:0,lush:.8,grit:1},{glow:!1,dpr:.8,mp:.5,shadow:0,lush:.6,grit:0},{glow:!1,dpr:.6,mp:.3,shadow:0,lush:.4,grit:0,bare:!0}],fd={auto:null,smooth:4,pretty:0},Jc=class{constructor(t,{look:e="auto",tier:n=null,onTier:s}={}){let r=matchMedia("(pointer: coarse)").matches;this.look=e,this.onTier=s,this.quality=fd[e]??n??(r?2:1),this.renderer=new Pc({canvas:t,antialias:this.quality>=2,powerPreference:"high-performance",stencil:!1}),this.renderer.shadowMap.enabled=!0,this.renderer.toneMapping=Ga,this.scene=new ji,this.camera=new on(60,1,.1,1200),this.world=new Hc(this.scene),this.hero=new qc(this.scene),this.hush=new Yc(this.scene),this.particles=new $c(this.scene),this.glow=new Dc(this.renderer),this.halos=new Nc(this.scene,{scale:this.particles.uniforms.uScale,bend:mi,glsl:os}),this.kinds={};for(let[a,o]of Object.entries({...vm,...Sm}))this.kinds[a]={parts:o(),free:[]};this.live=new Map,this.sparks=new Ci(wm(),tn,Pm),this.sparks.frustumCulled=!1,this.scene.add(this.sparks),this.decks=[[bm(),10],[Mm(),110]].map(([a,o])=>[[a.solid,Ws],[a.glow,tn]].map(([l,c],h)=>{let f=new Ci(l,c,o);if(f.frustumCulled=!1,f.castShadow=f.receiveShadow=!h,f.instanceMatrix.setUsage(Ka),!h)for(let u=0;u<o;u++)f.setColorAt(u,Rm.set("#ffffff"));return this.scene.add(f),f})),this.shake=0,this.camX=0,this.camY=0,this.menu=1,this.fov=60,this.trail=0,this.wake=ud[0],this.shop=0,this.side=0,this.frames=[],this.settle=1,this.apply(),this.renderer.compile(this.scene,this.camera),addEventListener("resize",()=>this.resize())}apply(){let t=oo[this.quality],e=this.world.sun;e.castShadow=t.shadow>0,t.shadow&&e.shadow.mapSize.x!==t.shadow&&(e.shadow.mapSize.set(t.shadow,t.shadow),e.shadow.map?.dispose(),e.shadow.map=null),this.halos.points.visible=!t.glow,this.hero.blob.visible=!t.shadow,this.world.motes.visible=!t.bare,this.world.lush=t.lush,nd.value=t.grit,Nr.alphaToCoverage!==t.glow&&(Nr.alphaToCoverage=t.glow,Nr.needsUpdate=!0),this.frames=[],this.settle=.8,this.resize()}setLook(t){this.look=t,fd[t]!==null&&(this.quality=fd[t],this.apply())}resize(){let t=innerWidth,e=innerHeight,n=oo[this.quality],s=Math.min(devicePixelRatio||1,n.dpr,Math.sqrt(n.mp*1e6/(t*e)));this.renderer.setPixelRatio(s),this.renderer.setSize(t,e),n.glow&&this.glow.setSize(Math.round(t*s),Math.round(e*s)),this.camera.aspect=t/e,this.baseFov=t>=e?58:Math.min(80,zn.radToDeg(2*Math.atan(Math.tan(.42)/(t/e)))),this.particles.uniforms.uScale.value=this.world.moteUniforms.uScale.value=e*s/(2*Math.tan(zn.degToRad(this.baseFov)/2))}watch(t){if(this.look!=="auto"||t>1e3)return;if(this.settle>0){this.settle-=t/1e3;return}if(this.frames.push(t),this.frames.length<24)return;let e=this.frames.sort((n,s)=>n-s)[12];this.frames=[],!(e<19.5||this.quality>=oo.length-1)&&(this.quality=Math.min(oo.length-1,this.quality+(e>45?3:e>28?2:1)),this.apply(),this.onTier?.(this.quality))}reset(){for(let[,t]of this.live)t.visible=!1,this.kinds[t.userData.kind].free.push(t);this.live.clear()}portraits(t){let e=new ji,n=new on(30,1,.1,20),s=new Os("#fff0d8",2.6);s.position.set(-2,3,-4),e.add(s,new Us("#fff4e4","#b57a8c",1.7)),e.background=new It("#f7d9bf"),n.position.set(1.15,.75,-4.6),n.lookAt(0,.3,0);let r=this.renderer,a=r.getPixelRatio(),o=Math.min(192,r.domElement.width,r.domElement.height),l={},c=r.getViewport(new Me);r.setRenderTarget(null),r.setViewport(0,0,o/a,o/a);for(let h of t){let f=Xc(h);f.arms[0].rotation.z=-.5,f.arms[1].rotation.z=2.3,f.tick({power:.8,t:.3,still:!0,ready:!1}),e.add(f.body),r.render(e,n);let u=document.createElement("canvas");u.width=u.height=o,u.getContext("2d").drawImage(r.domElement,0,r.domElement.height-o,o,o,0,0,o,o),l[h]=u.toDataURL("image/webp",.9),e.remove(f.body),f.dispose()}return r.setViewport(c),l}place(t,e,n){let s=this.live.get(t.id);if(!s){let r=t.kind==="totem"&&t.id%3?`totem${t.id%3}`:t.kind,a=this.kinds[r];s=a.free.pop()??Fc(a.parts),s.userData.kind=r,s.rotation.set(0,0,0),s.scale.setScalar(1),s.parent||this.scene.add(s),this.live.set(t.id,s)}return s.visible=!0,s.userData.seen=this.tick,s.position.set(t.x,e,n-t.s),s}drawDecks(t){let e=t.s,n=[0,0],s=(r,a,o)=>{let[l,c]=this.decks[r],h=n[r];h>=l.instanceMatrix.count||(n[r]++,Zc.makeTranslation(a.x,0,e-o),l.setMatrixAt(h,Zc),c.setMatrixAt(h,Zc),l.setColorAt(h,Rm.set(Hn[this.world.landAt(o)].road[2])))};for(let r of t.decks){r.from>e-14&&s(0,r,r.from);for(let a=r.from+6;a<r.to-.1;a+=ym)a>e-14&&s(1,r,a)}this.decks.forEach((r,a)=>r.forEach(o=>{o.count=n[a],o.visible=n[a]>0,o.instanceMatrix.needsUpdate=!0,o.instanceColor&&(o.instanceColor.needsUpdate=!0)}))}event(t,e){let n=this.particles,s=e.hero,r=a=>[a.x,1+(a.y??0),e.s-a.s];switch(t.type){case"jump":this.hero.jump(),n.burst(s.x,s.y+.1,.2,10,["#ffe2b8","#ff9a4a"],{speed:3,up:1,size:.16,life:.4,gravity:4});break;case"land":this.hero.land(),n.burst(s.x,s.y+.1,0,14,["#ffe2b8","#ffc08a"],{speed:4,up:.6,size:.18,life:.4,gravity:3,boost:1});break;case"bloom":n.burst(s.x,s.y+.3,0,40,["#ff7aa2","#ffe1ea","#ffe27a"],{speed:7,up:6,life:.9}),this.hero.jump(),this.hero.flip=1;break;case"spark":n.burst(t.it.x,t.it.y,-.2,6,["#ffdf70","#fff6c9"],{speed:3.4,up:1,size:.12,life:.35,gravity:0});break;case"power":case"heal":n.burst(s.x,s.y+1,0,34,["#8ff5e0","#ffffff","#ffd76a"],{speed:6,up:2,life:.8,gravity:2});break;case"smash":n.burst(...r(t.o),60,["#ff7a2e","#ffe08a","#6d4aa8","#2a1748"],{speed:13,up:5,size:.34,life:.8,gravity:20}),this.shake=Math.max(this.shake,.35);break;case"bellbreak":n.burst(s.x,s.y+1,0,50,["#8ff5e0","#ffffff"],{speed:9,up:3,size:.2,life:.8}),this.shake=.5;break;case"hurt":n.burst(s.x,s.y+.9,-.6,50,["#2a1748","#6d4aa8","#ff7a2e"],{speed:9,up:4,size:.34,life:.9,boost:1}),this.shake=.8;break;case"comet":n.burst(s.x,s.y+1,0,70,["#ff4a8a","#ffb25e","#ffffff"],{speed:12,up:2,size:.26,life:.7,gravity:0}),this.shake=.4;break;case"deck":n.burst(s.x,1.7+.1,0,16,["#ffcf7a","#fff6e6"],{speed:5,up:1.6,size:.15,life:.45,gravity:6});break;case"bump":n.burst(s.x+t.dir*.6,s.y+.9,0,14,["#fff1dc","#d8c4b8"],{speed:3.5,up:1.4,size:.15,life:.4,gravity:9,boost:1}),this.shake=Math.max(this.shake,.14);break;case"close":n.burst((s.x+t.o.x)/2,1.1,.4,22,["#4df0d0","#ffffff"],{speed:6,up:1,size:.13,life:.45,gravity:0});break;case"kiteend":n.burst(s.x,s.y+2.2,0,26,["#ff8a7a","#ffd34d","#ffffff"],{speed:5,up:2,size:.2,life:.8,gravity:3});break;case"wind":n.burst(s.x,1,0,80,["#ffffff","#ffd76a","#ff9a4a"],{speed:10,up:4,size:.28,life:1,gravity:2}),this.shake=.6;break;case"over":n.burst(s.x,1.4,0,60,["#8a7a90","#4a3a58"],{speed:3,up:3,size:.45,life:1.7,gravity:-1,boost:.7});break}}render(t,e,{menu:n,moving:s,shop:r=!1,side:a=!1}){this.tick=(this.tick||0)+1,Mn.value+=e;let o=t.hero,l=t.s,c=Mn.value,h=t.over,f=s?t.speed:0,u=oo[this.quality].glow?null:this.halos;u?.begin(),this.world.update(l,e,u,n),this.world.hemi.intensity*=1+.65*this.menu,this.world.sun.intensity*=1-.2*this.menu,this.hero.update(t,e,{idle:n&&!a,dead:h}),this.hush.update(t,e,{idle:n,dead:h});for(let x of t.obstacles){if(x.broken&&x.kind!=="ink")continue;let b=Cm[x.kind]?Cm[x.kind]*zn.smoothstep(l-x.s,.7,3.6):0,C=this.place(x,(x.y??0)-b+(x.kind==="wisp"?Math.sin(c*5+x.id)*.14:0),l);x.kind==="wisp"&&(C.rotation.z=Math.sin(c*2.6+x.phase)*.2)}this.drawDecks(t);let d=0;for(let x of t.items)if(!x.gone)if(x.kind==="spark")u&&l-x.s>-70&&u.add(x.x,x.y,l-x.s,.3,.17,.03,1),d<Pm&&this.sparks.setMatrixAt(d++,Zc.makeRotationY(c*3.4+x.s*.35).setPosition(x.x,x.y+Math.sin(c*3+x.s)*.05,l-x.s));else if(x.kind==="bloom")this.place(x,0,l).scale.setScalar(x.used?1.35:1+Math.sin(c*5)*.05);else{let b=this.place(x,x.y+.15+Math.sin(c*3)*.12,l);b.rotation.y=c*2.2,b.scale.setScalar(1.35)}this.sparks.count=d,this.sparks.instanceMatrix.needsUpdate=!0;for(let[x,b]of this.live)b.userData.seen!==this.tick&&(b.visible=!1,this.kinds[b.userData.kind].free.push(b),this.live.delete(x));if((s||r)&&!h){let x=this.wake;for(this.trail+=e*(t.comet>0?150:(o.rolling>0?70:34)*(x.rate??1));this.trail>1;){this.trail--;let b=t.comet>0,C=x.fall===void 0,A=b?["#ff4a8a","#ffb25e","#fff0c0"]:x.colours,I=b?.8:r?1.5:C?.25:.7,F=(.07+Math.random()*.13)*(b?1:x.size??1);this.particles.emit(o.x+(Math.random()-.5)*I,o.y+.5+Math.random()*1.1,.4,(Math.random()-.5)*1.6,.4+Math.random()*1.4,-f*.45,A[Math.floor(Math.random()*A.length)],F,b?.5:x.life??.5,b?-1.5:x.fall??-1.5)}}if(u){let x=this.hero.power,b=t.comet>0||t.charge>=1;this.hero.root.visible&&x>.04&&u.add(o.x,o.y+(o.rolling>0?.6:1.55),.1,...(b?[.55,.12,.26]:this.hero.is.light).map(C=>C*x),3+(t.comet>0?2.5:0)),u.end()}this.particles.update(e,f*e),this.menu=hs(this.menu,n?1:0,n?4:2.6,e);let p=zn.smoothstep(this.menu,0,1);this.shop=hs(this.shop,r?1:0,6,e),this.side=hs(this.side,a?1:0,5,e),this.camX=hs(this.camX,o.x*.62,9,e),this.camY=hs(this.camY,Math.min(o.y,3)*.42+Math.max(0,o.y-3)*.95,6,e),this.shake=hs(this.shake,0,6,e);let _=dd?0:this.shake,m=this.camera.aspect>1.05,g=p*Math.PI*((m?.86:.93)-this.side*.5),v=6.7-p*(m?2.7:1.7)+this.shop*(m?.3:.9),M=this.camX+Math.sin(g)*v,y=Math.cos(g)*v,T=(3.85+this.camY)*(1-p)+(m?1.45:1.9)*p;if(this.camera.position.set(M+(Math.random()-.5)*_*.5,T+(Math.random()-.5)*_*.5,y),ao.set(this.camX*.9,(1.5+this.camY*.8+this.hero.lift*1.1)*(1-p)+(m?1.15:.35)*p,-6.5*(1-p)),m){let x=p*(1.15+this.shop*.35);ao.x-=Math.cos(g)*x,ao.z+=Math.sin(g)*x}else ao.y-=this.shop*1.95;this.camera.lookAt(ao),this.camera.rotation.z-=dd?0:o.lean*.0014;let S=dd?0:(t.comet>0?17:0)+Math.max(0,f-15)*.42;this.fov=hs(this.fov,this.baseFov+(n?-8:S),4,e),this.camera.fov=this.fov,this.camera.updateProjectionMatrix(),u?(this.renderer.setRenderTarget(null),this.renderer.render(this.scene,this.camera)):(this.glow.strength=hs(this.glow.strength,t.comet>0?1.3:.8,4,e),this.glow.render(this.scene,this.camera))}landName(t){return Hn[this.world.landAt(t)].name}};var v1={metres:[i=>`Run ${i} metres in one run`,!0],unhurt:[i=>`Run ${i} metres without being hit`,!0],haul:[i=>`Pick up ${i} sparks in one run`,!0],points:[i=>`Score ${i} points in one run`,!0],sparks:[i=>`Pick up ${i} sparks`],jump:[i=>`Jump ${i} times`],roll:[i=>`Roll ${i} times`],power:[i=>`Pick up ${i} power-ups`],smash:[i=>`Smash ${i} things as a comet`],comet:[i=>`Become a comet ${i} times`,!1,"Become a comet"],deck:[i=>`Run along ${i} walkways`,!1,"Run along a walkway"],close:[i=>`Dodge at the last moment ${i} times`],bloom:[i=>`Bounce on ${i} flowers`],kite:[i=>`Fly the kite ${i} times`,!1,"Catch a kite and fly"]},pd={far:["metres 300","haul 50","unhurt 400","metres 800","points 5000","haul 150","unhurt 900","metres 1600","points 20000","haul 300","unhurt 1500","metres 2600","points 50000"],many:["sparks 100","jump 30","power 4","roll 25","sparks 500","jump 120","power 15","roll 80","sparks 1500","smash 60","power 40","sparks 3000"],trick:["deck 1","comet 1","close 3","kite 1","bloom 5","smash 12","deck 12","close 12","kite 4","comet 12","bloom 20","close 40","deck 40"]},us=Object.keys(pd),y1=i=>i<100?Math.round(i):i<2e3?Math.round(i/10)*10:Math.round(i/500)*500,M1=Object.fromEntries(us.map(i=>[i,pd[i].filter((t,e,n)=>n.findLastIndex(s=>s.split(" ")[0]===t.split(" ")[0])===e)]));function b1(i,t){let e=pd[i],n=M1[i],s=t-e.length,r=s<0?0:1+Math.floor(s/n.length),[a,o]=(s<0?e[t]:n[s%n.length]).split(" "),l=y1(o*(1+.4*r)),[c,h,f]=v1[a];return{track:i,level:t,kind:a,n:l,once:!!h,text:l===1?f:c(l.toLocaleString("en")),reward:Math.min(250,40+15*t)}}var Kc=class{constructor(t){this.player=t,this.begin()}begin(){this.n={},this.at=Object.fromEntries(us.map(t=>[t,this.mark(t)]))}mark(t){let[e,n]=this.player().goals[t];return{id:this.player().id,level:e,have:n,from:{...this.n}}}count(t){this.n[t]=(this.n[t]??0)+1}now(t,e){let n=this.player();(this.at[t].id!==n.id||this.at[t].level!==n.goals[t][0])&&(this.at[t]=this.mark(t));let{level:s,have:r,from:a}=this.at[t],o=b1(t,s),l=e?{metres:e.s,unhurt:e.unhurt,haul:e.sparks,points:e.score}[o.kind]:0,c=o.once?Math.max(n.goals[t][1],l??0):Math.max(n.goals[t][1],r+(this.n[o.kind]??0)-(a[o.kind]??0));return{...o,have:Math.min(o.n,Math.floor(c))}}list(t=null){return us.map(e=>this.now(e,t))}check(t){let e=[];for(let n of us){let s=this.now(n,t);s.have<s.n||(this.player().goals[n]=[s.level+1,0],this.at[n]=this.mark(n),e.push(s))}return e}keep(t){let e=!1;for(let n of us){let{have:s}=this.now(n,t),r=this.player().goals[n];s>r[1]&&(r[1]=s,e=!0)}return e}};var Br=8,S1=14,Gn=["hand","keys"],w1={runner:"cinder",scarf:"coral",trail:"embers"},E1=1e9,Vi=(i,t=E1)=>Number.isFinite(i)?Math.max(0,Math.min(t,Math.floor(i))):0,co=i=>/^[a-z0-9]{1,16}$/.test(i),en=i=>i&&typeof i=="object"&&!Array.isArray(i)?i:{},jc=(i,t)=>Object.values(i).reduce((e,n)=>e+n[t],0),Ys=()=>Array.from({length:10},()=>Math.floor(Math.random()*36).toString(36)).join(""),ho=i=>[...String(i??"").replace(/[\p{C}\p{Zl}\p{Zp}]/gu,"").replace(/\s+/g," ").trim()].slice(0,S1).join("").trim();function Im(i){let t={};for(let e of Object.keys(en(i)).filter(co).sort().slice(0,200))t[e]=[Vi(i[e]?.[0]),Vi(i[e]?.[1])];return t}function _n(i,t){i=en(i);let e={id:co(t??i.id??"")?t??i.id:Ys(),name:ho(i.name)||"Player",at:Vi(i.at,1e14)};e.owns={};for(let r of["runner","scarf","trail"])e.owns[r]=cs[r].filter(a=>a.price&&en(i.owns)[r]?.includes?.(a.id)).map(a=>a.id);for(let[r,a]of Object.entries(w1))e[r]=e.owns[r].includes(i[r])?i[r]:a;e.levels={};for(let r of cs.upgrade)e.levels[r.id]=Vi(en(i.levels)[r.id],r.prices.length);e.stock={},e.packed={};for(let r of cs.boost)e.stock[r.id]=Im(en(i.stock)[r.id]),e.packed[r.id]=en(i.packed)[r.id]!==!1;e.purse=Im(i.purse),e.practised={hand:!!en(i.practised).hand,keys:!!en(i.practised).keys};let n=!i.tops&&Gn.filter(r=>e.practised[r]),s=en(i.tops);e.tops={};for(let r of Gn)e.tops[r]=Vi(n?.length===1&&n[0]===r?i.best:s[r]);e.best=Math.max(Vi(i.best),...Object.values(e.tops)),e.goals={};for(let r of us)e.goals[r]=[Vi(en(i.goals)[r]?.[0],9999),Vi(en(i.goals)[r]?.[1])];return e}var Lm=(i,t)=>{let e={};for(let n of new Set([...Object.keys(i),...Object.keys(t)]))e[n]=[Math.max(i[n]?.[0]??0,t[n]?.[0]??0),Math.max(i[n]?.[1]??0,t[n]?.[1]??0)];return e};function md(i,t){i=_n(i),t=_n(t,i.id);let n={...t.at>i.at||t.at===i.at&&JSON.stringify(t)>JSON.stringify(i)?t:i,best:Math.max(i.best,t.best),purse:Lm(i.purse,t.purse),owns:{},levels:{},stock:{},tops:{},goals:{},practised:{}};for(let s of Object.keys(i.owns))n.owns[s]=[...i.owns[s],...t.owns[s]];for(let s of Object.keys(i.levels))n.levels[s]=Math.max(i.levels[s],t.levels[s]);for(let s of Object.keys(i.stock))n.stock[s]=Lm(i.stock[s],t.stock[s]);for(let s of Gn)n.tops[s]=Math.max(i.tops[s],t.tops[s]);for(let s of us){let[r,a]=[i.goals[s],t.goals[s]];n.goals[s]=r[0]>a[0]||r[0]===a[0]&&r[1]>a[1]?r:a}for(let s of Object.keys(i.practised))n.practised[s]=i.practised[s]||t.practised[s];return _n(n,i.id)}var ds=i=>Math.max(0,jc(i.purse,0)-jc(i.purse,1)),th=(i,t)=>Math.max(0,jc(i.stock[t],0)-jc(i.stock[t],1)),kr=(i,t,e)=>!Gi(t,e).price||i.owns[t].includes(e),eh=(i,t,e)=>t==="upgrade"?Gi(t,e).prices[i.levels[e]]:Gi(t,e).price,nh=i=>i.best>Math.max(...Object.values(i.tops))?i.best:0,lo=i=>!i.at&&!i.best&&!Object.keys(i.purse).length,gd=i=>{let t=2166136261;for(let e=0;e<i.length;e++)t=Math.imul(t^i.charCodeAt(e),16777619);return(t>>>0).toString(36)},fs=i=>{let t=JSON.stringify(_n(i,i.id));return`${t.length.toString(36)}.${gd(t)}`};function Dm(i){let t=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(i)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");return`EMBER.${t}.${gd(t)}`}function T1(i){let[,t,e]=/EMBER\.([\w-]+)\.([0-9a-z]+)/.exec(String(i).replace(/\s+/g,""))??[];if(!t||gd(t)!==e)return null;try{let n=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g,"+").replace(/_/g,"/")),s=>s.charCodeAt(0))));return co(n?.id??"")?_n(n):null}catch{return null}}var Qc=class{constructor(t,{now:e=Date.now}={}){this.store=t,this.now=e,this.onchange=()=>{},this.device=t.get("device",null),co(this.device??"")||(this.device=Ys(),t.set("device",this.device),t.get("device",null)!==this.device&&(this.device="visitor")),this.kept=this.device!=="visitor",this.read(en(t.get("players",null)))}read(t){this.owner=typeof t.owner=="string"?t.owner:null,this.gone=Object.fromEntries(Object.keys(en(t.gone)).filter(co).map(e=>[e,!0])),this.players=(Array.isArray(t.players)?t.players:[]).map(e=>_n(e)).filter(e=>!this.gone[e.id]),this.players.length||(this.players=[this.first()]),this.id=t.id,this.me||(this.id=this.players[0].id)}first(){let t=this.store,e=Vi(t.get("best",0));return _n({id:Ys(),name:"Player 1",best:e,at:e?this.now():0,practised:{hand:t.get("practised-hand",!1),keys:t.get("practised-keys",!1)}})}get me(){return this.players.find(t=>t.id===this.id)}save(t=!0){t&&(this.me.at=this.now()),this.keep(),this.onchange()}keep(){this.stale||this.store.set("players",{id:this.id,owner:this.owner,players:this.players,gone:this.gone})}arrive(t){this.owner=t;let e=en(this.store.get(`left-${t}`,null));for(let n of Array.isArray(e.players)?e.players:[])this.settle(this.absorb(n));Object.assign(this.gone,en(e.gone)),this.store.set(`left-${t}`,null),this.keep()}leave(t){t&&this.store.set(`left-${this.owner}`,{players:this.players,gone:this.gone}),this.owner=null,this.gone={},this.players=[_n({id:Ys(),name:"Player 1"})],this.id=this.players[0].id,this.keep()}settle(t){let{me:e}=this;e===t||!lo(e)||(this.players=this.players.filter(n=>n!==e),this.id=t.id)}reread(){let t=en(this.store.get("players",null));if((t.owner??null)!==this.owner)return this.stale=!0,!1;for(let e of Object.keys(en(t.gone)))this.gone[e]||this.remove(e,"cloud");for(let e of Array.isArray(t.players)?t.players:[])this.gone[e.id]||this.settle(this.absorb(e));return this.onchange("cloud"),!0}add(t){if(t=ho(t),!t||this.players.length>=Br)return!1;let e=_n({id:Ys(),name:t});return this.players.push(e),this.id=e.id,this.save(),!0}choose(t){this.players.some(e=>e.id===t)&&(this.id=t,this.save())}rename(t){return t=ho(t),t?(this.me.name=t,this.save(),!0):!1}remove(t,e){this.gone[t]=!0,this.players=this.players.filter(n=>n.id!==t),this.players.length||(this.players=[_n({id:Ys(),name:"Player 1"})]),this.me||(this.id=this.players[0].id),this.keep(),this.onchange(e)}absorb(t){let e=_n(t),n=this.players.findIndex(s=>s.id===e.id);return n<0?this.players.push(e):this.players[n]=md(this.players[n],e),this.players.find(s=>s.id===e.id)}useCode(t){let e=T1(t);if(!e)return null;this.gone[e.id]&&(e.id=Ys());let n=this.players.some(s=>s.id===e.id);return!n&&this.players.length>=Br&&!lo(this.me)?null:(!n&&lo(this.me)&&(this.players=this.players.filter(s=>s!==this.me)),this.id=this.absorb(e).id,this.save(),this.me)}count(t,e,n){(t[this.device]??=[0,0])[e]+=n}earn(t){t>0&&(this.count(this.me.purse,0,Math.floor(t)),this.save())}score(t,e){let{me:n}=this,s=t>n.tops[e];return s&&(n.tops[e]=Math.floor(t),n.best=Math.max(n.best,n.tops[e]),this.save()),s}sortBest(t){let e=nh(this.me);e&&(this.me.tops[t]=e,this.save())}buy(t,e){let n=this.me,s=eh(n,t,e);if(s===void 0||ds(n)<s)return!1;if(t==="boost")this.count(n.stock[e],0,1),n.packed[e]=!0;else if(t==="upgrade")n.levels[e]++;else{if(kr(n,t,e))return!1;n.owns[t].push(e),n[t]=e}return this.count(n.purse,1,s),this.players[this.players.indexOf(n)]=_n(n),this.save(),!0}wear(t,e){kr(this.me,t,e)&&(this.me[t]=e,this.save())}pack(t,e){this.me.packed[t]=e,this.save()}has(t){return this.me.packed[t]&&th(this.me,t)>0}use(t){let e=this.me;return this.has(t)?(this.count(e.stock[t],1,1),this.save(),!0):!1}};var A1=i=>new Promise((t,e)=>setTimeout(()=>e(Object.assign(new Error("timed out"),{code:"slow"})),i)),bn=(i,t=2e4)=>Promise.race([i,A1(t)]),xd=["auth/user-token-expired","auth/user-disabled","auth/user-not-found","auth/invalid-user-token","auth/invalid-refresh-token"],R1=["permission-denied","not-found","failed-precondition","invalid-argument"],Nm=[4,10,20,40,60],C1=50,_d={hand:"leaderboard",keys:"swipeboard"},P1=5e6,Um=i=>JSON.stringify([i.name,i.runner,i.score]),Fm=i=>{let{name:t,runner:e,score:n}=i.data();return{id:i.id,name:ho(t)||"Player",runner:Gi("runner",e)?.id??"cinder",score:Math.max(0,Math.floor(Number(n))||0)}},ih=class{constructor({roster:t,store:e,config:n,load:s=()=>import("./firebase-4UDYEWF6.js"),phone:r=null,tell:a=()=>{}}){Object.assign(this,{roster:t,store:e,config:n,load:s,phone:r,tell:a}),this.saved=n?e.get("cloud",null):null,this.saved&&this.saved.uid!==t.owner&&(this.saved=null);let o=this.saved?.board;o&&(!o.sent||typeof o.sent=="string")&&(o.sent={hand:o.sent,keys:null}),this.busy=!1,this.problem=null,this.tries=0,this.checked=0}get email(){return this.saved?.email??null}get waiting(){return!!this.saved&&this.unsent().length+this.unsentGone().length+this.unsentRows().length>0}get state(){return this.config?this.saved?this.problem??(this.busy?"busy":"saved"):"guest":"off"}unsent(){return this.roster.players.filter(t=>!lo(t)&&this.saved.sent[t.id]!==fs(t))}unsentGone(){return Object.keys(this.roster.gone).filter(t=>this.saved.sent[t]&&this.saved.sent[t]!=="gone")}champion(t){return this.roster.players.reduce((e,n)=>n.tops[t]>e.tops[t]?n:e)}row(t){let e=this.champion(t);return{name:e.name,runner:e.runner,score:Math.min(P1,e.tops[t])}}get joined(){return!!this.saved?.board?.in}wanted(t){let e=this.row(t);return this.joined&&e.score>0?Um(e):null}unsentRows(){let t=this.saved.board;return t?Gn.filter(e=>{let n=this.wanted(e);return n!==(t.sent[e]??null)&&!(n&&t.refused?.[e]===n)}):[]}start(t=700){this.saved&&this.later(t)}changed(){this.saved&&(this.tell(),this.problem!=="expired"&&this.later(1200))}wake(){this.saved&&this.problem!=="expired"&&(this.problem||this.waiting||Date.now()-this.checked>3e4)&&(this.tries=0,this.later(0))}later(t){clearTimeout(this.timer),this.timer=setTimeout(()=>this.sync(),t)}open(t=!1){return this.opening??=(async()=>{let e=await this.load(),{emulator:n,...s}=this.config,r=e.initializeApp(s,{automaticDataCollectionEnabled:!1}),a=e.initializeAuth(r,{persistence:[e.indexedDBLocalPersistence,e.browserLocalPersistence],...t&&!this.phone&&{popupRedirectResolver:e.browserPopupRedirectResolver}}),o=e.getFirestore(r);return n&&(e.connectAuthEmulator(a,n.auth,{disableWarnings:!0}),e.connectFirestoreEmulator(o,...n.firestore)),await a.authStateReady(),{F:e,auth:a,db:o}})().catch(e=>{throw this.opening=null,e}),this.opening}async sync(){if(!this.saved||this.problem==="expired")return;if(clearTimeout(this.timer),this.busy){this.again=!0;return}let t=this.saved;this.busy=!0,this.again=!1,this.tell();let e=0;try{let{F:n,auth:s,db:r}=await bn(this.open());if(this.saved!==t)return;if(s.currentUser?.uid!==t.uid)throw Object.assign(new Error("signed out"),{code:xd[0]});let a=n.collection(r,"accounts",t.uid,"players");await this.pull(n,a,t),(!this.checked||!t.board)&&await this.findRows(n,r,t);for(let o=0;o<4&&this.saved===t&&this.waiting;o++)await this.push(n,r,a,t);if(this.saved!==t)return;this.problem=null,this.tries=0,this.checked=Date.now(),this.waiting&&(e=1200)}catch(n){if(this.saved!==t)return;xd.includes(n?.code)?this.problem="expired":(this.problem=R1.includes(n?.code)?"refused":"offline",this.problem==="refused"&&console.error(n),e=Nm[Math.min(this.tries++,Nm.length-1)]*1e3)}finally{this.busy=!1,this.saved===t&&this.store.set("cloud",t),this.tell(),this.again&&!e&&(e=1),e&&this.saved&&this.later(e)}}async pull(t,e,n){let s=n.seen?t.query(e,t.where("changed",">",t.Timestamp.fromMillis(n.seen-6e4))):e,{docs:r}=await bn(t.getDocs(s));if(this.saved!==n)return;let a=!1,o=null;for(let l of r){let{player:c,gone:h,changed:f}=l.data(),{roster:u}=this;if(n.seen=Math.max(n.seen,f?.toMillis()??0),h){n.sent[l.id]="gone",u.players.some(m=>m.id===l.id)&&(u.remove(l.id,"cloud"),a=!0);continue}let d=_n(c,l.id);if(n.sent[l.id]=fs(d),u.gone[l.id])continue;let p=u.players.find(m=>m.id===l.id);if(p&&fs(p)===fs(d))continue;let _=u.absorb(d);a=!0,(!o||_.at>o.at)&&(o=_)}o&&this.roster.settle(o),a&&(this.roster.keep(),this.roster.onchange("cloud"))}async push(t,e,n,s){let{roster:r}=this;await this.pushRows(t,e,s);for(let a of this.unsentGone())await bn(t.runTransaction(e,async o=>{o.set(t.doc(n,a),{gone:!0,changed:t.serverTimestamp()})})),s.sent[a]="gone";for(let{id:a}of this.unsent()){let o=_n(r.players.find(c=>c.id===a),a),l=await bn(t.runTransaction(e,async c=>{let h=t.doc(n,a),f=await c.get(h),u=f.exists()?f.data():null;if(u?.gone)return null;let d=u?md(o,u.player):o;return c.set(h,{player:d,changed:t.serverTimestamp()}),d}));if(this.saved!==s)return;if(!l){s.sent[a]="gone",r.remove(a,"cloud");continue}s.sent[a]=fs(l),fs(l)!==fs(o)&&r.players.some(c=>c.id===a)&&(r.absorb(l),r.keep(),r.onchange("cloud"))}}async findRows(t,e,n){let s={};if(await Promise.all(Gn.map(async o=>{try{let l=await bn(t.getDoc(t.doc(e,_d[o],n.uid)));s[o]=l.exists()?Um(Fm(l)):null}catch(l){if(l?.code!=="permission-denied")throw l;s[o]=null}})),this.saved!==n)return;let r=n.board??{in:!1,sent:{}},a=Gn.some(o=>r.sent[o]);!r.in&&a||(n.board={in:Gn.some(o=>s[o])||r.in&&!a,sent:s})}async pushRows(t,e,n){for(let s of this.unsentRows()){let r=t.doc(e,_d[s],n.uid),a=this.wanted(s),o=n.board;try{a?await bn(t.setDoc(r,{...this.row(s),changed:t.serverTimestamp()})):await bn(t.deleteDoc(r)),o.sent[s]=a}catch(l){if(l?.code!=="permission-denied"||!a)throw l;(o.refused??={})[s]=a}if(this.saved!==n)return}}join(t){this.saved.board={in:t,sent:this.saved.board?.sent??{}},this.store.set("cloud",this.saved),this.later(0)}async top(t){let e=this.saved,{F:n,auth:s,db:r}=await bn(this.open());if(s.currentUser?.uid!==e?.uid)throw Object.assign(new Error("signed out"),{code:xd[0]});let a=n.collection(r,_d[t]),{score:o}=this.row(t),l=(await bn(n.getDocs(n.query(a,n.orderBy("score","desc"),n.limit(C1))))).docs.map(Fm),c=l.findIndex(h=>h.id===e.uid)+1;return!c&&this.joined&&o&&(c=1+(await bn(n.getCount(n.query(a,n.where("score",">",o),n.orderBy("score","desc"),n.limit(1e3))))).data().count),{at:Date.now(),rows:l,place:c}}ready(){this.config&&!this.saved&&this.open(!0).catch(()=>{})}async signIn(){let t;if(this.phone){let e=await this.phone.pick(this.config.webClientId),{F:n,auth:s}=await bn(this.open());({user:t}=await bn(n.signInWithCredential(s,n.GoogleAuthProvider.credential(e))))}else{let{F:e,auth:n}=await bn(this.open(!0)),s=new e.GoogleAuthProvider;s.setCustomParameters({prompt:"select_account"}),{user:t}=await e.signInWithPopup(n,s,e.browserPopupRedirectResolver)}await this.enter(t)}async enter({uid:t,email:e}){let{roster:n}=this;(n.owner!==t||!this.saved)&&(n.owner&&n.owner!==t&&n.leave(!0),n.arrive(t),this.saved={uid:t,email:e,seen:0,sent:{}}),this.saved.email=e,this.problem=null,this.store.set("cloud",this.saved),await Promise.race([this.sync(),new Promise(s=>setTimeout(s,4e3))])}async signOut(){this.waiting&&this.problem!=="expired"&&await Promise.race([this.sync(),new Promise(e=>setTimeout(e,6e3))]);let t=this.waiting;clearTimeout(this.timer),this.roster.leave(t),this.saved=null,this.problem=null,this.store.set("cloud",null),this.roster.onchange("cloud"),this.tell();try{let{F:e,auth:n}=await bn(this.open(),5e3);await e.signOut(n),this.phone?.forget()}catch{}return t}},Om="You closed Google\u2019s window. Press the button to try again.",sh={"auth/popup-closed-by-user":Om,"auth/cancelled-popup-request":Om,"google/cancelled":"No account was picked. Press the button to try again.","google/none":"There\u2019s no Google account on this phone yet. Add one in the phone\u2019s settings, or play as a guest.","google/missing":"Signing in needs Google Play services, and they\u2019re missing or too old on this phone. Update them in the Play Store, or play as a guest.","auth/popup-blocked":"Your browser stopped Google\u2019s window from opening. Allow pop-ups for this page, then try again.","auth/network-request-failed":"No internet. You need it once, to sign in. Until then you can play as a guest.","auth/user-disabled":"This account has been turned off.","auth/too-many-requests":"Too many tries. Wait a few minutes, then try again.",slow:"The connection is too slow right now. Try again in a moment.","auth/operation-not-allowed":"Google sign-in isn\u2019t turned on in Firebase yet.","auth/configuration-not-found":"Google sign-in isn\u2019t turned on in Firebase yet.","auth/unauthorized-domain":"This web address isn\u2019t on the list of allowed domains in Firebase yet."};var ye=(i,t,e)=>{let n=document.createElement(i);return t&&(n.className=t),e!==void 0&&(n.textContent=e),n},$s=i=>i.toLocaleString("en"),vd=i=>{let t=ye("span","sparks","");return t.append(ye("i"),$s(i)),t},I1=i=>{let[t,e]=i.colours,n=i.stripes?`repeating-linear-gradient(100deg, ${t} 0 12px, ${e} 12px 24px)`:i.shift?"linear-gradient(100deg, #4df0a0, #4db8ff, #a06bff, #ff7ad0)":`linear-gradient(100deg, ${t}, ${e})`,s=ye("span","ribbon");return s.style.background=n,s},L1=i=>{let t=ye("span","dotted");for(let e=0;e<9;e++){let n=ye("i"),s=7+e*5%4*4;Object.assign(n.style,{background:i.colours[e%i.colours.length],width:`${s}px`,height:`${s}px`,left:`${8+e*37%78}%`,top:`${14+e*53%66}%`}),t.append(n)}return t},D1={bell:'<path d="M24 5a16 16 0 0 1 16 16v17H8V21A16 16 0 0 1 24 5z" fill="#4df0d0"/><path d="M15 32V21a9 9 0 0 1 6-8" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M5 40h38" stroke="#2b1636" stroke-width="5" stroke-linecap="round"/>',jar:'<path d="M13 14h22v5c5 3 6 6 6 11 0 9-5 13-17 13S7 39 7 30c0-5 1-8 6-11z" fill="#fff6e6" stroke="#2b1636" stroke-width="3"/><path d="M14 6h20v8H14z" fill="#2b1636"/><path d="M24 20c1 5 8 7 8 13a8 8 0 0 1-16 0c0-4 4-5 4-8 2 0 3 1 3 2 1-2 1-4 1-7z" fill="#ff4d7d"/>',wind:'<path d="M24 4c1 8 14 12 14 25a14 14 0 0 1-28 0c0-8 6-10 6-17 4 2 5 4 6 7 2-4 3-9 2-15z" fill="#ff5a2a"/><path d="M24 22c0 5 6 6 6 12a6 6 0 0 1-12 0c0-5 6-6 6-12z" fill="#ffe08a"/><path d="M5 20c3-3 3-6 0-9M43 20c-3-3-3-6 0-9" fill="none" stroke="#2b1636" stroke-width="3.5" stroke-linecap="round"/>',lodestone:'<path d="M9 8h10v17a5 5 0 0 0 10 0V8h10v17a15 15 0 0 1-30 0z" fill="#f2452f"/><path d="M9 8h10v8H9zM29 8h10v8H29z" fill="#2b1636"/>',twin:'<path d="M16 8c1 6 9 9 9 18a9 9 0 0 1-18 0c0-6 4-7 4-12 3 1 4 3 4 5 1-3 1-7 1-11z" fill="#ff5a2a"/><path d="M34 14c1 5 8 8 8 15a8 8 0 0 1-16 0c0-5 3-6 3-10 3 1 3 3 4 4 1-2 1-6 1-9z" fill="#ffb52e"/>',luck:'<path d="M24 24c-9 1-15-2-15-8 0-5 7-8 10-3 1 2 4 6 5 11 1-5 4-9 5-11 3-5 10-2 10 3 0 6-6 9-15 8zM24 24c-7 2-11 6-10 11 1 4 7 4 8-1 1-3 1-6 2-10 1 4 1 7 2 10 1 5 7 5 8 1 1-5-3-9-10-11z" fill="#3fa35a"/><path d="M24 26c0 6 2 12 6 16" fill="none" stroke="#2b6b3c" stroke-width="3.5" stroke-linecap="round"/>'},N1=i=>{let t=ye("span","sign");return t.innerHTML=`<svg viewBox="0 0 48 48" aria-hidden="true">${D1[i.id]}</svg>`,t},Bm=[["runner","Runners",["runner"]],["scarf","Scarves",["scarf"]],["trail","Trails",["trail"]],["gear","Gear",["boost","upgrade"]]],rh=class{constructor({roster:t,stage:e,sound:n}){Object.assign(this,{roster:t,stage:e,sound:n,tab:"runner",on:null});for(let[s,r]of Bm){let a=ye("button","",r);a.type="button",a.dataset.tab=s,a.addEventListener("click",()=>this.show(s)),Y("tabs").append(a)}Y("dealgo").addEventListener("click",()=>this.act()),Y("dealpack").addEventListener("click",()=>{let s=this.on;t.pack(s.id,!t.me.packed[s.id]),this.draw()})}get pictures(){return this.shots??=this.stage.portraits(cs.runner.map(t=>t.id))}show(t=this.tab){this.tab=t;let e=this.roster.me,n=Bm.find(([r])=>r===t)[2];this.goods=n.flatMap(r=>cs[r].map(a=>({...a,shelf:r,item:a}))),this.on=this.goods.find(r=>e[r.shelf]===r.id)??this.goods[0];let s=Y("goods");s.replaceChildren(...this.goods.map(r=>{let a=ye("button","good");if(a.type="button",r.shelf==="runner"){let o=ye("img");o.src=this.pictures[r.id],o.alt="",a.append(o)}else a.append({scarf:I1,trail:L1}[r.shelf]?.(r)??N1(r));return a.append(ye("b","",r.name),ye("small")),a.addEventListener("click",()=>{this.on=r,this.sound("tick"),this.draw()}),r.card=a,a})),s.scrollTop=0,this.draw()}preview(){let{me:t}=this.roster,e=n=>Gi(n,this.on?.shelf===n?this.on.id:t[n]);this.stage.hero.wear(e("runner").id,e("scarf")),this.stage.wake=e("trail")}get side(){return this.tab==="scarf"||this.tab==="trail"}dress(){this.on=null,this.preview()}draw(){let{me:t}=this.roster,e=ds(t),n=this.on;Y("purse").textContent=$s(e);for(let c of Y("tabs").children)c.setAttribute("aria-pressed",c.dataset.tab===this.tab);for(let c of this.goods){let h=c.card.lastChild,f=eh(t,c.shelf,c.id);c.card.setAttribute("aria-pressed",c===n);let u="";if(c.shelf==="boost"){let d=th(t,c.id);u=d?`You have ${d}`:""}else c.shelf==="upgrade"?u=f===void 0?"Full":t.levels[c.id]?`Level ${t.levels[c.id]}`:"":t[c.shelf]===c.id?u="Wearing":kr(t,c.shelf,c.id)&&(u="Yours");c.card.classList.toggle("worn",u==="Wearing"),h.replaceChildren(u||vd(f))}let s=eh(t,n.shelf,n.id),r=Y("dealgo"),a=Y("dealpack"),o=!["boost","upgrade"].includes(n.shelf)&&kr(t,n.shelf,n.id);Y("dealname").textContent=n.name,Y("dealtext").textContent=n.text,r.disabled=!1,o?(r.disabled=t[n.shelf]===n.id,r.textContent=r.disabled?"Wearing":n.shelf==="runner"?`Play as ${n.name}`:"Wear it"):s===void 0?(r.disabled=!0,r.textContent="Fully upgraded"):e<s?(r.disabled=!0,r.textContent=`${$s(s-e)} more sparks needed`):r.replaceChildren(n.shelf==="upgrade"?`Upgrade to level ${t.levels[n.id]+1} for `:"Buy for ",vd(s));let l=n.shelf==="boost"&&th(t,n.id)>0;a.style.display=l?"":"none",l&&(a.textContent=t.packed[n.id]?"Packed":"Not packed",a.setAttribute("aria-pressed",t.packed[n.id])),this.preview()}act(){let t=this.on,{me:e}=this.roster;!["boost","upgrade"].includes(t.shelf)&&kr(e,t.shelf,t.id)?(this.roster.wear(t.shelf,t.id),this.sound("good")):this.sound(this.roster.buy(t.shelf,t.id)?"best":"no"),this.draw()}},U1={off:"Accounts are kept on this device. To move one, use its save code.",none:"This browser won\u2019t let the game save. Copy your save code before you leave.",guest:"You\u2019re playing as a guest, so your players are only on this device. Sign in to keep them safe and play them anywhere.",saved:"Everything is saved online.",busy:"Checking for anything new.",waiting:"New progress is on its way online.",offline:"You\u2019re offline. Keep playing: your progress is kept here and goes online by itself later.",refused:"The online save isn\u2019t working right now. Your progress is safe on this device.",expired:"Please sign in again to carry on saving online. Your progress is safe on this device."},F1={busy:"Signed in, checking for changes",saved:"Signed in and saved online",waiting:"Signed in, saving",offline:"Signed in, offline",refused:"Signed in, not saving online",expired:"Sign in again"},ah=class{constructor({roster:t,shop:e,sound:n,cloud:s}){Object.assign(this,{roster:t,shop:e,sound:n,cloud:s,form:null}),Y("addplayer").addEventListener("click",()=>this.open("add")),Y("usecode").addEventListener("click",()=>this.open("code")),Y("signin").addEventListener("click",()=>this.signIn(Y("signnote"),()=>this.open(null))),Y("signout").addEventListener("click",()=>this.open("signout")),Y("nameform").addEventListener("submit",r=>{r.preventDefault(),this.submit()}),Y("formcancel").addEventListener("click",()=>this.open(null))}status(){let{cloud:t,roster:e}=this,n=t.state;n==="saved"&&t.waiting&&(n="waiting"),(n==="off"||n==="guest")&&!e.kept&&(n="none"),Y("saved").textContent=`${t.email&&n!=="expired"?`Signed in as ${t.email}. `:""}${U1[n]}`;let s=!!t.email,r=Y("cloudsign");Y("account").style.display=n==="off"||this.form?"none":"",Y("signin").style.display=!s||n==="expired"?"":"none",Y("signout").style.display=s?"":"none",r.style.display=s?"":"none",r.setAttribute("class",n==="saved"||n==="busy"?"full":""),r.setAttribute("aria-label",F1[n]??"")}show(){this.then=null,Y("signnote").textContent="",this.cloud.ready(),this.open(null)}open(t){if(!t&&this.then){let{then:r}=this;this.then=null,r()}this.form=t;let{me:e}=this.roster,n=Y("nameinput"),s=Y("codeinput");Y("nameform").style.display=t?"":"none",Y("formerror").textContent="",n.parentElement.style.display=t==="add"||t==="rename"?"":"none",s.parentElement.style.display=t==="code"||t==="copy"?"":"none",Y("formgo").disabled=!1,s.readOnly=t==="copy",Y("formtitle").textContent={add:"New player",rename:`Rename ${e.name}`,code:"Use a save code",copy:`${e.name}\u2019s save code`,remove:`Delete ${e.name}?`,signout:"Sign out?"}[t]??"",Y("formtext").textContent={signout:this.cloud.waiting?"Some progress hasn\u2019t gone online yet. It stays on this device and is sent the next time you sign in here.":"Your players are saved online. They leave this device until you sign in again.",code:"Paste a code from another device.",copy:"Paste this into the game on another device. It is a copy from right now, so make a new one after you play more.",remove:`This deletes ${e.name}, ${$s(ds(e))} sparks and everything bought. It can\u2019t be undone.`}[t]??"",Y("formgo").textContent={add:"Add player",rename:"Save name",code:"Use this code",copy:"Copy code",remove:"Delete for good",signout:"Sign out"}[t]??"",Y("formgo").classList.toggle("danger",t==="remove"),n.value=t==="rename"?e.name:"",s.value=t==="copy"?Dm(e):"",this.draw(),(t==="add"||t==="rename")&&(n.focus(),n.select()),t==="code"&&s.focus()}draw(){this.status();let{roster:t}=this;Y("roster").replaceChildren(...t.players.map(n=>{let s=ye("li",n===t.me?"me":""),r=ye("button");r.type="button",r.setAttribute("aria-pressed",n===t.me);let a=ye("img"),o=ye("span","who"),l=ye("small"),c=ye("small","tops");if(a.src=this.shop.pictures[n.runner],a.alt="",l.append(vd(ds(n))),c.append(...wo(n)),o.append(ye("b","",n.name),l,c),r.append(a,o,ye("em","",n===t.me?"Playing":"Switch")),r.addEventListener("click",()=>{n!==t.me&&(t.choose(n.id),this.sound("good"),this.open(null))}),s.append(r),n===t.me&&nh(n)){let h=ye("div","which"),f=(d,p)=>{let _=ye("button","big",p);return _.type="button",_.addEventListener("click",()=>{t.sortBest(d),this.sound("good"),this.draw()}),_},u=ye("div","row");u.append(...Gn.map(d=>f(d,Jr[d]))),h.append(ye("p","",`Your older best is ${$s(nh(n))}, from before the game kept two. How did you play that run?`),u),s.append(h)}if(n===t.me){let h=ye("div","does");for(let[f,u]of[["rename","Rename"],["copy","Save code"],["remove","Delete"]]){let d=ye("button","plain",u);d.type="button",d.addEventListener("click",()=>this.open(f)),h.append(d)}s.append(h)}return s}));let e=t.players.length>=Br;Y("addplayer").disabled=e,Y("addplayer").textContent=e?`Room for ${Br} players`:"Add a player",Y("playerbuttons").style.display=this.form?"none":""}async signIn(t,e){let n=document.querySelectorAll(".google"),s=this.asking={};for(let a of n)a.disabled=!0;t.textContent="Pick your Google account.";let r="";try{await this.cloud.signIn()}catch(a){sh[a?.code]||console.error(a),r=sh[a?.code]??(navigator.onLine?"That didn\u2019t work. Try again in a moment.":sh["auth/network-request-failed"])}for(let a of n)a.disabled=!1;s===this.asking&&(this.sound(r?"no":"good"),t.textContent=r,r||e())}async submit(){if(Y("formgo").disabled)return;let{roster:t,form:e}=this,n=s=>{Y("formerror").textContent=s,this.sound("no")};if(e==="add"&&!t.add(Y("nameinput").value)||e==="rename"&&!t.rename(Y("nameinput").value))return n("Type a name first.");if(e==="code"&&!t.useCode(Y("codeinput").value))return n(t.players.length>=Br?"There is no room. Delete a player first.":"That code isn\u2019t complete. Copy all of it and try again.");if(e==="remove"&&t.remove(t.id),e==="signout"&&(Y("formgo").disabled=!0,Y("formerror").textContent="One moment\u2026",await this.cloud.signOut()),e==="copy"){let s=Y("codeinput");s.focus(),s.select();let r=!1;try{await navigator.clipboard.writeText(s.value),r=!0}catch{try{r=document.execCommand("copy")}catch{}}Y("formerror").textContent=r?"Copied.":"Select the code and copy it.";return}this.sound("good"),this.open(null)}},O1=i=>{let t=Math.round(i/6e4);return t<1?"just now":t<60?`${t} min ago`:t<1440?`${Math.round(t/60)} h ago`:`${Math.round(t/1440)} days ago`},oh=class{constructor({cloud:t,players:e,shop:n,store:s,sound:r}){Object.assign(this,{cloud:t,players:e,shop:n,store:s,sound:r,way:"hand"});for(let a of Y("ways").children)a.addEventListener("click",()=>{r("tick"),this.show(a.dataset.way)});Y("boardgoogle").addEventListener("click",()=>e.signIn(Y("boardnote"),()=>this.show(this.way))),Y("boardjoin").addEventListener("click",()=>{if(this.nameless&&!t.joined)return this.rename(this.nameless.id,this.way);t.join(!t.joined),r("good"),this.draw()})}get lists(){let t=this.store.get("boards",null);return t&&t.uid===this.cloud.saved?.uid?t:{}}get list(){return this.lists[this.way]??null}get old(){let{list:t}=this;return!t||Date.now()-t.at>6e4||t.mine!==JSON.stringify(this.cloud.saved.board)}show(t="hand"){this.cloud.ready(),this.way=t,this.trouble="",Y("boardnote").textContent="",Y("board").scrollTop=0,this.draw(),this.fetch()}async fetch(){let{cloud:t}=this,e=t.saved?.uid;if(!e||this.busy||t.problem==="expired"||!this.old||t.busy||t.unsentRows().length&&!t.problem)return;this.busy=!0;let{way:n}=this,s=JSON.stringify(t.saved.board),r="";try{let a={mine:s,...await t.top(n)};this.store.set("boards",{...this.lists,uid:e,[n]:a})}catch(a){r=a?.code==="permission-denied"?"This leaderboard isn\u2019t open yet.":"You\u2019re offline.",a?.code==="permission-denied"&&console.error(a)}if(this.busy=!1,n!==this.way)return this.fetch();this.trouble=r,this.draw()}async peek(t){let{cloud:e,lists:n}=this,s=e.saved?.uid;if(!(!s||this.busy||e.problem||!navigator.onLine||Date.now()-(n[t]?.at??0)<6*36e5))try{let r={mine:"",...await e.top(t)};e.saved?.uid===s&&this.store.set("boards",{...this.lists,uid:s,[t]:r})}catch{}}status(){this.open&&(this.draw(),this.fetch())}get nameless(){let{cloud:t,way:e}=this,n=Gn.map(s=>t.champion(s)).filter((s,r)=>s.tops[Gn[r]]);return(n.length?n:[t.champion(e)]).find(s=>/^Player( \d+)?$/.test(s.name))}get open(){return document.body.dataset.screen==="board"}draw(){let{cloud:t,list:e}=this,n=!!t.saved&&t.problem!=="expired",s=t.row(this.way),r=e?.rows??[];for(let l of Y("ways").children)l.setAttribute("aria-pressed",l.dataset.way===this.way);Y("ways").style.display=n||t.saved?"":"none";let a=(l,c,h)=>{let f=ye("li",h?"me":""),u=ye("img");return u.src=this.shop.pictures[c.runner],u.alt="",f.append(ye("em","",l>1e3?"1,000+":$s(l)),u,ye("b","",c.name),ye("span","points",$s(c.score))),f};Y("board").replaceChildren(...r.map((l,c)=>a(c+1,l,l.id===t.saved.uid)));let o=t.joined&&e?.place>r.length&&s.score;Y("boardme").replaceChildren(...o?[a(e.place,s,!0)]:[]),Y("boardgoogle").style.display=n?"none":"",Y("boardjoin").style.display=n?"":"none",Y("boardjoin").className=t.joined?"plain":"big",Y("boardjoin").textContent=t.joined?"Take me off the leaderboards":this.nameless?"Pick a name to join":`Join as ${s.name}`,Y("boardask").textContent=n?t.saved.board?.refused?.[this.way]?"Your score can\u2019t be shown on the leaderboard right now. It\u2019s still saved.":t.joined?s.score?"":this.way==="hand"?"You\u2019re in. Finish a run with your hand and it shows up here.":"You\u2019re in. Finish a run with swipes or keys and it shows up here.":`Everyone who plays will see ${this.nameless?"your player\u2019s name":`the name ${s.name}`}, the runner and the best scores. Your email is never shown.`:t.saved?"Please sign in again to see the latest.":"Sign in with Google to see the best runs and add yours.",Y("boardnews").textContent=n?this.trouble&&e?`${this.trouble} This list is from ${O1(Date.now()-e.at)}.`:this.trouble?`${this.trouble}${/offline/.test(this.trouble)?" The list appears when you\u2019re back.":""}`:e?r.length?"":"Nobody is here yet. Be the first.":"Fetching the best runs.":""}};var lh={apiKey:"AIzaSyCMG5KgCnJsaOD4omQlFf8OrTGD8P4zGWg",authDomain:"project-347f7885-1e1f-4ad4-884.firebaseapp.com",projectId:"project-347f7885-1e1f-4ad4-884",appId:"1:577104762902:web:ef9ca4a2a3143e01dd7d37",webClientId:"577104762902-4no8dmk7jr6pcajnjtl7hkieugugt5au.apps.googleusercontent.com"};var ch=window.EmberCam,km=i=>Object.assign(new Error(i),{code:i}),hh=null;ch?.google&&(window.emberGoogle={token:i=>hh?.ok(i),failed:i=>hh?.no(km(`google/${i}`))});var zm=ch?.google?{pick:i=>new Promise((t,e)=>{hh?.no(km("google/cancelled")),hh={ok:t,no:e},ch.google(i)}),forget:()=>ch.googleOut()}:null;var Hm=document.documentElement.dataset.offline,yd=null,uh=!1;function Gm(i){if(!Hm||!navigator.serviceWorker)return;let{serviceWorker:t}=navigator;uh=!!t.controller,t.addEventListener("controllerchange",()=>{uh&&location.reload(),uh=!0}),t.register(Hm,{updateViaCache:"none"}).then(e=>{let n=()=>{e.waiting&&uh&&(yd=e.waiting,i()&&Md())};n(),e.addEventListener("updatefound",()=>e.installing?.addEventListener("statechange",n));let s=Date.now();document.addEventListener("visibilitychange",()=>{!document.hidden&&Date.now()-s>36e5&&(s=Date.now(),e.update().catch(()=>{}))})}).catch(()=>{})}function Md(){yd?.postMessage("go"),yd=null}var $e={get(i,t){try{return JSON.parse(localStorage.getItem(`ember-${i}`))??t}catch{return t}},set(i,t){try{localStorage.setItem(`ember-${i}`,JSON.stringify(t))}catch{}}},$m=location.hash.includes("debug"),Oe=new So,pe=new bo,Nn=bh?new yo:new Js,gs=new _o({sensitivity:$e.get("sens",1)}),Un;try{Un=new Jc(Y("stage"),{look:$e.get("look","auto"),tier:$e.get("tier",null),onTier:i=>$e.set("tier",i)})}catch(i){throw console.error(i),Oe.screen("broken"),i}var be=new Qc($e),Td=i=>{pe.start(),pe.fx(i)},Xi=new rh({roster:be,stage:Un,sound:Td}),vi=new ih({roster:be,store:$e,config:lh,phone:zm,tell:()=>{_i.status(),xs.status()}}),_i=new ah({roster:be,shop:Xi,sound:Td,cloud:vi}),xs=new oh({cloud:vi,players:_i,shop:Xi,store:$e,sound:Td}),B1={show(){Y("senswrap").style.display=Yi||Nn.stream||Je==="hand"||be.me.practised.hand?"":"none",Y("drill").checked=fo}},Xr={shop:Xi,players:_i,board:xs,settings:B1},zr=new Zs({warmup:!0}),ee="menu",fh="menu",bd=0,Je="keys",Ht=new Zs({warmup:!0}),dh="",ph=0,Zm=null,Vn=null,Hr=0,Sd=!1,Vr=0,Ad=!1,ps=0,Jm=0,fo=!1,uo=[],wd=0,ms=new Kc(()=>be.me),mh=()=>performance.now()/1e3;function Sn(i){ee=i,Oe.screen(i),pe.duck(i==="paused"||i==="over"),i==="menu"&&(pe.mood(0),pe.land(0),Md()),["menu","paused","over"].includes(i)&&jm(),["menu","welcome"].includes(i)?k1():["calibrate","warmup","run"].includes(i)&&Qm()}var Km=()=>Ht.warmup?null:Ht;function jm(){Oe.goals(ms.list(Km()))}var Wi=null;async function Qm(){if(!(Wi||bh||!navigator.wakeLock)){Wi="asking";try{let i=await navigator.wakeLock.request("screen");if(!Wi)return i.release();Wi=i,i.addEventListener("release",()=>{Wi===i&&(Wi=null)})}catch{Wi=null}}}function k1(){Wi?.release?.(),Wi=null}var t0=i=>{$e.get("buzz",!0)&&navigator.vibrate?.(i)};function e0(){let{me:i}=be;Oe.set("myname",i.name),Oe.set("mysparks",ds(i).toLocaleString("en")),document.body.classList.toggle("played",!!i.best||Object.values(i.practised).some(Boolean)),document.body.classList.toggle("handy",i.practised.hand),Y("bestline").replaceChildren(...i.best?wo(i):[])}be.onchange=i=>{if(e0(),ee==="menu"&&jm(),i!=="cloud")return vi.changed();ee==="shop"?Xi.draw():Xi.dress(),ee==="players"&&!_i.form&&_i.draw(),xs.status()};function gh(){let i=Ht.sparks-bd;bd=Ht.sparks,ms.keep(Km())&&!i&&be.save(),be.earn(i)}function _s(i){pe.start(),Xr[ee]||(fh=ee),Sn(i),Xr[i].show()}function z1(){vi.ready(),Sn("welcome")}function n0(){$e.set("welcomed",!0),ee==="welcome"&&Sn("menu")}xs.rename=(i,t)=>{be.choose(i),_s("players"),_i.open("rename"),_i.then=()=>{_s("board"),xs.show(t)}};function qr(){Xi.dress(),Sn(fh==="paused"&&Ht.over?"menu":fh)}function i0(){Ht.gear.bell=be.use("bell"),Ht.gear.jar=be.use("jar"),Ht.gear.start=be.use("start")}function s0(){let i=be.me.tops[Je];uo=[...(xs.lists[Je]?.rows??[]).filter(e=>e.id!==vi.saved?.uid&&e.score!==i).map(e=>({name:e.name,score:e.score})),...i?[{score:i}]:[]].sort((e,n)=>e.score-n.score),wd=-9}function H1(){let i=n=>n.toLocaleString("en"),t=null;for(;uo.length&&Ht.score>uo[0].score;)t=uo.shift();if(t&&(wd=Ht.time,Oe.rival(t.name?`You passed ${t.name}!`:"Your best run yet!",!0),pe.fx(t.name?"pass":"goal")),Ht.time-wd<2.2)return;let[e]=uo;Oe.rival(e?e.name?`Next: ${e.name}, ${i(e.score)}`:`Your best: ${i(e.score)}`:"")}var r0=i=>(bd=0,new Zs({warmup:i,gear:{...Am(be.me),wind:be.has("wind")}}));function vs(){if(gh(),be.stale)return location.reload();Nn.stop(),document.body.classList.remove("hand"),Je="keys",Un.reset(),Ht=r0(!0),ms.begin(),Oe.hud(Ht),e0(),Sn("menu")}function po(i){gh(),Un.reset(),Ht=r0(i),ms.begin(),s0(),Oe.rival(""),xs.peek(Je),i||(i0(),Ht.outfit()),Oe.hud(Ht),dh="",Vr=0,Y("count").textContent="",Y("flaretext").textContent=Je==="hand"?"Fist":Yi?"Comet":"Space",pe.mood(1),pe.land(0),i?(ps=-1,Sn("warmup"),a0()):Sn("run")}var G1={NotAllowedError:"The camera is blocked for this page. If you just allowed it, press the button again. You can still play without it.",NotFoundError:"No camera was found. Plug one in, or play without it.",NotReadableError:"Another app is using the camera. Close it, then try again.",Unsupported:"This page can\u2019t reach a camera. Open the game over https or on localhost, or play without it."},Wr=0;async function V1(){pe.start();let i=++Wr;Y("loadbar").style.width="0",Y("loadtext").textContent="Choose Allow when your browser asks.",Sn("loading");try{if(await Nn.start(t=>{Y("loadbar").style.width=`${t*100}%`,Y("loadtext").textContent=t<1?`Fetching the hand tracker, ${Math.round(t*100)}%`:"Almost ready"}),i!==Wr)return ee==="menu"&&Nn.stop();Je="hand",document.body.classList.add("hand"),gs.reset(),Vn=null,Sn("calibrate")}catch(t){if(i!==Wr)return;console.error(t),vs(),Y("menunote").textContent=G1[t.name]??"The hand tracker didn\u2019t start on this device. You can still play without it.",Y("menunote").classList.add("bad")}}function W1(){pe.start(),Wr++,Je="keys",po(fo||!be.me.practised.keys)}function mo(i,t){ee==="run"&&(Y("pausetitle").textContent=i??"Paused",Y("pausetext").textContent=t??(Je==="hand"?"":Yi?"Swipe to steer, jump and roll.":"Arrow keys steer, jump and roll. Space is the comet."),Sn("paused"))}function Rd(){ee==="paused"&&(Ad=!1,Sn("run"),Vr=mh()+1.8)}function X1(){let i=be.me.tops[Je],t=Ht.sparks,e=be.score(Ht.score,Je);gh(),Y("overtitle").textContent=e?"New best run":"Snuffed out",Y("final").textContent=Ht.score.toLocaleString("en"),Y("overtext").textContent=`${Math.floor(Ht.s).toLocaleString("en")} metres${e||!i?"":`. Your best ${Jr[Je].toLowerCase()} is ${i.toLocaleString("en")}`}. You picked up ${t.toLocaleString("en")} sparks and have ${ds(be.me).toLocaleString("en")} to spend.`,Y("againtext").textContent=Je==="hand"?"Hold a fist to run again":"Run again",Hr=0,Sd=!1,pe.mood(0),pe.fx(e?"best":"over"),setTimeout(()=>{Ht.over&&ee==="run"&&Sn("over")},1100)}var q1={hand:[["right","Slide your hand right"],["left","Now all the way left"],["up","Lift it quickly to jump"],["down","Drop it quickly to roll"],["fist","Close your fist to become a comet"]],keys:[["right","Press the right arrow"],["left","Press the left arrow"],["up","Up arrow jumps"],["down","Down arrow rolls"],["fist","Space turns you into a comet"]],touch:[["right","Swipe right"],["left","Swipe left"],["up","Swipe up to jump"],["down","Swipe down to roll"],["fist","Tap the comet button"]]},Ed=()=>q1[Je==="hand"?"hand":Yi?"touch":"keys"];function a0(){ps++,Jm=mh();let i=Ed();if(Y("coachdots").innerHTML=i.map((t,e)=>`<i class="${e<ps?"on":""}"></i>`).join(""),ps>=i.length)return o0();Y("coachart").innerHTML=wh(i[ps][0]),Y("coachtext").textContent=i[ps][1]}function o0(){fo=!1,be.me.practised[Je]=!0,be.save(),i0(),Ht.endWarmup(),Sn("run"),Oe.toast("Run!"),pe.fx("charged")}function l0(i){ee!=="warmup"||ps>=Ed().length||mh()-Jm<.35||i===Ed()[ps][0]&&(pe.fx("good"),a0())}var Cd=()=>(ee==="run"||ee==="warmup")&&!Vr&&!Ht.over,Pd=i=>{Je!=="hand"&&c0(i)};function c0(i){Cd()&&(i==="left"?Ht.left():i==="right"?Ht.right():i==="up"?Ht.jump():i==="down"?Ht.roll():i==="fist"&&Ht.flare(),l0(i))}Y("cam").prepend(Nn.view);Nn.onlost=()=>{vs(),Y("menunote").textContent="The camera stopped. Try your hand again, or play without it.",Y("menunote").classList.add("bad")};Nn.onhand=(i,t,e)=>{gs.lead=Math.min(.13,Math.max(.045,Nn.lag+(Nn.native?0:.035)));let n=gs.update(i,t,e);Zm={landmarks:i,hand:n};let s=Y("cam"),r=ph;n&&(ph=e),s.classList.toggle("lost",!n);let a=0;if(ee==="calibrate")a=Y1(i,t,e);else if(n){if(Cd()){n.lane!==Ht.hero.lane&&(Ht.setLane(n.lane),l0(n.lane===2?"right":n.lane===0?"left":""));for(let l of n.moves)l!=="lane"&&c0(l);n.moves.length&&(s.classList.add("hit"),setTimeout(()=>s.classList.remove("hit"),160))}ee==="over"&&(n.fist||(Sd=!0),Hr=Sd&&n.fist?Hr+Math.min(.1,e-r):0,Hr>=.6&&(Hr=0,po(!1))),ee==="paused"&&Ad&&Rd()}let o=n?n.fist?"Fist":n.vert==="up"?"Jump":n.vert==="down"?"Roll":["Left","Middle","Right"][n.lane]:"Show me your hand";Oe.set("camtext",ee==="calibrate"?n?"Hold it there":"Show me your hand":o),Oe.camera(t,i,n,{progress:a,calibrating:ee==="calibrate",lead:Math.min(.1,Nn.lag),draw:Nn.native?l=>Nn.draw(l):void 0})};function Y1(i,t,e){let n=i&&yh(i,t);if(!(n&&n.curled<=1&&n.x>t*.32&&n.x<t*.68&&n.y>.2&&n.y<.85))return Vn=null,Oe.set("caltitle",n?n.curled>1?"Open your hand wide":"Move your hand nearer the middle":"Hold up one open hand"),0;(!Vn||Math.hypot(n.x-Vn.x,n.y-Vn.y)>.09)&&(Vn={x:n.x,y:n.y,t:e}),Vn.x+=(n.x-Vn.x)*.1,Vn.y+=(n.y-Vn.y)*.1,Oe.set("caltitle","Lovely, keep still");let r=(e-Vn.t)/1.1;return r>=1&&(gs.reset(),gs.calibrate(Vn.x),ph=e,pe.fx("good"),po(fo||!be.me.practised.hand)),Math.min(1,r)}window.emberBack=()=>["menu","welcome","broken"].includes(ee)?!1:(Xr[ee]?qr():ee==="run"&&!Ht.over?mo():(Wr++,vs()),!0);var Vm={ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",ArrowUp:"up",KeyW:"up",ArrowDown:"down",KeyS:"down",Space:"fist"};addEventListener("keydown",i=>{if(!(i.repeat||i.ctrlKey||i.metaKey||i.altKey)){if(Xr[ee]){i.code==="Escape"&&qr();return}if(i.code==="Escape"||i.code==="KeyP")return ee==="paused"?Rd():mo();if(i.code==="KeyM")return Y("mute").click();Cd()&&Vm[i.code]&&(i.preventDefault(),Pd(Vm[i.code]))}});var Gr=null;Y("stage").addEventListener("pointerdown",i=>{Gr={x:i.clientX,y:i.clientY}});addEventListener("pointermove",i=>{if(!Gr)return;let t=i.clientX-Gr.x,e=i.clientY-Gr.y;Math.max(Math.abs(t),Math.abs(e))<28||(Gr=null,Pd(Math.abs(t)>Math.abs(e)?t>0?"right":"left":e>0?"down":"up"))});for(let i of["pointerup","pointercancel"])addEventListener(i,()=>{Gr=null});var Le=(i,t)=>Y(i).addEventListener("click",e=>{e.currentTarget.blur(),t()});Le("playhand",V1);Le("playkeys",W1);Le("loadcancel",()=>{Wr++,vs()});Le("calcancel",vs);Le("skip",o0);Le("pause",()=>mo());Le("resume",Rd);Le("quit",vs);Le("home",vs);Le("opensettings",()=>_s("settings"));Le("pausesettings",()=>_s("settings"));Le("settingsback",qr);Le("openshop",()=>_s("shop"));Le("overshop",()=>_s("shop"));Le("welcomegoogle",()=>{pe.start(),_i.signIn(Y("welcomenote"),n0)});Le("guest",()=>{pe.start(),n0()});Le("openplayers",()=>_s("players"));Le("shopback",qr);Le("playersback",qr);Le("openboard",()=>_s("board"));Le("boardback",qr);Le("again",()=>po(!1));Le("flare",()=>Pd("fist"));var Id=i=>{pe.mute(i),$e.set("muted",i),Y("mute").lastElementChild.textContent=i?"Sound off":"Sound on",Y("mute").setAttribute("aria-pressed",!i)};Le("mute",()=>Id(!pe.muted));Y("sens").value=$e.get("sens",1);Y("sens").addEventListener("input",i=>{gs.sensitivity=Number(i.target.value),$e.set("sens",gs.sensitivity)});Y("look").value=Un.look;Y("look").addEventListener("change",i=>{$e.set("look",i.target.value),Un.setLook(i.target.value)});for(let i of["music","effects"]){let t=$e.get(i,.8);pe.volume(i,t),Y(i).value=t,Y(i).addEventListener("input",e=>{pe.start(),pe.muted&&Id(!1),pe.volume(i,Number(e.target.value)),$e.set(i,pe.loud[i])}),Y(i).addEventListener("change",()=>{i==="effects"&&pe.fx("good")})}Y("buzzwrap").style.display=Yi&&navigator.vibrate?"":"none";Y("buzz").checked=$e.get("buzz",!0);Y("buzz").addEventListener("change",i=>{$e.set("buzz",i.target.checked),t0(40)});Y("drill").addEventListener("change",i=>{fo=i.target.checked});document.addEventListener("visibilitychange",()=>{document.hidden?(mo(),gh()):(vi.wake(),["calibrate","warmup","run","paused"].includes(ee)&&Qm())});addEventListener("online",()=>vi.wake());addEventListener("storage",i=>{i.key==="ember-players"&&!be.reread()&&(Xr[ee]||["menu","welcome"].includes(ee))&&location.reload()});var Wm={charged:()=>Je==="hand"?"Comet ready: make a fist":"Comet ready",multiplier:i=>`\xD7${i.value} points`,bellbreak:()=>"The bell took it",wind:()=>"Second wind"},$1={lodestone:"Lodestone",twin:"Twin flame",bell:"Glass bell",kindling:"Kindling",kite:"Kite"},Xm={hurt:70,bellbreak:45,smash:22,over:[90,60,140],bump:18};function h0(i){Ht.update(i);for(let t of Ht.drain())Un.event(t,Ht),t.type==="over"?X1():t.type==="wind"?(be.use("wind"),pe.fx("best")):pe.fx({notready:"no",multiplier:"good",heal:"power",bellbreak:"hurt",wind:"best"}[t.type]??(t.kind==="kite"?"kite":t.type)),Xm[t.type]&&t0(Xm[t.type]),Ht.warmup||ms.count(t.type==="spark"?"sparks":t.type),Wm[t.type]&&Oe.toast(Wm[t.type](t)),t.type==="power"&&(Oe.toast($1[t.kind]),t.kind==="kite"&&ms.count("kite")),t.type==="close"&&Oe.toast("Close one!");if(!Ht.warmup){let t=Un.landName(Ht.s);t!==dh&&(dh||Ht.s>25)&&(dh=t,Oe.toast(t),pe.land(Un.world.landAt(Ht.s)));for(let e of ms.check(Ht))be.earn(e.reward),Oe.met(e),pe.fx("goal");H1()}pe.mood(Ht.over?0:Ht.comet>0?3:Ht.s>900?2:1)}var qm=performance.now(),Ym=0;function u0(i){requestAnimationFrame(u0);let t=i-qm;if(qm=i,$m&&window.ember.hold)return;let e=Math.min(.05,Math.max(0,t/1e3)),n=mh();ee!=="loading"&&!document.hidden&&Un.watch(t);let s=!1;if(ee==="run"||ee==="warmup"){if(Vr){let l=Math.ceil((Vr-n)/.6);l!==Ym&&(Ym=l,Y("count").textContent=l>0?l:"",pe.fx("tick",l<=0)),l<=0&&(Vr=0)}else{s=!Ht.over;for(let l=e;l>0;l-=1/60)h0(Math.min(l,1/60));Je==="hand"&&ee==="run"&&!Ht.over&&n-ph>.9&&(Ad=!0,mo("Where did your hand go?","Hold it up to the camera and the run carries on."))}Oe.hud(Ht)}ee==="over"&&(Y("fistfill").style.transform=`scaleX(${Math.min(1,Hr/.6)})`);let r=ee==="shop",a=r&&Xi.side,o=ee==="paused"||ee==="settings"&&fh==="paused";a&&(zr.update(e),zr.drain(),zr.s>600&&(zr.s=0)),Un.render(Xr[ee]&&!o?zr:Ht,o?0:e,{menu:!o&&["menu","welcome","loading","calibrate","shop","players","board","settings"].includes(ee),moving:s||a,shop:r,side:a})}Yi&&(Y("playkeys").textContent=Y("playkeys").dataset.touch);Id($e.get("muted",!1));$m&&(window.ember={get sim(){return Ht},set sim(i){Ht=i},get screen(){return ee},get last(){return Zm},stage:Un,reader:gs,tracker:Nn,ui:Oe,roster:be,cloud:vi,board:xs,goals:ms,audio:pe,scout:s0,shopfront:zr,shop:Xi,players:_i,go:Sn,begin:po,advance:h0,hold:!1,draw:(i=1/60,t={menu:!1,moving:!0})=>{Oe.hud(Ht),Un.render(Ht,i,t)}});Xi.dress();vs();lh&&!vi.email&&!$e.get("welcomed",!1)&&z1();requestAnimationFrame(u0);Y("openboard").style.display=lh?"":"none";_i.status();vi.start();Gm(()=>ee==="menu");
