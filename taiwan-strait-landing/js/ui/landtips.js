'use strict';
/* 登陸提示（2026-11-17）：選了要登陸的旅後，在地圖上用小標籤指出各處適合哪種登陸方式。
   標籤：搶灘（登陸艦）、港口卸載／港口登陸、浮動碼頭（滾裝船）、空降；★＝推薦（守軍少、離還沒拿下的目標近）；
   載著旅的船沒有任何可登陸格時，改在附近的港口標出「為什麼不能卸載」。
   「登陸提示」按鈕可開關：沒選過時前 2 回合預設開啟，之後依玩家的選擇（記在這台裝置）。
   只畫提示，不影響規則；評分沿用電腦攻方選灘頭的算法（離目標近、守軍少、旁邊有友軍）。 */
let LANDTIPS=null;try{LANDTIPS=localStorage.getItem('tsl-landtips');}catch(e){}
const landTipsOn=()=>LANDTIPS==='1'?true:LANDTIPS==='0'?false:!!(S&&S.started&&S.turn<=2);
function landTipsSync(){const b=document.getElementById('btnLand');if(!b)return;b.setAttribute('aria-pressed',landTipsOn()?'true':'false');b.hidden=!(S&&S.started&&S.ctrl&&S.ctrl.atk==='human'&&!S.video&&!S.sim);} // 只有人類操作攻方時才有登陸提示；守方、電腦推演、影片沒有可提示的東西，按鈕會像壞掉
function landTipsSet(v){LANDTIPS=v?'1':'0';try{localStorage.setItem('tsl-landtips',LANDTIPS);}catch(e){}landTipsSync();if(S&&S.started&&typeof render==='function')render();}
{const b=document.getElementById('btnLand');if(b)b.onclick=()=>landTipsSet(!landTipsOn());}
let LTPLACED=[];
const defTxt=n=>n<=3?'守軍少':n<=8?'守軍中':'守軍多';
function ltag(k,txt,cls){
  const h=TER[k],[x,y]=cen(h.c,h.r),fs=8.5*Math.max(.72,SC);let ty=y-R*1.3;
  const w=[...txt].reduce((a,ch)=>a+(/[　-鿿★・：]/.test(ch)?fs:fs*.6),0)+10,hh=fs+6;
  for(let i=0;i<8&&LTPLACED.some(q=>Math.abs(q.x-x)<(q.w+w)/2&&Math.abs(q.y-ty)<hh+1);i++)ty-=hh+1; // 標籤互相疊到就往上錯開
  LTPLACED.push({x,y:ty,w});
  return '<g class="ltg '+cls+'" data-hk="'+k+'" data-x="'+x.toFixed(1)+'" data-y="'+ty.toFixed(1)+'"><path class="ltl" d="M'+x.toFixed(1)+' '+(ty+hh/2).toFixed(1)+'L'+x.toFixed(1)+' '+(y-R*.35).toFixed(1)+'"/>'+
    '<rect x="'+(x-w/2).toFixed(1)+'" y="'+(ty-hh/2).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="'+(hh/2).toFixed(1)+'"/>'+
    '<text x="'+x.toFixed(1)+'" y="'+(ty+fs*.36).toFixed(1)+'" text-anchor="middle" font-size="'+fs.toFixed(1)+'">'+txt+'</text></g>';
}
// 這個旅的登陸／空降方案：可登陸格與空降格（依評分排序，小的較好）、推薦、名稱；標籤與手把選項共用
function landPlan(u){
  if(!S||!u||!alive(u)||u.side!=='atk'||!(isBde(u)||isAirT(u)))return null;
  const rc=reach(u),sh=u.ship&&shipOf(u),ro=!!sh&&sh.type==='ro';
  const defs=aiView('atk').filter(e=>e.side==='def'&&onTW(e)&&!isMsl(e)&&aiAlive(e)),goals=PORTS.concat([TAIPEI]).filter(k=>S.owner[k]!=='atk');
  const lands=[],drops=[];
  for(const [k,v] of rc){
    if(v.kind!=='land'&&v.kind!=='drop')continue;const t=TER[k];if(!t||(t.isl!=='TW'&&t.isl!=='PH'))continue;
    let dS=0;for(const e of defs)if(hd(hexOf(e),t)<=kmH(40))dS+=e.hp;
    const md=goals.length?minD(k,goals):0,sc=md*.5+dS*.25+(v.kind==='land'?aiEnemyAdj(k,'atk')*1.5-Math.min(friendAdj(k,'atk'),3)+(aiOpp('atk',k,v)?4:0):0);
    (v.kind==='land'?lands:drops).push({k,t,dS,sc,opp:v.kind==='land'&&aiOpp('atk',k,v)}); // 真實情報模式：依攻方情報圖
  }
  lands.sort((a,b)=>a.sc-b.sc);drops.sort((a,b)=>a.sc-b.sc);
  const nameOf=x=>x.opp?'強攻登陸':x.t.t==='port'?(ro||u.type==='arm'?'港口卸載':'港口登陸'):(ro?'浮動碼頭':'搶灘');
  const recs=new Set(lands.slice(0,2).map(x=>x.k));if(drops.length&&drops[0].dS<=3)recs.add(drops[0].k);
  // 要標示／列出的登陸格：2 個港口＋4 個其他，依評分排序
  const shown=lands.filter(x=>x.t.t==='port').slice(0,2).concat(lands.filter(x=>x.t.t!=='port').slice(0,4)).sort((a,b)=>a.sc-b.sc);
  return {rc,sh,ro,lands,drops,recs,shown,nameOf,dropsShown:drops.slice(0,3),label:(x,kind)=>(recs.has(x.k)?'★推薦 ':'')+(kind==='drop'?'空降':nameOf(x))+'・'+defTxt(x.dS)+(kind==='drop'?'・損失約 '+dropEst(u,x.t).pct+'%':'')};
}
function landTagsSVG(){
  if(!S||!S.started||S.over||S.phase!=='atk'||S.mode||!landTipsOn()||!humanTurn())return '';
  const u=S.sel;if(!u||u.moved||u.acted)return '';
  const pl=landPlan(u);if(!pl)return '';
  LTPLACED=[];let o='';
  for(const x of pl.shown)o+=ltag(x.k,pl.label(x,'land'),pl.recs.has(x.k)?'rec':'land');
  for(const x of pl.dropsShown)o+=ltag(x.k,pl.label(x,'drop'),pl.recs.has(x.k)?'rec':'drop');
  if(!pl.lands.length&&!pl.drops.length&&u.ship&&typeof landWhyHex==='function'){ // 沒有任何可登陸格：在附近港口標出為什麼不行
    const seas=[hexOf(u)].concat([...pl.rc].filter(([,v])=>v.kind==='sail').map(([k])=>TER[k])).filter(x=>x&&x.t==='sea'),seen=new Set();let n=0;
    for(const s of seas){if(n>=3)break;for(const m of nbrs(s.c,s.r)){if(n>=3)break;if(!m||seen.has(m.k)||m.t!=='port'||m.isl==='CN'||m.isl==='JP')continue;seen.add(m.k);const w=landWhyHex(u,m);if(w){o+=ltag(m.k,'不能卸載・'+w,'blk');n++;}}}
  }
  return o;
}

/* 登陸預估損耗（2026-12-24，muse 試玩意見）：攻方的運輸船／載運中的旅在海上時，資訊卡列出「守方下一個階段打得到這艘船的反艦飛彈，預估命中幾枚、約損失多少」。
   只是預覽：沿用 salvoCalc 的齊射模型（防空攔截、尋標命中率），但是用期望值（不取整數、不動 ACC）並在算完後還原所有艦艇的接戰狀態；沒有任何新的數字。
   只算岸置反艦飛彈與台灣空軍空射反艦飛彈；潛艦、無人機艇、水雷、天候沒有預估（資訊卡有註明）。真實情報模式只算攻方情報看得到的發射車。 */
function seaRiskEst(t){
  const snap=S.units.map(e=>[e,e.chU,e.chT,e.engN,e.cpU,e.cpT,e.mag?{...e.mag}:null]);
  let ev=0,msl=0,I=0,src=[];
  try{
    const here=hexOf(t),ssm=aiView('atk').filter(e=>e.side==='def'&&e.type==='ssm'&&aiAlive(e)&&!subHidden(e)&&ssmStock(e)>0&&ssmReady(e)>0&&rd(hexOf(e),here)<=(ssmHp(e)?kmH(120):kmH(160)));
    let nS=0;
    for(const m of ssm){const sh=Math.max(1,Math.round(2*ssmReady(m)/lchV0(m)));for(let i=0;i<sh;i++){const r=salvoCalc(t,SSM_N,false,'risk',undefined);ev+=r.ev;msl+=SSM_N;I+=r.I;nS++;}}
    if(nS)src.push('岸置反艦飛彈車 '+ssm.length+' 輛（約 '+nS+' 次齊射）');
    if(typeof afUsable==='function'&&S.pools&&((S.pools.rocAAsh||0)>0||(S.pools.rocHf2A||0)>0||(S.pools.rocHf3A||0)>0)){
      const bs=afUsable().filter(h=>afCanHit(h.k,{u:t})),nb=bs.reduce((a,h)=>a+afBudget(h.k),0);let nA=0;
      for(let i=0;i<nb&&i<40;i++){const r=salvoCalc(t,4,false,'risk',undefined);ev+=r.ev;msl+=4;I+=r.I;nA++;}
      if(nA)src.push('空射反艦飛彈 '+nA+' 批（每批 4 枚）');
    }
  }finally{for(const [e,a,b,c,d,f,g] of snap){e.chU=a;e.chT=b;e.engN=c;e.cpU=d;e.cpT=f;if(g)e.mag=g;}}
  return {ev,msl,I,src};
}
function stSeaRisk(u,h,st){
  if(!S||!S.started||u.side!=='atk'||!atSea(u))return;
  const t=isShip(u)?u:(u.ship&&shipOf(u));if(!t||!alive(t)||t.type==='cv'||t.type==='csg'||isEsc(t))return;
  const r=seaRiskEst(t);
  if(!r.src.length){st.push('預估損耗：守方現有的反艦飛彈（岸置、空射）目前打不到這艘船；潛艦、無人艇與水雷不在預估內。');return;}
  const e1=Math.round(r.ev*10)/10;
  st.push('預估損耗（守方下一階段全部集火這艘船的期望值，推估）：'+r.src.join('、')+'，共 '+r.msl+' 枚來襲（已計入艦隊防空攔截與尋標命中率），預估命中約 '+e1+' 枚'+(plainT()?'（約損失 '+Math.min(100,Math.round(100*r.ev/mhpOf(t)))+'% 戰力）':'（約 −'+e1+' 步，船現有 '+t.hp+' 步）')+(t.ship||u!==t?'；船沉了船上的部隊一併損失':'')+'。潛艦、無人艇、水雷不在預估內。');
}

// 空降／機降落地前的預估損失（2026-12-24）：與 doMove 的 drop 同一套公式——運輸機群被攔截的機率 dropAD（×整批 1 步）＋落點在守方控制區內時 50% 遭地面火力壓制（1 步），取期望值
function dropEst(u,h){
  const al=atkAF().includes(h),hot=!al&&inZOC(u.side,h),pA=dropAD(h)*(al?.5:1),ev=pA+(hot?.5:0);
  return {pA,hot,ev,pct:Math.min(100,Math.round(100*ev/Math.max(1,u.hp)))};
}
// 登陸前的補給預估：再上岸一個旅之後，島上需要補給的部隊數是否超過補給容量（超過會每回合損耗戰力）
function stLandEst(u,h,st){
  if(!S||!S.started||u.side!=='atk'||!(isBde(u)||isAirT(u))||onTW(u)||u.dropped)return;
  if(!(u.ship||isAirT(u)))return;
  const sp=supply(),n=sp.used+1,cap=S.sup?S.sup.total:4; // 還沒結算過補給時用開局庫存 4（sealift.js resolveSupply 的 stock 預設）
  st.push('登陸後補給（預估）：島上需要補給的部隊 '+sp.used+' → '+n+'，補給容量約 '+cap+'（最近一次補給結算）'+(n>cap?'——容量不足，上岸部隊每回合會因缺彈缺油損耗戰力':'——足夠')+'。');
}
