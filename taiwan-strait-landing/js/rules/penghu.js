'use strict';
/* ---------- 澎湖：攻方的階段性小目標（獨立於本島三項勝利條件）----------
   占領馬公並肅清澎湖守軍＝「澎湖陷落」：戰報與重大消息、守方社會韌性 −1（和守方主動棄守澎湖相同）、攻方火力 +1／補給 +2（原本就有，見 airwar.js、sealift.js）。
   不計入本島三項條件：結算時若本島條件都沒達成但澎湖仍在攻方手上，標題為「有限戰果：奪取澎湖」（勝負方仍是守方，因為本島沒丟）。
   人類攻方在澎湖陷落時跳出一次決策：整備後繼續進攻本島，或宣布達成目標（有限戰果）。 */
const phHeld=()=>S.owner[MAGONG]==='atk'&&!S.units.some(u=>u.side==='def'&&alive(u)&&!isShip(u)&&hexOf(u).isl==='PH');
const phLimited=()=>!!(S.stats&&S.stats.penghuT)&&S.owner[MAGONG]==='atk'; // 澎湖現在仍在攻方手上
const PH_LTD={t:'有限戰果：奪取澎湖',d:()=>'攻方沒有達成本島的任何勝利條件，但在第 '+S.stats.penghuT+' 回合占領並守住了澎湖；守方守住台灣本島，澎湖失守。'};
async function penghuEval(){ // 每個階段開始檢查一次
  if(S.over||!S.stats||S.stats.penghuT||!S.started||!phHeld())return;
  S.stats.penghuT=S.turn;S.mods.resBonus=(S.mods.resBonus||0)-1;
  bigNews('澎湖陷落','攻方占領馬公並肅清澎湖守軍；澎湖成為前進基地（火力 +1、補給容量 +2），守方社會韌性 −1。這只是階段性目標：取得澎湖不等於取得本島。');
  if(!(S.ctrl&&S.ctrl.atk==='human')||S.sim||S.video||S.rec||(typeof MISSION!=='undefined'&&MISSION))return; // 關卡中不跳決策視窗
  const tv=truceVerdict('declare'),info={title:'澎湖陷落',blurb:'攻方已占領澎湖，達成階段性小目標。接下來要整備再攻本島，還是見好就收？本島三項條件目前達成 '+conditions().filter(c=>c.atk).length+' 項。',opts:[
    {id:'go',label:'整備後繼續進攻本島',desc:'澎湖作為前進基地（火力 +1、補給 +2），繼續向本島推進；本島是另一場硬仗。',est:'戰事繼續',rec:true},
    {id:'declare',label:'宣布達成目標、停止攻勢（有限戰果）',desc:'單方面宣布「階段性目標已達成」並停止攻勢；依目前控制的位置判定。',est:'結果：'+tv.t,rec:false}]};
  const o=await askTruce(info,()=>info.opts[0]);
  if(o.id==='declare')applyTruce('atk',o);
}
