'use strict';
// 用法：node midway/tools/sim_run.js [場數=30] [--log 種子] [--dist 開局距離 km]
// 雙方各從預設方案輪流配對，跑多個種子，列出勝負與關鍵統計
const D=require('../js/data.js');Object.assign(globalThis,D);
const M=require('../js/sim.js');
const cfgOf=(sd,p)=>({cv:p.cv,esc:p.esc,wpn:p.wpn,doct:p.doct});
const args=process.argv.slice(2);
const di=args.indexOf('--dist'),DIST=di>=0?+args.splice(di,2)[1]:undefined;   // --dist <km>：開局距離
if(args[0]==='--log'){
  const seed=+args[1]||1,i=+args[2]||0,j=+args[3]||0;
  const S=M.mwRun({J:cfgOf('J',MW_PRESETS.J[i]),U:cfgOf('U',MW_PRESETS.U[j]),dist:DIST},seed);
  for(const l of S.log)console.log(M.mwHHMM(l.t),l.side||'－',l.msg);
  console.log(JSON.stringify({score:S.score,lost:{J:S.sides.J.lost,U:S.sides.U.lost}}));
  process.exit(0);
}
const N=+args[0]||30;const tally={J:0,U:0,draw:0};const rows={};let fire=0,surf=0,miss=0,endT=0,score=0,atkT=0,atkN=0;
for(let s=1;s<=N;s++)for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  const S=M.mwRun({J:cfgOf('J',MW_PRESETS.J[i]),U:cfgOf('U',MW_PRESETS.U[j]),dist:DIST},s*97+i*7+j);
  tally[S.winner]++;const k=i+'-'+j;rows[k]=rows[k]||{J:0,U:0,draw:0};rows[k][S.winner]++;
  fire+=S.sides.J.fireCaught+S.sides.U.fireCaught;surf+=S.surfLog?1:0;miss+=S.log.filter(l=>l.kind==='miss').length;endT+=S.t;if(S.byScore)score++;if(S.fx.length){atkT+=S.fx[0].t;atkN++;}
}
const T=N*9;
console.log('勝負',tally,'依計分',score,'平均結束',M.mwHHMM(endT/T),'引火/場',(fire/T).toFixed(2),'水面交戰場',surf,'攻擊隊找不到敵人/場',(miss/T).toFixed(2),'首次空襲',atkN?M.mwHHMM(atkT/atkN):'—','（'+atkN+'／'+T+' 場有空襲）');
console.log(rows);
