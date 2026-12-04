'use strict';
/* ---------- 3D 地圖：棋子（增量更新）----------
   單位清單用 visUnits()（和 2D 同一套可見性），每個單位一個 Group：底座＋上方固定螢幕大小的標籤。
   位置＝v3W(c,r)＋stackPos 的疊放偏移（px→km）；已行動變暗、選取中抬高並加光圈。標籤文字照 2D（兵種簡稱＋hp/最大hp）。 */
const V3U={map:new Map(),geo:null,mats:new Map(),tex:new Map(),ring:null};
const v3IsShip=u=>atSea(u)||!!SHIPW[u.type]||HULLN(u.type)>0||u.type==='cv'||u.type==='ddh';
const v3UCat=t=>typeof unitCat==='function'?unitCat(t):'m';
function v3UGeo(){ // 共用幾何（km）：地面部隊方塊、發射車小方塊、船形
  if(V3U.geo)return V3U.geo;const T=V3.T,hull=new T.ConeGeometry(1.7,8,5);hull.rotateX(Math.PI/2);
  return V3U.geo={block:new T.BoxGeometry(5.2,3,5.2),launcher:new T.BoxGeometry(3,2,5),hull};
}
function v3UCss(name,fb){const v=getComputedStyle(document.documentElement).getPropertyValue(name).trim();return v||fb;}
function v3UMat(side,cat,done){ // 依（陣營、色調、是否已行動）快取材質；色碼讀 CSS 變數（隨深淺色主題）
  const T=V3.T,key=side+cat+(done?1:0)+v3UCss('--'+side,'');let m=V3U.mats.get(key);if(m)return m;
  const c=new T.Color(v3UCss('--'+side,side==='atk'?'#b3302a':'#1e4f8f'));
  if(cat==='f')c.multiplyScalar(.78);else if(cat==='l')c.lerp(new T.Color(0xffffff),.35);
  m=new T.MeshStandardMaterial({color:c,roughness:.55,transparent:!!done,opacity:done?.5:1});V3U.mats.set(key,m);return m;
}
function v3ULabel(txt,side,done){ // 標籤：CanvasTexture 以文字＋顏色快取
  const T=V3.T,key=txt+'|'+side+'|'+(done?1:0);let tx=V3U.tex.get(key);
  if(!tx){const c=document.createElement('canvas'),x=c.getContext('2d');c.width=256;c.height=64;x.font='bold 30px sans-serif';x.textAlign='center';x.textBaseline='middle';
    const w=Math.min(250,x.measureText(txt).width+22);x.fillStyle=v3UCss('--'+side,side==='atk'?'#b3302a':'#1e4f8f');x.globalAlpha=done?.6:.95;x.beginPath();x.roundRect?x.roundRect(128-w/2,8,w,48,10):x.rect(128-w/2,8,w,48);x.fill();
    x.globalAlpha=1;x.fillStyle='#fff';x.fillText(txt,128,33);tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;V3U.tex.set(key,tx);}
  return tx;
}
function v3UText(u){ // 標籤文字：和 2D unitSVG 相同的兵種簡稱＋戰力
  const T=TYPES[u.type],s=u.fl?u.fl.s:u.type==='heli'&&heliB(u.hb)?heliB(u.hb).tag:u.type==='sam'&&samSite(u)?samSite(u).tag:T.s;
  const lv=isLch(u)&&u.veh!=null&&!u.ghostFleet;
  if(lv)return s+' '+ssmReady(u)+'/'+lchV0(u)+'車';
  if(u.mhp>6)return s+' '+u.hp+'/'+u.mhp+'艘';
  return s+' '+u.hp+'/'+(u.mhp||T.hp);
}
function v3UBuild(u){ // 一個單位的 Group：底座＋標籤（標籤固定螢幕大小，不隨鏡頭距離變）
  const T=V3.T,g=new T.Group(),geo=v3UGeo(),body=new T.Group();g.add(body);g.userData.body=body;
  const sp=new T.Sprite(new T.SpriteMaterial({depthTest:false,transparent:true,sizeAttenuation:false}));sp.scale.set(.095,.0238,1);sp.position.y=6;sp.renderOrder=10;g.add(sp);g.userData.sp=sp;
  g.userData.id=u.id;return g;
}
function v3UShape(g,u,mat){ // 依單位種類重建底座（種類或色調改變時才做）
  const T=V3.T,geo=v3UGeo(),body=g.userData.body;while(body.children.length)body.remove(body.children[0]);
  if(v3IsShip(u)){const n=Math.max(1,HULLN(u.type)),sp=3.4;for(let i=0;i<n;i++){const m=new T.Mesh(geo.hull,mat);m.position.set((i-(n-1)/2)*sp,1.2,(i===1&&n===3?-1:0));body.add(m);}}
  else if(isLch(u)||u.type==='sam'||u.type==='heli'){const m=new T.Mesh(geo.launcher,mat);m.position.y=1;body.add(m);}
  else{const m=new T.Mesh(geo.block,mat);m.position.y=1.5;body.add(m);}
}
function v3USel(on,x,y,z){ // 選取光圈
  const T=V3.T;if(!V3U.ring){V3U.ring=new T.Mesh(new T.RingGeometry(4.6,5.6,32),new T.MeshBasicMaterial({color:0xffd166,side:T.DoubleSide,transparent:true,opacity:.95,depthTest:false}));V3U.ring.rotation.x=-Math.PI/2;V3U.ring.renderOrder=9;V3.scene.add(V3U.ring);}
  V3U.ring.visible=on;if(on)V3U.ring.position.set(x,y,z);
}
function v3Sync(){try{v3SyncUnits();}catch(e){v3Fail(e);}} // render() 每次呼叫；出錯時切回 2D，不讓錯誤中斷 2D 的重畫
function v3SyncUnits(){ // 只更新動態層（棋子、選取光圈），不重建地形
  if(!V3.ready||!S||!S.units)return;
  const vis=visUnits(),seen=new Set();let selPos=null;
  vis.forEach((u,i)=>{
    const id=u.id!=null?u.id:'g'+i;seen.add(id);
    const done=!!(S.started&&u.side===S.phase&&u.acted),sel=S.sel===u||!!(u.boundTo&&S.sel&&S.sel.id===u.boundTo),cat=v3UCat(u.type);
    const sp=stackPos(u),w=v3W(u.c,u.r),x=w[0]+sp[0]*V3K,z=w[1]+sp[1]*V3K,txt=v3UText(u);
    const sig=[u.side,u.type,cat,done?1:0,sel?1:0,u.c,u.r,sp[0],sp[1],txt,atSea(u)?1:0,HULLN(u.type)].join('|');
    let g=V3U.map.get(id);if(!g){g=v3UBuild(u);V3.scene.add(g);V3U.map.set(id,g);}
    if(g.userData.sig!==sig){
      const shape=[u.type,cat,done,atSea(u),u.side].join('|');
      if(g.userData.shape!==shape){v3UShape(g,u,v3UMat(u.side,cat,done));g.userData.shape=shape;}
      g.userData.sp.material.map=v3ULabel(txt,u.side,done);g.userData.sp.material.needsUpdate=true;
      g.userData.sig=sig;g.userData.u=u;
    }
    const y=(atSea(u)?0:v3Height(x,z))+(sel?1.8:0);g.position.set(x,y,z);g.userData.k=K(u.c,u.r);
    if(sel&&!selPos)selPos=[x,y+.3,z];
  });
  for(const [id,g] of V3U.map)if(!seen.has(id)){V3.scene.remove(g);V3U.map.delete(id);}
  v3USel(!!selPos,selPos?selPos[0]:0,selPos?selPos[1]:0,selPos?selPos[2]:0);
}
function v3UnitList(){return [...V3U.map.entries()].map(([id,g])=>({id,x:g.position.x,y:g.position.y,z:g.position.z,k:g.userData.k}));}
