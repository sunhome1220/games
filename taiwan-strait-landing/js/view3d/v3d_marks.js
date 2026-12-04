'use strict';
/* ---------- 3D 地圖：標示（可移動範圍、攻擊目標、已選定目標、空軍出擊基地）----------
   條件全部照 2D：可移動範圍＝render_bases.js mapMarksSVG 的 reach 那段；目標圈＝targetRings()（與 mapTargetsSVG 共用，不重寫條件）。 */
const V3M={hex:null,cap:0,rings:[],geo:{},mats:new Map()};
function v3MColor(css,fb){ // CSS 顏色（可含 rgba）→ [Color, 透明度]
  const T=V3.T,v=(getComputedStyle(document.documentElement).getPropertyValue(css).trim()||fb),m=v.match(/rgba?\(([^)]+)\)/);
  if(m){const p=m[1].split(',').map(x=>parseFloat(x));return [new T.Color(p[0]/255,p[1]/255,p[2]/255),p.length>3?p[3]:1];}
  return [new T.Color(v),1];
}
function v3MHexMesh(n){ // 可移動範圍：所有格面共用一個 InstancedMesh，容量不夠時才重建
  const T=V3.T;if(V3M.hex&&V3M.cap>=n)return V3M.hex;
  if(V3M.hex){V3.scene.remove(V3M.hex);V3M.hex.dispose();}
  const g=new T.CircleGeometry((R-2)*V3K,6,Math.PI/2);g.rotateX(-Math.PI/2); // 尖頂六角（和 2D hexPts 同方向）
  V3M.cap=Math.max(256,Math.ceil(n*1.5));
  V3M.hex=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55,depthTest:false,depthWrite:false}),V3M.cap);
  V3M.hex.renderOrder=1;V3M.hex.frustumCulled=false;V3.scene.add(V3M.hex);return V3M.hex;
}
function v3MRing(i,r0,r1,col,op){ // 第 i 個光圈（物件池，重用）
  const T=V3.T,key=r0+'|'+r1;let m=V3M.rings[i];
  if(!V3M.geo[key])V3M.geo[key]=new T.RingGeometry(r0,r1,40);
  if(!m){m=new T.Mesh(V3M.geo[key],new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.renderOrder=1;V3.scene.add(m);V3M.rings[i]=m;}
  m.geometry=V3M.geo[key];m.material.color.copy(col);m.material.opacity=op;m.visible=true;return m;
}
function v3UPos(u){ // 棋子在 3D 的位置（和 v3Sync 相同算法）
  const sp=stackPos(u),w=v3W(u.c,u.r),x=w[0]+sp[0]*V3K,z=w[1]+sp[1]*V3K;return [x,atSea(u)?0:v3Height(x,z),z];
}
function v3MarksSync(){
  if(!V3.ready||!S||!S.started){if(V3M.hex)V3M.hex.count=0;V3M.rings.forEach(m=>m.visible=false);return;}
  const T=V3.T;
  // 可移動範圍（條件照 2D mapMarksSVG）
  const list=humanTurn()&&S.sel&&alive(S.sel)&&S.sel.side===S.phase?[...reach(S.sel)]:[];
  const hm=v3MHexMesh(list.length),mt=new T.Matrix4(),cols={move:v3MColor('--hl-move','rgba(47,125,79,.38)'),sail:v3MColor('--hl-move','rgba(47,125,79,.38)'),land:v3MColor('--hl-land','rgba(200,135,16,.5)'),drop:v3MColor('--hl-drop','rgba(110,70,160,.38)')};
  list.forEach(([k,v],i)=>{const h=TER[k],p=v3W(h.c,h.r);mt.makeTranslation(p[0],(h.t==='sea'?0:v3Height(p[0],p[1]))+.3,p[1]);hm.setMatrixAt(i,mt);hm.setColorAt(i,(cols[v.kind]||cols.move)[0]);});
  hm.count=list.length;hm.instanceMatrix.needsUpdate=true;if(hm.instanceColor)hm.instanceColor.needsUpdate=true;
  // 目標圈（targetRings，和 2D 同一份清單）＋已選定目標＋空軍出擊基地
  let n=0;const acc=v3MColor('--accent','#c88710')[0],atk=v3MColor('--atk','#b3302a')[0];
  if(humanTurn()){
    for(const [u,c] of targetRings()){const p=v3UPos(u),m=v3MRing(n++,4.6,5.6,c==='strike'?atk:acc,c==='art'?.6:.95);m.position.set(p[0],p[1]+.2,p[2]);}
    const pu=S.cnPend&&S.cnPend.u?S.units.find(x=>x.id===S.cnPend.u):S.afPend&&(S.afPend.x.u||S.afPend.x.stg)?S.units.find(x=>x.id===(S.afPend.x.u||S.afPend.x.stg)):null;
    if(pu&&alive(pu)){const p=v3UPos(pu),m=v3MRing(n++,6,7.3,new T.Color(0xe8b400),1);m.position.set(p[0],p[1]+.25,p[2]);}
    if((S.mode==='afS'||S.mode==='afL'||S.mode==='afC')&&S.afK&&TER[S.afK]){const h=TER[S.afK],p=v3W(h.c,h.r),m=v3MRing(n++,R*V3K*.95,R*V3K*1.1,v3MColor('--def','#1e4f8f')[0],1);m.position.set(p[0],v3Height(p[0],p[1])+.25,p[1]);}
  }
  for(let i=n;i<V3M.rings.length;i++)V3M.rings[i].visible=false;
}
