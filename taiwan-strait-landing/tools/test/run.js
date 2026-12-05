// 三級測試：node tools/test/run.js [quick|medium|full] [--update-baseline]
//   quick（預設，約 10 秒）：語法、載入、更新日誌、海上突擊規則、關卡判定
//   medium：quick ＋ 固定種子推演 1 場（對照基準值）＋ 關卡完整流程（關閉動畫）
//   full：medium ＋ 其餘 3 場推演 ＋ 關卡完整流程（正常動畫）＋ 手把登陸流程
// 改規則（結果本來就該變）時，用 --update-baseline 重新建立基準值，並在 PR 說明為什麼變。
// --only 關鍵字[,關鍵字]：只跑名稱含關鍵字的項目（不分級別），開發時用。
// 穩定項目久久跑一次：medium／full 裡連續通過 5 次以上的項目，每 5 次執行才跑 1 次（紀錄在 tools/test/.history.json，不進版控）；
//   quick 級與固定種子推演（基準值）每次都跑；--all 全部照跑（發版前、大搬動後用）。
const L=require('./lib.js'),{T}=require('./tests.js'),fs=require('fs'),path=require('path');
const tiers=['quick','medium','full'],tier=process.argv.find(a=>tiers.includes(a))||'quick',update=process.argv.includes('--update-baseline'),all=process.argv.includes('--all');
const oi=process.argv.indexOf('--only'),only=oi>0?(process.argv[oi+1]||'').split(',').filter(Boolean):null;
const HIST=path.join(__dirname,'.history.json'),STABLE=5,EVERY=5;let H={n:0,t:{}};try{H=JSON.parse(fs.readFileSync(HIST,'utf8'));}catch(e){}
const always=t=>t.tier==='quick'||/固定種子/.test(t.name); // 便宜的與基準值比對：每次都跑
const stableSkip=t=>{const h=H.t[t.name];return !all&&!update&&!only&&!always(t)&&h&&h.streak>=STABLE&&H.n+1-h.last<EVERY;};
(async()=>{const t0=Date.now(),{s,url}=await L.serve(),b=await L.launch();let fails=0;
  const pick=only?T.filter(t=>only.some(k=>t.name.includes(k))):T.filter(t=>tiers.indexOf(t.tier)<=tiers.indexOf(tier));
  const skipped=pick.filter(stableSkip),todo=pick.filter(t=>!stableSkip(t));
  console.log((only?'只跑名稱含「'+only.join('、')+'」的項目':'測試級別：'+tier)+'（'+todo.length+' 項，平行執行'+(skipped.length?'；略過穩定項目 '+skipped.length+' 項':'')+'）\n');
  const run=async t=>{const t1=Date.now();let r;try{r=await t.fn({b,url,update});}catch(e){r=[[false,'執行失敗：'+e.message]];}return {t,r,ms:Date.now()-t1};};
  const out=[],q=todo.filter(t=>!t.solo),W=+process.env.JOBS||3; // 同時最多 3 項（頁面太多會互搶 CPU，反而逾時）
  await Promise.all(Array.from({length:W},async()=>{while(q.length){const t=q.shift();out.push(await run(t));}}));for(const t of todo.filter(t=>t.solo))out.push(await run(t)); // 時間敏感的測試最後單獨跑
  out.sort((a,b)=>todo.indexOf(a.t)-todo.indexOf(b.t));
  for(const {t,r,ms} of out){console.log('■ '+t.name+'（'+t.tier+'，'+(ms/1000).toFixed(1)+' 秒）');for(const [ok,m] of r){console.log('  '+(ok?'PASS ':'FAIL ')+m);if(!ok)fails++;}}
  H.n++;for(const {t,r} of out){const ok=r.every(x=>x[0]),h=H.t[t.name]||{streak:0,last:0};h.streak=ok?h.streak+1:0;h.last=H.n;H.t[t.name]=h;}
  try{fs.writeFileSync(HIST,JSON.stringify(H));}catch(e){}
  if(skipped.length)console.log('\n略過的穩定項目（連續通過 '+STABLE+' 次以上，每 '+EVERY+' 次跑 1 次；加 --all 全跑）：\n  '+skipped.map(t=>t.name).join('\n  '));
  await b.close();s.close();console.log('\n'+(fails?'失敗 '+fails+' 項':'全部通過')+'，共 '+((Date.now()-t0)/1000).toFixed(1)+' 秒');process.exit(fails?1:0);})();
