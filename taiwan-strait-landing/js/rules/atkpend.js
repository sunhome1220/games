'use strict';
/* ---------- 共軍火力打擊：確認面板與多包齊射（飽和攻擊） ----------
   點目標先出面板：選包數（一次齊射）與火力種類，預覽守方防空還能接戰多少、突破多少、預期命中；確認後 N 包同時發射。
   守方防空接戰量有限（每階段、每營），攔截彈庫存也會用完：一次打得越多，後面的包越容易突破；同一目標命中數超過它剩餘的步數／跑道就浪費了。
   預覽用「快照→試算→還原」，不會動到實際攔截彈與庫存。 */
let ATKPREF={n:1,wp:'auto'}; // 記住上次的包數與火力：連續打擊時只要按確認
const ATKW={auto:'自動',g:'空軍／巡弋',s:'短程彈道',r:'長程火箭'};
// ---- 艦射對地巡弋飛彈（人類攻方手動）：護航艦（055／052D）的巡弋飛彈不再自動併入火力點，改由玩家選艦、選目標發射；每艘每回合一次，每次 LAM.per 枚＝1 包 ----
const lamManual=()=>!!S.ctrl&&S.ctrl.atk==='human'&&!S.sim&&!S.video;
const lamShooters=()=>S.units.filter(e=>e.side==='atk'&&isEsc(e)&&alive(e)&&e.mag&&e.mag.lam>=LAM.per&&e.lamT!==S.turn);
function lamWrap(P,fn){ // 把「火力點、火力包」暫時換成艦射巡弋飛彈：沿用同一套攔截、命中、傷害計算；回傳 {r,used}
  const sh=lamShooters(),n0=sh.length,keep={fire:S.fire,fpk:S.fpk};S.fire=n0;S.fpk={g:n0,s:0,r:0,hs:0};let r,used=0;
  try{r=fn();}finally{used=n0-Math.max(0,S.fire);S.fire=keep.fire;S.fpk=keep.fpk;}
  return {r,used,sh};
}
function lamSpend(sh,used){for(let i=0;i<used&&i<sh.length;i++){sh[i].mag.lam-=LAM.per;sh[i].lamT=S.turn;}if(used>0)log('艦射對地巡弋飛彈：'+used+' 艘護航艦各發射 '+LAM.per+' 枚');}
function adSnap(h){ // 防空狀態快照：回傳還原函式
  const us=S.sam?samCov(h,'bm'):[],sv=us.map(u=>[u,{...u.mag},u.chU,u.emitT]),ai=S.adI?{...S.adI}:null,al=S.adLeft;
  return ()=>{sv.forEach(([u,m,c,e])=>{u.mag=m;u.chU=c;u.emitT=e;});if(ai)S.adI=ai;S.adLeft=al;if(S.sam)samAgg();P_adFix();};
}
function adChLeft(h){ // 守方防空本階段還能接戰的來襲枚數（涵蓋該目標的營加總；沒有防空棋子時用全台接戰量）
  return S.sam?samCov(h,'bm').reduce((a,u)=>a+samChLeft(u),0):Math.max(0,S.adLeft||0);
}
function atkMax(h,wp){ // 一次齊射最多幾包（受剩餘火力點數與指定火力的存量限制）
  const F=S.fpk||{g:S.fire,s:0,r:0},r=rktOK(h)?(F.r||0):0;
  return Math.max(0,Math.min(S.fire,wp==='g'?F.g||0:wp==='s'?F.s||0:wp==='r'?r:(F.g||0)+(F.s||0)+r));
}
function atkTarget(P){ // → {t,h,kind,k}
  if(P.af){const h=TER[P.af];return h?{h,kind:'af',k:P.af}:null;}
  const t=S.units.find(x=>x.id===P.u);return t&&alive(t)?{t,h:hexOf(t),kind:'unit'}:null;
}
function atkInfo(P){if(P&&P.lam&&!P._in){P._in=1;try{return lamWrap(P,()=>atkInfo(P)).r;}finally{P._in=0;}}
  const T=atkTarget(P);if(!T)return null;const {t,h,kind}=T,wp=P.wp||'auto',mx=atkMax(h,wp),nw=Math.max(1,Math.min(P.n||1,mx||1));P.n=nw;
  const soft=kind==='af'?false:(!covered(h)&&!(t.type==='ssm'||t.type==='hmr'||t.type==='mlrs')||atSea(t)),mob=kind==='unit'&&isLch(t);
  const found=kind==='af'?afCap(T.k)>0:(!mob||lchFound(t,'bm')>0)&&(!isLocG(t)||gFound(t)>0);
  const dry={F:{...(S.fpk||{g:S.fire,s:0,r:0})},fire:S.fire},rs=adSnap(h),cap0=adChLeft(h),ps=[],ws={g:0,s:0,r:0};let sv=0,tot=0,hs=0;
  try{
    const need=kind==='af'?(S.sead?4:5):Math.min(6,Math.max(2,STRIKE_NEED+terrCover(h)-((S.mods.strikeEase&&S.mods.strikeEase[S.turn])||0)));
    for(let i=0;i<nw;i++){const pk=fireTake(h,soft,false,wp,dry);if(!pk)break;ws[pk.k]++;if(pk.hs)hs++;
      const PM=kind==='af'?pkgMod(pk,h,null):pkgMod(pk,h,t),n=pk.n||0;
      if(n){sv+=n*PM.m;tot+=n;}
      ps.push(Math.max(0,Math.min(1,(mob?lchKillP(pk):pNeed(need))*PM.m)));}
  }finally{rs();}
  const E=ps.reduce((a,b)=>a+b,0),q=1-ps.reduce((a,b)=>a*(1-b),1);
  let left=null,leftU='';
  if(kind==='af'){left=Math.max(0,Math.round(afCap(T.k)*10)/10);}
  else if(mob){left=Math.max(0,t.locN||0);leftU='輛發射車';}
  else{left=Math.max(0,t.hp);leftU=t.fl?'艘':'步';}
  const leftT=kind==='unit'&&!mob?hpTxt(t):left+' '+leftU;
  const wn=[ws.g?(P.lam?'艦射巡弋飛彈 '+ws.g+' 艘（各 '+LAM.per+' 枚）':ATKW.g+' '+ws.g+' '+pkU()):'',ws.s?ATKW.s+' '+ws.s+' '+pkU()+'（'+ws.s*MSL.srbmPer+' 枚）':'',ws.r?ATKW.r+' '+ws.r+' '+pkU()+'（'+ws.r*MSL.rktPer+' 枚）':''].filter(Boolean).join('＋');
  const nm=kind==='af'?(TER[T.k].name||'機場'):uname(t)+'（'+hname(h)+'）';
  const waste=kind==='unit'&&!mob&&nw>1&&E>left?'<div class="cpm cpw">⚠ 目標只剩 '+(kind==='unit'&&!mob&&plainT()?'戰力 ':'')+leftT+'，預期命中 '+fmt1(E)+' 次，超過的命中會浪費（飽和攻擊用較多的彈換較高的突破率）</div>':'';
  const info=!found?(kind==='af'?'這座機場的跑道已全毀':'本階段尚未偵獲此發射陣地的真實發射車，無法攻擊'):'';
  const ad=tot>0&&!covered(h)?'目標不在守方防空飛彈的保護範圍內（攔截只保護機場、港口、城市與防空陣地一帶），來襲 '+tot+' 枚全部突破；命中率差異主要來自這一點':tot>0?'目標在守方防空保護範圍內：本階段還能接戰約 '+Math.round(cap0)+' 枚，來襲 '+tot+' 枚，約 '+fmt1(sv)+' 枚突破':(hs&&!tot?'東風-17 不受攔截':'此打擊'+pkU()+'不受攔截（巡弋飛彈、炸彈或高超音速滑翔體）');
  const html='<b>'+nm+'</b><div class="cpm">'+(kind==='af'?afTxt(T.k):(mob?'剩 '+left+' 輛已偵獲發射車':'戰力 '+leftT))+'</div>'+
    '<div class="cpm">'+(wn||'沒有可用的火力')+(nw>1?'（'+nw+' '+pkU()+'齊射）':'')+'</div>'+
    '<div class="cpm">'+ad+'</div>'+
    '<div class="cpm">'+(nw===1?'命中率 <b>'+Math.round((ps[0]||0)*100)+'%</b>':'各'+pkU()+'命中率 '+ps.map(x=>Math.round(x*100)+'%').join('、')+'・至少命中一次 <b>'+Math.round(q*100)+'%</b>・預期命中 '+fmt1(E)+' 次')+'</div>'+waste+
    (info?'<div class="cpm cpw">'+info+'</div>':'')+
    '<div class="cpm">'+(P.lam?'還有 '+S.fire+' 艘護航艦可發射（每艘每回合一次）':(plainT()?'本階段還能發射 '+S.fire+' 組':'本階段還剩 '+S.fire+' 點火力'))+'</div>';
  return {html,ok:!!wn&&found&&S.fire>0,nw,mx,wp,T};
}
function atkPendSync(){ // 每次重繪時更新面板
  let el=document.getElementById('atkPend');
  if(S.lamOn&&S.mode!=='strike')S.lamOn=false;
  const on=S.atkPend&&humanTurn()&&S.phase==='atk'&&S.mode==='strike'&&!S.over,I=on?atkInfo(S.atkPend):null;
  if(!I){if(el)el.hidden=true;if(S.atkPend&&!on)S.atkPend=null;return;}
  if(!el){el=document.createElement('div');el.id='atkPend';document.body.appendChild(el);if(typeof pendDrag==='function')pendDrag(el);}
  el.innerHTML=I.html+'<div class="padh">◀ ▶ 選擇　▲ ▼ 換列　✕ 按下　○ 取消</div><div class="cpb cpx"><button class="ghost" id="atkPendDn"'+(I.nw<=1?' disabled':'')+'>− '+pkU()+'</button><span class="cpn">'+I.nw+' '+pkU()+'</span><button class="ghost" id="atkPendUp"'+(I.nw>=I.mx?' disabled':'')+'>＋ '+pkU()+'</button>'+(S.atkPend.lam?'':'<button class="ghost" id="atkPendWp">火力：'+ATKW[I.wp]+'</button>')+'</div><div class="cpb"><button class="ghost" id="atkPendNo">取消</button><button id="atkPendGo"'+(I.ok?'':' disabled')+'>確認打擊'+(I.nw>1?' ×'+I.nw:'')+'</button></div>';el.hidden=false;
  const P=S.atkPend,sv=()=>{ATKPREF={n:P.n||1,wp:P.wp||'auto'};};
  document.getElementById('atkPendNo').onclick=()=>{S.atkPend=null;render();};
  document.getElementById('atkPendDn').onclick=()=>{P.n=Math.max(1,(P.n||1)-1);sv();render();};
  document.getElementById('atkPendUp').onclick=()=>{P.n=Math.min(Math.max(1,I.mx),(P.n||1)+1);sv();render();};
  const wb=document.getElementById('atkPendWp');if(wb)wb.onclick=()=>{const ord=['auto','g','s','r'];let w=P.wp||'auto';for(let i=0;i<4;i++){w=ord[(ord.indexOf(w)+1)%4];if(w==='auto'||atkMax(I.T.h,w)>0)break;}P.wp=w;sv();render();};
  document.getElementById('atkPendGo').onclick=()=>{sv();atkFire(P);};
}
function atkFire(P){if(P.lam){const o=lamWrap(P,()=>atkFire0(P));lamSpend(o.sh,o.used);if(!lamShooters().length)S.mode=null;render();return;}atkFire0(P);}
function atkFire0(P){ // 確認：N 包依序發射（防空接戰量與攔截彈逐包消耗＝同時到達的飽和）
  const I=atkInfo(P);if(!I||!I.ok)return;const nw=I.nw,wp=P.wp||'auto',T=I.T;let fired=0;
  if(nw>1)log('共軍對 '+(T.kind==='af'?(TER[T.k].name||'機場'):uname(T.t))+' 一次齊射 '+nw+' '+pkU()+'（'+ATKW[wp]+'）');
  for(let i=0;i<nw&&S.fire>0;i++){
    if(T.kind==='af'){if(!strikeAirfield(T.k,wp))break;}
    else{const t=S.units.find(x=>x.id===P.u);
      if(!t||!alive(t)){const h=T.h,pk=fireTake(h,false,false,wp);if(!pk)break;S.stats.fire++;log('火力打擊 '+hname(h)+'：目標已被前面的打擊'+pkU()+'摧毀，這一'+pkU()+'浪費');continue;}
      if(!strike(t,wp))break;}
    fired++;}
  if(S.fire<=0||!fired)S.mode=null;
  S.atkPend=null;render();
}
