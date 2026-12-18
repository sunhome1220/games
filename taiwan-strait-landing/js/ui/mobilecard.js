'use strict';
/* 手機浮動資訊卡（自 fx.js 拆出） */
/* ---------- 手機：點選資訊改成地圖上的小浮動卡片（可拖曳、可關閉，位置記在這台裝置） ---------- */
let UCmin=false;try{UCmin=localStorage.getItem('tsl-ucard-min')==='1';}catch(e){}
const UC={closedKey:null,key:null,min:UCmin};
function ucSetMin(v){UC.min=v;try{localStorage.setItem('tsl-ucard-min',v?'1':'0');}catch(e){}syncUCard();}
// 桌機（2026-12-10 起）也預設用可拖曳的浮動視窗；可按卡片上的「⇲」固定回右側欄，側欄的「↗ 浮動視窗」再切回來（記在這台裝置）
let UCdock=false;try{UCdock=localStorage.getItem('tsl-ucard-dock')==='1';}catch(e){}
const ucNarrow=()=>matchMedia('(max-width:960px)').matches;
const UC_LAND='(max-width:960px) and (orientation:landscape) and (max-height:540px)';
const ucLand=()=>matchMedia(UC_LAND).matches;
function ucDockSync(){
  const cd=$('#ucard'),on=!!(cd&&!cd.hidden&&ucLand()),was=document.body.classList.contains('ucdock');
  document.body.classList.toggle('ucdock',on);
  if(on&&!was&&S.sel&&!S.sel.ghost)requestAnimationFrame(()=>ucSelVis());
}
function ucSelVis(){
  const u=S.sel,w=document.querySelector('.mapwrap');if(!u||!w||typeof mapCenterK!=='function')return;
  const g=document.querySelector('#map [data-id="'+u.id+'"]'),r=w.getBoundingClientRect();
  if(g){const b=g.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;if(x>r.left+20&&x<r.right-20&&y>r.top+20&&y<r.bottom-20)return;}
  mapCenterK(K(u.c,u.r));
}
try{matchMedia(UC_LAND).addEventListener('change',()=>{ucPlace();ucDockSync();});}catch(e){}
const ucFloat=()=>ucNarrow()||!UCdock;
function ucSetDock(v){UCdock=v;try{localStorage.setItem('tsl-ucard-dock',v?'1':'0');}catch(e){}if(v){const b=$('#ucBody'),el=$('#info');if(b&&el&&b.innerHTML){el.innerHTML=b.innerHTML;b.innerHTML='';}$('#ucard').hidden=true;$('#ucChip').hidden=true;}UC.key=null;render();}
function syncUCard(){
  const el=$('#info'),cd=$('#ucard');if(!cd)return;
  if(!ucFloat()){cd.hidden=true;$('#ucChip').hidden=true;if(el.innerHTML&&!el.querySelector('#ucUndock')&&(el.querySelector('h2')||el.querySelector('.stats'))){el.insertAdjacentHTML('afterbegin','<button class="lnk" id="ucUndock" style="float:right" title="改成可拖曳的浮動視窗">↗ 浮動視窗</button>');$('#ucUndock').onclick=()=>ucSetDock(false);}return;}
  const fresh=el.innerHTML!=='',src=fresh?el:$('#ucBody'),has=!!(src.querySelector('h2')||src.querySelector('.stats'));
  const key=(FARSEL&&!S.sel?'far:'+FARSEL:S.sel?'u'+S.sel.id:S.hoverId?'u'+S.hoverId:S.hover?(S.baseSel===S.hover?'b':'h')+S.hover:'')+'|'+S.turn;
  if(key!==UC.key){UC.key=key;UC.closedKey=null;}
  const chip=$('#ucChip');
  if(!has&&ucLand()&&document.body.classList.contains('gp')&&!cd.hidden&&UC.closedKey!==key)return; // 手把游標掃到沒有資訊的地方：卡片留著（收起會讓地圖變寬、游標下的目標跟著變，卡片就一直開關閃爍）；按 ✕ 才關
  if(!has||UC.closedKey===key){cd.hidden=true;chip.hidden=true;ucDockSync();return;}
  if(fresh){$('#ucBody').innerHTML=el.innerHTML;el.innerHTML='';}
  const h2=$('#ucBody').querySelector('h2'),ey=$('#ucBody').querySelector('.eyebrow');chip.textContent='▢ '+((h2||ey||{}).textContent||'資訊');
  cd.hidden=UC.min;chip.hidden=!UC.min;if(!UC.min)ucPlace();
  ucDockSync();
}
function ucPlace(){
  const cd=$('#ucard');let pos=null;try{pos=JSON.parse(localStorage.getItem('tsl-ucard-pos')||'null');}catch(e){}
  if(ucLand()){cd.classList.remove('moved');cd.style.left=cd.style.top='';return;}
  if((!pos||typeof pos.fx!=='number')&&!ucNarrow()){const mw=document.querySelector('.mapwrap'),r=mw?mw.getBoundingClientRect():null,w=cd.offsetWidth||360,h=cd.offsetHeight||300; // 桌機預設：地圖區的右下角，不壓到側欄
    if(r){cd.classList.add('moved');cd.style.left=Math.max(4,Math.min(innerWidth-w-4,Math.min(r.right,innerWidth)-w-16))+'px';cd.style.top=Math.max(4,Math.min(innerHeight-h-4,Math.min(r.bottom,innerHeight)-h-16))+'px';return;}}
  if(!pos||typeof pos.fx!=='number'){cd.classList.remove('moved');cd.style.left=cd.style.top='';return;}
  cd.classList.add('moved');const w=cd.offsetWidth||220,h=cd.offsetHeight||140;
  cd.style.left=Math.max(4,Math.min(innerWidth-w-4,pos.fx*innerWidth))+'px';cd.style.top=Math.max(4,Math.min(innerHeight-h-4,pos.fy*innerHeight))+'px';
}
(function(){
  const cd=$('#ucard');if(!cd)return;let d=null;
  cd.addEventListener('pointerdown',e=>{if(ucLand())return;if(e.target.closest('#ucClose,#ucMin,#ucDock,button'))return;if(e.target.closest('#ucBody')&&!e.target.closest('h2,.eyebrow,.stats'))return; // 內容區：手指滑動是捲動，不是拖曳視窗
    const r=cd.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top,moved:false};try{cd.setPointerCapture(e.pointerId);}catch(x){}});
  cd.addEventListener('pointermove',e=>{if(!d)return;d.moved=true;cd.classList.add('moved');const w=cd.offsetWidth,h=cd.offsetHeight;
    cd.style.left=Math.max(4,Math.min(innerWidth-w-4,e.clientX-d.dx))+'px';cd.style.top=Math.max(4,Math.min(innerHeight-h-4,e.clientY-d.dy))+'px';});
  const end=()=>{if(!d)return;if(d.moved){try{localStorage.setItem('tsl-ucard-pos',JSON.stringify({fx:parseFloat(cd.style.left)/innerWidth,fy:parseFloat(cd.style.top)/innerHeight}));}catch(e){}}d=null;};
  cd.addEventListener('pointerup',end);cd.addEventListener('pointercancel',end);
  $('#ucClose').onclick=()=>{UC.closedKey=UC.key;cd.hidden=true;ucDockSync();if(S&&S.baseSel){S.baseSel=null;render();}};
  $('#ucMin').onclick=()=>ucSetMin(true);$('#ucChip').onclick=()=>ucSetMin(false);{const dk=$('#ucDock');if(dk)dk.onclick=()=>ucSetDock(true);}
  cd.addEventListener('dblclick',()=>{try{localStorage.removeItem('tsl-ucard-pos');}catch(e){}ucPlace();}); // 連點兩下回到右下角
  addEventListener('resize',()=>{if(!cd.hidden)ucPlace();else syncUCard();});
})();
(function(){ // 天候膠囊：整顆可拖曳；放開時離畫面邊緣 40 px 內就吸到那個邊（靠近角落吸到角落），位置記在這台裝置
  const w=$('#wxWin');if(!w)return;let d=null,pos=null;const SNAP=40,M=8;
  const bottomBar=()=>{const b=document.querySelector('.mbar');return b&&getComputedStyle(b).display!=='none'?b.offsetHeight:0;}; // 手機底部操作列
  function apply(){
    if(!pos)return;const ww=w.offsetWidth||120,hh=w.offsetHeight||30;
    w.style.left=w.style.right=w.style.top=w.style.bottom='auto'; // 用 auto 蓋掉 CSS 預設的 left／top，否則同時設 right／bottom 會把膠囊拉大
    if(pos.h==='l')w.style.left='calc('+M+'px + env(safe-area-inset-left,0px))';
    else if(pos.h==='r')w.style.right='calc('+M+'px + env(safe-area-inset-right,0px))';
    else w.style.left=Math.max(0,Math.min(innerWidth-ww,pos.fx*innerWidth))+'px';
    if(pos.v==='t')w.style.top='calc('+M+'px + env(safe-area-inset-top,0px))';
    else if(pos.v==='b')w.style.bottom='calc('+(M+bottomBar())+'px + env(safe-area-inset-bottom,0px))';
    else w.style.top=Math.max(0,Math.min(innerHeight-hh,pos.fy*innerHeight))+'px';
  }
  function snap(){ // 依目前位置決定吸附的邊
    const r=w.getBoundingClientRect(),bb=bottomBar();
    pos={h:r.left<SNAP?'l':innerWidth-r.right<SNAP?'r':'x',v:r.top<SNAP?'t':innerHeight-bb-r.bottom<SNAP?'b':'y',fx:r.left/innerWidth,fy:r.top/innerHeight};
    apply();try{localStorage.setItem('tsl-wx-pos',JSON.stringify(pos));}catch(e){}
  }
  window.TSL_WXSNAP=snap; // 手把拖曳放開後也吸附
  {const mw=document.querySelector('.mapwrap');if(mw&&window.IntersectionObserver)new IntersectionObserver(es=>{const e=es[es.length-1];w.classList.toggle('offmap',e.intersectionRect.height<120);},{threshold:[0,.05,.1,.2,.35,.5,.75,1]}).observe(mw);} // 捲到地圖以外就隱藏，不蓋住下面的內容
  try{const p=JSON.parse(localStorage.getItem('tsl-wx-pos')||'null');if(p&&typeof p.fx==='number'){pos={h:p.h||'x',v:p.v||'y',fx:p.fx,fy:p.fy};apply();}}catch(e){}
  w.addEventListener('pointerdown',e=>{const r=w.getBoundingClientRect();d={x0:e.clientX,y0:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,id:e.pointerId,moved:false};});
  addEventListener('pointermove',e=>{if(!d||e.pointerId!==d.id)return;
    if(!d.moved){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<6)return;d.moved=true;w.classList.add('drag');try{w.setPointerCapture(d.id);}catch(x){}}
    w.style.right=w.style.bottom='';w.style.left=Math.max(0,Math.min(innerWidth-w.offsetWidth,e.clientX-d.dx))+'px';w.style.top=Math.max(0,Math.min(innerHeight-w.offsetHeight,e.clientY-d.dy))+'px';e.preventDefault();});
  const end=()=>{if(!d)return;const mv=d.moved;d=null;w.classList.remove('drag');if(mv){snap();const blk=ev=>{ev.stopPropagation();ev.preventDefault();};addEventListener('click',
      blk,{capture:true,once:true});setTimeout(()=>removeEventListener('click',blk,{capture:true}),300);}}; // 拖曳結束後吞掉這次 click，不要彈出說明
  addEventListener('pointerup',end);addEventListener('pointercancel',end);
  addEventListener('resize',()=>{wxWinSync();renderStatus();apply();});
})();
function render(){focusOwnOnce();coachUpdate();
  if(typeof MISSION!=='undefined'&&MISSION)MISSION.tick();
  /* 關卡挑戰：檢查過關條件 */if(typeof MISSION!=='undefined'&&MISSION&&MISSION.ffOn&&!S.over)return; /* 任務快轉中：不重畫地圖，到節點再畫 */
  if(S.rec)recordFrame();
  else{renderAll();if(typeof v3On==='function'&&v3On())v3Sync();if(typeof jankPing==='function')jankPing();
  textZoomFix();
  cnPendSync();
  afPendSync();
  if(typeof atkPendSync==='function')atkPendSync();
  if(typeof usPendSync==='function')usPendSync();
  if(FXQ.length)playFx(FXQ.splice(0));
  }const rb=$('#btnRestart');
  if(rb)rb.hidden=!(S.started&&!S.over&&!S.video);
  {const on=!!S.started;
  const nb=$('#btnNew');
  if(nb)nb.hidden=!on;
  const fb=$('#fsNew');
  if(fb)fb.hidden=!on;
  const mb=$('#mNew');
  if(mb)mb.hidden=!on;
  }const ab=$('#btnAI');
  if(ab)ab.hidden=!(S.started&&!S.over&&!S.video&&!S.sim&&(S.ctrl.atk==='human'||S.ctrl.def==='human'));
  }
$('#btnRestart').onclick=()=>restartGame();$('#btnNew').onclick=()=>restartGame();$('#mNew').onclick=()=>restartGame();$('#fsNew').onclick=()=>restartGame(); // 隨時都能放棄這一局（含電腦推演、影片播放、事件視窗開著時）
$('#btnAI').onclick=()=>{
  if(!S.started||S.over||S.video||S.sim)return;
  const hs=['atk','def'].filter(k=>S.ctrl[k]==='human');if(!hs.length)return;
  if(!confirm(TX('改由電腦接手？你操作的一方（')+hs.map(k=>TX(SIDE[k])).join('、')+TX('）之後都由電腦指揮，無法再取回。')))return;
  const was=S.ctrl[S.phase];hs.forEach(k=>{S.ctrl[k]='ai';});
  log('玩家改由電腦接手指揮（'+hs.map(k=>SIDE[k]).join('、')+'）');toast('已改由電腦接手');
  if(was==='human'&&!S.busy&&!S.over)runAI(S.phase);
  render();
};

// ---- 選目標模式（航艦的艦隊齊射／艦載機對艦／對地；2026-12-11）----
// 手機按下命令後自動縮小資訊卡；地圖上方出現提示列（目標數、下一個、取消）；畫面外的目標在地圖邊緣用綠色箭頭指出方向（點箭頭捲過去）；點錯地方說明原因、不取消模式
const TGT_MODES={volley:'艦隊齊射',cvw:'艦載機對艦',cvwL:'艦載機對地',ssn:'潛艦攻擊'};
const tgtLbl=m=>m==='ssn'?(S.ssnW==='tp'?'魚雷攻擊':'魚叉攻擊'):TGT_MODES[m];
const TGT={auto:false,i:-1};
function tgtCells(){
  const cv=S.sel;if(S.mode==='ssn'&&cv&&cv.type==='ssn'){const h0=hexOf(cv);return ssnTargets(cv,S.ssnW).map(u=>K(u.c,u.r)).sort((a,b)=>hd(h0,TER[a])-hd(h0,TER[b]));}
  if(!cv||!TGT_MODES[S.mode]||!cvOwn(cv))return [];
  let L=[];
  if(S.mode==='volley'){const o=S.volOnly&&S.units.find(x=>x.id===S.volOnly);L=(o?escTargets(o):volleyTargets(cv)).map(u=>K(u.c,u.r));}
  else if(S.mode==='cvw'){const I=cvwManualInfo(cv);L=I&&I.n>0?I.foes.map(u=>K(u.c,u.r)):[];}
  else{const I=cvwManualLandInfo(cv);L=I&&I.n>0?I.tg.map(y=>y.u?K(y.u.c,y.u.r):(y.af||y.port)):[];}
  const h0=hexOf(cv);return [...new Set(L)].filter(k=>TER[k]).sort((a,b)=>hd(h0,TER[a])-hd(h0,TER[b]));
}
function tgtScr(k){ // 格子的畫面座標（2D）；3D 或算不出來時回傳 null
  try{if(typeof v3On==='function'&&v3On())return null;const m=$('#map'),h=TER[k],p=fxPos([h.c,h.r]),pt=m.createSVGPoint();pt.x=p[0];pt.y=p[1];const q=pt.matrixTransform(m.getScreenCTM());return {x:q.x,y:q.y};}catch(e){return null;}
}
function tgtToggle(u,mode){
  S.sel=u;S.atkPend=null;
  if(S.mode===mode){S.mode=null;tgtDone();render();return;}
  S.mode=mode;TGT.i=-1;
  if(ucNarrow()&&!UC.min){TGT.auto=true;UC.min=true;}
  render();const L=tgtCells();
  if(!L.length){toast(tgtLbl(mode)+'：目前沒有可打的目標',2500);return;}
  const r=document.querySelector('.mapwrap').getBoundingClientRect(),inV=L.filter(k=>{const q=tgtScr(k);return q&&q.x>r.left&&q.x<r.right&&q.y>r.top&&q.y<r.bottom;});
  if(!inV.length)tgtNext();
  toast(tgtLbl(mode)+'：點地圖上的橘圈目標（共 '+L.length+' 個'+(L.length>inV.length?'，畫面外的看綠色箭頭':'')+'）',3500);
}
function tgtNext(){const L=tgtCells();if(!L.length)return;TGT.i=(TGT.i+1)%L.length;mapCenterK(L[TGT.i]);tgtSync();}
function tgtDone(){S.volOnly=null;if(TGT.auto){TGT.auto=false;UC.min=false;try{UC.min=localStorage.getItem('tsl-ucard-min')==='1';}catch(e){}}TGT.i=-1;tgtSync();}
function tgtSync(){
  let bar=$('#tgtBar');document.querySelectorAll('.tgtArr').forEach(e=>e.remove());
  const on=!!TGT_MODES[S.mode]&&!S.over;
  if(!on){if(bar)bar.hidden=true;if(TGT.auto&&!TGT_MODES[S.mode])tgtDone();return;}
  if(!bar){bar=document.createElement('div');bar.id='tgtBar';document.body.appendChild(bar);
    bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='tgtNx')tgtNext();else if(b.id==='tgtX'){S.mode=null;tgtDone();render();}});}
  const L=tgtCells(),w=document.querySelector('.mapwrap'),r=w.getBoundingClientRect();
  bar.innerHTML='<span><b>'+tgtLbl(S.mode)+'</b>：點橘圈（'+L.length+'）</span>'+(L.length>1?'<button class="ghost" id="tgtNx">下一個▶</button>':'')+'<button class="ghost" id="tgtX">✕取消</button>';
  bar.hidden=false;bar.style.left=Math.max(8,r.left+8)+'px';bar.style.top=Math.max(8,r.top+52)+'px';
  const top=bar.getBoundingClientRect().bottom+8,eb=$('#mbar'),ebt=eb&&eb.getClientRects().length&&eb.getBoundingClientRect().height?eb.getBoundingClientRect().top-24:r.bottom,R={left:r.left,right:r.right,top:Math.max(r.top,top),bottom:Math.min(r.bottom,ebt)},cx=(R.left+R.right)/2,cy=(R.top+R.bottom)/2,hw=(R.right-R.left)/2,hh=(R.bottom-R.top)/2,pad=24,seen=[];
  for(const k of L){const q=tgtScr(k);if(!q)break;if(q.x>r.left&&q.x<r.right&&q.y>r.top&&q.y<r.bottom)continue;
    const dx=q.x-cx,dy=q.y-cy,sx=(hw-pad)/Math.max(1e-6,Math.abs(dx)),sy=(hh-pad)/Math.max(1e-6,Math.abs(dy)),f=Math.min(sx,sy),x=cx+dx*f,y=cy+dy*f;
    if(seen.some(p=>Math.hypot(p[0]-x,p[1]-y)<40))continue;seen.push([x,y]);if(seen.length>8)break;
    const a=document.createElement('button');a.className='tgtArr';a.textContent='➤';a.title='捲到這個目標';a.style.left=x+'px';a.style.top=y+'px';a.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
    a.onclick=()=>{mapCenterK(k);tgtSync();};document.body.appendChild(a);}
}
{const w=document.querySelector('.mapwrap');if(w){let pend=0;w.addEventListener('scroll',()=>{if(!TGT_MODES[S.mode]||pend)return;pend=requestAnimationFrame(()=>{pend=0;tgtSync();});},{passive:true});}}
