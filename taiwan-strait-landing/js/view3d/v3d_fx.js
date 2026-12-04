'use strict';
/* ---------- 3D 地圖：火力特效（階段 3；規格 docs/view3d-plan.md）----------
   做法：fxanim.js 最底層的特效函式（fxFlash／fxRing／fxSparks／fxText／fxPuff／fxShot／fxShake）在 3D 模式時改呼叫這裡的同名 3D 版，
   上層的組合（彈道飛彈、巡弋飛彈、攔截、齊射、砲擊、命中、殲滅）完全不動，所以時間點與規則副作用（ghostDrop、空降旅出現、toast）和 2D 相同。
   座標：2D 地圖像素 p=[x,y] → 世界 (x·V3K, 地形高度, y·V3K)。2D 的「弧度」arc（往上彎的像素）在 3D 變成真的高度。
   大小：火光、煙、文字都是固定螢幕大小的 Sprite（sizeAttenuation:false，同棋子立牌），縮遠也看得到。
   用 fxanim 的 tween（同樣乘 fxK() 播放速度），每一格呼叫 v3Wake() 讓繪製迴圈在播放期間保持運作。 */
const V3F={grp:null,tex:{},txt:new Map(),n:0,S:1.6,ALT:1.6};
const v3FxOn=()=>typeof V3!=='undefined'&&V3.on&&V3.ready;
function v3FxGrp(){if(!V3F.grp){V3F.grp=new V3.T.Group();V3F.grp.renderOrder=3;V3.scene.add(V3F.grp);}return V3F.grp;}
function v3FxTex(kind){ // 共用貼圖：glow 柔光圓點、ring 圓環、puff 煙團（只建一次）
  let t=V3F.tex[kind];if(t)return t;
  const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  if(kind==='ring'){x.strokeStyle='#fff';x.lineWidth=5;x.beginPath();x.arc(32,32,28,0,Math.PI*2);x.stroke();}
  else{const g=x.createRadialGradient(32,32,0,32,32,32);
    if(kind==='puff'){g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.6,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');}
    else{g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');}
    x.fillStyle=g;x.fillRect(0,0,64,64);}
  t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;V3F.tex[kind]=t;return t;
}
const v3FxPx=()=>v3UScale()*V3F.S; // 1 個 2D 像素 → sprite 縮放（固定螢幕大小）
function v3FxW(p,alt){const x=p[0]*V3K,z=p[1]*V3K;return new V3.T.Vector3(x,v3Height(x,z)+.4+(alt||0),z);}
function v3FxWpp(v){return V3.cam.position.distanceTo(v)*v3UScale()*V3F.S;} // 該位置 1 個螢幕像素（×S）等於幾個世界單位
function v3FxSprite(tex,col,op){
  const m=new V3.T.SpriteMaterial({map:tex,color:new V3.T.Color(col||'#fff'),transparent:true,opacity:op==null?1:op,depthTest:false,depthWrite:false,sizeAttenuation:false});
  const s=new V3.T.Sprite(m);s.renderOrder=3;v3FxGrp().add(s);V3F.n++;return s;
}
function v3FxKill(o){if(!o)return;if(o.parent)o.parent.remove(o);if(o.material){if(o.material.map&&o.material.map.userData.txt)v3FxTxtRel(o.material.map);o.material.dispose();}if(o.geometry)o.geometry.dispose();V3F.n--;}
function v3FxTween(ms,fn,end){tween(ms,k=>{if(!V3.on)return;fn(k);v3Wake();},end);} // 切回 2D 後照樣跑完（時間點不變），只是不再更新畫面
function v3FxFlash(p,r1,r2,col,ms,alt){const s=v3FxSprite(v3FxTex('glow'),col,.9);s.position.copy(v3FxW(p,alt));
  v3FxTween(ms,k=>{const r=(r1+(r2-r1)*k)*2*v3FxPx();s.scale.set(r,r,1);s.material.opacity=.9*(1-k);},()=>v3FxKill(s));}
function v3FxRing(p,r1,r2,col,ms){const s=v3FxSprite(v3FxTex('ring'),col,1);s.position.copy(v3FxW(p));
  v3FxTween(ms,k=>{const r=(r1+(r2-r1)*k)*2*v3FxPx();s.scale.set(r,r,1);s.material.opacity=1-k;},()=>v3FxKill(s));}
function v3FxSparks(p,n,len,col,ms){
  const c=v3FxW(p,1),R=new V3.T.Vector3(),U=new V3.T.Vector3();V3.cam.matrixWorld.extractBasis(R,U,new V3.T.Vector3());
  const ss=[];for(let i=0;i<n;i++){const s=v3FxSprite(v3FxTex('glow'),col,1),a=Math.PI*2*i/n+NR()*.6;ss.push([s,Math.cos(a),Math.sin(a)*.8]);}
  v3FxTween(ms,k=>{const w=v3FxWpp(c),d=(4+len*k)*w,sz=3*v3FxPx()*(1-k*.5);
    for(const [s,dx,dy] of ss){s.position.copy(c).addScaledVector(R,dx*d).addScaledVector(U,-dy*d);s.scale.set(sz,sz,1);s.material.opacity=1-k;}},()=>ss.forEach(([s])=>v3FxKill(s)));}
let V3PUFF=0;
function v3FxPuff(p,r1,r2,col,op,ms,alt){
  if(V3PUFF>(LITE?40:150))return;V3PUFF++;
  const s=v3FxSprite(v3FxTex('puff'),col,op),b=v3FxW(p,alt);s.position.copy(b);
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
  v3FxTween(ms||950,k=>{const q=v3FxPx();s.scale.set(t.userData.w*q,t.userData.h*q,1);s.center.set(.5,-(18+18*k)/t.userData.h*1.0);s.material.opacity=k<.65?1:1-(k-.65)/.35;},()=>v3FxKill(s));
}
/* 飛行物：a→b 的地面路徑＋高度（2D 弧度 arc → 高度 |arc|·V3K·ALT，拋物線）；途中不低於地形。
   彈體：亮點（顏色 o.color，大小 o.r）；尾跡：一串由尾焰色漸變成灰白、漸小漸淡的光點（WebGL 的線只有 1 像素，遠看不見）；有 puff 的彈種（彈道飛彈、火箭）沿途留煙。 */
function v3FxShot(a,b,o){
  const T=V3.T,A=[a[0]*V3K,a[1]*V3K],B=[b[0]*V3K,b[1]*V3K],hA=v3Height(A[0],A[1])+.4,hB=v3Height(B[0],B[1])+.4,H=Math.abs(o.arc||0)*V3K*V3F.ALT;
  const dx=B[0]-A[0],dz=B[1]-A[1],dl=Math.hypot(dx,dz)||1,nx=-dz/dl,nz=dx/dl,wob=(o.wob||0)*V3K;
  const at=(k,v)=>{k=Math.min(1,Math.max(0,k));let x=A[0]+dx*k,z=A[1]+dz*k;if(wob){const w=Math.sin(k*Math.PI*(o.wf||5))*wob*Math.sin(k*Math.PI);x+=nx*w;z+=nz*w;}
    const y=Math.max(hA+(hB-hA)*k+4*k*(1-k)*H,v3Height(x,z)+.3);return v.set(x,y,z);};
  const mis=o.style==='mis',sh=mis&&typeof FXSHAPE!=='undefined'?(FXSHAPE[o.shape]||FXSHAPE.asm):null;
  const body=v3FxSprite(v3FxTex('glow'),o.color||'#ffe08a',1),core=mis?v3FxSprite(v3FxTex('glow'),sh&&sh.fl===0?(o.color||'#fff'):'#fff6c0',1):null;
  const SEG=LITE?10:18,span=Math.min(.3,80/Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1]))),tc=new T.Color(o.trail||'#ffb347'),sm=new T.Color('#e6e6e6'),tr=[];
  for(let i=1;i<=SEG;i++){const f=i/SEG,s=v3FxSprite(v3FxTex('glow'),'#fff',0);s.material.color.copy(f<.35?tc:sm);tr.push([s,f]);}
  const v=new T.Vector3(),big=(o.arc||0)>60,gap=(LITE?95:big?32:42)*fxK(),r=(o.r||3)*(mis?1.7:1.4),w=(o.w||2)*2.2;let last=0;
  v3FxTween(o.dur||300,k=>{
    at(k,v);body.position.copy(v);core&&core.position.copy(v);const q=v3FxPx();body.scale.set(r*2*q,r*2*q,1);core&&core.scale.set(r*q,r*q,1);
    for(const [s,f] of tr){const kk=k-f*span;if(kk<0){s.material.opacity=0;continue;}at(kk,s.position);const z=w*(1.2-f*.8)*q;s.scale.set(z,z,1);s.material.opacity=.85*(1-f);}
    const now=performance.now();
    if(sh&&sh.puff&&!reduce()&&now-last>gap&&k>.03&&k<.97){last=now;at(k-.025,v);const pp=[v.x/V3K,v.z/V3K],alt=v.y-v3Height(v.x,v.z)-.4;v3FxPuff(pp,1.6,big?7:4.6,'#f0f0f0',big?.8:.65,big?1200:820,alt);}
  },()=>{v3FxKill(body);v3FxKill(core);tr.forEach(([s])=>v3FxKill(s));if(o.end)o.end();});
}
function v3FxShake(id,hit){ // 被打中的棋子：左右抖動，命中時閃兩下（同 2D 的時間）
  const g=V3U.map.get(id);if(!g)return;const x0=g.position.x,sp=g.userData.sp;
  v3FxTween(280,k=>{const w=v3FxWpp(g.position)*3;g.position.x=x0+Math.sin(k*Math.PI*4)*w*(1-k);},()=>{g.position.x=x0;v3Wake();});
  if(hit&&sp)v3FxTween(520,k=>{sp.material.opacity=.35+.65*Math.abs(Math.cos(k*Math.PI*2));},()=>{sp.material.opacity=1;v3Wake();});
}
