'use strict';
/* ---------- 關卡：擊沉共軍航艦（守方） ----------
   用主遊戲 2026 年的兵力與規則（武器數字不為關卡調整）；限時 4 回合內把任一艘共軍航艦打到失去戰力（重創或沉沒）。
   結局「攻方暫停攻台」是假設情境：損失航艦的政治與軍事衝擊很大，但是否因此放棄攻台沒有可靠依據。 */
MISSION_DEFS.carrier={
  title:'航艦打擊',
  sum:'美日不介入，4 回合內靠國軍自己把共軍航艦打到失能。',
  cfg:{optMode:'play',optSide:'def',optEra:'2026',optT:'8',optNews:'2',optFx:'none'},
  brief:'共軍兩個航艦群（遼寧艦、山東艦）在台灣東側海域活動，掩護登陸並從東面夾擊。航艦是共軍的指標性資產，每艘約 2,500 名官兵，周圍有 055、052D、054A 護航艦的多層防空與反潛。<br>你指揮台灣守方，而且<b>美日全程不介入（台灣孤軍）</b>：沒有美軍的偵察與目標資料，航艦要靠自己找、自己打。在攻方登陸台灣之前，把航艦打到失去戰力。',
  goal:'第 4 回合結束前，把任一艘共軍航艦打到失去戰力（重創或沉沒）才算成功。<br>★＝任一艘失能；★★＝再加上台北與四個主要港口（基隆、台北港、台中港、高雄）仍由守方控制；★★★＝再加上擊沉任一艘，或所有航艦都失能。航艦沉沒或全數失能時任務立刻結束，否則打到第 4 回合結束才結算。',
  stars:'★ 任一艘失能；★★ 且台北與主要港口都守住；★★★ 且擊沉任一艘（或全部航艦失能）',
  tips:['潛艦（劍龍級、海鯤）的重型魚雷是打航艦最有效的武器，但要先接近到約 60 km 內；護航艦越多，命中率越低。',
    '空軍「攻擊船團」用空射反艦飛彈，岸置雄風與艦隊齊射也能打；航艦在護航艦防空範圍內，飛彈要先被攔截，同時打的枚數越多越能突破。',
    '先打掉護航艦，削弱航艦的防空與反潛。',
    '沒有美軍情報：航艦的位置要靠自己的偵察。失能之後可以繼續打到沉沒，但台北與港口不能丟，否則最多只有 ★。'],
  note:'本關沿用主遊戲的規則與 2026 年的兵力，武器數字沒有為了關卡調整；調高難度的是情境（美日不介入）與評分條件（要守住台灣、要擊沉）。結局「攻方暫停攻台」是假設情境，不是對真實戰局的預測。',
  skip:{label:'從第 2 回合開始',desc:'第 2 回合守方階段（開戰第一波之後）',at:side=>side==='def'&&S.turn>=2},
  ids:null,warned:null,
  init(){const cvs=S.units.filter(u=>u.type==='cv'&&u.side==='atk');this.ids=cvs.map(u=>u.id);this.warned={};this.snap={CV:JSON.parse(JSON.stringify(S.stats.cvUse||{})),UB:JSON.parse(JSON.stringify(S.stats.useBy||{})),U:Object.assign({},S.stats.use||{}),F:Object.assign({},S.stats.fired||{}),P:Object.assign({},S.pools),TW:S.air?S.air.TW:0,PLA:S.air?S.air.PLA:0,ships:S.units.filter(u=>u.fl&&alive(u)).reduce((a,u)=>a+u.hp,0)};this.nm={};cvs.forEach(u=>{this.nm[u.id]=u.cvi!=null&&AIR.CV[u.cvi]?AIR.CV[u.cvi].n:'共軍航艦';});}, // 開局時航艦棋子還沒擺上前不算；先記下艦名（沉沒後棋子就不在了）
  state(){ // 各艦失能／沉沒；守住＝台北與四個主要港口都不在攻方手上
    const us=this.ids.map(id=>S.units.find(x=>x.id===id)),dead=us.map(u=>!u||!alive(u)),crip=us.map((u,i)=>dead[i]||u.hp<=1);
    return {us,dead,crip,nC:crip.filter(Boolean).length,nD:dead.filter(Boolean).length,held:S.owner[TAIPEI]!=='atk'&&PORTS.every(k=>S.owner[k]!=='atk')};},
  starsOf(top,held){return 1+(held?1:0)+(top&&held?1:0);},
  res(final){ // final＝時限到：有任一艘失能就過關；否則要沉沒或全部失能才提前結束
    const st=this.state();if(!st.nC)return null;const top=st.nD>0||st.nC===this.ids.length;if(!top&&!final)return null;
    const stars=this.starsOf(top,st.held),t=S.turn,ids=this.ids,k=st.dead.findIndex(Boolean)>=0?st.dead.findIndex(Boolean):st.crip.findIndex(Boolean),nm=this.nm[ids[k]]||'共軍航艦';
    const names=ids.map((id,i)=>st.crip[i]?cvName(this.nm[id]||'共軍航艦')+(st.dead[i]?'沉沒':'重創失能'):null).filter(Boolean).join('、');
    return {t:(st.nD?'擊沉':'重創')+'航艦',stars,d:'第 '+t+' 回合：'+names+'。'+(st.held?'台北與主要港口仍在守方手上。':'但台北或主要港口已落入攻方手中，最多只有 ★。')+(top?'':'（時限到，結算）'),extra:carrierDebrief(nm,t,stars)};},
  check(){
    if(!this.ids||!this.ids.length)this.init();
    if(!this.ids.length)return null;
    const st=this.state();
    st.crip.forEach((c,i)=>{const id=this.ids[i];if(c&&!this.warned[id]){this.warned[id]=1;toast(cvName(this.nm[id]||'共軍航艦')+(st.dead[i]?'沉沒':'已失能')+'！繼續打到沉沒或讓全部航艦失能可拿 ★★★；守住台北與主要港口才有 ★★ 以上。',6000);}});
    return this.res(false);
  },
  phase(side){
    if(side==='atk'&&S.turn>4){const r=this.res(true);if(r){missionWin(r);return true;}endGame('第 4 回合結束，共軍航艦仍保有戰力，任務失敗。','atk','任務失敗');return true;}return false;},
  lose(early){if(!this.ids)this.init();return {d:(early||'未能在時限內重創航艦。')+'<br>可以試試先讓潛艦接近航艦、集中空軍與岸置飛彈同時齊射，或先打掉護航艦。',extra:(this.ids||[]).map(id=>carrierDebrief(this.nm[id]||'共軍航艦',S.turn,0)).join('')};}
};

// 航艦的通稱：遼寧艦、山東艦、福建艦（內部記錄仍用「遼寧」「山東」「福建」）
const cvName=nm=>({'遼寧':'遼寧艦','山東':'山東艦','福建':'福建艦'})[nm]||nm;
// 結算：只寫攻擊這支航艦隊的雙方付出與損失（取自戰局實際紀錄；以任務開始時的存量為基準）
function carrierDebrief(nm,t,st){
  const D=MISSION_DEFS.carrier.snap||{},H=(S.hits||[]).filter(h=>h.type==='cv'&&h.side==='atk'&&h.cvn===nm),by={};H.forEach(h=>{by[h.why]=(by[h.why]||0)+1;});
  const C=(S.stats.cvUse||{})[nm]||{use:{},by:{},fired:{},air:0},C0=(D.CV||{})[nm]||{use:{},by:{},fired:{},air:0};
  const byW=k=>{const d=misDiff(C.by[k],C0.by[k]||{});return d.length?'（'+d.map(([w,v])=>w+' '+v).join('、')+'）':'';};
  const u=misDiff(C.use,C0.use).map(([k,v])=>k+' '+v+' 次'+byW(k)),f=misDiff(C.fired,C0.fired),tot=f.reduce((a,x)=>a+x[1],0),air=Math.round((C.air||0)-(C0.air||0));
  const i=AIR.CV.findIndex(c=>c.n===nm),wing=S.air&&i>=0?Math.max(0,AIR.CV[i].f-S.air.cvF[i]):0,escLost=(S.stats.escLost||{}).atk||0,sunk=H.some(h=>h.dead);
  return '<div class="mgoal"><b>我方付出</b>'+misList((u.length?u:['沒有出動紀錄']).concat(tot?['飛彈 '+tot+' 枚（'+f.map(([w,v])=>w+' '+v).join('、')+'）']:[]).concat(['被擊落戰機 '+air+' 架']))+'</div>'+
    '<div class="mgoal"><b>共軍損失</b>'+misList([cvName(nm)+(()=>{const cu=S.units.find(x=>x.type==='cv'&&x.cvi!=null&&AIR.CV[x.cvi]&&AIR.CV[x.cvi].n===nm);return sunk||!cu||!alive(cu)?'沉沒':cu.hp<=1?'重創失能':cu.hp<mhpOf(cu)?'受損（剩 '+pctU(cu)+'% 戰力）':'未受損';})()+(Object.keys(by).length?'（'+Object.entries(by).map(([w,n])=>w+' 命中 '+n+' 次').join('、')+'）':''),'艦載機約 '+wing+' 架','護航艦 '+escLost+' 艘'])+'</div>';
}
