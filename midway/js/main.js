'use strict';
/* ---------- 播放、介面 ---------- */
const MWM={S:null,acc:0,speed:2,auto:true,acam:true,cards:true,replay:null,camSeen:new Set(),logN:0,pick:null,last:0,wall:0,frac:0};
const MW_SPEEDS=[0,2,8,30];   // 遊戲分鐘／真實秒
const $=id=>document.getElementById(id);

function mwmCfg(sd,i){const p=MW_PRESETS[sd][i];return {cv:p.cv,esc:p.esc,wpn:p.wpn,doct:p.doct,name:p.name};}
/* 玩家配置好的艦隊 vs 電腦從預設方案挑一套（依種子） */
function mwmStartPlayer(cfg,side,seed){
  seed=seed||Math.floor(Math.random()*1e6);MWS.seed=seed;MWM.player=side;MWM.lastCfg={cfg,side,seed};
  const foe=mwFoe(side),c={};c[side]=cfg;c[foe]=mwmCfg(foe,seed%MW_PRESETS[foe].length);c.dist=MWS.dist;
  mwmBegin(c,seed);
}
/* 除錯：雙方都用預設方案（上帝視角） */
function mwmStart(j,u,seed){MWM.player=null;mwmBegin({J:mwmCfg('J',j),U:mwmCfg('U',u),dist:MWS.dist},seed||Math.floor(Math.random()*1e6));}
function mwmBegin(cfg,seed){
  MWM.S=mwNew(cfg,seed);mwmHuman();
  MWM.acc=0;MWM.logN=0;MWM.replay=null;$('cardW').hidden=true;MWM.camSeen.clear();MWM.overAt=MWM.calmAt=null;MWM.frac=0;MWM.pick=null;$('log').innerHTML='';$('end').hidden=true;
  $('setupW').hidden=true;$('god').checked=!MWM.player;MWM.god=!MWM.player;
  document.querySelector('[data-view=J]').textContent=MWM.player?(MWM.player==='J'?'我方艦隊':'敵方艦隊'):'日方艦隊';
  document.querySelector('[data-view=U]').textContent=MWM.player?(MWM.player==='U'?'我方艦隊':'敵方艦隊'):'美方艦隊';
  mw3Clouds(MWM.S);mwvBuild(MWM.S);mwfxReset();mwmTick(0);
  if(MWM.player){MWM.pick={fleet:MWM.player};MWC.tgt.copy(mwvPos(MWM.S,0,MWM.pick));MWC.dist=9000;MWC.pitch=0.3;}else mwmView('all',true);
}
function mwmStep(){
  const S=MWM.S;
  for(const sd of Object.values(S.sides)){sd.px=sd.x;sd.py=sd.y;sd.ph=sd.hdg;}
  for(const g of S.groups){g.px=g.x;g.py=g.y;}
  mwStep(S);
}
/* 攻擊隊接近目標時放慢到接近實速（1 秒≈15 秒） */
function mwmHot(S){
  return S.groups.some(g=>g.kind==='strike'&&(g.st==='attack'||(g.st!=='return'&&g.st!=='hold'&&g.st!=='form'&&mwD(g,S.sides[mwFoe(g.side)])<25)));
}
/* 攻擊時鏡頭自動飛過去：攻擊隊進入目標 25 公里內時，飛到被攻擊的艦隊，從側面看攻擊隊飛進來（每波一次） */
function mwmAutoCam(S){
  for(const g of S.groups){
    if(g.kind!=='strike'||MWM.camSeen.has(g.id)||g.st==='return'||g.st==='hold'||g.st==='form')continue;
    const foe=S.sides[mwFoe(g.side)];if(mwD(g,foe)>=25)continue;
    MWM.camSeen.add(g.id);
    if(MWM.player&&!MWM.god&&foe.id!==MWM.player&&!mwvSeen(S,MWM.player).fleet)continue;
    const t=mwvPos(S,MWM.frac,{fleet:foe.id}),a=mwW(g.x,g.y,0).sub(t).setY(0).normalize();
    const c=a.clone().applyAxisAngle(new THREE.Vector3(0,1,0),2.0);   // 鏡頭在攻擊方向的斜後側，看得到機群從遠處飛來
    MWM.pick={fleet:foe.id};MWC.follow=null;mwcFlyTo(t,2600,0.13,Math.atan2(c.x,c.z));
    mwmMsg('空襲來了：鏡頭轉到'+(foe.id===MWM.player?'我方':MWM.player?'敵方':MW_SIDES[foe.id].name)+'艦隊（上方「跟拍空襲」可關閉）');
  }
}
/* ---------- 重大決策卡 ---------- */
function mwmHuman(){   // 玩家方是否由玩家自己選卡；關掉時正在等的卡交給指揮官
  const S=MWM.S;if(!S)return;S.human={};
  if(MWM.player&&MWM.cards)S.human[MWM.player]=true;
  if(S.wait&&!S.human[S.wait.side]){mwAnswer(S,mwAiPick(S,S.sides[S.wait.side],S.wait.card));$('cardW').hidden=true;}
}
function mwmCardCtx(S,w){
  const c=w.ctx,sd=S.sides[w.side],foe=S.sides[mwFoe(w.side)];
  const guns=x=>x.ships.filter(s=>!s.sunk).reduce((a,s)=>a+s.gun,0);
  if(w.card==='jstrike'||w.card==='ustrike'){const ready=Object.entries(sd.air).filter(([k])=>MW_PLANES[k].role!=='S').map(([k,a])=>MW_PLANES[k].short+' '+(a.ready+a.prep.reduce((x,p)=>x+p.n,0))).join('、');return '敵艦隊距離約 '+c.d+' km。艦上可用：'+ready+'。';}
  if(w.card==='lost')return '攻擊隊 '+c.n+' 架；敵方可能有 '+foe.ships.filter(s=>!s.sunk&&!s.cv).length+' 艘護衛艦在附近。';
  if(w.card==='cap')return '來襲約 '+c.n+' 架：俯衝轟炸機 '+c.D+'、魚雷機 '+c.T+'、戰鬥機 '+c.F+'。';
  if(w.card==='dc')return '「'+mwCV(sd).name+'」火勢'+(c.fire<1?'局部':c.fire<2?'嚴重':'非常嚴重，再不處理會失控')+'。';
  if(w.card==='dusk')return '敵艦隊估計在 '+c.d+' km 外。火砲：我方 '+guns(sd)+'、敵方 '+guns(foe)+'。';
  return '';
}
function mwmCard(S){
  const w=S.wait;
  if(MWM.replay&&MWM.replay[w.card]&&w.opts.includes(MWM.replay[w.card])){mwAnswer(S,MWM.replay[w.card]);return;}   // 「同一場再看一次」照上次的選擇
  if(!$('cardW').hidden&&MWM.cardShown===w)return;
  MWM.cardShown=w;
  const C=MW_CARDS[w.card];
  let h='<span class="tag">重大決策・'+mwHHMM(S.t)+'</span><h2>'+C.title+'</h2><p class="situ">'+C.situ+'</p><p class="ctx">'+mwmCardCtx(S,w)+'</p>';
  for(const k of w.opts){const o=C.opts[k];h+='<button class="card" data-pick="'+k+'"><b>'+o.name+'</b><small>'+o.desc+'</small></button>';}
  h+='<details><summary>史實上怎麼做？</summary><p class="hist">'+C.hist+'</p></details>';
  h+='<p class="foot">遊戲暫停中。上方「決策選卡」取消勾選，就交給指揮官依戰術自動決定。</p>';
  $('cardBody').innerHTML=h;$('cardW').hidden=false;
  $('cardBody').querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{$('cardW').hidden=true;mwAnswer(S,b.dataset.pick);});
}
function mwmTick(dt){
  const S=MWM.S;if(!S)return;
  let rate=MW_SPEEDS[MWM.speed];
  const hot=MWM.auto&&mwmHot(S);if(hot&&rate>0.25)rate=0.25;
  MWM.rate=S.over?0:rate;
  $('slow').hidden=!(hot&&MW_SPEEDS[MWM.speed]>0.25);
  if(!S.over){
    MWM.acc+=dt*rate;
    let n=0;while(MWM.acc>=1&&!S.over&&!S.wait&&n<60){MWM.acc-=1;mwmStep();n++;if(S.wait)MWM.acc=1;}
    if(S.wait)mwmCard(S);
    if(S.over)MWM.acc=1;
  }
  MWM.frac=Math.min(1,MWM.acc);
  if(MWM.acam)mwmAutoCam(S);
  $('clock').textContent=mwHHMM(Math.min(S.t-1+MWM.frac,MW_END));
  mwmLog();
  // 結束時若空襲動畫還在播，先播完（最多 30 秒）再顯示結果
  if(S.over&&$('end').hidden){
    if(MWM.overAt==null)MWM.overAt=performance.now();
    const busy=typeof MWFX!=='undefined'&&MWFX.anims.some(A=>A.planes||A.objs&&A.objs.length);
    if(busy)MWM.calmAt=null;else if(MWM.calmAt==null)MWM.calmAt=MWM.wall;
    if(performance.now()-MWM.overAt>30000||MWM.calmAt!=null&&MWM.wall-MWM.calmAt>2.5)mwmEnd();
  }
}
function mwmLog(){
  const S=MWM.S,box=$('log');
  while(MWM.logN<S.log.length){
    const l=S.log[MWM.logN++];
    if(!mwmLogVis(l))continue;
    const d=document.createElement('div');
    d.className='ll '+(l.side||'n')+' '+(l.kind||'');
    d.innerHTML='<b>'+mwHHMM(l.t)+'</b> '+(l.side?'<i>'+MW_SIDES[l.side].flag+'</i>':'')+l.msg;
    box.appendChild(d);
  }
  box.scrollTop=box.scrollHeight;
}
/* 指揮官看得到的紀錄：我方與中立；敵方只看得到起火、沉沒、失能（上帝視角全部） */
function mwmLogVis(l){return MWM.god||!MWM.player||!l.side||l.side===MWM.player||['fire','sink','out','end'].includes(l.kind);}
function mwmEnd(){
  $('endBody').innerHTML=mwrHTML(MWM.S,MWM.player);
  $('again').hidden=!MWM.lastCfg;$('end').hidden=false;
}
function mwmView(k,instant){
  const S=MWM.S;if(!S)return;
  if(k==='all'){
    const J=S.sides.J,U=S.sides.U,m=mwW((J.x+U.x)/2,(J.y+U.y)/2,0),d=Math.hypot(J.x-U.x,J.y-U.y)*1000;
    MWC.follow=null;mwcFlyTo(m,Math.max(1.5e5,d*1.1),1.0);if(instant)MWC.fly.t=1;
  }else if(MWM.player&&!MWM.god&&k!==MWM.player&&!mwvSeen(S,MWM.player).fleet){
    const c=S.sides[MWM.player].contact;
    if(c){MWM.pick=null;mwcFlyTo(mwW(c.x,c.y,0),6e4,0.6);mwmMsg('敵艦隊目前不在視線內，飛到最後回報的位置（'+mwHHMM(c.t)+'）。');}
    else mwmMsg('還沒發現敵艦隊。');
  }else{MWM.pick={fleet:k};mwcFlyTo(mwvPos(S,MWM.frac,MWM.pick),9000,0.3);}
}
function mwmMsg(t){const m=$('msg');m.textContent=t;m.hidden=false;clearTimeout(m._t);m._t=setTimeout(()=>m.hidden=true,3500);}
function mwmSpeed(i){MWM.speed=i;document.querySelectorAll('#spd button').forEach((b,j)=>b.classList.toggle('on',j===i));}

function mwmLoop(now){
  const dt=MWM.last?Math.min(0.1,(now-MWM.last)/1000):0;MWM.last=now;MWM.wall+=dt;
  mwmTick(dt);
  const S=MWM.S;
  if(S){const me=MWM.god?null:MWM.player;mwvSync(S,MWM.frac,me);mw3Time(Math.min(S.t-1+MWM.frac,MW_END));
    mwfxFrame(S,MWM.speed?dt:0,me,me?mwvSeen(S,me).fleet:true);}
  const fp=S&&MWM.pick?mwvPos(S,MWM.frac,MWM.pick):null;
  if(MWM.pick&&!fp)MWM.pick=null;
  mwmDrift(fp);
  mwcStep(dt,fp);
  mw3Frame(S?S.t:0,MWM.wall);
  requestAnimationFrame(mwmLoop);
}
/* 鏡頭追蹤艦隊時，遊戲時間是真實的幾十倍，船相對海面滑得飛快、看久眼睛累。
   讓海面（和煙、水花等粒子）跟著被追蹤的目標漂移，只留下「真實速度」的相對運動。 */
function mwmDrift(fp){
  const key=MWM.pick?JSON.stringify(MWM.pick):'';
  if(fp&&MWM.dLast&&MWM.dKey===key&&MWM.rate>0){
    const dx=fp.x-MWM.dLast.x,dz=fp.z-MWM.dLast.z,k=1-1/(60*MWM.rate);   // 60×rate＝每真實秒經過的遊戲秒數
    if(dx*dx+dz*dz<4e6&&k>0){const mx=dx*k,mz=dz*k;MW3.drift.x+=mx;MW3.drift.y+=mz;
      if(typeof MWFX!=='undefined'&&MWFX.smoke)for(const ps of [MWFX.smoke,MWFX.fire,MWFX.water])for(const o of ps.P){o.p[0]+=mx;o.p[2]+=mz;}}
  }
  MWM.dLast=fp?fp.clone():null;MWM.dKey=key;
}
function mwmResize(){const c=$('cv');mw3Resize(c.clientWidth,c.clientHeight);}

window.addEventListener('load',()=>{
  const cv=$('cv');mw3Init(cv);mwfxInit();mwmResize();window.addEventListener('resize',mwmResize);
  mwsInit();
  $('again').onclick=()=>{const c=MWM.lastCfg,rp=MWM.S&&MWM.S.picks;$('end').hidden=true;mwmStartPlayer(c.cfg,c.side,c.seed);MWM.replay=rp&&MWM.player?Object.assign({},rp[MWM.player]):null;};
  $('again2').onclick=()=>{const c=MWM.lastCfg;$('end').hidden=true;mwmStartPlayer(c.cfg,c.side,0);};
  try{MWM.cards=localStorage.getItem('mw-cards')!=='0';}catch(e){}
  $('cards').checked=MWM.cards;
  $('cards').onchange=e=>{MWM.cards=e.target.checked;try{localStorage.setItem('mw-cards',MWM.cards?'1':'0');}catch(e){}mwmHuman();};
  $('reset').onclick=()=>{$('end').hidden=true;MWM.S=null;MWS.step=0;mwsRender();$('setupW').hidden=false;};
  $('god').onchange=e=>{MWM.god=e.target.checked;$('log').innerHTML='';MWM.logN=0;};
  document.querySelectorAll('#spd button').forEach((b,i)=>b.onclick=()=>mwmSpeed(i));
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>mwmView(b.dataset.view));
  $('auto').onchange=e=>MWM.auto=e.target.checked;
  try{MWM.acam=localStorage.getItem('mw-acam')!=='0';}catch(e){}
  $('acam').checked=MWM.acam;
  $('acam').onchange=e=>{MWM.acam=e.target.checked;try{localStorage.setItem('mw-acam',MWM.acam?'1':'0');}catch(e){}};
  $('logT').onclick=()=>document.body.classList.toggle('nolog');
  mwcBind(cv,(x,y)=>{if(!MWM.S)return;const p=mwvPick(x,y,cv.clientWidth,cv.clientHeight);if(p){MWM.pick=p;mwcFlyTo(mwvPos(MWM.S,MWM.frac,p),p.group?15000:6000,0.35);}});
  mw3Time(60);MWC.dist=2e4;MWC.pitch=0.12;
  const q=new URLSearchParams(location.search);
  if(q.has('dist'))MWS.dist=+q.get('dist');
  if(q.has('auto'))mwmStart(+q.get('j')||0,+q.get('u')||0,+q.get('seed')||0);
  requestAnimationFrame(mwmLoop);
  if(q.has('debug'))window.__mw={mwAnswer,MWFX,mwfxAttack,MWM,MWC,MW3,MWS,mwmStep,mwmView,mwvSync,mw3Time,mwmStartPlayer};
});
