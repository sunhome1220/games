'use strict';
/* ---------- 線上對戰與觀戰（2026-12-23）----------
   做法：用 PeerJS（WebRTC 點對點，不需自己的伺服器）。一方在自己的階段「開房」，另一方用房號加入，操作另一方；其他人可用房號「觀戰」（唯讀）。
   同步的是整個局面（沿用分享連結的存檔格式 shareEncode/shareDecode），不是逐一指令，所以兩邊不必重算同一串亂數：
   - 換手（handoff）：我結束階段、輪到對手時，在對手的階段開始前把局面（含亂數位置）送給對手，對手套用後在自己的瀏覽器跑階段開始（天氣、空戰等），再操作。
   - 畫面更新（view）：我操作階段中，每 2.5 秒若局面有變就送一次，給對手與觀戰者看（對手在等待時看得到我的動作）。
   - 結束（over）：勝負判定時送出結算前的局面，對方各自跑一次 endGame。
   這一版沒有防作弊：兩邊都有完整局面，守方潛艦等隱蔽資訊技術上看得到。連線中不能存檔、分享（ctrl 含 'remote' 的存檔讀回會壞）。 */
const NET={hold:false,on:false,role:null,side:null,peer:null,conns:[],room:'',applying:false,quiet:false,sig:'',q:Promise.resolve(),timer:0,peerConn:null};
const NET_ID=c=>'tsl-war-'+c,netSide=s=>s==='atk'?'攻方':'守方',netOther=s=>s==='atk'?'def':'atk';
const netSleep=ms=>new Promise(r=>setTimeout(r,ms));
function netLoad(){return window.Peer?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/peerjs.min.js';s.onload=ok;s.onerror=()=>no(new Error('載入連線模組失敗'));document.head.appendChild(s);});}
const netErr=e=>({network:'連不上配對伺服器，請檢查網路','server-error':'配對伺服器暫時無法使用，請稍後再試','browser-incompatible':'這個瀏覽器不支援連線對戰','peer-unavailable':'找不到這個房號（房主還沒開房或已離開）','unavailable-id':'房號重複，請再試一次'})[e&&e.type]||(e&&(e.type||e.message))||'未知錯誤';
function netSt(t){NET.st=t;const e=document.getElementById('netSt');if(e)e.textContent=t;netBadge();}
function netBadge(){
  let b=document.getElementById('netBadge');
  if(!NET.on){if(b)b.remove();return;}
  if(!b){b=document.createElement('div');b.id='netBadge';b.style.cssText='position:fixed;right:6px;bottom:6px;z-index:25;background:var(--pop-bg,#222);color:var(--pop-fg,#fff);border:1px solid var(--pop-line,#666);padding:3px 9px;border-radius:3px;font-size:12px;font-weight:700;opacity:.9;pointer-events:none';document.body.appendChild(b);}
  const n=NET.conns.filter(c=>c.open).length,wait=S&&S.started&&!S.over&&NET.role!=='spec'&&S.ctrl&&S.ctrl[S.phase]==='remote';
  b.textContent='🌐 '+(NET.role==='spec'?'觀戰':'你是'+netSide(NET.side))+'・房 '+NET.room+(NET.role==='host'?'・連線 '+n:'')+(wait?'・等待對手操作…':'')+(NET.q&&NET.lost?'・已斷線':'');
}
function netCtrl(){ // 依我的角色重設各方控制：我的一方是人、對方是遠端；觀戰者兩邊都是遠端
  if(!S||!S.ctrl)return;
  S.ctrl=NET.role==='spec'?{atk:'remote',def:'remote'}:{[NET.side]:'human',[netOther(NET.side)]:'remote'};
  const e=document.getElementById('optSide');if(e&&NET.role!=='spec')e.value=NET.side;
}
async function netPush(k,side,args){ // 把目前局面送給所有連線；觀戰者不送
  if(!NET.on||NET.role==='spec')return;const cs=NET.conns.filter(c=>c.open);if(!cs.length)return;
  const code=await shareEncode(),m={t:'sync',k,side:side||null,args:args||null,code};cs.forEach(c=>{try{c.send(m);}catch(e){}});
}
function netSig(){return RNGA+'|'+LOGN+'|'+S.turn+S.phase+'|'+S.units.map(u=>u.c+','+u.r+','+u.hp+(u.moved?'m':'')+(u.acted?'a':'')).join(';');}
function netTick(){
  if(!NET.on)return;netBadge();
  if(NET.role==='spec'||NET.hold||!S||!S.started||S.over||S.busy||!S.ctrl||S.ctrl[S.phase]!=='human')return;
  const g=netSig();if(g===NET.sig)return;NET.sig=g;netPush('view').catch(()=>{});
}
async function netApply(m){ // 套用對方送來的局面
  let o;try{o=await shareDecode(m.code);}catch(e){netSt('收到的局面無法解讀：'+e.message);return;}
  for(let i=0;i<60&&S&&S.busy;i++)await netSleep(200);
  const tab=(document.querySelector('#sidetabs button.on')||{}).dataset;
  NET.applying=true;NET.quiet=true;NET.hold=false;
  try{const e=saveApply(o);if(e){netSt(e);return;}netCtrl();if(m.k==='view'&&tab&&tab.tab)setTab(tab.tab);}finally{NET.quiet=false;}
  try{
    if(m.k==='handoff'&&NET.role!=='spec'&&S.ctrl[m.side]==='human')await beginPhase(m.side);
    else if(m.k==='over'){const a=m.args||[];endGame(a[0],a[1],a[2]);}
  }finally{NET.applying=false;}
  NET.sig=netSig();netBadge();
}
const netEnq=m=>{NET.q=NET.q.then(()=>netApply(m)).catch(e=>console.error(e));};
function netData(c,m){
  if(!m||typeof m!=='object')return;
  if(m.t==='hello'&&NET.role==='host'){
    if(m.app!==VERSION){c.send({t:'deny',why:'雙方遊戲版本不同（對方 '+m.app+'、你 '+VERSION+'），請兩邊都重新整理後再試'});setTimeout(()=>c.close(),300);return;}
    const pl=NET.conns.find(x=>x.open&&x.tslRole==='player'&&x!==c);
    c.tslRole=m.want==='watch'||pl?'spec':'player';
    c.send({t:'welcome',role:c.tslRole,side:netOther(NET.side),room:NET.room});
    if(c.tslRole==='player'){S.ctrl[netOther(NET.side)]='remote';S.ctrl[NET.side]='human';netSt('對手已加入，你是'+netSide(NET.side));toast('對手已加入：你操作'+netSide(NET.side),3200);}
    else toast('有人加入觀戰',2400);
    NET.sig='';netPush('view').catch(()=>{});netBadge();return;
  }
  if(m.t==='deny'){netSt('被拒絕：'+m.why);toast(m.why,5000);netLeave(true);return;}
  if(m.t==='welcome'&&NET.role!=='host'){NET.role=m.role==='spec'?'spec':'guest';NET.side=m.side;NET.on=true;NET.room=m.room;NET.lost=false;netSt(m.role==='spec'?'已加入觀戰':'已加入，你是'+netSide(m.side));return;}
  if(m.t==='sync'){
    if(NET.role==='host'&&c.tslRole!=='player')return; // 觀戰者不能送局面
    if(NET.role==='host')NET.conns.forEach(x=>{if(x!==c&&x.open)try{x.send(m);}catch(e){}}); // 房主把對手的動作轉給觀戰者
    netEnq(m);
  }
}
function netBind(c){
  c.on('data',m=>netData(c,m));
  c.on('close',()=>{NET.conns=NET.conns.filter(x=>x!==c);if(NET.role!=='host'){NET.lost=true;netSt('⚠ 連線中斷（可以用同一房號重新加入）');toast('連線中斷',3000);}else if(c.tslRole==='player'){netSt('對手離線，等待重新加入');toast('對手離線了；他用同一房號加入就能接著打',4200);}netBadge();});
  c.on('error',e=>netSt('⚠ '+netErr(e)));
}
function netCanHost(){
  if(!S||!S.started||S.over||S.sim||S.video||(typeof MISSION!=='undefined'&&MISSION)){toast('要先開始一場進行中的戰局（一般模式），才能開房',3600);return null;}
  const hs=['atk','def'].filter(k=>S.ctrl[k]==='human');
  if(hs.length!==1||!(S.ctrl[S.phase]==='human')){toast('開房要用「只操作一方」開局，而且在你自己的階段開房',4200);return null;}
  return hs[0];
}
async function netHost(){
  if(NET.on){toast('已經在連線中',2000);return;}
  const side=netCanHost();if(!side)return;
  netSt('建立房間中…');try{await netLoad();}catch(e){netSt('⚠ '+e.message);return;}
  const code=String(1000+Math.floor(NR()*9000));NET.role='host';NET.side=side;NET.room=code;NET.conns=[];
  const p=NET.peer=new Peer(NET_ID(code));
  p.on('open',()=>{NET.on=true;NET.sig='';netSt('房號 '+code+'，等待對手加入（你操作'+netSide(side)+'）');netBadge();clearInterval(NET.timer);NET.timer=setInterval(netTick,2500);if(typeof renderSettings==='function'&&!$('#modal').hidden)renderSettings();});
  p.on('connection',c=>{NET.conns.push(c);netBind(c);});
  p.on('disconnected',()=>{try{p.reconnect();}catch(e){}});
  p.on('error',e=>{if(e&&e.type==='unavailable-id'){NET.peer.destroy();netHost();}else{netSt('⚠ 無法建立房間：'+netErr(e));if(!NET.on)NET.role=null;}});
}
async function netJoin(code,watch){
  code=String(code||'').replace(/\D/g,'');if(!code){toast('先輸入房號',2400);return;}
  if(NET.on)netLeave(true);
  if(S&&S.started&&!S.over&&!confirm('加入連線會結束目前這一局，確定嗎？'))return;
  netSt('連線中…');try{await netLoad();}catch(e){netSt('⚠ '+e.message);return;}
  NET.role='guest';NET.room=code;NET.conns=[];
  const p=NET.peer=new Peer();
  p.on('open',()=>{const c=p.connect(NET_ID(code),{reliable:true});NET.conns=[c];c.on('open',()=>{c.send({t:'hello',want:watch?'watch':'play',app:VERSION});});netBind(c);
    clearInterval(NET.timer);NET.timer=setInterval(netTick,2500);});
  p.on('error',e=>{netSt('⚠ '+netErr(e));toast('連線失敗：'+netErr(e),4200);if(!NET.on){NET.role=null;try{p.destroy();}catch(_){}}});
}
function netLeave(quiet){
  const was=NET.on;clearInterval(NET.timer);NET.timer=0;
  NET.conns.forEach(c=>{try{c.close();}catch(e){}});NET.conns=[];if(NET.peer){try{NET.peer.destroy();}catch(e){}NET.peer=null;}
  const side=NET.role==='host'||NET.role==='guest'?netOther(NET.side):null;
  NET.on=false;NET.role=null;NET.lost=false;
  if(was&&S&&S.ctrl){ // 離開後：對方那一側改由電腦；觀戰者留在目前局面但不再有人操作
    ['atk','def'].forEach(k=>{if(S.ctrl[k]==='remote')S.ctrl[k]='ai';});
    if(S.started&&!S.over&&S.ctrl[S.phase]==='ai'&&side){try{runAI(S.phase);}catch(e){}}
    try{render();}catch(e){}
  }
  netSt('');netBadge();if(!quiet)toast('已離開線上對戰',2400);
}
const netLink=(w)=>location.origin+location.pathname+'?room='+NET.room+(w?'&watch=1':'');
function netHTML(){
  let h='<div class="wz-q" style="margin-top:16px">線上對戰與觀戰</div>';
  if(NET.on){
    h+='<div class="wz-note">'+(NET.role==='spec'?'觀戰中（唯讀）。':'你操作'+netSide(NET.side)+'。')+'房號 <b>'+NET.room+'</b>。<span id="netSt">'+(NET.st||'')+'</span></div>'+
      '<div class="svrow" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'+(NET.role==='host'?'<button class="ghost sm" data-nlk="0">複製對戰連結</button><button class="ghost sm" data-nlk="1">複製觀戰連結</button>':'')+'<button class="ghost sm" data-nlv>離開</button></div>';
  }else{
    h+='<div class="wz-note">不用伺服器的點對點連線。一方先用「只操作一方」開局，在自己的階段按「開房」，把連結或房號給對手；對手加入後操作另一方，其他人可輸入房號觀戰（只能看）。雙方版本要一樣。目前沒有防作弊（隱蔽資訊技術上看得到），連線中不能存檔。</div>'+
      '<div class="svrow" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px"><button class="ghost sm" data-nho>開房</button><span id="netSt" class="wz-note" style="margin:0">'+(NET.st||'')+'</span></div>'+
      '<div class="svrow" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px"><input id="netCode" type="text" inputmode="numeric" autocomplete="off" placeholder="房號（4 碼）" style="flex:0 1 9em;min-width:0"><button class="ghost sm" data-njo>加入對戰</button><button class="ghost sm" data-nwa>觀戰</button></div>';
  }
  return h;
}
function netBindUI(box,again){
  box.querySelectorAll('[data-nho]').forEach(b=>b.onclick=()=>netHost().then(again));
  box.querySelectorAll('[data-njo],[data-nwa]').forEach(b=>b.onclick=()=>{const v=(box.querySelector('#netCode')||{}).value;netJoin(v,b.hasAttribute('data-nwa'));});
  box.querySelectorAll('[data-nlk]').forEach(b=>b.onclick=()=>{const l=netLink(b.dataset.nlk==='1');navigator.clipboard?.writeText(l).then(()=>toast('已複製：'+l,3600),()=>prompt('複製連結：',l));});
  box.querySelectorAll('[data-nlv]').forEach(b=>b.onclick=()=>{netLeave();again();});
}
// 掛接：換手、結束、存檔
{const bp=beginPhase;beginPhase=async function(side){
  if(NET.on&&NET.role!=='spec'&&S.ctrl[side]==='remote'){NET.hold=true;await netPush('handoff',side);netBadge();return;} // hold：交出去之後不再送畫面更新，免得舊局面蓋掉對手剛開始的階段 // 輪到對手：把局面交給他，由他的瀏覽器跑階段開始
  const r=await bp.apply(this,arguments);
  if(NET.on){NET.sig='';netTick();netBadge();}return r;};}
{const eg=endGame;endGame=function(){if(NET.on&&NET.role!=='spec'&&!NET.applying&&!S.over)netPush('over',null,Array.from(arguments)).catch(()=>{});return eg.apply(this,arguments);};}
{const sc=saveCan;saveCan=function(){return !NET.on&&sc();};}
{const ts=toast;toast=function(){if(NET.quiet)return;return ts.apply(this,arguments);};}
window.addEventListener('load',()=>{const m=/[?&]room=(\d{4})/.exec(location.search);if(m)setTimeout(()=>netJoin(m[1],/[?&]watch=1/.test(location.search)),600);});
