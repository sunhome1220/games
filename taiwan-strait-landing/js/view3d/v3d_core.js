'use strict';
/* ---------- 3D 地圖模式（規格 docs/view3d-plan.md）----------
   2D（SVG）仍是預設；3D 只管畫面與點擊，不碰規則。Three.js 只在使用者切到 3D 時才動態載入（vendor/three.min.js）。
   頂層名稱一律加 V3／v3 前綴。座標系與地形見 v3d_terrain.js。 */
const V3={on:false,ready:false,T:null,cv:null,r:null,scene:null,cam:null,seq:0,loading:null,
  view:{tx:0,tz:0,dist:700,yaw:0,pitch:.95},ptr:new Map(),g0:null,exag:4,gridDist:380,ro:null};
try{const e=+localStorage.getItem('tsl-v3exag');if(e===1||e===4||e===8)V3.exag=e;}catch(e){}
const v3On=()=>V3.on;
function v3Clamp(){
  const v=V3.view,b=v3Bounds();
  v.dist=Math.max(40,Math.min(1200,v.dist));v.pitch=Math.max(.12,Math.min(1.45,v.pitch));
  v.tx=Math.max(b.x0,Math.min(b.x1,v.tx));v.tz=Math.max(b.z0,Math.min(b.z1,v.tz));
}
function v3PlaceCam(){
  v3Clamp();const v=V3.view,cp=Math.cos(v.pitch),sp=Math.sin(v.pitch);
  V3.cam.position.set(v.tx+v.dist*cp*Math.sin(v.yaw),v.dist*sp,v.tz+v.dist*cp*Math.cos(v.yaw));V3.cam.lookAt(v.tx,0,v.tz);V3.cam.updateMatrixWorld(); // 立即更新矩陣：鏡頭剛移動、還沒重畫時，螢幕座標換算（點擊、projectHex）才不會用到舊位置
  if(V3T.grid)V3T.grid.visible=v.dist<V3.gridDist;
}
function v3Focus(k,dist){ // 鏡頭移到某格（k 可以是 key 或 [c,r]）
  const h=Array.isArray(k)?{c:k[0],r:k[1]}:TER[k];if(!h)return;
  const p=v3W(h.c,h.r);V3.view.tx=p[0];V3.view.tz=p[1];if(dist)V3.view.dist=dist;if(V3.cam)v3PlaceCam();
}
function v3Home(){ // 回到台灣：台中港一帶（和 2D 的「回到台灣」同一個中心）
  const h=typeof SPOT!=='undefined'&&TER[SPOT.tcport]?SPOT.tcport:null;
  Object.assign(V3.view,{yaw:0,pitch:.95,dist:700});if(h)v3Focus(h);else v3PlaceCam();
}
function v3Resize(){
  if(!V3.r)return;const w=V3.cv.clientWidth,h=V3.cv.clientHeight;if(w<2||h<2)return;
  V3.r.setSize(w,h,false);V3.cam.aspect=w/h;V3.cam.updateProjectionMatrix();
  if(V3.on&&typeof v3Sync==='function')v3Sync(); // 立牌固定螢幕大小，要跟著畫布高度重算
}
function v3Pan(dx,dy){
  const v=V3.view,s=v.dist/Math.max(1,V3.cv.clientHeight)*.9,c=Math.cos(v.yaw),si=Math.sin(v.yaw),k=Math.max(.3,Math.sin(v.pitch));
  v.tx-=(dx*c+dy*si/k)*s;v.tz-=(-dx*si+dy*c/k)*s;
}
function v3BindInput(cv){
  const ptr=V3.ptr,two=()=>{const [a,b]=[...ptr.values()];return {d:Math.hypot(a.x-b.x,a.y-b.y),ang:Math.atan2(b.y-a.y,b.x-a.x),my:(a.y+b.y)/2,mx:(a.x+b.x)/2};};
  const stop=e=>e.stopPropagation(); // 不讓 2D 的 .mapwrap 拖曳、雙指縮放、Ctrl＋滾輪處理器收到
  ['touchstart','touchmove','touchend','touchcancel','pointerup','pointercancel','pointerleave','click'].forEach(t=>cv.addEventListener(t,stop,{passive:true}));
  cv.addEventListener('pointerdown',e=>{e.stopPropagation();cv.setPointerCapture(e.pointerId);if(!ptr.size)V3.tap={x:e.clientX,y:e.clientY,ok:e.pointerType!=='mouse'||e.button===0};else V3.tap=null;ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,b:e.button,sh:e.shiftKey});V3.g0=ptr.size===2?Object.assign(two(),{v:{...V3.view}}):null;});
  cv.addEventListener('pointermove',e=>{e.stopPropagation();const p=ptr.get(e.pointerId);if(!p){if(e.pointerType==='mouse'&&typeof v3Hover==='function')v3Hover(e.clientX,e.clientY);return;}
    if(V3.tap&&Math.hypot(e.clientX-V3.tap.x,e.clientY-V3.tap.y)>6)V3.tap=null; // 拖曳超過 6 px 就不算點擊（和 2D 的 .mapwrap 相同）
   const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;const v=V3.view;
    if(ptr.size===1){if(p.b===2||p.sh){v.yaw-=dx*.006;v.pitch+=dy*.005;}else v3Pan(dx,dy);}
    else if(ptr.size===2&&V3.g0){const t=two(),g=V3.g0;v.dist=g.v.dist*g.d/Math.max(10,t.d);v.yaw=g.v.yaw+(t.ang-g.ang);v.pitch=g.v.pitch+(t.my-g.my)*.004;v3Pan(t.mx-(g.pmx??t.mx),0);g.pmx=t.mx;}
    v3PlaceCam();});
  const up=e=>{const tp=e.type==='pointerup'&&ptr.size===1&&V3.tap&&V3.tap.ok?V3.tap:null;ptr.delete(e.pointerId);V3.tap=ptr.size?null:V3.tap;
    if(tp){V3.tap=null;if(typeof v3Click==='function')v3Click(e.clientX,e.clientY);}
   V3.g0=ptr.size===2?Object.assign(two(),{v:{...V3.view}}):null;};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();V3.view.dist*=Math.exp(e.deltaY*.0012);v3PlaceCam();},{passive:false});
}
async function v3Init(){ // 第一次切到 3D：載入 Three.js、建場景與地形（之後都重用）
  if(V3.ready)return true;if(V3.loading)return V3.loading;
  V3.loading=(async()=>{
    try{
      const T=await import('../../vendor/three.min.js?v='+(typeof VERSION!=='undefined'?VERSION:'0'));V3.T=T; // 帶版本參數：換版後不會沿用瀏覽器快取的舊打包檔（舊檔缺新類別會讓 3D 空白）
      const cv=document.getElementById('map3d');V3.cv=cv;
      V3.r=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
      V3.r.setPixelRatio(Math.min(2,window.devicePixelRatio||1));V3.r.outputColorSpace=T.SRGBColorSpace;
      V3.scene=new T.Scene();V3.scene.background=new T.Color(0x9cc3dd);V3.scene.fog=new T.Fog(0x9cc3dd,700,1700);
      V3.cam=new T.PerspectiveCamera(45,1,1,4000);
      V3.scene.add(new T.HemisphereLight(0xeaf4ff,0x4a5a3a,1.15));
      const sun=new T.DirectionalLight(0xffffff,1.6);sun.position.set(-300,500,200);V3.scene.add(sun);
      v3BuildTerrain();v3BindInput(cv);v3Home();
      if(window.ResizeObserver){V3.ro=new ResizeObserver(()=>v3Resize());V3.ro.observe(cv.parentElement);}
      addEventListener('resize',v3Resize);V3.ready=true;return true;
    }catch(e){console.warn('3D 初始化失敗',e);return false;}
  })();
  const ok=await V3.loading;V3.loading=null;return ok;
}
function v3Loop(){V3.r.render(V3.scene,V3.cam);}
function v3Btn(){
  const b=document.getElementById('btnV3d');if(!b)return;
  b.disabled=!!ULTRA;b.setAttribute('aria-pressed',V3.on?'true':'false');b.classList.toggle('on',V3.on);
  b.title=ULTRA?'極簡畫質不支援 3D':'切換 2D／3D 地圖（3D：左鍵平移、右鍵旋轉傾斜、滾輪縮放；手機雙指縮放旋轉）';
}
async function setView3d(on){
  const seq=++V3.seq,w=document.querySelector('.mapwrap'),cv=document.getElementById('map3d');if(!w||!cv)return;
  on=!!on&&!ULTRA;
  if(on===V3.on){v3Btn();return;}
  if(on){
    const ok=await v3Init();
    if(seq!==V3.seq)return; // 載入期間又切了一次，以最後一次為準
    if(!ok){if(typeof toast==='function')toast('這台裝置無法使用 3D 地圖，已維持 2D');try{localStorage.setItem('tsl-view','2d');}catch(e){}v3Btn();return;}
    V3.sx=[w.scrollLeft,w.scrollTop];V3.on=true;document.body.classList.add('v3d');w.classList.add('v3');cv.hidden=false;
    v3Resize();v3PlaceCam();V3.r.setAnimationLoop(v3Loop);if(typeof v3Sync==='function')v3Sync(); // 先啟動繪製，棋子同步出錯時地形仍看得到
  }else{
    V3.on=false;if(V3.r)V3.r.setAnimationLoop(null);cv.hidden=true;w.classList.remove('v3');document.body.classList.remove('v3d');
    if(typeof tiltApply==='function')tiltApply();if(V3.sx){w.scrollLeft=V3.sx[0];w.scrollTop=V3.sx[1];}
  }
  try{localStorage.setItem('tsl-view',on?'3d':'2d');}catch(e){}
  v3Btn();
}
function v3Fail(e){ // 3D 執行中出錯：切回 2D 並提示（只提示一次，不拖累 2D 的 render）
  console.warn('3D 地圖錯誤',e);if(!V3.on)return;setView3d(false);
  if(!V3.failed&&typeof toast==='function')toast('3D 地圖發生錯誤，已切回 2D（可重新整理頁面後再試）',5000);V3.failed=true;
}
function v3Refresh(){ // 畫質改變時呼叫：極簡畫質不支援 3D
  if(ULTRA&&V3.on)setView3d(false);else v3Btn();
}
{const b=document.getElementById('btnV3d');if(b)b.onclick=()=>setView3d(!V3.on);
  const loc=document.getElementById('btnLoc');if(loc)loc.addEventListener('click',e=>{if(V3.on){e.stopImmediatePropagation();v3Home();}},true); // 3D 下「回到台灣」改成移動 3D 鏡頭
  v3Btn();
  addEventListener('load',()=>{let s=null;try{s=localStorage.getItem('tsl-view');}catch(e){}if(s==='3d'&&!ULTRA)setView3d(true);});}
if(/[?&]debug=1/.test(location.search))window.__v3={
  get on(){return V3.on;},hexAt:v3HexAt,height:v3Height,focus:v3Focus,view:V3.view,
  pickAt:(x,y)=>v3PickAt(x,y),
  projectUnit(id){const g=V3U.map.get(id);if(!g)return null;const s=v3ScreenOf(g.position.x,g.position.y+.8,g.position.z);return s?[s[0],s[1]-V3P.cardH*V3U.px/2]:null;},
  units:()=>typeof v3UnitList==='function'?v3UnitList():[],visCount:()=>visUnits().length,
  mem:()=>V3.r?{...V3.r.info.memory}:null,
  projectHex(k){const h=TER[k];if(!h||!V3.cam)return null;const p=v3W(h.c,h.r),v=new V3.T.Vector3(p[0],v3Height(p[0],p[1]),p[1]).project(V3.cam),r=V3.cv.getBoundingClientRect();return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height];},
  selfCheck(n=200){let bad=0;const ks=Object.keys(TER);for(let i=0;i<n;i++){const h=TER[ks[(i*7919+13)%ks.length]],p=v3W(h.c,h.r);if(v3HexAt(p[0],p[1])!==h.k&&v3HexAt(p[0],p[1])!==K(h.c,h.r))bad++;}return {n,bad};}};
