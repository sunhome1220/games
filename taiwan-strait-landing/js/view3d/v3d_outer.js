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
