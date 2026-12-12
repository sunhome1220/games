'use strict';
/* ---------- 3D 地圖：2D 小圖示直接搬過來（階段 2，PR 2-2）----------
   雷達與設施、水雷與地雷、浪高徽章、颱風中心與文字、潛艦上次發現點、未進場艦隊的名稱標籤，在 2D 都是 renderMap 畫進 #gD 的 SVG 小圖示。
   做法：不重寫條件與畫法——讀 2D 這次重畫留在 #gD 的節點（顯示條件、圖樣、文字與 2D 完全一樣），把節點的 SVG 連同「算出來的樣式」轉成貼圖，
   貼在對應位置做成固定螢幕大小的看板（Sprite）。節點內容沒變就不重做（貼圖依節點內容快取）。
   颱風的暴風圈、路徑、預測線是地面上的圓環與折線，由 v3d_marks.js 的 v3RRSync 畫（這裡的 v3OExtra 提供清單，條件照 wxMapSVG）。 */
const V3O={tex:new Map(),items:[],lines:[],sig:'',meas:null,K:1.1};
const V3O_SEL='.fac,.wxl,.tyeye,.tylab,.mine,.lastk,.lastseen,.gflab,.mport,.btag,.fxt,.ltg,.mcg,.mbg,.vfocus,.fpier';
const V3O_PROPS=['fill','fill-opacity','stroke','stroke-opacity','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','opacity','font-size','font-weight','font-family','paint-order','text-anchor'];
// 旗桿標籤（2026-12-12）：大陸基地、美日基地、外圍地點在 3D 立起來——貼圖底部（錨點）抬高到桿頂，地面一根有色細桿＋一個小圓點。
//  桿高用螢幕固定大小（V3PIN_H 個 SVG 單位，同看板的縮放），鏡頭遠近都一樣高。
const V3PIN_H=20;
function v3PinAdd(it,col){
  const T=V3.T,c=new T.Color(col||'#c0392b'),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0],3));
  const l=new T.Line(g,new T.LineBasicMaterial({color:c,transparent:true,opacity:.9})),y0=it.sp.position.y-.8+.05;l.position.set(it.sp.position.x,y0,it.sp.position.z);l.renderOrder=2;
  const dm=new T.Mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.85,depthWrite:false}));dm.rotation.x=-Math.PI/2;dm.position.copy(l.position);dm.renderOrder=2;
  V3.scene.add(l);V3.scene.add(dm);it.pin={l,dm,y0};
}
function v3PinFrame(it,q){const P=it.pin;if(!P)return;const c=V3.cam,p=P.l.position,e=c.matrixWorldInverse.elements,z=Math.max(1,-(e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14])),h=V3PIN_H*q*z, /* 看板不隨距離縮放（sizeAttenuation:false）：螢幕大小×相機深度＝世界長度 */vis=it.sp.visible&&it.sp.material.opacity>0;it.sp.position.y=P.y0+h;P.l.scale.set(1,h,1);P.dm.scale.set(2.2*q*z,2.2*q*z,1);P.l.visible=P.dm.visible=vis;}
function v3PinFree(it){const P=it.pin;if(!P)return;for(const o of [P.l,P.dm]){V3.scene.remove(o);o.geometry.dispose();o.material.dispose();}it.pin=null;}
function v3PinCol(n){const e=n.querySelector('.mcb,.mbd,.fdot,rect');if(!e)return null;const cs=getComputedStyle(e),f=n.classList.contains('mbg')||n.classList.contains('farloc')?cs.stroke:null;return (e.classList.contains('fdot')?cs.fill:f&&f!=='none'?f:cs.fill)||null;}
function v3OExtra(){ // 颱風：中心、暴風圈（R）與 2 倍圈、走過的路徑、下一回合預測線（條件照 allies.js wxMapSVG）
  const W=S.weather;if(!S.started||!W||W.base==null||!W.ty)return [];
  const t=W.ty,P=ll=>{const [c,r]=llToRC(ll[0],ll[1]);return v3W(c,r);},C=P([t.lon,t.lat]),out=[],pu='#8e44ad';
  if(t.trail&&t.trail.length)out.push({poly:t.trail.concat([[t.lon,t.lat]]).map(P),col:pu,pat:'d',w:1,sa:.7,cls:'ty'});
  out.push({wc:[C],rk:2*t.R,col:pu,pat:'r',fa:.03,sa:.3,w:1,dh:.12,cls:'ty'});
  out.push({wc:[C],rk:t.R,col:pu,pat:'s',fa:.08,sa:.6,w:1.6,dh:.2,cls:'ty'});
  const nx=S.nextW&&S.nextW.ty;
  if(nx){const C2=P([nx.lon,nx.lat]);out.push({poly:[C,C2],col:pu,pat:'r',w:2,sa:.8,cls:'ty'});out.push({wc:[C2],rk:12,col:pu,pat:'s',fa:0,w:1,sa:.8,cls:'ty'});}
  return out;
}
function v3ODesc(n){ // 節點 → 3D 位置：hex（放在該格地面）或 wx/wz（世界座標）；ax/ay＝節點座標系裡對準該位置的點；s＝縮放；strip＝去掉節點自己的 transform
  const cl=n.classList,k=n.getAttribute('data-k'),num=a=>+n.getAttribute(a);
  if(cl.contains('fac')){const h=facHex(n.getAttribute('data-fac'));if(!h)return null;const [x,y]=center(h.c,h.r);return {hex:h,ax:x,ay:y,s:1,strip:true,pick:{fac:n.getAttribute('data-fac')}};}
  { // 階段 2-3：次要港口⚓、基地標籤（可點）、機場損毀／港口損毀標記、登陸提示標籤——2D 在節點上標了所在格 data-hk
    const hk=n.getAttribute('data-hk');
    if(hk&&(cl.contains('mport')||cl.contains('btag')||cl.contains('fxt')||cl.contains('ltg'))){const h=TER[hk];if(!h)return null;const [x,y]=cen(h.c,h.r);
      if(cl.contains('btag'))return {hex:h,ax:num('data-x'),ay:num('data-y'),s:1,strip:true,pick:{base:n.getAttribute('data-base')},mv:true};
      return {hex:h,ax:x,ay:y,s:1,strip:true};}}
  if(cl.contains('vfocus')){const h=TER[n.getAttribute('data-hk')];if(!h)return null;return {hex:h,ax:num('cx'),ay:num('cy'),s:1,strip:false,pulse:true};} // 影片模式：這一步有變動的格子（黃色橢圓圈，2D 會一明一滅）
  if(cl.contains('mcg')||cl.contains('mbg')){ // 階段 4-2：大陸基地（可點）、美日基地（可點）——位置在 2D 同一座標系（basePx），畫在外圍陸地或遊戲格上
    const cn=cl.contains('mcg'),id=n.getAttribute(cn?'data-cn':'data-b'),pt=basePx()[(cn?'c':'b')+id];if(!pt)return null;
    return {wx:pt[0]*V3K,wz:pt[1]*V3K,ax:0,ay:cn?10.5:11,s:1,strip:true,pick:cn?{cn:id}:{b:id},pin:true};}
  if(cl.contains('mine')||cl.contains('lastk')||cl.contains('gflab')){const h=TER[k];if(!h)return null;const [x,y]=cen(h.c,h.r);return {hex:h,ax:x,ay:y,s:1};}
  if(cl.contains('lastseen')){const h=TER[k];if(!h)return null;const m=/scale\(\s*([-\d.e]+)/.exec(n.getAttribute('transform')||'');return {hex:h,ax:0,ay:0,s:m?+m[1]:1,strip:true};}
  if(cl.contains('wxl'))return {wx:num('data-x')*V3K,wz:num('data-y')*V3K,ax:num('data-x'),ay:num('data-y'),s:1};
  if(cl.contains('tyeye'))return {wx:num('data-x')*V3K,wz:num('data-y')*V3K,ax:0,ay:0,s:1,strip:true};
  if(cl.contains('tylab'))return {wx:num('data-x')*V3K,wz:num('data-y')*V3K,ax:num('data-x'),ay:num('data-y'),s:1};
  return null;
}
function v3OMeasurer(){if(!V3O.meas){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('width','10');s.setAttribute('height','10');s.setAttribute('style','position:fixed;left:-99999px;top:0;visibility:hidden');document.body.appendChild(s);V3O.meas=s;}return V3O.meas;}
function v3OTexFor(n,d){ // 節點 → {tex,bx,by,bw,bh,cbs}；同內容共用（非同步載入）
  const key=n.outerHTML+(d.strip?'|s':''),hit=V3O.tex.get(key);if(hit)return hit;
  const e={tex:null,cbs:[],bx:0,by:0,bw:1,bh:1,ready(f){if(e.tex)f();else e.cbs.push(f);}};V3O.tex.set(key,e);
  const c=n.cloneNode(true),os=[n,...n.querySelectorAll('*')],ks=[c,...c.querySelectorAll('*')];
  if(d.strip)c.removeAttribute('transform');
  ks.forEach((k,i)=>{if(k.tagName==='title'){return;}const cs=getComputedStyle(os[i]); /* 基地標籤的半透明（下移動命令時）由每格畫面決定，不烤進貼圖 */for(const p of V3O_PROPS){if(d.mv&&p==='opacity'&&i===0)continue;k.style.setProperty(p,cs.getPropertyValue(p));}});
  c.querySelectorAll('title').forEach(t=>t.remove());
  if(d.pin)c.querySelectorAll('.fstem,.fdot').forEach(t=>t.remove()); // 旗桿標籤：2D 的短桿與地面點改由 3D 的桿子畫
  const m=v3OMeasurer();m.appendChild(c);let b;try{b=c.getBBox();}catch(err){b=null;}m.removeChild(c);
  if(!b||!(b.width>0)){e.dead=true;return e;}
  const pad=4,vx=b.x-pad,vy=b.y-pad,W=b.width+2*pad,H=b.height+2*pad,sc=Math.min(3,1000/Math.max(W,H));
  e.bx=vx;e.by=vy;e.bw=W;e.bh=H;
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+Math.ceil(W*sc)+'" height="'+Math.ceil(H*sc)+'" viewBox="'+vx+' '+vy+' '+W+' '+H+'">'+new XMLSerializer().serializeToString(c)+'</svg>';
  const img=new Image();
  img.onload=()=>{const cv=document.createElement('canvas');cv.width=Math.ceil(W*sc);cv.height=Math.ceil(H*sc);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    const t=new V3.T.CanvasTexture(cv);t.colorSpace=V3.T.SRGBColorSpace;e.tex=t;e.cbs.splice(0).forEach(f=>f());};
  img.onerror=()=>{e.dead=true;};
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  return e;
}
function v3OLinesFree(){for(const l of V3O.lines){V3.scene.remove(l);l.geometry.dispose();l.material.dispose();}V3O.lines=[];}
function v3OLines(ns){ // 基地標籤連到機場的細線（2D：line.btl）：貼地的細線，顏色取自 2D 樣式
  v3OLinesFree();const T=V3.T;
  for(const n of ns){const a=TER[n.getAttribute('data-a')],t=TER[n.getAttribute('data-hk')];if(!a||!t)continue;
    const P=h=>{const w=v3W(h.c,h.r);return [w[0],(h.t==='sea'?0:v3Height(w[0],w[1]))+.6,w[1]];},pa=P(a),pt=P(t);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...pa,...pt],3));
    const l=new T.LineSegments(g,new T.LineBasicMaterial({color:new T.Color(getComputedStyle(n).stroke||'#2b5a8f'),transparent:true,opacity:.8}));l.renderOrder=1;V3.scene.add(l);V3O.lines.push(l);}
}
function v3OFree(){
  v3OLinesFree();
  for(const it of V3O.items){v3PinFree(it);V3.scene.remove(it.sp);it.sp.material.dispose();}
  V3O.items=[];V3O.sig='';
}
function v3OSync(){
  if(!V3.ready||!S||!S.started){v3OFree();return;}
  const g=document.getElementById('gD'),nodes=g?[...g.querySelectorAll(V3O_SEL)]:[],btl=g?[...g.querySelectorAll('.btl')]:[],sig=nodes.map(n=>n.outerHTML).join('')+'|'+btl.map(n=>n.outerHTML).join('');
  if(sig===V3O.sig)return;v3OFree();V3O.sig=sig;
  const T=V3.T;
  for(const n of nodes){
    const d=v3ODesc(n);if(!d)continue;const e=v3OTexFor(n,d);if(e.dead)continue;
    const sp=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false,opacity:0}));sp.renderOrder=3;sp.visible=false;
    if(d.hex){const w=v3W(d.hex.c,d.hex.r);sp.position.set(w[0],(d.hex.t==='sea'?0:v3Height(w[0],w[1]))+.8,w[1]);}
    else sp.position.set(d.wx,v3Height(d.wx,d.wz)+.8,d.wz);
    V3.scene.add(sp);const it={sp,e,d};V3O.items.push(it);if(d.pin)v3PinAdd(it,v3PinCol(n));
    e.ready(()=>{if(!V3O.items.includes(it))return;sp.material.map=e.tex;sp.material.opacity=1;sp.material.needsUpdate=true;sp.center.set((d.ax-e.bx)/e.bw,1-(d.ay-e.by)/e.bh);sp.visible=true;v3OFrame();v3Wake();});
  }
  v3OLines(btl);v3OFrame();v3Wake();
}
function v3OFrame(){ // 固定螢幕大小：畫布大小改變時重算
  if(typeof v3OLFrame==='function')v3OLFrame();
  {const zl0=V3U.zlo;for(const l of V3O.lines)l.visible=!zl0;} // 縮小時連線隱藏（2D：#map.zlo .btl）
  if(!V3O.items.length)return;const pu=(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)?1:.55+.45*Math.sin(performance.now()/1100*2*Math.PI),q=v3UScale()*V3U.m*(V3O.K*V3F.S/V3U.px),zl=V3U.zlo,mv=!!document.querySelector('#map.mvsel');
  for(const it of V3O.items)if(it.sp.visible){const s=q*(it.d.s||1),p=it.sp.position;it.sp.scale.set(it.e.bw*s,it.e.bh*s,1);if(it.pin)v3PinFrame(it,q);it.sp.material.opacity=v3Occ(p.x,p.y+2,p.z)||(it.d.mv&&zl)?0:it.d.mv&&mv?.3:it.d.pulse?pu:1;if(it.pin)v3PinFrame(it,q); /* 縮小時基地標籤隱藏（2D：#map.zlo .btag） */}
  if(V3O.items.some(i=>i.d.pulse))v3Wake(); // 影片模式的強調圈會一明一滅：有的時候每格都要重畫 // 被地形擋住就不畫（透明度 0）
}
