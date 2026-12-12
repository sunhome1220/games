'use strict';
/* ---------- 3D 地圖：外圍陸地（階段 4-1）----------
   遊戲格以外（大陸北段與南段、九州、琉球北段、呂宋北部、關島…）2D 是畫成細格；3D 用同一份真實輪廓資料（OUTER_LAND、ISL_POLY、ISL_CAP，與 2D 共用）
   畫成低平的陸塊：擠出一個側面往下沉到海面下（做法同 v3BuildTerrain 的 flat），沒有高程資料所以是平的（2D 也是示意）。
   v3FlatLand 看 OFINE（2D 外圍細格）決定外圍陸地的高度，棋子與標示放在外圍時才不會沉在水下。鏡頭可移動範圍擴到外圍（v3CamBox）。 */
function v3ExtrudeLL(pts,color,y,T){ // 經緯度多邊形 → 擠出的陸塊
  const sh=new T.Shape();pts.forEach(([lon,lat],i)=>{const p=v3LL(lon,lat);if(i)sh.lineTo(p[0],-p[1]);else sh.moveTo(p[0],-p[1]);});
  const dp=y+6,m=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:dp,bevelEnabled:false}),new T.MeshStandardMaterial({color,roughness:1}));m.rotation.x=-Math.PI/2;m.position.y=y-dp;return m;
}
function v3CapsuleLL(c){ // [lon1,lat1,lon2,lat2,半徑(度)] → 膠囊形多邊形（經度依緯度修正）
  const [x1,y1,x2,y2,r]=c,k=Math.cos(y1*Math.PI/180),a=Math.atan2(y2-y1,(x2-x1)*k),pts=[],N=10;
  const arc=(cx,cy,a0)=>{for(let i=0;i<=N;i++){const t=a0+Math.PI*i/N;pts.push([(cx*k+r*Math.cos(t))/k,cy+r*Math.sin(t)]);}};
  arc(x2,y2,a-Math.PI/2);arc(x1,y1,a+Math.PI/2);return pts;
}
function v3BuildOuter(){
  const T=V3.T,y=V3T.base-.04,grp=new T.Group(),inGrid=(lon,lat)=>{const p=v3LL(lon,lat);return !!v3HexAt(p[0],p[1]);}; // 比遊戲格內的真實陸塊低一點點，重疊處以真實輪廓為準
  if(typeof OUTER_LAND!=='undefined')grp.add(v3ExtrudeLL(OUTER_LAND,0xc9bf9e,y,T));
  if(typeof ISL_POLY!=='undefined')for(const P of ISL_POLY)if(P&&P.length>2)grp.add(v3ExtrudeLL(P,0xd4cdb0,y,T));
  if(typeof ISL_CAP!=='undefined')for(const c of ISL_CAP){if(inGrid(c[0],c[1])&&inGrid(c[2],c[3]))continue;grp.add(v3ExtrudeLL(v3CapsuleLL(c),0xd4cdb0,y,T));} // 兩端都在遊戲格內的由 GEO_JP 負責
  V3T.outer=grp;V3.scene.add(grp);
}
function v3CamBox(){ // 鏡頭可移動範圍：遊戲格與外圍（OFINE）的聯集
  if(V3T.cbox)return V3T.cbox;const b=v3Bounds();let x0=b.x0,x1=b.x1,z0=b.z0,z1=b.z1;
  if(typeof OFINE!=='undefined'&&OFINE.size){for(const h of OFINE.values()){const x=h.x*V3K,z=h.y*V3K;if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z;}V3T.cbox={x0,x1,z0,z1};return V3T.cbox;}
  return b; // 外圍資料還沒建好：先用遊戲格範圍，不快取
}

/* ---------- 階段 4-2：外圍地名與地點（#gX 的靜態文字）、外圍地點點選 ----------
   2D 的外圍標示（far-lbl 地名、far-tag 隸屬、城市點與名稱、海域名）是畫在靜態圖層 #gX 的 SVG；做法同 v3d_over.js：節點 → 貼圖 → 固定螢幕大小的看板。
   節點座標在 g[scale(KS)] 內，所以位置＝座標×KS×V3K、縮放＝KS。大小跟著棋子（V3U.m），縮小時（zlo）隱藏隸屬與城市小字，只留地點名與海域名；被地形擋住的不畫。 */
const V3OL={items:[],sig:''};
function v3OLFree(){for(const it of V3OL.items){v3PinFree(it);V3.scene.remove(it.sp);it.sp.material.dispose();}V3OL.items=[];V3OL.sig='';}
function v3OutSync(){
  if(!V3.ready||!window.v3OTexFor)return;const g=document.getElementById('gX'),far=g&&g.querySelector('g.far');if(!far)return;
  const sig=far.innerHTML.length+'|'+far.childElementCount;if(sig===V3OL.sig)return;v3OLFree();V3OL.sig=sig;
  const T=V3.T,nodes=[...far.querySelectorAll('g.farloc,g.farcity,text.big')]; // 外圍地點（g.farloc：色點＋標籤，立成旗桿）、城市（點＋名稱）、海域名
  for(const n of nodes){
    const isG=n.tagName==='g',x=+(isG?n.getAttribute('data-x'):n.getAttribute('x')),y=+(isG?n.getAttribute('data-y'):n.getAttribute('y'));if(!isFinite(x)||!isFinite(y))continue;
    const cl=n.classList,nm=n.getAttribute('data-nm')||'',loc=cl.contains('farloc'),d={wx:x*KS*V3K,wz:y*KS*V3K,ax:x,ay:loc?+n.getAttribute('data-b'):y,s:loc?1/(+n.getAttribute('data-k')||1):KS, /* 旗桿標籤和大陸基地標籤一樣大 */tag:cl.contains('farcity'),pin:loc,pick:loc&&FARINFO[nm]?{far:nm}:null};
    const e=v3OTexFor(n,d);if(e.dead)continue;
    const sp=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false,opacity:0}));sp.renderOrder=3;sp.visible=false;
    sp.position.set(d.wx,v3Height(d.wx,d.wz)+.8,d.wz);V3.scene.add(sp);const it={sp,e,d};V3OL.items.push(it);if(d.pin)v3PinAdd(it,v3PinCol(n));
    e.ready(()=>{if(!V3OL.items.includes(it))return;sp.material.map=e.tex;sp.material.opacity=1;sp.material.needsUpdate=true;sp.center.set((d.ax-e.bx)/e.bw,1-(d.ay-e.by)/e.bh);sp.visible=true;v3OLFrame();v3Wake();});
  }
  v3OLFrame();v3Wake();
}
function v3OLFrame(){
  if(!V3OL.items.length)return;const q=v3UScale()*V3U.m*(V3O.K*V3F.S/V3U.px),zl=V3U.zlo;
  for(const it of V3OL.items)if(it.sp.visible){const s=q*(it.d.s||1),p=it.sp.position;it.sp.scale.set(it.e.bw*s,it.e.bh*s,1);if(it.pin)v3PinFrame(it,q);it.sp.material.opacity=(it.d.tag&&zl)||v3Occ(p.x,p.y+2,p.z)?0:1;if(it.pin)v3PinFrame(it,q);}
}
function v3FarKeys(){ // 有名稱的外圍地點 → 負責點選的細格（最近的非海格，同 2D buildFar 的 clickOf）
  if(V3T.farKeys||typeof OFINE==='undefined'||!OFINE.size)return V3T.farKeys||new Map();
  const m=new Map(),land=[...OFINE.values()].filter(h=>h.t!=='sea');
  for(const f of Object.values(FAR)){if(!(f.name&&FARINFO[f.name]))continue;let best=null,bd=1e18;const px=f.x*KS,py=f.y*KS;for(const h of land){const d=Math.hypot(h.x-px,h.y-py);if(d<bd){bd=d;best=h;}}if(best)m.set(K(best.c,best.r),f.name);}
  return V3T.farKeys=m;
}
function v3FarAt(wx,wz){return v3FarKeys().get(v3NearKey(wx,wz))||null;}
