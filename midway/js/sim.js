'use strict';
/* ---------- 中途島航艦對決：模擬核心（不碰 DOM，Node 可直接跑） ----------
   座標 km（x 向東、y 向北），時間＝05:00 起算的分鐘，每步 1 分鐘，840＝19:00。
   所有隨機吃戰局種子（mwRng）。數值皆為遊戲值，見 SPEC.md。 */
if(typeof module!=='undefined'&&typeof MW_PLANES==='undefined')Object.assign(globalThis,require('./data.js'));

const MW_END=840, MW_MAP=800;
const MW_KN=kn=>kn*1.852/60;   // 節 → km／分

function mwRng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
const mwD=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const mwBrg=(a,b)=>Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI;   // 方位角（0＝北，順時針）
const mwHHMM=t=>{const m=300+Math.round(t);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};

/* cfg：{J:{cv,esc:[類型…],air:{機型:架數},wpn:{機型:武器},doct}, U:{…}} */
function mwNew(cfg,seed){
  const R=mwRng(seed||1);
  const S={t:0,seed:seed||1,R,gid:0,groups:[],log:[],pend:[],fx:[],picks:{J:{},U:{}},human:{},wait:null,over:false,winner:null,clouds:[],sides:{}};
  for(let i=0;i<14;i++)S.clouds.push({x:R()*MW_MAP,y:R()*MW_MAP,r:30+R()*50});
  const j={x:150+R()*100,y:250+R()*300};
  const ang=(60+R()*60)*Math.PI/180, D=cfg.dist||MW_DIST0,dist=D+R()*D*0.2;
  const u={x:j.x+Math.sin(ang)*dist,y:j.y+Math.cos(ang)*dist};
  for(const sd of ['J','U']){
    const c=cfg[sd], cv=MW_CV[c.cv], p=sd==='J'?j:u, e=sd==='J'?u:j;
    const used={};
    const ships=[{cls:c.cv,cv:true,name:cv.name,hp:cv.hp,aa:cv.aa,gun:0,torp:0,kn:cv.kn}];
    for(const k of c.esc){const E=MW_ESC[k];used[k]=(used[k]||0);ships.push({cls:k,name:E.names[used[k]++%E.names.length],hp:E.hp,aa:E.aa,gun:E.gun,torp:E.torp,kn:E.kn,scout:E.scout});}
    ships.forEach(s=>{s.dmg=0;s.flood=0;s.fire=0;s.deck=0;s.sunk=false;s.torpUsed=false;});
    const air={};
    for(const [k,n] of Object.entries(c.air||cv.air))air[k]={ready:n,prep:[],spot:0,wpn:(c.wpn&&c.wpn[k])||(MW_PLANES[k].wpn||[null])[0]};
    const nF=Object.entries(air).filter(([k])=>MW_PLANES[k].role==='F').reduce((a,[,v])=>a+v.ready,0);
    S.sides[sd]={id:sd,cfg:c,doct:c.doct,ships,air,x:p.x,y:p.y,hdg:0,kn:18,
      intelBrg:mwBrg(p,e)+(R()*60-30),contact:null,firstSeen:null,
      deck:{op:null,q:[]},escRes:Math.round(nF*c.doct.escort),strikes:0,lastStrike:-999,
      deckRepT:0,out:false,outWhy:'',
      lost:{},kills:0,sunkCost:0,warned:-999,fireCaught:0};
    mwFormation(S.sides[sd]);
  }
  mwLog(S,null,'戰局開始：雙方艦隊相距約 '+Math.round(dist)+' km，彼此只知道大概方向。');
  return S;
}

function mwFormation(sd){
  const r=sd.doct.form==='spread'?8:3, n=sd.ships.length-1;
  sd.ships.forEach((s,i)=>{if(!i){s.ox=0;s.oy=0;return;}const a=(i-1)/n*Math.PI*2;s.ox=Math.sin(a)*r;s.oy=Math.cos(a)*r;});
}
const mwFoe=s=>s==='J'?'U':'J';
const mwCV=sd=>sd.ships[0];
function mwLog(S,side,msg,kind){S.log.push({t:S.t,side,msg,kind:kind||''});}
function mwShipPos(sd,s){const h=sd.hdg*Math.PI/180,c=Math.cos(h),n=Math.sin(h);return{x:sd.x+s.ox*c+s.oy*n,y:sd.y-s.ox*n+s.oy*c};}
function mwInCloud(S,p){return S.clouds.some(c=>mwD(c,p)<c.r);}
function mwVis(S,p){return mwInCloud(S,p)?15:40;}
function mwVolatile(sd){let v=0;for(const a of Object.values(sd.air)){v+=a.spot+a.prep.reduce((x,y)=>x+y.n,0)+a.ready*0.4;}return v;}
function mwLose(sd,type,n,why){if(n<=0)return;sd.lost[type]=(sd.lost[type]||0)+n;}
function mwBinom(S,n,p){let k=0;p=Math.max(0,Math.min(1,p));for(let i=0;i<n;i++)if(S.R()<p)k++;return k;}
function mwFleetKn(sd){const alive=sd.ships.filter(s=>!s.sunk);return Math.min(...alive.map(s=>s.kn-s.flood*3));}

/* ---------- 飛機群 ---------- */
function mwGroup(S,sd,kind,pl,extra){
  const g=Object.assign({id:++S.gid,side:sd.id,kind,pl:Object.assign({},pl),x:sd.x,y:sd.y,st:'out',tx:sd.x,ty:sd.y,legs:[]},extra||{});
  const ks=Object.keys(g.pl).filter(k=>g.pl[k]>0);
  g.spd=Math.min(...ks.map(k=>MW_PLANES[k].spd))/60;
  const rad=Math.min(...ks.map(k=>MW_PLANES[k].rad*(MW_WPN[(g.wpn||{})[k]]||{radK:1}).radK));
  g.rad=rad;g.fuel=kind==='cap'?150:2*rad/g.spd+(kind==='scout'?20:40);
  S.groups.push(g);return g;
}
const mwGN=g=>Object.values(g.pl).reduce((a,b)=>a+b,0);
function mwKill(S,g,type,n,why){
  n=Math.min(n,g.pl[type]||0);if(n<=0)return 0;g.pl[type]-=n;mwLose(S.sides[g.side],type,n,why);return n;
}

/* ---------- 甲板作業 ---------- */
function mwDeckOK(sd){return !sd.out&&mwCV(sd).deck<2&&!mwCV(sd).sunk;}
function mwDeckPush(sd,op,front){if(front)sd.deck.q.unshift(op);else sd.deck.q.push(op);}
function mwDeckStep(S,sd){
  const D=sd.deck;
  if(!mwDeckOK(sd))return;
  if(D.op&&S.t>=D.op.until){mwDeckDone(S,sd,D.op);D.op=null;}
  if(D.op)return;
  // 回收優先於尚未開始的排列（飛機在天上沒油就掉海）
  const ri=D.q.findIndex(o=>o.k==='recover');
  const op=ri>=0?D.q.splice(ri,1)[0]:D.q.shift();
  if(!op)return;
  if(op.k==='spot'){
    let n=0;for(const [k,m] of Object.entries(op.pkg)){const a=sd.air[k];const take=Math.min(m,a.ready);a.ready-=take;a.spot+=take;op.pkg[k]=take;n+=take;}
    if(!n)return;op.until=S.t+12+Math.ceil(n/4);
  }else if(op.k==='launch'){
    const n=Object.values(op.pkg).reduce((a,b)=>a+b,0);op.until=S.t+Math.max(1,Math.ceil(n/3));
  }else if(op.k==='recover'){
    const g=op.g;if(!S.groups.includes(g)){return;}op.until=S.t+Math.max(1,Math.ceil(mwGN(g)/3));
  }else if(op.k==='scramble'){
    let n=0;for(const [k,a] of Object.entries(sd.air)){if(MW_PLANES[k].role!=='F')continue;const free=Math.max(0,a.ready-(op.keep||0));if(free>0){a.ready-=free;a.spot+=free;op.pkg={[k]:free};n=free;}}
    if(!n)return;op.until=S.t+Math.max(2,Math.ceil(n/3));
  }
  D.op=op;
}
function mwDeckDone(S,sd,op){
  if(op.k==='spot'){mwDeckPush(sd,{k:'launch',pkg:op.pkg,strike:op.strike},true);return;}
  if(op.k==='launch'||op.k==='scramble'){
    for(const [k,n] of Object.entries(op.pkg))sd.air[k].spot-=n;
    if(op.k==='scramble'||op.cap){mwGroup(S,sd,'cap',op.pkg,{st:'cap'});if(op.k==='scramble')mwLog(S,sd.id,'緊急起飛戰鬥機 '+Object.values(op.pkg).reduce((a,b)=>a+b,0)+' 架攔截。');return;}
    if(op.scout){mwScoutGo(S,sd,op.pkg,op.brgs);return;}
    mwStrikeGo(S,sd,op.pkg,op.strike);return;
  }
  if(op.k==='recover'){
    const g=op.g;
    for(const [k,n] of Object.entries(g.pl)){if(n<=0)continue;const a=sd.air[k];const fighter=MW_PLANES[k].role==='F';a.prep.push({n,until:S.t+(fighter?20:45)});}
    S.groups.splice(S.groups.indexOf(g),1);
  }
}
function mwPrepStep(S,sd){
  for(const a of Object.values(sd.air)){a.prep=a.prep.filter(p=>{if(S.t>=p.until){a.ready+=p.n;return false;}return true;});}
}

/* ---------- 偵察 ---------- */
function mwScoutPlan(sd,n){
  const brgs=[];const spread=120;
  for(let i=0;i<n;i++)brgs.push(sd.intelBrg-spread/2+(n>1?spread*i/(n-1):spread/2));
  return brgs;
}
function mwScoutGo(S,sd,pkg,brgs){
  let i=0;
  for(const [k,n] of Object.entries(pkg))for(let m=0;m<n;m++){
    const g=mwGroup(S,sd,'scout',{[k]:1});const b=(brgs[i++%brgs.length])*Math.PI/180,R=g.rad*0.9;
    const p1={x:sd.x+Math.sin(b)*R,y:sd.y+Math.cos(b)*R},b2=b+Math.PI/2,p2={x:p1.x+Math.sin(b2)*60,y:p1.y+Math.cos(b2)*60};
    g.legs=[p1,p2];[g.tx,g.ty]=[p1.x,p1.y];
  }
}
function mwLaunchScouts(S,sd){
  const want=sd.doct.scouts;let n=0;const brgs=mwScoutPlan(sd,want);
  // 日方：巡洋艦／戰艦的水上偵察機用彈射器起飛，不占甲板；蒼龍的十三試艦爆優先
  if(sd.air.D4Y1C&&sd.air.D4Y1C.ready){const m=Math.min(want,sd.air.D4Y1C.ready);sd.air.D4Y1C.ready-=m;sd.air.D4Y1C.spot+=m;mwDeckPush(sd,{k:'launch',pkg:{D4Y1C:m},scout:true,brgs:brgs.slice(0,m)});n+=m;}
  const fl=sd.ships.filter(s=>s.scout).reduce((a,s)=>a+s.scout,0);
  if(sd.id==='J'&&n<want&&fl>0){const m=Math.min(want-n,fl);mwScoutGo(S,sd,{E13A1:m},brgs.slice(n));n+=m;}
  if(n<want){
    // 美方：由 SBD 兼任（占用攻擊兵力，從甲板起飛）；日方沒有水偵就用艦攻
    const k=sd.id==='U'?'SBD3':'B5N2',a=sd.air[k];const m=Math.min(want-n,a?a.ready:0);
    if(m>0){a.ready-=m;a.spot+=m;mwDeckPush(sd,{k:'launch',pkg:{[k]:m},scout:true,brgs:brgs.slice(n)});n+=m;}
  }
  if(n)mwLog(S,sd.id,'派出偵察機 '+n+' 架，扇形搜索方位 '+Math.round((sd.intelBrg+360)%360)+'° 一帶。');
}
function mwReport(S,sd,foe,acc,cvP){
  const R=S.R,gx=()=>(R()+R()+R()-1.5)*acc;
  const c={x:foe.x+gx(),y:foe.y+gx(),t:S.t,n:foe.ships.filter(s=>!s.sunk).length};
  const prev=sd.contact;
  c.hasCV=(prev&&prev.hasCV&&S.t-prev.t<90)||R()<cvP;
  if(prev&&S.t-prev.t<=40&&S.t>prev.t){c.vx=(c.x-prev.x)/(S.t-prev.t);c.vy=(c.y-prev.y)/(S.t-prev.t);const v=Math.hypot(c.vx,c.vy);if(v>1){c.vx/=v;c.vy/=v;}}
  else if(prev){c.vx=prev.vx||0;c.vy=prev.vy||0;}else{c.vx=0;c.vy=0;}
  if(!prev||S.t-prev.t>60)mwLog(S,sd.id,'偵察回報：發現敵艦 '+c.n+' 艘'+(c.hasCV?'，其中有航艦！':'（沒有看到航艦）')+'距離約 '+Math.round(mwD(sd,c))+' km。','spot');
  else if(c.hasCV&&!prev.hasCV)mwLog(S,sd.id,'偵察回報更正：敵艦隊中有航艦！','spot');
  if(sd.firstSeen==null)sd.firstSeen=S.t;
  sd.contact=c;
}
function mwEst(sd,t){const c=sd.contact;if(!c)return null;const dt=t-c.t;return{x:c.x+(c.vx||0)*dt,y:c.y+(c.vy||0)*dt};}

/* ---------- 攻擊隊 ---------- */
function mwStrikePkg(sd,P){
  const half=(sd.doct.waves==='two'||P==='half')&&sd.strikes===0&&P!=='full';
  const pkg={};let nb=0;
  for(const [k,a] of Object.entries(sd.air)){
    const r=MW_PLANES[k].role;if(r!=='D'&&r!=='T')continue;
    const m=half?Math.ceil(a.ready/2):a.ready;if(m>0){pkg[k]=m;nb+=m;}
  }
  const fk=Object.keys(sd.air).find(k=>MW_PLANES[k].role==='F');
  if(fk){const e=Math.min(sd.escRes,sd.air[fk].ready);let m=half?Math.ceil(e/2):e;if(P==='now')m=Math.ceil(m/2);if(m>0)pkg[fk]=m;}
  return {pkg,nb};
}
function mwPkgRad(sd,pkg){
  return Math.min(...Object.keys(pkg).map(k=>MW_PLANES[k].rad*(MW_WPN[sd.air[k].wpn]||{radK:1}).radK));
}
function mwStrikeGo(S,sd,pkg,info){
  const wpn={};for(const k of Object.keys(pkg))wpn[k]=sd.air[k].wpn;
  const fk=Object.keys(pkg).find(k=>MW_PLANES[k].role==='F');
  if(fk)sd.escRes=Math.max(0,sd.escRes-pkg[fk]);
  const wave=info.wave,M=info.mode,far=info.far||0,acc=M==='full'?1.15:M==='close'?1.1:M==='max'?0.9:1;
  const timing=M==='now'||M==='max'||M==='half'?'now':M==='full'||M==='close'?'form':sd.doct.timing;
  if(timing==='form'){
    const g=mwGroup(S,sd,'strike',pkg,{wpn,st:'form',formUntil:S.t+10,wave,acc,far});
    mwLog(S,sd.id,'第 '+wave+' 波攻擊隊 '+mwGN(g)+' 架起飛完畢，集結後一起出發。');
  }else{
    // 立刻出擊：各機種各自出發，戰鬥機平均分給各轟炸機隊
    const bk=Object.keys(pkg).filter(k=>MW_PLANES[k].role!=='F');
    const f=fk?pkg[fk]:0;
    bk.forEach((k,i)=>{const pl={[k]:pkg[k]};const fe=Math.floor(f/bk.length)+(i<f%bk.length?1:0);if(fk&&fe)pl[fk]=fe;mwGroup(S,sd,'strike',pl,{wpn,st:'out',wave,acc,far});});
    mwLog(S,sd.id,'第 '+wave+' 波攻擊隊起飛後各隊立刻出發（'+bk.map(k=>MW_PLANES[k].short).join('、')+'分頭前往）。');
  }
}
function mwTryStrike(S,sd){
  const c=sd.contact;if(!c||S.t-c.t>60)return;
  const twoOK=sd.doct.waves==='two'&&sd.strikes===1&&S.t-sd.lastStrike>=60;
  const busy=S.groups.some(g=>g.side===sd.id&&g.kind==='strike')||sd.deck.q.some(o=>o.strike)||(sd.deck.op&&sd.deck.op.strike);
  if(busy&&!twoOK)return;
  if(sd.deck.q.some(o=>o.strike)||(sd.deck.op&&sd.deck.op.strike))return;
  const P=sd.strikes===0?mwPick(S,sd,sd.id==='J'?'jstrike':'ustrike'):undefined;
  if(sd.holdUntil&&S.t<sd.holdUntil){sd.closing=P==='close';return;}
  if(!c.hasCV&&S.t-sd.firstSeen<45)return;   // 還沒確認有航艦：先等等
  const {pkg,nb}=mwStrikePkg(sd,P);if(nb<6)return;
  const est=mwEst(sd,S.t+30),d=mwD(sd,est),rad=mwPkgRad(sd,pkg);
  if(d>rad*(P==='max'?1.0:P==='close'?0.75:0.95)){sd.closing=true;return;}
  const spd=Math.min(...Object.keys(pkg).map(k=>MW_PLANES[k].spd))/60;
  if(S.t+25+(mwPick(S,sd,'dusk')==='stay'?1:2)*d/spd>MW_END-10)return;   // 天黑前回不來（「留下再打一波」：只要天黑前打得到）
  sd.closing=false;sd.strikes++;sd.lastStrike=S.t;
  mwDeckPush(sd,{k:'spot',pkg,strike:{wave:sd.strikes,mode:P,far:d/rad}});
  mwLog(S,sd.id,'下令第 '+sd.strikes+' 波攻擊：甲板開始排列攻擊隊（目標距離約 '+Math.round(d)+' km）。');
}

/* ---------- 上空掩護 ---------- */
function mwCapStep(S,sd){
  if(sd.out)return;
  const fk=Object.keys(sd.air).find(k=>MW_PLANES[k].role==='F');if(!fk)return;
  const a=sd.air[fk];
  const up=S.groups.filter(g=>g.side===sd.id&&g.kind==='cap'&&g.st==='cap').reduce((x,g)=>x+(g.pl[fk]||0),0);
  const pending=sd.deck.q.some(o=>o.cap)||(sd.deck.op&&sd.deck.op.cap);
  const total=a.ready+a.spot+a.prep.reduce((x,p)=>x+p.n,0)+up;
  const want=Math.ceil(Math.max(0,total-sd.escRes)/2);
  if(!pending&&up<want){const m=Math.min(want-up,a.ready-sd.escRes);if(m>=3){a.ready-=m;a.spot+=m;mwDeckPush(sd,{k:'launch',pkg:{[fk]:m},cap:true});}}
}
function mwWarn(S,sd){
  // 美方有雷達，約 110 km 外就知道敵機來襲；日方靠目視，約 40 km
  const R=sd.id==='U'?110:40;
  const inc=S.groups.some(g=>g.side!==sd.id&&g.kind==='strike'&&mwD(g,sd)<R);
  if(inc&&S.t-sd.warned>30){
    sd.warned=S.t;mwLog(S,sd.id,(sd.id==='U'?'雷達':'瞭望哨')+'發現敵機來襲！','warn');
    if(mwDeckOK(sd)&&!(sd.deck.op&&sd.deck.op.k==='spot'))mwDeckPush(sd,{k:'scramble',keep:sd.escRes},true);
  }
}

/* ---------- 空襲結算 ---------- */
function mwAttack(S,g){
  const sd=S.sides[g.side],foe=S.sides[mwFoe(g.side)];
  const alive=foe.ships.filter(s=>!s.sunk);if(!alive.length)return;
  let tgt=mwCV(foe);
  if(sd.doct.target==='near'||tgt.sunk){let best=null,bd=1e9;for(const s of alive){const d=mwD(g,mwShipPos(foe,s));if(d<bd){bd=d;best=s;}}tgt=best;}
  const fk=Object.keys(g.pl).find(k=>MW_PLANES[k].role==='F');
  const caps=S.groups.filter(c=>c.side===foe.id&&c.kind==='cap'&&c.st==='cap'&&mwD(c,foe)<30);
  const cfk=Object.keys(foe.air).find(k=>MW_PLANES[k].role==='F');
  let C=caps.reduce((a,c)=>a+(c.pl[cfk]||0),0);
  const E=fk?g.pl[fk]:0;
  const txt=[];
  // 給畫面特效用的攻擊明細：每機種到場架數、被攔截、被防空擊落、命中
  const fx={k:'atk',t:S.t,side:g.side,foe:foe.id,from:{x:g.x,y:g.y},ty:{},esc:E,cap:C};
  for(const k of Object.keys(g.pl))if(MW_PLANES[k].role!=='F'&&g.pl[k])fx.ty[k]={n0:g.pl[k],cap:0,flak:0,hits:0,w:g.wpn[k]};
  if(C>0&&E>0){
    const cE=Math.min(C,E),cA=MW_PLANES[cfk].air,eA=MW_PLANES[fk].air;
    const lostE=mwKill(S,g,fk,mwBinom(S,cE,0.3*cA/(cA+eA)/MW_PLANES[fk].tough),'空戰');
    const lostC=mwBinom(S,E,0.3*eA/(cA+eA)/MW_PLANES[cfk].tough);
    mwCapLoss(S,caps,cfk,lostC);foe.kills+=0;sd.kills+=lostC;foe.kills+=lostE;
    C=Math.max(0,C-lostC-cE);
    txt.push('護航纏鬥：我方掉 '+lostE+' 架、擊落掩護機 '+lostC+' 架');
  }
  // 2. 掩護機攔截轟炸機（魚雷機低空進入會把掩護機拉低，之後的俯衝轟炸機較少遭攔截）
  const hasT=Object.keys(g.pl).some(k=>MW_PLANES[k].role==='T'&&g.pl[k]>0);
  const cp=mwPick(S,foe,'cap');
  const low=cp==='low'||(cp===undefined&&foe.capLowT!=null&&S.t-foe.capLowT<=12);
  let shot=0;
  for(const k of Object.keys(g.pl)){
    const P=MW_PLANES[k];if(P.role==='F'||!g.pl[k])continue;
    let c=C;if(P.role==='D'&&low)c=Math.round(C*(cp==='low'?0.2:0.3));
    const ck=cp==='low'?(P.role==='T'?2:1):cp==='high'?(P.role==='T'?0.4:1.6):cp==='split'?0.9:1;
    const p=Math.min(0.6,c*0.03*ck*(cfk?MW_PLANES[cfk].air:0)/10/P.tough*(P.role==='T'?1.3:1));
    const k1=mwKill(S,g,k,mwBinom(S,g.pl[k],p),'攔截');shot+=k1;foe.kills+=k1;if(fx.ty[k])fx.ty[k].cap=k1;
  }
  if(hasT&&C>0)foe.capLowT=S.t;
  // 3. 艦隊防空
  const tp=mwShipPos(foe,tgt);
  let AA=0;for(const s of alive){const near=mwD(mwShipPos(foe,s),tp)<5;AA+=s===tgt?s.aa:(near?s.aa:s.aa*0.4);}
  if(foe.doct.form==='tight')AA=alive.reduce((a,s)=>a+s.aa,0);
  let flak=0;
  for(const k of Object.keys(g.pl)){
    const P=MW_PLANES[k];if(P.role==='F'||!g.pl[k])continue;
    const p=Math.min(0.5,AA*0.012*(P.role==='T'?1.2:0.8));
    const k1=mwKill(S,g,k,mwBinom(S,g.pl[k],p),'防空');flak+=k1;foe.kills+=k1;if(fx.ty[k])fx.ty[k].flak=k1;
  }
  if(shot||flak)txt.push('轟炸機被攔截擊落 '+shot+' 架、被防空擊落 '+flak+' 架');
  // 4. 投彈：命中先排入佇列，這一分鐘結束時一起生效（同時結算）
  const dcp=mwPick(S,foe,'dc'),burning=mwCV(foe).fire>0.2;
  const accK=(foe.doct.form==='spread'?0.85:1)*(tgt.cv?1:0.6)*(g.acc||1)*(burning&&dcp==='stop'?1.25:burning&&dcp==='run'?0.85:1);
  const hits=[];
  for(const k of Object.keys(g.pl)){
    const P=MW_PLANES[k];if(P.role==='F'||!g.pl[k])continue;
    const W=MW_WPN[g.wpn[k]];if(!W)continue;
    const h=mwBinom(S,g.pl[k],W.acc*accK);
    for(let i=0;i<h;i++)S.pend.push({side:foe.id,ship:tgt,w:g.wpn[k],by:g.side});
    if(h)hits.push(P.short+' '+W.name+' 命中 '+h+' 發');
    fx.ty[k].hits=h;
  }
  fx.ship=tgt;fx.aa=AA;S.fx.push(fx);
  mwLog(S,g.side,'攻擊隊抵達，目標「'+tgt.name+'」。'+txt.join('；')+(txt.length?'；':'')+(hits.length?hits.join('、')+'！':'全部落空。'),'atk');
  g.attacked=true;
}
function mwCapLoss(S,caps,fk,n){for(const c of caps){if(n<=0)break;const m=Math.min(n,c.pl[fk]||0);c.pl[fk]-=m;mwLose(S.sides[c.side],fk,m);n-=m;}}

function mwApplyHits(S){
  const q=S.pend;S.pend=[];
  const byShip=new Map();
  for(const h of q){if(!byShip.has(h.ship))byShip.set(h.ship,{side:h.side,list:[]});byShip.get(h.ship).list.push(h);}
  for(const [s,o] of byShip){
    const sd=S.sides[o.side];if(s.sunk)continue;
    let bombs=0;
    for(const h of o.list){const W=MW_WPN[h.w]||{dmg:h.dmg||1};s.dmg+=W.dmg||0;if(W.flood)s.flood+=W.flood;if(s.cv&&W.deck){s.deck+=W.deck;bombs++;}}
    if(bombs){
      // 甲板上排列中、機庫裡正在加油掛彈的飛機最危險；停在機庫的待命機只算一點點
      const hot=Object.values(sd.air).reduce((v,a)=>v+a.spot+a.prep.reduce((x,p)=>x+p.n,0),0);
      const cold=Object.values(sd.air).reduce((v,a)=>v+a.ready,0);
      s.fire+=bombs*0.3+(hot>=1?bombs*hot/20:0)+cold*0.004*bombs;
      if(hot>=1){
        sd.fireCaught++;let burnt=0;
        for(const [k,a] of Object.entries(sd.air)){
          const pn=a.prep.reduce((x,p)=>x+p.n,0),b2=Math.ceil(pn*Math.min(1,0.5*bombs)),b3=Math.min(a.ready,Math.ceil(a.ready*0.1*bombs));
          let r=b2;a.prep.forEach(p=>{const m=Math.min(r,p.n);p.n-=m;r-=m;});
          const n=a.spot+b2+b3;a.spot=0;a.ready-=b3;burnt+=n;mwLose(sd,k,n);
        }
        mwLog(S,sd.id,'「'+s.name+'」中彈 '+bombs+' 發時，甲板與機庫裡有加滿油、掛好彈的飛機，引發大火！燒毀 '+burnt+' 架。','fire');
      }
    }
    if(s.dmg>=s.hp)mwSink(S,sd,s);
  }
}
function mwSink(S,sd,s){
  if(s.sunk)return;s.sunk=true;
  const foe=S.sides[mwFoe(sd.id)];
  if(s.cv){
    for(const [k,a] of Object.entries(sd.air)){mwLose(sd,k,a.ready+a.spot+a.prep.reduce((x,p)=>x+p.n,0));a.ready=0;a.spot=0;a.prep=[];}
    mwOut(S,sd,'沉沒');
  }else foe.sunkCost+=MW_ESC[s.cls].cost;
  mwLog(S,sd.id,'「'+s.name+'」沉沒。','sink');
}
function mwOut(S,sd,why){if(sd.out)return;sd.out=true;sd.outWhy=why;
  // 艦上的飛機無法再起飛，計為損失
  for(const [k,a] of Object.entries(sd.air)){mwLose(sd,k,a.ready+a.spot+a.prep.reduce((x,p)=>x+p.n,0));a.ready=0;a.spot=0;a.prep=[];}
  mwLog(S,sd.id,'航艦「'+mwCV(sd).name+'」'+why+'，無法再起降飛機。','out');}

function mwShipStep(S,sd){
  const cv=mwCV(sd);
  for(const s of sd.ships){
    if(s.sunk||s.fire<=0)continue;
    s.dmg+=s.fire*0.03;
    const dp=mwPick(S,sd,'dc'),dc=(sd.id==='U'?0.25:0.1)*(dp==='stop'?3:dp==='run'?0.7:1);s.fire=Math.max(0,s.fire*(1-0.05*dc)-(dp==='stop'?0.015:0.005));
    if(s.dmg>=s.hp)mwSink(S,sd,s);
  }
  if(cv.sunk)return;
  // 火勢連續約 4 分鐘維持在失控程度才算失控（給損管一點時間）
  if(cv.fire>=3){sd.fireHi=(sd.fireHi||0)+1;if(sd.fireHi>=4&&!sd.out)mwOut(S,sd,'火勢失控');}else sd.fireHi=0;
  if(cv.deck>=4&&!sd.out)mwOut(S,sd,'飛行甲板全毀');
  // 甲板搶修：火勢控制住才修；美方約 60 分修 1 點，日方約 150 分
  if(!sd.out&&cv.deck>0&&cv.fire<0.5){
    sd.deckRepT+=1;const need=sd.id==='U'?60:150;
    if(sd.deckRepT>=need){sd.deckRepT=0;cv.deck--;if(cv.deck===1)mwLog(S,sd.id,'「'+cv.name+'」飛行甲板搶修完成，恢復起降。');}
  }
}

/* ---------- 水面交戰 ---------- */
function mwSurface(S){
  const J=S.sides.J,U=S.sides.U,d=mwD(J,U);if(d>30)return;
  if(!S.surfLog){S.surfLog=true;mwLog(S,null,'雙方艦隊進入目視距離，爆發水面交戰！','surf');}
  for(const [a,b] of [[J,U],[U,J]]){
    const tg=b.ships.filter(s=>!s.sunk);if(!tg.length)continue;
    const nk=a.id==='J'&&mwPick(S,a,'dusk')==='night'&&S.t>=MW_END-90?1.6:1;   // 日方夜戰（火砲與九三式魚雷）
    for(const s of a.ships){
      if(s.sunk)continue;
      if(s.gun&&S.R()<s.gun*0.006*nk)S.pend.push({side:b.id,ship:tg[Math.floor(S.R()*tg.length)],dmg:1,kind:'gun',by:a.id});
      if(s.torp&&!s.torpUsed&&d<15){s.torpUsed=true;const h=mwBinom(S,s.torp,0.1*nk);for(let i=0;i<h;i++)S.pend.push({side:b.id,ship:tg[Math.floor(S.R()*tg.length)],w:'t91',by:a.id});}
    }
  }
}

/* ---------- 艦隊航向 ---------- */
function mwFleetStep(S,sd){
  const foe=S.sides[mwFoe(sd.id)];
  let hdg=sd.intelBrg,kn=18;
  const est=mwEst(sd,S.t);
  if(est){
    const b=mwBrg(sd,est),d=mwD(sd,est);
    if(sd.strikes===0||sd.closing){hdg=b;kn=sd.closing?28:14;}
    else if(sd.doct.after==='close'){hdg=b;kn=24;}
    else if(sd.doct.after==='away'){hdg=b+180;kn=26;}
    else{hdg=d<250?b+180:b+90;kn=d<250?22:12;}
    // 對方火砲明顯較強又已接近：避開水面交戰
    const g1=sd.ships.filter(s=>!s.sunk).reduce((a,s)=>a+s.gun,0),g2=foe.ships.filter(s=>!s.sunk).reduce((a,s)=>a+s.gun,0);
    if(d<120&&g2>g1*1.2){hdg=b+180;kn=30;}
  }
  const dk=mwPick(S,sd,'dusk');
  if(dk==='stay')kn=Math.min(kn,10);
  if(est&&(dk==='night'||dk==='retire'||dk==='east')){const b=mwBrg(sd,est);hdg=dk==='night'?b:b+180;kn=dk==='night'?32:26;}
  if(mwPick(S,sd,'dc')==='stop'&&mwCV(sd).fire>0.2)kn=Math.min(kn,5);   // 停船救火
  sd.hdg=hdg;sd.kn=Math.min(kn,mwFleetKn(sd));
  const v=MW_KN(sd.kn),h=hdg*Math.PI/180;sd.x+=Math.sin(h)*v;sd.y+=Math.cos(h)*v;
}

/* ---------- 飛機群移動與狀態 ---------- */
function mwMoveTo(g,tx,ty){const dx=tx-g.x,dy=ty-g.y,d=Math.hypot(dx,dy);if(d<=g.spd){g.x=tx;g.y=ty;return true;}g.x+=dx/d*g.spd;g.y+=dy/d*g.spd;return false;}
function mwGroupStep(S,g){
  const sd=S.sides[g.side],foe=S.sides[mwFoe(g.side)];
  if(mwGN(g)<=0){S.groups.splice(S.groups.indexOf(g),1);return;}
  g.fuel-=1;
  if(g.fuel<=0){
    for(const [k,n] of Object.entries(g.pl))mwLose(sd,k,n,'沒油');
    mwLog(S,g.side,(g.kind==='scout'?'偵察機':'飛機 '+mwGN(g)+' 架')+'燃油耗盡，迫降海面。','ditch');
    S.groups.splice(S.groups.indexOf(g),1);return;
  }
  const home=sd,back=mwD(g,home)/g.spd+10;
  const seeFoe=()=>{const d=mwD(g,foe);return d<mwVis(S,foe)&&!foe.ships.every(s=>s.sunk)?d:null;};
  if(g.kind==='scout'){
    if(g.st==='out'){
      const d=seeFoe();
      if(d!=null&&S.R()<0.3){g.st='shadow';mwReport(S,sd,foe,15,0.55);g.lastRep=S.t;}
      else if(g.fuel<back){g.st='return';}
      else if(mwMoveTo(g,g.tx,g.ty)){const n=g.legs.shift();if(g.legs.length){[g.tx,g.ty]=[g.legs[0].x,g.legs[0].y];}else g.st='return';}
    }else if(g.st==='shadow'){
      mwMoveTo(g,foe.x+12,foe.y+12);
      if(S.t-g.lastRep>=10){g.lastRep=S.t;mwReport(S,sd,foe,8,0.3);}
      const capN=S.groups.filter(c=>c.side===foe.id&&c.kind==='cap'&&mwD(c,foe)<30).reduce((a,c)=>a+mwGN(c),0);
      if(capN&&S.R()<0.004*Math.min(capN,15)){for(const [k,n] of Object.entries(g.pl)){mwLose(sd,k,n);foe.kills+=n;}mwLog(S,g.side,'盯梢的偵察機被敵方掩護戰機擊落。');S.groups.splice(S.groups.indexOf(g),1);return;}
      if(g.fuel<back)g.st='return';
    }
  }
  if(g.kind==='strike'){
    if(g.st==='form'){g.x=sd.x;g.y=sd.y;if(S.t>=g.formUntil)g.st='out';return;}
    if(g.st==='out'||g.st==='search'){
      const d=seeFoe();
      if(d!=null&&S.R()<0.5)g.st='attack';
      else if(g.fuel<back+5){g.st='return';mwLog(S,g.side,'攻擊隊找不到敵艦，油料不足返航。','miss');}
      else if(g.st==='out'){const e=mwEst(sd,S.t)||{x:g.tx,y:g.ty};if(mwMoveTo(g,e.x,e.y)){g.st='search';g.sx=e.x;g.sy=e.y;g.leg=0;const p=mwPick(S,sd,'lost');if(p!==undefined)mwLost(S,g,p);}}
      else if(g.chase&&S.t<g.chase){mwMoveTo(g,foe.x,foe.y);}   // 循敵驅逐艦航跡追向主力
      else{ // 方形擴展搜索
        if(!g.stx||mwMoveTo(g,g.stx,g.sty)){g.leg++;const r=15*Math.ceil(g.leg/2),a=g.leg*Math.PI/2;g.stx=g.sx+Math.sin(a)*r;g.sty=g.sy+Math.cos(a)*r;}
      }
    }
    if(g.st==='attack'){if(mwMoveTo(g,foe.x,foe.y)||mwD(g,foe)<4){mwAttack(S,g);g.st='return';}}
  }
  if(g.kind==='cap'){
    if(g.st==='cap'){mwMoveTo(g,sd.x+Math.sin(S.t/7)*6,sd.y+Math.cos(S.t/7)*6);if(g.fuel<25)g.st='return';}
  }
  if(g.st==='return'){
    if(mwMoveTo(g,sd.x,sd.y)||mwD(g,sd)<3){
      if(sd.out||mwCV(sd).sunk){for(const [k,n] of Object.entries(g.pl))mwLose(sd,k,n,'母艦失能');mwLog(S,g.side,'飛機 '+mwGN(g)+' 架返航時母艦已無法降落，只能迫降海面。','ditch');S.groups.splice(S.groups.indexOf(g),1);return;}
      if(g.pl.E13A1){S.groups.splice(S.groups.indexOf(g),1);return;}   // 水上機在艦旁降落、吊回，不占甲板
      // 在最大航程邊緣出擊：回程油料吃緊，部分飛機到不了母艦
      if(g.kind==='strike'&&g.far>0.8&&!g.farDone){g.farDone=true;let n=0;for(const k of Object.keys(g.pl))n+=mwKill(S,g,k,mwBinom(S,g.pl[k],(g.far-0.8)*1.2),'沒油');if(n)mwLog(S,g.side,'攻擊隊在最大航程邊緣作戰，回程有 '+n+' 架燃油耗盡落海。','ditch');}
      if(S.t>=MW_END-20&&g.kind==='strike'){const lost=[];for(const k of Object.keys(g.pl)){const m=Math.round(g.pl[k]*0.2);if(m){mwKill(S,g,k,m,'夜間降落');lost.push(m);}}if(lost.length)mwLog(S,g.side,'攻擊隊天黑後才返回，夜間降落損失 '+lost.reduce((a,b)=>a+b,0)+' 架。','ditch');}
      g.st='hold';mwDeckPush(sd,{k:'recover',g});
    }
  }
  if(g.st==='hold'){g.x=sd.x;g.y=sd.y;}
}

/* ---------- 重大決策（選卡） ----------
   每分鐘開頭（狀態還沒變動前）檢查決策點：電腦方立刻依戰術選；玩家方設 S.wait 停下來，
   畫面讓玩家選完（mwAnswer）再繼續。每張卡每方最多一次，選定後之後同類情況都照這個選擇。 */
const mwPick=(S,sd,id)=>S.picks[sd.id][id];
const MW_TRIG={
  jstrike:(S,sd)=>!sd.out&&sd.strikes===0&&sd.contact&&sd.contact.hasCV&&S.t-sd.contact.t<5&&{d:Math.round(mwD(sd,sd.contact))},
  ustrike:(S,sd)=>MW_TRIG.jstrike(S,sd),
  lost:(S,sd)=>{const g=S.groups.find(g=>g.side===sd.id&&g.kind==='strike'&&g.st==='search'&&!g.lostDone);return g&&{n:mwGN(g)};},
  cap:(S,sd)=>{if(sd.out)return null;const R=sd.id==='U'?110:40;const gs=S.groups.filter(g=>g.side!==sd.id&&g.kind==='strike'&&g.st!=='return'&&mwD(g,sd)<R);if(!gs.length)return null;
    const c={n:0,T:0,D:0,F:0};for(const g of gs)for(const [k,n] of Object.entries(g.pl)){c.n+=n;c[MW_PLANES[k].role]+=n;}return c;},
  dc:(S,sd)=>{const cv=mwCV(sd);return !sd.out&&!cv.sunk&&cv.fire>=0.5&&{fire:cv.fire};},
  dusk:(S,sd)=>S.t>=MW_END-210&&sd.contact&&sd.ships.some(s=>!s.sunk)&&S.sides[mwFoe(sd.id)].ships.some(s=>!s.sunk)&&{d:Math.round(mwD(sd,mwEst(sd,S.t)))},
};
function mwCardOpts(sd,id){return Object.keys(MW_CARDS[id].opts).filter(k=>!MW_CARDS[id].opts[k].side||MW_CARDS[id].opts[k].side===sd.id);}
function mwAiPick(S,sd,id){
  const foe=S.sides[mwFoe(sd.id)],r=S.R(),D=sd.doct;
  const guns=x=>x.ships.filter(s=>!s.sunk).reduce((a,s)=>a+s.gun,0);
  if(id==='jstrike')return D.timing==='now'?(r<0.7?'now':'half'):(r<0.35?'full':r<0.7?'half':'now');
  if(id==='ustrike')return D.timing==='now'?(r<0.7?'max':'close'):(r<0.7?'close':'max');
  if(id==='lost')return sd.id==='J'?(r<0.55?'follow':r<0.9?'box':'home'):(r<0.5?'box':r<0.8?'follow':'home');
  if(id==='cap')return sd.id==='J'?(r<0.45?'high':r<0.8?'split':'low'):(r<0.5?'split':r<0.75?'low':'high');
  if(id==='dc')return sd.id==='U'?(r<0.5?'stop':r<0.8?'run':'jettison'):(r<0.5?'stop':r<0.75?'jettison':'run');
  if(id==='dusk')return sd.id==='J'?(guns(sd)>guns(foe)&&r<0.7?'night':'retire'):(guns(foe)>guns(sd)?'east':r<0.5?'stay':'east');
}
function mwCardCheck(S){
  for(const sd of Object.values(S.sides))for(const id of Object.keys(MW_CARDS)){
    const C=MW_CARDS[id];if(C.side&&C.side!==sd.id)continue;
    if(mwPick(S,sd,id)!==undefined)continue;
    const ctx=MW_TRIG[id](S,sd);if(!ctx)continue;
    if(S.human[sd.id]){S.wait={side:sd.id,card:id,ctx,opts:mwCardOpts(sd,id)};return true;}
    mwSetPick(S,sd,id,mwAiPick(S,sd,id));
  }
  return false;
}
function mwAnswer(S,opt){const w=S.wait;if(!w||!w.opts.includes(opt))return;S.wait=null;mwSetPick(S,S.sides[w.side],w.card,opt);}
function mwSetPick(S,sd,id,opt){
  S.picks[sd.id][id]=opt;(S.pickLog=S.pickLog||[]).push({t:S.t,side:sd.id,card:id,opt});
  mwLog(S,sd.id,'指揮官決定：'+MW_CARDS[id].opts[opt].name+'（'+MW_CARDS[id].title.split('：')[0]+'）','card');
  const cv=mwCV(sd);
  if(id==='jstrike'&&opt==='full'){   // 整備齊全：攻擊機進機庫加油掛彈約 40 分鐘（這段時間中彈很危險）
    sd.holdUntil=S.t+30;
    for(const [k,a] of Object.entries(sd.air)){const r=MW_PLANES[k].role;if((r==='D'||r==='T'||r==='F')&&a.ready>0){a.prep.push({n:a.ready,until:S.t+30});a.ready=0;}}
  }
  if(id==='lost')for(const g of S.groups)if(g.side===sd.id&&g.kind==='strike'&&g.st==='search'&&!g.lostDone)mwLost(S,g,opt);
  if(id==='dc'&&opt==='jettison'){
    let n=0;for(const [k,a] of Object.entries(sd.air)){const m=a.spot+a.prep.reduce((x,p)=>x+p.n,0);n+=m;mwLose(sd,k,m);a.spot=0;a.prep=[];}
    if(sd.deck.op&&(sd.deck.op.k==='spot'||sd.deck.op.k==='launch'))sd.deck.op=null;
    sd.deck.q=sd.deck.q.filter(o=>o.k==='recover');
    cv.fire*=0.6;mwLog(S,sd.id,'甲板上與整備中的飛機 '+n+' 架推落海中，火勢減弱。','card');
  }
}
/* 攻擊隊撲空後的處置 */
function mwLost(S,g,opt){
  g.lostDone=true;const foe=S.sides[mwFoe(g.side)];
  if(opt==='home'){g.st='return';mwLog(S,g.side,'攻擊隊撲空，放棄搜索返航。','miss');return;}
  if(opt==='follow'){
    const esc=foe.ships.filter(s=>!s.sunk&&!s.cv).length;g.fuel-=10;
    if(S.R()<Math.min(0.75,0.25+0.08*esc)){g.chase=S.t+45;mwLog(S,g.side,'攻擊隊發現一艘趕路的敵驅逐艦，循著它的航跡追去！');}
    else mwLog(S,g.side,'攻擊隊沒看到落單的敵艦，白繞了一段，改為方形搜索。');
  }
}

/* ---------- 一步（1 分鐘） ---------- */
function mwStep(S){
  if(S.over||S.wait)return;
  if(mwCardCheck(S))return;
  for(const sd of Object.values(S.sides)){
    if(S.t===0){mwLaunchScouts(S,sd);mwCapStep(S,sd);sd.scoutT=0;}
    // 沒有新的敵情、天上也沒有偵察機：約每 2 小時再派一輪（天黑前 3 小時停止）
    else if(!sd.out&&S.t-sd.scoutT>=120&&S.t<MW_END-180&&!(sd.contact&&S.t-sd.contact.t<90)&&!S.groups.some(g=>g.side===sd.id&&g.kind==='scout')){sd.scoutT=S.t;mwLaunchScouts(S,sd);}
    // 艦隊彼此進入目視距離，瞭望哨直接看到
    {const foe=S.sides[mwFoe(sd.id)];if(mwD(sd,foe)<mwVis(S,foe)&&(!sd.contact||S.t-sd.contact.t>=10))mwReport(S,sd,foe,3,0.9);}
    mwPrepStep(S,sd);
    mwDeckStep(S,sd);
    mwWarn(S,sd);
    if(!sd.out){mwTryStrike(S,sd);mwCapStep(S,sd);}
    mwFleetStep(S,sd);
  }
  for(const g of S.groups.slice())if(S.groups.includes(g))mwGroupStep(S,g);
  mwSurface(S);
  mwApplyHits(S);
  for(const sd of Object.values(S.sides))mwShipStep(S,sd);
  S.t++;
  mwCheckEnd(S);
}
function mwScore(S,sd){
  const foe=S.sides[mwFoe(sd.id)],cv=mwCV(foe);
  return Math.round(Math.min(1,cv.dmg/cv.hp)*50+(foe.out?50:0)+sd.sunkCost+sd.kills*0.5);
}
function mwCheckEnd(S){
  const J=S.sides.J,U=S.sides.U;
  if(J.out||U.out||S.t>=MW_END){
    S.over=true;
    if(J.out&&!U.out)S.winner='U';
    else if(U.out&&!J.out)S.winner='J';
    else{const a=mwScore(S,J),b=mwScore(S,U);S.winner=a>b?'J':b>a?'U':'draw';S.byScore=true;}
    S.score={J:mwScore(S,J),U:mwScore(S,U)};
    mwLog(S,null,(S.t>=MW_END&&!J.out&&!U.out?'天黑，戰鬥結束。':'')+(S.winner==='draw'?'雙方平手。':MW_SIDES[S.winner].name+'獲勝'+(S.byScore?'（依戰果計分）':'')+'。'),'end');
  }
}
function mwRun(cfg,seed){const S=mwNew(cfg,seed);while(!S.over)mwStep(S);return S;}

if(typeof module!=='undefined')module.exports={mwAiPick,mwAnswer,mwCardOpts,mwNew,mwStep,mwRun,mwScore,mwHHMM,mwShipPos,mwVolatile,MW_END,MW_MAP};
