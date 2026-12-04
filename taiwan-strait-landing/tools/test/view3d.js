// 3D 地圖模式（PR 1-1：骨架與地形）單獨測試：node tools/test/view3d.js
// 不放進 quick／medium／full（軟體繪圖慢）。雲端沒有 GPU，用 swiftshader，fps 只有 20～30 屬正常。
// 檢查：v3HexAt 自我檢查、切換 2D↔3D 十次無錯誤、記憶體不持續增加、極簡畫質停用、截圖（桌機＋iPhone 13）。
const L=require('./lib.js'),{chromium,devices}=require('playwright'),path=require('path');
const OUT=process.env.SHOTS||'/tmp';
(async()=>{const {s,url}=await L.serve(),b=await chromium.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
  const p=await L.open(b,url,'?debug=1&fast=1',{fast:false,wait:1500});
  await p.evaluate(()=>{for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});
  await L.startGame(p).catch(()=>{});
  ok(await p.evaluate(()=>typeof setView3d==='function'&&!!document.getElementById('btnV3d')),'3D 按鈕與函式存在');
  ok(await p.evaluate(()=>typeof THREE==='undefined'&&!window.__v3.on),'3D 關閉時不載入 Three.js');
  await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3&&window.__v3.on,null,{timeout:60000});await p.waitForTimeout(1500);
  const sc=await p.evaluate(()=>window.__v3.selfCheck(300));ok(sc.bad===0,'v3HexAt 自我檢查：'+sc.n+' 格往返，錯 '+sc.bad);
  const pr=await p.evaluate(()=>{const k=SPOT.tcport,xy=window.__v3.projectHex(k);return {k,xy};});ok(!!pr.xy,'projectHex 回傳螢幕座標 '+JSON.stringify(pr.xy));
  const chkUnits=async(tag)=>{const r=await p.evaluate(()=>{const us=window.__v3.units(),vis=visUnits(),byId=new Map(us.map(u=>[u.id,u]));let bad=0;
      vis.forEach((u,i)=>{const g=byId.get(u.id!=null?u.id:'g'+i);if(!g){bad++;return;}const sp=stackPos(u),w=v3W(u.c,u.r);if(Math.abs(g.x-(w[0]+sp[0]*V3K))>1e-3||Math.abs(g.z-(w[1]+sp[1]*V3K))>1e-3)bad++;});
      return {n3:us.length,nv:vis.length,bad};});
    ok(r.n3===r.nv&&r.bad===0,tag+'：3D 棋子 '+r.n3+' 個＝visUnits '+r.nv+' 個，位置不符 '+r.bad+' 個');};
  await chkUnits('開局');
  await p.waitForFunction(()=>window.__v3.units().every(u=>u.face),null,{timeout:20000}).catch(()=>{});
  {const f=await p.evaluate(()=>{const us=window.__v3.units();return {n:us.length,ok:us.filter(u=>u.face).length};});ok(f.n>0&&f.ok===f.n,'立牌圖案（2D 棋子樣式）全部產生：'+f.ok+'/'+f.n);}
  await p.screenshot({path:path.join(OUT,'v3d_desktop.png')});
  for(let i=0;i<400&&await p.evaluate(()=>S.turn<3);i++){await L.modalClick(p);await p.evaluate(()=>{if(humanTurn()){const b=document.querySelector('#btnAssist');if(b)b.click();}});await p.waitForTimeout(80);}
  await p.waitForTimeout(800);ok(await p.evaluate(()=>S.turn>=3),'推進到第 '+await p.evaluate(()=>S.turn)+' 回合');await chkUnits('第 3 回合');
  await p.evaluate(()=>{const u=S.units.find(x=>x.side===S.phase&&!subHidden(x));if(u){S.sel=u;render();}});await p.waitForTimeout(300);
  ok(await p.evaluate(()=>V3U.ring&&V3U.ring.visible),'選取單位：3D 出現光圈');
  await p.screenshot({path:path.join(OUT,'v3d_units.png')});
  const m0=await p.evaluate(()=>window.__v3.mem());
  for(let i=0;i<10;i++){await p.evaluate(()=>setView3d(false));await p.waitForTimeout(150);await p.evaluate(()=>setView3d(true));await p.waitForTimeout(250);}
  const m1=await p.evaluate(()=>window.__v3.mem());
  ok(JSON.stringify(m0)===JSON.stringify(m1),'切換十次記憶體不增加：'+JSON.stringify(m0)+' → '+JSON.stringify(m1));
  await p.evaluate(()=>setView3d(false));await p.waitForTimeout(300);
  ok(await p.evaluate(()=>!document.getElementById('tiltBox').style.height||true)&&await p.evaluate(()=>document.getElementById('map3d').hidden&&getComputedStyle(document.getElementById('tiltBox')).display!=='none'),'切回 2D：畫布隱藏、#tiltBox 恢復');
  await p.evaluate(()=>{setQual('ultra');});await p.waitForTimeout(300);
  ok(await p.evaluate(()=>document.getElementById('btnV3d').disabled),'極簡畫質：3D 按鈕停用');
  await p.evaluate(()=>setQual('normal'));
  ok(p.errs.length===0,'無頁面錯誤'+(p.errs.length?'：'+p.errs.slice(0,3).join(' | '):''));
  await p.close();
  const ctx=await b.newContext({...devices['iPhone 13']}),m=await ctx.newPage();const errs=[];m.on('pageerror',e=>errs.push(e.message));
  await m.addInitScript(()=>{try{localStorage.setItem('tsl-view','3d');}catch(e){}});
  await m.goto(url+'?debug=1&nojank=1&fast=1');await m.waitForTimeout(1500);
  await m.evaluate(()=>{for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});
  await L.startGame(m).catch(()=>{});await m.waitForFunction(()=>window.__v3&&window.__v3.on,null,{timeout:60000}).catch(()=>{});await m.waitForTimeout(2000);
  ok(await m.evaluate(()=>window.__v3.on),'手機：上次選 3D，重新開啟自動進 3D');
  await m.screenshot({path:path.join(OUT,'v3d_mobile.png')});ok(errs.length===0,'手機無頁面錯誤'+(errs.length?'：'+errs[0]:''));
  { // 瀏覽器快取著舊版 three.min.js（缺 RingGeometry）：要自動切回 2D、不出現頁面錯誤，不能停在空白畫布
    const q=await b.newPage({viewport:{width:1280,height:800}}),qe=[];q.on('pageerror',e=>qe.push(e.message));let vurl='';
    await q.route('**/vendor/three.min.js*',r=>{vurl=r.request().url();r.fulfill({body:require('child_process').execSync('git show 0375420:taiwan-strait-landing/vendor/three.min.js',{cwd:L.ROOT,maxBuffer:1<<24}),contentType:'text/javascript'});});
    await q.goto(url+'?debug=1&nojank=1&fast=1');await q.waitForTimeout(1200);await L.startGame(q).catch(()=>{});
    await q.evaluate(()=>setView3d(true));await q.waitForTimeout(2500);
    ok(/three\.min\.js\?v=\d{4}-/.test(vurl),'載入 Three.js 帶版本參數：'+vurl.replace(/^.*vendor\//,''));
    const st=await q.evaluate(()=>({on:window.__v3.on,cv:document.getElementById('map3d').hidden,toast:(document.getElementById('toast')||{}).textContent||''}));
    ok(!st.on&&st.cv&&/切回 2D/.test(st.toast),'舊版打包檔：自動切回 2D 並提示（'+st.toast+'）');
    await q.evaluate(()=>render());ok(qe.length===0,'舊版打包檔：無頁面錯誤'+(qe.length?'：'+qe[0]:''));await q.close();}
  await b.close();s.close();console.log(fails?'失敗 '+fails+' 項':'全部通過');process.exit(fails?1:0);})();
