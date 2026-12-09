'use strict';
/* ---------- 程式產生的真實外形模型 ----------
   單位 m；船艦與飛機都朝 −Z（船首／機首），+X＝右舷（右翼），+Y＝上。
   尺寸依 data.js 的真實資料；細節為低多邊形近似。 */
const MWMOD={mat:{}};

function mwmMat(key,o){
  if(!MWMOD.mat[key])MWMOD.mat[key]=new THREE.MeshStandardMaterial(Object.assign({roughness:.75,metalness:.05},o));
  return MWMOD.mat[key];
}
/* 由一串截面（每圈點數相同）接成網格；closed＝每圈頭尾相接；cap0／cap1＝兩端封口；flat＝稜角分明 */
function mwmLoft(rings,o){
  o=o||{};const M=rings[0].length,pos=[],idx=[];
  for(const r of rings)for(const p of r)pos.push(p[0],p[1],p[2]);
  const segs=o.closed?M:M-1;
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<segs;j++){
    const a=i*M+j,b=i*M+(j+1)%M,c=(i+1)*M+j,d=(i+1)*M+(j+1)%M;
    if(o.flip)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);
  }
  const cap=(ri,rev)=>{
    const r=rings[ri],cx=r.reduce((s,p)=>s+p[0],0)/M,cy=r.reduce((s,p)=>s+p[1],0)/M,cz=r.reduce((s,p)=>s+p[2],0)/M;
    const ci=pos.length/3;pos.push(cx,cy,cz);
    for(let j=0;j<segs;j++){const a=ri*M+j,b=ri*M+(j+1)%M;if(rev!==!!o.flip)idx.push(ci,a,b);else idx.push(ci,b,a);}
  };
  if(o.cap0)cap(0,false);if(o.cap1)cap(rings.length-1,true);
  let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
  if(o.col){const cs=[];const n=pos.length/3;for(let k=0;k<n;k++){const c=o.col(k<rings.length*M?k%M:0);cs.push(c.r,c.g,c.b);}g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));}
  if(o.flat)g=g.toNonIndexed();
  g.computeVertexNormals();return g;
}
const mwmMesh=(g,m,parent,x,y,z)=>{const me=new THREE.Mesh(g,m);me.position.set(x||0,y||0,z||0);if(parent)parent.add(me);return me;};
const mwmBox=(w,h,d,m,parent,x,y,z)=>mwmMesh(new THREE.BoxGeometry(w,h,d),m,parent,x,y,z);
const mwmCyl=(r1,r2,h,m,parent,seg)=>mwmMesh(new THREE.CylinderGeometry(r1,r2,h,seg||10),m,parent);

/* ---------- 船艦 ---------- */
/* 船體：t＝0 船首～1 船尾。hb(t) 水線半寬、hd(t) 舷頂半寬、ht(t) 舷頂高、dr 吃水 */
function mwmHull(L,o){
  const N=36,rings=[];
  for(let i=0;i<=N;i++){
    const t=i/N,z=-L/2+t*L;
    const bow=Math.min(1,t/0.18),stern=t>0.82?1-(t-0.82)/0.18:1;
    const hb=o.hb*Math.pow(Math.sin(bow*Math.PI/2),0.9)*(0.62+0.38*Math.pow(Math.max(0,stern),0.6))+0.02;
    const hd=Math.max(hb*1.04,o.hd*Math.pow(Math.sin(Math.min(1,t/0.14)*Math.PI/2),0.7)*(0.78+0.22*Math.max(0,stern)))+0.02;
    const ht=o.ht+o.sheer*Math.pow(Math.max(0,1-t/0.3),2);
    const dr=o.dr*(t<0.04?t/0.04:1)*(t>0.95?0.85:1);
    const rake=k=>z+(1-Math.min(1,t/0.12))*o.rake*k;   // 船艏前傾：越下面越往後
    const sec=[[0,-dr,0.92],[hb*0.6,-dr,0.9],[hb*0.95,-dr*0.7,0.75],[hb,0,0.5],[hd,ht,0]];
    const r=[];
    for(let j=sec.length-1;j>=0;j--)r.push([-sec[j][0],sec[j][1],rake(sec[j][2])]);
    for(let j=1;j<sec.length;j++)r.push([sec[j][0],sec[j][1],rake(sec[j][2])]);
    rings.push(r);
  }
  return mwmLoft(rings,{closed:true,cap0:true,cap1:true,flat:true,flip:true});
}
/* 飛行甲板平面：halfW(t) 回傳半寬；t0～t1 為甲板前後端 */
function mwmDeckGeo(L,t0,t1,halfW,thick){
  const N=40,top=[],bot=[];
  for(let i=0;i<=N;i++){const t=t0+(t1-t0)*i/N,z=-L/2+t*L,w=halfW(t);top.push([w,z]);}
  const sh=new THREE.Shape();
  top.forEach(([w,z],i)=>i?sh.lineTo(w,z):sh.moveTo(w,z));
  for(let i=top.length-1;i>=0;i--)sh.lineTo(-top[i][0],top[i][1]);
  const g=new THREE.ExtrudeGeometry(sh,{depth:thick,bevelEnabled:false});
  g.rotateX(Math.PI/2);g.translate(0,thick,0);
  // UV：依平面位置（給甲板貼圖）
  const p=g.attributes.position,uv=g.attributes.uv,z0=-L/2+t0*L,z1=-L/2+t1*L,W=Math.max(...top.map(a=>a[0]));
  for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)/W+1)/2,(p.getZ(i)-z0)/(z1-z0));
  return g;
}
/* 甲板貼圖：木板（日方淺木色、美方深藍灰）、升降機、攔阻索、白線、艦尾字樣 */
function mwmDeckTex(o){
  const W=256,H=1600,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle=o.wood;g.fillRect(0,0,W,H);
  for(let x=0;x<W;x+=4){g.fillStyle='rgba(0,0,0,'+(0.04+0.06*((x*37)%7)/7)+')';g.fillRect(x,0,1,H);}
  for(let i=0;i<500;i++){const x=(i*53)%W,y=(i*197)%H;g.fillStyle='rgba(0,0,0,.06)';g.fillRect(x,y,4,1);}
  const ty=t=>(1-t)*H;   // 貼圖上方＝艦尾（v＝1）
  g.strokeStyle='rgba(20,20,20,.55)';g.lineWidth=3;
  for(const [t,w,h] of o.elev){g.strokeRect(W/2-w/2*W,ty(t)-h*H/2,w*W,h*H);g.fillStyle='rgba(0,0,0,.08)';g.fillRect(W/2-w/2*W,ty(t)-h*H/2,w*W,h*H);}
  g.strokeStyle='rgba(30,30,30,.5)';g.lineWidth=2;
  for(const t of o.wires){g.beginPath();g.moveTo(W*0.1,ty(t));g.lineTo(W*0.9,ty(t));g.stroke();}
  if(o.lines){g.fillStyle='rgba(240,240,235,.85)';for(let y=ty(0.06);y<ty(0.95);y+=40)g.fillRect(W/2-2,y,4,22);
    g.fillRect(W*0.08,ty(0.03),3,ty(0.94));g.fillRect(W*0.92-3,ty(0.03),3,ty(0.94));}
  // 艦尾字樣：貼圖在畫面上是上下顛倒的，字也上下倒著畫
  if(o.mark){g.save();g.translate(W/2,ty(0.9));g.scale(1,-1.3);g.fillStyle='rgba(245,245,240,.9)';g.font='bold 130px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(o.mark,0,0);g.restore();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
function mwmGun(parent,x,y,z,twin,len,rot){
  const g=new THREE.Group(),m=mwmMat('gun',{color:0x5c6164});
  mwmBox(2.4,1.4,2.6,m,g,0,0.7,0);
  for(const dx of twin?[-0.45,0.45]:[0]){const b=mwmCyl(0.12,0.12,len,m,g,6);b.rotation.x=Math.PI/2-0.25;b.position.set(dx,1.1,-len/2);}
  g.position.set(x,y,z);g.rotation.y=rot||0;parent.add(g);return g;
}

/* ---------- 日本航艦（飛龍、蒼龍、赤城、加賀共用的產生器） ----------
   o.isl：艦島 {s:-1 左舷／1 右舷, t:前後位置, k:大小}；o.fun：煙囪 {s, t, kind:'pair' 兩支下彎（蒼龍、飛龍）／'akagi' 大下彎＋小直立／'kaga' 一支大下彎}
   o.cas：20 cm 砲廓（赤城、加賀改裝後保留在艦尾兩舷）每舷門數 */
function mwmIjnCV(o){
  const L=o.L,G=new THREE.Group(),hull=mwmMat('ijnHull',{color:0x7c8386}),dk=o.dk,hb=o.hull.hb,zt=t=>-L/2+t*L;
  mwmMesh(mwmHull(L,o.hull),hull,G);
  const dark=mwmMat('dark',{color:0x1d2124}),pil=mwmMat('ijnHull2',{color:0x6f7679}),gunM=mwmMat('gun',{color:0x5c6164});
  // 機庫（封閉式舷側，舷窗與開口）
  const hb0=o.hull.ht-0.7,hw=hb*1.87;
  mwmBox(hw,dk-hb0,L*o.hgLen,hull,G,0,hb0+(dk-hb0)/2,zt(o.hgT));
  const nwin=Math.round(o.hgLen*12);
  for(let i=0;i<nwin;i++){const z=zt(o.hgT-o.hgLen/2+(i+0.5)*o.hgLen/nwin);for(const sd of[-1,1])for(let r=0;r<o.levels;r++)mwmBox(0.2,1.2,4,dark,G,sd*(hw/2+0.05),hb0+1.6+r*(dk-hb0-1.5)/o.levels,z);}
  // 飛行甲板
  const D=o.deckW/2,t0=o.deckT0,t1=o.deckT1;
  const W=t=>{const a=Math.min(1,(t-t0)/0.13),b=Math.min(1,(t1-t)/0.12);return D*(0.4+0.6*Math.sin(Math.max(0,a)*Math.PI/2))*(0.62+0.38*Math.sin(Math.max(0,b)*Math.PI/2));};
  const tex=mwmDeckTex({wood:'#b48d5e',elev:o.elev,wires:o.wires,lines:true,mark:o.mark});
  const deck=mwmMesh(mwmDeckGeo(L,t0,t1,W,0.7),new THREE.MeshStandardMaterial({map:tex,roughness:.9}),G,0,dk,0);deck.material.userData.side='J';
  // 甲板前後端的支柱（甲板伸出機庫外的部分）
  for(const t of[t0+0.025,t0+0.065,t1-0.05,t1-0.015])for(const sd of[-1,1])mwmBox(0.6,dk-hb0,0.6,pil,G,sd*W(t)*0.6,hb0+(dk-hb0)/2,zt(t));
  // 艦島
  const I=o.isl,k=I.k||1,isl=new THREE.Group();isl.position.set(I.s*(D*0.93),dk+0.7,zt(I.t));G.add(isl);
  mwmBox(4.2*k,3.2*k,10*k,hull,isl,0,1.6*k,0);mwmBox(3.6*k,2.4*k,6.5*k,hull,isl,0,4.4*k,-0.8*k);mwmBox(4.4*k,1.2*k,4.2*k,dark,isl,0,5.6*k,-1.6*k);
  const mast=mwmCyl(0.18,0.18,11*k,pil,isl,6);mast.position.set(0,10*k,1);
  // 煙囪：舷側向外向下彎（日本航艦的特徵）
  const F=o.fun,fun=mwmMat('funnel',{color:0x3c4043}),fx=F.s*(hb+1.6);
  const down=(r,len,z,y)=>{const f=mwmCyl(r,r,len,fun,G,12);f.rotation.z=F.s*(Math.PI/2+0.5);f.position.set(fx,y,z);
    const c=mwmCyl(r*1.03,r*1.03,0.6,dark,G,12);c.rotation.z=f.rotation.z;c.position.set(fx+F.s*len*0.35,y-len*0.22,z);};
  if(F.kind==='pair')for(const dz of[-4,4])down(1.7,7.5,zt(F.t)+dz,dk-3.2);
  else down(F.kind==='akagi'?3.2:3.4,10,zt(F.t),dk-4.2);
  if(F.kind==='akagi'){const u=mwmCyl(1.5,1.5,9,fun,G,12);u.position.set(F.s*(D+0.8),dk+2.5,zt(F.t)-12);mwmCyl(1.55,1.55,0.6,dark,G,12).position.set(F.s*(D+0.8),dk+7.1,zt(F.t)-12);}
  // 12.7 cm 連裝高角砲與 25 mm 機砲（甲板邊緣的砲座）
  for(const [t,sd] of o.aa){mwmBox(5,0.5,6,hull,G,sd*(D-0.3),dk-2.2,zt(t));mwmGun(G,sd*(D-0.3),dk-2,zt(t),true,4.2,sd>0?-0.3:0.3);}
  for(const [t,sd] of o.mg)mwmBox(3,1.2,3.5,gunM,G,sd*(D+0.1),dk-1.4,zt(t));
  // 20 cm 砲廓：艦尾兩舷，砲管伸出舷側
  for(let i=0;i<(o.cas||0);i++)for(const sd of[-1,1]){const z=zt(0.7+i*0.045);mwmBox(1.2,2.4,3.5,hull,G,sd*(hb+0.4),o.hull.ht-1.2,z);
    const b=mwmCyl(0.16,0.16,6,gunM,G,6);b.rotation.z=Math.PI/2;b.position.set(sd*(hb+3.4),o.hull.ht-1.1,z);}
  return G;
}
const MW_SHIPMOD={
  hiryu:()=>mwmIjnCV({L:227.4,hull:{hb:11.15,hd:11.6,ht:7.2,sheer:2.5,dr:7.8,rake:7},dk:10.6,levels:2,hgT:0.535,hgLen:0.78,deckW:27,deckT0:0.035,deckT1:1.0,
    elev:[[0.24,0.48,0.07],[0.5,0.44,0.055],[0.72,0.44,0.055]],wires:[0.62,0.66,0.7,0.78,0.82,0.86,0.89],mark:'ヒ',
    isl:{s:-1,t:0.42},fun:{s:1,t:0.5,kind:'pair'},
    aa:[[0.2,1],[0.3,1],[0.7,1],[0.22,-1],[0.62,-1],[0.74,-1]],mg:[[0.36,1],[0.58,1],[0.82,1],[0.33,-1],[0.52,-1],[0.85,-1]]}),
  // 蒼龍：飛龍的前一艘，艦體較窄，艦島在右舷前方（與煙囪同側）
  soryu:()=>mwmIjnCV({L:227.5,hull:{hb:10.65,hd:11.1,ht:7.0,sheer:2.5,dr:7.6,rake:7},dk:10.4,levels:2,hgT:0.535,hgLen:0.78,deckW:26,deckT0:0.035,deckT1:1.0,
    elev:[[0.24,0.48,0.07],[0.5,0.44,0.055],[0.72,0.44,0.055]],wires:[0.62,0.66,0.7,0.78,0.82,0.86,0.89],mark:'サ',
    isl:{s:1,t:0.3},fun:{s:1,t:0.5,kind:'pair'},
    aa:[[0.2,1],[0.68,1],[0.76,1],[0.2,-1],[0.3,-1],[0.7,-1]],mg:[[0.4,1],[0.6,1],[0.84,1],[0.36,-1],[0.55,-1],[0.85,-1]]}),
  // 赤城：戰鬥巡洋艦改裝，三層機庫、艦島在左舷，右舷一支大下彎煙囪＋一支小直立煙囪，艦尾兩舷 20 cm 砲廓
  akagi:()=>mwmIjnCV({L:260.7,hull:{hb:15.0,hd:15.4,ht:8.2,sheer:2.5,dr:8.1,rake:8},dk:14.5,levels:3,hgT:0.5,hgLen:0.8,deckW:30.5,deckT0:0.05,deckT1:0.985,
    elev:[[0.16,0.42,0.06],[0.48,0.42,0.05],[0.76,0.42,0.05]],wires:[0.6,0.64,0.68,0.8,0.84,0.88,0.91],mark:'ア',
    isl:{s:-1,t:0.43,k:0.9},fun:{s:1,t:0.5,kind:'akagi'},cas:3,
    aa:[[0.38,1],[0.44,1],[0.62,1],[0.38,-1],[0.46,-1],[0.62,-1]],mg:[[0.3,1],[0.68,1],[0.9,1],[0.3,-1],[0.55,-1],[0.9,-1]]}),
  // 加賀：戰艦改裝，艦體最寬，艦島在右舷，右舷一支大下彎煙囪，艦尾兩舷 20 cm 砲廓（每舷 5 門）
  kaga:()=>mwmIjnCV({L:247.6,hull:{hb:15.6,hd:16.0,ht:8.4,sheer:2,dr:9.5,rake:6},dk:14.8,levels:3,hgT:0.51,hgLen:0.84,deckW:30.5,deckT0:0.025,deckT1:0.99,
    elev:[[0.18,0.42,0.06],[0.45,0.42,0.05],[0.72,0.42,0.05]],wires:[0.6,0.64,0.68,0.78,0.82,0.86,0.9],mark:'カ',
    isl:{s:1,t:0.36,k:0.9},fun:{s:1,t:0.5,kind:'kaga'},cas:5,
    aa:[[0.3,1],[0.38,1],[0.62,1],[0.3,-1],[0.38,-1],[0.62,-1]],mg:[[0.2,1],[0.68,1],[0.94,1],[0.2,-1],[0.55,-1],[0.94,-1]]}),
  yorktown(){
    const L=251.4,G=new THREE.Group(),hull=mwmMat('usHull',{color:0x5d6c7b}),dk=16.5;
    mwmMesh(mwmHull(L,{hb:12.7,hd:13.4,ht:9.5,sheer:3,dr:7.9,rake:9}),hull,G);
    // 開放式機庫：薄柱子＋深色內部
    const dark=mwmMat('dark',{color:0x1d2124});
    mwmBox(24,dk-9.5,L*0.8,dark,G,0,9.5+(dk-9.5)/2,-L/2+L*0.53);
    for(let i=0;i<=24;i++){const z=-L/2+L*(0.13+i*0.0335);for(const s of[-1,1])mwmBox(0.5,dk-9.5,0.5,hull,G,s*12.2,9.5+(dk-9.5)/2,z);}
    for(const s of[-1,1])mwmBox(0.3,1.2,L*0.8,hull,G,s*12.25,dk-0.6,-L/2+L*0.53);
    // 飛行甲板 244 × 33，近乎長方形，前後圓角
    const W=t=>{const a=Math.min(1,(t-0.025)/0.07),b=Math.min(1,(0.985-t)/0.04);return 16.5*(0.55+0.45*Math.sin(Math.max(0,a)*Math.PI/2))*(0.85+0.15*Math.sin(Math.max(0,b)*Math.PI/2));};
    const tex=mwmDeckTex({wood:'#59646d',elev:[[0.2,0.4,0.055],[0.47,0.4,0.055],[0.72,0.4,0.055]],wires:[0.08,0.12,0.16,0.78,0.81,0.84,0.87,0.9,0.93],lines:false});
    mwmMesh(mwmDeckGeo(L,0.025,0.985,W,0.8),new THREE.MeshStandardMaterial({map:tex,roughness:.9}),G,0,dk,0);
    // 艦島：右舷，艦橋在前、大煙囪在後、三腳桅與 CXAM 雷達
    const isl=new THREE.Group();isl.position.set(15.2,dk+0.8,-L/2+L*0.46);G.add(isl);
    mwmBox(5.5,4,16,hull,isl,0,2,-6);mwmBox(5,3,11,hull,isl,0,5.5,-8);mwmBox(5.6,1.6,6,hull,isl,0,7.8,-10.5);mwmBox(5.7,0.9,5,dark,isl,0,7.6,-12.6);
    mwmBox(6.2,11,10,hull,isl,0,5.5,7);mwmBox(5.6,0.6,8.6,dark,isl,0,11.3,7);   // 煙囪
    const leg=mwmMat('usHull2',{color:0x55626f});
    for(const [dx,dz] of[[0,-1],[-1.6,2.2],[1.6,2.2]]){const m=mwmCyl(0.25,0.25,14,leg,isl,6);m.position.set(dx*0.5,15,dz-0.5);m.rotation.set(dz>0?-0.12:0.1,0,dx*0.06);}
    const rad=new THREE.Group();rad.position.set(0,22.5,0.2);isl.add(rad);
    mwmBox(5.2,3,0.25,mwmMat('radar',{color:0x6c7781,wireframe:false}),rad,0,0,0);
    for(let i=0;i<5;i++)mwmBox(5.4,0.12,0.4,dark,rad,0,-1.3+i*0.65,0);
    // 5 吋 38 倍徑單裝砲 ×8（四個角落的砲座）
    for(const [t,s] of[[0.12,1],[0.15,1],[0.12,-1],[0.15,-1],[0.86,1],[0.89,1],[0.86,-1],[0.89,-1]])mwmGun(G,s*16,dk-1.6,-L/2+t*L,false,5.5,t<0.5?(s>0?-0.4:0.4):(s>0?-2.6:2.6));
    for(const [t,s] of[[0.12,1],[0.12,-1],[0.875,1],[0.875,-1]])mwmBox(5,0.6,13,hull,G,s*15.8,dk-2,-L/2+t*L+(t<0.5?1.5:0));
    // 1.1 吋四聯裝機砲（艦島前後）
    for(const dz of[-15,14])mwmBox(3,1.3,3,mwmMat('gun',{color:0x5c6164}),isl,0,dz<0?9.2:12.2,dz);
    return G;
  },
};
// 企業號、大黃蜂號與約克鎮號同級（約克鎮級），外形相同
MW_SHIPMOD.enterprise=MW_SHIPMOD.hornet=MW_SHIPMOD.yorktown;

/* ---------- 護衛艦：一個產生器＋各艦的配置表 ----------
   p.parts 每項 [種類, t（0 艦首～1 艦尾）, 參數...]；高度 y 從主甲板（舷頂）起算
   box：[t, 寬, 高, 長, y, 暗色?, x]   上層結構
   fun：[t, 半徑, 高, y, 後傾, 前後拉長倍率]
   tur：[t, 砲塔型號, y, 朝向（0 前／1 後）, x]
   mast：[t, 高, y, 三腳桅?]
   tt：[t, 管數, x]   魚雷發射管
   cat：[t, x]        水上飛機彈射器（附水上偵察機）
   aa：[t, x, y]      小型高角砲／機砲 */
const MW_TUR={
  b14:{n:2,w:9,h:3.2,d:11,len:17,r:0.45},     // 金剛級 35.6 cm 連裝
  c8j:{n:2,w:6.4,h:2.6,d:8,len:10.5,r:0.3},   // 利根級 20.3 cm 連裝
  c8u:{n:3,w:8.4,h:2.8,d:9.5,len:11,r:0.3},   // 新奧爾良級 8 吋三聯裝
  d5j:{n:2,w:4,h:2.6,d:5.5,len:5.5,r:0.17},   // 陽炎級 12.7 cm 連裝
  u5t:{n:2,w:4.2,h:2.6,d:5,len:5.5,r:0.15},   // 亞特蘭大級 5 吋連裝
  u5s:{n:1,w:3.2,h:2.4,d:4.5,len:5.5,r:0.15}, // 西姆斯級 5 吋單裝
  j14:{n:1,w:2.6,h:2.1,d:3,len:6,r:0.14,open:true}, // 長良級 14 cm 單裝（開放式砲盾）
};
function mwmTurret(parent,x,y,z,T,rot,m){
  const g=new THREE.Group(),gm=mwmMat('gun',{color:0x5c6164});
  if(T.open){mwmBox(T.w,T.h,T.d*0.5,m,g,0,T.h/2,-T.d*0.25);mwmCyl(T.w*0.55,T.w*0.6,0.5,m,g,10).position.set(0,0.25,0);}
  else{mwmBox(T.w,T.h,T.d,m,g,0,T.h/2,0);mwmBox(T.w*0.9,T.h*0.55,T.d*0.22,m,g,0,T.h*0.3,-T.d*0.58);mwmBox(T.w*1.02,0.25,T.d*1.02,gm,g,0,T.h,0);}
  for(let i=0;i<T.n;i++){const dx=(i-(T.n-1)/2)*T.w/(T.n+0.4),b=mwmCyl(T.r,T.r*1.15,T.len,gm,g,8);b.rotation.x=Math.PI/2-0.05;b.position.set(dx,T.h*0.5,-T.d/2-T.len/2);}
  g.position.set(x,y,z);g.rotation.y=rot;parent.add(g);return g;
}
function mwmFloatPlane(parent,x,y,z,rot){   // 水上偵察機（簡化：機身、主翼、尾翼、浮筒）
  const g=new THREE.Group(),m=mwmMat('fplane',{color:0x6f7a6a}),d=mwmMat('dark',{color:0x1d2124});
  mwmBox(1.1,1.2,10,m,g,0,1.8,0);mwmBox(14.5,0.2,2,m,g,0,2.3,-1.5);mwmBox(4.5,0.15,1.3,m,g,0,2,4.4);mwmBox(0.15,1.6,1.4,m,g,0,2.6,4.4);
  for(const sx of[-1.6,1.6])mwmBox(0.6,0.6,6.5,d,g,sx,0.3,-1);
  g.position.set(x,y,z);g.rotation.y=rot||0;parent.add(g);return g;
}
function mwmWarship(p){
  const L=p.L,G=new THREE.Group(),zt=t=>-L/2+t*L,J=p.side==='J';
  const hull=mwmMat(J?'ijnHull':'usHull',{color:J?0x7c8386:0x5d6c7b}),sup=mwmMat(J?'ijnSup':'usSup',{color:J?0x868d90:0x6a7887});
  const dark=mwmMat('dark',{color:0x1d2124}),fun=mwmMat('funnel',{color:0x3c4043}),leg=mwmMat(J?'ijnHull2':'usHull2',{color:J?0x6f7679:0x55626f});
  const deckM=mwmMat(J?'ijnDeck':'usDeck',{color:J?0x6a6258:0x4e5862,roughness:.9});
  const H=p.hull,ht=H.ht;
  mwmMesh(mwmHull(L,H),hull,G);
  // 主甲板（木甲板／深灰甲板）：比舷頂略低的一片
  const dw=t=>{const a=Math.min(1,t/0.16),b=t>0.85?1-(t-0.85)/0.17:1;return H.hd*Math.pow(Math.sin(a*Math.PI/2),0.75)*(0.8+0.2*Math.max(0,b))*0.97;};
  mwmMesh(mwmDeckGeo(L,0.01,0.995,dw,0.3),deckM,G,0,ht-0.25,0);
  for(const it of p.parts){
    const [kind,t]=it,z=zt(t);
    if(kind==='box'){const [, ,w,h,len,y,dk,x]=it;mwmBox(w,h,len,dk?dark:sup,G,x||0,ht+(y||0)+h/2,z);}
    else if(kind==='fun'){const [, ,r,h,y,rake,ov]=it;const f=mwmCyl(r*0.95,r,h,fun,G,14);f.scale.z=ov||1;f.rotation.x=-(rake||0);f.position.set(0,ht+(y||0)+h/2,z+Math.sin(rake||0)*h/2);
      const c=mwmCyl(r*1.02,r*1.02,0.7,dark,G,14);c.scale.z=ov||1;c.rotation.x=f.rotation.x;c.position.set(0,ht+(y||0)+h-0.2,z+Math.sin(rake||0)*h);}
    else if(kind==='tur'){const [, ,ty,y,back,x]=it;const T=MW_TUR[ty];if(y>0.4)mwmCyl(T.w*0.55,T.w*0.6,y,sup,G,12).position.set(x||0,ht+y/2,z);
      mwmTurret(G,x||0,ht+(y||0),z,T,typeof back==='number'&&back!==0&&back!==1?back:back?Math.PI:0,J?sup:sup);}
    else if(kind==='mast'){const [, ,h,y,tri]=it;const m=mwmCyl(0.3,0.22,h,leg,G,6);m.position.set(0,ht+(y||0)+h/2,z);
      if(tri)for(const sd of[-1,1]){const l=mwmCyl(0.25,0.25,h*0.75,leg,G,6);l.position.set(sd*1.4,ht+(y||0)+h*0.36,z+2);l.rotation.set(-0.12,0,sd*0.09);}
      mwmBox(3.2,0.15,0.15,leg,G,0,ht+(y||0)+h*0.8,z);}
    else if(kind==='tt'){const [, ,n,x]=it;const g=new THREE.Group();mwmCyl(1.4,1.6,0.8,sup,g,10).position.y=0.4;
      for(let i=0;i<n;i++){const c=mwmCyl(0.3,0.3,7.5,mwmMat('gun',{color:0x5c6164}),g,6);c.rotation.x=Math.PI/2;c.position.set((i-(n-1)/2)*0.7,1.1,0);}
      g.position.set(x||0,ht,z);g.rotation.y=0.15;G.add(g);}
    else if(kind==='cat'){const [, ,x]=it;const c=mwmBox(1.2,0.6,19,leg,G,x,ht+3.2,z);c.rotation.y=x>0?-0.5:0.5;mwmCyl(1,1.3,3,sup,G,8).position.set(x,ht+1.5,z);
      mwmFloatPlane(G,x,ht+3.3,z,c.rotation.y);}
    else if(kind==='aa'){const [, ,x,y]=it;mwmGun(G,x,ht+(y||0),z,true,3.2,x>0?-0.6:x<0?0.6:0);}
  }
  return G;
}
const MW_ESCMOD={
  // 金剛級戰艦（1942）：前 2 座、中央 1 座、後 1 座 35.6 cm 連裝砲塔；高聳的寶塔式艦橋；兩支煙囪
  kongo:{side:'J',L:222,hull:{hb:14.4,hd:15,ht:8.5,sheer:3,dr:9,rake:6},parts:[
    ['tur',0.2,'b14',0],['tur',0.27,'b14',3.2],
    ['box',0.35,16,6,22,0],['box',0.34,12,5,13,6],['box',0.335,9,5,9,11],['box',0.33,7.5,4,7,16],['box',0.33,6,4,5.5,20],['box',0.33,8,2,6,24,1],['box',0.33,5,3,4,26],['mast',0.335,10,29],
    ['box',0.48,13,5,42,0],['fun',0.42,2.7,12,5,0.08,1.5],['fun',0.53,2.4,10,5,0.08,1.4],
    ['tur',0.62,'b14',0,1],['mast',0.68,20,5,1],['box',0.7,9,4,10,0],['tur',0.82,'b14',0,1],
    ['aa',0.4,-7,5],['aa',0.4,7,5],['aa',0.56,-7,5],['aa',0.56,7,5]]},
  // 利根級重巡洋艦：4 座 20.3 cm 連裝砲塔全部集中在前半部，後半部是水上飛機甲板（彈射器 2 座）
  tone:{side:'J',L:189.1,hull:{hb:9.3,hd:9.7,ht:7.2,sheer:3,dr:6.2,rake:6},parts:[
    ['tur',0.13,'c8j',0],['tur',0.19,'c8j',2.4],['tur',0.255,'c8j',2.4,1],['tur',0.31,'c8j',0,1],
    ['box',0.38,11,4,15,0],['box',0.375,9,4,9,4],['box',0.37,7,4,6,8],['box',0.37,8,1.8,5,12,1],['mast',0.41,18,4,1],
    ['box',0.49,9,3.5,22,0],['fun',0.48,2.4,9,3.5,0.3,2],['aa',0.45,-5.5,3.5],['aa',0.45,5.5,3.5],['mast',0.57,14,3.5,1],
    ['cat',0.66,-4.5],['cat',0.66,4.5],['box',0.8,3,1.5,30,0]]},
  // 長良級輕巡洋艦（5500 噸級）：14 cm 單裝砲 7 門、三支煙囪、三腳前桅，艦體細長
  nagara:{side:'J',L:162.2,hull:{hb:7,hd:7.3,ht:6.5,sheer:3.5,dr:4.8,rake:5},parts:[
    ['tur',0.1,'j14',0],['tur',0.17,'j14',1.6],['tur',0.27,'j14',0,0,-4.6],['tur',0.27,'j14',0,0,4.6],
    ['box',0.23,7.5,3.5,10,0],['box',0.225,6,3.5,6,3.5],['box',0.22,6.4,1.6,4.5,7,1],['mast',0.265,20,3,1],
    ['box',0.47,6.5,2.5,32,0],['fun',0.4,1.5,10,2.5,0.12,1.3],['fun',0.47,1.5,9,2.5,0.12,1.3],['fun',0.54,1.5,9,2.5,0.12,1.3],
    ['tt',0.6,2,-3.5],['tt',0.6,2,3.5],['tur',0.66,'j14',0,1],['mast',0.71,13,0],['tur',0.79,'j14',1.6,1],['tur',0.87,'j14',0,1]]},
  // 陽炎級驅逐艦：前 1 座、後 2 座 12.7 cm 連裝砲塔，兩支煙囪，四聯裝魚雷發射管 2 座
  kagero:{side:'J',L:118.5,hull:{hb:5.3,hd:5.5,ht:5.6,sheer:2.5,dr:3.8,rake:4},parts:[
    ['tur',0.14,'d5j',0],['box',0.24,6,3,8,0],['box',0.235,5,2.8,4.5,3],['box',0.23,5.4,1.4,3,5.8,1],['mast',0.28,12,3,1],
    ['fun',0.37,1.3,6,1,0.15,1.5],['box',0.45,4,1,18,0],['tt',0.44,4,0],['fun',0.51,1.15,5.5,1,0.15,1.4],['mast',0.56,8,1],['tt',0.63,4,0],
    ['box',0.76,4.5,2,6,0],['tur',0.77,'d5j',2],['tur',0.86,'d5j',0]]},
  // 新奧爾良級重巡洋艦：8 吋三聯裝砲塔前 2、後 1，塔式艦橋、兩支煙囪，中段彈射器與機庫
  neworleans:{side:'U',L:179.2,hull:{hb:9.2,hd:9.6,ht:7.5,sheer:2,dr:6.8,rake:4},parts:[
    ['tur',0.17,'c8u',0],['tur',0.245,'c8u',2.6],
    ['box',0.33,11,4,16,0],['box',0.325,9,4,10,4],['box',0.32,7,3.5,7,8],['box',0.32,7.5,1.8,5,11.5,1],['mast',0.36,22,4,1],
    ['box',0.47,10,3.5,30,0],['fun',0.44,1.9,9,3.5,0.05,1.4],['fun',0.51,1.9,9,3.5,0.05,1.4],
    ['cat',0.55,-5],['cat',0.55,5],['box',0.6,11,4.5,14,0],['mast',0.64,15,4.5],['tur',0.77,'c8u',0,1],
    ['aa',0.38,-6.5,3.5],['aa',0.38,6.5,3.5],['aa',0.45,-6.5,3.5],['aa',0.45,6.5,3.5]]},
  // 亞特蘭大級防空巡洋艦：5 吋連裝砲塔 8 座（前 3、後 3 階梯狀，後方兩舷各 1）
  atlanta:{side:'U',L:165,hull:{hb:7.9,hd:8.2,ht:7,sheer:2,dr:6,rake:4},parts:[
    ['tur',0.1,'u5t',0],['tur',0.155,'u5t',2.4],['tur',0.21,'u5t',4.8],
    ['box',0.29,9,4,12,0],['box',0.285,7,4,8,4],['box',0.28,6.5,1.6,5,8,1],['mast',0.32,15,4],
    ['box',0.48,8,3,30,0],['fun',0.43,1.6,8,3,0.04,1.4],['fun',0.53,1.6,8,3,0.04,1.4],['tt',0.49,4,-5.5],['tt',0.49,4,5.5],
    ['box',0.65,8,3.5,14,0],['mast',0.6,10,3],['tur',0.67,'u5t',2.4,Math.PI/2,-5.6],['tur',0.67,'u5t',2.4,-Math.PI/2,5.6],
    ['tur',0.73,'u5t',4.8,1],['tur',0.79,'u5t',2.4,1],['tur',0.85,'u5t',0,1]]},
  // 西姆斯級驅逐艦：5 吋單裝砲 4 座（前 2、後 2）、一支煙囪、四聯裝魚雷發射管
  sims:{side:'U',L:106.2,hull:{hb:5.4,hd:5.6,ht:5.6,sheer:2,dr:3.9,rake:3},parts:[
    ['tur',0.13,'u5s',0],['tur',0.2,'u5s',1.8],['box',0.29,6,3,8,0],['box',0.285,5,2.8,4.5,3],['box',0.28,5.2,1.3,3,5.8,1],['mast',0.32,12,3],
    ['fun',0.43,1.4,6.5,1.2,0.08,1.6],['box',0.44,4.5,1.2,12,0],['tt',0.56,4,0],
    ['box',0.69,5,2.2,11,0],['tur',0.7,'u5s',2.2,1],['aa',0.64,0,2.2],['tur',0.85,'u5s',0,1]]},
};
for(const k of Object.keys(MW_ESCMOD))MW_SHIPMOD[k]=()=>mwmWarship(MW_ESCMOD[k]);
function mwmShip(cls){return MW_SHIPMOD[cls]?MW_SHIPMOD[cls]():null;}

/* ---------- 飛機 ----------
   fus：[距機首比例, 寬, 高, 中心高]；wing：翼根弦長 cr、翼尖弦長 ct、前緣後掠 sw（m）、位置 z（距機首比例）、y、上反角 dih、翼尖形狀 tip（'round'|'ellip'|'square'） */
function mwmWingGeo(span,cr,ct,sw,dih,tip,thick,mirror,cols){
  const hs=span/2,N=14,rings=[];const X=[0,0.04,0.15,0.35,0.6,0.85,1];
  for(let i=0;i<=N;i++){
    const s=i/N;let c,le;
    if(tip==='ellip'){c=Math.max(0.05,cr*Math.sqrt(Math.max(0,1-s*s)));le=sw*s+(cr-c)*0.25;}
    else if(tip==='square'){c=cr+(ct-cr)*s;le=sw*s;}
    else{const k=0.86;c=s<k?cr+(ct-cr)*s/k:ct*Math.sqrt(Math.max(0.02,1-Math.pow((s-k)/(1-k),2)));le=sw*s+(s<k?0:(ct-c)*0.3);}
    const x=hs*s,y=Math.tan(dih)*x,th=c*thick*(1-0.45*s),r=[];
    for(const u of X)r.push([x,y+th*Math.sin(Math.PI*Math.sqrt(u))*0.55,le+u*c]);
    for(let j=X.length-2;j>0;j--){const u=X[j];r.push([x,y-th*Math.sin(Math.PI*Math.sqrt(u))*0.3,le+u*c]);}
    rings.push(mirror?r.map(p=>[-p[0],p[1],p[2]]):r);
  }
  const nt=X.length;return mwmLoft(rings,{closed:true,cap1:true,flip:!!mirror,col:cols&&(j=>j<nt?cols[0]:cols[1])});
}
function mwmFin(pts,thick){   // 垂直尾翼：側視輪廓（z,y）擠出
  const sh=new THREE.Shape();pts.forEach(([z,y],i)=>i?sh.lineTo(z,y):sh.moveTo(z,y));
  const g=new THREE.ExtrudeGeometry(sh,{depth:thick,bevelEnabled:false,curveSegments:6});g.translate(0,0,-thick/2);g.rotateY(-Math.PI/2);return g;
}
function mwmFus(len,prof,seg,cols){
  const rings=[];
  for(const [f,w,h,yc] of prof){const z=-len/2+f*len,r=[];for(let j=0;j<seg;j++){const a=j/seg*Math.PI*2;r.push([Math.cos(a)*w/2,yc+Math.sin(a)*h/2,z]);}rings.push(r);}
  return mwmLoft(rings,{closed:true,cap0:true,cap1:true,flip:true,col:cols&&(j=>Math.sin(j/seg*Math.PI*2)>-0.25?cols[0]:cols[1])});
}
function mwmCanopy(len,z0,z1,y,w,h){
  const N=10,rings=[];
  for(let i=0;i<=N;i++){const f=i/N,z=-len/2+(z0+(z1-z0)*f)*len,k=Math.sin(Math.PI*Math.min(1,f*1.6+0.0))*(f>0.8?1-(f-0.8)/0.2*0.6:1),r=[];
    for(let j=0;j<=6;j++){const a=Math.PI*j/6;r.push([Math.cos(a)*w/2*Math.max(0.2,k),y+Math.sin(a)*h*Math.max(0.15,k),z]);}rings.push(r);}
  return mwmLoft(rings,{flip:true});
}
function mwmInsignia(kind,r){
  const g=new THREE.Group();
  if(kind==='jp'){mwmMesh(new THREE.CircleGeometry(r,24),mwmMat('hino',{color:0xb8202a,roughness:.6}),g);}
  else{
    mwmMesh(new THREE.CircleGeometry(r,24),mwmMat('usBlue',{color:0x1d2f5e,roughness:.6}),g);
    const sh=new THREE.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,rr=i%2?r*0.38:r;const p=[Math.cos(a)*rr,Math.sin(a)*rr];i?sh.lineTo(...p):sh.moveTo(...p);}
    mwmMesh(new THREE.ShapeGeometry(sh),mwmMat('usWhite',{color:0xf2f2ee,roughness:.6}),g,0,0,0.01);
  }
  return g;
}
function mwmProp(r,n,spinner,parent,z,y){
  const g=new THREE.Group(),m=mwmMat('prop',{color:0x2a2a2a,metalness:.3});
  for(let i=0;i<n;i++){const b=mwmBox(0.2,r,0.05,m,g,0,0,0);b.geometry.translate(0,r/2,0);b.rotation.z=i*Math.PI*2/n;}
  if(spinner){const s=mwmMesh(new THREE.ConeGeometry(0.22,0.5,10),m,g);s.rotation.x=-Math.PI/2;s.position.z=-0.25;}
  const disc=mwmMesh(new THREE.CircleGeometry(r,24),new THREE.MeshBasicMaterial({color:0x222222,transparent:true,opacity:0.18,depthWrite:false,side:THREE.DoubleSide}),g);disc.visible=false;
  g.position.set(0,y,z);g.userData.disc=disc;parent.add(g);return g;
}

const MW_PLANEMOD={
  A6M2:{len:9.06,span:12.0,col:0xb3b39a,colB:0xb3b39a,cowl:0x1e1e1e,ins:'jp',blades:3,spinner:true,
    fus:[[0,0.9,0.9,0],[0.04,1.15,1.15,0],[0.14,1.18,1.25,0.02],[0.3,1.1,1.35,0.05],[0.55,0.9,1.15,0.08],[0.8,0.5,0.75,0.12],[1,0.12,0.25,0.15]],cowlF:0.15,
    wing:{cr:2.6,ct:1.2,sw:0.35,z:0.28,y:-0.38,dih:0.105,tip:'round',th:0.14},
    tail:{hs:4.8,hcr:1.45,hct:0.7,hz:0.88,hy:0.08,fin:[[0,0],[0.9,0],[1.25,0.6],[1.3,1.25],[1.05,1.55],[0.55,1.3],[0.05,0.25]],fz:0.85,fy:0.3},
    can:[0.3,0.6,0.5,0.7,0.42]},
  D3A1:{len:10.2,span:14.37,col:0xb7b8aa,colB:0xb7b8aa,cowl:0x1e1e1e,ins:'jp',blades:3,spinner:true,
    fus:[[0,0.95,0.95,0],[0.04,1.25,1.25,0],[0.13,1.25,1.3,0],[0.3,1.15,1.45,0.05],[0.6,0.9,1.15,0.1],[0.85,0.45,0.75,0.16],[1,0.12,0.3,0.2]],cowlF:0.13,
    wing:{cr:2.9,ct:1,sw:0.3,z:0.27,y:-0.42,dih:0.11,tip:'ellip',th:0.15},
    tail:{hs:4.9,hcr:1.5,hct:0.6,hz:0.88,hy:0.12,fin:[[0,0],[1,0],[1.45,0.6],[1.4,1.4],[1.05,1.75],[0.55,1.4],[-1.4,0.35]],fz:0.85,fy:0.3},
    can:[0.28,0.66,0.55,0.75,0.42],spats:true},
  B5N2:{len:10.3,span:15.52,col:0x3f4c33,colB:0xa9aaa0,cowl:0x1e1e1e,ins:'jp',blades:3,spinner:true,
    fus:[[0,0.95,0.95,0],[0.04,1.25,1.25,0],[0.12,1.25,1.3,0],[0.3,1.2,1.45,0.05],[0.62,0.95,1.2,0.1],[0.86,0.45,0.75,0.16],[1,0.12,0.3,0.2]],cowlF:0.12,
    wing:{cr:3.2,ct:1.3,sw:0.45,z:0.26,y:-0.45,dih:0.12,tip:'round',th:0.15},
    tail:{hs:5.2,hcr:1.55,hct:0.75,hz:0.88,hy:0.12,fin:[[0,0],[1.1,0],[1.5,0.7],[1.45,1.6],[1.05,1.95],[0.5,1.55],[-0.4,0.3]],fz:0.85,fy:0.3},
    can:[0.24,0.76,0.55,0.75,0.42]},
  F4F4:{len:8.76,span:11.58,col:0x6d8094,colB:0xc8ccce,cowl:0x6d8094,ins:'us',blades:3,spinner:false,
    fus:[[0,1.15,1.15,0],[0.05,1.3,1.35,0],[0.18,1.32,1.55,-0.05],[0.4,1.15,1.5,0],[0.65,0.8,1.15,0.1],[0.88,0.4,0.65,0.18],[1,0.12,0.3,0.2]],cowlF:0.14,
    wing:{cr:2.3,ct:1.25,sw:0.35,z:0.3,y:-0.05,dih:0.04,tip:'square',th:0.15},
    tail:{hs:4.1,hcr:1.3,hct:0.75,hz:0.88,hy:0.2,fin:[[0,0],[1,0],[1.25,0.6],[1.15,1.45],[0.8,1.6],[0.35,1.35],[0,0.3]],fz:0.86,fy:0.3},
    can:[0.34,0.58,0.58,0.72,0.42]},
  SBD3:{len:10.09,span:12.66,col:0x6d8094,colB:0xc8ccce,cowl:0x6d8094,ins:'us',blades:3,spinner:false,
    fus:[[0,1.05,1.05,0],[0.05,1.25,1.3,0],[0.16,1.25,1.4,0],[0.35,1.15,1.45,0.05],[0.62,0.9,1.15,0.1],[0.86,0.45,0.75,0.16],[1,0.12,0.3,0.2]],cowlF:0.13,
    wing:{cr:3.1,ct:1.2,sw:0.6,z:0.3,y:-0.45,dih:0.1,tip:'round',th:0.14},
    tail:{hs:4.4,hcr:1.4,hct:0.7,hz:0.88,hy:0.15,fin:[[0,0],[1.05,0],[1.3,0.6],[1.25,1.45],[0.9,1.65],[0.4,1.35],[-0.5,0.25]],fz:0.85,fy:0.3},
    can:[0.3,0.64,0.55,0.75,0.42]},
  TBD1:{len:10.67,span:15.24,col:0x6d8094,colB:0xc8ccce,cowl:0x6d8094,ins:'us',blades:3,spinner:false,
    fus:[[0,1.05,1.05,0],[0.05,1.3,1.3,0],[0.15,1.3,1.4,0],[0.35,1.25,1.5,0.05],[0.65,0.95,1.2,0.12],[0.88,0.45,0.75,0.18],[1,0.12,0.3,0.22]],cowlF:0.12,
    wing:{cr:3.4,ct:1.3,sw:0.6,z:0.27,y:-0.48,dih:0.09,tip:'round',th:0.15},
    tail:{hs:5.1,hcr:1.5,hct:0.8,hz:0.88,hy:0.15,fin:[[0,0],[1.1,0],[1.45,0.7],[1.4,1.65],[1.0,1.95],[0.45,1.6],[-0.6,0.3]],fz:0.85,fy:0.3},
    can:[0.22,0.82,0.58,0.75,0.42]},
};
function mwmPlane(type){
  const D=MW_PLANEMOD[type];if(!D)return null;
  const G=new THREE.Group(),L=D.len;
  const vc=mwmMat('plvc',{vertexColors:true,roughness:.6,side:THREE.DoubleSide}),cowl=mwmMat('cowl_'+type,{color:D.cowl,roughness:.5,metalness:.2,side:THREE.DoubleSide});
  const cols=[new THREE.Color(D.col).convertSRGBToLinear(),new THREE.Color(D.colB).convertSRGBToLinear()],top=vc,bot=mwmMat('plb_'+type,{color:D.colB,roughness:.6});
  // 機身＋引擎罩
  mwmMesh(mwmFus(L,D.fus.filter(p=>p[0]>=D.cowlF-0.001),12,cols),vc,G);
  mwmMesh(mwmFus(L,D.fus.filter(p=>p[0]<=D.cowlF+0.001),12),cowl,G);
  const ring=mwmMesh(new THREE.RingGeometry(0.15,D.fus[0][1]/2*0.9,14),mwmMat('dark',{color:0x1d2124}),G,0,0,-L/2-0.01);ring.rotation.y=Math.PI;
  // 主翼（上面機體色、下面淺色）
  const W=D.wing,wz=-L/2+W.z*L;
  for(const m of[false,true])mwmMesh(mwmWingGeo(D.span,W.cr,W.ct,W.sw,W.dih,W.tip,W.th,m,cols),vc,G,0,W.y,wz);
  // 尾翼
  const T=D.tail,tz=-L/2+T.hz*L;
  for(const m of[false,true])mwmMesh(mwmWingGeo(T.hs,T.hcr,T.hct,0.25,0,'round',0.1,m,cols),vc,G,0,T.hy,tz);
  mwmMesh(mwmFin(T.fin,0.14),mwmMat('pl_'+type,{color:D.col,roughness:.6}),G,0,T.fy,-L/2+T.fz*L);
  // 座艙罩（長溫室式）
  const C=D.can,glass=mwmMat('glass',{color:0xc8dbe8,roughness:.1,metalness:0,transparent:true,opacity:.9,emissive:0x4a5c6c});
  mwmMesh(mwmCanopy(L,C[0],C[1],C[2],C[3],C[4]),glass,G);
  // 固定式起落架（九九艦爆的整流罩）
  if(D.spats)for(const s of[-1,1]){const sp=mwmMesh(new THREE.SphereGeometry(0.35,10,8),bot,G,s*1.75,W.y-0.9,wz+0.8);sp.scale.set(0.8,1.3,2.2);
    const st=mwmBox(0.18,0.8,0.5,bot,G,s*1.75,W.y-0.45,wz+0.7);}
  // 螺旋槳
  G.userData.prop=mwmProp(D.span>14?1.6:1.5,D.blades,D.spinner,G,-L/2-0.08,0);
  // 國籍標誌：日方主翼上下＋機身；美方左上、右下主翼＋機身（1942 年 5 月起星徽無紅心）
  const hs=D.span/2,ix=hs*0.68,iy=W.y+Math.tan(W.dih)*ix,ir=D.ins==='jp'?0.6:0.65,ic=wz+W.cr*0.45;
  const put=(x,y,z,rx,ry)=>{const i=mwmInsignia(D.ins,ir);i.position.set(x,y,z);i.rotation.set(rx,ry,0);G.add(i);return i;};
  const upY=W.th*W.cr*0.45+0.03;
  if(D.ins==='jp'){put(ix,iy+upY,ic,-Math.PI/2,0).rotation.z=0;put(-ix,iy+upY,ic,-Math.PI/2,0);put(ix,iy-0.12,ic,Math.PI/2,0);put(-ix,iy-0.12,ic,Math.PI/2,0);}
  else{put(-ix,iy+upY,ic,-Math.PI/2,0);put(ix,iy-0.12,ic,Math.PI/2,0);}
  const fz=-L/2+0.68*L,fw=0.43;for(const s of[-1,1]){const i=put(s*fw,0.1,fz,0,s*Math.PI/2);i.scale.setScalar(0.75);}
  return G;
}
