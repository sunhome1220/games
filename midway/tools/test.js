'use strict';
// 用法：node midway/tools/test.js   核心模擬的基本檢查（無畫面）
const D=require('../js/data.js');Object.assign(globalThis,D);
const M=require('../js/sim.js');
const c=p=>({cv:p.cv,esc:p.esc,wpn:p.wpn,doct:p.doct});
const res=[];const ok=(b,m)=>{res.push([!!b,m]);};
// 1. 資料：預設方案在預算內、艦名與機型存在
for(const sd of ['J','U'])for(const p of MW_PRESETS[sd]){
  const cost=p.esc.reduce((a,k)=>a+MW_ESC[k].cost,0);
  ok(cost<=MW_BUDGET&&p.esc.length<=MW_MAXESC&&MW_CV[p.cv].side===sd&&p.esc.every(k=>MW_ESC[k].side===sd),sd+' 方案「'+p.name+'」點數 '+cost+'／'+MW_BUDGET);
}
// 2. 每種配對多個種子都能跑完、沒有 NaN
const tally={J:0,U:0,draw:0};let nan=0,found=0,games=0;
for(let s=1;s<=10;s++)for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  const S=M.mwRun({J:c(MW_PRESETS.J[i]),U:c(MW_PRESETS.U[j])},s*131+i*7+j);games++;
  tally[S.winner]++;
  if(Object.values(S.sides).some(sd=>!isFinite(sd.x)||!isFinite(sd.y)||sd.ships.some(x=>!isFinite(x.dmg))))nan++;
  if(S.log.some(l=>l.kind==='spot'))found++;
  if(S.t>M.MW_END)nan++;
}
ok(nan===0,'全部 '+games+' 場在 19:00 前結束、沒有 NaN');
ok(tally.J>=games*0.15&&tally.U>=games*0.15,'雙方都贏得到 '+JSON.stringify(tally));
ok(tally.draw<=games*0.2,'平手不超過兩成（'+tally.draw+'）');
ok(found>=games*0.9,'九成以上的場次有找到敵艦（'+found+'／'+games+'）');
// 3. 同一種子結果相同
const a=M.mwRun({J:c(MW_PRESETS.J[0]),U:c(MW_PRESETS.U[1])},4242),b=M.mwRun({J:c(MW_PRESETS.J[0]),U:c(MW_PRESETS.U[1])},4242);
ok(JSON.stringify(a.log)===JSON.stringify(b.log),'同一種子重跑結果完全相同');
let fail=0;for(const [p,m] of res){console.log((p?'  PASS ':'  FAIL ')+m);if(!p)fail++;}
console.log(fail?'失敗 '+fail+' 項':'全部通過');process.exit(fail?1:0);
