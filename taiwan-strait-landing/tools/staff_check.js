'use strict';
// 作戰參謀的建議對不對（PR 4-1b）：固定種子的電腦對電腦戰局，在第 1、2、3、4、6、8 回合問參謀（真實情報、推估戰局），再把同樣的方案放到「真實戰局」各試打 K 次，看建議的方案 3 回合後是否真的比其他方案（平均）好。
// 用法：node tools/staff_check.js <atk|def> [局數] [同時頁數] [K] [起始種子]
const L=require('./test/lib.js');
const [,,SIDE='atk',N='12',PAR='4',KN='3',SD='8000']=process.argv;
(async()=>{const {url}=await L.serve(),b=await L.launch(),R=[],jobs=[];for(let i=0;i<+N;i++)jobs.push([+SD+i*37,['none','interest'][i%2]]);
  const run=async()=>{while(jobs.length){const [seed,fx]=jobs.shift(),p=await L.open(b,url,'?debug=1',{hide:true,seed,wait:200,staff:true});
    await p.evaluate(a=>{const run=runAI,TT=[1,2,3,4,6,8];window.__o=[];
      runAI=async s=>{if(s===a.side&&TT.includes(S.turn)){const r=await staffAdvise(s,{lite:false,n:a.n,workers:1}),P=staffPack(s,true),pl=r.err?[]:r.rows.map(x=>x.p),m=[];
          for(const plan of pl)for(let k=0;k<a.kn;k++)m.push({p:P,smp:k,plan,n:STAFFX.turns});
          const q=await staffJobs(m,1),sg=s==='atk'?1:-1,v=pl.map((x,i)=>q.slice(i*a.kn,i*a.kn+a.kn).map(y=>y.v*sg));
          window.__o.push({t:S.turn,err:r.err||(q.find(y=>y.err)||{}).err,even:r.even,best:r.err?'':r.best.p.id,conf:r.conf,gap:r.gap,est:r.err?[]:r.rows.map(x=>x.v),real:v});
          if(S.turn===8){staffStop();window.__done=1;return new Promise(()=>{});}}
        return run(s);};
      window.__score({optEra:'2026',optFx:a.fx,optIntel:'fog'}).then(()=>{window.__done=1;});},{side:SIDE,fx,kn:+KN,n:3});
    await p.waitForFunction(()=>window.__done,null,{timeout:300000}).catch(()=>{});
    for(const o of await p.evaluate(()=>window.__o)){R.push(o);console.log(JSON.stringify(Object.assign({seed,fx},o)));}await p.close();}};
  await Promise.all(Array.from({length:+PAR},run));
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,ok=R.filter(o=>!o.err),rec=ok.filter(o=>!o.even),adv=o=>{const e=o.est.map(mean),i=e.indexOf(Math.max(...e));return mean(o.real[i])-mean(o.real.filter((x,j)=>j!==i).map(mean));};
  const show=(n,l)=>{const d=l.map(adv);if(d.length)console.log(n+'：'+l.length+' 次，建議的方案在真實戰局較好 '+d.filter(x=>x>0).length+'、一樣 '+d.filter(x=>x===0).length+'、較差 '+d.filter(x=>x<0).length+'；平均多 '+mean(d).toFixed(1)+' 分（標準誤 '+(Math.sqrt(mean(d.map(x=>(x-mean(d))**2))/d.length)).toFixed(1)+'）');};
  console.log('共 '+R.length+' 次，錯誤 '+(R.length-ok.length)+'，下結論 '+rec.length+' 次');show('有下結論',rec);for(const c of ['高','中','低'])show('　信心'+c,rec.filter(o=>o.conf===c));show('差別不大（取估計較高的）',ok.filter(o=>o.even));process.exit();
})();
