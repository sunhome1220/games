// 廣播字幕一次只顯示「正在播的那一種語言」：依朗讀事件（onstart）切換；沒有語音的語言排在最後輪流顯示；沒有朗讀事件時用計時輪流
// 另外：「乘客緊急對講」（逐節檢查車廂）預設關閉；舊存檔只在第一次升級時被關閉，之後使用者再打開不會被改回去
const { chromium } = require('playwright');
const ok=(n,c,x)=>console.log((c?'PASS ':'FAIL ')+n+(x!==undefined?'  '+x:''));
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
// A. 有朗讀事件的環境：每一句 150 ms，依序觸發 onstart／onend
let ctx=await b.newContext({viewport:{width:1000,height:700}});let p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{
  window.__q=[];window.__busy=false;
  const voices=[{lang:'zh-TW',name:'zh'},{lang:'en-US',name:'en'},{lang:'ja-JP',name:'ja'},{lang:'ko-KR',name:'ko'}];
  const pump=()=>{if(window.__busy)return;const u=window.__q.shift();if(!u)return;window.__busy=true;u.onstart&&u.onstart();setTimeout(()=>{window.__busy=false;u.onend&&u.onend();pump();},150);};
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>voices,speak:u=>{window.__q.push(u);pump();},cancel:()=>{window.__q.length=0;},addEventListener(){}}});
  window.SpeechSynthesisUtterance=function(t){this.text=t;};
  localStorage.setItem('mrt-tut','1');
});
await p.goto('http://localhost:8765/taipei-mrt-driver/index.html');await p.waitForTimeout(1000);
await p.evaluate(()=>{const m=__mrt;Object.assign(m.SET,{line:'red',from:27,to:0,events:false,bcOn:true,bcLangs:['zh','en','nan','hak'],bcJk:'part'});m.startRun();const st=m.G.stations.find(s=>s.name==='竹圍');window.__seen=[];announce('next',st);
  const t0=performance.now();window.__iv=setInterval(()=>{const i=bcCurIdx(performance.now());const id=BCAP&&BCAP.lines[i]?BCAP.lines[i].id:null;const s=window.__seen;if(s[s.length-1]!==id)s.push(id);},30);});
await p.waitForFunction(()=>!BCAP,null,{timeout:15000}).catch(()=>{});
const seen=await p.evaluate(()=>{clearInterval(window.__iv);return window.__seen.filter(Boolean);});
ok('字幕依序只顯示一種語言：國語 → 英語 → 台語 → 客語（沒語音的排最後）',seen.join()==='zh,en,nan,hak',seen.join());
ok('字幕索引函式 bcCurIdx 回傳有效的行號（drawCaptions 只畫這一行）',await p.evaluate(()=>{announce('next',__mrt.G.stations[1]);return typeof bcCurIdx(performance.now())==='number'&&bcCurIdx(performance.now())>=0;}));
// B. 沒有任何朗讀事件的環境：改用計時輪流，仍然一次一行、最後會消失
await ctx.close();
ctx=await b.newContext({viewport:{width:1000,height:700}});p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[{lang:'zh-TW',name:'zh'},{lang:'en-US',name:'en'}],speak(){},cancel(){},addEventListener(){}}});window.SpeechSynthesisUtterance=function(t){this.text=t;};localStorage.setItem('mrt-tut','1');});
await p.goto('http://localhost:8765/taipei-mrt-driver/index.html');await p.waitForTimeout(1000);
const t=await p.evaluate(()=>{const m=__mrt;Object.assign(m.SET,{line:'red',from:27,to:0,events:false,bcOn:true,bcLangs:['zh','en'],bcJk:'part'});m.startRun();announce('next',m.G.stations.find(s=>s.name==='竹圍'));
  const t0=BCAP.t0;return {a:bcCurIdx(t0+100),b:bcCurIdx(t0+2600+100),dur:BCAP.dur};});
ok('瀏覽器不發出朗讀事件：一開始顯示第 1 行、2.5 秒後改計時輪流到第 2 行、之後會消失',t.a===0&&t.b===1&&t.dur>=2600*2,JSON.stringify(t));
await ctx.close();
// C. 預設設定與舊存檔升級
for(const [label,init,exp] of [['全新使用者：預設就關閉乘客緊急對講',null,true],['舊存檔（evOff 空、沒有 evDef）：升級時關閉乘客緊急對講',{evOff:[],events:true},true],['已升級過的存檔（evDef=2）：使用者自己打開的不會被改回去',{evOff:[],evDef:2,events:true},false]]){
  const c=await b.newContext({viewport:{width:1000,height:700}});const pg=await c.newPage();
  await pg.addInitScript(init=>{localStorage.setItem('mrt-tut','1');if(init)localStorage.setItem('mrt-set',JSON.stringify(init));},init);
  await pg.goto('http://localhost:8765/taipei-mrt-driver/index.html');await pg.waitForTimeout(800);
  const off=await pg.evaluate(()=>({off:(__mrt.SET.evOff||[]).includes('intercom'),allowed:(()=>{__mrt.startRun();return __mrt.G.evAllowed.includes('intercom');})()}));
  ok(label,off.off===exp&&off.allowed===!exp,JSON.stringify(off));await c.close();}
ok('無錯誤',errs.length===0,errs.join());
await b.close();})();
