'use strict';
/* ---------- 3D 地圖：火力特效（階段 3；規格 docs/view3d-plan.md）----------
   做法：fxanim.js 最底層的特效函式（fxFlash／fxRing／fxSparks／fxText／fxPuff／fxShot／fxShake）在 3D 模式時改呼叫這裡的同名 3D 版，
   上層的組合（彈道飛彈、巡弋飛彈、攔截、齊射、砲擊、命中、殲滅）完全不動，所以時間點與規則副作用（ghostDrop、空降旅出現、toast）和 2D 相同。
   座標：2D 地圖像素 p=[x,y] → 世界 (x·V3K, 地形高度, y·V3K)。2D 的「弧度」arc（往上彎的像素）在 3D 變成真的高度。
   大小：火光、煙、文字都是固定螢幕大小的 Sprite（sizeAttenuation:false，同棋子立牌），縮遠也看得到。
   用 fxanim 的 tween（同樣乘 fxK() 播放速度），每一格呼叫 v3Wake() 讓繪製迴圈在播放期間保持運作。 */
const V3F={grp:null,tex:{},txt:new Map(),n:0,S:1.6,ALT:1.6,MS:1.3};
const v3FxOn=()=>typeof V3!=='undefined'&&V3.on&&V3.ready;
function v3FxGrp(){if(!V3F.grp){V3F.grp=new V3.T.Group();V3F.grp.renderOrder=3;V3.scene.add(V3F.grp);}return V3F.grp;}
function v3FxTex(kind){ // 共用貼圖：glow 柔光圓點、ring 圓環、puff 煙團（只建一次）
  let t=V3F.tex[kind];if(t)return t;
  const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  if(kind==='disc'){x.fillStyle='#fff';x.beginPath();x.arc(32,32,31,0,Math.PI*2);x.fill();} // 2D 的火光、煙都是實心圓
  else if(kind==='spark'){c.width=64;c.height=16;x.strokeStyle='#fff';x.lineWidth=12;x.lineCap='round';x.beginPath();x.moveTo(8,8);x.lineTo(56,8);x.stroke();}
  else{const g=x.createRadialGradient(32,32,0,32,32,32);
    if(kind==='puff'){g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.6,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');}
    else{g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');}
    x.fillStyle=g;x.fillRect(0,0,64,64);}
  t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;V3F.tex[kind]=t;return t;
}
function v3FxRingTex(lw){ // 圓環：線寬固定 2D 像素，半徑變大時環變細，所以依「線寬／直徑」分幾種貼圖輪流用
  const key='ring'+lw;let t=V3F.tex[key];if(t)return t;
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.strokeStyle='#fff';x.lineWidth=lw;x.beginPath();x.arc(64,64,63-lw/2,0,Math.PI*2);x.stroke();
  t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;V3F.tex[key]=t;return t;
}
const V3_RLW=[2,3,5,8,13,22,40];
const v3FxK=()=>Math.max(.15,Math.min(1,V3U.m/V3U.px)); // 遠看時特效圖示、飄字與棋子同比例變小（V3U.m 是棋子目前每單位實際像素，近看＝V3U.px 時為 1）
const v3FxPx=()=>v3UScale()*V3F.S*v3FxK(); // 1 個 2D 像素 → sprite 縮放（固定螢幕大小，遠看時隨棋子縮小）
// 飛行物（飛機、直升機、飛彈弧線）的高度：飛在高山上時若逐點跟著地形起伏，每一幀高度跳動會看起來在抖。
// 空中（alt>1）改用周圍 5×5 點（半徑約 24 像素）地形的加權平均高度——高度隨位置平滑變化，不再抖動；飛行物圖示不做深度測試，不會被山遮住。地面特效（alt 很小）維持原本逐點貼地。
const V3FH_W=[1,2,3,2,1];
function v3FxFlyH(x,z){const D=12*V3K;let sum=0,ws=0;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const w=V3FH_W[i+2]*V3FH_W[j+2];sum+=w*v3Height(x+i*D,z+j*D);ws+=w;}return sum/ws;}
function v3FxW(p,alt){const x=p[0]*V3K,z=p[1]*V3K,a=alt||0;return new V3.T.Vector3(x,(a>1?v3FxFlyH(x,z):v3Height(x,z))+.4+a,z);}
function v3FxWpp(v){return V3.cam.position.distanceTo(v)*v3UScale()*V3F.S*v3FxK();} // 該位置 1 個螢幕像素（×S）等於幾個世界單位
function v3FxSprite(tex,col,op){
  const m=new V3.T.SpriteMaterial({map:tex,color:new V3.T.Color(col||'#fff'),transparent:true,opacity:op==null?1:op,depthTest:false,depthWrite:false,sizeAttenuation:false});
  const s=new V3.T.Sprite(m);s.renderOrder=3;v3FxGrp().add(s);V3F.n++;return s;
}
function v3FxKill(o){if(!o)return;if(o.parent)o.parent.remove(o);if(o.material){if(o.material.map&&o.material.map.userData.txt)v3FxTxtRel(o.material.map);o.material.dispose();}if(o.geometry)o.geometry.dispose();V3F.n--;}
function v3FxTween(ms,fn,end){tween(ms,k=>{if(!V3.on)return;fn(k);v3Wake();},end);} // 切回 2D 後照樣跑完（時間點不變），只是不再更新畫面
function v3FxFlash(p,r1,r2,col,ms,alt){const s=v3FxSprite(v3FxTex('disc'),col,.9);s.position.copy(v3FxW(p,alt));
  v3FxTween(ms,k=>{const r=(r1+(r2-r1)*k)*2*v3FxPx();s.scale.set(r,r,1);s.material.opacity=.9*(1-k);},()=>v3FxKill(s));}
function v3FxRing(p,r1,r2,col,ms,w){const s=v3FxSprite(v3FxRingTex(5),col,1);s.position.copy(v3FxW(p));w=w||2;
  v3FxTween(ms,k=>{const rp=r1+(r2-r1)*k,r=rp*2*v3FxPx();s.scale.set(r,r,1);s.material.opacity=1-k;
    const need=128*w/(2*Math.max(1,rp));let b=V3_RLW[0];for(const v of V3_RLW)if(Math.abs(v-need)<Math.abs(b-need))b=v;const t=v3FxRingTex(b);if(s.material.map!==t)s.material.map=t;},()=>v3FxKill(s));}
function v3FxSparks(p,n,len,col,ms){ // 2D 是由中心向外的短線（線寬 2、圓頭），這裡同樣用短線貼圖，朝螢幕上的放射方向轉
  const c=v3FxW(p,1),R=new V3.T.Vector3(),U=new V3.T.Vector3();V3.cam.matrixWorld.extractBasis(R,U,new V3.T.Vector3());
  const ss=[];for(let i=0;i<n;i++){const s=v3FxSprite(v3FxTex('spark'),col,1),a=Math.PI*2*i/n+NR()*.6;s.material.rotation=Math.atan2(-Math.sin(a)*.8,Math.cos(a));ss.push([s,Math.cos(a),Math.sin(a)*.8]);}
  v3FxTween(ms,k=>{const w=v3FxWpp(c),q=v3FxPx(),r0=4+len*k*.55,r1=4+len*k,d=(r0+r1)/2*w;
    for(const [s,dx,dy] of ss){s.position.copy(c).addScaledVector(R,dx*d).addScaledVector(U,-dy*d);s.scale.set((r1-r0+3)*q,3*q,1);s.material.opacity=1-k;}},()=>ss.forEach(([s])=>v3FxKill(s)));}
let V3PUFF=0;
function v3FxPuff(p,r1,r2,col,op,ms,alt){
  if(V3PUFF>(LITE?40:150))return;V3PUFF++;
  const s=v3FxSprite(v3FxTex('disc'),col,op),b=v3FxW(p,alt);s.position.copy(b);
  v3FxTween(ms,k=>{const r=(r1+(r2-r1)*Math.sqrt(k))*2*v3FxPx();s.scale.set(r,r,1);s.position.y=b.y+k*1.5;s.material.opacity=op*(1-k)*(1-k);},()=>{v3FxKill(s);V3PUFF--;});}
const V3FX_TXT={atk:'#c8372d',def:'#1f5aa6',dead:'#7a1810'};
function v3FxTxtTex(s,cls){ // 浮動文字貼圖：同文字同顏色共用，最後一個用完才釋放
  const key=cls+'|'+s;let e=V3F.txt.get(key);if(e){e.n++;return e.t;}
  const big=cls==='dead',fs=big?30:26,c=document.createElement('canvas'),x=c.getContext('2d'),font='900 '+fs+'px '+(getComputedStyle(document.body).fontFamily||'sans-serif');
  x.font=font;const w=Math.ceil(x.measureText(s).width)+16;c.width=w;c.height=fs+16;
  x.font=font;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=7;x.strokeStyle='#fff';x.strokeText(s,w/2,c.height/2);x.fillStyle=V3FX_TXT[cls]||'#333';x.fillText(s,w/2,c.height/2);
  const t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;t.userData.txt=key;t.userData.w=w/2;t.userData.h=c.height/2;V3F.txt.set(key,{t,n:1});return t;
}
function v3FxTxtRel(t){const e=V3F.txt.get(t.userData.txt);if(e&&--e.n<=0){V3F.txt.delete(t.userData.txt);t.dispose();}}
function v3FxText(p,str,cls,ms){
  const t=v3FxTxtTex(str,cls),s=v3FxSprite(t,'#fff',1),b=v3FxW(p,1);s.center.set(.5,0);s.position.copy(b);
  v3FxTween(ms||950,k=>{const q=v3FxPx(),vis=Math.max(0,Math.min(1,(13*V3F.S*v3FxK()-5)/4)); // 字小於約 5px 看不清就隱藏、5～9px 淡出（戰報照常記錄）；每幀重算，縮放中也跟著變
    s.scale.set(t.userData.w*q,t.userData.h*q,1);s.center.set(.5,-(18+18*k)/t.userData.h*1.0);s.material.opacity=vis*(k<.65?1:1-(k-.65)/.35);s.visible=vis>0;},()=>v3FxKill(s));
}
/* 飛行物：a→b 的地面路徑＋高度（2D 弧度 arc → 高度 |arc|·V3K·ALT，拋物線）；途中不低於地形。
   畫法照 2D：飛彈用同樣的造型（FXSHAPE 的路徑、灰邊、尾焰與亮芯閃動、外圍光暈）貼成圖示朝飛行方向轉；尾跡是一條由尾焰色漸變成灰白、漸細漸淡的帶狀色帶；
   有 puff 的彈種（彈道飛彈、火箭）沿途留煙。非飛彈（砲彈）是實心圓點加一段直線尾跡。 */
function v3FxMisTex(shape,col,trail,v){ // 飛彈圖示貼圖（朝右、中心在彈體中心）；v＝尾焰長短的 4 種樣子，每格隨機換一種造成閃動
  const key='ms|'+shape+'|'+col+'|'+trail+'|'+v;let t=V3F.tex[key];if(t)return t;
  const sh=FXSHAPE[shape]||FXSHAPE.asm,U=2.8,c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,64);x.scale(U,U);
  x.globalAlpha=sh.glowO||.2;x.fillStyle=trail;x.beginPath();x.arc(0,0,sh.glow||5,0,Math.PI*2);x.fill();x.globalAlpha=1;
  const fs=sh.fl==null?1:sh.fl,fl=(7+v*2)*fs,fw=(2.6+v*.25)*Math.max(.4,fs),tx=sh.tail||7;
  if(fs>0){x.fillStyle=sh.flameC||'#ff8a1f';x.fill(new Path2D('M-'+tx+',0L-'+(tx+fl)+','+(-fw*.35)+'L-'+(tx+fl*.6)+',0L-'+(tx+fl)+','+(fw*.35)+'Z M-'+tx+','+(-fw)+'Q-'+(tx+fl*.8)+',0 -'+tx+','+fw+'Z'));
    x.fillStyle='#fff6c0';x.fill(new Path2D('M-'+tx+','+(-1.3*fs)+'Q-'+(tx+fl*.55)+',0 -'+tx+','+(1.3*fs)+'Z'));}
  const bp=new Path2D(sh.d);x.fillStyle=col;x.fill(bp);x.strokeStyle='#3a3a3a';x.lineWidth=.45;x.lineJoin='round';x.stroke(bp);
  t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;V3F.tex[key]=t;return t;
}
function v3FxRibbon(n){ // 帶狀色帶：n 個點、每點左右兩個頂點（含 RGBA 漸層），每格重新擺位置
  const T=V3.T,g=new T.BufferGeometry(),idx=[];for(let i=0;i<n-1;i++){const a=2*i;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*6),3));g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*8),4));g.setIndex(idx);
  const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide}),o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=3;v3FxGrp().add(o);V3F.n++;return o;
}
function v3FxRibbonSet(o,pts,wpx,cols){ // pts：世界座標點列；wpx：每點寬度（2D 像素）；cols：每點 [r,g,b,a]
  const pos=o.geometry.attributes.position,col=o.geometry.attributes.color,F=V3.cam.getWorldDirection(new V3.T.Vector3()),d=new V3.T.Vector3(),sd=new V3.T.Vector3();
  for(let i=0;i<pts.length;i++){
    const P=pts[i],Q=pts[Math.min(pts.length-1,i+1)],Pp=pts[Math.max(0,i-1)];d.copy(Pp).sub(Q);if(d.lengthSq()<1e-12)d.set(1,0,0);d.normalize();
    sd.crossVectors(d,F);if(sd.lengthSq()<1e-9)sd.set(0,1,0);sd.normalize().multiplyScalar(.5*wpx[i]*v3FxWpp(P));
    pos.setXYZ(2*i,P.x+sd.x,P.y+sd.y,P.z+sd.z);pos.setXYZ(2*i+1,P.x-sd.x,P.y-sd.y,P.z-sd.z);
    const c=cols[i];col.setXYZW(2*i,c[0],c[1],c[2],c[3]);col.setXYZW(2*i+1,c[0],c[1],c[2],c[3]);}
  pos.needsUpdate=true;col.needsUpdate=true;
}
// 巡弋飛彈（o.low＝'cm' 對地／'asm' 反艦）的 3D 軌跡：真實的亞音速巡弋飛彈不飛拋物線，而是貼地低飛——
// 發射後從發射點爬升到巡航高度、沿地形剖面飛行（陸上約 30～100 m、海上掠海約 5～15 m）、末端俯衝命中；反艦型在命中前有一小段拉起再俯衝（pop-up）。
// 地形跟隨有爬升／下降率限制：先沿航線取 48 個節點（每點取附近地形最高處，翻山脊前就先抬升），再做斜率限制（只能緩慢爬升、緩慢下降），所以軌跡是平順的、不會逐點跟著山形抖動。
function v3FxCruise(A,B,kind,hA,hB){
  const N=48,dx=B[0]-A[0],dz=B[1]-A[1],dl=Math.hypot(dx,dz)||1,st=dl/N,C=kind==='asm'?1.0:2.0,R=6*V3K,sm=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
  const r=[];for(let i=0;i<=N;i++){const k=i/N,x=A[0]+dx*k,z=A[1]+dz*k;let g=v3Height(x,z);for(const [ox,oz] of [[R,0],[-R,0],[0,R],[0,-R]])g=Math.max(g,v3Height(x+ox,z+oz));
    const clr=C*sm(k/.1)*(1-sm((k-.9)/.1)),pop=kind==='asm'&&k>.78&&k<.9?3*Math.sin(Math.PI*(k-.78)/.12):0;r.push(g+.4+clr+pop);}
  const up=st*.45,dn=st*.6,p=r.slice();
  for(let i=1;i<=N;i++)if(i/N<.9)p[i]=Math.max(p[i],p[i-1]-dn);          // 下降率限制
  for(let i=N-1;i>=0;i--)p[i]=Math.max(p[i],p[i+1]-up);                    // 爬升率限制：提早抬升
  p[0]=hA;p[N]=hB;return p;
}
function v3FxShot(a,b,o){
  const T=V3.T,A=[a[0]*V3K,a[1]*V3K],B=[b[0]*V3K,b[1]*V3K],hA=v3Height(A[0],A[1])+.4,hB=v3Height(B[0],B[1])+.4,H=Math.abs(o.arc||0)*V3K*V3F.ALT;
  const dx=B[0]-A[0],dz=B[1]-A[1],dl=Math.hypot(dx,dz)||1,nx=-dz/dl,nz=dx/dl,wob=(o.wob||0)*V3K;
  const at=(k,v)=>{k=Math.min(1,Math.max(0,k));let x=A[0]+dx*k,z=A[1]+dz*k;if(wob){const w=Math.sin(k*Math.PI*(o.wf||5))*wob*Math.sin(k*Math.PI);x+=nx*w;z+=nz*w;}
    if(prof){const f=k*(prof.length-1),i=Math.min(prof.length-2,Math.floor(f)),u=f-i;return v.set(x,prof[i]+(prof[i+1]-prof[i])*u,z);}
    const y=Math.max(hA+(hB-hA)*k+4*k*(1-k)*H,v3Height(x,z)+.3);return v.set(x,y,z);};
  const prof=o.low?v3FxCruise(A,B,o.low,hA,hB):null;
  const mis=o.style==='mis',shape=o.shape&&FXSHAPE[o.shape]?o.shape:'asm',sh=mis?FXSHAPE[shape]:null,trailCol=o.trail||'#ffb347',tcol=new T.Color(trailCol),gray=new T.Color('#e6e6e6');
  const body=mis?v3FxSprite(v3FxMisTex(shape,o.color||'#eee',trailCol,0),'#fff',1):v3FxSprite(v3FxTex('disc'),o.color||'#ffe08a',1);
  const SEG=mis?(LITE?5:(sh.seg||7)):1,big=(o.arc||0)>60,gap=(LITE?95:big?32:42)*fxK(),sz=mis?(o.r||3)/2.8*.9*(sh.s||1)*V3F.MS:(o.r||3)*V3F.MS;
  const rib=v3FxRibbon(SEG+1),pts=Array.from({length:SEG+1},()=>new T.Vector3()),v=new T.Vector3(),v2=new T.Vector3();let last=0;
  const wb=(o.w||2)*V3F.MS;
  v3FxTween(o.dur||300,k=>{
    at(k,v);body.position.copy(v);const q=v3FxPx();
    if(mis){at(Math.min(1,k+.02),v2);const s1=v3ScreenOf(v.x,v.y,v.z),s2=v3ScreenOf(v2.x,v2.y,v2.z);if(s1&&s2&&Math.hypot(s2[0]-s1[0],s2[1]-s1[1])>.01)body.material.rotation=Math.atan2(-(s2[1]-s1[1]),s2[0]-s1[0]);
      const m=v3FxMisTex(shape,o.color||'#eee',trailCol,Math.floor(NR()*4));if(body.material.map!==m)body.material.map=m;const z=128/2.8*sz*q;body.scale.set(z,z,1);
      const wd=[],cl=[];for(let i=0;i<=SEG;i++){const kk=k-i*.035;at(kk,pts[i]);const f=i/SEG,c=f<.3?tcol:gray;wd.push(wb*(1.15-f*.85));cl.push([c.r,c.g,c.b,kk<-.05?0:.8*(1-f)]);}
      v3FxRibbonSet(rib,pts,wd,cl);}
    else{const z=sz*2*q;body.scale.set(z,z,1);at(k,pts[1]);at(k-(o.tl||.28),pts[0]);const c=tcol;v3FxRibbonSet(rib,pts,[wb,wb],[[c.r,c.g,c.b,.85],[c.r,c.g,c.b,.85]]);}
    const now=performance.now();
    if(sh&&sh.puff&&!reduce()&&now-last>gap&&k>.03&&k<.97){last=now;at(k-.025,v);const pp=[v.x/V3K,v.z/V3K],alt=v.y-v3Height(v.x,v.z)-.4;v3FxPuff(pp,1.6,big?7:4.6,'#f0f0f0',big?.8:.65,big?1200:820,alt);}
  },()=>{v3FxKill(body);v3FxKill(rib);if(o.end)o.end();});
}
function v3FxShake(id,hit){ // 被打中的棋子：左右抖動，命中時閃兩下（同 2D 的時間）
  const g=V3U.map.get(id);if(!g)return;const x0=g.position.x,sp=g.userData.sp;
  v3FxTween(280,k=>{const w=v3FxWpp(g.position)*3;g.position.x=x0+Math.sin(k*Math.PI*4)*w*(1-k);},()=>{g.position.x=x0;v3Wake();});
  if(hit&&sp)v3FxTween(520,k=>{sp.material.opacity=.35+.65*Math.abs(Math.cos(k*Math.PI*2));},()=>{sp.material.opacity=1;v3Wake();});
}

/* ---------- 飛機與直升機（PR 3-2）----------
   fxanim.js 的 airGlyph／heliGlyph 在 3D 時回傳這裡的「假元素」：2D 程式照舊對它 setAttribute('transform','translate(x y) rotate(度) scale(s)')、
   setAttribute('opacity',…)、remove()，這裡把這些設定轉成 3D：飛機是固定螢幕大小的圖示（從上往下看的機影，朝飛行方向轉），
   飛在地面上方，地面有影子；三機編隊各一個圖示。所以編隊、返航轉彎、墜落、艦載機、空降、直升機的時間點與 2D 完全相同，不用複製動畫程式。 */
const V3A={ALT:12,HALT:3.5,JET:26,BM:36,HEL:44};
function v3FxPlaneTex(kind,col,stealth,glow){
  const key='pl|'+kind+'|'+col+(stealth?'s':'')+(glow?'g':'');let t=V3F.tex[key];if(t)return t;
  const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');
  const M=AIRM[kind];x.translate(48,48);const k=kind==='bm'||(M&&M.big)?2.9:3.3;x.scale(k,k);
  const p=new Path2D(M?M.d:AIRG[kind]||AIRG.f4);x.fillStyle=col;x.strokeStyle='#fff';x.lineWidth=1.5;x.lineJoin='round';
  if(stealth)x.setLineDash([2,1.5]);x.fill(p);x.stroke(p);x.setLineDash([]);
  x.fillStyle='#cfeaff';x.fill(new Path2D(M?M.cp:kind==='bm'?'M6,-1.2 L10,0 L6,1.2Z':'M5,-1.1 L9,0 L5,1.1Z'));
  if(glow){x.fillStyle='rgba(255,179,71,.9)';const en=M?M.eng:(kind==='bm'?[[-11.5,-5.5],[-11.5,5.5]]:[[-11.5,0]]);for(const [ex,ey] of en){x.beginPath();x.arc(ex,ey,1.8,0,Math.PI*2);x.fill();}}
  t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;V3F.tex[key]=t;return t;
}
function v3FxHeliTex(col,rotor){
  const key='he|'+col+(rotor?'r':'');let t=V3F.tex[key];if(t)return t;
  const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');x.translate(48,48);x.scale(2.4,2.4);x.lineCap='round';
  if(rotor){x.fillStyle='rgba(255,255,255,.14)';x.strokeStyle='rgba(255,255,255,.4)';x.lineWidth=.6;x.beginPath();x.arc(2,0,10.5,0,Math.PI*2);x.fill();x.stroke();
    x.strokeStyle='#f4f4f0';x.lineWidth=1.4;x.beginPath();x.moveTo(-8.5,0);x.lineTo(12.5,0);x.moveTo(2,-10.5);x.lineTo(2,10.5);x.stroke();}
  else{x.strokeStyle='#f4f4f0';x.lineWidth=3.6;x.beginPath();x.moveTo(-4,0);x.lineTo(-15,0);x.stroke();x.strokeStyle=col;x.lineWidth=1.9;x.beginPath();x.moveTo(-4,0);x.lineTo(-15,0);x.stroke();
    x.strokeStyle='#f4f4f0';x.lineWidth=2.4;x.beginPath();x.moveTo(-15,-3);x.lineTo(-15,3);x.stroke();x.strokeStyle=col;x.lineWidth=1.1;x.beginPath();x.moveTo(-15,-3);x.lineTo(-15,3);x.stroke();
    x.fillStyle=col;x.strokeStyle='#f4f4f0';x.lineWidth=1.1;x.beginPath();x.ellipse(2,0,7,3.2,0,0,Math.PI*2);x.fill();x.stroke();
    x.fillStyle='#cfe6f7';x.beginPath();x.ellipse(5.5,0,2.2,1.6,0,0,Math.PI*2);x.fill();}
  t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;V3F.tex[key]=t;return t;
}
const v3FxNum=(s,re)=>{const m=re.exec(s);return m?m.slice(1).map(Number):null;};
function v3FxParse(s){ // 'translate(x y) rotate(度) scale(sx[ sy])'
  const t=v3FxNum(s,/translate\(\s*([-\d.e]+)[ ,]+([-\d.e]+)\s*\)/),r=v3FxNum(s,/rotate\(\s*([-\d.e]+)\s*\)/),k=v3FxNum(s,/scale\(\s*([-\d.e]+)/);
  return {x:t?t[0]:0,y:t?t[1]:0,r:r?r[0]:0,s:k?k[0]:1};
}
function v3FxGlyph(type,kind,col,opt){
  const kinds=Array.isArray(kind)?kind:[kind],heli=type==='heli',stealth=!!(opt&&opt.stealth),big=kinds[0]==='bm'||!!(AIRM[kinds[0]]&&AIRM[kinds[0]].big),f=heli?1:FXS();
  const G={x:0,z:0,ang:0,sc:1,op:heli?0:(stealth?.28:1),dead:false,jets:[],rotor:null,_pl:[]};
  const offs=heli||(opt&&opt.one)?[[0,0]]:airFormOffs(f);
  for(const [dx,dy] of offs){
    const sp=v3FxSprite(heli?v3FxHeliTex(col||'#3f7fd0'):v3FxPlaneTex(kinds[G.jets.length%kinds.length],col,stealth,!opt||opt.glow!==false),'#fff',1),sh=v3FxSprite(v3FxTex('glow'),'#000',.25);
    sp.renderOrder=4;sh.renderOrder=2;const J={dx,dy,r:0,s:1,op:1,alive:true,sp,sh};G.jets.push(J);
    G._pl.unshift({dx,dy,el:{setAttribute(n,v){if(!J.alive)return;if(n==='transform'){const q=v3FxParse(v);J.dx=q.x;J.dy=q.y;J.r=q.r;J.s=q.s/(AIRSC*FXS());}else if(n==='opacity')J.op=+v;v3FxGlyphUpdate(G);},remove(){v3FxJetKill(J);}}});
  }
  if(heli){G.rotor=v3FxSprite(v3FxHeliTex('#fff',true),'#fff',1);G.rotor.renderOrder=5;}
  G.base=heli?V3A.HEL:big?V3A.BM:V3A.JET;G.heli=heli;
  G.setAttribute=function(n,v){if(G.dead)return;if(n==='transform'){const q=v3FxParse(v);G.x=q.x;G.z=q.y;G.ang=q.r*Math.PI/180;G.sc=heli?1:q.s;}else if(n==='opacity')G.op=+v;else return;v3FxGlyphUpdate(G);};
  G.querySelectorAll=()=>[];
  G.remove=function(){if(G.dead)return;G.dead=true;G.jets.forEach(v3FxJetKill);if(G.rotor){v3FxKill(G.rotor);G.rotor=null;}};
  return G;
}
function v3FxJetKill(J){if(!J.alive)return;J.alive=false;v3FxKill(J.sp);v3FxKill(J.sh);}
function v3FxGlyphUpdate(G){
  if(G.dead||!v3FxOn())return;
  const ca=Math.cos(G.ang),sa=Math.sin(G.ang),u=v3UScale()*v3FxK();
  for(const J of G.jets){
    if(!J.alive)continue;const s=G.heli?1:G.sc,wx=G.x+(J.dx*ca-J.dy*sa)*s,wz=G.z+(J.dx*sa+J.dy*ca)*s,alt=G.heli?V3A.HALT:V3A.ALT;
    const P=v3FxW([wx,wz],alt),g=v3FxW([wx,wz],0),h=G.ang+J.r*Math.PI/180,Q=P.clone();Q.x+=Math.cos(h)*2;Q.z+=Math.sin(h)*2;
    const s1=v3ScreenOf(P.x,P.y,P.z),s2=v3ScreenOf(Q.x,Q.y,Q.z),op=Math.max(0,Math.min(1,G.op*J.op));
    J.sp.position.copy(P);J.sh.position.copy(g);
    if(s1&&s2)J.sp.material.rotation=Math.atan2(-(s2[1]-s1[1]),s2[0]-s1[0]);
    const z=G.base*(G.heli?1:Math.max(.3,G.sc)*Math.max(.2,J.s))*u;J.sp.scale.set(z,z,1);J.sh.scale.set(z*.7,z*.7,1);
    J.sp.material.opacity=op;J.sh.material.opacity=.28*op;
    if(G.rotor){G.rotor.position.copy(P);G.rotor.material.rotation=performance.now()*.05;G.rotor.scale.set(z,z,1);G.rotor.material.opacity=op*.9;}
  }
  v3Wake();
}
function v3FxChutes(b,n){ // 空降傘花：從空中緩緩降到地面（時間同 2D 的 900 ms）
  const tex=(()=>{let t=V3F.tex.chute;if(t)return t;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
    x.fillStyle='#fff';x.strokeStyle='#7a8a96';x.lineWidth=2;x.beginPath();x.arc(32,26,22,Math.PI,0);x.closePath();x.fill();x.stroke();
    x.beginPath();x.moveTo(10,26);x.lineTo(32,54);x.lineTo(54,26);x.stroke();t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;V3F.tex.chute=t;return t;})();
  for(let i=0;i<n;i++){const s=v3FxSprite(tex,'#fff',.95),p=[b[0]+(i-(n-1)/2)*7*FXS(),b[1]];
    v3FxTween(900,k=>{s.position.copy(v3FxW(p,V3A.ALT*(1-k)));const z=22*v3UScale();s.scale.set(z,z,1);s.material.opacity=.95*(k<.8?1:1-(k-.8)/.2);},()=>v3FxKill(s));}
}
