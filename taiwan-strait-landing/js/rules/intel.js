'use strict';
/* ---------- 真實情報模式（戰爭迷霧）：情報圖與查詢函式（規格 docs/intel-plan.md，數字說明 docs/data/intel.md） ----------
   S.intel={atk:{[敵方單位 id]:紀錄},def:{…}}；紀錄＝{id,lv,c,r,t,type,dom,sz,fake}
   lv：'id' 已辨識／'contact' 接觸／'stale' 過時；c,r＝己方以為的位置；t＝最後看到的回合；
   type＝已辨識才有（contact 為 null）；dom＝大類 land／sea／air；sz＝大小級別（滿編步數）；fake＝假目標（第 5 階段）。
   經典模式（S.intelMode 不是 'fog'）：查詢函式直接用真實狀態產生 lv:'id' 的紀錄，intelUpdate 不做事。
   之後畫面、電腦 AI、參謀找敵軍時只透過這裡的函式；真實單位物件只在結算時使用。 */
const INTEL_UI=/[?&]debug=1/.test(location.search); // 開關暫時只在 ?debug=1 顯示（畫面部分 PR 2-1 完成後開放）
const fogOn=()=>S.intelMode==='fog';
function intelInit(){
  if(!INTEL_UI)$('#optIntel').value='full'; // 開關隱藏期間一律經典模式（避免沿用除錯時存下的設定）
  S.intelMode=$('#optIntel').value==='fog'?'fog':'full';
  S.intel={atk:{},def:{}};
}
const intelDom=u=>u.type==='heli'?'air':(isShip(u)||atSea(u))?'sea':'land';
const intelTrue=u=>({id:u.id,lv:'id',pk:null,c:u.c,r:u.r,t:S.turn,type:u.type,dom:intelDom(u),sz:TYPES[u.type].hp,fake:false}); // 經典模式：真實狀態
const intelFoes=side=>S.units.filter(u=>u.side!==side&&u.hp>0);
function intelOf(side,u){ // 敵方單位 u 在 side 情報圖裡的紀錄；沒有＝null
  if(!u||u.side===side)return null;
  if(!fogOn())return intelTrue(u);
  const m=S.intel&&S.intel[side];return (m&&m[u.id])||null;
}
function foesSeen(side,lvs){ // side 情報圖裡的敵方紀錄清單；lvs＝要的等級（例：['id','contact']），省略＝全部
  const ok=r=>!lvs||lvs.includes(r.lv);
  if(!fogOn())return intelFoes(side).map(intelTrue).filter(ok);
  const m=(S.intel&&S.intel[side])||{};return Object.values(m).filter(ok);
}
function believedAt(side,k,lvs){ // side 以為格子 k（'c,r'）有哪些敵軍（紀錄清單）
  const [c,r]=k.split(',').map(Number);
  return foesSeen(side,lvs).filter(x=>x.c===c&&x.r===r);
}
/* ---------- 情報更新（PR 1-2）：每個階段開始雙方各一次；數字說明見 docs/data/intel.md ----------
   偵測沿用殺傷鏈：攻方找守方用 gFound／lchFound（同一階段只判定一次，之後的打擊用同一個結果）、艦艇用 KSEA；
   守方找攻方：大陸集結區用 stgFound，台灣島上一律接觸（本土作戰），海上用雷達與巡邏機（★）。 */
const INTEL={radarKm:50,radar:.95,radarWx:.8,patrol:{def:.8,mid:.5,atk:.25},dyDown:.8,usIntel:1.1, // 守方對海偵測（★推估）
  idNearKm:20,idNear:.5,idFar:.15,staleT:6}; // 辨識：20 km 內有己方部隊 50%、只有雷達或遠距偵察 15%；過時紀錄保留 6 回合（★推估）
const intelPK=()=>S.turn+S.phase;
const intelWx=()=>!!(S.weather&&(S.weather.id==='bad'||tyThreat(S.weather)));
const intelAboard=u=>!!(u.ship&&shipOf(u)); // 船上的旅跟著船，不單獨偵測
const intelSubHid=u=>(u.type==='hk'||u.type==='ssn'||u.type==='psub')&&hexOf(u).t!=='port'&&!u.revealed; // 在海上、沒有暴露的潛艦（不看誰是玩家，雙方一樣）
const INTEL_SHORE=new Map(); // 海格到台灣、澎湖海岸的最近距離（格）；地形不變，算一次重用
function intelShoreD(h){
  if(INTEL_SHORE.has(h.k))return INTEL_SHORE.get(h.k);
  let d=1e9;for(const x of terList('intelShore',x=>(x.isl==='TW'||x.isl==='PH')&&x.coastal))d=Math.min(d,rd(h,x));
  INTEL_SHORE.set(h.k,d);return d;
}
function intelSeaP(u){ // 守方偵測海上的攻方船艦（★推估）
  const h=hexOf(u);
  if(intelShoreD(h)<=kmH(INTEL.radarKm))return INTEL.radar*(intelWx()?INTEL.radarWx:1); // 岸置對海雷達視距內：不受夜間影響，雲雨雜波 ×0.8
  let p=INTEL.patrol[S.airCtl||'mid']; // 視距外：靠巡邏機、預警機
  if(!facUp('dongyin'))p*=INTEL.dyDown;
  if(intelOK())p=Math.min(1,p*INTEL.usIntel);
  return p;
}
function intelKseaP(u){ // 攻方偵測守方艦艇：沿用 KSEA（huntFleets 同一組數字）
  const h=hexOf(u);if(h.t==='port')return KSEA.port;if(u.revealed)return 1;
  let p=KSEA.ctl[S.airCtl||'mid'];if(S.turn%2===0)p*=KSEA.night;if(intelWx())p*=KSEA.wx;return p;
}
function intelDetect(side,u){ // 回傳 null＝沒偵測到；'contact'／'id'＝偵測到（'id'＝這次就足以辨識）
  if(intelSubHid(u))return null;
  if(side==='atk'){
    if(hidOK(u))return null;
    if(u.revealed&&(isLch(u)||isShip(u)))return 'id'; // 開過火或已暴露
    if(isLch(u))return lchFound(u,'bm')>0?'contact':null;
    if(isShip(u)||atSea(u))return hitP(intelKseaP(u),'intel:atk:sea')?'contact':null;
    if(gFound(u)<=0)return null;
    return gContact(u)||gKnown(u)?'id':'contact'; // 與敵軍接觸、仍在開戰前已知的駐地：直接辨識
  }
  const h=hexOf(u);
  if(h.isl==='CN'){ // 大陸：集結區衛星偵察；航艦在港一律看得到
    if(u.type==='cv')return 'id';
    if(u.type==='fob')return null;
    return stgFound(u)>0?'id':null;
  }
  if(u.revealed)return 'id';
  if(isShip(u)||atSea(u))return hitP(intelSeaP(u),'intel:def:sea')?'contact':null;
  return gContact(u)?'id':'contact'; // 已登上台灣、澎湖：本土作戰，民眾與地方回報，一律至少接觸
}
function intelNear(side,u){const r=kmH(INTEL.idNearKm);return S.units.some(x=>x.side===side&&x.hp>0&&!intelAboard(x)&&!intelSubHid(x)&&rd(x,u)<=r);}
function intelRec(side,u,lv){
  const m=S.intel[side],o=m[u.id];
  const rec={id:u.id,lv,c:u.c,r:u.r,t:S.turn,pk:intelPK(),type:lv==='id'?u.type:null,dom:intelDom(u),sz:TYPES[u.type].hp,fake:false};
  if(o&&o.fake)rec.fake=true;
  m[u.id]=rec;return rec;
}
function intelUpdate(side){
  if(!fogOn())return;
  const m=S.intel[side],pk=intelPK(),seen=new Set();
  for(const u of S.units){
    if(u.side===side||u.hp<=0||intelAboard(u))continue;
    const o=m[u.id];
    if(o&&o.pk===pk&&o.lv!=='stale'){seen.add(u.id);continue;} // 本階段已在結算中看到（intelSaw）
    const d=intelDetect(side,u);if(!d)continue;
    seen.add(u.id);
    let lv=d;
    if(lv==='contact'&&o&&o.lv==='id')lv='id'; // 仍被偵測：維持已辨識
    if(lv==='contact'){const near=intelNear(side,u);if(hitP(near?INTEL.idNear:INTEL.idFar,'intel:'+side+':'+(near?'idn':'idf')))lv='id';}
    intelRec(side,u,lv);
  }
  for(const id of Object.keys(m)){ // 沒偵測到：變過時（位置留在最後看到的地方），太久刪除
    const o=m[id];if(seen.has(+id))continue;
    if(o.lv!=='stale')o.lv='stale';
    if(S.turn-o.t>INTEL.staleT)delete m[id];
  }
}
const INTEL_BLIND=/風浪|補給|包圍|孤立|港口失守|水雷|觸雷|地雷|擱淺|颱風|^test$/; // 沒有敵人在場的損失：不算看到
function intelSaw(u,why){ // 結算時接觸到的敵軍（被打中）：攻擊的一方設為已辨識
  if(!fogOn()||!S.intel||!u||u.hp<=0||(why&&INTEL_BLIND.test(why)))return;
  const side=u.side==='atk'?'def':'atk';
  intelRec(side,u,'id');
}
function intelCount(side){const o={id:0,contact:0,stale:0};for(const r of Object.values(S.intel[side]||{}))o[r.lv]++;return o;}
function intelPhase(){ // beginPhase 呼叫：雙方各更新一次，並記錄各等級數量
  if(!fogOn())return;
  intelUpdate('atk');intelUpdate('def');
  (S.intel.h=S.intel.h||[]).push({t:S.turn,ph:S.phase,atk:intelCount('atk'),def:intelCount('def')});
}
if(INTEL_UI)window.__intel=()=>({mode:S.intelMode,atk:S.intel&&S.intel.atk,def:S.intel&&S.intel.def,n:S.intel?{atk:intelCount('atk'),def:intelCount('def')}:null,h:S.intel&&S.intel.h});
