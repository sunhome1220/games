'use strict';
/* ---------- 參謀團（PR 4-1b）：作戰參謀——在「推估戰局」上試打各方案，比較後提建議；規格 docs/intel-plan.md 第 5 節，說明 docs/data/intel.md ----------
   主執行緒：staffPack(side) 只打包己方看得到的東西 → 背景 Worker：staffBuild 用開戰前編制＋情報圖拼出推估戰局 → 電腦代打雙方 n 回合 → staffVal 評分。
   Worker 用和遊戲相同的程式檔（staffWorkerEnv 頂替沒有的 DOM），和正在玩的這一局完全隔離：不動 S、亂數、戰報，所以不影響戰局結果。 */
const STAFFX={turns:3,n:3,nLite:2,workers:2,gap:3,agree:6, // 試打回合數、推估戰局份數（手機）、Worker 數；★方案平均差小於 gap 分＝差別不大、信心高要領先 agree 分
  w:{port:4,taipei:15},move:20,moveMax:3,jobMs:180000}; // ★評分：港口 4、台北 15（步）；不明單位每過 1 回合可能移動 20 km、最多算 3 回合
/* 只看 3 回合：實測各方案打到結局的分差換一份推估就不一樣（雜訊），3 回合內的兵力消長才有一致性；所以建議只說「接下來 3 回合」，不預測勝負（數字見 docs/data/intel.md） */
const STAFFX_SIDE={atk:true,def:false}; // 只給攻方建議：守方「灘岸前推／縱深防禦」的推估結果和真實戰局對不上（等於猜），不上線；程式留給驗證工具 tools/staff_check.js
const STAFFX_ON=!/[?&]nostaff=1/.test(typeof location!=='undefined'?location.search:'');
/* 對方存量不能讀真實值：用開戰前的已知量 × 電腦對電腦推演的平均剩餘比例（tools/staff_curve.js，2026 年真實情報 18 局；第 1、2、3、4、6、8、10、12 回合開始時） */
const STAFF_LT=[1,2,3,4,6,8,10,12];
const STAFF_LEFT={
  atk:{plaAir:[.5,.58,.66,.75,.74,.74,.74,.74],plaAD:[.94,.94,.94,.83,.7,.67,.67,.67],plaNavy:[1,.94,.88,.83,.76,.65,.65,.65],plaCM:[.1,.01,.01,.01,.01,.01,.01,.01],
    plaLR:[1,.99,.99,.98,.96,.94,.94,.94],plaHS:[.75,.5,.25,0,0,0,0,0],plaLift:[1,.86,.69,.51,.5,.5,.47,.39],plaFAC:[.9,.9,.9,.9,.9,.9,.9,.9],plaDrone:[.8,.6,.4,.2,0,0,0,0],
    plaLst:[1,0,0,0,.16,.24,.2,.2],srbm:[1,.67,.47,.44,.22,.04,0,0],rkt:[1,.67,.33,.16,0,0,0,0],PLA:[.99,.98,.98,.98,.97,.96,.96,.96]},
  def:{rocAir:[.99,.95,.91,.87,.82,.77,.68,.63],rocNavy:[.59,.06,0,0,0,0,0,0],rocSub:[1,1,.61,.17,0,0,0,0],rocMsl:[1,.87,.83,.79,.61,.34,.01,.01],rocDrone:[1,1,0,0,0,0,0,0],
    rocMine:[1,0,0,0,0,0,0,0],rocAS:[1.2,1.2,1.2,1.2,1.19,1.17,1.11,1.04],rocAS3:[1.2,1.2,1.2,1.2,1.19,1.17,1.11,1.04],rocRkt:[1,1,1,1,1,1,.93,.91],rocAtc:[1,1,1,.98,.95,.94,.91,.88],
    rocGml:[1,1,.98,.98,.98,.98,.98,.97],rocAAsh:[1,.93,.87,.8,.67,.54,.44,.33],rocHf2A:[1,.9,.8,.7,.59,.43,.38,.3],rocHf3A:[1,.9,.8,.7,.59,.43,.38,.3],rocWC:[1,1,1,.97,.94,.91,.91,.91],
    rocUav:[1,.95,.9,.86,.79,.71,.58,.49],rocUsv:[1,.95,.9,.86,.79,.71,.58,.49],TW:[.99,.96,.91,.88,.83,.78,.68,.63],adI:[.84,.29,.01,0,0,0,0,0]}};
function staffLeft(side,k,t){ // 第 t 回合的剩餘比例（中間的回合內插）
  const a=STAFF_LEFT[side][k];if(!a)return 1;
  for(let i=1;i<STAFF_LT.length;i++)if(t<=STAFF_LT[i]){const f=(t-STAFF_LT[i-1])/(STAFF_LT[i]-STAFF_LT[i-1]);return a[i-1]+(a[i]-a[i-1])*Math.max(0,f);}
  return a[a.length-1];
}
/* ---------- 打包：己方的真實狀態＋公開資訊＋情報圖；對方的隱藏狀態一律拿掉 ---------- */
const STAFF_DROP=['log','news','hits','cnLog','turnStart','lastSnap','seedCode','bigNews','intentSig','intentSkip','_zd','dmgQ','ledMax','fireNote']; // 試打用不到或會重算
const STAFF_OWN={ // 各方自己才知道的欄位（對方視角要拿掉，由開戰前的值代替）
  atk:['fire','fpk','_rf','plan','prep','intent','mslWave','retal','roReserve','lstBack','lcacT','cvwA','msl','zoneFlip'],
  def:['mines','adI','adI0','adLeft','_ad','dfire','dfireMax','mslUse','cnAD','afB','afAsmQ','poolMax','samX','rocShips0']};
const STAFF_OWNX={atk:['sup','supOrd','dDelay'],def:[]}; // 對方才知道、開戰前沒有的欄位：直接拿掉
const STAFF_AIR={atk:['PLA','PLA0','cvF','south','_pla'],def:['TW','TW0','usF','bw','_tw']};
const STAFF_MOD=/^(def|tank|taipei|decoy|cave|disp|ssm|c2|shield)|^(atk|strike|fireAdd)/; // mods 裡屬於守方（第 1 組）、攻方（第 2 組）的項目
const STAFF_LOC=['sgT','sgL','sgN','locT','locL','locN','glT','glL','glN','_sc']; // 己方單位身上「對方有沒有定位到我」的紀錄：對方的情報，不能用
function staffHash(t){let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return (h^h>>>15)>>>0;}
function staffPack(side,truth){ // truth＝不拿掉隱藏資訊（只給驗證工具 tools/staff_check.js 用）
  const o=saveObj(),x=o.S,foe=intelOpp(side),fog=fogOn();
  STAFF_DROP.forEach(k=>delete x[k]);
  x.events=(x.events||[]).map(e=>({id:e.id,turn:e.turn,phase:e.phase,title:e.title}));
  const key=S.seed+'|'+S.turn+S.phase+side;
  delete x._vehHit;delete x._mir;
  if(x.nextW&&x.fcH!=null){const w=mkWeather(x.fcH);w.base=x.fcH;w.ty=x.nextW.ty||null;x.nextW=w;} // 下回合天候只用預報值，不用真正的結果
  x.waveZ=0;delete x.intentSig;
  const p={side,fog:fog&&!truth,truth:!!truth,key,cfg:o.cfg,seed:S.seed,turn:S.turn,S:x,rec:null};
  if(truth)return p;
  if(side==='def'){delete x.plan;delete x.prep;x.units.forEach(u=>{if(u.side==='atk'&&u.zone!=='penghu')delete u.zone;});} // 完全情報也不該知道對方的攻擊計畫
  if(!fog)return p;
  p.rec=aiView(side).filter(e=>e.side===foe&&e.intelQ).map(e=>{const r=S.intel[side][e.id];return {id:e.id,q:e.intelQ,type:e.intelQ==='est'||(r&&r.type)?e.type:null,dom:e.dom,c:e.c,r:e.r,hp:e.hp,age:S.turn-(r?r.t:0)};}).sort((a,b)=>a.id-b.id);
  x.units=x.units.filter(u=>u.side===side);x.units.forEach(u=>STAFF_LOC.forEach(k=>delete u[k]));
  STAFF_OWN[foe].concat(STAFF_OWNX[foe]).forEach(k=>delete x[k]);
  for(const k in x.pools)if(k.startsWith(foe==='atk'?'pla':'roc')||(foe==='atk'&&k==='rf'))delete x.pools[k];
  STAFF_AIR[foe].forEach(k=>{if(x.air)delete x.air[k];});
  if(x.heli)(foe==='atk'?['Z10']:['601','602','hf']).forEach(k=>delete x.heli[k]);
  for(const k in x.mods){const m=STAFF_MOD.exec(k);if(m&&(foe==='def'?m[1]:m[2]))delete x.mods[k];}
  if(x.cvwA)x.cvwA[foe]={};
  x.stats={fire:0,badWx:0,over:0,firstLand:x.stats.firstLand,esc:[],reserves:0,tpHold:x.stats.tpHold||0,winHold:x.stats.winHold||0,fullHold:x.stats.fullHold||0,penghuT:x.stats.penghuT,supDef:side==='atk'?x.stats.supDef||0:0,cn:{strikes:0,hits:0},retal:{strikes:0,hits:0}};
  delete x.jmsOn;
  if(side==='atk'&&x.fx)x.fx.units.forEach(u=>{if(u.hp>0)u.hp=u.max;}); // 美日部隊受損多少看不到：還在就當完整（覆沒是公開消息）
  x.intel={[side]:x.intel[side],[foe]:{},ob:{[side]:x.intel.ob?x.intel.ob[side]:{},[foe]:{}},v:1};
  return p;
}
/* ---------- 方案（沿用指揮官意圖 INTENT 與攻擊計畫，不另寫 AI） ---------- */
function staffPlans(side,lite){
  if(side==='def')return [{id:'beach',n:'灘岸前推',d:'部隊朝敵船團接近的灘頭靠攏，在灘頭交戰',it:{line:'beach'}},{id:'depth',n:'縱深防禦',d:'守在城市與山地，等敵人上岸再交戰',it:{line:'depth'}}];
  const l=[{id:'north',n:'主攻北部',d:'火力與登陸集中林口、桃園一帶',it:{axis:'north'}},{id:'central',n:'主攻中部',d:'火力與登陸集中新竹、苗栗、台中港一帶',it:{axis:'central'}}];
  if(!lite&&S.owner[MAGONG]!=='atk'&&S.turn<=4)l.push({id:'penghu',n:'先取澎湖',d:'先拿下馬公，本島主攻部隊留在大陸待命',it:{},pf:true});
  return l;
}
/* ---------- 以下 staffPre～staffSimRun 只在 Worker 裡執行（會改 S） ---------- */
let STAFF_PRE=null;
function staffPre(p){ // 開戰前的雙方編制與存量：同一個種子與設定重跑一次開局（平時情報，雙方都知道）
  const k=p.seed+JSON.stringify(p.cfg);if(STAFF_PRE&&STAFF_PRE.k===k)return STAFF_PRE.S;
  for(const id in p.cfg)$('#'+id).value=p.cfg[id];
  newState();readSetup();intelInit();S.seed=p.seed;seedRng(p.seed);
  applyEra();applyFxScenario();applyMonth();applyWhatIf();airInit();mslInit();applyBuildup($('#optBuild').value);applyPlan();ledInit();
  STAFF_PRE={k,S:JSON.parse(JSON.stringify(S))};return STAFF_PRE.S;
}
const STAFF_ALLY=new Set(['csg','ssn','nme','mdt','ddh','jdg','jdd','ddg','cg']);
function staffPut(u,k,ok){ // 放在 k 或最近的可用格（不和敵軍同格、不超過疊放上限）
  const free=h=>{const a=unitsAt(h.k);return a.length<STACK_MAX&&a.every(x=>x.side===u.side);};
  let h=TER[k];if(!h||!ok(h)||!free(h))h=placeNear(k,x=>ok(x)&&free(x))||h;
  if(h){u.c=h.c;u.r=h.r;}S.units.push(u);return u;
}
function staffBuild(p,smp,plan){ // 由包裹拼出第 smp 份推估戰局（smp 0＝不明單位都在最後已知位置）
  const pre=p.fog?staffPre(p):null,side=p.side,foe=side==='atk'?'def':'atk',x=JSON.parse(JSON.stringify(p.S)),t=p.turn;
  if(pre){
    STAFF_OWN[foe].filter(k=>k!=='plan'&&k!=='prep'&&k!=='intent'&&k!=='mines').forEach(k=>{if(pre[k]!==undefined)x[k]=JSON.parse(JSON.stringify(pre[k]));});
    for(const k in pre.p0)if(!(k in x.pools))x.pools[k]=(foe==='atk'&&k==='plaLst'||k==='plaLift'?pre.pools[k]:pre.p0[k])*staffLeft(foe,k,t);
    for(const k in pre.pools)if(!(k in x.pools))x.pools[k]=pre.pools[k]*staffLeft(foe,k,t);
    x.air=Object.assign({},x.air);STAFF_AIR[foe].forEach(k=>{if(pre.air[k]!==undefined)x.air[k]=JSON.parse(JSON.stringify(pre.air[k]));});
    if(foe==='atk'){x.air.PLA=Math.round(x.air.PLA0*staffLeft(foe,'PLA',t));x.msl.srbm=Math.round(x.msl.srbm*staffLeft(foe,'srbm',t));x.msl.rkt=Math.round(x.msl.rkt*staffLeft(foe,'rkt',t));}
    else{const f=staffLeft(foe,'TW',t);x.air.TW=Math.round(x.air.TW0*f);for(const k in x.air.bw||{})x.air.bw[k]*=f;for(const k in x.adI||{})x.adI[k]=Math.round(x.adI[k]*staffLeft(foe,'adI',t));}
    x.mods=Object.assign({},pre.mods,x.mods);
    x.heli=Object.assign({hf:HELI.hf0},...HELI.b.map(b=>({[b.id]:{n:b.n0}})),x.heli); // 直升機損失看不到：對方照編制算
    x.air._tw=x.pools.rocAir;x.air._pla=x.pools.plaAir;
  }
  const err=saveApply({v:SAVE_VER,cfg:p.cfg,rng:staffHash(p.key+'#'+smp),logn:0,acc:{},S:x});if(err)throw new Error(err);
  if(pre)staffFoe(p,pre,smp,foe);
  if(foe==='atk'&&!p.truth){ // 攻方主攻方向不知道：各份推估輪流假設北部、中部
    const z=['north','central'][smp%2];S.plan={zone:z,axes:[z],penghu:true,pfirst:false};
    S.units.forEach(u=>{if(u.side==='atk'&&u.zone!=='penghu')u.zone=z;});
  }
  S.ctrl={atk:'ai',def:'ai'};S.sim=false;S.rec=true;S.video=true;S.preAI=0;S.simAuto=false;
  REC.quiet=true;REC.closed=false;REC.frames=[];REC.prev=null;REC.prevN=0;REC.final=null;FXQ.length=0;S.log=[];
  S.intent=Object.assign({},plan.it);
  if(pre&&foe==='def')S.mines={}; // 守方布雷區看不到
  if(plan.pf)S.plan=Object.assign({},S.plan,{penghu:true,pfirst:true});
  else if(side==='atk'&&S.plan)S.plan=Object.assign({},S.plan,{pfirst:false});
  S.lastSnap=snap();timelineHTML=()=>''; // 打到結局時不需要戰後報告的時間軸（事件內容沒打包）
}
function staffFoe(p,pre,smp,foe){ // 依情報圖放上對方單位
  const side=p.side,tpl=new Map(pre.units.filter(u=>u.side===foe).map(u=>[u.id,u])),rec=p.rec.filter(e=>!STAFF_ALLY.has(e.type)),rnd=Math.random;
  const shuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  for(const e of rec){S.nid=Math.max(S.nid,e.id+1);e.fix=e.type&&tpl.has(e.id)?tpl.get(e.id):null;}
  // 沒辨識的接觸：兵種從「編制裡還沒對上的單位」抽，第 0 份照順序、之後打散
  const loose={land:[],sea:[]};
  rec.filter(e=>!e.type&&tpl.has(e.id)).forEach(e=>loose[isShip(tpl.get(e.id))?'sea':'land'].push(tpl.get(e.id)));
  if(smp){shuf(loose.land);shuf(loose.sea);}
  const trans=[],cargo=[];
  for(const e of rec){
    let b=e.fix;
    if(!b&&!e.type)b=loose[e.dom==='sea'?'sea':'land'].shift()||null;
    const type=b?b.type:e.type||(e.dom==='sea'?(foe==='atk'?'lst':'ff'):foe==='atk'?'amph':'res');
    if(type==='ff'&&!b)continue; // 守方沒有編制紀錄的海上接觸：多半是盟軍，由 uscSync 依公開的介入程度產生
    const u=b?JSON.parse(JSON.stringify(b)):mkUnit(foe,type,K(e.c,e.r));u.id=e.id;u.ship=null;
    u.hp=Math.max(1,Math.min(u.mhp||TYPES[type].hp,e.type&&e.hp?e.hp:u.hp));
    let k=K(e.c,e.r);const h0=TER[k],wet=isShip(u);
    if(smp&&(e.q==='stale'||e.q==='est')&&!(e.type==='cv')&&type!=='sam'&&type!=='heli'){ // 不明單位：在可能的移動範圍內隨機取一格
      const R=kmH(STAFFX.move*Math.min(STAFFX.moveMax,e.age)),c=Object.values(TER).filter(h=>hd(h,h0)<=R&&(wet?h.t==='sea':isLand(h)&&h.isl===h0.isl&&h.t!=='mtn'));
      if(c.length)k=c[Math.floor(rnd()*c.length)].k;
    }
    staffPut(u,k,h=>wet?h.t==='sea'||h.t==='port':isLand(h));
    if(type==='lst'||type==='ro')trans.push(u);
    else if(foe==='atk'&&e.q==='est'&&(type==='amph'||type==='mar'||type==='arm'))cargo.push(u);
  }
  for(const s of trans){ // 看到的運輸船多半載著部隊：從還沒看到的旅裡配一個上船（★）
    const want=s.type==='ro'?['arm','amph','mar']:['amph','mar','arm'];let i=-1;
    for(const w of want){i=cargo.findIndex(u=>u.type===w);if(i>=0)break;}
    if(i<0){S.units=S.units.filter(x=>x!==s);continue;}
    const u=cargo.splice(i,1)[0];u.ship=s.id;s.boundTo=u.id;u.c=s.c;u.r=s.r;
  }
  const ob=S.intel.ob[foe];for(const u of pre.units)if(u.side===side)ob[u.id]={type:u.type,c:u.c,r:u.r,dead:false,fl:!!u.fl,cvi:u.cvi==null?null:u.cvi};
  if(foe==='def'){ // 美日盟軍：依公開的介入程度進場，已辨識的艦艇移到情報圖上的位置
    mslSync();adSync();S.adLeft=MSL.adCap;samReset();uscSync();jmsSync();
    for(const e of p.rec){if(!STAFF_ALLY.has(e.type)||e.q==='est')continue;const u=S.units.find(x=>x.ally&&x.type===e.type&&!x._pl);if(u){u._pl=1;u.c=e.c;u.r=e.r;}}
  }
}
function staffVal(){ // 評分（攻方角度，單位＝步）：雙方地面兵力的消長、島上戰力、港口、台北
  let A=0,D=0;for(const u of S.units){if(isShip(u)||isSup(u))continue;if(u.side==='atk')A+=u.hp;else if(!isMsl(u)&&!u.ally)D+=u.hp;}
  const s=snap();return {A,D,as:s.as,ports:s.ports,tp:s.taipei?1:0};
}
async function staffSimRun(j){ // 一場試打：回傳攻方角度的評分 v；tr＝逐回合的評分（校準試打長度用）
  staffBuild(j.p,j.smp,j.plan);
  const T0=S.turn,P0=S.phase,a=staffVal(),W=STAFFX.w,tr=[];
  const val=()=>{const b=staffVal();return Math.round(((b.A-a.A)-(b.D-a.D)+b.as+b.ports*W.port+b.tp*W.taipei)*10)/10;};
  await new Promise((res,rej)=>{REC.resolve=res;self.onunhandledrejection=e=>rej(e.reason); // 後面回合的錯誤不在 runAI 的等待鏈上，不接住會一直等
    saveAuto=()=>{if(S.phase!==P0||S.turn===T0)return;tr.push(staffVal());if(S.turn>=T0+j.n){S.ctrl[P0]='human';res();}}; // 停在 n 回合後同一方的階段開始
    if(P0==='atk'&&S.units.some(u=>cvOwn(u)&&(u.cvwT===S.turn&&u.cvwB>0||u.cvwLT===S.turn&&u.cvwLB>0)))cvwStrike('atk'); // 還沒派的艦載機份額
    runAI(P0).catch(rej);});
  const e=S.over?endScores():null;
  return {v:val(),a,tr,turn:S.turn,over:!!S.over,fin:e?Math.round(e.A.total-e.D.total):null};
}
function staffWorkerEnv(){ // Worker 沒有 DOM：用什麼都能接的假元素頂著；設定選項的 value 真的記住（readSetup、saveApply 會用到）
  const g=self;g.window=g;g.innerWidth=1400;g.innerHeight=900;g.devicePixelRatio=1;g.parent=g;g.top=g;
  const cl={contains:()=>false,add(){},remove(){},toggle(){}},EL={};
  const mk=()=>{const st={value:'',hidden:true,innerHTML:'',textContent:'',checked:false,length:0,children:[],childNodes:[],dataset:{},options:[],classList:cl,width:0,height:0,offsetWidth:0,offsetHeight:0,scrollLeft:0,scrollTop:0,clientWidth:1400,clientHeight:900};
    const get=(o,k)=>{
      if(k in st)return st[k];
      if(k===Symbol.toPrimitive)return ()=>'';
      if(k===Symbol.iterator)return function*(){};
      if(k==='then'||typeof k==='symbol')return undefined;
      if(k==='querySelectorAll'||k==='getElementsByTagName'||k==='getClientRects')return ()=>[];
      if(k==='contains'||k==='matches'||k==='hasAttribute')return ()=>false;
      if(k==='getAttribute')return ()=>null;
      if(k==='getBoundingClientRect')return ()=>({left:0,top:0,width:0,height:0,right:0,bottom:0});
      return st[k]=mk();};
    return new Proxy(function(){},{get,set:(o,k,v)=>{st[k]=v;return true;},apply:()=>mk(),construct:()=>mk()});};
  const el=s=>EL[s]||(EL[s]=mk());g.staffEl=el;
  g.document={querySelector:el,getElementById:s=>el('#'+s),querySelectorAll:()=>[],createElement:mk,createElementNS:mk,createTextNode:mk,createDocumentFragment:mk,addEventListener(){},removeEventListener(){},
    body:mk(),head:mk(),documentElement:mk(),hidden:false,styleSheets:[],readyState:'complete',cookie:'',title:'',visibilityState:'visible'};
  const ls={};g.localStorage={getItem:k=>k in ls?ls[k]:null,setItem:(k,v)=>{ls[k]=String(v);},removeItem:k=>{delete ls[k];}};g.sessionStorage=g.localStorage;
  g.requestAnimationFrame=()=>0;g.cancelAnimationFrame=()=>{};g.setInterval=()=>0;g.fetch=()=>new Promise(()=>{});
  g.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});g.getComputedStyle=mk;g.alert=()=>{};g.confirm=()=>false;g.history={replaceState(){},pushState(){}};
  g.MutationObserver=g.ResizeObserver=g.IntersectionObserver=class{observe(){}disconnect(){}unobserve(){}};
  g.Image=g.HTMLElement=g.Element=g.Node=g.SVGElement=class{};
}
/* ---------- 主執行緒：Worker 池與建議 ---------- */
const STAFFW={ws:[],q:[],ver:0,url:null,bad:false};
const staffLite=()=>/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)||(navigator.hardwareConcurrency||4)<=2;
function staffWorkerSrc(){
  const fs=[...document.scripts].map(s=>s.src).filter(u=>/\/js\/(core|rules|ui|media|data|i18n)\/|\/js\/version\.js/.test(u)&&!/gate\.js|i18n\/dict|audio\.js|sfxbake|gamepad|core\/home\.js/.test(u));
  return '('+staffWorkerEnv+')();const LE=[];const LD=(u,n)=>{try{importScripts(u);}catch(e){LE.push(n+"："+e.message);}};\n'+fs.map(u=>(/core\/app\.js/.test(u)?'renderAll=()=>{};if(typeof DEFAULT_CFG==="undefined")throw new Error("載入失敗："+LE.slice(0,4).join("；"));for(const k in DEFAULT_CFG)staffEl("#"+k).value=DEFAULT_CFG[k];\n':'')+
    'LD('+JSON.stringify(u)+','+JSON.stringify(u.replace(/^.*\/js\//,'').replace(/\?.*/,''))+');').join('\n')+
    '\nonmessage=async e=>{let r;try{r=await staffSimRun(e.data);}catch(x){r={err:x.message+" "+String(x.stack).slice(0,500),LE};}postMessage(r);};';
}
function staffStop(){ // 關掉前先拿掉回呼：載入到一半被關的 Worker 還會送出錯誤事件，會誤關新開的
  STAFFW.ws.forEach(w=>{clearTimeout(w.tm);w.w.onmessage=w.w.onerror=null;w.w.terminate();});STAFFW.ws=[];STAFFW.q=[];}
function staffFeed(w){
  const j=STAFFW.q.shift();if(!j){w.job=null;return;}
  w.job=j;w.tm=setTimeout(()=>staffFail('逾時'),STAFFX.jobMs);w.w.postMessage(j.msg);
}
function staffFail(why){const js=STAFFW.q.concat(STAFFW.ws.map(w=>w.job).filter(Boolean));staffStop();js.forEach(j=>j.done({err:why}));}
function staffJobs(msgs,nw){ // 分給 nw 個 Worker；全部做完回傳結果（順序同 msgs）；載入或執行失敗回傳 {err}
  if(!STAFFW.url)STAFFW.url=URL.createObjectURL(new Blob([staffWorkerSrc()],{type:'text/javascript'}));
  const all=Promise.all(msgs.map(msg=>new Promise(done=>STAFFW.q.push({msg,done}))));
  while(STAFFW.ws.length<nw){const w={w:new Worker(STAFFW.url),job:null,tm:0};
    w.w.onmessage=e=>{clearTimeout(w.tm);const j=w.job;w.job=null;if(j)j.done(e.data);staffFeed(w);};
    w.w.onerror=e=>staffFail(e.message||'Worker 載入失敗');STAFFW.ws.push(w);}
  STAFFW.ws.forEach(w=>{if(!w.job)staffFeed(w);});
  return all;
}
function staffKnown(side){let k=0,n=0;const Z=staffZones(side);for(const z in Z){k+=Z[z].id+Z[z].ct;n+=Z[z].id+Z[z].ct+Z[z].st+Z[z].est;}return n?k/n:1;}
const staffSgn=v=>(v>0?'+':v<0?'−':'')+Math.abs(Math.round(v*10)/10);
function staffJudge(side,plans,n,res,known){ // 各方案 × 各份推估的評分 → 建議
  const sg=side==='atk'?1:-1,rows=plans.map((p,i)=>{const v=res.slice(i*n,i*n+n).map(r=>r.v*sg);return {p,v,avg:v.reduce((a,b)=>a+b,0)/n,min:Math.min(...v)};}),o=rows.slice().sort((a,b)=>b.avg-a.avg||b.min-a.min);
  const best=o[0],gap=o[0].avg-o[1].avg;let agree=0;for(let i=0;i<n;i++)if(rows.every(r=>r===best||best.v[i]>r.v[i]))agree++;
  const few=known<STAFF.conf[1],even=few||gap<STAFFX.gap||agree<n; // few＝敵情掌握不到一半，實測建議和猜的一樣； 每一份推估戰局裡都是最好，才敢下結論
  const conf=even?'低':gap>=STAFFX.agree&&known>=STAFF.conf[0]?'高':'中';
  return {side,rows,best,even,gap,agree,n,known,conf,
    t:few?'敵情不足，分不出哪個方案較好（'+rows.map(r=>r.p.n).join('、')+'）':even?'各方案差別不大（'+rows.map(r=>r.p.n).join('、')+'），可依你的判斷':'建議：'+best.p.n+'（'+best.p.d+'），接下來 '+STAFFX.turns+' 回合較有利',
    why:'用 '+n+' 份推估戰局'+'各試打 '+STAFFX.turns+' 回合（電腦代打雙方），'+SIDE[side]+'平均得分：'+rows.map(r=>r.p.n+' '+staffSgn(r.avg)+'（最差 '+staffSgn(r.min)+'）').join('、')+
      (even?'':'；每一份都是這個方案最好'),
    risk:(known<.995?'敵軍約 '+Math.round((1-known)*100)+'% 位置不明，存量是估計值；':'')+(best.min<best.avg-STAFFX.agree?'最差的情況比平均差很多；':'')+'只看接下來 '+STAFFX.turns+' 回合，不代表最後勝負'};
}
async function staffAdvise(side,o){ // 回傳建議；o＝{n,lite,workers}
  o=o||{};const lite=o.lite===undefined?staffLite():o.lite,n=o.n||(lite?STAFFX.nLite:STAFFX.n),p=staffPack(side),plans=staffPlans(side,lite),known=staffKnown(side),msgs=[];
  for(const plan of plans)for(let smp=0;smp<n;smp++)msgs.push({p,smp,plan,n:STAFFX.turns});
  const res=await staffJobs(msgs,o.workers||(lite?1:STAFFX.workers)),e=res.find(r=>r.err);
  return e?{err:e.err,LE:e.LE}:Object.assign(staffJudge(side,plans,n,res,known),{res});
}
let STAFFOP={st:'',ver:0};
function staffOps(){ // 輪到玩家的階段開始時呼叫：背景試打，完成後更新參謀卡片
  staffStop(); // 上一個階段沒算完的不要了
  const ver=++STAFFW.ver,mis=typeof MISSION!=='undefined'&&MISSION;STAFFOP={st:'',ver,k:S?S.turn+S.phase:''};
  if(!STAFFX_ON||STAFFW.bad||mis||typeof Worker==='undefined'||typeof importScripts==='function'||!S||!S.started||S.over||S.sim||S.video||!S.ctrl||S.ctrl[S.phase]!=='human'||!STAFFX_SIDE[S.phase]||$('#optStaff').value!=='1'){staffStop();return Promise.resolve(null);}
  STAFFOP.st='run';
  return staffAdvise(S.phase).catch(e=>({err:e.message})).then(a=>{
    if(ver!==STAFFW.ver)return null;
    staffStop(); // 算完就關掉 Worker，不佔記憶體（下次重開約 1 秒）
    if(a.err){STAFFW.bad=true;staffStop();console.warn('作戰參謀試算失敗：'+a.err);STAFFOP.st='err';}else Object.assign(STAFFOP,{st:'ok',a});
    staffRender();return a;});
}
function staffOpsHTML(){ // 參謀卡片裡「作戰參謀」的部分
  if(STAFFOP.st==='run')return '<div class="stn"><div><b>🧭 作戰參謀</b>：參謀研判中…</div><div class="stw">在背景試打各方案，不影響操作。</div></div>';
  if(STAFFOP.st==='err')return '<div class="stn"><div class="stw">🧭 作戰參謀：這個瀏覽器無法在背景試打，這一局不提供方案建議。</div></div>';
  if(STAFFOP.st!=='ok')return '';
  const a=STAFFOP.a;return '<div class="stn"><div><b>🧭 作戰參謀　'+a.t+'</b> <span class="sc'+a.conf+'">信心 '+a.conf+'</span></div><div class="stw">依據：'+a.why+'</div><div class="stw">風險：'+a.risk+'</div></div>';
}
