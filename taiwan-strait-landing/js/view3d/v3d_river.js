'use strict';
/* ---------- 3D 地圖：河流與湖泊（2026-12-13）----------
   資料同 2D（render.js 的 RIVERS、TRIBS；js/data/outer.js 的 OUTER_RIVERS、OUTER_LAKES），寬度也同 2D（河口粗、上游細，支流較細，長江最粗）。
   做法：河道用同一條平滑曲線（rvSample）取樣，做成沿地形起伏、貼在地面的帶狀網格；底下一層較寬的淺色河岸（2D .rvb）。
   湖泊是貼地的平面多邊形加一圈湖岸線。所有河流合成 2 個網格（河岸、河水），一次繪製。
   河名：固定螢幕大小的看板（藍色斜體、白邊，同 2D .rvl），「顯示河名」開著、鏡頭沒拉太遠（同 2D：#map.zlo 時隱藏）才顯示，被山擋住就不畫。 */
const V3RV={bank:null,water:null,lakes:[],labels:[],sig:''};
const V3RV_COL={water:0x5b9cc4,bank:0xe9efe0,lake:0xa9cfe6,edge:0x9fd0e8,deep:0x3f82b0}; // 河面：岸邊淺、河心深的漸層
function v3RVFree(){
  for(const m of [V3RV.bank,V3RV.water,...V3RV.lakes]){if(!m)continue;V3.scene.remove(m);m.geometry.dispose();m.material.dispose();}
  for(const it of V3RV.labels){V3.scene.remove(it.sp);it.sp.material.dispose();}
  V3RV.bank=V3RV.water=null;V3RV.lakes=[];V3RV.labels=[];V3RV.sig='';
}
// 河口延伸到海裡（2026-12-16）：資料的第 0 點停在海岸線以內，帶狀河面會在陸地上「切斷」；順著出海方向補幾個點，直到進入海面，
//  之後由 v3RVStrip 在海面那段把河面漸漸變透明、河口稍微展寬（喇叭形），像河水流進海裡。v3RVMouth.k＝補了幾個點（河名標籤位置要跟著往後移）。
function v3RVMouth(pts,w0){
  v3RVMouth.k=0;if(pts.length<2)return pts;
  const [x0,z0]=pts[0],[x1,z1]=pts[1];let dx=x0-x1,dz=z0-z1;const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;
  const step=Math.max(.5,w0*.7),ext=[];let x=x0,z=z0,sea=0;
  for(let i=0;i<24&&sea<3;i++){x+=dx*step;z+=dz*step;ext.push([x,z]);if(v3Height(x,z)<=.02)sea++;}
  if(sea<1)return pts; // 一直走不到海（內陸河）：不延伸
  v3RVMouth.k=ext.length;return ext.reverse().concat(pts);
}
function v3RVList(){ // → [{n,pts:[[x,z]...]（世界座標，第 0 點＝河口／匯流點）,w0,w1,lb（標籤位置的點序號，null＝不標）}]
  const W=([lo,la])=>v3LL(lo,la),out=[],trunk={},sc=Math.max(.8,SC)*V3K;
  for(const [n,P] of RIVERS){const pts=P.map(W);trunk[n]=pts;out.push({n,pts:v3RVMouth(pts,2.8*sc),w0:2.8*sc,w1:.7*sc,lb:Math.min(pts.length-1,2)+(v3RVMouth.k||0),mouth:true});}
  for(const [p,n,P] of TRIBS){const pts=P.map(W);if(trunk[p])joinTrunk(pts,[trunk[p]],R*6*V3K);out.push({n,pts,w0:1.5*sc,w1:.5*sc,lb:Math.min(pts.length-1,2)});}
  if(typeof OUTER_RIVERS!=='undefined'){
    const land=([lo,la])=>{const [c,r]=llToRC(lo,la);return cellLand(c,r);},ORV=[];
    for(const [n,P,sea] of OUTER_RIVERS){let i=0;if(sea)while(i<P.length-2&&!land(P[i]))i++; /* 開頭落在海上的點去掉，只留最後一個當河口（同 2D outerRiverPts） */
      ORV.push([n,P.slice(Math.max(0,i-1)).map(W)]);}
    for(const [n,pts] of ORV)if(n==='漢江'&&pts.length>1)joinTrunk(pts,ORV.filter(r=>r[0]==='長江').map(r=>r[1]),R*8*V3K); // 漢江在武漢匯入長江
    for(const [n,pts] of ORV){if(pts.length<2)continue;out.push({n,pts,w0:(n==='長江'?3.6:2)*sc,w1:.6*sc,lb:pts.length>6&&n!=='贛江'&&n!=='卡加延河'?Math.floor(pts.length/3):null});}
  }
  return out;
}
// 河道線段（供「別蓋在河上」判斷）：[x0,z0,x1,z1,半寬]；依 V3.exag／SC 快取
const V3RS={sig:'',segs:null};
function v3RVSegs(){
  const sig=V3.exag+'|'+SC;if(V3RS.segs&&V3RS.sig===sig)return V3RS.segs;
  const segs=[];if(typeof RIVERS!=='undefined')for(const rv of v3RVList()){const P=rv.pts;let L=0;for(let i=0;i<P.length-1;i++)L=Math.max(L,Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]));
    const S=rvSample(P,Math.max(1,Math.min(24,Math.ceil(L/.8)))),N=S.length;
    for(let i=0;i<N-1;i++)segs.push([S[i][0],S[i][1],S[i+1][0],S[i+1][1],(rv.w1+(rv.w0-rv.w1)*(1-i/(N-1)))/2]);}
  V3RS.sig=sig;return V3RS.segs=segs;
}
function v3OnRiver(x,z,pad){ // 這一點是否在河面（含 pad 的緩衝）上
  for(const [ax,az,bx,bz,hw] of v3RVSegs()){const r=hw+pad;if(x<Math.min(ax,bx)-r||x>Math.max(ax,bx)+r||z<Math.min(az,bz)-r||z>Math.max(az,bz)+r)continue;
    const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz,t=L?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/L)):0;if(Math.hypot(x-(ax+dx*t),z-(az+dz*t))<=r)return true;}
  return false;
}
function v3RVStrip(rv,extra,pos,idx,grad,alp){ // 一條河的帶狀網格（寬度＋extra），頂點加進 pos／idx；alp＝每個頂點的透明度（海面那段漸隱）
  const P=rv.pts,n0=P.length;let L=0;for(let i=0;i<n0-1;i++)L=Math.max(L,Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]));
  const S=rvSample(P,Math.max(1,Math.min(24,Math.ceil(L/.8)))),N=S.length;if(N<2)return;
  const base=pos.length/(3);
  let sh=0;if(rv.mouth){while(sh<N-1&&v3Height(S[sh][0],S[sh][1])<=.02)sh++;} // sh＝第一個在陸地上的取樣點（海岸線）；之前的都在海面上
  for(let i=0;i<N;i++){const a=S[Math.max(0,i-1)],b=S[Math.min(N-1,i+1)];let tx=b[0]-a[0],tz=b[1]-a[1];const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;
    const fl=rv.mouth&&sh>0?1+.9*Math.max(0,1-i/(sh+5)):1, // 河口喇叭形：海岸線外與內側一小段稍微變寬
      w=(rv.w1+(rv.w0-rv.w1)*(1-i/(N-1))+extra)/2*fl,nx=-tz*w,nz=tx*w,[x,z]=S[i];
    const al=rv.mouth&&sh>0&&i<sh?Math.max(0,i/sh)**1.3:1; // 海面那段由岸邊往外漸漸透明（最外端 0）
    const y=Math.max(v3Height(x,z),v3Height(x+nx,z+nz),v3Height(x-nx,z-nz))+.06;
    if(grad){pos.push(x+nx,y,z+nz,x,y+.02,z,x-nx,y,z-nz);alp.push(al,al,al);if(i<N-1){const k=base+i*3;idx.push(k,k+1,k+3,k+1,k+4,k+3,k+1,k+2,k+4,k+2,k+5,k+4);}} // 三排頂點：左岸、河心、右岸（顏色由岸邊淺到河心深）
    else{pos.push(x+nx,y,z+nz,x-nx,y,z-nz);alp.push(al,al);if(i<N-1){const k=base+i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}}
}
function v3RVMesh(list,extra,col,op,ro,grad){
  const T=V3.T,pos=[],idx=[],alp=[];for(const rv of list)v3RVStrip(rv,extra,pos,idx,grad,alp);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const e=new T.Color(V3RV_COL.edge),c=new T.Color(V3RV_COL.deep),cs=[];
  if(grad){for(let i=0;i<pos.length/9;i++){const a=alp[i*3];cs.push(e.r,e.g,e.b,a,c.r,c.g,c.b,a,e.r,e.g,e.b,a);}}
  else for(let i=0;i<alp.length;i++)cs.push(1,1,1,alp[i]);
  g.setAttribute('color',new T.Float32BufferAttribute(cs,4)); // RGBA：A＝海面河口漸隱
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:grad?0xffffff:col,vertexColors:true,transparent:true,opacity:op,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  m.renderOrder=ro;m.frustumCulled=false;V3.scene.add(m);return m;
}
function v3RVLabel(n,x,z){
  const fs=8.5,el=document.createElementNS('http://www.w3.org/2000/svg','text'),m0=v3OMeasurer();
  el.setAttribute('x','0');el.setAttribute('y','0');el.setAttribute('text-anchor','middle');el.setAttribute('font-size',fs);el.setAttribute('font-style','italic');el.setAttribute('font-weight','700');
  el.setAttribute('fill','#2f6f98');el.setAttribute('stroke','#fff');el.setAttribute('stroke-width','2.4');el.setAttribute('paint-order','stroke');el.setAttribute('stroke-linejoin','round');el.textContent=n;
  m0.appendChild(el);const e=v3OTexFor(el,{strip:false});m0.removeChild(el);if(e.dead)return;
  const T=V3.T,sp=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false,opacity:0}));sp.renderOrder=3;sp.visible=false;
  sp.position.set(x,v3Height(x,z)+.3,z);V3.scene.add(sp);const it={sp,e};V3RV.labels.push(it);
  e.ready(()=>{if(!V3RV.labels.includes(it))return;sp.material.map=e.tex;sp.material.needsUpdate=true;sp.center.set((0-e.bx)/e.bw,1-(-fs*.35-e.by)/e.bh);it.ok=true;v3Wake();});
}
function v3RiverSync(){
  if(!V3.ready||typeof RIVERS==='undefined')return;
  const sig=V3.exag+'|'+SC;if(sig===V3RV.sig)return;v3RVFree();V3RV.sig=sig;
  const T=V3.T,list=v3RVList();
  V3RV.bank=v3RVMesh(list,1.8*Math.max(.8,SC)*V3K,V3RV_COL.bank,.55,1);
  V3RV.water=v3RVMesh(list,0,V3RV_COL.water,.95,2,true);
  if(typeof OUTER_LAKES!=='undefined')for(const [n,L] of OUTER_LAKES){
    const pp=L.map(([lo,la])=>v3LL(lo,la));if(pp.length<3)continue;
    const cx=pp.reduce((a,q)=>a+q[0],0)/pp.length,cz=pp.reduce((a,q)=>a+q[1],0)/pp.length,y=Math.max(v3Height(cx,cz),...pp.filter((q,i)=>i%4===0).map(q=>v3Height(q[0],q[1])))+.06;
    const sh=new T.Shape(pp.map(q=>new T.Vector2(q[0],-q[1]))),g=new T.ShapeGeometry(sh);g.rotateX(-Math.PI/2);g.translate(0,y,0); /* Shape 在 XY 平面：轉到地面後 (x,y)→(x,-y)，所以先用 -z */
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color:V3RV_COL.lake,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));m.renderOrder=1;V3.scene.add(m);V3RV.lakes.push(m);
    const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(pp.concat([pp[0]]).flatMap(q=>[q[0],y+.01,q[1]]),3));
    const ln=new T.Line(lg,new T.LineBasicMaterial({color:V3RV_COL.water,transparent:true,opacity:.9}));ln.renderOrder=2;V3.scene.add(ln);V3RV.lakes.push(ln);
    if(n&&pp.length>8)v3RVLabel(n,cx,cz);
  }
  for(const rv of list)if(rv.lb!=null){const p=rv.pts[rv.lb];v3RVLabel(rv.n,p[0],p[1]);}
  v3Wake();
}
function v3RVFrame(){ // 河名：「顯示河名」開著、鏡頭沒拉太遠才顯示（同 2D）；固定螢幕大小；被山擋住就不畫
  if(!V3RV.labels.length)return;const on=document.body.classList.contains('rvl-on')&&!V3U.zlo,q=v3UScale()*V3U.m*(V3O.K*V3F.S/V3U.px);
  for(const it of V3RV.labels){const sp=it.sp;sp.visible=on&&!!it.ok;if(!sp.visible)continue;const p=sp.position;sp.scale.set(it.e.bw*q,it.e.bh*q,1);sp.material.opacity=v3Occ(p.x,p.y+.2,p.z)?0:1;}
}
