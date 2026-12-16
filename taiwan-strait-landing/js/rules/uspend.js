'use strict';
/* ---------- 航艦打擊群的打擊確認面板（2026-12-11；比照台軍縱深打擊、共軍火力打擊的面板） ----------
   艦射反艦（艦隊齊射／單艦）、艦載機對艦、戰斧對地：點目標後先出面板，選火力與總枚數（或艘數），預覽對方攔截、突破與預期命中，按「確認」才發射。
   - 艦射：每艘護航艦每階段只能發射一輪（垂直發射速率限制★，沿用 shots）；總枚數由程式分配，先裝滿能射最多枚的艦，用到的艦數最少，沒用到的艦與剩下的飛彈保留。
   - 預覽用「快照→試算→還原」：對方艦艇的接戰負荷、攔截彈與累計命中（ACC）在試算後還原，不影響實際結果。 */
const USW={auto:'自動',asm:'艦射反艦',mst:'海上打擊型戰斧'};
let USPREF={wp:'auto'};
// 試算：記下對方所有艦艇的接戰狀態與 ACC，執行 fn 後還原
function usDry(side,fn){
  const us=S.units.filter(e=>e.side===side&&alive(e)),sv=us.map(e=>[e,e.chU,e.engN,e.mag?e.mag.ad:undefined,e.cpT,e.cpU]),acc=Object.assign({},ACC);
  try{return fn();}finally{sv.forEach(([e,c,n,a,t,u])=>{e.chU=c;e.engN=n;if(e.mag&&a!==undefined)e.mag.ad=a;e.cpT=t;e.cpU=u;});for(const k of Object.keys(ACC))if(!(k in acc))delete ACC[k];Object.assign(ACC,acc);}
}
function usSalvoPrev(t,n,prof){ // → {I,surv,E（預期命中枚數）,steps（約扣幾步）}
  if(n<=0)return {I:0,surv:0,E:0,steps:0};
  const r=usDry(t.side,()=>salvoCalc(t,n,false,'usPrev',prof)),cov=adCover(t).length>0||S.units.some(e=>e!==t&&e.side===t.side&&alive(e)&&(isEsc(e)||e.type==='dd')&&rd(hexOf(e),hexOf(t))<=kmH(30));
  const E=Math.min(n,r.surv*(cov?SALVO.pSeekEW:seekOf(t)));return {I:r.I,surv:r.surv,E,steps:isBigShip(t)?E/2:E};
}
// 艦射：每艘可用的火力
function usShipOpts(m,t,wp){
  const W=SHIPW[m.type],g=m.mag||{},d=rd(hexOf(m),hexOf(t)),o=[];
  if((wp==='auto'||wp==='asm')&&g.asm>0&&d<=W.asmR)o.push({k:'asm',n:Math.min(W.salvo,g.asm),nm:W.asmN});
  if((wp==='mst'||(wp==='auto'&&!o.length))&&g.mst>0&&d<=MST.R)o.push({k:'mst',n:Math.min(MST.salvo,g.mst),nm:MST.n});
  return o[0]||null;
}
function usShipPlan(P,t){ // → {plan:[{m,k,n,nm}],mx}
  const cv=S.units.find(x=>x.id===P.cv),only=P.only?S.units.find(x=>x.id===P.only):null;
  const sh=(only?[only]:volleyShooters(cv,t)).filter(m=>alive(m)&&m.shots>0&&m.mag),opts=sh.map(m=>({m,o:usShipOpts(m,t,P.wp||'auto')})).filter(x=>x.o).sort((a,b)=>b.o.n-a.o.n);
  const mx=opts.reduce((a,x)=>a+x.o.n,0);let left=Math.max(1,Math.min(P.n||mx,mx));P.n=left;const plan=[];
  for(const x of opts){if(left<=0)break;const k=Math.min(left,x.o.n);plan.push({m:x.m,k:x.o.k,n:k,nm:x.o.nm});left-=k;}
  return {plan,mx};
}
const usMix=plan=>{const mx={};plan.forEach(p=>{mx[p.nm]=(mx[p.nm]||0)+p.n;});return mx;};
// 艦載機對艦：預設枚數＝原本的自動規則（沒有防空傘時打到目標戰力的 2 倍即可）
function usCvwDef(I,t){return adCover(t).length?I.n:Math.min(I.n,Math.max(2,2*t.hp));}
function usInfo(P){
  const cv=S.units.find(x=>x.id===P.cv);if(!cv||!alive(cv))return null;
  if(P.kind==='ssn'){
    const t=S.units.find(x=>x.id===P.t);if(!t||!alive(t)||cv.acted)return null;const w=P.w,tp=w==='tp',st=tp?2:1,mx=tp?Math.min(cv.tp,SSN_TUBES)-(Math.min(cv.tp,SSN_TUBES)%2):Math.min(cv.hm,SSN_TUBES);if(mx<st)return null;
    const n=Math.max(st,Math.min(P.n||st,mx));P.n=n;const cov=!tp&&adCover(t).length>0,big=t.type==='cv'||t.type==='csg';let E,ln;
    if(cov){const R=usSalvoPrev(t,n,'魚叉');E=R.E;ln='對方防空約發射 '+R.I+' 枚攔截彈，約 '+fmt1(R.surv)+' 枚突破';}
    else{const p=tp?hkP(t):Math.max(.1,hkP(t)-.12),k=tp?n/2:n,q=1-Math.pow(1-p,k);E=p*k;ln=(tp?'每組 2 枚魚雷命中率 ':'每枚命中率 ')+'<b>'+Math.round(p*100)+'%</b>'+(k>1?'・至少命中一次 <b>'+Math.round(q*100)+'%</b>':'');}
    const html='<b>'+uname(t)+'・戰力 '+t.hp+(t.fl?' 艘':' 步')+'</b><div class="cpm">'+(tp?'重型魚雷 '+n+' 枚（'+n/2+' 組；剩 '+cv.tp+' 枚）':'魚叉飛彈 '+n+' 枚（剩 '+cv.hm+' 枚）')+'・一次接戰最多 '+SSN_TUBES+' 枚（魚雷管數★）</div>'+
      '<div class="cpm">'+ln+'</div><div class="cpm">預期命中 '+fmt1(E)+(big&&cov?'（大型艦約每 2 枚扣 1 步）':'')+'</div>'+
      '<div class="cpm cpw">開火後被反潛兵力發現並攻擊的機率約 '+Math.round(ssnDetP(cv,w)*100)+'%'+(tp?'':'（魚叉較遠，風險減半）')+'</div>';
    return {html,ok:true,n,mx,unit:'枚',step:st};
  }
  if(P.kind==='tom'){
    const sh=tomShooters(cv),mx=sh.length,nw=Math.max(1,Math.min(P.n||1,mx));P.n=nw;if(!mx)return null;const B=CNB[P.t];
    const H=cnWith(nw,'auto',()=>cnHitP(P.t)),q=1-Math.pow(1-H.p,nw),E=H.p*nw;
    const html='<b>'+B.n+'</b><div class="cpm">距離台灣約 '+H.km+' km・目標剩 '+Math.max(0,S.cn[P.t])+' 級</div>'+
      '<div class="cpm">戰斧巡弋飛彈 '+nw+' 艘齊射（每艘 '+LAM.per+' 枚，共 '+nw*LAM.per+' 枚）</div>'+
      '<div class="cpm">'+(H.IC.I?'共軍防空本階段還能接戰約 '+Math.round(H.IC.cm*H.eng)+' 次，約 '+fmt1(H.IC.surv)+' 枚突破':'共軍防空已失效')+'</div>'+
      '<div class="cpm">每波命中率 <b>'+Math.round(H.p*100)+'%</b>'+(nw>1?'・至少命中一次 <b>'+Math.round(q*100)+'%</b>・預期命中 '+fmt1(E)+' 次':'')+'</div>'+
      (S.cn[P.t]<=0?'<div class="cpm cpw">⚠ 目標已癱瘓，命中會浪費</div>':'')+
      '<div class="cpm cpw">⚠ 對大陸本土打擊會升高衝突：每波讓中方累積 '+(usIdx()<2?'0.25':'0.5')+' 次回擊（對象是美日基地與部隊），大陸的民間與經濟損失也會增加</div>';
    return {html,ok:true,n:nw,mx,unit:'艘'};
  }
  const t=S.units.find(x=>x.id===P.t);if(!t||!alive(t))return null;
  const hpTxt=uname(t)+'・戰力 '+t.hp+(t.fl?' 艘':' 步')+(isBigShip(t)?'（大型艦：約每 2 枚命中扣 1 步）':'');
  if(P.kind==='cvw'){
    const I=cvwManualInfo(cv);if(!I||I.n<=0)return null;if(!P.n)P.n=usCvwDef(I,t);const n=Math.max(1,Math.min(P.n,I.n));P.n=n;
    const R=usSalvoPrev(t,n,I.c.nm),cov=adCover(t).length>0;
    const html='<b>'+hpTxt+'</b><div class="cpm">'+I.c.n+'艦載機・'+I.c.nm+' '+n+' 枚（本回合份額 '+I.n+' 枚）</div>'+
      '<div class="cpm">'+(cov?'對方防空約發射 '+R.I+' 枚攔截彈，約 '+fmt1(R.surv)+' 枚突破':'目標不在防空傘下，全部突破')+'</div>'+
      '<div class="cpm">預期命中 <b>'+fmt1(R.E)+'</b> 枚・約扣 '+fmt1(R.steps)+(t.fl?' 艘':' 步')+'</div>'+
      (R.steps>t.hp+.5?'<div class="cpm cpw">⚠ 預期傷害超過目標剩餘戰力，可以減少枚數留給其他目標</div>':'')+
      (cov?'<div class="cpm">在防空傘下，打擊機可能被擊落（參數為推估）</div>':'');
    return {html,ok:true,n,mx:I.n,unit:'枚'};
  }
  const {plan,mx}=usShipPlan(P,t),n=plan.reduce((a,p)=>a+p.n,0);if(!mx)return {html:'<b>'+hpTxt+'</b><div class="cpm cpw">選的火力打不到這個目標（射程外或已用完）</div>',ok:false,n:0,mx:0,unit:'枚'};
  const mix=usMix(plan),R=usSalvoPrev(t,n,mix),ships=plan.map(p=>TYPES[p.m.type].s+' '+p.n+' 枚'+(p.k==='mst'?'（戰斧）':'')).join('、');
  const html='<b>'+hpTxt+'</b><div class="cpm">'+Object.entries(mix).map(([k,v])=>k+' '+v+' 枚').join('＋')+'（最多 '+mx+' 枚）</div>'+
    '<div class="cpm">發射：'+ships+'；每艘本階段只能發射一輪，沒用到的艦保留</div>'+
    '<div class="cpm">對方防空約發射 '+R.I+' 枚攔截彈，約 '+fmt1(R.surv)+' 枚突破</div>'+
    '<div class="cpm">預期命中 <b>'+fmt1(R.E)+'</b> 枚・約扣 '+fmt1(R.steps)+(t.fl?' 艘':' 步')+'（齊射模型，參數為推估）</div>'+
    (R.steps>t.hp+.5?'<div class="cpm cpw">⚠ 預期傷害超過目標剩餘戰力，可以減少枚數</div>':'');
  return {html,ok:n>0,n,mx,unit:'枚'};
}
function usPendSync(){
  let el=document.getElementById('usPend');const P=S.usPend;
  const on=P&&humanTurn()&&!S.over&&(P.kind==='tom'?S.mode==='tom':P.kind==='ssn'?S.mode==='ssn':(S.mode==='volley'||S.mode==='cvw')),I=on?usInfo(P):null;
  if(!I){if(el)el.hidden=true;if(P&&!I)S.usPend=null;return;}
  if(!el){el=document.createElement('div');el.id='usPend';document.body.appendChild(el);if(typeof pendDrag==='function')pendDrag(el);}
  el.hidden=false;
  el.innerHTML=I.html+'<div class="padh">◀ ▶ 選擇　▲ ▼ 換列　✕ 按下　○ 取消</div><div class="cpb cpx"><button class="ghost" id="usPendDn"'+(I.n<=(I.step||1)?' disabled':'')+'>−</button><span class="cpn">'+I.n+' '+I.unit+'</span><button class="ghost" id="usPendUp"'+(I.n>=I.mx?' disabled':'')+'>＋</button>'+
    (P.kind==='ship'?'<button class="ghost" id="usPendWp">火力：'+USW[P.wp||'auto']+'</button>':'')+'</div><div class="cpb"><button class="ghost" id="usPendNo">取消</button><button id="usPendGo"'+(I.ok?'':' disabled')+'>確認發射</button></div>';
  document.getElementById('usPendNo').onclick=()=>{S.usPend=null;render();};
  const st=I.step||1;document.getElementById('usPendDn').onclick=()=>{P.n=Math.max(st,(P.n||st)-st);render();};
  document.getElementById('usPendUp').onclick=()=>{P.n=Math.min(Math.max(st,I.mx),(P.n||st)+st);render();};
  const wb=document.getElementById('usPendWp');if(wb)wb.onclick=()=>{const ord=['auto','asm','mst'];P.wp=ord[(ord.indexOf(P.wp||'auto')+1)%3];USPREF.wp=P.wp;P.n=0;render();};
  document.getElementById('usPendGo').onclick=()=>usFire(P);
}
function usFire(P){
  const cv=S.units.find(x=>x.id===P.cv);if(!cv)return;
  if(P.kind==='ssn'){const t=S.units.find(x=>x.id===P.t);if(t)ssnFire(cv,t,{w:P.w,n:P.n});}
  else if(P.kind==='tom'){const nw=Math.min(P.n||1,tomShooters(cv).length);cnWith(nw,'auto',()=>{for(let i=0;i<nw;i++)allyTomahawk(cv,P.t);});}
  else{const t=S.units.find(x=>x.id===P.t);if(!t||!alive(t))return;
    if(P.kind==='cvw')cvwManual(cv,t,P.n);
    else{const {plan}=usShipPlan(P,t);if(!plan.length)return;fireVolleyPlan(plan,t);}}
  S.usPend=null;S.mode=null;S.volOnly=null;if(typeof tgtDone==='function')tgtDone();render();
}
// 依分配表發射（每艘一輪）：同一套齊射模型
function fireVolleyPlan(plan,t){
  let n=0;const names=[],mix={};
  for(const p of plan){const m=p.m;m.mag[p.k]-=p.n;n+=p.n;mix[p.nm]=(mix[p.nm]||0)+p.n;m.shots=0;m.acted=true;m.revealed=true;names.push(TYPES[m.type].s);fxq({t:'hmr',by:m.id,cls:'cruise',from:[m.c,m.r],to:[t.c,t.r],hit:false,atc:true});}
  if(!n)return false;
  const r=salvoHit(t,n,'salvo:'+plan[0].m.side+'>'+t.type,undefined,mix),steps=r.steps;
  logFire(SIDE[plan[0].m.side]+(plan.length>1?'艦隊協同齊射（':'艦射（')+names.join('、')+'）共 '+n+' 枚反艦飛彈攻擊 '+uname(t)+'：對方防空發射 '+r.I+' 枚攔截彈，約 '+Math.round(r.surv*10)/10+' 枚突破，命中 '+r.hits+' 枚'+salvoStepTxt(t,steps,'，未造成重創')+'（齊射模型，參數為推估）',plan[0].m,fireAlt(t,r.hits,'cruise'));
  if(steps)damage(t,steps,plan.length>1?'艦隊齊射':'艦射反艦飛彈');
  checkInstant();return true;
}
