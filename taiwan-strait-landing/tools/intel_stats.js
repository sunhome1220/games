'use strict';
// 真實情報模式統計（PR 3-3）：經典／真實情報 × 美日 none／interest／full，各 N 局電腦對電腦推演（固定種子），比較勝率、分數與結束回合。
// 用法：node tools/intel_stats.js [每組局數，預設 50] [同時開幾頁，預設 4]；結果寫到 tools/data/intel_stats.json。不為平衡調數字（CLAUDE.md 設計原則 2），只回報。
const L=require('./test/lib.js'),fs=require('fs'),path=require('path');
const N=+(process.argv[2]||50),PAR=+(process.argv[3]||4);
const MODES=['full','fog'],FX=['none','interest','full'];
(async()=>{const {s,url}=await L.serve(),b=await L.launch(),jobs=[],out=[];
  for(const m of MODES)for(const fx of FX)for(let i=0;i<N;i++)jobs.push({m,fx,i});
  let next=0,done=0;const t0=Date.now();
  const run=async()=>{while(next<jobs.length){const j=jobs[next++];
    const p=await L.open(b,url,'?debug=1',{zero:true,hide:true,seed:5000+j.i*131,wait:300});
    let res=null;try{res=await p.evaluate(cfg=>window.__score(cfg),{optEra:'2026',optFx:j.fx,optIntel:j.m});}catch(e){res={err:String(e).slice(0,200)};}
    if(p.errs.length)res=Object.assign(res||{},{perr:p.errs.slice(0,3)});
    await p.close();out.push(Object.assign({m:j.m,fx:j.fx,i:j.i},res));done++;
    if(done%10===0)process.stderr.write(done+'/'+jobs.length+'（'+Math.round((Date.now()-t0)/1000)+' 秒）\n');}};
  await Promise.all(Array.from({length:PAR},run));await b.close();s.close();
  const f=path.join(__dirname,'data','intel_stats.json');fs.writeFileSync(f,JSON.stringify({n:N,era:'2026',runs:out},null,0));
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,ci=(k,n)=>{const p=k/n,z=1.96,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [Math.max(0,c-h),Math.min(1,c+h)];};
  console.log('模式\t美日\t局數\t攻方勝\t95%區間\t攻方分\t守方分\t結束回合\t錯誤');
  for(const fx of FX)for(const m of MODES){const r=out.filter(x=>x.m===m&&x.fx===fx&&!x.err),w=r.filter(x=>x.win==='atk').length,[lo,hi]=ci(w,r.length||1);
    console.log([m==='fog'?'真實情報':'經典',fx,r.length,Math.round(w/(r.length||1)*100)+'%',Math.round(lo*100)+'～'+Math.round(hi*100)+'%',avg(r.map(x=>x.A)).toFixed(1),avg(r.map(x=>x.D)).toFixed(1),avg(r.map(x=>x.turn)).toFixed(1),out.filter(x=>x.m===m&&x.fx===fx&&(x.err||x.perr)).length].join('\t'));}
})();
