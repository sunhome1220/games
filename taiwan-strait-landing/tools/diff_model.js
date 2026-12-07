'use strict';
/* 難易度預測模型（開發用）：用電腦對電腦模擬的資料（tools/data/diff_sweep.json）擬合「攻方平均分差」的線性模型，
   之後調整選項時先用模型預選，再對少數組合跑模擬確認。★只能預測分差、不能預測勝率（勝負是三項條件的門檻判定，資料也太偏）。
   規則一改（例如新增武器），係數就會失準：要用 tools/diff_sweep.js 重抽樣，再 fit。
   用法：
     node tools/diff_model.js fit                 擬合並印出係數與留一法誤差，寫入 tools/data/diff_model.json
     node tools/diff_model.js predict '{"optEra":"2028","optFx":"none",...}'   預測一組設定（沒寫的選項用預設）
     node tools/diff_model.js suggest -10 12      列出預測分差最接近 -10 的前 12 組設定 */
const fs=require('fs'),path=require('path');
const DATA=path.join(__dirname,'data/diff_sweep.json'),MODEL=path.join(__dirname,'data/diff_model.json');
const DEF={optEra:'2026',optFx:'interest',optBuild:'exercise',optExer:'small',optLift:'1',optWiLift:'0',optWiShip:'0',optWiWx:'0',optWiSup:'0',optWiDArms:'0',optWiLocal:'0',optWiAllies:'0'};
const FEATS=[ // [名稱, 取值函式]；常數欄（資料裡沒變化）擬合時自動丟掉
  ['年代（每晚一年）',c=>+c.optEra-2026],['年代²',c=>Math.pow(+c.optEra-2026,2)],
  ['美日完整介入',c=>+(c.optFx==='full')],['美日依利益介入',c=>+(c.optFx==='interest')],['美日依情報介入',c=>+(c.optFx==='intel')],
  ['公開集結',c=>+(c.optBuild==='open')],['戰略突襲',c=>+(c.optBuild==='surprise')],['空前大規模演習',c=>+(c.optExer==='huge'&&c.optBuild==='exercise')],['運力估計＝2',c=>+(c.optLift==='2')],
  ['假設：運力無限',c=>+(c.optWiLift==='1')],['假設：加速造艦',c=>+(c.optWiShip==='1')],['假設：海象良好',c=>+(c.optWiWx==='1')],['假設：灘頭補給不限',c=>+(c.optWiSup==='1')],
  ['假設：守方追加武器',c=>+(c.optWiDArms==='1')],['假設：守方在地戰力',c=>+(c.optWiLocal==='1')],['假設：美日提前介入',c=>+(c.optWiAllies==='1')]];
const full=c=>Object.assign({},DEF,c);
const vec=(c,keep)=>[1].concat(keep.map(i=>FEATS[i][1](full(c))));
function solve(A,b){ // 高斯消去
  const n=b.length,M=A.map((r,i)=>r.concat(b[i]));
  for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(M[j][i])>Math.abs(M[p][i]))p=j;[M[i],M[p]]=[M[p],M[i]];
    for(let j=i+1;j<n;j++){const f=M[j][i]/M[i][i];for(let k=i;k<=n;k++)M[j][k]-=f*M[i][k];}}
  const x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=M[i][n];for(let k=i+1;k<n;k++)s-=M[i][k]*x[k];x[i]=s/M[i][i];}return x;}
function ridge(X,y,lam){const p=X[0].length,A=Array.from({length:p},()=>Array(p).fill(0)),b=Array(p).fill(0);
  X.forEach((r,i)=>{for(let a=0;a<p;a++){b[a]+=r[a]*y[i];for(let c=0;c<p;c++)A[a][c]+=r[a]*r[c];}});for(let a=1;a<p;a++)A[a][a]+=lam;return solve(A,b);}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function fit(){
  const rows=JSON.parse(fs.readFileSync(DATA,'utf8')).rows,y=rows.map(r=>r.m);
  const keep=FEATS.map((_,i)=>i).filter(i=>{const v=rows.map(r=>FEATS[i][1](full(r.cfg)));return Math.max(...v)!==Math.min(...v);});
  const X=rows.map(r=>vec(r.cfg,keep)),lam=.5,b=ridge(X,y,lam);
  const err=y.map((_,i)=>{const m=rows.map((_,j)=>j!==i),bi=ridge(X.filter((_,j)=>m[j]),y.filter((_,j)=>m[j]),lam);return dot(X[i],bi)-y[i];});
  const rmse=Math.sqrt(err.reduce((s,e)=>s+e*e,0)/err.length),mean=y.reduce((a,x)=>a+x,0)/y.length,sd=Math.sqrt(y.reduce((s,v)=>s+(v-mean)*(v-mean),0)/y.length);
  const model={keep,b,rmse,sd,n:rows.length,lam};fs.writeFileSync(MODEL,JSON.stringify(model));
  console.log('資料 '+rows.length+' 組；分差標準差 '+sd.toFixed(1)+'；留一法誤差 RMSE '+rmse.toFixed(1));
  console.log('截距（基準：2026、美日不介入、演習、運力 1）'+b[0].toFixed(1));keep.forEach((i,k)=>console.log('  '+FEATS[i][0]+'  '+(b[k+1]>=0?'+':'')+b[k+1].toFixed(1)));
}
function load(){if(!fs.existsSync(MODEL)){console.error('先執行 fit');process.exit(1);}return JSON.parse(fs.readFileSync(MODEL,'utf8'));}
const predict=(m,c)=>dot(vec(c,m.keep),m.b);
const unmodeled=(m,c)=>FEATS.map((_,i)=>i).filter(i=>!m.keep.includes(i)&&FEATS[i][1](full(c))!==0).map(i=>FEATS[i][0]); // 資料裡沒出現過的選項：模型沒有它的係數，預測會略過
function label(v){return v<-40?'守方極易':v<-25?'守方偏易':v<-10?'守方略優':v<5?'勢均力敵（攻方可能偶爾獲勝）':'攻方略優';}
const cmd=process.argv[2];
if(cmd==='fit')fit();
else if(cmd==='predict'){const m=load(),c=JSON.parse(process.argv[3]||'{}'),v=predict(m,c);console.log('預測攻方分差 '+v.toFixed(1)+'（±'+m.rmse.toFixed(0)+'）→ '+label(v));const u=unmodeled(m,c);if(u.length)console.log('⚠ 資料裡沒有這些選項，預測沒算進去：'+u.join('、'));}
else if(cmd==='suggest'){const m=load(),t=+process.argv[3],k=+process.argv[4]||10,out=[];
  for(const e of ['2026','2027','2028','2029','2030','2031','2032'])for(const f of ['none','interest','full'])for(const b of ['open','exercise','surprise'])for(let w=0;w<64;w++){
    const c={optEra:e,optFx:f,optBuild:b,optWiLift:w&1?'1':'0',optWiShip:w&2?'1':'0',optWiWx:w&4?'1':'0',optWiDArms:w&8?'1':'0',optWiLocal:w&16?'1':'0',optWiAllies:w&32?'1':'0'};if(!unmodeled(m,c).length)out.push([Math.abs(predict(m,c)-t),predict(m,c),c]);}
  out.sort((a,b)=>a[0]-b[0]);out.slice(0,k).forEach(o=>console.log(o[1].toFixed(1)+'  '+JSON.stringify(o[2])));}
else console.log('用法：fit｜predict <JSON>｜suggest <目標分差> [筆數]');
