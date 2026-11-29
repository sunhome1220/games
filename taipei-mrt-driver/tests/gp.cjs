const { chromium } = require('playwright');
const ok=(n,c,x)=>console.log((c?'PASS ':'FAIL ')+n+(x?'  '+x:''));
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const ctx=await b.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>{localStorage.setItem('mrt-tut','1');
    window.__pad={connected:false,id:'Test Pad',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),rumbles:[],vibrationActuator:{playEffect:(t,o)=>{window.__pad.rumbles.push(o);return Promise.resolve();}}};
    navigator.getGamepads=()=>window.__pad.connected?[window.__pad]:[null,null,null,null];});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8765/taipei-mrt-driver/index.html');await p.waitForTimeout(900);
  const raf2=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
  const press=async(i)=>{await p.evaluate(i=>{__pad.buttons[i]={pressed:true,value:1};},i);await raf2();await p.evaluate(i=>{__pad.buttons[i]={pressed:false,value:0};},i);await raf2();};
  const notch=()=>p.evaluate(()=>__mrt.G.notch);
  ok('未接手把：手把教學不顯示',await p.evaluate(()=>document.getElementById('gptut').hidden));
  await p.evaluate(()=>{__pad.connected=true;});await p.waitForTimeout(300);
  ok('接上後在選單顯示手把教學（含按鍵表）',await p.evaluate(()=>!document.getElementById('gptut').hidden&&document.querySelectorAll('#gptut table.gp tr').length>=8));
  await press(0);
  ok('A 關閉手把教學並記錄',await p.evaluate(()=>document.getElementById('gptut').hidden&&localStorage.getItem('mrt-gp-tut')==='1'));
  await press(0);await p.waitForTimeout(400);
  ok('選單按 A 開始值勤',await p.evaluate(()=>document.getElementById('menu').classList.contains('hidden')&&!!__mrt.G));
  // 加減檔
  await press(12);await press(12);
  ok('十字鍵↑兩次 = P2',await notch()===2,String(await notch()));
  await press(13);
  ok('十字鍵↓ = P1',await notch()===1);
  await press(0);
  ok('A 回 N',await notch()===0);
  // 搖桿：推下去一次一檔，要回中才能再觸發
  await p.evaluate(()=>{__pad.axes[1]=0.9;});await raf2();
  ok('搖桿往上推（axes<0）才加檔：往下推 = B1',await notch()===-1,String(await notch()));
  await p.evaluate(()=>{__pad.axes[1]=0.9;});await p.waitForTimeout(250);
  ok('不回中、未達長按時間不連續跳檔',await notch()===-1,String(await notch()));
  await p.waitForTimeout(2200);
  ok('長按超過 0.5 秒後連續減檔',await notch()<=-2,String(await notch()));
  await p.evaluate(()=>{__pad.axes[1]=0.2;});await raf2();
  const n0=await notch();
  await p.evaluate(()=>{__pad.axes[1]=0.4;});await raf2();   // 低於死區：不動
  ok('小幅漂移（0.4）不動作',await notch()===n0);
  await p.evaluate(()=>{__pad.axes[1]=0;});await raf2();
  await press(0);
  await press(1);
  ok('B = EB',await notch()===-8);
  ok('EB 有手把震動',await p.evaluate(()=>__pad.rumbles.some(r=>r.strongMagnitude>=0.9)));
  await press(0);
  // 車門、鳴笛、退行、暫停
  await p.evaluate(()=>{window.__c=[];const o=openDoors,c=closeDoors,h=horn,r=toggleReverse;window.openDoors=s=>{__c.push('open'+s);};window.closeDoors=()=>__c.push('close');window.horn=()=>__c.push('horn');window.toggleReverse=()=>__c.push('rev');});
  await press(4);await press(5);await press(2);await press(3);await press(7);await press(8);
  ok('LB/RB/X/Y/RT/Back 對應（Y=退行、RT=鳴笛、Back 仍可退行）',JSON.stringify(await p.evaluate(()=>__c))==='["openL","openR","close","rev","horn","rev"]',JSON.stringify(await p.evaluate(()=>__c)));
  await p.evaluate(()=>{__c.length=0;});await press(14);await press(15);
  ok('十字鍵 ←／→ = 開左門／開右門',JSON.stringify(await p.evaluate(()=>__c))==='["openL","openR"]',JSON.stringify(await p.evaluate(()=>__c)));
  await press(9);
  ok('Start 暫停',await p.evaluate(()=>paused===true));
  await press(9);
  ok('Start 繼續',await p.evaluate(()=>paused===false));
  // 按鍵標示：依手把種類在畫面按鈕角落顯示對應按鍵
  const badge=k=>p.evaluate(k=>{const e=document.querySelector('#bar .gpb[data-k="'+k+'"],#top .gpb[data-k="'+k+'"]');return e?{t:e.textContent,show:getComputedStyle(e).display!=='none'}:null;},k);
  const kindIs=k=>p.waitForFunction(k=>document.documentElement.dataset.gp===k,k,{timeout:6000}).catch(()=>{});
  await kindIs('xbox');
  let bx=await badge('x'),bb=await badge('b');
  ok('不明手把（Test Pad）→ 以 Xbox 配置標示：關門 X、緊急煞車 B',bx&&bx.show&&bx.t==='X'&&bb.t==='B',JSON.stringify([bx,bb]));
  await p.evaluate(()=>{__pad.id='DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';});await p.waitForFunction(()=>true);await kindIs('ps');
  bx=await badge('x');bb=await badge('b');const by=await badge('y'),brt=await badge('rt'),blb=await badge('lb');
  ok('PS 手把：關門 □、緊急煞車 ○、退行 △、鳴笛 R2、開左門 L1',bx.t==='□'&&bb.t==='○'&&by.t==='△'&&brt.t==='R2'&&blb.t==='L1',JSON.stringify([bx,bb,by,brt,blb]));
  await p.evaluate(()=>{__pad.id='Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)';});await p.waitForFunction(()=>true);await kindIs('sw');
  bx=await badge('x');bb=await badge('b');
  ok('Switch Pro：標準對應的「左」鍵叫 Y（關門）、「右」鍵叫 A（緊急煞車）',bx.t==='Y'&&bb.t==='A',JSON.stringify([bx,bb]));
  await p.evaluate(()=>{__pad.id='Wireless Controller Extended Gamepad';});await p.waitForFunction(()=>true);await kindIs('ps');
  ok('Safari 回報的「Wireless Controller」視為 PS 手把',(await badge('x')).t==='□');
  await p.evaluate(()=>{__pad.connected=false;});await p.waitForFunction(()=>!document.documentElement.dataset.gp,null,{timeout:6000}).catch(()=>{});
  ok('斷線後標示隱藏',!(await badge('x')).show);
  await p.evaluate(()=>{__pad.connected=true;__pad.id='Test Pad';});await p.waitForTimeout(400);
  // 斷線
  await p.evaluate(()=>{__pad.connected=false;});await p.waitForTimeout(300);
  await press(12);
  ok('斷線後不再作用',await notch()===0);
  ok('無錯誤',errs.length===0,errs.join());
  await b.close();
})();
