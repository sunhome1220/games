'use strict';
/* ---------- 3D 地圖：棋子（立牌，增量更新）----------
   單位清單用 visUnits()（和 2D 同一套可見性）。每個單位＝貼地的六角小底座＋一張正對鏡頭、固定螢幕大小的立牌；
   立牌的圖案直接用 2D 的 unitSVG() 產生（樣式照影片匯出 mapImage 的做法：頁面 CSS＋展開的 CSS 變數包進獨立 SVG，再轉成貼圖），
   所以 3D 棋子和 2D 完全一樣（底色、色帶、兵種符號、簡稱、戰力圓點、已行動變暗、冒煙）。位置＝v3W(c,r)＋stackPos 的疊放偏移（px→km）。 */
const V3U={map:new Map(),tex:new Map(),mats:new Map(),geo:null,ring:null,css:null,ref:{},px:1.8,m:1.8,zlo:false,tf:1,ppu:1.76}; // px＝貼圖密度（每個 SVG 單位幾個螢幕像素）；m＝目前棋子實際大小（跟著鏡頭距離縮小，和 2D 一樣）；zlo＝縮小到只留兵種符號
const V3U_CROP=[-18,-31,36,51],V3U_TEXMAX=240; // 立牌圖案的範圍（相對棋子中心，unitSVG 在縮放 1 時的座標）：含上方的載運標籤與冒煙
function v3UCss(){ // 頁面樣式表（只讀一次）
  if(V3U.css!=null)return V3U.css;let css='';
  for(const sh of document.styleSheets){try{for(const r of sh.cssRules)css+=r.cssText+'\n';}catch(e){}}
  return V3U.css=css;
}
function v3UVars(){ // CSS 變數的目前值（深淺色主題會變，所以每次產生新圖案時都重算）
  const rcs=getComputedStyle(document.documentElement);
  return [...new Set(v3UCss().match(/--[a-z0-9-]+/g)||[])].map(v=>v+':'+rcs.getPropertyValue(v)+';').join('');
}
function v3URef(sea){ // 產生圖案用的參考格：沒有任何單位、不是游標所在，畫出來的圖案就和位置無關（同樣的棋子共用一張貼圖）
  const key=sea?'s':'l',ok=k=>TER[k]&&(TER[k].t==='sea')===sea&&k!==S.hover&&!unitsAt(k).length;
  if(ok(V3U.ref[key]))return TER[V3U.ref[key]];
  for(const k in TER)if(ok(k)){V3U.ref[key]=k;return TER[k];}
  return null;
}
function v3UFaceSvg(u){ // 2D 棋子的 SVG 片段（在參考格、縮放 1 畫）＋圖案中心
  const ref=v3URef(atSea(u));if(!ref)return null;
  const oc=u.c,or=u.r,ous=US;let s;
  try{u.c=ref.c;u.r=ref.r;US=1;const p=unitSVG(u,true).split('\u0001');s=p[0]+(p[1]||'');}finally{u.c=oc;u.r=or;US=ous;}
  const [x,y]=cen(ref.c,ref.r);return {s,x,y};
}
function v3UTex(f,z){ // 依 SVG 字串快取貼圖；圖片解碼是非同步的，先回傳空白貼圖，畫好再更新
  const T=V3.T,vars=v3UVars(),key=f.s+'|'+vars+(z?'|z':'');let tx=V3U.tex.get(key);if(tx)return tx;
  const k=2,c=document.createElement('canvas');c.width=Math.round(V3U_CROP[2]*V3U.px*k);c.height=Math.round(V3U_CROP[3]*V3U.px*k);
  tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.userData.ok=false;tx.userData.cbs=[];V3U.tex.set(key,tx);
  const vb=[f.x+V3U_CROP[0],f.y+V3U_CROP[1],V3U_CROP[2],V3U_CROP[3]].map(v=>v.toFixed(2)).join(' ');
  // 用 DOM 組裝再序列化（和 mapImage 相同）：屬性值（例如字型名稱的雙引號）會自動跳脫，直接拼字串會壞掉
  const el=document.createElementNS('http://www.w3.org/2000/svg','svg'),th=document.documentElement.getAttribute('data-theme');
  el.setAttribute('xmlns','http://www.w3.org/2000/svg');el.setAttribute('id','map');if(z)el.setAttribute('class','zlo');el.setAttribute('viewBox',vb);el.setAttribute('width',c.width);el.setAttribute('height',c.height);el.setAttribute('style',vars);if(th)el.setAttribute('data-theme',th);
  el.innerHTML='<defs>'+(document.getElementById('mdefs')||{innerHTML:''}).innerHTML+'</defs>'+f.s;
  const st=document.createElementNS('http://www.w3.org/2000/svg','style');st.textContent=v3UCss()+'\n.ush,.wk{display:none}';el.insertBefore(st,el.firstChild);
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)],{type:'image/svg+xml;charset=utf-8'})),im=new Image();
  im.onload=()=>{c.getContext('2d').drawImage(im,0,0,c.width,c.height);tx.needsUpdate=true;tx.userData.ok=true;tx.userData.cbs.splice(0).forEach(f=>f());URL.revokeObjectURL(url);v3Wake();};
  im.onerror=()=>{URL.revokeObjectURL(url);console.warn('3D 棋子圖案產生失敗');};
  im.src=url;return tx;
}
function v3UCalc(){ // 2D 的棋子縮放公式（usForZoom）搬到 3D：由鏡頭距離算出每個 SVG 單位約幾個螢幕像素，遠看時棋子縮成一格大、只留兵種符號
  if(!V3.cam||!V3.cv||!V3.view)return false;
  const h=Math.max(1,V3.cv.clientHeight),ppu=h/(2*V3.view.dist*Math.tan(V3.cam.fov*Math.PI/360))*KM_HEX/HPX,us=Math.min(US_BIG*1.25,Math.max(PIECE_FIT,34/(30*ppu))),m=Math.min(V3U.px,ppu*us),tf=Math.max(0,Math.min(1,(m-.7)/.3)),zlo=tf<.5;V3U.ppu=ppu; // tf＝文字濃度：棋子縮到字小得看不清（m＜0.7）才完全消失，0.7～1.0 漸隱，不用固定門檻一下子切掉
  const ch=Math.abs(m-V3U.m)>=.004||Math.abs(tf-V3U.tf)>=.01;V3U.m=m;V3U.tf=tf;V3U.zlo=zlo;return ch?1:0;
}
function v3Occ(x,y,z){ // 鏡頭到 (x,y,z) 的視線是否被地形擋住（沿視線取樣地表高度；視線整段都高於最高山就不用查）
  const c=V3.cam.position,top=V3T.base+3.95*V3.exag+.6;let t0=0;
  if(Math.min(c.y,y)>top)return false;
  if(c.y>top&&y<c.y)t0=(c.y-top)/(c.y-y);
  const L=Math.hypot(x-c.x,z-c.z)*(1-t0);if(L<4)return false;
  const N=Math.max(6,Math.min(64,Math.ceil(L/5)));
  for(let i=0;i<N;i++){const t=t0+(1-t0)*(i+.5)/N*.97,py=c.y+(y-c.y)*t;if(py>top)continue;if(v3Height(c.x+(x-c.x)*t,c.z+(z-c.z)*t)>py+.3)return true;}
  return false;
}
function v3UOcc(){ // 被地形擋住的棋子不畫、不能點（立牌本來不看深度，會穿過山顯示）
  for(const g of V3U.map.values()){const o=v3Occ(g.position.x,g.position.y+4,g.position.z);g.userData.occ=o;}
}
V3U.far=true;V3U.f1={s:1,h:0};
function v3UVis(g,f){ // 兩層立牌：下層「只留符號」常在，上層「完整（有文字）」依 tf 淡出；被地形擋住就都不畫
  const d=g.userData,o=!!d.occ,tf=V3U.tf,gh=(d.u&&d.u.ghostFleet?.5:1)*(d.u&&hidOK(d.u)?.45:1); // 隱蔽中淡化
  f=f||V3U.f1;const hz=gh*(1-.6*f.h);
  d.sp.visible=!o&&tf>.01;d.sp.material.opacity=hz*tf;d.sp2.visible=!o&&tf<.99;d.sp2.material.opacity=hz;
  v3UBias(d.sp.material).value=v3UBias(d.sp2.material).value=f.h*2.5;
}
function v3USlideAt(g,now){ // 滑動中的棋子位置（先加速再減速；開火等待期間留在原地）
  const D=g.userData,m=D.slide;if(!m)return false;const t=Math.min(1,Math.max(0,(now-m.t0)/m.dur)),e=easeIO(t),x=m.fx+(m.tx-m.fx)*e,z=m.fz+(m.tz-m.fz)*e;
  g.position.set(x,m.sea?0:v3Height(x,z),z);if(t>=1)D.slide=null;return true;
}
function v3USlides(){let on=false;const now=performance.now();for(const g of V3U.map.values())if(g.userData.slide&&v3USlideAt(g,now))on=true;if(on&&V3.on){V3.dirty=Math.max(V3.dirty,2);V3.idle=0;}}
function v3UFrame(){ v3USlides();v3UOcc(); // 每個畫出的畫面：鏡頭拉遠拉近時更新立牌大小與文字濃淡
  v3UCalc();const ks=v3UScale(),cw=V3U_CROP[2]*V3U.m*ks,ch=V3U_CROP[3]*V3U.m*ks;
  for(const g of V3U.map.values()){const f=v3UFar(g),k=f.s;g.userData.sp.scale.set(cw*k,ch*k,1);g.userData.sp2.scale.set(cw*k,ch*k,1);v3UVis(g,f);}
}
function v3UFar(g){ // 近大遠小＋遠處霞光：以鏡頭到棋子的距離對照「鏡頭到畫面中心」的距離（俯視時各棋子差不多遠，幾乎沒有變化；低角度看遠方才縮小、變淡、變模糊）
  const o=V3U.far;if(!o||!V3.cam||!V3.view)return V3U.f1;const c=V3.cam.position,p=g.position,d=Math.max(1,Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z)),r=V3.view.dist/d;
  const s=r>=1?Math.min(1.15,Math.pow(r,.5)):Math.max(.4,Math.pow(r,.8)),h=Math.max(0,Math.min(1,(1/r-1.4)/2.2));
  return {s,h};
}
function v3UBias(m){ // 貼圖取樣時加 LOD 偏移（mipmap 越高階越糊），遠處的棋子才會模糊
  if(m.userData.bias)return m.userData.bias;const u={value:0};m.userData.bias=u;
  m.onBeforeCompile=sh=>{sh.uniforms.uBias=u;sh.fragmentShader='uniform float uBias;\n'+sh.fragmentShader.replace('#include <map_fragment>','#ifdef USE_MAP\ndiffuseColor *= texture2D( map, vMapUv, uBias );\n#endif');};
  return u;
}
function v3UScale(){ // 立牌固定螢幕大小：sizeAttenuation:false 時，scale＝像素×2tan(視角/2)÷畫布高
  if(!V3.cam||!V3.cv)return 0;const h=Math.max(1,V3.cv.clientHeight);return 2*Math.tan(V3.cam.fov*Math.PI/360)/h;
}
function v3UBase(side){ // 底座材質（陣營色的深色，和 2D 棋子側面 .uside 同一種算法）
  const T=V3.T,col=getComputedStyle(document.documentElement).getPropertyValue('--'+side).trim()||(side==='atk'?'#b3302a':'#1e4f8f'),key=side+col;
  let m=V3U.mats.get(key);if(m)return m;const c=new T.Color(col).multiplyScalar(.55);
  m=new T.MeshStandardMaterial({color:c,roughness:.6});V3U.mats.set(key,m);return m;
}
function v3UBuild(u){
  const T=V3.T,g=new T.Group();if(!V3U.geo)V3U.geo=new T.CylinderGeometry(1.2,1.35,.55,32);
  const base=new T.Mesh(V3U.geo,v3UBase(u.side));base.position.y=.28;g.add(base);g.userData.base=base;
  const sp=new T.Sprite(new T.SpriteMaterial({depthTest:false,transparent:true,sizeAttenuation:false}));sp.position.y=.6;sp.renderOrder=3;g.add(sp);g.userData.sp=sp;
  const sp2=new T.Sprite(new T.SpriteMaterial({depthTest:false,transparent:true,sizeAttenuation:false}));sp2.position.y=.6;sp2.renderOrder=2;g.add(sp2);g.userData.sp2=sp2;
  g.userData.id=u.id;return g;
}
function v3UMap(g,s,key,tx){ // 換貼圖：新貼圖還沒載入完成就先保留舊的（不閃空白），載入後再換
  g.userData[key]=tx;
  if(tx.userData.ok||!s.material.map){s.material.map=tx;s.material.needsUpdate=true;return;}
  tx.userData.cbs.push(()=>{if(g.userData[key]===tx){s.material.map=tx;s.material.needsUpdate=true;v3Wake();}});
}
function v3USel(on,x,y,z){ // 選取光圈（貼地）
  const T=V3.T;if(!V3U.ring){V3U.ring=new T.Mesh(new T.RingGeometry(3.4,4.4,32),new T.MeshBasicMaterial({color:0xffd166,side:T.DoubleSide,transparent:true,opacity:.95}));V3U.ring.rotation.x=-Math.PI/2;V3.scene.add(V3U.ring);}
  V3U.ring.visible=on;if(on)V3U.ring.position.set(x,y,z);
}
const v3UKey=(u,i)=>u.ghost?'g'+u.id:u.id!=null?u.id:'n'+i; // 殘影（GHOSTS，被殲滅單位）用獨立的 key：可能和同 id 的單位同時出現，不能共用一個棋子
// 棋子的 3D 位置：陸地單位一定站在陸地、船艦與潛艦一定在海面。格子中心剛好是海（澎湖、小島、海岸格）時，在格內找最近的陸地（反之找最近的水面）；
// 找不到就維持格子中心。依格子＋陸海＋疊放偏移快取（地形載入後才快取）。
const V3SNAP=new Map();
function v3UXZ(u){
  const sp=stackPos(u),w=v3W(u.c,u.r),x0=w[0]+sp[0]*V3K,z0=w[1]+sp[1]*V3K;
  if(typeof V3T==='undefined'||!V3T.hv)return [x0,z0];
  const water=atSea(u)||isShip(u)||(typeof isSubT==='function'&&isSubT(u)),key=K(u.c,u.r)+(water?'w':'l')+sp[0].toFixed(1)+','+sp[1].toFixed(1),c=V3SNAP.get(key);if(c)return c;
  const Rw=R*V3K,m=1.3,sc=(x,z)=>{let n=0;for(const [a,b] of [[0,0],[m,0],[-m,0],[0,m],[0,-m]]){const h=v3Height(x+a,z+b);if(water?h<=.001:(h>.001&&!(typeof v3OnRiver==='function'&&v3OnRiver(x+a,z+b,0))))n++;}return n;};
  let best=[x0,z0],bs=sc(x0,z0),bd=0;
  if(bs<5)for(let ri=1;ri<=10&&bs<5;ri++){const r=Rw*ri*.09;for(let a=0;a<14;a++){const t=a/14*Math.PI*2,x=x0+Math.cos(t)*r,z=z0+Math.sin(t)*r;if(Math.hypot(x-w[0],z-w[1])>Rw*.9)continue;const q=sc(x,z);if(q>bs||(q===bs&&r<bd)){bs=q;best=[x,z];bd=r;if(q===5)break;}}}
  if(bs<3)best=[x0,z0]; // 附近根本沒有對的地面（整格都是另一種地面）：維持原位
  V3SNAP.set(key,best);return best;
}
function v3Sync(){try{v3SyncUnits();v3Wake();}catch(e){v3Fail(e);}} // render() 每次呼叫；出錯時切回 2D，不讓錯誤中斷 2D 的重畫
function v3SyncUnits(){ // 只更新動態層（棋子、選取光圈），不重建地形
  if(!V3.ready||!S||!S.units)return;
  const vis=visUnits().concat(typeof ghostFleetUnits==='function'?ghostFleetUnits():[]),seen=new Set(),ks=(v3UCalc(),v3UScale()),cw=V3U_CROP[2]*V3U.m*ks,ch=V3U_CROP[3]*V3U.m*ks,cy=(V3U_CROP[3]+V3U_CROP[1]-19)/V3U_CROP[3];let selPos=null;
  vis.forEach((u,i)=>{
    const id=v3UKey(u,i);seen.add(id);
    const sel=S.sel===u||!!(u.boundTo&&S.sel&&S.sel.id===u.boundTo),[x,z]=v3UXZ(u);
    let g=V3U.map.get(id);if(!g){g=v3UBuild(u);V3.scene.add(g);V3U.map.set(id,g);}
    if(g.userData.side!==u.side){g.userData.base.material=v3UBase(u.side);g.userData.side=u.side;}
    const f=v3UFaceSvg(u),s=g.userData.sp,s2=g.userData.sp2;if(f&&g.userData.face!==f.s){v3UMap(g,s,'t1',v3UTex(f,false));v3UMap(g,s2,'t2',v3UTex(f,true));g.userData.face=f.s;}
    s.scale.set(cw,ch,1);s2.scale.set(cw,ch,1);g.userData.u=u;g.userData.occ=!!g.userData.occ;v3UVis(g);s.center.set(.5,cy+(sel?.08:0));s2.center.copy(s.center); // 底緣對齊底座；選取中稍微抬高
    const D=g.userData,a=ANIM.act&&u.id!=null?ANIM.act.get(u.id):null; // 單位移動：從目前看到的位置滑向新位置（時間與 2D 的滑動動畫同一組，火力動畫也等它）
    if(D.tx!==undefined&&(Math.abs(D.tx-x)>.01||Math.abs(D.tz-z)>.01)){
      if(a&&!reduce()&&Math.hypot(D.tx-x,D.tz-z)<HPX*20*V3K)D.slide={fx:g.position.x,fz:g.position.z,tx:x,tz:z,t0:a.t0,dur:a.dur,sea:atSea(u)};else D.slide=null;}
    D.tx=x;D.tz=z;
    if(D.slide)v3USlideAt(g,performance.now());else g.position.set(x,atSea(u)?0:v3Height(x,z),z);
    g.userData.k=K(u.c,u.r);g.userData.u=u;
    if(sel&&!selPos)selPos=[x,(atSea(u)?0:v3Height(x,z))+.15,z];
  });
  for(const [id,g] of V3U.map)if(!seen.has(id)){V3.scene.remove(g);g.userData.sp.material.dispose();g.userData.sp2.material.dispose();V3U.map.delete(id);}
  v3USel(!!selPos,selPos?selPos[0]:0,selPos?selPos[1]:0,selPos?selPos[2]:0);
  if(typeof v3MarksSync==='function')v3MarksSync();
  if(V3U.tex.size>V3U_TEXMAX){ // 貼圖快取上限：戰力、已行動等變化會產生新圖案；超過上限就釋放目前沒有棋子在用的
    const used=new Set([...V3U.map.values()].flatMap(g=>[g.userData.sp.material.map,g.userData.sp2.material.map,g.userData.t1,g.userData.t2]));
    for(const [k,t] of V3U.tex)if(!used.has(t)){t.dispose();V3U.tex.delete(k);}}
}
function v3UnitList(){return [...V3U.map.entries()].map(([id,g])=>({id,x:g.position.x,y:g.position.y,z:g.position.z,k:g.userData.k,face:!!(g.userData.sp.material.map&&g.userData.sp.material.map.userData.ok)}));}
