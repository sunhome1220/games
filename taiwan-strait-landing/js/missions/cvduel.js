'use strict';
/* ---------- 關卡：中美航艦對決（玩家指揮美軍航艦打擊群） ----------
   用主遊戲 2026 年的兵力與規則（武器數字不為關卡調整）；情境：美國開戰即全面介入，兩支美軍航艦打擊群已在台灣以東待命。
   玩家只操作美日盟軍（航艦、護航艦、潛艦）；台灣國軍由電腦依規則行動（missionDefAuto）。限時 5 回合（★推估）。 */
function cvduelDef(id,usFirst){return {
  title:'中美航艦對決',lvl:usFirst?'簡易':'標準',
  cfg:{optMode:'play',optSide:'def',optEra:'2026',optT:'8',optNews:'2',optFx:'full',optAlly:'player',optSubCtl:'manual'},
  side:'美軍',
  sum:usFirst?'美軍先出手：指揮兩支美軍航艦，重創共軍航艦。':'指揮兩支美軍航艦，撐過東風飛彈第一擊，重創共軍航艦。',
  brief:(usFirst?'【簡易版：美軍先制】兩支美軍航艦在第 1 回合守方階段才進入戰區，你先出手。<br>':'【標準版】共軍先發動戰爭：開戰第一波（第 1 回合攻方階段）是奇襲，對已在戰區的美軍航艦立即生效，你要撐過第一擊再反擊。<br>')+'<b>同時開火</b>：除了開戰奇襲，同一回合內雙方打到艦艇的傷害都在回合結束時才一起生效，被打中的船當回合仍能還擊。<br>'+'共軍遼寧艦、山東艦兩個航艦群在台灣東方約 300 km 活動，掩護登陸並封鎖東面海域。美國開戰即全面介入，<b>兩支美軍航艦打擊群</b>已在台灣以東約 700 km 的菲律賓海待命。<br>你指揮美軍航艦、護航艦與攻擊潛艦；<b>台灣國軍由電腦指揮</b>。共軍會用東風-21D／26 反艦彈道飛彈、艦載機與潛艦獵殺美軍航艦。',
  goal:'第 5 回合結束前，把任一艘共軍航艦打到失去戰力（重創或沉沒）才算成功；美軍航艦全數失能或沉沒時，若還沒有共軍航艦失能即失敗，已有則立刻結算。<br>★＝任一艘共軍航艦失能；★★＝再加上美軍航艦都沒有失能；★★★＝再加上擊沉任一艘共軍航艦，或共軍航艦全部失能。共軍航艦沉沒或全數失能時任務立刻結束，否則打到第 5 回合結束才結算。',
  stars:'★ 共軍航艦失能；★★ 且美軍航艦無一失能；★★★ 且擊沉一艘（或全部失能）',
  tips:['美軍艦載機作戰半徑約 720 km，再加上 LRASM 約 360 km：不必靠近，就能在東風飛彈與共軍艦載機較難觸及的距離出手。',
    '靠太近會進入共軍艦載機與反艦飛彈範圍；東風-21D／26 射程更遠，躲不掉，只能靠護航艦攔截與分散。',
    '攻擊潛艦（維吉尼亞級）的魚雷打航艦最有效，但要接近到約 60 km 內；先削掉護航艦，飛彈更容易突破防空。',
    '艦載機要自己下令：點選美軍航艦，按「艦載機對艦」再點目標；沒派出的艦載機在階段結束時不會自動出擊（護航艦、潛艦沒下令的仍由電腦代打）。',
    '航艦重創後還能繼續打到沉沒；但自己的航艦一旦失能，★★ 就沒了。'],
  note:'本關沿用主遊戲的規則與 2026 年的兵力，武器數字沒有為了關卡調整；兩支美軍航艦開局即在場、限時 5 回合是關卡情境（★推估）。結算是假設情境，不是對真實戰局的預測。',
  ids:null,us:null,warned:null,
  init(){const cvs=S.units.filter(u=>u.type==='cv'&&u.side==='atk');this.ids=cvs.map(u=>u.id);this.nm={};cvs.forEach(u=>{this.nm[u.id]=u.cvi!=null&&AIR.CV[u.cvi]?AIR.CV[u.cvi].n:'共軍航艦';});this.warned={};this.us={};},
  usTrack(){uscPieces().forEach(u=>{if(!this.us[u.id])this.us[u.id]=csgName(csgIdx(u.fid||'csg'));});const f=uscPieces()[0];if(f&&!this.focused){this.focused=1;setTimeout(()=>mapCenterK(K(f.c,f.r)),50);}}, // 美軍航艦第一次出現：地圖對準它（太平洋），不停在台灣 // 美軍航艦進場時記下（沉沒後棋子就不在了）
  usState(){const ids=Object.keys(this.us),us=ids.map(id=>S.units.find(x=>x.id==id&&alive(x)));return {ids,us,dead:us.map(u=>!u),crip:us.map(u=>!u||cvOOA(u))};},
  state(){const us=this.ids.map(id=>S.units.find(x=>x.id===id)),dead=us.map(u=>!u||!alive(u)),crip=us.map((u,i)=>dead[i]||u.hp<=1);
    return {dead,crip,nC:crip.filter(Boolean).length,nD:dead.filter(Boolean).length};},
  res(final){
    const st=this.state();if(!st.nC)return null;const top=st.nD>0||st.nC===this.ids.length;if(!top&&!final)return null;
    const U=this.usState(),usOK=!U.crip.some(Boolean),stars=1+(usOK?1:0)+(usOK&&top?1:0);
    const names=this.ids.map((id,i)=>st.crip[i]?cvName(this.nm[id]||'共軍航艦')+(st.dead[i]?'沉沒':'重創失能'):null).filter(Boolean).join('、');
    const usTxt=usOK?'美軍航艦全部保有戰力。':U.ids.filter((id,i)=>U.crip[i]).map(id=>this.us[id]+(U.dead[U.ids.indexOf(id)]?'沉沒':'失能')).join('、')+'，最多只有 ★。';
    return {t:(st.nD?'擊沉':'重創')+'共軍航艦',stars,d:'第 '+S.turn+' 回合：'+names+'。'+usTxt+(top?'':'（時限到，結算）'),extra:cvduelDebrief(this)};},
  check(){
    if(!this.ids)this.init();this.usTrack();
    if(!this.ids.length)return null;
    const st=this.state();
    st.crip.forEach((c,i)=>{const id=this.ids[i];if(c&&!this.warned[id]){this.warned[id]=1;toast(cvName(this.nm[id]||'共軍航艦')+(st.dead[i]?'沉沒':'已失能')+'！繼續打到沉沒或讓全部共軍航艦失能可拿 ★★★。',6000);}});
    const U=this.usState();
    if(U.ids.length&&U.crip.every(Boolean)&&!this.lost){this.lost=1;if(st.nC)return this.res(true);setTimeout(()=>{if(!MISSION.done&&!S.over)endGame('美軍航艦全數失去戰力，任務失敗。','atk','任務失敗');},1800);return null;} // 已有共軍航艦失能就以 ★ 結算
    U.ids.forEach((id,i)=>{if(U.crip[i]&&!this.warned['us'+id]){this.warned['us'+id]=1;toast(this.us[id]+(U.dead[i]?'沉沒':'失能')+'：★★ 以上已無法達成',5000);}});
    return this.res(false);
  },
  phase(side){
    if(side===(usFirst?'def':'atk')&&S.turn===1&&!this.ready){this.ready=1;S.fx.reach.US[3]=S.turn-4;} // 情境：兩支美軍航艦打擊群已在菲律賓海（標準版：開戰時就在，共軍第一波先打；美軍先制：第 1 回合守方階段才進場）；第 3 支仍在本土，時限內不會抵達
    if(side==='atk'&&S.turn>5){const r=this.res(true);if(r){missionWin(r);return true;}endGame('第 5 回合結束，共軍航艦仍保有戰力，任務失敗。','atk','任務失敗');return true;}return false;},
  focusK(){const f=uscPieces()[0];return f?K(f.c,f.r):null;}, // 第 1 回合玩家階段開始：地圖對準美軍航艦
  simulFire:true,surprise:!usFirst, // 艦艇火力同時結算（傷害在回合結束才生效）；標準版第 1 回合攻方階段是開戰奇襲，立即生效
  defAuto:true, // 台灣國軍由電腦指揮（玩家只操作美日盟軍）
  cvwManual:true, // 沒派出的艦載機不在階段結束時自動出擊：要玩家下令
  lose(early){return {extra:cvduelDebrief(this),d:(early||'未能在時限內重創共軍航艦。')+'<br>可以試試讓艦載機先削弱護航艦、再集中 LRASM 齊射，或派攻擊潛艦接近航艦；標準版要分散兩支航艦、持續移動，降低被反艦彈道飛彈定位的機率。'};}
};}
MISSION_DEFS.cvduel=cvduelDef('cvduel',false);
MISSION_DEFS.cvduel_us=cvduelDef('cvduel_us',true);
// 結算：雙方航艦的狀況（取自戰局實際紀錄）
function cvduelDebrief(D){
  const H=(S.hits||[]).filter(h=>h.type==='cv'&&h.side==='atk'),by={};H.forEach(h=>{by[h.why]=(by[h.why]||0)+1;});
  const U=D.usState(),usL=U.ids.map((id,i)=>D.us[id]+(U.dead[i]?'沉沒':U.crip[i]?'重創失能':'保有戰力（'+(plainT()?cvSt(U.us[i].hp,mhpOf(U.us[i])):'剩 '+U.us[i].hp+' 步')+'）'));
  const cvL=(D.ids||[]).map(id=>{const u=S.units.find(x=>x.id===id&&alive(x));return cvName(D.nm[id]||'共軍航艦')+(!u?'沉沒':u.hp<=1?'重創失能':'保有戰力（'+(plainT()?cvSt(u.hp,mhpOf(u)):'剩 '+u.hp+' 步')+'）');});
  const escLost=(S.stats.escLost||{}).atk||0;
  return '<div class="mgoal"><b>美軍航艦</b>'+misList(usL.length?usL:['未進場'])+'</div>'+
    '<div class="mgoal"><b>共軍航艦</b>'+misList(cvL.concat(Object.keys(by).length?['命中：'+Object.entries(by).map(([w,n])=>w+' '+n+' 次').join('、')]:[]).concat(['共軍護航艦損失 '+escLost+' 艘']))+'</div>';
}
