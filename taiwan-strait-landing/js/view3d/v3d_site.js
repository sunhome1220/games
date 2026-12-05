'use strict';
/* ---------- 3D 地圖：機場跑道、港口碼頭、城市與城鎮房屋（階段 2-3 補）----------
   2D 的格子小圖（render.js tileDetail0：跑道、碼頭與吊車、房屋）是畫在靜態圖層的，3D 沒有。
   做法同 v3d_over.js：用 2D 同一份標記產生貼圖（樣式取自 CSS），再畫成貼在地面的平面（世界座標，跟著地圖遠近縮放，和 2D 一樣），
   被山擋住時自然被地形遮住。只畫機場、港口、城市、城鎮（山地的山峰 3D 有真的地形）。 */
const V3S={items:[],sig:'',geo:null};
function v3SFree(){for(const m of V3S.items){V3.scene.remove(m);if(m.material)m.material.dispose();}V3S.items=[];}
function v3SKind(h){return h.t==='air'?'air':h.t==='port'?'port':h.t==='city'?'city':h.town&&h.t!=='mtn'?'town':null;}
function v3SiteSync(){
  if(!V3.ready||!window.tileDetail0)return;
  const sig=V3.exag+'|'+SC;if(sig===V3S.sig)return;v3SFree();V3S.sig=sig;
  const T=V3.T,s=.6*SC*V3K,m0=v3OMeasurer();if(!V3S.geo)V3S.geo=new T.PlaneGeometry(1,1);
  for(const h of Object.values(TER)){
    const kd=v3SKind(h);if(!kd)continue;
    const svg=tileDetail0(h,0,0);if(!svg)continue;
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
