// 室內獨立場景(IS/IG)、材質庫(IM)、電視畫面(SCR)、家具建構元件、門櫃系統與 buildInterior()
/* ---------- 室內格局（依官方傢俱配置參考圖；可切換戶號、樓層） ----------
   A2 圖同時代表 A3（鏡像）、A7（旋轉 180°）、A8（A7 鏡像）；A1、A5、A6、A9 各有自己的圖。
   圖面座標 u（往右）、v（往下），換算成大樓座標（x 往 548 巷側、z 往文化路側）。 */
const IG=new T.Group();IG.position.copy(tower.position);IG.rotation.y=tower.rotation.y;
// 室內獨立一個場景：戶外的太陽與天光不直接照進室內，室內光線只來自窗戶進光（WLP）、室內燈（ILT）與少量環境反射光（IHEMI）
let CSHT=null,CSHM=null;const IS=new T.Scene();IS.add(IG);if(T.RoomEnvironment){const pm=new T.PMREMGenerator(R);IS.environment=pm.fromScene(new T.RoomEnvironment(),.04).texture;pm.dispose()}   // 室內反射（大理石、烤漆、金屬才有光澤）
const IHEMI=new T.HemisphereLight(0xf2f6ff,0x9a8f80,.25);IS.add(IHEMI);
const ISUN=new T.DirectionalLight(0xfff4e0,0);ISUN.castShadow=false;ISUN.shadow.mapSize.set(1024,1024);Object.assign(ISUN.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:32});ISUN.shadow.bias=-0.0008;ISUN.shadow.normalBias=0.025;IS.add(ISUN);IS.add(ISUN.target);
const WLP=[...Array(10)].map(()=>{const l=new T.PointLight(0xf3f6ff,0,10,2);l.shadow.mapSize.set(256,256);l.shadow.bias=-0.004;l.shadow.camera.near=0.15;l.shadow.camera.far=9;IG.add(l);return l});
const BLP=[0,1,2,3].map(()=>{const l=new T.PointLight(0xf6f0e6,0,8,2);IG.add(l);return l});
// 材質：比照官方樣品屋（大理石紋地磚、淺色木地板、暖白牆＋香檳灰飾板、金色收邊、深藍絨布沙發、間接照明）
const IM=(()=>{const M7=(c,o={})=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.75,metalness:0},o));
 let sd=11;const rn=()=>((sd=sd*16807%2147483647)/2147483647);
 const TX=(draw,n=512)=>{const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');draw(g,n);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.anisotropy=4;return t};
 const marble=(base,vein,grout,nv)=>TX((g,n)=>{g.fillStyle=base;g.fillRect(0,0,n,n);
   for(let i=0;i<nv;i++){g.strokeStyle=vein;g.globalAlpha=.12+rn()*.3;g.lineWidth=.6+rn()*2.2;g.beginPath();let x=rn()*n,y=rn()*n;g.moveTo(x,y);
     for(let j=0;j<5;j++){const nx=x+(rn()*.8-.2)*n*.3,ny=y+(rn()-.5)*n*.22;g.quadraticCurveTo(x+(rn()-.5)*70,y+(rn()-.5)*70,nx,ny);x=nx;y=ny}g.stroke()}
   g.globalAlpha=1;if(grout){g.strokeStyle=grout;g.lineWidth=2;g.strokeRect(1,1,n-2,n-2)}});
 const wood=TX((g,n)=>{const P=6;for(let i=0;i<P;i++){const y=i*n/P;g.fillStyle=`hsl(34,${26+rn()*8}%,${73+rn()*7}%)`;g.fillRect(0,y,n,n/P);
   for(let k=0;k<26;k++){g.strokeStyle=`rgba(125,95,65,${.04+rn()*.07})`;g.lineWidth=1;g.beginPath();const yy=y+rn()*n/P;g.moveTo(0,yy);g.bezierCurveTo(n*.3,yy+rn()*4-2,n*.6,yy+rn()*4-2,n,yy);g.stroke()}
   g.fillStyle='rgba(95,72,50,.3)';g.fillRect(0,y,n,1.5);g.fillRect(rn()*n,y,1.5,n/P)}});
 const tm=(map,tile,o={})=>{const m=M7(0xffffff,Object.assign({map},o));m.userData.tile=tile;return m};
 const noise=(base,amp,lines,n=256)=>TX((g,N)=>{g.fillStyle=base;g.fillRect(0,0,N,N);const d=g.getImageData(0,0,N,N),p=d.data;
   for(let i=0;i<p.length;i+=4){const y=(i/4/N)|0,x=(i/4)%N,v=(rn()-.5)*amp+(lines?((x%4<1?-1:0)+(y%4<1?-1:0))*amp*.35:0);p[i]+=v;p[i+1]+=v;p[i+2]+=v}g.putImageData(d,0,0)},n);
 const veneer=(h,sat,l)=>TX((g,n)=>{g.fillStyle=`hsl(${h},${sat}%,${l}%)`;g.fillRect(0,0,n,n);for(let k=0;k<90;k++){const x=rn()*n;g.strokeStyle=`rgba(40,25,12,${.04+rn()*.1})`;g.lineWidth=.5+rn()*1.6;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+rn()*14-7,n*.33,x+rn()*14-7,n*.66,x+rn()*6-3,n);g.stroke()}
   g.fillStyle='rgba(20,12,6,.55)';g.fillRect(0,0,2,n)});
 return{M7,mWall:M7(0xf4f1ec,{side:T.DoubleSide,emissive:0x2e2c29}),mWood:tm(wood,1.2,{roughness:.55}),mWoodD:M7(0xb39a7c,{roughness:.5}),
  mMarble:tm(marble('#ece7df','#857e75','#c9bfb1',22),.8,{roughness:.18}),mTileG:tm(marble('#e2e0dc','#7d7a76','#c9c5bf',22),.6,{roughness:.22}),mTileB:tm(marble('#dcd8d2','#a8a39c','#bdb7ae',8),.45,{roughness:.5}),
  mMarbleW:tm(marble('#f6f4f0','#8f8a84',null,18),1.4,{roughness:.15}),
  mWhite:M7(0xfbfaf7,{roughness:.35}),mFab:M7(0xefe7da,{roughness:1}),mFabG:M7(0x23315c,{roughness:1}),mDark:M7(0x26272b,{roughness:.3,metalness:.3}),mRug:M7(0x9ea6ae,{roughness:1}),
  mGlass:new T.MeshStandardMaterial({color:0xcfe3ee,transparent:true,opacity:.18,roughness:.05,metalness:.2,depthWrite:false,side:T.DoubleSide}),mFrame:M7(0x3a3a3c,{metalness:.5,roughness:.4}),
  mPlant:M7(0x5a7d4c,{roughness:.8}),mPink:M7(0xd9a7a0),mDoor:M7(0xa98761),mSteel:M7(0xd8dadc,{metalness:.4,roughness:.3}),mWater:M7(0xbfe0ea,{roughness:.1}),mCeil:M7(0xfdfcfa,{side:T.DoubleSide,emissive:0x3a3835}),
  mUph:M7(0xdacfbd,{roughness:.95}),mUph2:M7(0xcdbfa9,{roughness:.95}),mVel2:M7(0xc8b8a0,{roughness:.9}),mLeath2:M7(0x9b6b45,{roughness:.42,side:T.DoubleSide}),mThrow:M7(0x8e877e,{roughness:1}),mGold:M7(0xc9a35d,{metalness:.65,roughness:.3,emissive:0x2a1f0a}),
  mLac:M7(0xebe5db,{roughness:.3}),mPanel:M7(0xe2d9ca,{roughness:.6}),mQuartz:M7(0x46474b,{roughness:.25}),mCurt:M7(0xdcd5ca,{roughness:1}),mCurtD:M7(0xd8d0c3,{roughness:1,side:T.DoubleSide}),mMirror:M7(0xf4f7f8,{metalness:.55,roughness:.04}),
  mLed:new T.MeshBasicMaterial({color:0xfff1d2}),
  mWal:tm(veneer(26,38,34),.6,{roughness:.45}),mOak:tm(veneer(34,34,62),.6,{roughness:.5}),
  mLinen:tm(noise('#f3f0ea',18,1),.35,{roughness:1}),mLinenG:tm(noise('#9a948b',22,1),.35,{roughness:1}),mWool:tm(noise('#a3aab1',30,0),.5,{roughness:1}),
  mVel:M7(0x22305c,{roughness:.85}),mLeath:M7(0x9b6b45,{roughness:.42}),mCeram:M7(0xe9e4dc,{roughness:.25}),mGlass2:new T.MeshStandardMaterial({color:0xd9e6ea,transparent:true,opacity:.35,roughness:.05,metalness:.3}),
  mShade:new T.MeshStandardMaterial({color:0xfff6e6,emissive:0xffe3b0,emissiveIntensity:.6,roughness:1,side:T.DoubleSide})}})();
const RBG=new Map();const rgeo=(w,h,d,r)=>{const q=v=>Math.round(v*100)/100;w=Math.max(q(w),.02);h=Math.max(q(h),.02);d=Math.max(q(d),.02);r=Math.min(r,w/2-.005,h/2-.005,d/2-.005);
 const key=w+'|'+h+'|'+d+'|'+q(r);let g=RBG.get(key);if(!g){g=r>.005?new T.RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d);g.userData.keep=1;RBG.set(key,g)}return g};
const DLG=new T.CylinderGeometry(.045,.045,.02,12);DLG.userData.keep=1;
const ILT=[0,1,2].map(i=>{const l=new T.PointLight(0xfff8f0,[.8,.6,.55][i],9,2);IG.add(l);return l});
// 電視螢幕保護程式：幾幅程式繪製的風景，慢慢推移（Ken Burns）並交叉淡入
const SCR=(()=>{const W=512,H=288,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
 const mk=f=>{const c=document.createElement('canvas');c.width=1024;c.height=576;f(c.getContext('2d'),1024,576);return c};
 const sky=(x,h,stops)=>{const gr=x.createLinearGradient(0,0,0,h);stops.forEach(([o,c])=>gr.addColorStop(o,c));x.fillStyle=gr;x.fillRect(0,0,1024,h)};
 const ridge=(x,y0,amp,col,seed,w=1024,h=576)=>{x.fillStyle=col;x.beginPath();x.moveTo(0,h);for(let i=0;i<=w;i+=8){const t=i/w*6.28;x.lineTo(i,y0-amp*(.55*Math.sin(t*1.3+seed)+.3*Math.sin(t*3.1+seed*2)+.15*Math.sin(t*7.7+seed*3)))}x.lineTo(w,h);x.fill()};
 const S=[
  mk((x,w,h)=>{sky(x,h,[[0,'#2d4f8e'],[.55,'#f2a65a'],[.72,'#ffd9a0']]);x.fillStyle='#fff3c4';x.beginPath();x.arc(640,330,38,0,7);x.fill();   // 玉山日出雲海
   ridge(x,300,90,'#3b3f63',1);ridge(x,350,60,'#2b2d4a',4);x.fillStyle='rgba(255,240,230,.85)';for(let i=0;i<26;i++){x.beginPath();x.ellipse(i*44,410+Math.sin(i)*14,70,26,0,0,7);x.fill()}x.fillStyle='#fdf2ea';x.fillRect(0,420,w,h)}),
  mk((x,w,h)=>{sky(x,h*.6,[[0,'#0e2b5c'],[.6,'#ff7e5f'],[1,'#ffc371']]);x.fillStyle='#ffe29a';x.beginPath();x.arc(512,330,46,0,7);x.fill();   // 海邊夕陽
   const gr=x.createLinearGradient(0,345,0,h);gr.addColorStop(0,'#ff9a6b');gr.addColorStop(1,'#13315c');x.fillStyle=gr;x.fillRect(0,345,w,h);
   x.fillStyle='rgba(255,226,154,.6)';for(let i=0;i<18;i++)x.fillRect(512-60+Math.random()*120-i*2,360+i*11,40+i*4,3);ridge(x,350,26,'#1d1b2e',2,300)}),
  mk((x,w,h)=>{sky(x,h,[[0,'#020818'],[.7,'#0b2a3a'],[1,'#0e3b3c']]);x.fillStyle='#fff';for(let i=0;i<220;i++)x.fillRect(Math.random()*w,Math.random()*360,1.5,1.5);   // 極光
   for(let k=0;k<3;k++){const gr=x.createLinearGradient(0,80,0,330);gr.addColorStop(0,'rgba(80,255,170,0)');gr.addColorStop(.6,`rgba(${60+k*40},255,${160-k*20},.35)`);gr.addColorStop(1,'rgba(80,255,170,0)');x.fillStyle=gr;
    x.beginPath();x.moveTo(0,300);for(let i=0;i<=w;i+=16)x.lineTo(i,140+k*30+50*Math.sin(i/140+k));for(let i=w;i>=0;i-=16)x.lineTo(i,330+30*Math.sin(i/170+k));x.fill()}
   ridge(x,430,50,'#06121a',3);x.fillStyle='#0a2230';x.fillRect(0,470,w,h)}),
  mk((x,w,h)=>{sky(x,h,[[0,'#7ec8f0'],[.6,'#d9f0ff']]);ridge(x,250,110,'#8fa9c9',5);ridge(x,330,70,'#5f8a6a',1.5);ridge(x,400,40,'#3f7a3c',3.3);   // 湖光山色
   const gr=x.createLinearGradient(0,420,0,h);gr.addColorStop(0,'#5fa3c9');gr.addColorStop(1,'#2e6b8f');x.fillStyle=gr;x.fillRect(0,420,w,h);
   x.fillStyle='rgba(255,255,255,.35)';for(let i=0;i<40;i++)x.fillRect(Math.random()*w,430+Math.random()*140,30+Math.random()*60,2)})];
 const tex=new T.CanvasTexture(cv);tex.encoding=T.sRGBEncoding;const mat=new T.MeshBasicMaterial({map:tex});mat.__lin=1;
 let last=0;const D=9000,F=1500;
 const view=(img,t,a)=>{const z=1.12+.1*t,sw=1024/z,sh=576/z,ox=(1024-sw)*(t),oy=(576-sh)*.5;g.globalAlpha=a;g.drawImage(img,ox,oy,sw,sh,0,0,W,H)};
 function tick(now){if(now-last<80)return;last=now;const i=Math.floor(now/D)%S.length,t=(now%D)/D;g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,W,H);
  view(S[i],t,1);if(now%D>D-F){view(S[(i+1)%S.length],0,(now%D-(D-F))/F)}g.globalAlpha=1;
  g.strokeStyle='#0a0a0a';g.lineWidth=10;g.strokeRect(0,0,W,H);tex.needsUpdate=true}
 tick(0);return{mat,tick}})();
const IN={R:[],V:[]};

let UD=null;let R3=(()=>{try{return localStorage.getItem('qiaolian-r3')||'bed'}catch(_){return'bed'}})(),INS=(()=>{try{return localStorage.getItem('qiaolian-ins')||'piano'}catch(_){return'piano'}})(),SLD=null,slOpen=false;if(['piano','yq','ep'].includes(R3)){INS=R3;R3='music'}let DIN=(()=>{try{return localStorage.getItem('qiaolian-dining')||((localStorage.getItem('qiaolian-plan')||'fam')==='fam'?'bar':'table')}catch(_){return'table'}})();let BARH=(()=>{try{return localStorage.getItem('qiaolian-barh')||'flat'}catch(_){return'flat'}})(),FRD=(()=>{try{return localStorage.getItem('qiaolian-frd')||'std'}catch(_){return'std'}})();let FAM=(()=>{try{return localStorage.getItem('qiaolian-plan')||'fam'}catch(_){return'fam'}})()==='fam';
const UPLAN=(()=>{const s=.0098,X=u=>-8.3+(u-262)*s,Z=v=>-12.4+(v-128)*s,K=(p,ua,va,xa,za)=>{const s=PLANS[p].s;return(u,v)=>[xa-(u-ua)*s,za-(v-va)*s]};
 return{A7:['A2',(u,v)=>[X(u),Z(v)]],A8:['A2',(u,v)=>[-X(u),Z(v)]],A2:['A2',(u,v)=>[-X(u),-Z(v)]],A3:['A2',(u,v)=>[X(u),-Z(v)]],
  A1:['A1',K('A1',354,225,22.1,12.5)],A5:['A5',K('A5',1402,292,-22.1,12.5)],A9:['A9',K('A9',269,814,22.1,-12.5)],A6:['A6',K('A6',1378,829,-22.1,-12.5)]}})();
let STOR=(()=>{try{const v=localStorage.getItem('qiaolian-stor');return new Set(v==null?['lift','tvc']:v.split(',').filter(x=>x&&x!=='ovh'))}catch(_){return new Set(['lift','tvc'])}})();
let DUST=(()=>{try{return localStorage.getItem('qiaolian-dust')||'line'}catch(_){return'line'}})();
let DCFG=(()=>{try{return JSON.parse(localStorage.getItem('qiaolian-doors')||'{}')}catch(_){return{}}})(),DST={},DSEL=null;const RDOORS=[],CABS=[];
function saveDC(){try{localStorage.setItem('qiaolian-doors',JSON.stringify(DCFG))}catch(_){}}
function buildInterior(F,U){
 for(const o of [...IG.children]){if(o.isLight)continue;IG.remove(o);o.traverse(q=>{if(q.geometry&&!q.geometry.userData.keep)q.geometry.dispose()})}
 SLD=null;const OB=window.__OB=[];const WALLS=[],FLRS=[],TALL=[],WINS=[];const CG=new T.Group();IG.add(CG);IG.userData.CG=CG;   // 天花板（降板、間照、嵌燈、吊燈），俯視時隱藏
 const[pk,PT]=UPLAN[U],P=PLANS[pk],s=P.s,k=1/s,FY=PH+(F-5)*FH,WH=2.8,M=IM,R0=[];
 const box=(w,h,d,m,x,y,z)=>{w=Math.max(w,.01);d=Math.max(d,.01);const g=new T.BoxGeometry(w,h,d),t=m.userData&&m.userData.tile;
   if(t){const uv=g.attributes.uv,F=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]],ox=Math.random(),oy=Math.random();for(let i=0;i<uv.count;i++){const[a,b]=F[(i/4)|0];uv.setXY(i,uv.getX(i)*a/t+ox,uv.getY(i)*b/t+oy)}}
   const o=new T.Mesh(g,m);o.position.set(x,FY+y,z);IG.add(o);return o};
 const rb=(w,h,d,m,x,y,z,r,g=IG)=>{const o=new T.Mesh(rgeo(w,h,d,r),m);o.position.set(x,FY+y,z);g.add(o);return o};
 const R1=(u0,v0,u1,v1,h,m,y=0)=>{const[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1);return box(Math.abs(x1-x0),h,Math.abs(z1-z0),m,(x0+x1)/2,y+h/2,(z0+z1)/2)};
 const RR=(u0,v0,u1,v1,h,m,y=0,r=.04)=>{const[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1);if(y<1&&y+h>.3)OB.push([u0,v0,u1,v1,null,m,h,y]);return rb(Math.abs(x1-x0),h,Math.abs(z1-z0),m,(x0+x1)/2,y+h/2,(z0+z1)/2,r)};
 const cbox=(w,h,d,m,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,FY+y,z);CG.add(o);return o};
 const cyl=(r0,r1,h,m,x,y,z,g=IG)=>{const o=new T.Mesh(new T.CylinderGeometry(r0,r1,h,20),m);o.position.set(x,FY+y,z);g.add(o);return o};
 const deco=(u0,v0,u1,v1,room)=>{const[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1),xa=Math.min(x0,x1),xb=Math.max(x0,x1),za=Math.min(z0,z1),zb=Math.max(z0,z1),w=xb-xa,d=zb-za;if(w<.7||d<.7)return;
   const big=room&&w>2.3&&d>2.3,b=big?.38:0;
   if(big){for(const[cx,cz,ww,dd]of[[(xa+xb)/2,za+b/2,w,b],[(xa+xb)/2,zb-b/2,w,b],[xa+b/2,(za+zb)/2,b,d-2*b],[xb-b/2,(za+zb)/2,b,d-2*b]])cbox(ww,.22,dd,M.mCeil,cx,WH-.11,cz);
     for(const[cx,cz,ww,dd]of[[(xa+xb)/2,za+b+.012,w-2*b,.025],[(xa+xb)/2,zb-b-.012,w-2*b,.025],[xa+b+.012,(za+zb)/2,.025,d-2*b],[xb-b-.012,(za+zb)/2,.025,d-2*b]])cbox(ww,.025,dd,M.mLed,cx,WH-.2,cz)}
   const iw=w-2*b,id=d-2*b,nx=Math.max(1,Math.round(iw/1.5)),nz=Math.max(1,Math.round(id/1.5)),yy=WH-.012;
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const c=new T.Mesh(DLG,M.mLed);c.position.set(xa+b+iw*(i+.5)/nx,FY+yy,za+b+id*(j+.5)/nz);CG.add(c)}};
 const floor=(u0,v0,u1,v1,m)=>{FLR.push([Math.min(u0,u1),Math.min(v0,v1),Math.max(u0,u1),Math.max(v0,v1)]);FLRS.push({u0:Math.min(u0,u1),v0:Math.min(v0,v1),u1:Math.max(u0,u1),v1:Math.max(v0,v1),m});const o=R(u0,v0,u1,v1,.04,m,.02);
   deco(u0,v0,u1,v1,m===M.mMarble||m===M.mWood);return o};
 const wall0=(u0,v0,u1,v1,t,ops=[])=>{const hor=v0===v1,a0=hor?u0:v0,a1=hor?u1:v1;let segs=[[a0,a1,0,WH]];
   for(const[o0,o1,b,tp]of ops){const n=[];for(const g of segs){if(g[2]>0||g[3]<WH||o1<=g[0]||o0>=g[1]){n.push(g);continue}if(o0>g[0])n.push([g[0],o0,0,WH]);if(o1<g[1])n.push([o1,g[1],0,WH])}segs=n;
     if(b>0)segs.push([o0,o1,0,b]);if(tp<WH)segs.push([o0,o1,tp,WH])}
   for(const[p,q,y0,y1]of segs){if(q-p<1)continue;WALLS.push({hor,u0:hor?p:u0-t/2,v0:hor?v0-t/2:p,u1:hor?q:u0+t/2,v1:hor?v0+t/2:q,y0,y1});if(hor)R(p,v0-t/2,q,v0+t/2,y1-y0,M.mWall,y0);else R(u0-t/2,p,u0+t/2,q,y1-y0,M.mWall,y0);
     if(y0===0){const e=.012*k,mB=M.mBase||(M.mBase=IM.M7(0xf3f1ec,{roughness:.5}));if(hor){R1(p,v0-t/2-e,q,v0-t/2,.08,mB,0);R1(p,v0+t/2,q,v0+t/2+e,.08,mB,0)}else{R1(u0-t/2-e,p,u0-t/2,q,.08,mB,0);R1(u0+t/2,p,u0+t/2+e,q,.08,mB,0)}}}};   // 踢腳板 8 cm
 const WIN=[];const glass=(u0,v0,u1,v1,y0,y1)=>{{const h=v0===v1;GL.push([h,h?v0:u0,Math.min(h?u0:v0,h?u1:v1),Math.max(h?u0:v0,h?u1:v1),y0])}const[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1),hor=v0===v1,L=hor?Math.abs(x1-x0):Math.abs(z1-z0);WIN.push([(u0+u1)/2,(v0+v1)/2,(y0+y1)/2,L*(y1-y0)]);WINS.push({u0,v0,u1,v1,y0,y1,hor,L,H:y1-y0,area:L*(y1-y0)});
   const g=new T.Mesh(new T.PlaneGeometry(L,y1-y0),M.mGlass);g.position.set((x0+x1)/2,FY+(y0+y1)/2,(z0+z1)/2);if(!hor)g.rotation.y=Math.PI/2;IG.add(g);
   const f=(w,h,d,x,y,z)=>box(w,h,d,M.mFrame,x,y,z);if(hor){f(L,.05,.06,(x0+x1)/2,y0,z0);f(L,.05,.06,(x0+x1)/2,y1,z0);f(.05,y1-y0,.06,x0,(y0+y1)/2,z0);f(.05,y1-y0,.06,x1,(y0+y1)/2,z0)}
   else{f(.06,.05,L,x0,y0,(z0+z1)/2);f(.06,.05,L,x0,y1,(z0+z1)/2);f(.06,y1-y0,.05,x0,(y0+y1)/2,z0);f(.06,y1-y0,.05,x0,(y0+y1)/2,z1)}};
 const WAVY=(()=>{let g=null;return()=>{if(g)return g;g=new T.PlaneGeometry(1,2.55,16,1);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin((p.getX(i)+.5)*Math.PI*5)*.035);g.computeVertexNormals();g.userData.keep=1;return g}})();
 const wavy=(w,x,z,ry)=>{const o=new T.Mesh(WAVY(),M.mCurtD);o.scale.x=w;o.position.set(x,FY+1.3,z);o.rotation.y=ry;IG.add(o)};
 const curt=(u0,v0,u1,v1,t)=>{const hor=v0===v1,[cx,cz]=PT(...P.c),[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1),off=t*s/2+.1,L=hor?Math.abs(x1-x0):Math.abs(z1-z0),cw=Math.min(.32,L*.2);
   if(hor){const z=z0+Math.sign(cz-z0)*off,xa=Math.min(x0,x1),xb=Math.max(x0,x1);for(const x of[xa+cw/2-.05,xb-cw/2+.05])wavy(cw,x,z,0);box(L+.2,.03,.04,M.mGold,(xa+xb)/2,2.6,z)}
   else{const x=x0+Math.sign(cx-x0)*off,za=Math.min(z0,z1),zb=Math.max(z0,z1);for(const z of[za+cw/2-.05,zb-cw/2+.05])wavy(cw,x,z,Math.PI/2);box(.04,.03,L+.2,M.mGold,x,2.6,(za+zb)/2)}};
 const G=(u0,v0,u1,v1,t,ops)=>{wall(u0,v0,u1,v1,t,ops);for(const[a,b,y0,y1]of ops){if(v0===v1){glass(a,v0,b,v0,y0,y1);curt(a,v0,b,v0,t)}else{glass(u0,a,u0,b,y0,y1);curt(u0,a,u0,b,t)}}};
 const lab=(t,u,v,y)=>{LB.push([t,u,v]);const[x,z]=PT(u,v);R0.push([t,x,z,y])};
 const col=(u0,v0,u1,v1)=>R(u0,v0,u1,v1,WH,M.mWall);
 // 依床頭方向切出一段（公尺）
 const sl=(u0,v0,u1,v1,hd,d0,d1,ins=0)=>{const i=ins*k;return hd==='l'?[u0+d0*k,v0+i,u0+d1*k,v1-i]:hd==='r'?[u1-d1*k,v0+i,u1-d0*k,v1-i]:hd==='t'?[u0+i,v0+d0*k,u1-i,v0+d1*k]:[u0+i,v1-d1*k,u1-i,v1-d0*k]};
 const bed=(u0,v0,u1,v1,hd)=>{const S=(...a)=>sl(u0,v0,u1,v1,hd,...a),L=hd==='l'||hd==='r'?(u1-u0)*s:(v1-v0)*s,lr=hd==='l'||hd==='r';
   RR(u0,v0,u1,v1,.28,M.mUph,.04,.04);RR(u0+.03*k,v0+.03*k,u1-.03*k,v1-.03*k,.22,M.mLinen,.3,.07);
   RR(...S(.1,.62,.1),.26,M.mLinen,.47,.05);RR(...S(L*.3,L*.95,-.01),.06,M.mLinen,.49,.05);RR(...S(L*.68,L*.92,-.03),.05,M.mLinenG,.53,.025);
   {const r=S(.12,.48,.14),lr2=lr,a=lr2?r[1]:r[0],b=lr2?r[3]:r[2],m=(a+b)/2,g=.03*k;
    for(const[p,q]of[[a,m-g/2],[m+g/2,b]])if(lr2)RR(r[0],p,r[2],q,.16,M.mLinen,.53,.07);else RR(p,r[1],q,r[3],.16,M.mLinen,.53,.07);
    const c=lr2?S(.4,.56,.32):S(.4,.56,.32);RR(...c,.14,M.mPink,.53,.06)}
   {const r=S(-.04,.08,-.12),a=lr?r[1]:r[0],b=lr?r[3]:r[2],n=Math.max(4,Math.round((b-a)*s/.24)),st=(b-a)/n;
    for(let i=0;i<n;i++){const p=a+st*i+.008*k,q=a+st*(i+1)-.008*k;if(lr)RR(r[0],p,r[2],q,1.15,M.mVel2,.12,.05);else RR(p,r[1],q,r[3],1.15,M.mVel2,.12,.05)}
    R(...S(-.04,.09,-.13),.035,M.mGold,1.27);R(...S(-.045,-.035,-.13),1.3,M.mWal,0)}};
 const nst=(u0,v0,u1,v1)=>{RR(u0,v0,u1,v1,.48,M.mWal,.04,.03);R(u0+.02*k,v0+.02*k,u1-.02*k,v1-.02*k,.04,M.mGold,0);const[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1),x=(x0+x1)/2,z=(z0+z1)/2;
   const b=new T.Mesh(new T.SphereGeometry(.07,16,12),M.mCeram);b.position.set(x,FY+.6,z);IG.add(b);cyl(.008,.008,.12,M.mGold,x,.72,z);cyl(.09,.13,.18,M.mShade,x,.85,z).material=M.mShade};
 const sofa=(u0,v0,u1,v1,bk)=>{const S=(...a)=>sl(u0,v0,u1,v1,bk,...a),lr=bk==='l'||bk==='r',c=.05*k;
   for(const[u,v]of[[u0+c,v0+c],[u1-c,v0+c],[u0+c,v1-c],[u1-c,v1-c]]){const[x,z]=PT(u,v);cyl(.018,.012,.14,M.mGold,x,.07,z)}
   RR(u0,v0,u1,v1,.2,M.mVel,.14,.05);
   const A0=lr?v0:u0,B0=lr?v1:u1,ar=.17*k,A=A0+ar,B=B0-ar,span=(r,p,q,h,m,y,rd)=>lr?RR(r[0],p,r[2],q,h,m,y,rd):RR(p,r[1],q,r[3],h,m,y,rd);
   span(S(0,.24),A-.01*k,B+.01*k,.5,M.mVel,.3,.09);                                   // 靠背：只在兩側扶手之間，上緣不再超出
   for(const[p,q]of[[A0,A],[B,B0]])span(S(0,1),p,q,.38,M.mVel,.22,.08);              // 兩側圓弧扶手
   const n=Math.max(2,Math.floor(((B-A)*s)/.75));
   for(let i=0;i<n;i++){const p=A+(B-A)*i/n+.01*k,q=A+(B-A)*(i+1)/n-.01*k,r=S(.2,.98);if(lr)RR(r[0],p,r[2],q,.13,M.mVel,.33,.06);else RR(p,r[1],q,r[3],.13,M.mVel,.33,.06);
     const h=.2*k,mm=(p+q)/2,rr=S(.24,.4);if(lr)RR(rr[0],mm-h,rr[2],mm+h,.36,i%2?M.mPink:M.mLinen,.45,.08);else RR(mm-h,rr[1],mm+h,rr[3],.36,i%2?M.mPink:M.mLinen,.45,.08)}};
 const chair=(u0,v0,u1,v1,bk)=>{OB.push([u0,v0,u1,v1,null,'chair']);const[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1),x=(x0+x1)/2,z=(z0+z1)/2,[bx,bz]=PT(...(bk==='t'?[(u0+u1)/2,v0]:bk==='b'?[(u0+u1)/2,v1]:bk==='l'?[u0,(v0+v1)/2]:[u1,(v0+v1)/2]));
   // 單椅：皮革扶手單椅（座墊、傾斜靠背與靠墊、兩側扶手、金屬細腳），背面朝 bk 那側
   const a=Math.atan2(bx-x,bz-z),g=new T.Group();g.position.set(x,FY,z);g.rotation.y=a;IG.add(g);
   const pc=(w,h,d,m,px,py,pz,r=.03,rx=0)=>{const o=new T.Mesh(rgeo(w,h,d,r),m);o.position.set(px,py,pz);o.rotation.x=rx;g.add(o);return o};
   pc(.7,.12,.68,M.mLeath2,0,.33,0,.03);pc(.56,.1,.54,M.mLeath,0,.44,-.04,.045);
   pc(.68,.5,.09,M.mLeath2,0,.66,.3,.035,.16);pc(.52,.36,.08,M.mLeath,0,.66,.22,.04,.16);
   for(const sx of[-1,1])pc(.08,.24,.66,M.mLeath2,sx*.31,.5,.01,.035);
   pc(.3,.24,.08,M.mThrow||M.mLeath,.08,.6,.14,.035,.3);
   for(const sx of[-1,1])for(const sz of[-1,1]){const l=new T.Mesh(new T.CylinderGeometry(.018,.011,.28,10),M.mGold);l.position.set(sx*.29,.13,sz*.27);l.rotation.set(-sz*.12,0,sx*.12);g.add(l)}};
 const lamp=(u,v,tu,tv)=>{const[x,z]=PT(u,v),[a,b]=PT(tu,tv);cyl(.17,.19,.06,M.mMarbleW,x,.03,z);
   const tx=x+(a-x)*.8,tz=z+(b-z)*.8,cv=new T.QuadraticBezierCurve3(new T.Vector3(x,FY+.06,z),new T.Vector3(x,FY+2.35,z),new T.Vector3(tx,FY+1.85,tz));
   const tb=new T.Mesh(new T.TubeGeometry(cv,24,.014,6,false),M.mGold);IG.add(tb);const sh=new T.Mesh(new T.SphereGeometry(.19,20,10,0,Math.PI*2,0,Math.PI/2),M.mShade);sh.position.set(tx,FY+1.72,tz);IG.add(sh)};
 const ctab=(u0,v0,u1,v1)=>{const[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1),r=Math.min(Math.abs(x1-x0),Math.abs(z1-z0))/2,x=(x0+x1)/2,z=(z0+z1)/2;
   cyl(r,r,.035,M.mMarbleW,x,.42,z);cyl(r*.98,r*.98,.012,M.mGold,x,.4,z);cyl(.05,.14,.38,M.mGold,x,.2,z);
   cyl(r*.5,r*.5,.012,M.mGlass2,x+r*.8,.52,z+r*.35);cyl(r*.52,r*.52,.012,M.mGold,x+r*.8,.51,z+r*.35);cyl(.012,.012,.5,M.mGold,x+r*.8,.25,z+r*.35)};
 const ward=(u0,v0,u1,v1,sl)=>{OB.push([u0,v0,u1,v1,null,M.mOak,2.35,0]);TALL.push({u0:Math.min(u0,u1),v0:Math.min(v0,v1),u1:Math.max(u0,u1),v1:Math.max(v0,v1),y0:0,y1:2.35,trans:0});R1(u0,v0,u1,v1,.03,M.mGold,2.35);LATE.push(()=>{const F=FR(u0,v0,u1,v1,backOf(u0,v0,u1,v1,(u1-u0)>=(v1-v0)?['t','b']:['l','r'])),cb=mkCB(u0,v0,u1,v1,'衣櫃',sl?'slide':'swing');
   hollow(F,.02,2.35,M.mOak,1);cdoors(F,.02,2.35,cb.ty==='slide'?.8:.5,cb,M.mOak);if(cb.ty==='slide')F.B(F.a0,F.a1,F.dep,F.dep+.03,.03,M.mGold,2.3);fz(F,cb.ty==='slide'?.12:.5,'衣櫃門')})};   // 衣櫃：內部吊桿＋層板，門片可開（平開／推拉）
 const desk=(u0,v0,u1,v1)=>{RR(u0,v0,u1,v1,.035,M.mWal,.72,.012);const c=.03*k;for(const[u,v]of[[u0+c,v0+c],[u1-c,v0+c],[u0+c,v1-c],[u1-c,v1-c]]){const[x,z]=PT(u,v);cyl(.012,.012,.72,M.mGold,x,.36,z)}};
 // 吊燈：吧台用乳白玻璃球燈（細線吊、金色吸頂座）；餐桌用細長線型燈（跟桌子同方向）
 const pend=(u,v,big,rot)=>{const[x,z]=PT(u,v);
   if(!big){const hy=1.95,r=.11;cyl(.045,.045,.025,M.mGold,x,WH-.012,z,CG);cyl(.003,.003,WH-hy-r,M.mDark,x,(WH+hy+r)/2,z,CG);cyl(.022,.03,.05,M.mGold,x,hy+r+.015,z,CG);
     const g=new T.Mesh(new T.SphereGeometry(r,24,16),M.mShade);g.position.set(x,FY+hy,z);CG.add(g);return}
   const hy=1.55,L=1.1,g=new T.Group();g.position.set(x,FY,z);g.rotation.y=rot||0;CG.add(g);
   const bx=(w,h,d,m,y)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.y=y;g.add(o);return o};
   bx(L,.035,.06,M.mDark,hy+.02);bx(L-.02,.006,.045,M.mShade,hy);for(const e of[-1,1]){const c=new T.Mesh(new T.CylinderGeometry(.0025,.0025,WH-hy),M.mDark);c.position.set(e*L*.4,(WH+hy)/2,0);g.add(c);const cp=new T.Mesh(new T.CylinderGeometry(.03,.03,.015,16),M.mDark);cp.position.set(e*L*.4,WH-.008,0);g.add(cp)}};
 // 餐廳：四人餐桌 或 中島吧台（右下「餐桌」按鈕切換，DIN）
 const dchair=(m,c,al,sd)=>{const w=.44*k,bt=.06*k,o=.22*k;   // 沿 al 軸位置 m、桌邊座標 c、sd=-1/1 在哪一側
   const p=c+sd*o,pb=sd<0?p-w/2:p+w/2-bt;
   if(al){RR(m-w/2,p-w/2,m+w/2,p+w/2,.1,M.mLinen,.38,.04);RR(m-w/2,pb,m+w/2,pb+bt,.46,M.mLinen,.5,.03);R(m-.02*k,p-.02*k,m+.02*k,p+.02*k,.38,M.mGold)}
   else{RR(p-w/2,m-w/2,p+w/2,m+w/2,.1,M.mLinen,.38,.04);RR(pb,m-w/2,pb+bt,m+w/2,.46,M.mLinen,.5,.03);R(p-.02*k,m-.02*k,p+.02*k,m+.02*k,.38,M.mGold)}};
 const table=(u0,v0,u1,v1,only)=>{const al=(u1-u0)>=(v1-v0),cu=(u0+u1)/2,cv=(v0+v1)/2,h=k/2;
   if(DIN==='bar'){LATE.push(()=>{const sd=backOf(u0,v0,u1,v1,al?['t','b']:['l','r']),Lm=Math.max(1.2,Math.min(1.6,(al?u1-u0:v1-v0)*s)),F=FR(...(al?[cu-Lm*h,v0,cu+Lm*h,v1]:[u0,cv-Lm*h,u1,cv+Lm*h]),sd),a0=F.a0,a1=F.a1,ac=F.ac;
     // 中島吧台：靠牆側是收納櫃，另一側檯面外伸 30 cm 放三張高腳椅；大理石瀑布檯面
     F.B(a0+.03*k,a1-.03*k,0,.4,.1,M.mDark,0);F.B(a0+.03*k,a1-.03*k,0,.4,.8,M.mWhite,.1);
     const st=BARH==='step',Dt=st?.68:.65,sy=st?.07:0,sp=st?.03:0;   // 高低檯：廚房側 92 cm 工作檯，客廳側加 105 cm 擋板檯面（擋住檯面上的碗盤與水槽方向的視線）
     if(!st){for(const a of[a0,a1-.03*k])F.B(a,a+.03*k,0,.65,.92,M.mMarbleW,0);F.B(a0,a1,0,.65,.05,M.mMarbleW,.92)}
     else{for(const a of[a0,a1-.03*k]){F.B(a,a+.03*k,0,.4,.92,M.mMarbleW,0);F.B(a,a+.03*k,.4,Dt,1.05,M.mMarbleW,0)}
      F.B(a0,a1,0,.4,.05,M.mMarbleW,.92);F.B(a0,a1,.4,.45,.13,M.mMarbleW,.92);F.B(a0,a1,.4,Dt,.04,M.mMarbleW,1.01)}
     F.B(a0+.03*k,a1-.03*k,.4,.405,.85,M.mWal,.05);
     F.B(a0+.04*k,a1-.04*k,Dt-.03,Dt-.01,.02,M.mGold,.22);
     const n=Lm<1.4?2:3;for(let i=0;i<n;i++){const a=a0+(a1-a0)*(i+.5)/n,[x,z]=PT(...F.pt(a,.78+sp));{const[pu,pv]=F.pt(a,.78+sp);OB.push([pu-.2*k,pv-.2*k,pu+.2*k,pv+.2*k])}
       cyl(.19,.18,.07,M.mLinen,x,.68+sy,z);cyl(.2,.2,.012,M.mGold,x,.64+sy,z);cyl(.022,.03,.63+sy,M.mGold,x,.32+sy/2,z);cyl(.2,.22,.02,M.mGold,x,.01,z);
       const ring=new T.Mesh(new T.TorusGeometry(.15,.008,6,24),M.mGold);ring.rotation.x=-Math.PI/2;ring.position.set(x,FY+.25+sy,z);IG.add(ring);
       const bk=F.B(a-.16*k,a+.16*k,.92+sp,.96+sp,.22,M.mLinen,.74+sy,.03)}
     for(const e of[-.4,.4]){const[pu,pv]=F.pt(ac+e*Lm*k*.6,.33);pend(pu,pv,false)}});return}
   // 四人餐桌：約 140×80 cm，長邊兩側各兩張椅
   const Lm=Math.max(1.2,Math.min(1.5,(al?u1-u0:v1-v0)*s)),Dm=Math.max(.6,Math.min(.85,(al?v1-v0:u1-u0)*s)),a0=(al?cu:cv)-Lm*h,a1=(al?cu:cv)+Lm*h,b0=(al?cv:cu)-Dm*h,b1=(al?cv:cu)+Dm*h;
   if(al)RR(a0,b0,a1,b1,.04,M.mMarbleW,.72,.018);else RR(b0,a0,b1,a1,.04,M.mMarbleW,.72,.018);
   const c=.05*k;for(const[a,b]of[[a0+c,b0+c],[a1-2*c,b0+c],[a0+c,b1-2*c],[a1-2*c,b1-2*c]])al?R(a,b,a+c,b+c,.72,M.mGold):R(b,a,b+c,a+c,.72,M.mGold);
   // 餐椅：半收進桌下；會撞牆或撞到其他家具的位置就不放（例如靠牆、旁邊已有長凳）
   const n0=OB.length;LATE.push(()=>{for(const f of[.27,.73])for(const sdd of[-1,1]){if(only&&sdd!==only)continue;const m=a0+(a1-a0)*f,c2=(sdd<0?b0:b1)+sdd*.22*k,w=.24*k,q=al?[m-w,c2-w,m+w,c2+w]:[c2-w,m-w,c2+w,m+w];if(!blocked(q,OB.slice(0,n0-5)))dchair(m,sdd<0?b0:b1,al,sdd)}});
   {const[ax,az]=PT(u0,v0),[bx2,bz2]=PT(u1,v1);pend(cu,cv,true,Math.abs(bx2-ax)>=Math.abs(bz2-az)?0:Math.PI/2)}};
 // 電視只有大面是螢幕，四邊與上下是黑色邊框（避免整台都在發光）
 const tvFace=o=>{const g=o.geometry.parameters,D=M.mDark,S=SCR.mat;o.material=g.width<g.depth?[S,S,D,D,D,D]:[D,D,D,D,S,S]};
 const tv=(u0,v0,u1,v1,side='l')=>{const vert=(v1-v0)>(u1-u0),c=vert?(v0+v1)/2:(u0+u1)/2,h=.65*k,d=.04*k,P2=.45*k,L2=(vert?v1-v0:u1-u0)/2+.4*k;RR(u0,v0,u1,v1,.32,M.mWal,.14,.02);
   if(vert){const w=side==='l'?u0:u1-d,wp=side==='l'?u0-.06*k:u1+.02*k;tvFace(R(w,c-h,w+d,c+h,.72,M.mDark,.95));R(wp,c-L2,wp+.04*k,c+L2,2.4,M.mPanel);for(const e of[-1,1])R(wp+(side==='l'?.03*k:-.01*k),c+e*L2-.015*k,wp+(side==='l'?.05*k:.01*k),c+e*L2+.015*k,2.4,M.mGold)}
   else{const w=side==='t'?v0:v1-d,wp=side==='t'?v0-.06*k:v1+.02*k;tvFace(R(c-h,w,c+h,w+d,.72,M.mDark,.95));R(c-L2,wp,c+L2,wp+.04*k,2.4,M.mPanel)}};
 // ── 廚衛設備（依建案公開配備：Bosch 烤箱／洗碗機、Savgo IH 爐、櫻花倒 T 抽油煙機、V&B 衛浴、Panasonic 免治馬桶座；冰箱選 Panasonic NR-F552YT 65cm 六門）
 const WL=[],LATE=[],CNT=[],FZ=window.__FZ=[],DW=[],LB=[],GL=[],FLR=[],MG=new Map();RDOORS.length=0;CABS.length=0;
 const ovl=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>1&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>1,nrm=o=>[Math.min(o[0],o[2]),Math.min(o[1],o[3]),Math.max(o[0],o[2]),Math.max(o[1],o[3])];
 const blocked=(q,obs)=>obs.some(o=>ovl(q,nrm(o)))||WL.some(([o,p,b0,b1,t])=>{const tt=Math.max(t/2,1);return o==='h'?ovl(q,[b0,p-tt,b1,p+tt]):ovl(q,[p-tt,b0,p+tt,b1])});
 // 櫃門／冰箱門前方的開門空間（給動線檢查用）
 const fz=(F,dep,lab)=>{const a=F.pt(F.a0,F.dep+.02),b=F.pt(F.a1,F.dep+dep);FZ.push([...nrm([a[0],a[1],b[0],b[1]]),lab])};
 const mm=(n,c,o)=>M[n]||(M[n]=IM.M7(c,o));
 const mIH=mm('mIH',0x0c0c0e,{roughness:.08,metalness:.35}),mIHr=mm('mIHr3',0xb8bcc2,{roughness:.4,emissive:0x3a3a3a,side:T.DoubleSide}),mLedC=mm('mLedC',0x9fd3ff,{emissive:0x5fb0ff,side:T.DoubleSide}),mSinkIn=mm('mSinkIn',0x9a9ea3,{metalness:.55,roughness:.35}),
   mOven=mm('mOven',0x151518,{roughness:.12,metalness:.3}),mFrg=mm('mFrg',0xd9d2c5,{roughness:.5,metalness:.25}),mGap=mm('mGap',0x2a2826,{roughness:.9}),mLedB=mm('mLedB',0x9fd3ff,{emissive:0x5fb0ff}),
   mWhiteDS=M.mWhiteDS||(M.mWhiteDS=Object.assign(M.mWhite.clone(),{side:T.DoubleSide}));
 const wall=(u0,v0,u1,v1,t,ops)=>{if(ops){const lo=v0===v1?Math.min(u0,u1):Math.min(v0,v1),hi=v0===v1?Math.max(u0,u1):Math.max(v0,v1),need=.8*k;ops=ops.map(o=>{if(o[2]>0||o[3]>2.2||o[1]-o[0]>=need)return o;const c=(o[0]+o[1])/2;let a=c-need/2,b=c+need/2;if(a<lo+2){b+=lo+2-a;a=lo+2}if(b>hi-2){a-=b-(hi-2);b=hi-2}return[Math.max(lo+2,a),b,o[2],o[3]]});for(const o of ops)if(o[2]===0&&o[3]<=2.45)DW.push({hor:v0===v1,c:v0===v1?v0:u0,a:o[0],b:o[1],h:o[3],t,lo,hi})}   // 室內門淨寬至少 80 cm；落地開口記下來裝房門
 WL.push(v0===v1?['h',v0,Math.min(u0,u1),Math.max(u0,u1),t]:['v',u0,Math.min(v0,v1),Math.max(v0,v1),t]);return wall0(u0,v0,u1,v1,t,ops)};
 const R=(u0,v0,u1,v1,h,m,y=0)=>{const ob=y<1&&y+h>.3;if(m===M.mWall&&h>=WH-.05){TALL.push({u0:Math.min(u0,u1),v0:Math.min(v0,v1),u1:Math.max(u0,u1),v1:Math.max(v0,v1),y0:y,y1:y+h,trans:0});if(h>=WH-.01)WL.push(['h',v0,u0,u1,0],['h',v1,u0,u1,0],['v',u0,v0,v1,0],['v',u1,v0,v1,0])}{const o=R1(u0,v0,u1,v1,h,m,y);if(ob)OB.push([u0,v0,u1,v1,o,m,h,y]);return o}};
 // 找矩形哪一邊最靠牆（＝背面）
 const backOf=(u0,v0,u1,v1,only)=>{let best='t',bd=1e9;const ov=(a0,a1,b0,b1)=>Math.min(a1,b1)-Math.max(a0,b0);
   for(const[sd,ax,c,a0,a1]of[['t','h',v0,u0,u1],['b','h',v1,u0,u1],['l','v',u0,v0,v1],['r','v',u1,v0,v1]]){if(only&&!only.includes(sd))continue;
     for(const[o,p,b0,b1,t]of WL){if(o!==ax||ov(a0,a1,b0,b1)<(a1-a0)*.3)continue;const f=p+((sd==='t'||sd==='l')?t/2:-t/2),d=(sd==='t'||sd==='l')?c-f:f-c;if(d>-.08*k&&d<bd){bd=d;best=sd}}}
   return best};
 // 以「背牆」為基準的座標：沿牆方向 a（px）、離背緣深度 d（公尺）
 const FR=(u0,v0,u1,v1,sd)=>{const al=sd==='t'||sd==='b',back={t:v0,b:v1,l:u0,r:u1}[sd],fs=(sd==='t'||sd==='l')?1:-1,a0=al?u0:v0,a1=al?u1:v1,dep=Math.abs(al?v1-v0:u1-u0)*s;
   const C=d=>back+fs*d*k,pt=(a,d)=>al?[a,C(d)]:[C(d),a];
   return{al,a0,a1,ac:(a0+a1)/2,dep,pt,
     B:(a0,a1,d0,d1,h,m,y=0,rr)=>{const c0=C(d0),c1=C(d1),q=[Math.min(a0,a1),Math.max(a0,a1),Math.min(c0,c1),Math.max(c0,c1)];
       return al?(rr?RR(q[0],q[2],q[1],q[3],h,m,y,rr):R(q[0],q[2],q[1],q[3],h,m,y)):(rr?RR(q[2],q[0],q[3],q[1],h,m,y,rr):R(q[2],q[0],q[3],q[1],h,m,y))},
     Y:(a,d,r0,r1,h,m,y)=>{const[x,z]=PT(...pt(a,d));return cyl(r0,r1,h,m,x,y,z)}}};
 const inCnt=(u0,v0,u1,v1)=>CNT.find(c=>u0>=c[0]-1&&u1<=c[2]+1&&v0>=c[1]-1&&v1<=c[3]+1);
 const cside=c=>c.sd||(c.sd=backOf(...c));
 // 檯面下門片分割線與把手
 LATE.push(()=>{for(const c of CNT){const F=FR(...c,cside(c)),L=Math.abs(F.a1-F.a0)*s,n=Math.max(1,Math.round(L/.6)),D=F.dep;
   for(let i=1;i<n;i++){const a=F.a0+(F.a1-F.a0)*i/n;F.B(a-.002*k,a+.002*k,D,D+.004,.74,mGap,.12)}
   F.B(F.a0+.01*k,F.a1-.01*k,D,D+.012,.012,M.mGold,.84)}});
 const sink=(u0,v0,u1,v1)=>LATE.push(()=>{const c=inCnt(u0,v0,u1,v1),sd=c?cside(c):backOf(u0,v0,u1,v1),cr=c||[u0,v0,u1,v1],F=FR(...cr,sd),G2=FR(u0,v0,u1,v1,sd);
   const d0=(sd==='t'?v0-cr[1]:sd==='b'?cr[3]-v1:sd==='l'?u0-cr[0]:cr[2]-u1)*s,d1=d0+G2.dep,a0=G2.a0,a1=G2.a1,w=.025*k;
   F.B(a0,a1,d0,d0+.025,.012,M.mSteel,.92);F.B(a0,a1,d1-.025,d1,.012,M.mSteel,.92);F.B(a0,a0+w,d0,d1,.012,M.mSteel,.92);F.B(a1-w,a1,d0,d1,.012,M.mSteel,.92);
   F.B(a0+w,a1-w,d0+.025,d1-.025,.004,mSinkIn,.922);F.Y((a0+a1)/2+(a1-a0)*.2,(d0+d1)/2,.03,.03,.004,M.mSteel,.928);
   const fa=(a0+a1)/2,fd=Math.max(.03,d0-.04);F.Y(fa,fd,.028,.03,.04,M.mSteel,.94);F.Y(fa,fd,.015,.015,.34,M.mSteel,1.09);
   F.B(fa-.012*k,fa+.012*k,fd,fd+.24,.024,M.mSteel,1.25);F.Y(fa,fd+.23,.016,.014,.08,M.mSteel,1.21);F.B(fa+.03*k,fa+.13*k,fd-.01,fd+.01,.016,M.mSteel,1.02);
   // Bosch 洗碗機（3、4 房配備）：放水槽旁、遠離爐台那側
   if(c){const L=Math.abs(F.a1-F.a0),dir=(c.ih!=null&&Math.abs(c.ih-F.a0)<Math.abs(c.ih-F.a1))?1:-1,st=dir>0?a1+.02*k:a0-.02*k,en=st+dir*.6*k;
     if((dir>0?en<=Math.max(F.a0,F.a1):en>=Math.min(F.a0,F.a1))){const D=F.dep;F.B(st,en,D,D+.02,.7,M.mWhite,.12);F.B(st,en,D+.02,D+.03,.06,M.mSteel,.82);F.B(st+dir*.08*k,en-dir*.08*k,D+.02,D+.045,.018,M.mSteel,.72);F.B(st+dir*.04*k,st+dir*.06*k,D+.03,D+.032,.012,mLedB,.845)}}});
 const ih=(u0,v0,u1,v1)=>{const c0=inCnt(u0,v0,u1,v1);if(c0)c0.ih=null;LATE.push(()=>{const c=inCnt(u0,v0,u1,v1),sd=c?cside(c):backOf(u0,v0,u1,v1),cr=c||[u0,v0,u1,v1],F=FR(...cr,sd),G2=FR(u0,v0,u1,v1,sd);
   const d0=(sd==='t'?v0-cr[1]:sd==='b'?cr[3]-v1:sd==='l'?u0-cr[0]:cr[2]-u1)*s,d1=d0+G2.dep,a0=G2.a0,a1=G2.a1,ac=(a0+a1)/2,W=Math.abs(a1-a0)*s;if(c)c.ih=ac;
   // Savgo IH 爐：黑色微晶玻璃面板＋加熱圈＋前緣觸控列
   F.B(a0,a1,d0,d1,.008,mIH,.92);const nz=W>.62?3:2;
   for(let i=0;i<nz;i++){const a=a0+(a1-a0)*(i+.5)/nz,r=Math.min(.11,W/nz*.42),[x,z]=PT(...F.pt(a,(d0+d1)/2-.03));
     for(const rr of[r,r*.62]){const g=new T.Mesh(new T.RingGeometry(rr-.009,rr,40),mIHr);g.rotation.x=-Math.PI/2;g.position.set(x,FY+.9295,z);IG.add(g)}}
   for(let i=0;i<5;i++){const a=ac+(i-2)*.05*k,[x,z]=PT(...F.pt(a,d1-.035));const g=new T.Mesh(new T.CircleGeometry(.007,12),i===2?mLedC:mIHr);g.rotation.x=-Math.PI/2;g.position.set(x,FY+.9295,z);IG.add(g)}
   // 櫻花倒 T 抽油煙機（橫向集煙罩＋直筒到天花）
   const hw=Math.max(W+.1,.8)/2*k;F.B(ac-hw,ac+hw,0,.5,.05,M.mSteel,1.62,.01);F.B(ac-hw+.01*k,ac+hw-.01*k,.02,.48,.004,M.mDark,1.618);
   {const p=F.pt(ac-hw,0),q=F.pt(ac+hw,.36),r=[Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1])],F3=FR(...r,sd),cb=mkCB(...r,'吊櫃','swing');hollow(F3,1.68,WH-.02,M.mWhite);cdoors(F3,1.68,WH-.02,.4,cb,M.mWhite)}   // 煙管包進吊櫃，外觀是一排吊櫃＋薄型集煙罩
   F.B(ac+hw-.12*k,ac+hw-.04*k,.49,.502,.012,mLedB,1.64);
   // Bosch 嵌入式烤箱（爐下）
   if(c){const D=F.dep;F.B(ac-.3*k,ac+.3*k,D,D+.01,.6,mOven,.16);F.B(ac-.29*k,ac+.29*k,D+.01,D+.014,.06,M.mSteel,.7);F.B(ac-.05*k,ac+.05*k,D+.014,D+.016,.025,mLedB,.715);
     F.B(ac-.24*k,ac+.24*k,D+.03,D+.05,.02,M.mSteel,.62);for(const e of[-.2,.2])F.B(ac+e*k-.01*k,ac+e*k+.01*k,D+.01,D+.04,.015,M.mSteel,.622)}})};
 // 冰箱＋冰箱高櫃（側板、上方吊櫃與廚具同材質）：Panasonic NR-F552YT 寬 65、高 185、深 70 cm
 const fridge=(u0,v0,u1,v1)=>{TALL.push({u0:Math.min(u0,u1),v0:Math.min(v0,v1),u1:Math.max(u0,u1),v1:Math.max(v0,v1),y0:0,y1:WH,trans:0});LATE.push(()=>{const sd=backOf(u0,v0,u1,v1),F=FR(u0,v0,u1,v1,sd);fz(F,.6,'冰箱門');const W=Math.abs(F.a1-F.a0)*s,cw=Math.max(W,.71),ac=F.ac,h=cw/2*k,D=Math.max(F.dep,.62);
   F.B(ac-h,ac-h+.025*k,0,D+.02,WH-.02,M.mWhite);F.B(ac+h-.025*k,ac+h,0,D+.02,WH-.02,M.mWhite);F.B(ac-h,ac+h,0,D+.02,WH-1.92,M.mWhite,1.92);F.B(ac-.002*k,ac+.002*k,D+.02,D+.024,WH-1.96,mGap,1.94);
   F.B(ac-h,ac+h,D+.02,D+.032,.012,M.mGold,1.925);
   const fw=.65/2*k,fd=Math.min(.68,D),y0=.04;F.B(ac-fw,ac+fw,.02,fd,1.85,mFrg,y0,.01);
   const fz2=fd+.002;for(const[a0,a1,b0,b1]of[[-1,1,.83,.836],[-1,1,.43,.436],[-1,1,1.14,1.146],[-.003,.003,1.146,1.85],[-.003,.003,.836,1.14]])F.B(ac+a0*fw,ac+a1*fw,fz2-.01,fz2,b1-b0,mGap,y0+b0);
   F.B(ac-.06*k,ac+.06*k,fz2-.01,fz2+.002,.014,mLedB,y0+1.4)})};
 const vanity=(u0,v0,u1,v1,sd0)=>{R(u0,v0,u1,v1,.012,M.mDark,.14);LATE.push(()=>{const sd=sd0||backOf(u0,v0,u1,v1),F=FR(u0,v0,u1,v1,sd),D=F.dep,ac=F.ac,W=Math.abs(F.a1-F.a0)*s;
   // V&B 風格：懸吊木作浴櫃＋白色檯面＋檯上圓形盆＋龍頭＋鏡櫃
   F.B(F.a0,F.a1,0,D,.6,M.mOak,.16);F.B(F.a0,F.a1,0,D+.01,.05,M.mWhite,.76);F.B(ac-.002*k,ac+.002*k,D,D+.004,.56,mGap,.18);
   const r=Math.min(.2,W*.4,D*.42),bd=Math.max(r+.04,D*.55);const[x,z]=PT(...F.pt(ac,bd));
   const b=new T.Mesh(new T.CylinderGeometry(r,r*.78,.14,36,1,true),mWhiteDS);b.position.set(x,FY+.88,z);IG.add(b);cyl(r*.78,r*.78,.012,M.mWhite,x,.816,z);
   const tr=new T.Mesh(new T.TorusGeometry(r,.008,8,40),mWhiteDS);tr.rotation.x=-Math.PI/2;tr.position.set(x,FY+.95,z);IG.add(tr);cyl(.025,.025,.004,M.mSteel,x,.824,z);
   const fd=Math.max(.04,bd-r-.06);F.Y(ac,fd,.022,.025,.03,M.mSteel,.825);F.Y(ac,fd,.013,.013,.32,M.mSteel,.99);F.B(ac-.011*k,ac+.011*k,fd,fd+.15,.022,M.mSteel,1.14);F.B(ac+.025*k,ac+.1*k,fd-.008,fd+.008,.014,M.mSteel,1.1);
   const mw=Math.min(W,.8)/2*k;F.B(ac-mw,ac+mw,0,.13,.75,M.mWhite,1.15);F.B(ac-mw+.01*k,ac+mw-.01*k,.13,.134,.71,M.mMirror,1.17);F.B(ac-mw,ac+mw,.13,.14,.012,mLedB,1.14);F.B(ac-.002*k,ac+.002*k,.134,.137,.71,mGap,1.17);F.B(ac-mw,ac+mw,.13,.14,.012,mLedB,1.9)})};   // 鏡櫃：兩片鏡門＋上下間接燈
 // Panasonic 免治馬桶座：壓克力一體式馬桶、側邊操作面板
 const toilet=(u,v)=>LATE.push(()=>{const q=.3*k,sd=backOf(u-q,v-q,u+q,v+q),F=FR(u-q,v-q,u+q,v+q,sd),ac=F.ac,W=x=>x/2*k;
   F.B(ac-W(.42),ac+W(.42),0,.2,.38,M.mWhite,.36,.04);F.B(ac-W(.3),ac+W(.3),.15,.58,.34,M.mWhite,0,.08);F.B(ac-W(.4),ac+W(.4),.12,.7,.06,M.mWhite,.34,.1);
   F.B(ac-W(.42),ac+W(.42),.08,.7,.05,M.mWhite,.4,.12);F.B(ac-W(.4),ac+W(.4),.16,.68,.02,M.mWhite,.45,.12);F.B(ac-W(.42),ac+W(.42),.08,.18,.06,mm('mPanelT',0xe8e6e1,{roughness:.4}),.45,.02);
   F.B(ac+W(.42),ac+W(.42)+.06*k,.12,.32,.06,mm('mPanelT',0xe8e6e1,{roughness:.4}),.4,.015);F.B(ac+W(.42)+.06*k,ac+W(.42)+.062*k,.15,.29,.02,mLedB,.42)});
 // 收納櫃：系統櫃門片分割、金色長把手、踢腳內縮；tall 的可帶展示層板（niche）
 // 合併小方塊（櫃內層板、衣物、雜物）成一個網格，減少繪製次數
 const B2=(F,a0,a1,d0,d1,h,m,y)=>{const p=F.pt(a0,d0),q=F.pt(a1,d1),[x0,z0]=PT(p[0],p[1]),[x1,z1]=PT(q[0],q[1]),w=Math.max(Math.abs(x1-x0),.004),d=Math.max(Math.abs(z1-z0),.004);
   const g=new T.BoxGeometry(w,h,d).toNonIndexed();g.translate((x0+x1)/2,FY+y+h/2,(z0+z1)/2);if(!MG.has(m))MG.set(m,[]);MG.get(m).push(g)};
 const flushMG=()=>{for(const[m,gs]of MG){let n=0;for(const g of gs)n+=g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
   for(const g of gs){P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);U.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;g.dispose()}
   const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(P,3));G.setAttribute('normal',new T.BufferAttribute(N,3));G.setAttribute('uv',new T.BufferAttribute(U,2));IG.add(new T.Mesh(G,m))}MG.clear()};
 const mCabIn=mm('mCabIn',0xf1ece3,{roughness:.85}),CL=[mm('mCl0',0x2f3e55,{roughness:.9}),mm('mCl1',0xd8d2c4,{roughness:.9}),mm('mCl2',0x8a6f55,{roughness:.9}),mm('mCl3',0xb9c4cc,{roughness:.9}),mm('mCl4',0x3d3d40,{roughness:.9}),mm('mCl5',0xa35d4f,{roughness:.9})];
 // 櫃體挖空：背板、側板、頂底板、隔板；衣櫃一格吊掛一格層板，收納櫃放層板與雜物
 const hollow=(F,y0,y1,mat,w)=>{const D=F.dep,lo=Math.min(F.a0,F.a1),hi=Math.max(F.a0,F.a1),e=.018*k,H=y1-y0;
   B2(F,lo,lo+e,0,D,H,mat,y0);B2(F,hi-e,hi,0,D,H,mat,y0);B2(F,lo+e,hi-e,0,.018,H-.036,mat,y0+.018);B2(F,lo+e,hi-e,0,D,.018,mat,y0);B2(F,lo+e,hi-e,0,D,.018,mat,y1-.018);B2(F,lo+e,hi-e,.018,.022,H-.036,mCabIn,y0+.018);
   const L=(hi-lo)*s,ns=Math.max(1,Math.round(L/(w?.9:.6))),sw=(hi-lo)/ns;for(let i=1;i<ns;i++){const a=lo+sw*i;B2(F,a-e/2,a+e/2,.02,D-.03,H-.036,mat,y0+.018)}
   let sd=(Math.abs(Math.round(lo*7+y0*131+hi))%2147483646)+1;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
   for(let i=0;i<ns;i++){const a0=lo+sw*i+e,a1=lo+sw*(i+1)-e;
     if(w&&H>1.6&&i%2===0){const ry=y1-.48;B2(F,a0,a1,.02,D-.03,.018,mat,y1-.4);B2(F,a0,a1,D/2-.01,D/2+.01,.02,M.mSteel,ry);
       let a=a0+.03*k;while(a<a1-.05*k){const t=(.02+rnd()*.025)*k,hh=.75+rnd()*.35;B2(F,a,Math.min(a+t,a1-.01*k),D/2-.22,D/2+.22,hh,CL[(rnd()*CL.length)|0],ry-hh);a+=t+.012*k}
       B2(F,a0+.03*k,a1-.03*k,.06,D-.06,.26,mCabIn,y0+.04)}
     else{const n=Math.max(1,Math.round(H/.36));for(let j=1;j<n;j++)B2(F,a0,a1,.02,D-.03,.018,mat,y0+H*j/n);
       for(let j=0;j<n;j++){const yb=y0+H*j/n+.02,gp=H/n-.06;if(gp<.1)continue;let a=a0+.02*k;while(a<a1-.06*k){if(rnd()<.3){a+=.06*k;continue}const t=(.03+rnd()*.12)*k,hh=Math.min(gp,.1+rnd()*.2),dd=.12+rnd()*Math.max(.02,D-.3);B2(F,a,Math.min(a+t,a1-.01*k),.04,.04+dd,hh,CL[(rnd()*CL.length)|0],yb);a+=t+.015*k}}}}};
 // 櫃門設定：平開／推拉（存 localStorage），開關狀態跨重建保留
 const near=(u,v,any)=>{let b=null,bd=1e9;for(const[t0,a,c]of LB){const t=t0.split('\n')[0];if(/比例尺|花台/.test(t)||(!any&&/鞋櫃|＋/.test(t)))continue;const d=Math.hypot(a-u,c-v);if(d<bd){bd=d;b=t}}if(FAM&&P.r3&&b)b=({'第三房':'書房','次臥':'孩子房'})[b]||b;return b||''};
 // 房名：找「看得到」（中間沒有牆）的最近房名標籤
 const nameAt=(u,v,any)=>{const cross=(a,b,c,d)=>WL.some(([o,p,b0,b1])=>{if(o==='h'){if((b-p)*(d-p)>=0)return false;const x=a+(c-a)*(p-b)/(d-b);return x>b0+1&&x<b1-1}if((a-p)*(c-p)>=0)return false;const y=b+(d-b)*(p-a)/(c-a);return y>b0+1&&y<b1-1});
   let b='',bd=1e9;for(const[t0,a,c]of LB){const t=t0.split('\n')[0];if(/比例尺|花台/.test(t)||(!any&&/鞋櫃|＋/.test(t)))continue;const d=Math.hypot(a-u,c-v);if(d<bd&&!cross(u,v,a,c)){bd=d;b=t}}
   if(FAM&&P.r3&&b)b=({'第三房':'書房','次臥':'孩子房'})[b]||b;return b};
 const mkCB=(u0,v0,u1,v1,kind,t0)=>{const key=`${pk}:c${Math.round(u0)}_${Math.round(v0)}`,rn=near((u0+u1)/2,(v0+v1)/2,1),rm=/鞋櫃/.test(rn)?rn:(nameAt((u0+u1)/2,(v0+v1)/2)||rn),c=DCFG[key]||{};
   let name=/玄關|鞋櫃/.test(rm)?'鞋櫃':rm+kind;const same=CABS.filter(x=>x.base===name).length;const cb={key,base:name,name:same?name+(same+1):name,ty:c.t||t0,t0,open:!!DST[key],t:DST[key]?1:0,L:[],ap(t){for(const f of this.L)f(t)}};CABS.push(cb);return cb};
 // 櫃門片：每片可轉（平開，成對從中間打開）或平移（推拉，前後兩軌）
 const cdoors=(F,y0,y1,dw,cb,mat)=>{const D=F.dep,lo=Math.min(F.a0,F.a1),hi=Math.max(F.a0,F.a1),L=(hi-lo)*s,sl=cb.ty==='slide';let n=Math.max(1,Math.round(L/dw));if(sl&&n<2)n=2;const lw=L/n,H=y1-y0;
   const W3=q=>{const[x,z]=PT(q[0],q[1]);return new T.Vector3(x,FY,z)},O=W3(F.pt(lo,0)),ex=W3(F.pt(lo+k,0)).sub(O).normalize(),ez=W3(F.pt(lo,1)).sub(O).normalize(),g=new T.Group();
   g.matrixAutoUpdate=false;g.matrix.makeBasis(ex,new T.Vector3(0,1,0),ez).setPosition(O);IG.add(g);
   const bx=(w,h,d,m,x,y,z,to)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.userData.cb=cb;to.add(o);return o};
   for(let i=0;i<n;i++){const x0=i*lw,x1=(i+1)*lw;
     if(!sl){const dd=i%2?-1:1,hx=i%2?x1:x0,pv=new T.Group();pv.position.set(hx,y0,D+.011);g.add(pv);bx(lw-.004,H-.008,.02,mat,dd*lw/2,H/2,0,pv);
       const tall=H>1.2;bx(.016,tall?.35:.016,.025,M.mGold,dd*(lw-.05),tall?Math.min(1.1,H*.5):H-.1,.02,pv);if(!tall)bx(.12,.016,.025,M.mGold,dd*(lw-.1),H-.1,.02,pv);
       cb.L.push(t=>{pv.rotation.y=-dd*1.7*t})}
     else{const fr=i%2===0,z=fr?D+.014:D-.014,mv=fr?(i===n-1?-lw:lw):0,lf=new T.Group();lf.position.set((x0+x1)/2,y0,z);g.add(lf);bx(lw+.01,H-.008,.02,mat,0,H/2,0,lf);
       bx(.016,.35,.006,M.mGold,(mv>0?-1:1)*(lw/2-.04),Math.min(1.1,H*.5),.012,lf);const bx0=(x0+x1)/2;cb.L.push(t=>{lf.position.x=bx0+mv*t})}}
   cb.ap(cb.t)};
 const cab=(u0,v0,u1,v1,h,m,niche,sd0,nm)=>{if(h>1.3)TALL.push({u0:Math.min(u0,u1),v0:Math.min(v0,v1),u1:Math.max(u0,u1),v1:Math.max(v0,v1),y0:0,y1:h,trans:0});LATE.push(()=>{const sd=sd0||backOf(u0,v0,u1,v1,(u1-u0)>=(v1-v0)?['t','b']:['l','r']),F=FR(u0,v0,u1,v1,sd),D=F.dep,mm2=m||M.mLac,cb=mkCB(u0,v0,u1,v1,h>1.5?'高櫃':'矮櫃','swing');if(nm)cb.name=cb.base=nm;
   OB.push([u0,v0,u1,v1,null,mm2,h,0]);fz(F,cb.ty==='slide'?.12:.45,'櫃門');F.B(F.a0,F.a1,0,D-.03,.08,M.mDark,0);
   if(niche&&h>1.6){hollow(F,.08,.95,mm2);hollow(F,1.25,h,mm2);const lo=Math.min(F.a0,F.a1),hi=Math.max(F.a0,F.a1),e=.018*k;
     B2(F,lo,hi,0,.02,.3,M.mWal,.95);B2(F,lo,lo+e,0,D,.3,mm2,.95);B2(F,hi-e,hi,0,D,.3,mm2,.95);B2(F,lo+e,hi-e,D-.32,D-.31,.01,mLedB,1.235);
     cdoors(F,.08,.95,.45,cb,mm2);cdoors(F,1.25,h,.45,cb,mm2)}
   else{hollow(F,.08,h,mm2);cdoors(F,.08,h,.45,cb,mm2)}})};
 // 掀床：把床墊、枕頭、被子收進一個以床頭為軸的群組，打開時床尾掀起約 45°，露出床箱收納格
 const lift=(i0,u0,v0,u1,v1,hd,name)=>{const ms=IG.children.slice(i0).filter(o=>{if(!o.isMesh)return false;const bb=new T.Box3().setFromObject(o),y=(bb.min.y+bb.max.y)/2-FY;return y>.3&&y<.9&&bb.max.y-bb.min.y<.5});
   const lr=hd==='l'||hd==='r',hu=hd==='l'?u0:hd==='r'?u1:(u0+u1)/2,hv=hd==='t'?v0:hd==='b'?v1:(v0+v1)/2,fu=hd==='l'?u1:hd==='r'?u0:hu,fv=hd==='t'?v1:hd==='b'?v0:hv;
   const[hx,hz]=PT(hu+(lr?(hd==='l'?.1:-.1)*k:0),hv+(lr?0:(hd==='t'?.1:-.1)*k)),[fx,fz]=PT(fu,fv),f=new T.Vector3(fx-hx,0,fz-hz).normalize(),ax=new T.Vector3().crossVectors(f,new T.Vector3(0,1,0)).normalize();
   const pv=new T.Group();pv.position.set(hx,FY+.32,hz);IG.add(pv);for(const m of ms){IG.remove(m);m.position.sub(pv.position);pv.add(m)}
   const key=`${pk}:lift${Math.round(u0)}_${Math.round(v0)}`,cb={key,base:name,name,ty:'lift',open:!!DST[key],t:DST[key]?1:0,L:[t=>pv.quaternion.setFromAxisAngle(ax,.8*t)],ap(t){for(const g of this.L)g(t)}};
   for(const m of ms)m.userData.cb=cb;const c=.06*k,mD=mm('mLiftIn',0x3b3833,{roughness:.9});R1(u0+c,v0+c,u1-c,v1-c,.004,mD,.322);
   const a0=lr?u0+c:v0+c,a1=lr?u1-c:v1-c;for(let i=1;i<3;i++){const a=a0+(a1-a0)*i/3;lr?R1(a-.6,v0+c,a+.6,v1-c,.02,M.mUph,.322):R1(u0+c,a-.6,u1-c,a+.6,.02,M.mUph,.322)}
   {const q=[[.15,.42,mm('mSuit1',0x5a6b7d,{roughness:.6})],[.5,.85,mm('mSuit2',0x9a7b5b,{roughness:.6})]];for(const[t0,t1,mt]of q){const p0=a0+(a1-a0)*t0,p1=a0+(a1-a0)*t1;lr?R1(p0,v0+c*2,p1,(v0+v1)/2,.04,mt,.322):R1(u0+c*2,p0,(u0+u1)/2,p1,.04,mt,.322)}}
   CABS.push(cb);cb.ap(cb.t)};
 // 半穿透高櫃：下段 90 cm 實木門收納，上段霧面玻璃門（Sean：不用全透明）
 const scab=(u0,v0,u1,v1,name)=>{TALL.push({u0:Math.min(u0,u1),v0:Math.min(v0,v1),u1:Math.max(u0,u1),v1:Math.max(v0,v1),y0:0,y1:2.4,trans:.55});LATE.push(()=>{const F=FR(u0,v0,u1,v1,backOf(u0,v0,u1,v1,(u1-u0)>=(v1-v0)?['t','b']:['l','r'])),D=F.dep,lo=Math.min(F.a0,F.a1),hi=Math.max(F.a0,F.a1),e=.02*k,mF=M.mGold,cb=mkCB(u0,v0,u1,v1,'高櫃','swing');cb.name=cb.base=name;
   OB.push([u0,v0,u1,v1,null,M.mLac,.9,0]);fz(F,.45,'櫃門');F.B(F.a0,F.a1,0,D-.03,.08,M.mDark,0);hollow(F,.08,.92,M.mLac);cdoors(F,.08,.92,.45,cb,M.mLac);
   /* 上段（Sean：減少壓迫感）：長虹玻璃門（直紋、半透明）＋朝玄關那一側也改玻璃，內有玻璃層板與擺飾，看得穿但不會一覽無遺 */
   const mFr=M.mFrost||(M.mFrost=(()=>{const c=document.createElement('canvas');c.width=64;c.height=4;const g=c.getContext('2d');for(let i=0;i<64;i++){const t=(i%8)/8;g.fillStyle=`rgb(${Math.round(225+28*Math.sin(t*Math.PI))},${Math.round(228+26*Math.sin(t*Math.PI))},${Math.round(226+26*Math.sin(t*Math.PI))})`;g.fillRect(i,0,1,4)}
     const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.repeat.set(5,1);const m=IM.M7(0xffffff,{map:t,roughness:.18,metalness:.05,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide});return m})());
   {const y0=.92,y1=2.4,H2=y1-y0,mG=M.mGlass,eB=e*.9,ends=[[lo,lo+eB],[hi-eB,hi]];
    const yA=1.36,yB=1.8,mCl=M.mGlass;for(const[a,b]of ends){if(1){B2(F,a,b,0,D,yA-y0-.015,mFr,y0+.015);B2(F,a,b,0,D,yB-yA,mCl,yA);B2(F,a,b,0,D,y1-.015-yB,mFr,yB);B2(F,a,b,0,D,.015,M.mLac,y0);B2(F,a,b,0,D,.015,M.mLac,y1-.015);B2(F,a,b,D-.015,D,H2,M.mLac,y0);B2(F,a,b,0,.015,H2,M.mLac,y0)}else B2(F,a,b,0,D,H2,M.mLac,y0)}
    B2(F,lo+eB,hi-eB,0,.018,H2-.036,M.mLac,y0+.018);B2(F,lo+eB,hi-eB,.018,.022,H2-.036,mCabIn,y0+.018);B2(F,lo+eB,hi-eB,0,D,.018,M.mLac,y0);B2(F,lo+eB,hi-eB,0,D,.018,M.mLac,y1-.018);
    for(const y of[1.36,1.8])B2(F,lo+eB,hi-eB,.022,D-.03,.01,mG,y);
    B2(F,lo+eB,hi-eB,.03,.034,.006,mm('mLedW',0xfff1d6,{emissive:0xffd9a0}),y1-.03);
    const A=t=>lo+(hi-lo)*t,mV=mm('mVase',0xe8e2d6,{roughness:.4}),mBk=mm('mBook2',0x6f6a62,{roughness:.8}),mBk2=mm('mBook3',0xb9a98f,{roughness:.8});
    B2(F,A(.15),A(.3),.03,.2,.2,mBk,.94);B2(F,A(.31),A(.42),.03,.18,.17,mBk2,.94);B2(F,A(.62),A(.8),.03,.16,.14,mV,.94);B2(F,A(.6),A(.72),.03,.15,.22,mV,1.81);B2(F,lo+eB,hi-eB,.03,.034,.006,mm('mLedW',0xfff1d6,{emissive:0xffd9a0}),yB-.016)}
   /* 與眼同高 1.36–1.8 m 不裝門（鏤空），兩端清玻，從玄關可直接看穿到客廳窗 */cdoors(F,.92,1.36,.45,cb,mFr);cdoors(F,1.8,2.4,.45,cb,mFr);
   for(const y of[.92,2.385])B2(F,lo,hi,D,D+.03,.015,M.mWal,y);})};   // 上段改霧面長虹玻璃門：看得到櫃內層次、但不會一覽無遺
 const DUSTM=M.mDust||(M.mDust=(()=>{const m=IM.M7(0xffffff,{map:M.mMarble.map,roughness:.55});m.color.copy(M.mMarble.color).multiplyScalar(.38);m.__lin=1;m.userData.tile=.6;return m})());   /* 落塵區：跟客廳同一款石紋，換成霧面、深一階的色（止滑、耐髒），隨風格變色 */
 // 分離式冷氣室內機（約 80×29×22 cm），掛在離地 2.2 m 以上
 const ac=(u0,v0,u1,v1)=>LATE.push(()=>{const F=FR(u0,v0,u1,v1,backOf(u0,v0,u1,v1)),D=F.dep,mA=mm('mAC',0xf7f7f5,{roughness:.35});
   F.B(F.a0,F.a1,0,D,.29,mA,2.22,.03);F.B(F.a0+.03*k,F.a1-.03*k,D-.02,D+.004,.012,mm('mACv',0x9a9da1,{roughness:.5}),2.25);F.B(F.a0+.02*k,F.a1-.02*k,D-.06,D,.03,mm('mACv',0x9a9da1,{roughness:.5}),2.22);
   const a=F.a0+(F.a1-F.a0)*.85;F.B(a,a+.02*k*Math.sign(F.a1-F.a0),D,D+.003,.012,mLedB,2.42)});
 // 摺疊穿鞋椅：平常收起貼牆，點一下放下（座高 45 cm、深 32 cm）
 const fold=(u0,v0,u1,v1,name)=>LATE.push(()=>{const F=FR(u0,v0,u1,v1,backOf(u0,v0,u1,v1)),lo=Math.min(F.a0,F.a1),hi=Math.max(F.a0,F.a1),L=(hi-lo)*s;
   const W3=q=>{const[x,z]=PT(q[0],q[1]);return new T.Vector3(x,FY,z)},O=W3(F.pt(lo,0)),ex=W3(F.pt(lo+k,0)).sub(O).normalize(),ez=W3(F.pt(lo,1)).sub(O).normalize(),g=new T.Group();g.matrixAutoUpdate=false;g.matrix.makeBasis(ex,new T.Vector3(0,1,0),ez).setPosition(O);IG.add(g);
   const key=`${pk}:fold${Math.round(u0)}_${Math.round(v0)}`,cb={key,base:name,name,ty:'lift',open:!!DST[key],t:DST[key]?1:0,L:[],ap(t){for(const f of this.L)f(t)}};
   const pv=new T.Group();pv.position.set(0,.43,.03);g.add(pv);const bx=(w,h,d,m,x,y,z,to)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.userData.cb=cb;to.add(o);return o};
   bx(L,.32,.03,M.mWal,L/2,.16,.015,pv);bx(L-.04,.3,.02,mm('mSeatC',0x8a7f72,{roughness:.95}),L/2,.16,-.01,pv);
   for(const x of[.06,L-.06]){bx(.03,.3,.03,M.mDark,x,.28,.015,g);bx(.03,.03,.05,M.mDark,x,.43,.035,g)}
   cb.L.push(t=>{pv.rotation.x=1.5708*t});CABS.push(cb);cb.ap(cb.t)});
 // 吊櫃（離地 y0–y1，靠牆那面為背）：挖空櫃體＋可開門片
 const hcab=(u0,v0,u1,v1,y0,y1,sd,name)=>LATE.push(()=>{const F=FR(u0,v0,u1,v1,sd||backOf(u0,v0,u1,v1)),cb=mkCB(u0,v0,u1,v1,'吊櫃','swing');if(name)cb.name=cb.base=name;hollow(F,y0,y1,M.mLac);cdoors(F,y0,y1,.45,cb,M.mLac)});
 const shower=(u0,v0,u1,v1,sd0)=>LATE.push(()=>{const sd=sd0||backOf(u0,v0,u1,v1),F=FR(u0,v0,u1,v1,sd),ac=F.ac,dc=F.dep/2;
   F.B(ac-.012*k,ac+.012*k,0,dc,.02,M.mSteel,2.15);F.Y(ac,dc,.14,.14,.015,M.mSteel,2.12);F.Y(ac+.25*k,.02,.012,.012,1.1,M.mSteel,.95);F.Y(ac+.25*k,.06,.035,.03,.12,M.mSteel,1.45);F.B(ac-.08*k,ac+.12*k,0,.05,.06,M.mSteel,1.05)});
 const tub=(u0,v0,u1,v1)=>{R(u0,v0,u1,v1,.55,M.mWhite);R(u0+.08*k,v0+.08*k,u1-.08*k,v1-.08*k,.02,M.mWater,.55)};
 const counter=(u0,v0,u1,v1)=>{CNT.push([u0,v0,u1,v1]);R(u0,v0,u1,v1,.1,M.mDark,0);R(u0,v0,u1,v1,.78,M.mWhite,.1);R(u0,v0,u1,v1,.04,M.mQuartz,.88)};
 const washer=(u0,v0,u1,v1)=>R(u0,v0,u1,v1,.85,M.mWhite);
 const rug=(u0,v0,u1,v1)=>RR(u0,v0,u1,v1,.014,M.mWool,.062,.006);
 const plant=(u,v)=>{const[x,z]=PT(u,v);if(P.views.some(w=>{const[a,b]=PT(w[1],w[2]);return Math.hypot(a-x,b-z)<1.6}))return;   // 視角鏡頭旁的植栽不放，免得擋住畫面
  const p=new T.Mesh(new T.CylinderGeometry(.12,.09,.3,24),M.mCeram);p.position.set(x,FY+.15,z);IG.add(p);
   for(const[dx,dy,dz,r]of[[0,.55,0,.16],[.08,.44,.04,.12],[-.07,.42,-.05,.11],[.01,.7,-.02,.1]]){const f=new T.Mesh(new T.SphereGeometry(r,14,10),M.mPlant);f.position.set(x+dx,FY+dy,z+dz);IG.add(f)}cyl(.01,.01,.3,M.mWal,x,.38,z)};
// 房門：牆上的落地開口自動裝門（平開／推拉／無門），點門開關，裝潢面板可換種類與開向
 const ARCS=[];IN.arcs=ARCS;
 const mkDoors=()=>{const md=P.door?[(P.door[0]+P.door[2])/2,(P.door[1]+P.door[3])/2]:null,pub=/客|餐|玄關|廚|走道|梯廳/,seen=new Set(),mL=M.mWal,mA=mm('mArc',0xb8862f,{emissive:0x5a3c10});
  for(const d of DW){const m=(d.a+d.b)/2,mu=d.hor?m:d.c,mv=d.hor?d.c:m;
   if(md&&Math.hypot(md[0]-mu,md[1]-mv)<70)continue;
   if(GL.some(q=>q[0]===d.hor&&Math.abs(q[1]-d.c)<4&&q[3]>d.a+2&&q[2]<d.b-2&&q[4]<.3))continue;
   const key=`${pk}:${d.hor?'h':'v'}${Math.round(d.c)}:${Math.round(d.a)}`;if(seen.has(key))continue;seen.add(key);
   const off=.35*k,pP=d.hor?[mu,mv+off]:[mu+off,mv],pM=d.hor?[mu,mv-off]:[mu-off,mv],n1=nameAt(...pP),n2=nameAt(...pM),nP=n1||n2?n1:near(...pP),nM=n1||n2?n2:near(...pM);
   const pb=t=>!t||pub.test(t);let side,name;if(pb(nP)&&!pb(nM)){side=-1;name=nM}else if(pb(nM)&&!pb(nP)){side=1;name=nP}else{side=/浴/.test(nM)&&!/浴/.test(nP)?-1:1;name=side>0?nP:nM}name=name||'房門';
   const same=RDOORS.filter(x=>x.base===name).length,dr0={};
   const df={t:'swing',h:(d.a-d.lo)<=(d.hi-d.b)?0:1,o:side,p:(d.a-d.lo)>(d.hi-d.b)?-1:1,f:-side,g:0};
   {const hit=(o,h)=>{const hu=h?d.b:d.a,n0=d.c+o*d.t/2,dd=h?-1:1,Rr=d.b-d.a;for(const q of OB){const[a0,b0,a1,b1,,m,hh,y]=q;if(m===M.mWall||m===M.mGlass||(y!=null&&y>1.9)||(hh!=null&&hh<.05))continue;
       const A0=d.hor?Math.min(a0,a1):Math.min(b0,b1),A1=d.hor?Math.max(a0,a1):Math.max(b0,b1),N0=d.hor?Math.min(b0,b1):Math.min(a0,a1),N1=d.hor?Math.max(b0,b1):Math.max(a0,a1);
       for(let i=1;i<=12;i++)for(let j=1;j<=12;j++){const x=dd*Rr*i/12.5,z=o*Rr*j/12.5;if(x*x+z*z>Rr*Rr)continue;const pa=hu+x,pn=n0+z;if(pa>A0&&pa<A1&&pn>N0&&pn<N1)return true}}return false};
    const tries=[[side,df.h],[side,1-df.h],[-side,df.h],[-side,1-df.h]],ok=tries.find(([o,h])=>!hit(o,h));if(ok){df.o=ok[0];df.h=ok[1]}else df.t='slide';dr0.hit=hit}
   if(FAM&&P.r3&&/主臥|孩子房/.test(name))df.t='slide';
   if(P.r3&&/書房|第三房/.test(name)&&(H.R3==='music'||H.R3==='study')){df.t='slide';df.g=1}
   const c=Object.assign({},df,DCFG[key]||{}),W=(d.b-d.a)*s,tw=d.t*s,hh=Math.min(d.h,2.4);
   const A=(a,n)=>{const[x,z]=d.hor?PT(a,n):PT(n,a);return new T.Vector3(x,FY,z)},O=A(d.a,d.c),ex=A(d.a+k,d.c).sub(O).normalize(),ez=A(d.a,d.c+k).sub(O).normalize(),g=new T.Group();
   g.matrixAutoUpdate=false;g.matrix.makeBasis(ex,new T.Vector3(0,1,0),ez).setPosition(O);IG.add(g);
   const op=DST[key]!=null?DST[key]:true,dr={key,base:name,name:same?name+(same+1):name,c,side,W,open:op,t:op?1:0,ap:()=>{},bump:c.t==='swing'&&dr0.hit(c.o,c.h),geom:{hor:d.hor,c:d.c,a:d.a,b:d.b,t:d.t,h:hh}};
   const bx=(w,h,dd,m,x,y,z,to=g,tag)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,dd),m);o.position.set(x,y,z);if(tag)o.userData.dr=dr;to.add(o);return o};
   for(const z of[1,-1]){bx(.05,hh+.05,.012,M.mPanel,-.025,(hh+.05)/2,z*(tw/2+.006));bx(.05,hh+.05,.012,M.mPanel,W+.025,(hh+.05)/2,z*(tw/2+.006));bx(W+.1,.05,.012,M.mPanel,W/2,hh+.025,z*(tw/2+.006))}   // 門套
   if(c.t==='swing'){const hx=c.h?W:0,dd=c.h?-1:1,zf=c.o*(tw/2-.025),L=W-.012,pv=new T.Group();pv.position.set(hx,0,zf);g.add(pv);
    bx(L,hh-.015,.04,mL,dd*(L/2+.004),(hh-.015)/2+.008,0,pv,1);
    for(const z of[1,-1]){bx(.13,.022,.022,M.mGold,dd*(L-.11),1.0,z*.038,pv,1);bx(.05,.07,.01,M.mGold,dd*(L-.065),1.0,z*.024,pv,1)}
    dr.ap=t=>{pv.rotation.y=-c.o*dd*1.57*t};
    {const pts=[new T.Vector3(hx,.03,zf),new T.Vector3(hx+dd*L,.03,zf)];for(let i=0;i<=16;i++){const a=i/16*Math.PI/2;pts.push(new T.Vector3(hx+dd*L*Math.cos(a),.03,zf+c.o*L*Math.sin(a)))}pts.push(new T.Vector3(hx,.03,zf));
     const ln=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0xb8862f}));ln.visible=false;g.add(ln);ARCS.push(ln)}
    {const n0=d.c+c.o*(d.t/2),n1=n0+c.o*.68*W*k,hu=c.h?d.b:d.a,h2=hu+(c.h?-1:1)*.68*(d.b-d.a),q=d.hor?[hu,n0,h2,n1]:[n0,hu,n1,h2];FZ.push([...nrm(q),name+'門迴旋'])}}
   else if(c.t==='slide'){const zf=c.f*(tw/2+.035),L=W+.06,lf=new T.Group();lf.position.set(W/2,0,zf);g.add(lf);
    if(c.g){for(const x of[-1,1])bx(.045,hh-.01,.035,mL,x*(L/2-.0225),(hh-.01)/2+.005,0,lf,1);for(const y of[.04,hh-.04])bx(L,.07,.035,mL,0,y,0,lf,1);bx(L-.08,.03,.035,mL,0,1.05,0,lf,1);bx(L-.08,hh-.12,.008,M.mGlass,0,hh/2,0,lf,1)}
    else bx(L,hh-.01,.035,mL,0,(hh-.01)/2+.005,0,lf,1);
    for(const z of[1,-1])bx(.02,.32,.012,M.mGold,-c.p*(L/2-.07),1.0,z*.024,lf,1);
    bx(2*W+.12,.05,.06,M.mPanel,W/2+c.p*W/2,hh+.025,zf);
    dr.ap=t=>{lf.position.x=W/2+c.p*(W-.05)*t};
    {const n0=d.c+c.f*(d.t/2),n1=n0+c.f*.08*k,a0=c.p>0?d.b:d.a-(d.b-d.a),a1=c.p>0?d.b+(d.b-d.a):d.a,q=d.hor?[a0,n0,a1,n1]:[n0,a0,n1,a1];FZ.push([...nrm(q),name+'拉門收納'])}}
   {const ap=(c.t==='swing'?(c.h?-1:1):c.t==='slide'?-c.p:1),xs=ap>0?W+.16:-.16,ok=(d.a+xs*k)>d.lo+4&&(d.a+xs*k)<d.hi-4,x2=ok?xs:(ap>0?-.16:W+.16),zs=side*(tw/2+.006),mSw=M.mSw||(M.mSw=IM.M7(0xfbfbf9,{roughness:.4}));
    bx(.086,.086,.01,mSw,x2,1.2,zs);bx(.03,.04,.004,M.mPanel,x2,1.2,zs+side*.006);bx(.086,.086,.01,mSw,x2+(ap>0?.12:-.12),.3,zs);bx(.012,.024,.004,M.mDark,x2+(ap>0?.12:-.12)-.012,.3,zs+side*.006);bx(.012,.024,.004,M.mDark,x2+(ap>0?.12:-.12)+.012,.3,zs+side*.006)}   // 門把側：開關（1.2 m）＋插座（30 cm）
   dr.ap(dr.t);RDOORS.push(dr)}};
const H={RR,nst,chair,lamp,R,floor,wall,glass,G,box,PT,M7:IM.M7,lab,WH,M,bed,sofa,ward,desk,table,tv,ctab,pend,cyl,toilet,tub,counter,fridge,washer,sink,ih,vanity,shower,cab,mm,s,lift,hcab,scab,DUSTM,ac,fold,DUST,ST:STOR,R3:FAM&&P.r3?'study':R3,FAM,INS,IG,FY,slide:(ms,dv)=>{SLD=SLD||{t:slOpen?1:0,p:[]};const[a0,b0]=PT(0,0),[a1,b1]=PT(0,-dv);for(const m of ms)SLD.p.push({m,x:m.position.x,z:m.position.z,dx:a1-a0,dz:b1-b0})},dim:(t,u0,v0,u1,v1,u,v)=>lab(`${t}\n${((u1-u0)*s).toFixed(2)}×${((v1-v0)*s).toFixed(2)} m`,u==null?(u0+u1)/2:u,v==null?(v0+v1)/2:v),rug,plant,col,T1:Math.round(.2*k),T2:Math.round(.12*k)};
 P.build(H);for(const f of LATE)f();mkDoors();flushMG();
 // 窗戶進光：每個窗／落地門內側 0.6 m 放一盞點光，強度隨開窗面積
 {const[cx0,cz0]=PT(...P.c);WLP.forEach((l,i)=>{const w=WIN[i];l.userData.a=0;if(!w)return;const[x,z]=PT(w[0],w[1]),d=Math.hypot(cx0-x,cz0-z)||1;l.position.set(x+(cx0-x)/d*.6,FY+Math.min(w[2],1.6),z+(cz0-z)/d*.6);l.userData.a=Math.min(2.2,w[3])})}try{applyLit()}catch(_){}
 // 家具接地陰影（柔邊）：落地家具底下鋪一層淡淡的暗影，讓家具「坐」在地上
 {const tex=CSHT||(CSHT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.filter='blur(14px)';g.fillStyle='#000';g.fillRect(28,28,72,72);const t=new T.CanvasTexture(c);return t})());
  const mt=CSHM||(CSHM=new T.MeshBasicMaterial({color:0x000000,alphaMap:tex,transparent:true,opacity:.42,depthWrite:false}));
  for(const o of OB){const[u0,v0,u1,v1,,m,h,y]=o;if(y==null||y>.05||m===M.mWall||m===M.mGlass||h>=WH-.05)continue;const[x0,z0]=PT(u0,v0),[x1,z1]=PT(u1,v1),w=Math.abs(x1-x0),d=Math.abs(z1-z0);if(w<.05||d<.05||w*d>6)continue;
   const pl=new T.Mesh(new T.PlaneGeometry(w*1.56+.14,d*1.56+.14),mt);pl.rotation.x=-Math.PI/2;pl.position.set((x0+x1)/2,FY+.006,(z0+z1)/2);pl.renderOrder=1;IG.add(pl)}}
 // 比例尺（只在格局俯視顯示）：1 m 黑白相間、共 3 m，浮在牆頂高度，放在戶外走廊側
 {const g=new T.Group(),v0=P.bb[3]+22,u0=P.bb[0]+20,mB=mm('mSbB',0x1a1a1a,{roughness:.8}),mW=mm('mSbW',0xffffff,{roughness:.8});
  for(let i=0;i<6;i++){const o=R1(u0+i*.5*k,v0,u0+(i+1)*.5*k,v0+.045*k,.02,i%2?mW:mB,WH+.05);IG.remove(o);g.add(o)}
  {const o=R1(u0-.008*k,v0-.008*k,u0+3.008*k,v0+.053*k,.015,mB,WH+.04);IG.remove(o);g.add(o)}
  IG.add(g);g.visible=false;IN.sbar=g;lab('比例尺 每格 50 cm・共 3 m',u0+1.5*k,v0+.22*k,WH+.08)}
 // 公共梯廳（從大門往外看到的地方）：大理石地坪、天花、香檳飾板牆、電梯門與樓層標示，兩端封牆
 {const hz=4.25,x0=-12.5,x1=12.5,hw=x1-x0;box(hw,.06,2*hz,M.mMarble,0,.03,0);
  {const c=box(hw,.05,2*hz,M.mCeil,0,WH+.03,0);IG.remove(c);CG.add(c)}
  for(let x=-10;x<=10;x+=2.5){const l=box(.5,.02,.5,M.mLed||M.mShade,x,WH-.01,0);IG.remove(l);CG.add(l)}
  for(const x of[x0,x1])box(.12,WH,2*hz,M.mWall,x,WH/2,0);
  // 邊間（A1、A5、A6、A9）大門外的小梯廳：接到中央走廊
  for(const sx of[1,-1])for(const sz of[1,-1]){const cx=sx*9.45,cz=sz*5.45;box(2.4,.06,2.4,M.mMarble,cx,.03,cz);{const c=box(2.4,.05,2.4,M.mCeil,cx,WH+.03,cz);IG.remove(c);CG.add(c)}
   box(2.4,WH,.12,M.mWall,cx,WH/2,sz*6.65);box(.12,WH,2.4,M.mWall,sx*8.3,WH/2,cz)}
  // 整層樓的樓板、天花與外牆內側（自家以外的範圍）：避免從走廊或門口看出去看到天空、地面馬路
  {const[a0,b0]=PT(P.bb[0],P.bb[1]),[a1,b1]=PT(P.bb[2],P.bb[3]),ox0=Math.min(a0,a1)-.35,ox1=Math.max(a0,a1)+.35,oz0=Math.min(b0,b1)-.35,oz1=Math.max(b0,b1)+.35;
   const mine=(x,z)=>x>ox0&&x<ox1&&z>oz0&&z<oz1,slab=M.mPanel;
   for(const[w,d,x,z]of[[22,24,0,0],[11,21,16.5,-.5],[11,21,-16.5,-.5]]){box(w,.1,d,slab,x,-.06,z);const c=box(w,.12,d,M.mCeil,x,WH+.09,z);IG.remove(c);CG.add(c)}
   // 別戶：關燈、拉上窗簾、蓋上天花（俯視時只看得到自己這戶是打開的，其他戶是一塊塊封閉的量體）
   {const mR=mm('mRoofO',0xd9d5ce,{roughness:.9,emissive:0x3a3834}),G=.5,lob=(x,z)=>Math.abs(Math.abs(x)-9.45)<1.25&&Math.abs(Math.abs(z)-5.45)<1.25,hall=(x,z)=>Math.abs(x)<12.5&&Math.abs(z)<4.32;
    for(const[w,d,x0,z0]of[[22,24,0,0],[11,21,16.5,-.5],[11,21,-16.5,-.5]])for(let z=z0-d/2+G/2;z<z0+d/2;z+=G){let st=null;
     for(let x=x0-w/2+G/2;x<=x0+w/2+G/2;x+=G){const ok=x<x0+w/2&&!mine(x,z)&&!hall(x,z)&&!lob(x,z);
      if(ok&&st===null)st=x;if(!ok&&st!==null){box(x-st,.14,G+.005,mR,(st+x)/2-G/2,WH+.1,z);st=null}}}}
   const ring=[[-22,-11],[-11,-11],[-11,-12],[11,-12],[11,-11],[22,-11],[22,10],[11,10],[11,12],[-11,12],[-11,10],[-22,10],[-22,-11]];
   const seg=(x0,z0,x1,z1)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/.5));for(let i=0;i<n;i++){const t=(i+.5)/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;if(mine(x,z))continue;
     const hor=Math.abs(z1-z0)<1e-6;box(hor?L/n+.01:.15,WH,hor?.15:L/n+.01,M.mWall,x,WH/2,z)}};
   for(let i=0;i<ring.length-1;i++)seg(...ring[i],...ring[i+1]);
   // 走廊兩側的分戶牆（別戶不開放），保留邊間小梯廳的開口
   for(const sz of[1,-1])for(let x=-12.25;x<12.5;x+=.5){if(mine(x,sz*4.3)||(Math.abs(x)>8.3&&Math.abs(x)<10.6))continue;box(.51,WH,.12,M.mWall,x,WH/2,sz*4.31)}}
  // 中央核心：電梯 4 部＋樓梯間
  box(13,WH,4.4,M.mWal,0,WH/2,0);
  for(const sz of[1,-1])for(const x of[-4.6,-1.5,1.5,4.6]){box(1.2,2.2,.05,M.mGold,x,1.1,sz*2.23);box(.02,2.2,.06,M.mDark,x,1.1,sz*2.24);box(1.5,.1,.06,M.mGold,x,2.35,sz*2.24)}
  for(const sz of[1,-1]){box(13.1,.08,.06,M.mGold,0,WH-.25,sz*2.23);box(.5,.5,.04,M.mDark,-6.2,1.35,sz*2.24)}   // 天花收邊、按鈕面板
  for(const sz of[1,-1])for(const x of[-9.5,9.5]){box(.6,.9,.6,M.mCeram||M.mWhite,x,.45,sz*(hz-.5))}}   // 端景盆台
 // 內開大門＋電子鎖（點門或按「開大門」可開關；開門時電子鎖燈號由紅轉綠）
 {const D=P.door;UD=null;if(D){const[hx,hz]=PT(D[0],D[1]),[ex,ez]=PT(D[2],D[3]),[cx,cz]=PT(...P.c),dx=ex-hx,dz=ez-hz,L=Math.hypot(dx,dz)-.03,base=Math.atan2(-dz,dx);
  const dir=th=>[Math.cos(base+th),-Math.sin(base+th)],sg=(()=>{const[a,b]=dir(Math.PI/2);return a*(cx-hx)+b*(cz-hz)>0?1:-1})();
  const piv=new T.Group();piv.position.set(hx,FY,hz);piv.rotation.y=base;IG.add(piv);const leaf=new T.Group();piv.add(leaf);
  const add=(g,m,x,y,z,to=leaf)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);to.add(o);return o};
  add(new T.BoxGeometry(L,2.08,.05),M.mWal,L/2+.015,1.04,0);
  for(const z of[.027,-.027]){for(const[y,h]of[[.35,.02],[1.75,.02]])add(new T.BoxGeometry(L-.2,h,.006),M.mGold,L/2,y,z);
   for(const x of[.1,L-.1])add(new T.BoxGeometry(.02,1.42,.006),M.mGold,x,1.05,z);
   add(new T.BoxGeometry(.075,.3,.03),M.mDark,L-.13,1.12,z+Math.sign(z)*.012);                         // 電子鎖本體
   add(new T.BoxGeometry(.05,.11,.004),new T.MeshBasicMaterial({color:0x3fa9ff}),L-.13,1.2,z+Math.sign(z)*.03); // 觸控密碼面板
   add(new T.BoxGeometry(.16,.025,.025),M.mGold,L-.2,1.0,z+Math.sign(z)*.04)}                            // 把手
  const led=add(new T.BoxGeometry(.015,.015,.06),new T.MeshBasicMaterial({color:0xff3b30}),L-.13,1.31,0);
  for(const[a,b,h]of[[-.04,.0,2.14],[L+.03,L+.07,2.14]])add(new T.BoxGeometry(b-a,h,.16),M.mPanel,(a+b)/2,h/2,0,piv);   // 門框
  add(new T.BoxGeometry(L+.11,.06,.16),M.mPanel,L/2+.015,2.13,0,piv);
  UD={piv,leaf,s:sg,a:0,open:false,led};if(typeof setUD==="function")setUD(false)}}
 const[b0,b1,b2,b3]=P.bb;{const c=R(b0,b1,b2,b3,.05,M.mCeil,WH);IG.remove(c);CG.add(c)}IN.ceil=CG;
 // 俯視格局時隱藏可見天花板，改用隱形遮光代理片避免太陽從正上方直接灌進無窗房
 {const[sx0,sz0]=PT(b0,b1),[sx1,sz1]=PT(b2,b3),sw=Math.abs(sx1-sx0),sd=Math.abs(sz1-sz0);
  const sc=new T.Mesh(new T.BoxGeometry(sw,.04,sd),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}));
  sc.position.set((sx0+sx1)/2,FY+WH+.04,(sz0+sz1)/2);sc.castShadow=true;sc.receiveShadow=false;sc.visible=false;sc.userData.isShadowCeil=1;IG.add(sc);IN.shadowCeil=sc}
 const sbarSet=new Set();if(IN.sbar)IN.sbar.traverse(x=>sbarSet.add(x));const arcSet=new Set(ARCS);
 IG.traverse(o=>{if(!o.isMesh)return;
  if(o===IN.shadowCeil){o.castShadow=true;o.receiveShadow=false;return}
  if(sbarSet.has(o)||arcSet.has(o)){o.castShadow=false;o.receiveShadow=false;return}
  const mats=[].concat(o.material);
  mats.forEach(m=>{if(m.__lin)return;m.__lin=1;if(m.color)m.color.convertSRGBToLinear();if(m.emissive)m.emissive.convertSRGBToLinear()});
  const isTrans=mats.some(m=>m.transparent||m===CSHM||m===M.mGlass||m===M.mGlass2||m===M.mFrost);
  const isLed=mats.some(m=>m===M.mLed||m===M.mLedB||m===M.mLedC);
  o.receiveShadow=!isTrans;o.castShadow=!isTrans&&!isLed});
 P.lt.forEach(([u,v],i)=>{const[x,z]=PT(u,v);ILT[i].position.set(x,FY+2.5,z)});
 const[cx,cz]=PT(...P.c);
 Object.assign(IN,{U,F,FY,P,PT,R:R0,cx,cz,C:new T.Vector3(...LW(cx,FY+1.5,cz)),win:PT(...P.win),WH,WINS,WALLS,FLRS,TALL,LB,s,shadowCeil:IN.shadowCeil});
 if(typeof DAYLIGHT!=='undefined')DAYLIGHT.onRebuild();
}
buildInterior(24,'A7');
