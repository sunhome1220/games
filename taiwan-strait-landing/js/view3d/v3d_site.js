'use strict';
/* ---------- 3D 地圖：機場跑道、港口碼頭、城市與城鎮房屋（階段 2-3 補）----------
   2D 的格子小圖（render.js tileDetail0：跑道、碼頭與吊車、房屋）是畫在靜態圖層的，3D 沒有。
   做法同 v3d_over.js：用 2D 同一份標記產生貼圖（樣式取自 CSS），再畫成貼在地面的平面（世界座標，跟著地圖遠近縮放，和 2D 一樣），
   被山擋住時自然被地形遮住。貼圖只用在機場與港口；城市與城鎮改成真的 3D 小建築（見下方 V3UR）。山地的山峰 3D 有真的地形。 */
const V3S={items:[],sig:'',geo:null};
function v3SFree(){for(const m of V3S.items){V3.scene.remove(m);if(m.material)m.material.dispose();}V3S.items=[];}
function v3SKind(h){return h.t==='air'?'air':h.t==='port'?'port':h.t==='city'?'city':h.town&&h.t!=='mtn'?'town':null;}
function v3SiteSync(){
  if(!V3.ready||!window.tileDetail0)return;
  const sig=V3.exag+'|'+SC;if(sig===V3S.sig)return;v3SFree();v3URFree();v3LMFree();V3S.sig=sig;
  v3URBuild();v3LMBuild();if(typeof v3RiverSync==='function')v3RiverSync();
  const T=V3.T,s=.6*SC*V3K,m0=v3OMeasurer();if(!V3S.geo)V3S.geo=new T.PlaneGeometry(1,1);
  for(const h of Object.values(TER)){
    const kd=v3SKind(h);if(!kd||kd==='city'||kd==='town')continue; // 城市與城鎮不貼圖（改用 3D 建築）
    const svg=tileDetail0(h,0,0);if(!svg)continue;
    const n=document.createElementNS('http://www.w3.org/2000/svg','g');n.innerHTML=svg;m0.appendChild(n); // 掛進頁面才讀得到 CSS 樣式
    const e=v3OTexFor(n,{strip:false});m0.removeChild(n);if(e.dead)continue;
    const mesh=new T.Mesh(V3S.geo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    const w=v3W(h.c,h.r),x=w[0]+(e.bx+e.bw/2)*s,z=w[1]+(e.by+e.bh/2)*s;
    mesh.rotation.x=-Math.PI/2;mesh.scale.set(e.bw*s,e.bh*s,1);mesh.position.set(x,(h.t==='sea'?0:v3Height(w[0],w[1]))+.3,z);mesh.renderOrder=1;mesh.visible=false;
    V3.scene.add(mesh);V3S.items.push(mesh);
    e.ready(()=>{if(!V3S.items.includes(mesh))return;mesh.material.map=e.tex;mesh.material.opacity=1;mesh.material.needsUpdate=true;mesh.visible=true;v3Wake();});
  }
  v3Wake();
}

/* ---------- 城市與城鎮：真的 3D 小建築（InstancedMesh）＋柔邊市區底色 ----------
   2D 的房子小圖自帶斜視角與陰影，貼在 3D 地面上像貼紙、每格一樣排成點陣；改成實體方塊：吃光線、順地形、被山擋住。
   城市：10～16 棟高低不同、中心較高；城鎮：3～5 棟低矮；每格用座標當種子，位置固定。每種一個 InstancedMesh（一次繪製）。
   遠近：格子在畫面上寬度 <26px 不畫建築（只留市區底色），<14px 連城鎮底色也不畫（只留城市），規則同棋子縮放。 */
const V3UR={bx:null,pa:null,sig:'',city:null,town:null,pcity:null,ptown:null,nb:0,np:0};
function v3URFree(){for(const k of ['city','town','pcity','ptown']){const m=V3UR[k];if(m){V3.scene.remove(m);m.dispose();}V3UR[k]=null;}V3UR.nb=V3UR.np=0;}
function v3URRng(h){let a=(h.c*73856093^h.r*19349663)>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
function v3URTex(){ // 市區底色：中心較實、邊緣淡出的圓
  if(V3UR.pa)return V3UR.pa;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,6,64,64,62);
  g.addColorStop(0,'rgba(186,176,156,.85)');g.addColorStop(.55,'rgba(186,176,156,.6)');g.addColorStop(1,'rgba(186,176,156,0)');x.fillStyle=g;x.fillRect(0,0,128,128);
  const t=new V3.T.CanvasTexture(c);t.colorSpace=V3.T.SRGBColorSpace;return V3UR.pa=t;
}
function v3URBuild(){
  const T=V3.T,Rw=R*V3K,cities=[],towns=[];
  for(const h of Object.values(TER)){const kd=v3SKind(h);if(kd==='city')cities.push(h);else if(kd==='town')towns.push(h);}
  if(!V3UR.bx){V3UR.bx=new T.BoxGeometry(1,1,1);V3UR.bx.translate(0,.5,0);}
  const pal=[0xd9d2c3,0xcfc8b8,0xe4ded0,0xc4bcab,0xdcd4c4,0xbfb7a6];
  const mk=(list,nPer,rad,hMin,hVar,wMin,wVar)=>{
    const rows=[];for(const h of list){const rnd=v3URRng(h),w=v3W(h.c,h.r),n=nPer[0]+Math.floor(rnd()*(nPer[1]-nPer[0]+1));
      for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,d=Math.sqrt(rnd())*rad*Rw,x=w[0]+Math.cos(a)*d,z=w[1]+Math.sin(a)*d,mid=1-d/(rad*Rw),
        bw=(wMin+rnd()*wVar)*Rw,bd=(wMin+rnd()*wVar)*Rw,bh=(hMin+rnd()*hVar*(.4+.6*mid))*Rw;rows.push([x,z,bw,bd,bh,rnd()*Math.PI,pal[Math.floor(rnd()*pal.length)]]);}}
    if(!rows.length)return null;
    const im=new T.InstancedMesh(V3UR.bx,new T.MeshStandardMaterial({color:0xffffff,roughness:.9}),rows.length),M=new T.Matrix4(),sc=new T.Vector3(),p=new T.Vector3();
    rows.forEach((r,i)=>{M.makeRotationY(r[5]);sc.set(r[2],r[4],r[3]);M.scale(sc);p.set(r[0],v3Height(r[0],r[1])-.25,r[1]);M.setPosition(p);im.setMatrixAt(i,M);im.setColorAt(i,new T.Color(r[6]));});
    im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.frustumCulled=false;im.renderOrder=1;V3.scene.add(im);V3UR.nb+=rows.length;return im;};
  V3UR.city=mk(cities,[10,16],.62,.2,.7,.13,.1);V3UR.town=mk(towns,[3,5],.42,.1,.16,.1,.07);
  const mp=(list,rad)=>{if(!list.length)return null;
    const im=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:v3URTex(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),list.length),M=new T.Matrix4(),sc=new T.Vector3(rad*2*Rw,rad*2*Rw,1),p=new T.Vector3();
    list.forEach((h,i)=>{const w=v3W(h.c,h.r);M.makeRotationX(-Math.PI/2);M.scale(sc);p.set(w[0],v3Height(w[0],w[1])+.2,w[1]);M.setPosition(p);im.setMatrixAt(i,M);});
    im.instanceMatrix.needsUpdate=true;im.frustumCulled=false;im.renderOrder=0;V3.scene.add(im);V3UR.np+=list.length;return im;};
  V3UR.pcity=mp(cities,.95);V3UR.ptown=mp(towns,.55);
}
function v3SFrame(){ // 依畫面上的格子寬度決定畫什麼（每個要畫的影格都呼叫）
  v3LMFrame();if(typeof v3RVFrame==='function')v3RVFrame();
  if(!V3UR.city&&!V3UR.town&&!V3UR.pcity)return;const hp=1.7*R*(V3U.ppu||1);
  const bld=hp>=26,pt=hp>=14;
  if(V3UR.city)V3UR.city.visible=bld;if(V3UR.town)V3UR.town.visible=bld;
  if(V3UR.pcity){V3UR.pcity.visible=true;V3UR.pcity.material.opacity=Math.min(1,hp/20);}
  if(V3UR.ptown){V3UR.ptown.visible=pt;V3UR.ptown.material.opacity=.5*(bld?1:Math.max(0,(hp-14)/12));}
}

/* ---------- 地標：淡江大橋（2026-12-12）----------
   2D 只在放大到最大時顯示（render_outer.js 的 LANDMARKS、djbGeo）；3D 是真的模型：橋面、兩腳向上合攏的橋塔、斜張索，
   方位與尺寸同 2D 圖示（圖示單位 × R × .055，和城市建築一樣是誇大的示意大小）。鏡頭拉近、格子在畫面上寬 ≥ V3LM_HP 像素才顯示，
   名稱標籤（白底圓角，同 2D）立在塔頂上方，固定螢幕大小。 */
const V3LM={g:null,sp:null,e:null};const V3LM_HP=90;
function v3LMFree(){
  if(V3LM.g){V3.scene.remove(V3LM.g);V3LM.g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});V3LM.g=null;}
  if(V3LM.sp){V3.scene.remove(V3LM.sp);V3LM.sp.material.dispose();V3LM.sp=null;}
}
function v3LMBuild(){
  const lm=typeof djbGeo==='function'&&LANDMARKS.find(x=>x[0]==='淡江大橋');if(!lm)return;
  const T=V3.T,k=R*.055*V3K,G=djbGeo(),[cx,cz]=v3LL(lm[1],lm[2]),W=p=>[cx+p[0]*k,cz+p[1]*k],[tx,tz]=W(G.T);
  const yb=Math.max(0,v3Height(tx,tz)),yd=Math.max(v3Height(...W(G.A)),v3Height(...W(G.B)),yb)+.35*k,dy=yd-yb,H=dy+DJB.th*k;
  const g=new T.Group(),mat=new T.MeshStandardMaterial({color:0xeeece6,roughness:.6});g.position.set(tx,yb,tz);g.rotation.y=Math.atan2(-G.u[1],G.u[0]);
  const dk=new T.Mesh(new T.BoxGeometry(DJB.L*k,.3*k,1.1*k),mat);dk.position.set(-G.t*k,dy,0);g.add(dk);
  const b=1.3*k,len=Math.hypot(H,b);
  for(const sg of [1,-1]){const l=new T.Mesh(new T.BoxGeometry(.45*k,len,.45*k),mat);l.position.set(0,H/2,sg*b/2);l.rotation.x=Math.atan2(-sg*b,H);g.add(l);}
  const pos=[];for(const d of G.cd)pos.push(0,H-k,0,d*k,dy+.15*k,0);
  const cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.add(new T.LineSegments(cg,new T.LineBasicMaterial({color:0x8a8780,transparent:true,opacity:.85})));
  g.visible=false;V3.scene.add(g);V3LM.g=g;
  const fs=9,w=lm[0].length*fs+8,h=fs+6,n=document.createElementNS('http://www.w3.org/2000/svg','g'),m0=v3OMeasurer();
  n.innerHTML='<rect x="'+(-w/2)+'" y="'+(-h-3)+'" width="'+w+'" height="'+h+'" rx="3" fill="#fff" stroke="#33403a" stroke-width="1.3"/><text x="0" y="'+(-h/2-3+fs*.36).toFixed(1)+'" text-anchor="middle" font-size="9" font-weight="700" fill="#1b2320">'+lm[0]+'</text>';
  m0.appendChild(n);const e=v3OTexFor(n,{strip:false});m0.removeChild(n);if(e.dead)return;
  const sp=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false,opacity:0}));sp.renderOrder=3;sp.visible=false;sp.position.set(tx,yb+H,tz);
  V3.scene.add(sp);V3LM.sp=sp;V3LM.e=e;
  e.ready(()=>{if(V3LM.sp!==sp)return;sp.material.map=e.tex;sp.material.opacity=1;sp.material.needsUpdate=true;sp.center.set((0-e.bx)/e.bw,1-(0-e.by)/e.bh);v3Wake();});
}
function v3LMFrame(){
  if(!V3LM.g)return;const on=1.7*R*(V3U.ppu||1)>=V3LM_HP;V3LM.g.visible=on;
  const sp=V3LM.sp;if(!sp)return;sp.visible=on&&!!sp.material.map;if(!sp.visible)return;
  const q=v3UScale()*V3U.m*(V3O.K*V3F.S/V3U.px),p=sp.position;sp.scale.set(V3LM.e.bw*q,V3LM.e.bh*q,1);sp.material.opacity=v3Occ(p.x,p.y+.2,p.z)?0:1;
}
