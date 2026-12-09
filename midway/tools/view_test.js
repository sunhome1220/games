'use strict';
// 用法：node midway/tools/view_test.js [截圖資料夾]   3D 畫面：載入無錯誤、能播完一場並顯示結果
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
  await p.goto('file://'+path.resolve(__dirname,'../index.html')+'?debug=1');
  await p.waitForTimeout(1500);
  for(let i=0;i<5;i++)await p.click('#sNext');   // 配置五步都用預設值，最後一步是「開戰」
  await p.waitForTimeout(1000);
  const r=await p.evaluate(()=>{const W=__mw;W.MWM.speed=0;let n=0;let cards=0;while(!W.MWM.S.over&&n<3000){if(W.MWM.S.wait){W.mwAnswer(W.MWM.S,W.MWM.S.wait.opts[0]);cards++;}W.mwmStep();n++;}return {t:W.MWM.S.t,w:W.MWM.S.winner,cards};});
  await p.evaluate(()=>{__mw.MWM.speed=1;});
  await p.waitForFunction(()=>!document.getElementById('end').hidden,null,{timeout:45000}).catch(()=>{});   // 空襲動畫播完才顯示結果
  const end=await p.evaluate(()=>!document.getElementById('end').hidden&&document.querySelector('#endBody h1').textContent);
  if(process.argv[2])await p.screenshot({path:path.join(process.argv[2],'view_end.png')});
  const res=[[errs.length===0,'沒有頁面錯誤 '+JSON.stringify(errs)],[!!end,'播完顯示結果「'+end+'」（'+JSON.stringify(r)+'）']];
  let f=0;for(const [ok,m] of res){console.log((ok?'  PASS ':'  FAIL ')+m);if(!ok)f++;}
  await b.close();console.log(f?'失敗 '+f+' 項':'全部通過');process.exit(f?1:0);
})();
