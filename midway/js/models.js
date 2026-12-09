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

const MW_SHIPMOD={
  hiryu(){
    const L=227.4,G=new THREE.Group(),hull=mwmMat('ijnHull',{color:0x7c8386}),dk=10.6;
    mwmMesh(mwmHull(L,{hb:11.15,hd:11.6,ht:7.2,sheer:2.5,dr:7.8,rake:7}),hull,G);
    // 機庫（兩層，封閉式舷側，開口較少）
    const hw=t=>t<0.13||t>0.93?0:10.4;
    const hg=new THREE.Group();G.add(hg);
    mwmBox(20.8,dk-6.5,L*0.78,hull,hg,0,6.5+(dk-6.5)/2,-L/2+L*0.535);
    const dark=mwmMat('dark',{color:0x1d2124});
    for(let i=0;i<9;i++){const z=-L/2+L*(0.2+i*0.075);for(const s of[-1,1])mwmBox(0.2,1.3,4,dark,hg,s*10.45,8.6,z);}
    // 飛行甲板 216.9 × 27.0，艦首艦尾收窄
    const W=t=>{const a=Math.min(1,(t-0.035)/0.13),b=Math.min(1,(1.0-t)/0.12);return 13.5*(0.4+0.6*Math.sin(Math.max(0,a)*Math.PI/2))*(0.62+0.38*Math.sin(Math.max(0,b)*Math.PI/2));};
    const tex=mwmDeckTex({wood:'#b48d5e',elev:[[0.24,0.48,0.07],[0.5,0.44,0.055],[0.72,0.44,0.055]],wires:[0.62,0.66,0.7,0.78,0.82,0.86,0.89],lines:true,mark:'ヒ'});
    const deck=mwmMesh(mwmDeckGeo(L,0.035,1.0,W,0.7),new THREE.MeshStandardMaterial({map:tex,roughness:.9}),G,0,dk,0);deck.material.userData.side='J';
    // 甲板前後端的支柱
    const pil=mwmMat('ijnHull2',{color:0x6f7679});
    for(const t of[0.06,0.1,0.95,0.985])for(const s of[-1,1])mwmBox(0.6,dk-6.5,0.6,pil,G,s*W(t)*0.6,6.5+(dk-6.5)/2,-L/2+t*L);
    // 艦島：左舷、艦體中央略前
    const isl=new THREE.Group();isl.position.set(-12.6,dk+0.7,-L/2+L*0.42);G.add(isl);
    mwmBox(4.2,3.2,10,hull,isl,0,1.6,0);mwmBox(3.6,2.4,6.5,hull,isl,0,4.4,-0.8);mwmBox(4.4,1.2,4.2,dark,isl,0,5.6,-1.6);
    const mast=mwmCyl(0.18,0.18,11,pil,isl,6);mast.position.set(0,10,1);
    // 兩支下彎煙囪：右舷中央，向外向下
    const fun=mwmMat('funnel',{color:0x3c4043});
    for(const dz of[-4,4]){const f=mwmCyl(1.7,1.7,7.5,fun,G,12);f.rotation.z=Math.PI/2+0.5;f.position.set(13.3,dk-3.2,-L/2+L*0.5+dz);
      const cap=mwmCyl(1.75,1.75,0.6,dark,G,12);cap.rotation.z=f.rotation.z;cap.position.set(15.9,dk-4.9,-L/2+L*0.5+dz);}
    // 12.7 cm 連裝高角砲（左右各 3 座，甲板邊緣的砲座上）
    for(const [t,s] of[[0.2,1],[0.3,1],[0.7,1],[0.22,-1],[0.62,-1],[0.74,-1]]){mwmBox(5,0.5,6,hull,G,s*13.2,dk-2.2,-L/2+t*L);mwmGun(G,s*13.2,dk-2,-L/2+t*L,true,4.2,s>0?-0.3:0.3);}
    // 25 mm 機砲座
    for(const [t,s] of[[0.36,1],[0.58,1],[0.82,1],[0.33,-1],[0.52,-1],[0.85,-1]])mwmBox(3,1.2,3.5,mwmMat('gun',{color:0x5c6164}),G,s*13.6,dk-1.4,-L/2+t*L);
    return G;
  },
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
