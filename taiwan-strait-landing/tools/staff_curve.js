'use strict';
// 參謀推估用的「典型剩餘比例」（PR 4-1b）：電腦對電腦推演，各回合開始時雙方存量占開戰時的平均比例；輸出貼到 js/rules/staffsim.js 的 STAFF_LEFT。
// 用法：node tools/staff_curve.js [每組局數，預設 8]；美日 none／interest／full、真實情報、2026 年，固定種子。
const L=require('./test/lib.js');
const N=+(process.argv[2]||8),TURNS=[1,2,3,4,6,8,10,12];
(async()=>{const {s,url}=await L.serve(),b=await L.launch(),acc={},jobs=[];
  for(const fx of ['none','interest','full'])for(let i=0;i<N;i++)jobs.push([fx,i]);
  const run=async()=>{while(jobs.length){const [fx,i]=jobs.shift(),p=await L.open(b,url,'?debug=1',{zero:true,hide:true,seed:9000+i*77,wait:300});
    const r=await p.evaluate(async fx=>{const o={};saveAuto=()=>{if(S.phase!=='atk')return;const q={};
        for(const k in S.p0)if(S.p0[k]>0)q[k]=S.pools[k]/S.p0[k];
        q['msl.srbm']=S.msl.srbm/S.msl.srbm0;q['msl.rkt']=S.msl.rkt/(S.msl.rkt0||(S.msl.rkt0=S.msl.rkt)||1);q['air.TW']=S.air.TW/S.air.TW0;q['air.PLA']=S.air.PLA/S.air.PLA0;q.adI=(S.adI.p3+S.adI.p2+S.adI.tk)/S.adI0;o[S.turn]=q;};
      await window.__score({optEra:'2026',optFx:fx,optIntel:'fog'});return o;},fx);
    for(const t in r)for(const k in r[t]){const a=acc[k]||(acc[k]={});(a[t]=a[t]||[]).push(r[t][k]);}
    await p.close();}};
  await Promise.all([run(),run(),run(),run()]);await b.close();s.close();
  console.log('// 回合 '+TURNS.join('、'));
  for(const k in acc)console.log("  '"+k+"':["+TURNS.map(t=>{const a=acc[k][t]||[];return a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length*100)/100:'null';}).join(',')+'],');
})();
