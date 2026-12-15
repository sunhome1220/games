'use strict';
/* ---------- 關卡：72 小時奪取澎湖（攻方） ----------
   用主遊戲 2026 年的兵力與規則（武器數字不為關卡調整）；你指揮攻方，6 回合（每回合約 12 小時，共 72 小時）內奪下馬公，並撐過一次守方階段。
   攻擊軸線設為「先取澎湖再攻本島」（optAxP=2，沿用主遊戲選項）：陸戰旅開局負責澎湖方向。
   評星門檻（第 4 回合、運輸船損失 30%、旅損失 3 個）是出題者的設定（★推估），不是史料。結局是假設情境。說明見 docs/missions/penghu.md。 */
const PH_LIMIT=6;
const phMagong=()=>S.owner[SPOT.magong]==='atk';
MISSION_DEFS.penghu={
  title:'72 小時奪取澎湖',
  sum:'指揮共軍，6 回合內奪下馬公並守住，作為攻台跳板。',
  cfg:{optMode:'play',optSide:'atk',optEra:'2026',optT:'8',optNews:'2',optAxP:'2'},
  brief:'澎湖扼守台灣海峽中線，是攻台的前進跳板：拿下馬公，就多了一座港口與機場，補給線也縮短一半。守軍是澎湖防衛指揮部，島上有步兵、戰車、飛彈與防空，集中在馬公一帶；澎湖本身只有 4 個陸地格，沒有縱深。<br>你指揮攻方，在 72 小時（6 個回合）內奪下馬公，並撐過一次守方階段的反擊。最近的兩棲部隊離澎湖約 160 km，要先過海，再搶灘。',
  goal:'第 '+PH_LIMIT+' 回合結束前，奪下馬公（格子由攻方控制），並撐過一次守方階段。',
  stars:'★ 奪下並守住馬公；★★ 第 4 回合前（含）奪下；★★★ 再加運輸船損失不超過 30% 且攻方旅損失不超過 3 個（★推估）',
  tips:['澎湖只有 4 個陸地格，守軍集中在馬公：先用飛彈、空襲與火力削弱，再讓兩棲旅與陸戰旅搶灘。',
    '浪高超過 1.25 m 搶灘會吃虧；天氣差的回合先壓制，等浪低再上岸。',
    '運輸船是慢速目標，空優還沒到手時最容易被打；提早登陸的代價是運輸船損失，會影響評星。',
    '奪下之後守方會反擊：馬公要有部隊守住，才算撐過這個守方階段。'],
  note:'本關沿用主遊戲的規則與 2026 年的兵力，武器數字沒有為了關卡調整。評星門檻是出題者的設定（★推估），結局是假設情境：拿下澎湖不等於取得本島。',
  seen:null,t0:null,hold:null,
  init(){this.seen=new Set();this.t0={L:S.stats.lstSunk||0,C:S.stats.cvySunk||0,B:((S.stats.bdeLost||{}).atk)||0};this.hold=null;},
  loss(){const s=this.seen?this.seen.size:0,sunk=(S.stats.lstSunk||0)-this.t0.L+(S.stats.cvySunk||0)-this.t0.C;return {s,sunk,r:s?Math.min(1,sunk/s):0,b:(((S.stats.bdeLost||{}).atk)||0)-this.t0.B};},
  check(){
    if(!this.seen)this.init();
    for(const u of S.units)if(u.side==='atk'&&(u.type==='lst'||u.type==='ro'||u.type==='cvy'))this.seen.add(u.id);
    if(!phMagong()){this.hold=null;return null;}
    if(this.hold==null)this.hold=S.turn;
    if(S.turn<=this.hold)return null; // 要撐過一次守方階段
    const L=this.loss(),early=this.hold<=4,clean=L.r<=.3&&L.b<=3,st=1+(early?1:0)+(early&&clean?1:0);
    return {t:'奪下並守住馬公',stars:st,d:'第 '+this.hold+' 回合奪下馬公，撐過了守方的反擊。<br><b>（假設情境）</b>澎湖只是跳板：本島的守軍、空優與海上運補還沒解決，拿下澎湖不等於取得本島。',extra:this.debrief(L,st)};
  },
  debrief(L,st){
    return '<div class="mgoal"><b>澎湖</b>'+misList(['馬公：'+(phMagong()?'守住（第 '+this.hold+' 回合奪下）':'未佔領'),'澎湖守軍：'+(S.units.filter(u=>u.side==='def'&&alive(u)&&!isShip(u)&&hexOf(u).isl==='PH').length?'尚有殘存':'已肅清')])+'</div>'+
      '<div class="mgoal"><b>運輸船損失</b>：派出約 '+L.s+' 艘，損失 '+L.sunk+' 艘（'+Math.round(L.r*100)+'%）'+(L.r>.3?'，超過 30%':'')+'</div>'+
      '<div class="mgoal"><b>攻方旅損失</b>：'+L.b+' 個'+(L.b>3?'，超過 3 個':'')+'</div>'+
      '<div class="wz-note">'+(st<3?'第 4 回合前奪下、運輸船損失 ≤30%、旅損失 ≤3 個可以拿到更多星。':'')+'</div>';
  },
  skip:{label:'從第 2 回合開始',desc:'第 2 回合攻方階段（第一波打擊之後）',at:side=>side==='atk'&&S.turn>=2},
  phase(side){
    if(side==='atk'&&S.turn>PH_LIMIT){const r=this.check();if(r){missionWin(r);return true;}endGame('第 '+PH_LIMIT+' 回合結束，馬公沒有奪下並守住，任務失敗。','atk','任務失敗');return true;}return false;},
  lose(early){return {d:(early||'未能在時限內奪下馬公。')+'<br>馬公：'+(phMagong()?'已佔領，但沒撐過守方的反擊':'未佔領')+'。可以試試先用飛彈與空襲削弱守軍，浪低時再讓兩棲旅與陸戰旅搶灘。'};}
};
