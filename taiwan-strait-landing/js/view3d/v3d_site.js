'use strict';
/* ---------- 3D 地圖：機場跑道、港口碼頭、城市與城鎮房屋（階段 2-3 補）----------
   2D 的格子小圖（render.js tileDetail0：跑道、碼頭與吊車、房屋）是畫在靜態圖層的，3D 沒有。
   做法同 v3d_over.js：用 2D 同一份標記產生貼圖（樣式取自 CSS），再畫成貼在地面的平面（世界座標，跟著地圖遠近縮放，和 2D 一樣），
   被山擋住時自然被地形遮住。貼圖只用在機場與港口；城市與城鎮改成真的 3D 小建築（見下方 V3UR）。山地的山峰 3D 有真的地形。 */
const V3S={items:[],sig:'',geo:null};
function v3Wet(x,z,pad){ // 這一點（含 pad 的緩衝）在海面或河面上嗎？建築、地標不蓋在水上
  if(v3Height(x,z)<=.02||v3Height(x+pad,z)<=.02||v3Height(x-pad,z)<=.02||v3Height(x,z+pad)<=.02||v3Height(x,z-pad)<=.02)return true;
  return typeof v3OnRiver==='function'&&v3OnRiver(x,z,pad);
}
function v3SFree(){for(const m of V3S.items){V3.scene.remove(m);if(m.material)m.material.dispose();}V3S.items=[];}
function v3SKind(h){return h.t==='air'?'air':h.t==='port'?'port':h.t==='city'?'city':h.town&&h.t!=='mtn'?'town':null;}
// 機場建築：真的 3D 方塊（機庫、航廈、塔台＋玻璃塔台、圓柱油槽）；位置與大小取自 2D 同一份版面 afLay。被毀的設施壓低成深色殘骸
function v3SAfBld(h,s){
  const T=V3.T,L=afLay(h.k,0,0),w=v3W(h.c,h.r),down=afFacDownL(h.k),rot=Math.atan2(-AFG.uy,AFG.ux);
  if(!V3S.bx){V3S.bx=new T.BoxGeometry(1,1,1);V3S.bx.translate(0,.5,0);V3S.cy=new T.CylinderGeometry(.5,.5,1,14);V3S.cy.translate(0,.5,0);}
  const col={hg:0xaab2b7,tm:0xd9d6cc,tw:0xe6e6e2,tk:0xc9cdcf,cab:0x7fb6d6};
  const add=(g,c,cx,cz,bw,bd,bh,dead)=>{const m=new T.Mesh(g,new T.MeshStandardMaterial({color:dead?0x3b3631:c,roughness:dead?1:.75}));
    const x=w[0]+cx*s,z=w[1]+cz*s;m.scale.set(bw*s,(dead?Math.min(bh,2)*.45:bh)*s,bd*s);m.position.set(x,v3Height(x,z)-.1,z);m.rotation.y=rot;m.renderOrder=1;V3.scene.add(m);V3S.items.push(m);return m;};
  for(const b of L.blds){const dead=down.includes(b.id);
    if(b.tank)add(V3S.cy,col.tk,b.x,b.y-b.w*.3,b.w,b.w,b.hh,dead);
    else{add(V3S.bx,col[b.cls],b.x,b.y-b.w*.3,b.w,b.w*.75,b.hh,dead);
      if(b.cab&&!dead){const c=add(V3S.bx,col.cab,b.x,b.y-b.w*.3,4.6,4.6,2.6,false);c.position.y+=b.hh*s;}}}
}
function v3SiteSync(){
  if(!V3.ready||!window.tileDetail0)return;
  const sig=V3.exag+'|'+SC+'|'+JSON.stringify([S&&S.afFac,S&&S.afDmg]);if(sig===V3S.sig)return;v3SFree();v3URFree();v3LMFree();V3S.sig=sig;
  v3URBuild();v3LMBuild();if(typeof v3RiverSync==='function')v3RiverSync();
  const T=V3.T,s0=.6*SC*V3K,m0=v3OMeasurer();if(!V3S.geo)V3S.geo=new T.PlaneGeometry(1,1);
  for(const h of Object.values(TER)){
    const kd=v3SKind(h);if(!kd||kd==='city'||kd==='town')continue; // 城市與城鎮不貼圖（改用 3D 建築）
    const isA=kd==='air'&&typeof afLay==='function',s=isA?AF_K*SC*V3K:s0,svg=isA?airfieldArt(h.k,0,0,true)+airfieldCraters(h.k,0,0,'3d'):tileDetail0(h,0,0);if(!svg)continue;
    if(isA)v3SAfBld(h,s);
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
        bw=(wMin+rnd()*wVar)*Rw,bd=(wMin+rnd()*wVar)*Rw,bh=(hMin+rnd()*hVar*(.4+.6*mid))*Rw,ro=rnd()*Math.PI,pc=pal[Math.floor(rnd()*pal.length)]; // 先抽完亂數（位置固定），再判斷要不要畫
        if(v3Wet(x,z,Math.max(bw,bd)*.7))continue;rows.push([x,z,bw,bd,bh,ro,pc]);}}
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

/* ---------- 地標（2026-12-12 淡江大橋；2026-12-13 台北101、總統府、高雄85大樓、彰化大佛）----------
   2D 只在放大到最大時顯示（render_outer.js 的 LANDMARKS）；3D 是真的小模型，外形照 2D 圖示、尺寸用同一組圖示單位（× R × .055，
   和城市建築一樣是誇大的示意大小）。同 2D：鏡頭拉到最近（V3.view.dist ≤ V3LM_DIST，最小 40）才顯示；名稱標籤（白底圓角，同 2D）立在模型頂端上方，固定螢幕大小。
   顏色：101 綠色玻璃帷幕、總統府紅磚白飾帶、85 大樓灰藍玻璃、大佛深灰、淡江大橋白色。 */
const V3LM={items:[]};const V3LM_DIST=46;
function v3LMFree(){
  for(const it of V3LM.items){V3.scene.remove(it.g);it.g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});
    if(it.sp){V3.scene.remove(it.sp);it.sp.material.dispose();}}
  V3LM.items=[];
}
function v3LMMat(c,r){return new V3.T.MeshStandardMaterial({color:c,roughness:r==null?.6:r});}
function v3LMBox(g,m,w,h,d,x,y,z){const o=new V3.T.Mesh(new V3.T.BoxGeometry(w,h,d),m);o.position.set(x||0,(y||0)+h/2,z||0);g.add(o);return o;}
function v3LMFrus(g,m,b,t,h,y,sides){ /* 方形（sides=4）或圓形截錐：b／t＝底／頂的半寬 */
  const n=sides||4,k=n===4?Math.SQRT2:1,o=new V3.T.Mesh(new V3.T.CylinderGeometry(t*k,b*k,h,n),m);o.position.y=y+h/2;if(n===4)o.rotation.y=Math.PI/4;g.add(o);return o;}
const V3LM_YS={'台北101':3.4}; // 垂直放大倍率：101（508 m）要比一般城市建築高得多（一般最高約 0.9 格，原本 101 只有 0.64 格）；放大後約 2.2 格
const V3LM_S={'總統府':1.8}; // 整體放大（總統府原本比旁邊的城市方塊小很多）
const V3LM_MODEL={ // 圖示單位；回傳模型頂端高度（標籤放在上面）
  '台北101':(g,k)=>{const m=v3LMMat(0x8fb3a8,.35),w=v3LMMat(0xdfe5e2);v3LMFrus(g,m,2.1*k,1.6*k,2.5*k,0);
    for(let i=0;i<5;i++)v3LMFrus(g,m,1.2*k,1.8*k,1.2*k,(2.5+i*1.2)*k);v3LMBox(g,m,1.4*k,.9*k,1.4*k,0,8.5*k);
    const sp=new V3.T.Mesh(new V3.T.CylinderGeometry(.08*k,.14*k,2.2*k,6),w);sp.position.y=10.5*k;g.add(sp);return 11.6*k;},
  '總統府':(g,k)=>{ /* 紅磚主樓＋中央高塔＋兩側前伸的側翼；白色花崗岩腰帶與簷口、深灰屋頂、塔頂錐形屋頂；正面朝東（+x） */
    const m=v3LMMat(0xa9553d,.85),w=v3LMMat(0xece6da,.7),d=v3LMMat(0x4a5058,.8),gl=v3LMMat(0x6e8190,.35),T=V3.T;
    v3LMBox(g,w,4*k,.35*k,11*k,0,0,0);                                  /* 白色基座 */
    v3LMBox(g,m,3.4*k,2.4*k,9.6*k,0,.35*k,0);                           /* 主樓（紅磚） */
    v3LMBox(g,w,3.6*k,.2*k,9.8*k,0,1.5*k,0);                            /* 二樓白色腰帶 */
    v3LMBox(g,w,3.8*k,.3*k,9.9*k,0,2.75*k,0);                           /* 白色簷口 */
    v3LMBox(g,d,3.2*k,.3*k,9.2*k,0,3.05*k,0);                           /* 屋頂 */
    for(const z of [-4.2,4.2]){v3LMBox(g,m,1.6*k,2.4*k,2*k,2.2*k,.35*k,z*k);v3LMBox(g,w,1.8*k,.25*k,2.2*k,2.2*k,2.75*k,z*k);v3LMBox(g,d,1.5*k,.3*k,1.9*k,2.2*k,3*k,z*k);} /* 兩翼前伸 */
    v3LMBox(g,m,1.3*k,2*k,2.6*k,2.2*k,.35*k,0);v3LMBox(g,w,1.45*k,.22*k,2.8*k,2.2*k,2.35*k,0); /* 中央門廊 */
    for(let i=-3;i<=3;i++)v3LMBox(g,gl,.12*k,1.3*k,.42*k,1.75*k,.7*k,i*1.2*k); /* 一排窗 */
    v3LMBox(g,m,2.3*k,3.2*k,2.3*k,0,3.05*k,0);                          /* 中央塔身（紅磚） */
    for(const y of [4.2,5.6])v3LMBox(g,w,2.45*k,.18*k,2.45*k,0,y*k,0);  /* 塔身白色腰帶 */
    v3LMBox(g,w,2.6*k,.3*k,2.6*k,0,6.25*k,0);                           /* 塔頂簷口 */
    v3LMFrus(g,d,1.5*k,.1*k,1.5*k,6.55*k);                              /* 錐形塔頂 */
    const sp=new T.Mesh(new T.CylinderGeometry(.04*k,.06*k,1*k,6),w);sp.position.y=8.5*k;g.add(sp);
    return 9.1*k;},
  '高雄85大樓':(g,k)=>{const m=v3LMMat(0x6d7a86,.35),w=v3LMMat(0xdfe5e2);
    for(const x of [-1.9,1.9])v3LMBox(g,m,1.6*k,6.2*k,2.6*k,x*k,0);
    v3LMBox(g,m,2.2*k,5.8*k,2.6*k,0,3.8*k);
    const sp=new V3.T.Mesh(new V3.T.CylinderGeometry(.08*k,.14*k,2*k,6),w);sp.position.y=10.6*k;g.add(sp);return 11.6*k;},
  '彰化大佛':(g,k)=>{const m=v3LMMat(0x4a4a48,.75),b=v3LMMat(0xcfc8b8,.9);
    v3LMFrus(g,b,5.4*k,5.4*k,1.1*k,-1.1*k,24);v3LMFrus(g,m,4.4*k,1.5*k,5.1*k,0,24);
    for(const [r,y] of [[1.25,6.3],[.55,7.7]]){const o=new V3.T.Mesh(new V3.T.SphereGeometry(r*k,20,14),m);o.position.y=y*k;g.add(o);}return 8.3*k;},
  '淡江大橋':(g,k,ctx)=>{ /* 方位與 2D 同（djbGeo）；橋面高過兩端地面，橋塔從水面立起 */
    const G=djbGeo(),[cx,cz]=ctx.c,W=p=>[cx+p[0]*k,cz+p[1]*k],[tx,tz]=W(G.T),yb=Math.max(0,v3Height(tx,tz)),T=V3.T;
    const yd=Math.max(v3Height(...W(G.A)),v3Height(...W(G.B)),yb)+.35*k,dy=yd-yb,H=dy+DJB.th*k,mat=v3LMMat(0xeeece6);
    g.position.set(tx,yb,tz);g.rotation.y=Math.atan2(-G.u[1],G.u[0]);
    const dk=new T.Mesh(new T.BoxGeometry(DJB.L*k,.3*k,1.1*k),mat);dk.position.set(-G.t*k,dy,0);g.add(dk);
    const b=1.3*k,len=Math.hypot(H,b);
    for(const sg of [1,-1]){const l=new T.Mesh(new T.BoxGeometry(.45*k,len,.45*k),mat);l.position.set(0,H/2,sg*b/2);l.rotation.x=Math.atan2(-sg*b,H);g.add(l);}
    const pos=[];for(const d of G.cd)pos.push(0,H-k,0,d*k,dy+.15*k,0);
    const cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.add(new T.LineSegments(cg,new T.LineBasicMaterial({color:0x8a8780,transparent:true,opacity:.85})));
    return H;}};
function v3LMLabel(n){ // 名稱標籤：白底圓角（同 2D .lmp）；錨點＝標籤底下 3 單位
  const fs=9,w=n.length*fs+8,h=fs+6,el=document.createElementNS('http://www.w3.org/2000/svg','g'),m0=v3OMeasurer();
  el.innerHTML='<rect x="'+(-w/2)+'" y="'+(-h-3)+'" width="'+w+'" height="'+h+'" rx="3" fill="#fff" stroke="#33403a" stroke-width="1.3"/><text x="0" y="'+(-h/2-3+fs*.36).toFixed(1)+'" text-anchor="middle" font-size="9" font-weight="700" fill="#1b2320">'+n+'</text>';
  m0.appendChild(el);const e=v3OTexFor(el,{strip:false});m0.removeChild(el);return e;
}
function v3LMBuild(){
  if(typeof LANDMARKS==='undefined')return;const T=V3.T,k=R*.055*V3K;
  for(const [n,lon,lat] of LANDMARKS){const f=V3LM_MODEL[n];if(!f)continue;
    const c=v3LL(lon,lat),g=new T.Group();g.position.set(c[0],v3Height(c[0],c[1]),c[1]);
    const ys=V3LM_YS[n]||1,sc=V3LM_S[n]||1,top=f(g,k,{c})*ys*sc;if(ys!==1||sc!==1)g.scale.set(sc,sc*ys,sc);g.visible=false;V3.scene.add(g);
    const it={n,g,sp:null,e:null};V3LM.items.push(it);
    const e=v3LMLabel(n);if(e.dead)continue;
    const sp=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false,opacity:0}));sp.renderOrder=3;sp.visible=false;
    sp.position.set(g.position.x,g.position.y+top,g.position.z);V3.scene.add(sp);it.sp=sp;it.e=e;
    e.ready(()=>{if(it.sp!==sp||!V3LM.items.includes(it))return;sp.material.map=e.tex;sp.material.opacity=1;sp.material.needsUpdate=true;sp.center.set((0-e.bx)/e.bw,1-(0-e.by)/e.bh);v3Wake();});
  }
}
function v3LMFrame(){
  if(!V3LM.items.length)return;const on=V3.view.dist<=V3LM_DIST,q=v3UScale()*V3U.m*(V3O.K*V3F.S/V3U.px);
  for(const it of V3LM.items){it.g.visible=on;const sp=it.sp;if(!sp)continue;sp.visible=on&&!!sp.material.map;if(!sp.visible)continue;
    const p=sp.position;sp.scale.set(it.e.bw*q,it.e.bh*q,1);sp.material.opacity=v3Occ(p.x,p.y+.2,p.z)?0:1;}
}
