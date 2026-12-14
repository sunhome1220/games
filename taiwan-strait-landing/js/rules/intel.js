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
const intelTrue=u=>({id:u.id,lv:'id',c:u.c,r:u.r,t:S.turn,type:u.type,dom:intelDom(u),sz:TYPES[u.type].hp,fake:false}); // 經典模式：真實狀態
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
function intelUpdate(side){ // 每個階段開始時更新 side 的情報圖（偵測、辨識、過時）：PR 1-2 實作
  if(!fogOn())return;
}
