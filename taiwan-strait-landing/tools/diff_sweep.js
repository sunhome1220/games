/* 難易度抽樣（開發用）：對一份設定清單各跑 N 場電腦對電腦模擬（window.__score），結果寫成 JSON，格式同 tools/data/diff_sweep.json 的原始資料。
   用法：node tools/diff_sweep.js <每組場數> <輸出.json> <設定清單.json>；設定清單＝[{optEra:'2028',optFx:'none',optWiLift:'1',...},...]。跑完用 tools/diff_model.js 的 fit 重新擬合。 */
const {chromium}=require('playwright');const path=require('path').join(__dirname,'../index.html'),fs=require('fs');
const N=+process.argv[2]||6,out=process.argv[3]||'sw2.json';
const cfgs=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox']});const jobs=[];
cfgs.forEach((c,ci)=>{for(let s=0;s<N;s++)jobs.push({ci,s});});
const res=[];let ix=0;const t0=Date.now();
async function worker(){while(ix<jobs.length){const j=jobs[ix++];const pg=await b.newPage();
 await pg.addInitScript(i=>{let s=1234+i*7919;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};const st=window.setTimeout;window.setTimeout=(f,t,...a)=>st(f,0,...a);try{localStorage.clear()}catch(e){}},j.s);
 await pg.goto('file://'+path+'?debug=1');await pg.waitForTimeout(400);
 try{const r=await pg.evaluate(c=>window.__score(c),cfgs[j.ci]);res.push({ci:j.ci,s:j.s,A:r.A,D:r.D,win:r.win,turn:r.turn});}catch(err){res.push({ci:j.ci,s:j.s,err:String(err).slice(0,80)});}
 await pg.close();if(res.length%20===0)fs.writeFileSync(out,JSON.stringify({cfgs,res}));}}
await Promise.all([1,2,3,4,5,6].map(worker));
fs.writeFileSync(out,JSON.stringify({cfgs,res}));console.log('done',res.length,'jobs',Math.round((Date.now()-t0)/1000)+'s');await b.close();})();
