'use strict';
/* ---------- 3D 地圖：地形（只建一次）----------
   世界座標：x＝center(c,r)[0]×V3K、z＝center(c,r)[1]×V3K（單位＝1 km），y＝高度（km）。與 2D 的格子位置完全一致。 */
const V3K=KM_HEX/HPX;
const V3T={hv:null,land:null,mesh:null,grid:null,flat:null,bounds:null};
// 格子（含小數）→ 世界座標；用的是 rcToLL 的反運算（不取整數），所以和格子中心同一套線性公式
const v3LL=(lon,lat)=>{const u=GEO.c0+(lon-GEO.lon0)/GEO.dlon,rf=GEO.r0+(GEO.lat0-lat)/GEO.dlat;return [KS*(OW/FG*u+OX0)*V3K,KS*(1.5*OR/FG*rf+OY0)*V3K];};
const v3W=(c,r)=>{const p=center(c,r);return [p[0]*V3K,p[1]*V3K];};
function v3HexAt(wx,wz){ // 世界座標 → 格子 key（不在 TER 內回傳 null）
  const x=wx/V3K,y=wz/V3K,r=Math.round((y/KS-OY0)/(1.5*OR/FG)),c=Math.round((x/KS-OX0)/(OW/FG)-.5*(r&1));
  let best=null,bd=1e18;
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const a=c+dc,b=r+dr,p=center(a,b),d=(p[0]-x)*(p[0]-x)+(p[1]-y)*(p[1]-y);if(d<bd){bd=d;best=K(a,b);}}
  return TER[best]?best:null;
}
function v3Bounds(){ // 遊戲格中心的範圍（世界座標，km）
  if(V3T.bounds)return V3T.bounds;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(const k in TER){const h=TER[k],p=v3W(h.c,h.r);if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<z0)z0=p[1];if(p[1]>z1)z1=p[1];}
  return V3T.bounds={x0,x1,z0,z1};
}
function v3Inpoly(x,y,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
const v3Y=(i)=>V3T.land[i]?0.4+V3T.hv[i]*V3.exag:-3; // 陸地略高於海面；海側頂點下沉，海岸才有斷面
function v3Height(wx,wz){ // 地表高度（km，海＝0），棋子與格線用
  const x=wx/V3K/KS,y=wz/V3K/KS,u=(x/(OW/FG)-OX0/(OW/FG)),rf=(y-OY0)/(1.5*OR/FG);
  const lon=GEO.lon0+(u-GEO.c0)*GEO.dlon,lat=GEO.lat0-(rf-GEO.r0)*GEO.dlat;
  const fi=(lon-DEM.lon0)/DEM.d,fj=(DEM.lat1-lat)/DEM.d,i=Math.floor(fi),j=Math.floor(fj);
  if(!V3T.hv||i<0||j<0||i>=DEM.w-1||j>=DEM.h-1)return 0;
  const tx=fi-i,ty=fj-j,g=(a,b)=>{const q=(j+b)*DEM.w+i+a;return V3T.land[q]?0.4+V3T.hv[q]*V3.exag:0.4;};
  const hh=(g(0,0)*(1-tx)+g(1,0)*tx)*(1-ty)+(g(0,1)*(1-tx)+g(1,1)*tx)*ty;
  return Math.max(0,hh);
}
function v3BuildTerrain(){ // 台澎 DEM 網格＋大陸／金門／琉球平面陸塊＋海面
  const T=V3.T,W=DEM.w,H=DEM.h,raw=Uint8Array.from(atob(DEM.b),ch=>ch.charCodeAt(0));
  const polys=[GEO_TW].concat(GEO_PH);V3T.hv=new Float32Array(W*H);V3T.land=new Uint8Array(W*H);
  const col=new Float32Array(W*H*3),c=new T.Color();
  for(let r=0;r<H;r++)for(let q=0;q<W;q++){
    const i=r*W+q,lon=DEM.lon0+q*DEM.d,lat=DEM.lat1-r*DEM.d,m=raw[i]*20;
    V3T.hv[i]=m/1000;V3T.land[i]=(m>0||polys.some(p=>v3Inpoly(lon,lat,p)))?1:0;
    if(m<200)c.setRGB(.42,.6,.32);else if(m<1000)c.setRGB(.36+m/5000,.5,.28);else if(m<2500)c.setRGB(.52,.46,.34);else c.setRGB(.9,.9,.92);
    col.set([c.r,c.g,c.b],i*3);
  }
  const pos=new Float32Array(W*H*3);
  for(let r=0;r<H;r++)for(let q=0;q<W;q++){const i=r*W+q,p=v3LL(DEM.lon0+q*DEM.d,DEM.lat1-r*DEM.d);pos[i*3]=p[0];pos[i*3+2]=p[1];}
  V3T.xz=pos.slice();
  const idx=[];
  for(let r=0;r<H-1;r++)for(let q=0;q<W-1;q++){const a=r*W+q,b=a+1,d=a+W,e=d+1;if(V3T.land[a]||V3T.land[b]||V3T.land[d]||V3T.land[e])idx.push(a,d,b,b,d,e);}
  const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  V3T.mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.95}));V3.scene.add(V3T.mesh);v3ApplyHeights();
  // 平面陸塊（沒有高程資料）：經緯度 → 世界座標，Shape 用 (x,-z) 再繞 x 軸轉平
  const flat=(list,color,y)=>{const grp=new T.Group();
    for(const poly of list){const sh=new T.Shape();poly.forEach(([lon,lat],i)=>{const p=v3LL(lon,lat);if(i)sh.lineTo(p[0],-p[1]);else sh.moveTo(p[0],-p[1]);});
      const m=new T.Mesh(new T.ShapeGeometry(sh),new T.MeshStandardMaterial({color,roughness:1}));m.rotation.x=-Math.PI/2;m.position.y=y;grp.add(m);}
    return grp;};
  V3T.flat=new T.Group();V3T.flat.add(flat(GEO_CN,0xc9bf9e,0.6),flat(GEO_KM,0xc9bf9e,0.6),flat(GEO_JP,0xd4cdb0,0.6));V3.scene.add(V3T.flat);
  const bd=v3Bounds(),sea=new T.Mesh(new T.PlaneGeometry(4000,4000),new T.MeshStandardMaterial({color:0x3f7fa8,roughness:.55,metalness:.05}));
  sea.rotation.x=-Math.PI/2;sea.position.set((bd.x0+bd.x1)/2,0,(bd.z0+bd.z1)/2);V3.scene.add(sea);V3T.sea=sea;
  v3BuildGrid();
}
function v3ApplyHeights(){ // 高度誇張倍數改變時只更新頂點高度
  if(!V3T.mesh)return;const g=V3T.mesh.geometry,p=g.attributes.position,n=DEM.w*DEM.h;
  for(let i=0;i<n;i++)p.array[i*3+1]=v3Y(i);
  p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
}
function v3BuildGrid(){ // 所有 TER 格的六角邊合成一個 LineSegments（共用邊只留一條）
  const T=V3.T;if(V3T.grid){V3.scene.remove(V3T.grid);V3T.grid.geometry.dispose();V3T.grid.material.dispose();V3T.grid=null;}
  const seen=new Set(),out=[],rr=R*V3K,q=v=>Math.round(v*20);
  for(const k in TER){const h=TER[k],p=v3W(h.c,h.r),cs=[];
    for(let a=0;a<6;a++){const t=(-90+60*a)*Math.PI/180,x=p[0]+rr*Math.cos(t),z=p[1]+rr*Math.sin(t);cs.push([x,z,v3Height(x,z)+.25]);}
    for(let a=0;a<6;a++){const s=cs[a],e=cs[(a+1)%6],k1=q(s[0])+','+q(s[1]),k2=q(e[0])+','+q(e[1]),key=k1<k2?k1+'|'+k2:k2+'|'+k1;
      if(seen.has(key))continue;seen.add(key);out.push(s[0],s[2],s[1],e[0],e[2],e[1]);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(out,3));
  V3T.grid=new T.LineSegments(g,new T.LineBasicMaterial({color:0x10202a,transparent:true,opacity:.35}));V3T.grid.visible=false;V3.scene.add(V3T.grid);
}
