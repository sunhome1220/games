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
