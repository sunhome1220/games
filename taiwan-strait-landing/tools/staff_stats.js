'use strict';
// 參謀建議準不準（PR 4-1b）：同一個種子各跑兩場電腦對電腦——「電腦原本選法」與「每個階段照作戰參謀的建議設指揮官意圖」，比較勝率與分差。
// 用法：node tools/staff_stats.js <atk|def> [局數] [美日 none|interest|full] [起始種子] [同時幾頁]；真實情報、2026 年、手機規模（2 方案 × 2 份）。
const L=require('./test/lib.js'),fs=require('fs');
const [,,SIDE='atk',N='20',FX='none',SD='5000',PAR='4']=process.argv;
(async()=>{const {url}=await L.serve(),b=await L.launch(),out=[],jobs=[];for(let i=0;i<+N;i++)jobs.push(+SD+i*31);
  const one=async(seed,adv)=>{const p=await L.open(b,url,'?debug=1',{zero:!adv,hide:true,seed,wait:300,staff:true});
    const r=await p.evaluate(async a=>{const log=[];
      if(a.adv){const run=runAI;runAI=async side=>{if(side===a.side){S.intent={};const r=await staffAdvise(side,{lite:true});
          if(r.err)throw new Error(r.err);log.push(r.even?'=':r.best.p.id[0]);if(!r.even)S.intent=Object.assign({},r.best.p.it);}return run(side);};}
      const t=performance.now(),q=await window.__score({optEra:'2026',optFx:a.fx,optIntel:'fog'});staffStop();
      return {q,log:log.join(''),turn:S.turn,ms:Math.round(performance.now()-t)};},{adv,side:SIDE,fx:FX});
    const e=p.errs.slice();await p.close();return Object.assign(r,{errs:e});};
  const run=async()=>{while(jobs.length){const sd=jobs.shift(),r={seed:sd};try{r.base=await one(sd,false);r.adv=await one(sd,true);}catch(e){r.err=String(e.message).slice(0,300);}out.push(r);console.log(JSON.stringify(r));}};
  await Promise.all(Array.from({length:+PAR},run));
  fs.writeFileSync(process.env.OUT||'/dev/null',JSON.stringify(out));process.exit();
})();
