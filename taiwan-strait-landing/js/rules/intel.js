'use strict';
/* ---------- 真實情報模式（戰爭迷霧）：情報圖與查詢函式（規格 docs/intel-plan.md，數字說明 docs/data/intel.md） ----------
   S.intel={atk:{[敵方單位 id]:紀錄},def:{…}}；紀錄＝{id,lv,c,r,t,type,dom,sz,fake}
   lv：'id' 已辨識／'contact' 接觸／'stale' 過時；c,r＝己方以為的位置；t＝最後看到的回合；
   type＝已辨識才有（contact 為 null）；dom＝大類 land／sea／air；sz＝大小級別（滿編步數）；fake＝假目標（第 5 階段）。
   經典模式（S.intelMode 不是 'fog'）：查詢函式直接用真實狀態產生 lv:'id' 的紀錄，intelUpdate 不做事。
   之後畫面、電腦 AI、參謀找敵軍時只透過這裡的函式；真實單位物件只在結算時使用。 */
const INTEL_UI=/[?&]debug=1/.test(location.search); // 除錯：window.__intel（開關本身 PR 3-3 起一律顯示）
const fogOn=()=>S.intelMode==='fog';
function intelInit(){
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
    if(gContact(u))return 'id'; // 與敵軍接觸：一律看得到並辨識（規格；不必等殺傷鏈定位）
    if(gFound(u)<=0)return null;
    return gKnown(u)?'id':'contact'; // 仍在開戰前已知的駐地：直接辨識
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
  m[u.id]=rec;S.intel.v=(S.intel.v||0)+1;
  const ob=S.intel.ob&&S.intel.ob[side]&&S.intel.ob[side][u.id];
  if(ob&&lv==='id'){ob.c=u.c;ob.r=u.r;} // 編制裡的單位：辨識到時更新最後已知位置
  return rec;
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
function intelKill(u,why){ // damage() 摧毀單位時：攻擊的一方確認戰果（★推估：直接攻擊造成的毀滅一律看得到，補給、包圍、觸雷等損失看不到）
  if(!fogOn()||!S.intel||!u||(why&&INTEL_BLIND.test(why)))return;
  const side=u.side==='atk'?'def':'atk',ob=S.intel.ob&&S.intel.ob[side];
  delete S.intel[side][u.id];
  if(ob&&ob[u.id])ob[u.id].dead=true;
  S.intel.v=(S.intel.v||0)+1;
}
function intelCount(side){const o={id:0,contact:0,stale:0};for(const r of Object.values(S.intel[side]||{}))o[r.lv]++;return o;}
function intelPhase(){ // beginPhase 呼叫：雙方各更新一次，並記錄各等級數量
  if(!fogOn())return;
  intelOB();
  intelUpdate('atk');intelUpdate('def');
  (S.intel.h=S.intel.h||[]).push({t:S.turn,ph:S.phase,atk:intelCount('atk'),def:intelCount('def')});
}
/* ---------- 電腦 AI 的敵情（PR 3-1）：電腦只用情報圖＋開戰前已知的編制，不看真實單位 ----------
   aiView(side)：經典模式＝S.units（呼叫端照舊過濾，結果與改版前相同）；真實情報模式＝side 眼中的敵軍（假棋子）：
   現行紀錄（已辨識／接觸）、過時紀錄（停在最後看到的位置）、編制裡沒看到也沒確認摧毀的單位（停在最後已知位置，★保守：視為滿編仍在）。
   假棋子 {id,side,type,hp,c,r,dom,intelQ,ref}：intelQ＝'id'／'contact'／'stale'／'est'；ref＝現行紀錄對應的真實單位（只給打擊、攻擊這類結算用）。
   假棋子不可交給 strikeable、gFound 等規則函式（會消耗命中累計）。 */
function intelOB(){ // 開戰前已知的編制：第一次更新時記下雙方存在的單位與駐地（★推估：平時情報掌握各部隊番號與駐地，不掌握戰時位置）
  if(S.intel.ob)return;
  const ob={atk:{},def:{}};
  for(const u of S.units){
    if(u.hp<=0||intelAboard(u))continue;
    ob[intelOpp(u.side)][u.id]={type:u.type,c:u.c,r:u.r,dead:false,fl:!!u.fl,cvi:u.cvi==null?null:u.cvi};
  }
  S.intel.ob=ob;
}
const AIV={o:null,k:'',l:null}; // 快取：同一份情報圖、同一個版本只算一次（不存檔；讀檔換了 S.intel 物件就失效）
function aiFake(side,o){o.side=intelOpp(side);o.dom=o.dom||intelDom(o);return o;}
function aiView(side){
  if(!fogOn()||!S.intel)return S.units;
  if(!S.intel.ob)intelOB(); // 開局（第一次情報更新前）的攻擊計畫也要用編制
  const k=side+'|'+S.turn+S.phase+'|'+(S.intel.v||0)+'|'+S.hits.length+'|'+S.units.length; // 損傷、單位增減都重算（已辨識目標的戰力跟著變）
  if(AIV.o===S.intel&&AIV.k===k)return AIV.l;
  const m=S.intel[side]||{},ob=(S.intel.ob&&S.intel.ob[side])||{},l=[];
  const live=new Map();for(const u of S.units)if(u.side!==side&&u.hp>0)live.set(u.id,u);
  for(const r of Object.values(m)){
    if(ob[r.id]&&ob[r.id].dead)continue; // 已確認摧毀
    const cur=r.lv!=='stale',ref=cur?live.get(r.id)||null:null,type=r.type||INTEL_REP[r.dom]||'inf';
    const hp=r.lv==='id'&&ref?ref.hp:(r.sz||TYPES[type].hp);
    const o=ob[r.id],kn=r.type&&o&&o.type===r.type?o:null; // 已辨識的編制單位：番號、艦隊、航艦編號已知
    l.push(aiFake(side,{id:r.id,type,hp,c:r.c,r:r.r,dom:r.dom,intelQ:r.lv,ref,fl:kn?kn.fl:null,cvi:kn?kn.cvi:null,wmag:ref&&r.lv==='id'?ref.wmag:1}));
  }
  for(const id of Object.keys(ob)){
    const o=ob[id];if(o.dead||m[id])continue;
    l.push(aiFake(side,{id:+id,type:o.type,hp:TYPES[o.type].hp,c:o.c,r:o.r,intelQ:'est',ref:null,fl:o.fl,cvi:o.cvi,wmag:1})); // ★保守：彈藥視為滿載
  }
  AIV.o=S.intel;AIV.k=k;AIV.l=l;return l;
}
const aiAlive=d=>d.intelQ?true:alive(d); // 假棋子：電腦以為還在
const aiDmg=d=>d.intelQ&&d.intelQ!=='id'?0:TYPES[d.type].hp-d.hp; // 已知的戰損（沒辨識就不知道）
const aiEffDef=d=>d.intelQ?TYPES[d.type].def+sideMod(d,'def'):effDef(d); // 假棋子不看疊放、補給等看不到的狀態
function aiEnemyAdj(k,side){ // 等同 enemyAdj，真實情報模式改數 side 眼中的敵軍
  if(!fogOn())return enemyAdj(k,side);
  const h=TER[k],R=ADJ_N();let n=0;
  for(const e of aiView(side)){if(!canHitSub(e))continue;const d=hd(h,hexOf(e));if(d>=1&&d<=R)n++;}
  return n;
}
function aiOpp(side,k,v){ // 登陸格有沒有守軍（強攻）：真實情報模式只看情報圖
  if(!fogOn())return !!v.opp;
  const h=TER[k];return aiView(side).some(e=>e.dom==='land'&&hexOf(e)===h);
}
const aiCur=d=>!d.intelQ||(d.ref&&d.intelQ!=='stale'&&alive(d.ref)); // 可以實際打擊的目標：經典＝真實單位；真實情報＝現行紀錄
const aiRef=d=>d.intelQ?d.ref:d;
/* 電腦從規則函式拿到的真實目標清單（targets、escTargets、afShipT…）：真實情報模式只留 side 情報圖上現行的紀錄（PR 3-2）。
   評分只用已辨識的兵種與戰力：沒辨識的目標用公式本身的「一般目標」值（aiVal 的 d），戰力用大小級別（紀錄的 sz＝滿編步數）。 */
function aiRec(side,t){const m=S.intel&&S.intel[side];return (m&&t&&m[t.id])||null;}
const aiSees=(side,t)=>{if(!fogOn())return true;const r=aiRec(side,t);return !!r&&r.lv!=='stale';};
const aiKnows=(side,t)=>{if(!fogOn())return true;const r=aiRec(side,t);return !!r&&r.lv==='id';};
function intelClick(u){ // 點地圖選到的單位：真實情報模式下，敵軍要在視角方情報圖上有現行紀錄（看不到的、過時標記只看資訊卡，不能選、不能打）
  const sd=intelSide();if(!u||!sd||u.side===sd)return u;
  return aiSees(sd,u)?u:null;
}
function intelMoved(side,t){ // 打擊時目標已不在情報圖記錄的位置：回傳紀錄的格子（落空），沒移動＝null
  if(!fogOn())return null;const r=aiRec(side,t);
  return r&&(r.c!==t.c||r.r!==t.r)?TER[K(r.c,r.r)]||null:null;
}
const aiOnly=(side,l)=>fogOn()?l.filter(e=>aiSees(side,e)):l;
const aiVal=(side,t,f,d)=>aiKnows(side,t)?f(t):d;
const aiHp=(side,t)=>aiKnows(side,t)?t.hp:TYPES[t.type].hp;
const aiKt=(side,t)=>aiKnows(side,t)?t.type:null; // 已知兵種（沒辨識＝null）
const aiArmed=e=>e.intelQ?true:!!(e.mag&&e.mag.asm>0); // ★保守：看不到彈藥存量的敵艦視為還有反艦飛彈
if(INTEL_UI)window.__intel=()=>({mode:S.intelMode,atk:S.intel&&S.intel.atk,def:S.intel&&S.intel.def,n:S.intel?{atk:intelCount('atk'),def:intelCount('def')}:null,h:S.intel&&S.intel.h});
/* ---------- 畫面（PR 2-1）：玩家只看到自己的情報圖 ----------
   intelSide()＝畫面視角：null＝上帝視角（經典模式、影片、觀戰、電腦對電腦）；'atk'／'def'＝只看該方的情報圖。
   visUnits()（2D 與 3D 共用）經 intelFilter 過濾：已辨識＝真實棋子；接觸／過時＝假棋子（intelQ，只有位置、大類、大小）；沒有紀錄＝不畫。 */
function intelSide(){
  if(!fogOn())return null;
  const c=S.ctrl||{};
  if(S.video||S.sim||(c.atk!=='human'&&c.def!=='human'))return null;
  return c.atk==='human'&&c.def!=='human'?'atk':c.def==='human'&&c.atk!=='human'?'def':S.phase;
}
function intelKnown(u){ // 這個單位的完整資料（兵種、戰力、射程）視角方看得到嗎
  const sd=intelSide();if(!sd||u.side===sd)return true;
  const r=intelOf(sd,u);return !!r&&r.lv==='id';
}
const INTEL_REP={land:'inf',sea:'dd',air:'heli'}; // 假棋子借用的兵種（只用來取顏色分類，畫面不顯示兵種）
function intelFake(u,r){return {id:u.id,side:u.side,type:INTEL_REP[r.dom]||'inf',hp:1,c:r.c,r:r.r,intelQ:r.lv,intelDom:r.dom,intelSz:r.sz||1,intelT:r.t,intelTy:r.type};}
function intelFilter(list,sd){
  const o=[];
  for(const u of list){
    if(u.side===sd||u.ghost){o.push(u);continue;}
    const r=intelOf(sd,u);if(!r)continue;
    o.push(r.lv==='id'?u:intelFake(u,r));
  }
  return o;
}
function intelMarkSVG(u){ // 問號標記：陸地方形、海上船形；過時的淡化並標「N 回合前」
  const [x,y]=cen(u.c,u.r),st=u.intelQ==='stale',sea=u.intelDom==='sea',k=.8+Math.min(.35,u.intelSz*.07),bx=x-9,by=y-7;
  const shape=sea?'<path class="sym" d="M'+(x-9)+' '+(by+3)+'h18l-3 7h-12z"/>':'<rect class="sym" x="'+bx+'" y="'+by+'" width="18" height="12"/>';
  const age=S.turn-u.intelT,lab=(u.intelTy?TYPES[u.intelTy].s+' ':'')+age+' 回合前';
  return '<g class="u iq'+(st?' stale':'')+'" data-k="'+K(u.c,u.r)+'" data-id="'+u.id+'" data-x="'+x.toFixed(1)+'" data-y="'+y.toFixed(1)+'"'+(st?' opacity=".5"':'')+'><g class="ui">'+
    '<g transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') scale('+(US*k).toFixed(3)+') translate('+(-x).toFixed(1)+' '+(-y).toFixed(1)+')">'+
    '<ellipse class="ush" cx="'+x+'" cy="'+(y+17)+'" rx="16" ry="5"/><rect class="uside '+u.side+'" x="'+(x-15)+'" y="'+(y-9)+'" width="30" height="28" rx="3"/>'+
    '<rect class="body '+u.side+' c'+unitCat(u.type)+'" x="'+(x-15)+'" y="'+(y-14)+'" width="30" height="29" rx="3" stroke-dasharray="3 2"/>'+shape+
    '<text class="tx" x="'+x+'" y="'+(y+6.5)+'">？</text>'+(sea?'<circle class="sea-tag" cx="'+(x+15)+'" cy="'+(y-12)+'" r="2.6"/>':'')+
    (st?'<rect x="'+(x-19)+'" y="'+(y+13)+'" width="38" height="9" rx="4.5" fill="var(--panel,#fff)" stroke="currentColor" stroke-width=".6" opacity=".9"/><text x="'+x+'" y="'+(y+19.8)+'" text-anchor="middle" font-size="6.5" font-weight="700" fill="#444">'+lab+'</text>':'')+
    '</g></g></g>';
}
function intelPickAt(k,hid){ // 資訊卡：格子 k 上視角方知道的單位（已辨識或己方），否則是接觸／過時的紀錄（只在紀錄的位置）
  const sd=intelSide(),kn=unitsAt(k).filter(x=>x.side===sd||intelKnown(x));
  if(hid){const a=kn.find(x=>x.id===hid);if(a)return {u:a};}
  if(kn.length)return {u:kn[0]};
  const rs=believedAt(sd,k).filter(r=>r.lv!=='id');
  if(rs.length)return {u:null,fq:rs.find(r=>r.id===hid)||rs[0]};
  return {u:null};
}
function intelCardHTML(r){ // 接觸／過時：資訊卡只寫知道的內容
  const DN={land:'陸上',sea:'海上',air:'空中'},st=r.lv==='stale',age=S.turn-r.t,side=intelSide()==='atk'?'def':'atk';
  return '<h2 style="color:var(--'+side+')">'+(st?'過時的情報':'不明目標')+'</h2><div class="hint">'+(DN[r.dom]||'')+'目標，大小級別 '+(r.sz||'?')+(r.type?'；先前辨識為「'+TYPES[r.type].n+'」':'；兵種、戰力不明')+
    '。'+(st?'這是 '+age+' 回合前最後看到的位置，現在可能已移動。':'目前偵測到，但還無法辨識。')+'</div>';
}

/* ---------- 戰報與快訊不洩漏（PR 2-2） ----------
   S.log 保持真實（戰後檢討、統計與基準值都讀它）；看不到這件事的一方記在 l.hs，l.alt＝只接觸到時的替代文字。
   顯示端用 logText(l)：視角方是 hs 時回傳 alt，沒有就是 null（不顯示）；上帝視角、經典模式、戰後都顯示全部。 */
const intelOpp=s=>s==='atk'?'def':'atk';
function logOnly(side,msg){log(msg,fogOn()?intelOpp(side):null);} // 只有 side 自己知道的事（動員、布雷、整補、意圖…）
function logSeen(msg,u,alt){ // 單位 u 的行動：對方情報圖至少接觸到才寫入；回傳對方是否看得到
  if(!fogOn()||!u){log(msg);return true;}
  const bl=intelOpp(u.side),r=intelOf(bl,u);
  if(r&&r.lv==='id'){log(msg);return true;}
  log(msg,bl,r&&r.lv==='contact'&&alt?alt:null);return false;
}
function logText(l){const sd=S.over?null:intelSide();return !sd||l.hs!==sd?l.msg:(l.alt||null);}
const logHidden=()=>{const sd=S.over?null:intelSide();return !!sd&&S.log.some(l=>l.hs===sd&&!l.alt);};
function intelZone(c,r){ // 情報 vs 實際：依最近的區域地點分區
  if(!TER[K(c,r)]||TER[K(c,r)].isl==='CN')return 'cn';
  if(atSea({c,r}))return 'sea';
  let b='north',bd=1e9;
  for(const z in ZONES)for(const k of ZONES[z]){const h=TER[k];if(!h)continue;const d=hd(h,{c,r});if(d<bd){bd=d;b=z;}}
  return b;
}
const INTEL_ZN={north:'北部',central:'中部',penghu:'澎湖',sea:'海上',cn:'大陸'};
function intelVsHTML(side){ // 戰後：視角方以為的敵軍分布與實際
  const real={},bel={id:{},contact:{},stale:{}},Z=Object.keys(INTEL_ZN);
  Z.forEach(z=>{real[z]=0;for(const l in bel)bel[l][z]=0;});
  for(const u of S.units)if(u.side!==side&&u.hp>0&&!intelAboard(u))real[intelZone(u.c,u.r)]++;
  for(const r of Object.values(S.intel[side]||{}))bel[r.lv][intelZone(r.c,r.r)]++;
  const row=z=>'<tr><th>'+INTEL_ZN[z]+'</th><td>'+bel.id[z]+'</td><td>'+bel.contact[z]+'</td><td>'+bel.stale[z]+'</td><td>'+real[z]+'</td></tr>';
  return '<div class="tbl"><table class="ctable"><thead><tr><th>'+SIDE[side]+'的情報（對'+SIDE[intelOpp(side)]+'）</th><th>已辨識</th><th>接觸</th><th>過時</th><th>實際</th></tr></thead><tbody>'+Z.map(row).join('')+'</tbody></table></div>'+
    '<div class="hint">過時紀錄可能是已移動或已被消滅的單位，不等於現在還在那裡；船上的旅不單獨計算。</div>';
}

/* ---------- 不明火力（PR 2-3a）：被打的一方不知道是誰打的、從哪打來（規格 docs/intel-plan.md 3.5） ---------- */
const INTEL_FIRE={cruise:40,ballistic:100}; // ★推估：來襲方位的預警距離（km）：海面掠海巡弋飛彈受雷達視距限制；彈道飛彈由預警雷達與衛星測得發射區域
const INTEL_FXCLS={msl:'cruise',salvo:'cruise',hmr:'ballistic',sub:'none',atk:'none'};
function intelHides(by){ // 攻擊者對視角方是否看不到（沒有紀錄或過時）
  const sd=intelSide();if(!sd||!by||by.side===sd)return false;
  const r=intelOf(sd,by);return !r||r.lv==='stale';
}
function intelFx(o){ // fxq 排隊時過濾：o.by＝攻擊者 id
  if(o.by===undefined)return o;
  const by=S.units.find(x=>x.id===o.by);
  const n=Object.assign({},o);delete n.by;
  if(!fogOn()||!by||!intelHides(by))return n;
  const km=INTEL_FIRE[o.cls||INTEL_FXCLS[o.t]];
  if(!km)return {t:'bang',to:o.to,hit:o.hit,tsea:o.tsea===undefined?true:o.tsea}; // 沒有方位：只有落點的爆炸
  const a=fxPos(o.from),b=fxPos(o.to),d=Math.hypot(a[0]-b[0],a[1]-b[1])||1,k=km/KM_HEX*HPX/d;
  n.fromPx=[b[0]+(a[0]-b[0])*k,b[1]+(a[1]-b[1])*k];n.air=null; // 從落點往來襲方向退 km 處出現
  return n;
}
const FIRE_KIND={cruise:'來襲飛彈（掠海）',ballistic:'來襲彈道飛彈／火箭彈'}; // ★推估：彈種可知（2-3b）：掠海飛彈進場後雷達追蹤得到彈種；彈道飛彈與火箭彈由預警雷達與衛星在發射時偵測到；來源仍然不明
const fireAlt=(t,hits,kind)=>uname(t)+' 遭'+(FIRE_KIND[kind]||'不明火力')+'攻擊'+(FIRE_KIND[kind]?'（來源不明）':'')+'：'+(hits>0?'命中'+(hits>1?' '+hits+' 枚':''):'未命中');
function logFire(msg,by,alt){ // 攻擊者開火的戰報：被打的一方沒辨識出攻擊者時改寫成 alt（遭不明火力攻擊）；接觸只知道位置，不知道兵種，也算看不到
  if(!fogOn()||!by)return log(msg);
  const r=intelOf(intelOpp(by.side),by);
  if(r&&r.lv==='id')return log(msg);
  log(msg,intelOpp(by.side),alt||'遭不明火力攻擊');
}
