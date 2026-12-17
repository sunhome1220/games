'use strict';
/* ---------- 無人機與無人艇（2026-12 新增；★數量依報導推估、依年份變化）----------
   守方：依據《國防自主無人載具採購特別條例》（2026 年 8 月起、至 2031 年底；原草案 2100 億，國會版 2400 億分 6 年）與 2026～2027 年軍用商規無人機標案（48,750 架）。
     濱海攻擊型無人機 20.8 萬架（庫存 rocUav，1 點＝1,000 架）、小型自殺無人艇 1,320 艘（rocUsv，1 點＝10 艘）；依年度逐批到貨。
     用法：守方階段（navalPhase）對近岸（約 50 km 內）的共軍艦艇與登陸部隊放出蜂群：每階段用掉庫存的約 3%；共軍防空吸收一部分、制空與電戰影響成效。
   攻方：攻 11 隱形無人僚機（與殲 20、殲 16D 編隊）＋攻 21 艦載型：以等級 gj 表示，加成共軍空中戰力（每級 +4%）。2030 年起視為常規戰力（★推估）。 */
const UAV_ERA={'2026':{a:20,s:0,gj:0},'2027':{a:49,s:20,gj:0},'2028':{a:80,s:50,gj:1},'2029':{a:120,s:80,gj:1},'2030':{a:165,s:110,gj:2},'2031':{a:208,s:132,gj:2},'2032':{a:208,s:132,gj:2}};
const UAV_POOL=era=>{const e=UAV_ERA[era]||UAV_ERA['2026'];return {rocUav:e.a,rocUsv:e.s};};
const UAV={R:kmH(50),quota:.02,perBatch:.4,usvP:.2,marQ:.007}; // marQ：每個陸戰旅每階段可放的無人艇＝全軍庫存的 0.7%（★推估，約為島上蜂群份額的 1/9；報導未給性能，2026-12 海軍陸戰隊水面無人載具案 19.86 億元）
const uavGj=()=>(UAV_ERA[S&&S.era]||UAV_ERA['2026']).gj;
const uavModel=era=>+era<=2026?'商規無人機（FPV、固定翼；軍用商規標案）':+era===2027?'商規無人機＋濱海攻擊型（特別條例首批）':'濱海攻擊型無人機（特別條例採購）';
const gjModel=era=>uavGj()>=2?'攻 11 隱形無人僚機（常規編隊）與攻 21 艦載型':uavGj()>=1?'攻 11 隱形無人僚機（少量編隊）':'攻 11 試驗與訓練階段（尚未形成戰力）';
function uavTargets(sea){ // 近岸的共軍艦艇與登陸部隊（守方控制的台灣本島格子 50 km 內）
  const tw=Object.values(TER).filter(h=>h.isl==='TW'&&S.owner[h.k]!=='atk');
  return S.units.filter(u=>u.side==='atk'&&alive(u)&&!isSubT(u)&&u.type!=='fob'&&(!sea||atSea(u))&&!u.ghostFleet&&tw.some(h=>hd(hexOf(u),h)<=UAV.R));
}
// ★無人系統牽制艦隊防空（2026-12-08）：飛向共軍防空艦涵蓋範圍內的目標時，占用涵蓋艦本階段的接戰量（每批無人機 2、每點無人艇 1）並消耗少量攔截彈（每批無人機 2 枚；多數無人機由近迫砲與電戰處理，無人艇不耗攔截彈）。
//  蜂群在守方階段一開始出擊，所以同一守方階段之後的飛彈齊射面對的接戰量與攔截彈就變少（salvoCalc 的 chLeft 以「回合＋階段」為單位共用）
const UAV_AD={ch:2,ad:2,usvCh:1};
function uavSoak(t,ch,ad,acc){const es=adCover(t).filter(e=>chLeft(e,Math.max(1,chanOf(e)))>0);if(!es.length)return;
  const e=pickBest(es,x=>chLeft(x,Math.max(1,chanOf(x)))),c=Math.min(ch,chLeft(e,Math.max(1,chanOf(e)))),a=Math.min(ad,Math.max(0,e.mag.ad||0));
  e.chU+=c;e.mag.ad-=a;const k=e.fl?e.fl.n:uname(e);acc[k]=acc[k]||{c:0,a:0};acc[k].c+=c;acc[k].a+=a;}
// 動畫：每個目標一團蜂群／一群無人艇，從離目標最近的守方沿岸格出發（先記結果、播動畫，再扣傷害，戰果文字才會在抵達後出現）
function uavFrom(t,sea){ // 無人機：最近的守方沿岸陸地格；無人艇：緊鄰守方陸地的最近海格（3D 才會貼著海面出發）
  const h=hexOf(t),own=x=>x&&x.isl==='TW'&&x.t!=='sea'&&S.owner[x.k]==='def';let b=null,bd=1e9;
  for(const x of Object.values(TER)){if(sea?(x.t!=='sea'||!nbrs(x.c,x.r).some(own)):!own(x))continue;const d=hd(x,h);if(d<bd){bd=d;b=x;}}
  return b?[b.c,b.r]:[t.c,t.r];}
function uavFx(type,list){const by=new Map();for(const x of list){const g=by.get(x.t)||{t:x.t,n:0,h:0,at:[x.t.c,x.t.r],sea:atSea(x.t)};g.n++;if(x.ok)g.h++;by.set(x.t,g);}
  [...by.values()].sort((a,b)=>b.n-a.n).slice(0,3).forEach(g=>fxq({t:type,from:uavFrom(g.t,type==='usv'),to:g.at,n:g.n,hits:g.h,tsea:g.sea}));}
// 陸戰旅放無人艇（2026-12，使用者決定）：還活著、在陸上的守方陸戰旅，可對自己周圍 50 km 內的海上敵艦放一批無人艇（用掉全軍庫存；澎湖、金門的陸戰旅也算，補上島上蜂群涵蓋不到的地方）
function uavMarine(parts,soak,ctl){
  const P=S.pools;if(!P||!(P.rocUsv>=1))return;let n=0,hits=0,units=0;const out=[],pend=new Map();
  for(const m of S.units.filter(u=>u.side==='def'&&u.type==='mar'&&alive(u)&&!atSea(u)&&!u.ship)){
    const mh=hexOf(m),tg=S.units.filter(x=>x.side==='atk'&&alive(x)&&atSea(x)&&!isSubT(x)&&x.type!=='fob'&&!x.ghostFleet&&hd(hexOf(x),mh)<=UAV.R&&aiSees('def',x));if(!tg.length)continue;
    const nb=Math.min(Math.floor(P.rocUsv),takeInt(poolMax('rocUsv')*UAV.marQ,'usvMar:'+m.id));if(nb<=0)continue;units++;
    for(let i=0;i<nb;i++){const t=pickBest(tg.filter(x=>alive(x)&&(pend.get(x)||0)<aiHp('def',x)),x=>aiVal('def',x,tgtVal,1.5));if(!t)break;P.rocUsv-=1;n++;uavSoak(t,UAV_AD.usvCh,0,soak);const ok=hitP(UAV.usvP*ctl,'usvMar');out.push({t,ok});if(ok){hits++;pend.set(t,(pend.get(t)||0)+1);}}}
  if(!out.length)return;uavFx('usv',out);out.forEach(x=>{if(x.ok&&alive(x.t))damage(x.t,1,'陸戰旅無人艇');});
  parts.push('陸戰旅（'+units+' 個）放無人艇 '+n*10+' 艘命中 '+hits+' 次');
}
function uavStrike(){ // 守方階段：放出無人機蜂群與無人艇
  const P=S.pools;if(!P||S.over)return;const ctl=({atk:.6,mid:1,def:1.15})[S.airCtl||'mid'];
  const parts=[],soak={};
  if(P.rocUav>=1){const tg=uavTargets(false).filter(x=>aiSees('def',x));if(tg.length){const nb=Math.min(Math.floor(P.rocUav),Math.max(1,Math.round(poolMax('rocUav')*UAV.quota)));let hits=0;
      const surv=Math.max(.35,1-(P.plaAD||0)*.05); // 共軍防空吸收一部分
      const out=[],pend=new Map();
      for(let i=0;i<nb;i++){const t=pickBest(tg.filter(x=>alive(x)&&(pend.get(x)||0)<aiHp('def',x)),x=>aiVal('def',x,tgtVal,1.5));if(!t)break;P.rocUav-=1;uavSoak(t,UAV_AD.ch,UAV_AD.ad,soak);const ok=hitP(Math.min(.95,UAV.perBatch*surv*ctl),'uav');
        out.push({t,ok});if(ok){hits++;pend.set(t,(pend.get(t)||0)+1);}}
      uavFx('swarm',out);out.forEach(x=>{if(x.ok&&alive(x.t))damage(x.t,1,'無人機蜂群');});
      S.stats.uav=(S.stats.uav||0)+nb*1000;parts.push('無人機 '+nb*1000+' 架（'+uavModel(S.era)+'）命中 '+hits+' 次');}}
  if(P.rocUsv>=1){const tg=uavTargets(true).filter(x=>aiSees('def',x));if(tg.length){const nu=Math.min(Math.floor(P.rocUsv),Math.max(1,Math.round(poolMax('rocUsv')*UAV.quota*3)));let hits=0;
      const out=[],pend=new Map();
      for(let i=0;i<nu;i++){const t=pickBest(tg.filter(x=>alive(x)&&(pend.get(x)||0)<aiHp('def',x)),x=>aiVal('def',x,tgtVal,1.5));if(!t)break;P.rocUsv-=1;uavSoak(t,UAV_AD.usvCh,0,soak);const ok=hitP(UAV.usvP*ctl,'usv');
        out.push({t,ok});if(ok){hits++;pend.set(t,(pend.get(t)||0)+1);}}
      uavFx('usv',out);out.forEach(x=>{if(x.ok&&alive(x.t))damage(x.t,1,'無人艇群');});
      parts.push('自殺無人艇 '+nu*10+' 艘命中 '+hits+' 次');}}
  uavMarine(parts,soak,ctl);
  const sk=Object.entries(soak).filter(([,v])=>v.c>0||v.a>0);
  if(sk.length)parts.push('牽制共軍艦隊防空：'+sk.map(([k,v])=>k+' 占用接戰 '+Math.round(v.c)+(v.a?'、攔截彈 '+Math.round(v.a)+' 枚':'')).join('、')+'（本階段之後的飛彈較易突破）');
  if(parts.length)log('守方無人系統出擊：'+parts.join('；')+'（數量與成效為推估；共軍防空與電戰會降低成效）');
}
