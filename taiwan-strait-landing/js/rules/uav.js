'use strict';
/* ---------- 無人機與無人艇（2026-12 新增；★數量依報導推估、依年份變化）----------
   守方：依據《國防自主無人載具採購特別條例》（2026 年 8 月起、至 2031 年底；原草案 2100 億，國會版 2400 億分 6 年）與 2026～2027 年軍用商規無人機標案（48,750 架）。
     濱海攻擊型無人機 20.8 萬架（庫存 rocUav，1 點＝1,000 架）、小型自殺無人艇 1,320 艘（rocUsv，1 點＝10 艘）；依年度逐批到貨。
     用法：守方階段（navalPhase）對近岸（約 50 km 內）的共軍艦艇與登陸部隊放出蜂群：每階段用掉庫存的約 3%；共軍防空吸收一部分、制空與電戰影響成效。
   攻方：攻 11 隱形無人僚機（與殲 20、殲 16D 編隊）＋攻 21 艦載型：以等級 gj 表示，加成共軍空中戰力（每級 +4%）。2030 年起視為常規戰力（★推估）。 */
const UAV_ERA={'2026':{a:20,s:0,gj:0},'2027':{a:49,s:20,gj:0},'2028':{a:80,s:50,gj:1},'2029':{a:120,s:80,gj:1},'2030':{a:165,s:110,gj:2},'2031':{a:208,s:132,gj:2},'2032':{a:208,s:132,gj:2}};
const UAV_POOL=era=>{const e=UAV_ERA[era]||UAV_ERA['2026'];return {rocUav:e.a,rocUsv:e.s};};
const UAV={R:kmH(50),quota:.02,perBatch:.4,usvP:.2};
const uavGj=()=>(UAV_ERA[S&&S.era]||UAV_ERA['2026']).gj;
const uavModel=era=>+era<=2026?'商規無人機（FPV、固定翼；軍用商規標案）':+era===2027?'商規無人機＋濱海攻擊型（特別條例首批）':'濱海攻擊型無人機（特別條例採購）';
const gjModel=era=>uavGj()>=2?'攻 11 隱形無人僚機（常規編隊）與攻 21 艦載型':uavGj()>=1?'攻 11 隱形無人僚機（少量編隊）':'攻 11 試驗與訓練階段（尚未形成戰力）';
function uavTargets(sea){ // 近岸的共軍艦艇與登陸部隊（守方控制的台灣本島格子 50 km 內）
  const tw=Object.values(TER).filter(h=>h.isl==='TW'&&S.owner[h.k]!=='atk');
  return S.units.filter(u=>u.side==='atk'&&alive(u)&&!isSubT(u)&&u.type!=='fob'&&(!sea||atSea(u))&&!u.ghostFleet&&tw.some(h=>hd(hexOf(u),h)<=UAV.R));
}
function uavStrike(){ // 守方階段：放出無人機蜂群與無人艇
  const P=S.pools;if(!P||S.over)return;const ctl=({atk:.6,mid:1,def:1.15})[S.airCtl||'mid'];
  const parts=[];
  if(P.rocUav>=1){const tg=uavTargets(false);if(tg.length){const nb=Math.min(Math.floor(P.rocUav),Math.max(1,Math.round(poolMax('rocUav')*UAV.quota)));let hits=0;
      const surv=Math.max(.35,1-(P.plaAD||0)*.05); // 共軍防空吸收一部分
      for(let i=0;i<nb;i++){const t=pickBest(tg.filter(x=>alive(x)),tgtVal);if(!t)break;P.rocUav-=1;const ok=hitP(Math.min(.95,UAV.perBatch*surv*ctl),'uav');
        if(i<3)fxq({t:'air',at:[t.c,t.r],hit:ok,tsea:atSea(t),org:orgPick('roc'),k:'drone'});if(ok){hits++;damage(t,1,'無人機蜂群');}}
      S.stats.uav=(S.stats.uav||0)+nb*1000;parts.push('無人機 '+nb*1000+' 架（'+uavModel(S.era)+'）命中 '+hits+' 次');}}
  if(P.rocUsv>=1){const tg=uavTargets(true);if(tg.length){const nu=Math.min(Math.floor(P.rocUsv),Math.max(1,Math.round(poolMax('rocUsv')*UAV.quota*3)));let hits=0;
      for(let i=0;i<nu;i++){const t=pickBest(tg.filter(x=>alive(x)),tgtVal);if(!t)break;P.rocUsv-=1;const ok=hitP(UAV.usvP*ctl,'usv');
        if(i<2)fxq({t:'air',at:[t.c,t.r],hit:ok,tsea:true,org:orgPick('roc'),k:'drone'});if(ok){hits++;damage(t,1,'無人艇群');}}
      parts.push('自殺無人艇 '+nu*10+' 艘命中 '+hits+' 次');}}
  if(parts.length)log('守方無人系統出擊：'+parts.join('；')+'（數量與成效為推估；共軍防空與電戰會降低成效）');
}
