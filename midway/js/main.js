'use strict';
/* ---------- 播放、介面 ---------- */
const MWM={S:null,acc:0,speed:2,auto:true,logN:0,pick:null,last:0,wall:0,frac:0};
const MW_SPEEDS=[0,2,8,30];   // 遊戲分鐘／真實秒
const $=id=>document.getElementById(id);

function mwmCfg(sd,i){const p=MW_PRESETS[sd][i];return {cv:p.cv,esc:p.esc,wpn:p.wpn,doct:p.doct};}
function mwmStart(){
  const seed=+$('seed').value||Math.floor(Math.random()*1e6);$('seed').value=seed;
  MWM.S=mwNew({J:mwmCfg('J',+$('pJ').value),U:mwmCfg('U',+$('pU').value)},seed);
  MWM.acc=0;MWM.logN=0;MWM.frac=0;MWM.pick=null;$('log').innerHTML='';$('end').hidden=true;$('start').hidden=true;
  mw3Clouds(MWM.S);mwvBuild(MWM.S);mwmTick(0);
  mwmView('all',true);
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
function mwmTick(dt){
  const S=MWM.S;if(!S)return;
  let rate=MW_SPEEDS[MWM.speed];
  const hot=MWM.auto&&mwmHot(S);if(hot&&rate>0.25)rate=0.25;
  $('slow').hidden=!(hot&&MW_SPEEDS[MWM.speed]>0.25);
  if(!S.over){
    MWM.acc+=dt*rate;
    let n=0;while(MWM.acc>=1&&!S.over&&n<60){MWM.acc-=1;mwmStep();n++;}
    if(S.over)MWM.acc=1;
  }
  MWM.frac=Math.min(1,MWM.acc);
  $('clock').textContent=mwHHMM(Math.min(S.t-1+MWM.frac,MW_END));
  mwmLog();
  if(S.over&&$('end').hidden)mwmEnd();
}
function mwmLog(){
  const S=MWM.S,box=$('log');
  while(MWM.logN<S.log.length){
    const l=S.log[MWM.logN++],d=document.createElement('div');
    d.className='ll '+(l.side||'n')+' '+(l.kind||'');
    d.innerHTML='<b>'+mwHHMM(l.t)+'</b> '+(l.side?'<i>'+MW_SIDES[l.side].flag+'</i>':'')+l.msg;
    box.appendChild(d);
  }
  box.scrollTop=box.scrollHeight;
}
function mwmEnd(){
  const S=MWM.S,w=S.winner;
  $('endT').textContent=w==='draw'?'平手':MW_SIDES[w].name+'獲勝';
  $('endD').textContent=(S.byScore?'依戰果計分　':'')+'日方 '+S.score.J+'：美方 '+S.score.U;
  $('end').hidden=false;
}
function mwmView(k,instant){
  const S=MWM.S;if(!S)return;
  if(k==='all'){
    const J=S.sides.J,U=S.sides.U,m=mwW((J.x+U.x)/2,(J.y+U.y)/2,0),d=Math.hypot(J.x-U.x,J.y-U.y)*1000;
    MWC.follow=null;mwcFlyTo(m,Math.max(1.5e5,d*1.1),1.0);if(instant)MWC.fly.t=1;
  }else{MWM.pick={fleet:k};mwcFlyTo(mwvPos(S,MWM.frac,MWM.pick),6000,0.35);}
}
function mwmSpeed(i){MWM.speed=i;document.querySelectorAll('#spd button').forEach((b,j)=>b.classList.toggle('on',j===i));}

function mwmLoop(now){
  const dt=MWM.last?Math.min(0.1,(now-MWM.last)/1000):0;MWM.last=now;MWM.wall+=dt;
  mwmTick(dt);
  const S=MWM.S;
  if(S){mwvSync(S,MWM.frac);mw3Time(Math.min(S.t-1+MWM.frac,MW_END));}
  const fp=S&&MWM.pick?mwvPos(S,MWM.frac,MWM.pick):null;
  if(MWM.pick&&!fp)MWM.pick=null;
  mwcStep(dt,fp);
  mw3Frame(S?S.t:0,MWM.wall);
  requestAnimationFrame(mwmLoop);
}
function mwmResize(){const c=$('cv');mw3Resize(c.clientWidth,c.clientHeight);}

window.addEventListener('load',()=>{
  const cv=$('cv');mw3Init(cv);mwmResize();window.addEventListener('resize',mwmResize);
  for(const sd of ['J','U'])MW_PRESETS[sd].forEach((p,i)=>{const o=document.createElement('option');o.value=i;o.textContent=MW_CV[p.cv].name+'｜'+p.name;$('p'+sd).appendChild(o);});
  $('pU').value=0;$('seed').value=Math.floor(Math.random()*1e6);
  $('go').onclick=mwmStart;$('again').onclick=()=>{$('end').hidden=true;$('start').hidden=false;};
  document.querySelectorAll('#spd button').forEach((b,i)=>b.onclick=()=>mwmSpeed(i));
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>mwmView(b.dataset.view));
  $('auto').onchange=e=>MWM.auto=e.target.checked;
  $('logT').onclick=()=>document.body.classList.toggle('nolog');
  mwcBind(cv,(x,y)=>{if(!MWM.S)return;const p=mwvPick(x,y,cv.clientWidth,cv.clientHeight);if(p){MWM.pick=p;mwcFlyTo(mwvPos(MWM.S,MWM.frac,p),p.group?15000:6000,0.35);}});
  mw3Time(60);MWC.dist=2e4;MWC.pitch=0.12;
  const q=new URLSearchParams(location.search);
  if(q.has('auto')){$('pJ').value=+q.get('j')||0;$('pU').value=+q.get('u')||0;if(q.get('seed'))$('seed').value=q.get('seed');mwmStart();}
  requestAnimationFrame(mwmLoop);
  if(q.has('debug'))window.__mw={MWM,MWC,MW3,mwmStep,mwmView,mwvSync,mw3Time};
});
