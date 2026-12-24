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
  V3M.hex.renderOrder=1;V3M.hex.frustumCulled=false;V3.scene.add(V3M.hex);
  if(V3M.ol){V3.scene.remove(V3M.ol);V3M.ol.dispose();} // 格子外框：填色在遠處、地形花紋上不明顯（muse：橘格幾乎看不見），再畫一圈不透明外框
  const g2=new T.RingGeometry((R-4.2)*V3K,(R-2)*V3K,6,1,Math.PI/2);g2.rotateX(-Math.PI/2);
  V3M.ol=new T.InstancedMesh(g2,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,depthTest:false,depthWrite:false}),V3M.cap);
  V3M.ol.renderOrder=1;V3M.ol.frustumCulled=false;V3.scene.add(V3M.ol);return V3M.hex;
}
function v3MRing(i,r0,r1,col,op){ // 第 i 個光圈（物件池，重用）
  const T=V3.T,key=r0+'|'+r1;let m=V3M.rings[i];
  if(!V3M.geo[key])V3M.geo[key]=new T.RingGeometry(r0,r1,40);
  if(!m){m=new T.Mesh(V3M.geo[key],new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.renderOrder=1;V3.scene.add(m);V3M.rings[i]=m;}
  m.geometry=V3M.geo[key];m.material.color.copy(col);m.material.opacity=op;m.visible=true;return m;
}
function v3UPos(u){ // 棋子在 3D 的位置（和 v3Sync 相同算法）
  const [x,z]=v3UXZ(u);return [x,atSea(u)?0:v3Height(x,z),z];
}
function v3MarksSync(){
  if(!V3.ready||!S||!S.started){if(V3M.hex)V3M.hex.count=0;if(V3M.ol)V3M.ol.count=0;V3M.rings.forEach(m=>m.visible=false);v3RClear();if(typeof v3OFree==='function')v3OFree();return;}
  const T=V3.T;v3ROwn();v3RBeach();v3RRSync();if(typeof v3OSync==='function')v3OSync();if(typeof v3OutSync==='function')v3OutSync();if(typeof v3SiteSync==='function')v3SiteSync();
  // 可移動範圍（條件照 2D mapMarksSVG）
  const list=humanTurn()&&S.sel&&alive(S.sel)&&S.sel.side===S.phase?[...reach(S.sel)]:[];
  const hm=v3MHexMesh(list.length),mt=new T.Matrix4(),cols={move:v3MColor('--hl-move','rgba(47,125,79,.38)'),sail:v3MColor('--hl-move','rgba(47,125,79,.38)'),land:v3MColor('--hl-land','rgba(200,135,16,.5)'),drop:v3MColor('--hl-drop','rgba(110,70,160,.38)')};
  const oc={move:new T.Color(0x5cd18a),sail:new T.Color(0x5cd18a),land:new T.Color(0xffb000),drop:new T.Color(0xb48cf0)},ol=V3M.ol;
  list.forEach(([k,v],i)=>{const h=TER[k],p=v3W(h.c,h.r);mt.makeTranslation(p[0],(h.t==='sea'?0:v3Height(p[0],p[1]))+.3,p[1]);hm.setMatrixAt(i,mt);hm.setColorAt(i,(cols[v.kind]||cols.move)[0]);ol.setMatrixAt(i,mt);ol.setColorAt(i,oc[v.kind]||oc.move);});
  hm.count=list.length;hm.instanceMatrix.needsUpdate=true;if(hm.instanceColor)hm.instanceColor.needsUpdate=true;
  ol.count=list.length;ol.instanceMatrix.needsUpdate=true;if(ol.instanceColor)ol.instanceColor.needsUpdate=true;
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

/* ---------- 階段 2（PR 2-1）：佔領區、灘頭堡、射程圈 ----------
   條件全部照 2D：佔領區與灘頭堡＝render_bases.js mapOverlaySVG；射程圈直接讀 2D 重畫時記下的 RR3 清單（render.js 的 rrRing／atkRingsSVG 記錄，
   含航艦、護航艦、防空營、台灣艦隊、機場、直升機、「射程」「攻擊」鈕），所以顯示條件、半徑、圖例、虛線樣式都和 2D 同一份邏輯。
   畫法：貼在地面上的色塊與圓環（線寬固定螢幕大小，每格重算寬度；虛線／點線／點虛線樣式同 2D），防空傘有半透明底色，文字標籤在圓的正北方。 */
const V3R={own:null,ownKey:'',ownCap:0,bh:[],items:[],sig:''};
function v3RClear(){if(V3R.own)V3R.own.count=0;V3R.bh.forEach(m=>m.visible=false);v3RFree();V3R.sig='';V3R.ownKey='';}
function v3ROwn(){ // 攻方佔領的陸地格（2D：ov-atk，不透明度 .22）
  const T=V3.T,list=terList('landNotCN',h=>isLand(h)&&h.isl!=='CN').filter(h=>S.owner[h.k]==='atk'),key=list.map(h=>h.k).join();
  if(!V3R.own||V3R.ownCap<list.length){
    if(V3R.own){V3.scene.remove(V3R.own);V3R.own.dispose();}
    const g=new T.CircleGeometry((R-1)*V3K,6,Math.PI/2);g.rotateX(-Math.PI/2);V3R.ownCap=Math.max(128,Math.ceil(list.length*1.5));
    const m=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:v3MColor('--atk','#b3302a')[0],transparent:true,opacity:.22,depthTest:false,depthWrite:false}),V3R.ownCap);
    m.renderOrder=1;m.frustumCulled=false;V3.scene.add(m);V3R.own=m;V3R.ownKey='';
  }
  if(key!==V3R.ownKey){const mt=new T.Matrix4();list.forEach((h,i)=>{const p=v3W(h.c,h.r);mt.makeTranslation(p[0],v3Height(p[0],p[1])+.25,p[1]);V3R.own.setMatrixAt(i,mt);});V3R.own.count=list.length;V3R.own.instanceMatrix.needsUpdate=true;V3R.ownKey=key;}
}
function v3RBeach(){ // 灘頭堡：金色六角外框（2D：ov-bh）
  const T=V3.T,list=terList('tw',h=>h.isl==='TW').filter(h=>S.bh&&S.bh[h.k]&&S.turn-S.bh[h.k]>=1&&S.owner[h.k]==='atk');
  if(!V3M.geo.bh)V3M.geo.bh=new T.RingGeometry((R-4)*V3K,(R-3)*V3K,6,1,Math.PI/2);
  list.forEach((h,i)=>{let m=V3R.bh[i];if(!m){m=new T.Mesh(V3M.geo.bh,new T.MeshBasicMaterial({color:0xd6a933,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.renderOrder=1;V3.scene.add(m);V3R.bh[i]=m;}
    const p=v3W(h.c,h.r);m.position.set(p[0],v3Height(p[0],p[1])+.3,p[1]);m.visible=true;});
  for(let i=list.length;i<V3R.bh.length;i++)V3R.bh[i].visible=false;
}
function v3RFree(){
  for(const it of V3R.items){
    for(const m of [it.line,it.fill,it.lab]){if(!m)continue;V3.scene.remove(m);if(m.isGroup){m.children.forEach(c=>{c.material.dispose();});if(m.children[0])m.children[0].geometry.dispose();continue;}if(m.geometry)m.geometry.dispose();if(m.material){if(m.material.map&&m.material.map.userData.txt)v3FxTxtRel(m.material.map);m.material.dispose();}}
  }
  V3R.items=[];
}
const V3R_PAT={r:j=>j%7<4,d:j=>j%3===0,x:j=>[0,1,2,3,6].includes(j%9)};
function v3RRSync(){ // 清單＝2D 的射程圈（RR3）＋其他圓環／折線（颱風，v3d_over.js 的 v3OExtra）；每筆可用 col、pat（r／d／x／s）、w、fa（底色透明度）、sa（線透明度）覆蓋樣式
  const L=(RR3||[]).concat(typeof v3OExtra==='function'?v3OExtra():[]),sig=JSON.stringify(L)+'|'+V3.exag,Y=V3T.base+3.95*V3.exag+1; // Y：圈邊高度，固定在最高山峰上方（不貼地，才不會隨地形起伏而不規則）
  if(sig===V3R.sig)return;V3R.sig=sig;v3RFree();if(!L.length){v3Wake();return;}
  const T=V3.T;
  for(const s of L){
    const ad=s.cls==='ad',col=s.col?new T.Color(s.col):v3MColor(s.sd==='atk'?'--atk':'--def',s.sd==='atk'?'#b3302a':'#1e4f8f')[0],N=180,pat=s.pat?(s.pat==='s'?()=>true:V3R_PAT[s.pat]):(V3R_PAT[s.cls]||(()=>true)),segs=[];
    let cs=[[0,0]],r=0;if(s.wc){cs=s.wc;r=s.rk;}else if(s.circles){r=s.R*HPX*V3K;cs=s.circles.map(([c,rr])=>v3W(c,rr));}
    if(s.poly){const P=s.poly;let j=0;for(let i=0;i<P.length-1;i++){const [xa,za]=P[i],[xb,zb]=P[i+1],m=Math.max(1,Math.round(Math.hypot(xb-xa,zb-za)/6)); // 折線切成約 6 km 一段，虛線／點線才有樣式
      for(let q=0;q<m;q++,j++){if(!pat(j))continue;const x0=xa+(xb-xa)*q/m,z0=za+(zb-za)*q/m,x1=xa+(xb-xa)*(q+1)/m,z1=za+(zb-za)*(q+1)/m;segs.push(x0,Y,z0,x1,Y,z1);}}}
    else cs.forEach((c,ci)=>{for(let j=0;j<N;j++){
      if(!pat(j))continue;const a0=2*Math.PI*j/N,a1=2*Math.PI*(j+1)/N,x0=c[0]+Math.cos(a0)*r,z0=c[1]+Math.sin(a0)*r,x1=c[0]+Math.cos(a1)*r,z1=c[1]+Math.sin(a1)*r,mx=(x0+x1)/2,mz=(z0+z1)/2;
      if(cs.length>1&&cs.some((o,oi)=>oi!==ci&&Math.hypot(mx-o[0],mz-o[1])<r-.05))continue; // 同類同方的圈合併外框：被別的圈蓋住的部分不畫（2D 用遮罩）
      segs.push(x0,Y,z0,x1,Y,z1);}});
    const n=segs.length/6,g=new T.BufferGeometry(),idx=[];for(let k=0;k<n;k++){const a=4*k;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
    g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*12),3));g.setIndex(idx);
    const it={segs:new Float32Array(segs),w:s.w||(s.u2?2:1),s},fa=s.fa!=null?s.fa:ad?.05:.035,sa=s.sa!=null?s.sa:.5;
    it.line=new T.Mesh(g,new T.MeshBasicMaterial({color:col,transparent:true,opacity:sa,depthTest:false,depthWrite:false,side:T.DoubleSide}));it.line.frustumCulled=false;it.line.renderOrder=2;V3.scene.add(it.line);
    if(fa>0&&!s.poly){ // 半透明半球（圓頂）：越大的圈越高，疊起來有層次；邊緣線比圓頂略深
      const dg=new T.SphereGeometry(1,40,10,0,Math.PI*2,0,Math.PI/2);it.fill=new T.Group();
      cs.forEach(c=>{const m=new T.Mesh(dg,new T.MeshBasicMaterial({color:col,transparent:true,opacity:fa,depthTest:false,depthWrite:false,side:T.DoubleSide}));m.scale.set(r,Math.min(r*(s.dh||.3),80),r);m.position.set(c[0],Y,c[1]);m.renderOrder=1;m.frustumCulled=false;it.fill.add(m);});V3.scene.add(it.fill);}
    if(s.txt){const t=v3FxTxtTex(s.txt,s.sd);const sp=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false}));sp.center.set(.5,0);sp.renderOrder=3;
      const x=cs[0][0],z=cs[0][1]-r;sp.position.set(x,Y+1.2,z);const q=v3FxPx()*.55;sp.scale.set(t.userData.w*q,t.userData.h*q,1);it.lab=sp;V3.scene.add(sp);}
    V3R.items.push(it);
  }
  v3RRFrame();v3Wake();
}
function v3RRFrame(){ // 線寬固定螢幕大小：每次繪製前依鏡頭距離重算帶狀頂點
  if(typeof v3OFrame==='function')v3OFrame();
  if(!V3R.items.length)return;const F=V3.cam.getWorldDirection(new V3.T.Vector3()),d=new V3.T.Vector3(),sd=new V3.T.Vector3(),P=new V3.T.Vector3();
  for(const it of V3R.items){
    const pos=it.line.geometry.attributes.position,a=it.segs,n=a.length/6;
    for(let k=0;k<n;k++){const o=k*6;d.set(a[o+3]-a[o],a[o+4]-a[o+1],a[o+5]-a[o+2]);P.set(a[o],a[o+1],a[o+2]);
      sd.crossVectors(d,F);if(sd.lengthSq()<1e-12)sd.set(0,1,0);sd.normalize().multiplyScalar(.5*it.w*v3FxWpp(P));
      pos.setXYZ(4*k,a[o]+sd.x,a[o+1]+sd.y,a[o+2]+sd.z);pos.setXYZ(4*k+1,a[o]-sd.x,a[o+1]-sd.y,a[o+2]-sd.z);pos.setXYZ(4*k+2,a[o+3]+sd.x,a[o+4]+sd.y,a[o+5]+sd.z);pos.setXYZ(4*k+3,a[o+3]-sd.x,a[o+4]-sd.y,a[o+5]-sd.z);}
    pos.needsUpdate=true;
    if(it.lab){const q=v3FxPx()*.55,t=it.lab.material.map;it.lab.scale.set(t.userData.w*q,t.userData.h*q,1);}
  }
}
