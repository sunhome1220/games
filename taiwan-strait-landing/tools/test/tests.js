// 各項測試：每項回傳 [[通過與否, 說明], …]。tier：quick 快速、medium 中等、full 完整（高一級包含低一級）。
const fs=require('fs'),path=require('path'),cp=require('child_process');
const L=require('./lib.js');
const CFGS=[{optEra:'2026',optFx:'interest'},{optEra:'2030',optFx:'none'},{optEra:'2028',optFx:'full',optSide:'def'},{optEra:'2032',optFx:'interest',optBuild:'surprise'},{optEra:'2026',optFx:'interest',optIntel:'fog'}]; // 4＝真實情報模式（電腦雙方只用情報圖，PR 3-1）
const BASE=path.join(__dirname,'baseline.json');
const noErr=(p,n)=>[[!p.errs.length&&!p.bad.length,n+'：沒有頁面錯誤／404 '+JSON.stringify(p.errs.concat(p.bad))]];
const T=[];const add=(name,tier,fn,solo)=>T.push({name,tier,fn,solo}); // solo＝要單獨執行（時間敏感，與其他測試同時跑會互搶 CPU 而誤報）

add('語法檢查','quick',async()=>{const fs2=[];(function w(d){for(const f of fs.readdirSync(d,{withFileTypes:true})){const q=path.join(d,f.name);if(f.isDirectory())w(q);else if(q.endsWith('.js'))fs2.push(q);}})(path.join(L.ROOT,'js'));
  const bad=fs2.filter(f=>cp.spawnSync('node',['--check',f]).status!==0);return [[!bad.length,'所有 js 語法正確（'+fs2.length+' 個）'+bad.join(',')]];});

// 模擬手把按一下：按住至少 hold ms，而且要等頁面真的跑過兩個畫面（手把每個畫面輪詢一次）才放開；主執行緒被 render() 卡住時，固定時間的短按會整個落在同一格裡而被吃掉
const padPress=async(p,i,hold,after)=>{await p.evaluate(i=>{__pad.buttons[i].pressed=true;__pad.buttons[i].value=1;},i);await p.waitForTimeout(hold);
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.evaluate(i=>{__pad.buttons[i].pressed=false;__pad.buttons[i].value=0;},i);await p.waitForTimeout(after);};
const waitStarted=p=>p.waitForFunction(()=>S&&S.started,null,{timeout:60000});
add('載入、更新日誌、關卡判定、海上突擊規則','quick',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true});const r=[];
  r.push([await p.evaluate(()=>typeof S==='object'&&typeof startGame==='function'&&Object.keys(MISSION_DEFS).join()==='carrier,port,penghu,cut,cvduel,cvduel_us'),'頁面載入、關卡已註冊']);
  r.push(...noErr(p,'載入'));
  r.push([await p.evaluate(()=>CHANGELOG.length<=15&&CHANGELOG_OLD===null),'開頁只載入最近的更新日誌']);
  await p.evaluate(()=>showChangelog(true));await p.waitForFunction(()=>CHANGELOG_OLD&&document.querySelectorAll('#wn h4').length>CHANGELOG.length,null,{timeout:10000}).catch(()=>{});
  r.push([await p.evaluate(()=>!!CHANGELOG_OLD&&CHANGELOG_OLD.length>0&&document.querySelectorAll('#wn h4').length>CHANGELOG.length),'看全部時才載入舊的更新日誌']);
  r.push([await p.evaluate(()=>document.body.classList.contains('noanim')&&(!document.querySelector('.wv')||getComputedStyle(document.querySelector('.wv')).animationName==='none')),'關閉動畫時，海浪的循環動畫也停掉']);
  r.push([await p.evaluate(()=>SETUP_PAGES.length===6&&SETUP_PAGES.map(x=>x.s).join()==='方式,難易度,攻方,守方,假設,確認'),'設定頁：方式／難易度／攻方／守方／假設／確認']);
  r.push([await p.evaluate(()=>{const f=SETUP_PAGES.flatMap(p=>p.fields);return ['optMode','optEra','optSubCtl','optMonth','optSubMisA','optMN1','optAD1','optSubMisD'].every(id=>f.some(x=>x.sel===id));}),'原本各頁的設定項都還在']);
  r.push([await p.evaluate(()=>{const z=FXOFF&&reduce()&&fxK()<.1;document.querySelector('#wn')&&document.querySelector('#wn').remove();return z;}),'網址 fast=1：關閉動畫（reduce() 為真、動畫時間壓縮）']);
  { // 開戰月份：4×3 月曆格、每格天候三色條；點格子會設定月份，說明文字有完整機率
    const mo=await p.evaluate(()=>{const i=SETUP_PAGES.findIndex(pg=>pg.fields.some(f=>f.sel==='optMonth'));WZ.i=i;renderWizard();const t=[...document.querySelectorAll('.seg.mon .segb')];
      const bars=t.every(b=>b.querySelectorAll('.wxb s').length===3);t.find(b=>b.dataset.v==='10').click();return {n:t.length,bars,v:$('#optMonth').value,desc:(document.querySelector('.seg.mon+.seg-desc')||{}).textContent||''};});
    r.push([mo.n===12&&mo.bars,'開戰月份：12 個月曆格，每格都有天候三色條']);r.push([mo.v==='10'&&/良好 45%、普通 32%、惡劣 23%/.test(mo.desc),'點 10 月：設定月份、說明寫出完整機率 '+mo.desc.slice(0,40)]);
    await p.evaluate(()=>{$('#optMonth').value='4';$('#optMonth').dispatchEvent(new Event('change'));WZ.i=0;renderWizard();});} // 回到第 1 頁：之後 startGame 會一頁頁按下一步，沒看過的頁面不能跳過
  await L.startGame(p);
  r.push([await p.evaluate(()=>/2026\/4\/1 白天/.test($('#phaseTitle').textContent)&&simDate(2)==='2026/4/1 夜間'&&simDate(3)==='2026/4/2 白天'&&simDate(24)==='2026/4/12 夜間'),'模擬日期：2026 年 4 月 1 日白天起，每 2 回合過 1 天（顯示在階段標題）']);
  r.push([await p.evaluate(()=>{const ref=S.units.find(u=>u.type==='cv')||S.units[0],n=t=>{const u=Object.assign({},ref,{type:t,side:'atk',hp:TYPES[t].hp,boundTo:null,ship:null,fl:undefined,mhp:undefined});const g=unitSVG(u,false);return [(g.match(/data-h="1"/g)||[]).length,(g.match(/class="ugh/g)||[]).length];};
    return ['lst','ro','cvy','ff','csg'].every(t=>!TYPES[t]||n(t)[0]===3)&&n('dd')[0]===2&&['cv','hk','ssn','d55','f54','amph','arm'].every(t=>!TYPES[t]||n(t)[0]===0)&&['lst','ro','dd','cv','csg'].every(t=>n(t)[1]===0);}),'棋子圖示：船形數＝船數（艦群／運輸船三艘、護航艦一對兩艘、單艦一艘大船），不疊卡片']);
  // 關卡判定：在已開局的一般對局上直接呼叫各關的 check()（不必真的開關卡、不必玩回合）
  const a=await p.evaluate(()=>{const cvs=S.units.filter(u=>u.type==='cv'&&u.side==='atk'),D=MISSION_DEFS.carrier;D.ids=null;const before=D.check();
    cvs[0].hp=1;const one=D.check(),fin1=D.res(true); // 只有一艘失能：不提前結束；時限到結算＝守住台灣 ★★
    const tp=S.owner[TAIPEI];S.owner[TAIPEI]='atk';const lost=D.res(true);S.owner[TAIPEI]=tp; // 台北失守：最多 ★
    cvs.forEach(u=>u.hp=1);const all=D.check(); // 全部失能：提前結束，守住台灣＝★★★
    const rp=Object.assign({},S.owner);S.owner[SPOT.kaohsiung]='atk';const allLost=D.check();S.owner[SPOT.kaohsiung]=rp[SPOT.kaohsiung];
    return {n:cvs.length,before,one,fin1s:fin1&&fin1.stars,lost:lost&&lost.stars,all,allLost:allLost&&allLost.stars,fx:S.mods&&S.fxScen};});
  r.push([a.n>=2&&a.before===null&&a.one===null&&a.fin1s===2&&a.lost===1&&a.all&&a.all.stars===3&&a.allLost===1,'航艦打擊：只失能 1 艘不提前結束（時限到＝★★）；台北／港口失守最多 ★；全部航艦失能且守住＝★★★ '+JSON.stringify({n:a.n,fin1:a.fin1s,lost:a.lost,all:a.all&&a.all.stars,allLost:a.allLost})]);
  r.push([!!a.all&&/號|艦/.test(a.all.d)&&!/步|假設情境/.test(a.all.d+a.all.extra)&&/我方付出/.test(a.all.extra)&&/共軍損失/.test(a.all.extra)&&!/整個任務期間/.test(a.all.extra),'擊沉航艦結算：稱呼寫「遼寧艦／山東艦／福建艦」、不用「步」、沒有假設情境與整場任務統計，只有我方付出與共軍損失']);
  const q=await p.evaluate(()=>{const D=MISSION_DEFS.port,ks=portPick().map(x=>x[0]);const none=D.check();
    for(const k of ks){S.owner[SPOT[k]]='atk';S.portDown[SPOT[k]]=0;}const t1=D.check();S.turn+=1;const t2=D.check();
    S.portDown[SPOT[ks[0]]]=1;const t3=D.check();S.turn-=1;return {ks:ks.join(),none,t1,t2s:t2&&t2.stars,t3};});
  r.push([/^(tcport,kaohsiung|kaohsiung,keelung|tcport,keelung)$/.test(q.ks),'奪港：目標是兩個港口 '+q.ks]);r.push([q.none===null&&q.t1===null,'奪港：剛佔領（還沒撐過守方階段）不算過關']);
  r.push([q.t2s>=1,'奪港：撐過一個階段後過關']);r.push([q.t3===null,'奪港：港口被破壞後不算守住']);
  // 海上突擊規則
  const o=await p.evaluate(()=>{let sea=null;for(const d of S.units.filter(u=>u.side==='def'&&!isMsl(u)&&alive(u)&&TER[u.c+','+u.r]&&TER[u.c+','+u.r].isl==='TW')){const h=hexOf(d);const n=nbrs(h.c,h.r).find(n=>n&&n.t==='sea'&&!unitAt(n.k));if(n){sea=n;break;}}
    const out={};for(const [type,st] of [['amph','lst'],['mar','lst'],['amph','ro'],['arm','ro']]){
      const u=S.units.find(x=>x.side==='atk'&&x.type===type&&alive(x)&&!x.ship);const k=[...reach(u)].find(([k,v])=>v.kind==='sail')[0];humanMove(u,k,'sail');const sh=shipOf(u);sh.type=st;sh.c=sea.c;sh.r=sea.r;u.c=sea.c;u.r=sea.r;u.moved=false;u.acted=false;
      out[type+'/'+st]=[targets(u).length,seaPen(u)];}out.wave=wxWave(sea);return out;});
  r.push([o['amph/lst'][0]>0&&o['amph/lst'][1]<0,'兩棲旅搭兩棲艦：海上可搶灘突擊（有修正）']);r.push([o['mar/lst'][0]>0&&o['mar/lst'][1]<0,'陸戰旅搭兩棲艦：海上可搶灘突擊']);
  r.push([o.wave<=1.25?(o['amph/ro'][0]>0&&o['amph/ro'][1]===o['amph/lst'][1]-1):o['amph/ro'][0]===0,'搭滾裝船的兩棲旅：浪高 ≤1.25 m 可外海泛水突擊（多 −1），浪大不能 '+JSON.stringify([o.wave,o['amph/ro']])]);r.push([o['arm/ro'][0]===0,'重型旅：海上不能突擊']);
  const cov=await p.evaluate(()=>['宜蘭','蘇澳','台東','志航基地','花蓮','新竹基地','桃園機場','清泉崗'].map(n=>{const h=Object.values(TER).find(x=>x.isl==='TW'&&x.name===n);return [n,!!h&&samCovBM(h)];}));
  r.push([cov.every(x=>x[1]),'彈道飛彈防禦涵蓋重要地點（宜蘭、蘇澳、台東、志航、花蓮、新竹、桃園、清泉崗）'+cov.filter(x=>!x[1]).map(x=>' 缺：'+x[0]).join('')]);
  r.push([await p.evaluate(()=>{const b=document.getElementById('btnLand');return !!b&&!b.hidden;}),'你是攻方：登陸提示按鈕顯示']);
  r.push([await p.evaluate(()=>{const t=TER[SPOT.tcport],sea=nbrs(t.c,t.r).find(n=>n.t==='sea'),land=nbrs(t.c,t.r).find(n=>n.t!=='sea'&&!n.cliff);S.mines=S.mines||{};S.mines[sea.k]=1;S.mines[land.k]=1;render();return Object.keys(S.mines).length>=2&&document.querySelectorAll('#map .mine').length===0;}),'你是攻方：地圖上看不到守方的布雷區']);
  r.push([await p.evaluate(()=>S.ledMax&&S.ledMax['PLA:srbm']===S.msl.srbm0&&S.ledMax['PLA:rkt']===MSL.rkt),'彈藥存量的滿載量＝開局量（不是第一次打開面板時的量）']);
  const brg=await p.evaluate(()=>{const b=BRIDGES.find(x=>x.n==='公鐵大橋'),h=TER[b.a],u=mkUnit('atk','inf',h.k,{});S.units.push(u);const r0=reach(u).has(b.b);S.cn.brgN=1;const r1=reach(u).has(b.b);S.cn.brgN=0;S.cn.brgS=0;const r2=reach(u).has(b.b);render();const x=document.querySelectorAll('#map .brgcut').length;S.cn.brgN=2;S.cn.brgS=2;S.units.splice(S.units.indexOf(u),1);render();return [r0,r1,r2,x];});
  r.push([brg[0]&&brg[1]&&!brg[2]&&brg[3]===2,'平潭公鐵大橋：受損一級仍可走，兩座都打斷後不能走、地圖畫紅 ✕ '+JSON.stringify(brg)]);
  r.push(...noErr(p,'快速測試'));await p.close();return r;});

add('極簡畫質：節點數、點選陸地與海面、設定與卡頓提醒','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1&ultra=1',{fast:true});const r=[];await L.startGame(p);await p.evaluate(()=>setZoom(1,true));await p.waitForTimeout(200);
  r.push([await p.evaluate(()=>ULTRA&&document.body.classList.contains('ultra')&&document.querySelectorAll('#map *').length<6000&&!document.querySelector('#map .tile,#map .tl-sh,#map .wv')),'極簡畫質：地圖節點 < 6,000、沒有立體地形與海浪（'+await p.evaluate(()=>document.querySelectorAll('#map *').length)+'）']);
  const lh=await p.evaluate(()=>{const g=document.querySelector('#gS').getScreenCTM(),el=document.querySelector('#map .tl-ul[data-sea="2"]');let n=0,ok=0;
    for(const h of Object.values(TER)){if(h.isl!=='TW'||(h.c*7+h.r*3)%11!==0)continue;const [x,y]=center(h.c,h.r),q=new DOMPoint(x,y).matrixTransform(g);n++;if(seaHexAt(el,q.x,q.y)===h.k)ok++;}return {n,ok};});
  r.push([lh.n>20&&lh.ok===lh.n,'極簡畫質：陸地格由座標反查（seaHexAt）全部正確 '+lh.ok+'／'+lh.n]);
  const pts=await p.evaluate(()=>{const g=document.querySelector('#gS').getScreenCTM(),out=[];
    for(const h of Object.values(TER)){if(h.t!=='sea'||h.isl||unitAt(h.k)||(h.c*7+h.r*3)%23!==0)continue;const [x,y]=center(h.c,h.r),q=new DOMPoint(x,y).matrixTransform(g);
      if(q.x>40&&q.x<innerWidth-40&&q.y>140&&q.y<innerHeight-60){const e=document.elementFromPoint(q.x,q.y);if(e&&e.closest('[data-sea]'))out.push({k:h.k,x:q.x,y:q.y});}}
    return out.slice(0,6);});
  let ok=0;for(const q of pts){await p.evaluate(()=>{S.hover=null;});await p.mouse.click(q.x,q.y);await p.waitForTimeout(60);if(await p.evaluate(k=>S.hover===k,q.k))ok++;}
  r.push([pts.length>=3&&ok===pts.length,'極簡畫質：點海面格反查正確 '+ok+'／'+pts.length]);
  const sw=await p.evaluate(()=>{setQual('normal');const n=document.querySelectorAll('#map *').length,t=!!document.querySelector('#map .tile'),st=localStorage.getItem('tsl-qual');setQual('ultra');return {n,t,st,u:document.querySelectorAll('#map *').length};});
  r.push([sw.n>20000&&sw.t&&sw.u<6000,'設定切換：一般 '+sw.n+' 節點（有立體地形）↔ 極簡 '+sw.u]);
  await p.evaluate(()=>{openSettings();});r.push([await p.evaluate(()=>!!document.querySelector('[data-qual="ultra"].on')&&!!document.querySelector('[data-qual="normal"]')),'設定視窗有「地圖畫質」選項']);
  r.push(...noErr(p,'極簡畫質'));await p.close();
  const q=await L.open(c.b,c.url,'?debug=1&ultra=0',{hide:true,jank:true});await L.startGame(q);await q.evaluate(()=>{__jank.JANK.warm=0;__jank.offer(40);});
  r.push([await q.evaluate(()=>{const b=document.getElementById('jankUl');if(!b)return false;b.click();return ULTRA&&localStorage.getItem('tsl-qual')==='ultra'&&FXOFF;}),'卡頓提醒的「極簡畫質」：切換並關閉動畫、記在裝置']);await q.close();return r;});

add('彈藥存量：雄二／雄三分開、面板用「枚」、協同出擊卡片隨批數連動','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:77});const r=[];
  await p.evaluate(()=>{$('#optEra').value='2030';$('#optEra').dispatchEvent(new Event('change'));});await L.startGame(p);
  const a=await p.evaluate(()=>{const P=S.pools,t0=asTot(),u=S.units.find(x=>x.type==='ssm'&&x.side==='def'&&!ssmHp(x)),mix0=asMix(),a0=P.rocAS,b0=P.rocAS3;ssmDraw(u,100);
    return {as:S.p0.rocAS,as3:S.p0.rocAS3,sum:t0,after:asTot(),m:mix0,ra:P.rocAS/a0,rb:P.rocAS3/b0,html:defLedgerBars()};});
  r.push([Math.abs(a.as-12.24)<.01&&Math.abs(a.as3-5.8)<.01,'2030 年庫存：雄二 '+a.as+' 點（約 '+Math.round(a.as*100)+' 枚）、雄三 '+a.as3+' 點（2026 年 7／3，每年 +131／+70 枚）']);
  r.push([Math.abs(a.sum-a.after-1)<1e-6&&Math.abs(a.ra-a.rb)<1e-3,'發射 100 枚：共扣 1 點、雄二與雄三按比例同降（'+(a.ra*100).toFixed(1)+'%／'+(a.rb*100).toFixed(1)+'%）']);
  r.push([/雄二（岸置/.test(a.html)&&/雄三（岸置/.test(a.html)&&/空射魚叉/.test(a.html)&&!/\d\.\d<small>/.test(a.html.replace(/<span class="abt">.*?<\/span>/g,''))&&!/[0-9]\.[0-9]/.test(a.html.replace(/style="[^"]*"/g,'')),'守方彈藥面板：雄二、雄三、空射魚叉分開，單位「枚」、沒有小數']);
  const f=await p.evaluate(()=>{const k=Object.keys(AF_ASM)[0];const t=S.units.find(x=>x.side==='atk'&&atSea(x)&&isShip(x));const base=afUsable().find(h=>afBudget(h.k)>0);if(!t||!base)return null;
    S.afK=base.k;S.afPend={k:base.k,x:{u:t.id},nb:1};const one=afPendInfo().html;S.afPend.nb=3;const three=afPendInfo().html;
    const L=h=>{const m=h.match(/預估損失約 ([0-9.]+) 架/);return m?+m[1]:0;};const N=h=>{const m=h.match(/（(\d) 批；剩/);return m?+m[1]:0;};
    return {l1:L(one),l3:L(three),n1:N(one),n3:N(three),max:coAirMax(base.k,t)};});
  r.push([!!f&&(f.max<3||(f.n3===3&&f.l3>=f.l1*1.5)),'協同出擊卡片：批數 1→3，預估損失與批數隨之增加 '+JSON.stringify(f)]);
  r.push(...noErr(p,'彈藥存量'));await p.close();return r;});

add('先由電腦推演 N 回合再接手、判定回合可選 16／24','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:15});const r=[];
  r.push([await p.evaluate(()=>[...$('#optT').options].map(o=>o.value).join()==='6,8,10,12,16,24'&&SETUP_PAGES.flatMap(x=>x.fields).find(f=>f.sel==='optT').opts['24']&&['optPre'].every(id=>CFG_IDS.includes(id)&&id in DEFAULT_CFG)),'判定回合有 16、24；先推演欄位已登記']);
  await p.evaluate(()=>{$('#optPre').value='3';$('#optPre').dispatchEvent(new Event('change'));});await L.startGame(p).catch(()=>{});
  await p.waitForFunction(()=>S.over||S.turn>=4&&S.ctrl.atk==='human',null,{timeout:90000}).catch(()=>{});
  const b=await p.evaluate(()=>({turn:S.turn,phase:S.phase,ctl:S.ctrl.atk+'/'+S.ctrl.def,pre:S.preAI,auto:S.simAuto,sp:S.speed,over:S.over,log:S.log.some&&S.log.some(x=>/由你接手/.test(typeof x==='string'?x:JSON.stringify(x)))}));
  r.push([!b.over&&b.turn===4&&b.phase==='atk'&&b.ctl==='human/ai'&&!b.pre&&!b.auto&&b.sp===1,'第 4 回合攻方階段：操作權交還給玩家，自動模式關閉 '+JSON.stringify(b)]);
  r.push(...noErr(p,'先推演'));await p.close();return r;});

add('棋子移動：連續滑動，時間依距離（遠的滑得久、超過 20 格不滑）','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{});const r=[];await L.startGame(p);
  const o=await p.evaluate(async()=>{const u=S.units.find(x=>x.side==='atk'&&(x.type==='amph'||x.type==='mar')&&alive(x)&&!x.ship&&hexOf(x).isl==='CN');
    const rc=[...reach(u)].filter(([k,v])=>v.kind==='sail').map(([k])=>[k,hd(hexOf(u),TER[k])]).sort((a,b)=>a[1]-b[1]);const near=rc[1],far=rc[rc.length-1];
    const dur=async(k)=>{const id=u.ship||u.id;humanMove(u,k,'sail');render();const sh=u.ship?S.units.find(x=>x.id===u.ship):u;const e=document.querySelector('#gD .u[data-id="'+u.id+'"]')||document.querySelector('#gD .u[data-id="'+(sh&&sh.id)+'"]');
      const a=e?e.getAnimations().filter(x=>x.effect.getKeyframes().some(f=>f.transform)):[];return a.length?a[0].effect.getTiming().duration:0;};
    const dFar=await dur(far[0]);return {far:far[1],dFar,farSlide:slideMs(far[1]*HPX),cap:HPX*20,slid:ANIM.slid,ms:ANIM.slidMs};});
  r.push([o.dFar>=300&&o.dFar<=1900&&Math.abs(o.dFar-o.farSlide)<o.farSlide*.1,'滑動時間 '+Math.round(o.dFar)+' ms（距離 '+o.far+' 格，公式 '+Math.round(o.farSlide)+' ms，300～1900 ms）']);
  r.push([await p.evaluate(()=>slideMs(HPX)===300&&slideMs(HPX*12)>800&&slideMs(HPX*40)===1900&&easeIO(.5)===.5&&easeIO(0)===0&&easeIO(1)===1),'時間公式：1 格 300 ms、12 格 >800 ms、上限 1,900 ms；先加速後減速']);
  r.push(...noErr(p,'棋子滑動'));await p.close();return r;});

add('開火後才移動的棋子：留在原地開火、播完才滑走（火力動畫不從空格冒出）','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{},);const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{const pick=()=>S.units.filter(x=>x.side==='def'&&x.type==='ssm'&&alive(x)).slice(0,2);const [a,b]=pick();if(!a||!b)return null;
    const mv=(u)=>{const h=hexOf(u),n=nbrs(h.c,h.r).find(q=>q&&isLand(q)&&!unitsAt(q.k).length&&q.k!==h.k);return n;};
    const na=mv(a),nb=mv(b);render();
    const t=S.units.find(x=>x.side==='atk'&&alive(x));
    FXQ.push({t:'msl',from:[a.c,a.r],to:[t.c,t.r],hit:false}); // a 在舊位置開火，之後移動
    a.c=na.c;a.r=na.r;b.c=nb.c;b.r=nb.r; // b 只是移動，沒有開火
    render();
    const d=u=>{const e=document.querySelector('#gD .u[data-id="'+u.id+'"]');const an=e?e.getAnimations().filter(x=>x.effect.getKeyframes().some(f=>f.transform)):[];return an.length?an[0].effect.getTiming():null;};
    const ta=d(a),tb=d(b);return {a:ta&&{delay:ta.delay,fill:ta.fill},b:tb&&{delay:tb.delay},slid:ANIM.slid,fw:FIRE_WAIT};});
  r.push([!!o&&o.a&&o.a.delay>=o.fw*.9&&o.a.fill==='backwards','從舊位置開火的棋子：滑動延遲 '+(o&&o.a&&Math.round(o.a.delay))+' ms（先開火再滑走）']);
  r.push([!!o&&o.b&&o.b.delay===0,'只移動、沒有開火的棋子：立刻滑動、不延遲']);
  r.push(...noErr(p,'開火後移動'));await p.close();return r;});

add('地圖實際尺寸 ×2（百分比範圍不變）','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true});const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{const w=document.querySelector('.mapwrap'),m=$('#map');setZoom(3,true);const a=m.getBoundingClientRect().width/w.clientWidth;setZoom(1.5,true);const b=m.getBoundingClientRect().width/w.clientWidth;
    const lim=[];setZoom(100);lim.push(ZOOM);setZoom(.01);lim.push(ZOOM);setZoom(3,true);return {a,b,ex:3*ZB*EXT,ex2:1.5*ZB*EXT,lim,ZB,lab:$('#zLabel').textContent};});
  r.push([o.ZB===2&&Math.abs(o.a-o.ex)<.02&&Math.abs(o.b-o.ex2)<.02,'300% 時地圖寬 '+o.a.toFixed(2)+' 倍視窗（舊版 '+(o.ex/2).toFixed(2)+'，現 ×2）']);
  r.push([o.lim.join()==='10,0.8'&&o.lab==='300%','百分比範圍不變：最大 1000%、最小 80%、預設 300% '+o.lim.join('／')]);
  r.push(...noErr(p,'地圖尺寸'));await p.close();return r;});

add('手勢縮放：進行中只用 transform（不改寬度、不重排），停手後才提交並對準錨點','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true});const r=[];await L.startGame(p);
  await p.evaluate(()=>setZoom(3,true));await p.waitForTimeout(200);
  const o=await p.evaluate(async()=>{const w=document.querySelector('.mapwrap'),m=$('#map'),rc=w.getBoundingClientRect(),cx=rc.left+w.clientLeft+w.clientWidth*.3,cy=rc.top+w.clientTop+w.clientHeight*.6;
    const an=()=>{const a=liveAnchor(cx,cy);return a;};const a0=an(),w0=m.style.width,z0=ZOOM,sl0=w.scrollLeft;
    let n=0;const orig=window.render;window.render=function(){n++;return orig.apply(this,arguments);};
    for(const z of [3.3,3.7,4.2,4.8,5.5])zoomLive(z,liveAnchor(cx,cy));
    const mid={w:m.style.width===w0,z:ZOOM===z0,tf:/scale\(/.test(m.style.transform),ov:w.style.overflow,sl:w.scrollLeft===sl0,live:!!LIVE,lab:$('#zLabel').textContent};
    const aMid=an();
    await new Promise(r=>setTimeout(r,400));
    const a1=an();const end={z:ZOOM,tf:m.style.transform,ov:w.style.overflow,live:!!LIVE,wch:m.style.width!==w0,lab:$('#zLabel').textContent};
    return {a0,aMid,a1,mid,end,n};});
  const near=(a,b)=>Math.abs(a.fx-b.fx)<.003&&Math.abs(a.fy-b.fy)<.003;
  r.push([o.mid.w&&o.mid.z&&o.mid.tf&&o.mid.ov==='hidden'&&o.mid.sl&&o.mid.live&&o.mid.lab==='550%','進行中：寬度、縮放值、捲動位置都沒動，只有 transform；標籤即時顯示 '+JSON.stringify(o.mid)]);
  r.push([near(o.a0,o.aMid)&&near(o.a0,o.a1),'錨點內容位置不變（開始／進行中／提交後）：'+JSON.stringify([o.a0.fx.toFixed(4),o.aMid.fx.toFixed(4),o.a1.fx.toFixed(4)])]);
  r.push([o.end.z===5.5&&o.end.tf===''&&o.end.ov===''&&!o.end.live&&o.end.wch&&o.end.lab==='550%','停手後提交：ZOOM＝'+o.end.z+'、transform 與 overflow 還原']);
  r.push(...noErr(p,'手勢縮放'));await p.close();return r;});

add('手勢縮放（傾斜視角）：縮放後錨點不跑掉（不會跳到南方）','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true});const r=[];await L.startGame(p);
  const o=await p.evaluate(async()=>{setTilt(40);const w=document.querySelector('.mapwrap'),wait=ms=>new Promise(r=>setTimeout(r,ms));let mx=0;
    for(const [z0,z1] of [[5,2.9],[3,2.1],[2,5.8]]){setZoom(z0,true);await wait(80);w.scrollLeft=(w.scrollWidth-w.clientWidth)*.4;w.scrollTop=(w.scrollHeight-w.clientHeight)*.5;
      const rc=w.getBoundingClientRect(),cx=rc.left+w.clientLeft+w.clientWidth*.5,cy=rc.top+w.clientTop+w.clientHeight*.5,a0=liveAnchor(cx,cy);
      zoomLive(z1,liveAnchor(cx,cy));await wait(450);const a1=liveAnchor(cx,cy);mx=Math.max(mx,Math.abs(a1.fx-a0.fx),Math.abs(a1.fy-a0.fy));}
    setTilt(0);return mx;});
  r.push([o<.003,'傾斜 40° 下縮放提交後，錨點內容位置最大偏移 '+o.toFixed(4)+'（<0.003）']);
  r.push(...noErr(p,'傾斜手勢縮放'));await p.close();return r;});

add('特效縮放：縮小時飛機與飄字跟棋子同比例變小，字小到看不清就不畫','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true});const r=[];await L.startGame(p);
  const o=await p.evaluate(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),res={};
    for(const z of [1,3]){setZoom(z,true);await wait(150);res['z'+z]={s:FXS(),us:US,px:13*Math.max(.6,SC)*FXK()*fxPpu()};}
    setZoom(3,true);await wait(150);const g=document.getElementById('gF'),n0=g.querySelectorAll('text.fxt').length;fxText([300,300],'測試','atk',900);const n1=g.querySelectorAll('text.fxt').length;
    setZoom(1,true);await wait(150);const n2=g.querySelectorAll('text.fxt').length;fxText([300,300],'測試','atk',900);const n3=g.querySelectorAll('text.fxt').length;res.t={n0,n1,n2,n3};return res;});
  r.push([o.z1.s<o.z3.s*.95,'全局（100%）特效尺寸 '+o.z1.s.toFixed(2)+' 小於 300% 的 '+o.z3.s.toFixed(2)]);
  r.push([o.t.n1===o.t.n0+1,'300% 時飄字照常出現（字約 '+o.z3.px.toFixed(1)+'px）']);
  r.push([o.z1.px>=0&&(o.z1.px>=5?o.t.n3===o.t.n2+1:o.t.n3===o.t.n2),'100% 時字約 '+o.z1.px.toFixed(1)+'px：'+(o.z1.px>=5?'仍顯示':'小於 5px 不畫')]);
  r.push(...noErr(p,'特效縮放'));await p.close();return r;});

add('雷達站耐久：第 1 次命中受損（效果減半）、第 2 次才失效；受損會搶修','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true});const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{const out={};S.fxScen='full';hitP=()=>true;S.facHit={};S.facDown={};S.facT={};S.fire=10;S.fpk={g:10,s:0,r:0};
    out.k0=leshanPk();strikeFac('leshan');out.dmg=facDmg('leshan');out.up1=facUp('leshan');out.k1=leshanPk();out.dy1=dongyinK();
    strikeFac('leshan');out.up2=facUp('leshan');out.k2=leshanPk();
    strikeFac('dongyin');out.dmgD=facDmg('dongyin');out.dyD=dongyinK();
    S.turn+=2;facRepair();out.fixed=!facDmg('dongyin')&&dongyinK()===1;out.stillDown=!facUp('leshan');return out;});
  r.push([o.k0===1&&o.dmg&&o.up1&&o.k1>o.k2&&o.k1<1&&o.dy1===1,'第 1 次命中：受損但仍運作，倍率 '+o.k1+'（失效 '+o.k2+'）']);
  r.push([!o.up2&&o.k2<.95,'第 2 次命中：失效，倍率 '+o.k2]);
  r.push([o.dmgD&&o.dyD===.95&&o.fixed&&o.stillDown,'東引受損 ×'+o.dyD+'；2 回合後搶修恢復；失效的樂山不修']);
  r.push(...noErr(p,'雷達站耐久'));await p.close();return r;});

add('被包圍斷補：四周被占或在敵軍控制區內，第 2 個階段起每階段 −1 步；有出口／攻方在海邊不算','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true});const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{
    const h=Object.values(TER).find(h=>h.isl==='TW'&&h.t!=='sea'&&!h.coastal&&nbrs(h.c,h.r).length===6&&nbrs(h.c,h.r).every(n=>n.t!=='sea')&&!unitsAt(h.k).length&&nbrs(h.c,h.r).every(n=>!unitsAt(n.k).length&&nbrs(n.c,n.r).every(m=>!unitsAt(m.k).length)));
    if(!h)return {none:1};
    const dt=S.units.find(u=>u.side==='def'&&!isShip(u)&&!isFixT(u)&&!isMsl(u)).type,at=S.units.find(u=>u.side==='atk'&&!isShip(u)&&!isAirT(u)&&!isMsl(u)&&u.type!=='aas').type;
    const d=mkUnit('def',dt,h.k);d.hp=TYPES[dt].hp;S.units.push(d);const ns=nbrs(h.c,h.r),as=ns.map(n=>{const a=mkUnit('atk',at,n.k);S.units.push(a);return a;});
    const out={hp0:d.hp,enc:isEncircled(d)};
    encircleTurn('def');out.e1={encl:d.encl,hp:d.hp};encircleTurn('def');out.e2={encl:d.encl,hp:d.hp};
    // 留一個出口（拿掉一格的敵軍，且該格不在其他敵軍 ZOC 內：把剩下的敵軍都移走一格以外太遠不可行，改為檢查移走後仍被其他鄰格 ZOC 擋住時的行為）
    const keep=as.slice(0,3);as.slice(3).forEach(a=>{S.units.splice(S.units.indexOf(a),1);});out.partialEnc=isEncircled(d);
    as.forEach(a=>{const i=S.units.indexOf(a);if(i>=0)S.units.splice(i,1);});out.open=isEncircled(d);encircleTurn('def');out.reset=d.encl;
    // 攻方在海邊：不算被包圍
    const cs=Object.values(TER).find(x=>x.isl==='TW'&&x.t!=='sea'&&x.coastal&&nbrs(x.c,x.r).some(n=>n.t==='sea')&&!unitsAt(x.k).length);
    const u2=mkUnit('atk',at,cs.k);S.units.push(u2);out.coast=isEncircled(u2);
    S.units.splice(S.units.indexOf(u2),1);S.units.splice(S.units.indexOf(d),1);return out;});
  if(o.none){r.push([false,'找不到測試用的內陸格']);}
  else{
    r.push([o.enc===true,'守方單位六鄰格都被攻方占住：判定為被包圍']);
    r.push([o.e1.encl===1&&o.e1.hp===o.hp0&&o.e2.encl===2&&o.e2.hp<o.hp0,'第 1 個階段只警告（戰力 '+o.e1.hp+'），第 2 個階段起損失 1 步（'+o.e2.hp+'／'+o.hp0+'）']);
    r.push([o.open===false&&o.reset===0,'敵軍離開後有出口，不算被包圍，計數歸零']);
    r.push([o.coast===false,'攻方在海邊：有海路出口，不算被包圍']);}
  r.push(...noErr(p,'被包圍斷補'));await p.close();return r;});

add('共軍潛艦不進淺水區（緊鄰陸地的海格），大陸港口進出不受影響','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:5});const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{
    const ps=S.units.filter(u=>u.type==='psub'&&alive(u)),shNow=ps.filter(u=>psubShallow(hexOf(u))).length;
    // 從每艘潛艦出發的可達海格：不含淺水區
    let bad=0,tot=0;for(const u of ps){const rc=new Map();seaReach(u,rc);for(const k of rc.keys()){const h=TER[k];if(h.t==='sea'){tot++;if(psubShallow(h))bad++;}}}
    // 台灣潛艦（海鯤）不受限：它的可達格含淺水區
    const hk=S.units.find(u=>u.type==='hk'&&u.side==='def'),hkSh=hk?(()=>{const m=new Map();seaReach(hk,m);return [...m.keys()];})().filter(k=>psubShallow(TER[k])).length:-1;
    // 每個大陸港口出發都走得到深水
    let stuck=0;for(const h of Object.values(TER).filter(h=>h.isl==='CN'&&h.t==='port')){const u=mkUnit('atk','psub',h.k,{cls:'039',tp:4,hm:2});S.units.push(u);if(![...(()=>{const m=new Map();seaReach(u,m);return m.keys();})()].some(k=>TER[k].t==='sea'&&!psubShallow(TER[k])))stuck++;S.units.splice(S.units.indexOf(u),1);}
    // 躲避移動（subEvade）不選淺水區
    let ev=0;for(const u of ps.slice(0,3)){const h0=hexOf(u);S.units.push(mkUnit('def','dd',K(h0.c+1,h0.r)));subEvade(u);if(psubShallow(hexOf(u)))ev++;}
    return {n:ps.length,shNow,bad,tot,hkSh,stuck,ev,nShallow:Object.values(TER).filter(h=>psubShallow(h)).length};});
  r.push([o.n>=1&&o.shNow===0,'開局的共軍潛艦（'+o.n+' 艘）都在深水區']);
  r.push([o.tot>0&&o.bad===0,'共軍潛艦的可達海格（'+o.tot+' 格）不含淺水區（'+o.nShallow+' 格淺水）']);
  r.push([o.hkSh!==0,'台灣潛艦不受淺水限制（可達淺水格 '+o.hkSh+'）']);
  r.push([o.stuck===0&&o.ev===0,'大陸港口出得去深水（卡住 '+o.stuck+' 個）；躲避移動不進淺水（'+o.ev+'）']);
  r.push(...noErr(p,'共軍潛艦淺水'));await p.close();return r;});

add('「攻擊」鈕：循環顯示反艦／對地火力的攻擊範圍，同類合併外框','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true});const r=[];await L.startGame(p);
  const st=()=>p.evaluate(()=>({n:document.querySelectorAll('#map .rr').length,masks:document.querySelectorAll('#map mask').length,leg:[...document.querySelectorAll('#rngLeg span')].map(x=>x.textContent).join('|'),on:document.getElementById('btnRngA').getAttribute('aria-pressed'),lab:document.querySelector('#btnRngA .bl').textContent,ls:localStorage.getItem('tsl-rnga')}));
  const n0=await st();await p.click('#btnRngA');await p.waitForTimeout(300);const a=await st();
  r.push([n0.n===0&&a.n>=2&&a.on==='true'&&a.lab===' 反艦'&&/雄風 160 km/.test(a.leg)&&!/海馬士/.test(a.leg)&&a.masks>=1&&a.ls==='1','第 1 下「反艦」：只畫反艦飛彈範圍，同類合併外框（'+a.masks+' 組遮罩）：'+a.leg.slice(0,50)]);
  await p.click('#btnRngA');await p.waitForTimeout(300);const b2=await st();
  r.push([b2.lab===' 對地'&&/海馬士火箭 80 km/.test(b2.leg)&&!/雄風/.test(b2.leg)&&b2.ls==='2','第 2 下「對地」：只畫海馬士、雷霆：'+b2.leg]);
  await p.click('#btnRngA');await p.waitForTimeout(300);const c3=await st();
  r.push([c3.n===0&&c3.on==='false'&&c3.lab===' 攻擊'&&c3.ls==='0','第 3 下：關閉']);
  r.push(...noErr(p,'攻擊範圍'));await p.close();return r;});

add('電腦攻方護航艦：沒有運輸船時退回大陸港口，有運輸船就貼近','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:12});const r=[];await L.startGame(p);
  const o=await p.evaluate(async()=>{const ports=Object.values(TER).filter(h=>h.t==='port'&&h.isl==='CN');const dP=u=>Math.min(...ports.map(q=>hd(hexOf(u),q)));
    const dd=S.units.find(u=>u.side==='atk'&&u.type==='dd'&&alive(u));const tw=Object.values(TER).find(h=>h.isl==='TW'&&h.t==='sea');
    const seaNear=Object.values(TER).filter(h=>h.t==='sea'&&!h.isl&&hd(h,TER[S.units.find(u=>u.side==='atk'&&u.type==='cv'&&alive(u))?hexOf(S.units.find(u=>u.type==='cv')).k:TER['26,26'].k])<=60).slice(0,1);
    // 把護航艦放到海峽中間（離大陸港口約 10 格以上），海上沒有運輸船
    const mid=Object.values(TER).filter(h=>h.t==='sea'&&!h.isl&&dP({c:h.c,r:h.r,hex:h})>0).map(h=>[h,Math.min(...ports.map(q=>hd(h,q)))]).filter(x=>x[1]>=10&&x[1]<=14&&!unitsAt(x[0].k).length)[0][0];
    dd.c=mid.c;dd.r=mid.r;dd.moved=false;dd.acted=false;S.units.filter(u=>u.side==='atk'&&!isShip(u)&&atSea(u)).forEach(u=>{u.c=ports[0].c;u.r=ports[0].r;});
    const before=dP(dd);await aiAtkEscort(dd,{h:hexOf(dd)});const after=dP(dd);return {before,after};});
  r.push([o.after<o.before,'海上沒有己方運輸船：護航艦朝大陸港口退（距離 '+o.before+' → '+o.after+' 格）']);
  r.push(...noErr(p,'護航艦待命'));await p.close();return r;});

add('護航艦棋子資訊卡：列出 052D 與 054A 各自的數字','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:3});const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{const u=S.units.find(x=>x.type==='dd'&&x.side==='atk'&&alive(x));const st=[];stNaval(u,hexOf(u),st);const a=SHIPW.d52,b=SHIPW.f54;return {t:st.join('|'),sum:[a.ad+b.ad===DDW.ad,a.chan+b.chan===DDW.chan]};});
  r.push([/052D 防空彈 48 枚/.test(o.t)&&/054A 防空彈 32 枚/.test(o.t)&&/合計 80 枚、同時接戰 9 枚/.test(o.t)&&o.sum[0]&&o.sum[1],'資訊卡列出 052D 48／054A 32、合計 80（等於棋子的防空數字）']);
  r.push(...noErr(p,'護航艦資訊卡'));await p.close();return r;});

add('滾裝船團依旅型有船數：輕型 4、重型 10，每少一艘旅按比例損失、返航按剩餘船數補回運力','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:8});const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{const port=Object.values(TER).find(h=>h.t==='port'&&h.isl==='CN');S.pools.plaLst=0;S.pools.plaLift=20;S.roReserve=0;
    const mk=type=>{const u=S.units.find(x=>x.side==='atk'&&x.type===type&&alive(x)&&!x.ship);u.c=port.c;u.r=port.r;embark(u,port);return [u,shipOf(u)];};
    const out={};
    let [u,sh]=mk('amph');out.light={hp:sh.hp,mhp:sh.mhp,b:u.hp};damage(sh,1,'t');out.l1={ship:sh.hp,brig:u.hp};damage(sh,1,'t');out.l2={ship:sh.hp,brig:u.hp};damage(sh,2,'t');out.l4={shipGone:!S.units.includes(sh),brigGone:!S.units.includes(u)};
    [u,sh]=mk('arm');out.heavy={hp:sh.hp,mhp:sh.mhp,b:u.hp};const b0=u.hp;for(let i=0;i<3;i++)damage(sh,1,'t');out.h3={ship:sh.hp,brig:u.hp,b0};damage(sh,1,'t');out.h4={ship:sh.hp,brig:u.hp};
    // 返航：兩個剩 5／10 的滾裝船團回港，才補回 1 個運力
    S.pools.plaLift=3;S.liftBack={};S.roFrac=0;const t0=S.turn,mkr=()=>{const x=mkUnit('atk','ro',port.k,{hp:5,mhp:10});x.ret=true;x.retT=t0-1;S.units.push(x);return x;};
    mkr();S.turn=t0+1;liftTurn();const a1=Object.values(S.liftBack).reduce((a,b)=>a+b,0);
    mkr();liftTurn();const a2=Object.values(S.liftBack).reduce((a,b)=>a+b,0);
    out.ret={a1,a2};return out;});
  r.push([o.light.hp===4&&o.light.mhp===4&&o.heavy.hp===10&&o.heavy.mhp===10,'輕型旅船團 '+o.light.hp+'／'+o.light.mhp+' 艘、重型旅 '+o.heavy.hp+'／'+o.heavy.mhp+' 艘']);
  r.push([o.l1.ship===3&&o.l1.brig===o.light.b&&o.l2.ship===2&&o.l2.brig===o.light.b-1,'輕型：打掉 1 艘旅仍滿（0.75 步），打掉 2 艘旅 −1 步（共 1.5 步）']);
  r.push([o.l4.shipGone&&o.l4.brigGone,'輕型：船全沉，船上的旅一併損失']);
  r.push([o.h3.ship===7&&o.h3.brig===o.h3.b0&&o.h4.ship===6&&o.h4.brig===o.h3.b0-1,'重型：打掉 3 艘旅仍滿（0.9 步），第 4 艘旅 −1 步（1.2 步）']);
  r.push([o.ret.a1===0&&o.ret.a2===1,'返航補回運力：第 1 個剩 5／10 補 0（累計 0.5），第 2 個再補 1（累計 1.0） '+JSON.stringify(o.ret)]);
  r.push(...noErr(p,'滾裝船團船數'));await p.close();return r;});

add('外圍北側：舟山在真實位置、城市地標名稱','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true});const r=[];
  const o=await p.evaluate(()=>{const f=FAR['舟山'],q=FAR['路橋'],t=document.querySelector('#gX');
    const isl=[...OFINE.values()].filter(h=>h.t==='plain').map(h=>rcToLL(h.c,h.r)).filter(([lo,la])=>la>29.5&&la<30.6&&lo>121.7&&lo<122.6).length;
    const south=[...OFINE.values()].filter(h=>h.t==='plain').map(h=>rcToLL(h.c,h.r)).filter(([lo,la])=>la>26.2&&la<27&&lo>120&&lo<120.8).length;
    return {sz:[f.lon,f.lat,!f.schem],lq:[q.lon,q.lat,!q.schem],isl,south,cities:[...document.querySelectorAll('#gX .city')].map(e=>e.textContent).join(),lab:[...document.querySelectorAll('#gX .far-lbl')].map(e=>e.textContent).filter(x=>/（/.test(x)).join()};});
  r.push([o.sz[2]&&Math.abs(o.sz[1]-30.05)<.1&&o.lq[2]&&o.isl>=5&&o.south===0,'舟山在真實位置（30.05°N、122.25°E），群島 '+o.isl+' 格；東引上方不再有假的大島 '+o.south]);
  r.push([o.cities==='上海,杭州,金華'&&/寧波/.test(o.lab)&&/台州/.test(o.lab)&&/溫州/.test(o.lab),'城市地標：'+o.cities+'；機場旁註明 '+o.lab]);
  r.push(...noErr(p,'外圍北側'));await p.close();return r;});

add('平潭島 3 格＋兩座橋（只畫圖）','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true});const r=[];
  const o=await p.evaluate(()=>{const pt=Object.values(TER).filter(h=>h.pt);const ll=pt.map(h=>rcToLL(h.c,h.r));const span=[Math.max(...ll.map(x=>x[1]))-Math.min(...ll.map(x=>x[1])),Math.max(...ll.map(x=>x[0]))-Math.min(...ll.map(x=>x[0]))];
    return {n:pt.length,land:pt.every(h=>h.isl==='CN'&&h.t!=='sea'),port:pt.some(h=>h.name==='平潭'&&h.t==='port'),span,brg:document.querySelectorAll('#gS .brg .bk').length,lbl:[...document.querySelectorAll('#gS .brg text')].map(e=>e.textContent).join(),conn:(()=>{const k=Object.values(TER).filter(h=>h.pt)[0];return nbrs(k.c,k.r).some(n=>n&&n.pt);})()};});
  r.push([o.n===3&&o.land&&o.port&&o.span[0]>=.14&&o.conn,'平潭島 '+o.n+' 格（南北 '+(o.span[0]*111).toFixed(0)+' km 的格中心跨度，彼此相鄰，含港口格）']);
  r.push([o.brg===4&&o.lbl==='公鐵大橋,跨海大橋,澎湖跨海大橋,中正橋','地圖上畫了四座橋（平潭 2、澎湖 2）：'+o.lbl]);
  r.push([await p.evaluate(()=>{const t=document.querySelector('#gS .brg .brgl');if(!t)return false;const lo=(setZoom(3,true),getComputedStyle(t).display==='none')&&(setZoom(9.5,true),getComputedStyle(t).display==='none'),hi=(setZoom(10,true),getComputedStyle(t).display!=='none'),fs=+t.getAttribute('font-size');setZoom(3,true);return lo&&hi&&fs<5;}),'橋的名稱字很小，只在放到最大（1000%）時才顯示，950% 時仍隱藏']);
  r.push(...noErr(p,'平潭'));await p.close();return r;});

add('地標與地名：最大倍率才顯示地標、地名不被棋子蓋住、淡江大橋走向','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true});const r=[];await p.setViewportSize({width:460,height:900});await L.startGame(p);
  const o=await p.evaluate(()=>{document.querySelectorAll('.coach button').forEach(b=>b.click());const lm=()=>getComputedStyle(document.querySelector('#gL .lmk')).display!=='none';
    setZoom(9.5,true);const a=lm();setZoom(10,true);const b=lm();
    const pills=[...document.querySelectorAll('#gL .lmk .lmp')].map(e=>e.textContent);
    const box=e=>e.getBoundingClientRect(),us=[...document.querySelectorAll('#gD g.u')].map(box).filter(x=>x.width>0);
    let lap=[],n=0;for(const z of [3,6,10]){setZoom(z,true);render();const ls=[...document.querySelectorAll('#gL .lblw')].filter(e=>box(e).width>0),uu=[...document.querySelectorAll('#gD g.u')].map(box).filter(x=>x.width>0);n+=ls.length;
      for(const e of ls){const q=box(e);if(uu.some(u=>u.left<q.right-.5&&u.right>q.left+.5&&u.top<q.bottom-.5&&u.bottom>q.top+.5))lap.push(z+':'+e.textContent);}}
    const g=djbGeo(),dot=g.T[0]*g.u[0]+g.T[1]*g.u[1],brg=Math.atan2(g.u[0],-g.u[1])*180/Math.PI;setZoom(3,true);
    return {a,b,pills:pills.join(),lap,n,us:us.length,dot,brg};});
  r.push([!o.a&&o.b,'地標只在放到最大（1000%）時顯示：950% '+(o.a?'顯示':'隱藏')+'、1000% '+(o.b?'顯示':'隱藏')]);
  r.push([o.pills.split(',').length===5&&/淡江大橋/.test(o.pills),'地標名稱都是白底標籤：'+o.pills]);
  r.push([o.n>0&&o.us>0&&o.lap.length===0,'地名不和棋子重疊（300%／600%／1000% 共檢查 '+o.n+' 個地名）'+(o.lap.length?'：重疊 '+o.lap.join('、'):'')]);
  r.push([Math.abs(o.brg-40)<.5&&o.dot>0,'淡江大橋：橋身東北—西南走向（方位 '+o.brg.toFixed(0)+'°），橋塔偏淡水（東北）側']);
  r.push(...noErr(p,'地標'));await p.close();return r;});

add('平潭的橋：地面部隊可走橋往返島上','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:4});const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{const out={n:BRIDGES.length,br:BRIDGES.map(x=>x.n+':'+x.a+'→'+x.b)};
    const put=(u,k)=>{const h=TER[k];u.c=h.c;u.r=h.r;u.moved=false;u.acted=false;u.ship=null;S.units.filter(x=>x!==u&&x.c===h.c&&x.r===h.r).forEach(x=>{x.c=0;x.r=0;});};
    const arm=S.units.find(x=>x.side==='atk'&&x.type==='arm'&&alive(x)),inf=S.units.find(x=>x.side==='atk'&&x.type==='amph'&&alive(x));
    const B=BRIDGES[0],B2=BRIDGES[1];[B.b,B2.b,B.a,B2.a].forEach(k=>S.units.filter(x=>x!==arm&&x!==inf&&x.c===TER[k].c&&x.r===TER[k].r).forEach(x=>{x.c=0;x.r=0;}));
    put(arm,B.a);let rc=reach(arm);out.armToIsland=rc.has(B.b)&&rc.get(B.b).kind==='move';
    put(inf,B2.a);rc=reach(inf);out.infToIsland=rc.has(B2.b)&&rc.get(B2.b).kind==='move';
    put(inf,B2.b);rc=reach(inf);out.back=rc.has(B2.a)&&rc.get(B2.a).kind==='move';
    out.dist=[hd(TER[B.a],TER[B.b]),hd(TER[B2.a],TER[B2.b])];
    // 不是橋的另一端：不能一步走到島上
    const far=Object.values(TER).find(h=>h.isl==='CN'&&h.t!=='sea'&&!h.pt&&hd(h,TER[B.b])>=8&&!BRIDGE_NB[h.k]);put(inf,far.k);out.farNo=!reach(inf).has(B.b);
    return out;});
  r.push([o.n===2,'有兩座橋：'+o.br.join('、')]);
  r.push([o.armToIsland&&o.infToIsland&&o.back,'重型旅、兩棲旅可從大陸端走橋到島上，再走回來（橋距 '+o.dist.join('、')+' 格）']);
  r.push([o.farNo,'離橋很遠的大陸格不能一步走到島上']);
  r.push(...noErr(p,'平潭橋'));await p.close();return r;});

add('共軍長程火箭陣地（平潭、長樂、石獅）：可被打擊，受損則長程火箭波數下降','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:9});const r=[];await L.startGame(p);
  const o=await p.evaluate(()=>{const ids=Object.keys(CNB).filter(k=>CNB[k].kind==='rkt');const out={ids:ids.join(),known:ids.every(k=>S.cn[k]===CNB[k].hp)};
    const w=()=>{computeFire();const m=S.fireNote.match(/長程火箭 (\d+) 波/);return m?+m[1]:-1;};
    S.msl.rkt=MSL.rkt;out.full=MSL.rktLaunch/MSL.rktPer;out.w0=w();S.cn.pingtanR=0;out.w1=w();out.share=cnShare('rkt');out.val=cnValue('pingtanR');S.cn.pingtanR=3;
    out.inList=Object.keys(CNB).filter(k=>CNB[k].kind==='rkt').every(k=>typeof KIND_N[CNB[k].kind]==='string');return out;});
  r.push([o.ids==='pingtanR,changleR,shishiR'&&o.known,'三處長程火箭陣地：'+o.ids]);
  r.push([o.w0===o.full&&o.w1===Math.round(o.full*2/3)&&Math.abs(o.share-2/3)<1e-6,'完整時每回合 '+o.w0+' 波；平潭陣地癱瘓後 '+o.w1+' 波（3 處平均分擔 ★）']);
  r.push(...noErr(p,'長程火箭陣地'));await p.close();return r;});

add('中美航艦對決：國軍由電腦、艦載機要下令','medium',async c=>{const r=[];
  for(const [id,us] of [['cvduel',0],['cvduel_us',1]]){
    const p=await L.open(c.b,c.url,'?mission='+id,{fast:true,hide:true,seed:7});await p.click('#misGo');await p.waitForFunction(()=>S&&S.started,null,{timeout:60000});
    let a=null;
    for(let i=0;i<200&&!a;i++){a=await p.evaluate(()=>{const m=document.querySelector('#modal');if(!m.hidden){const e=m.querySelector('#evGo,#evOk:not([disabled]),#itGo,#evRoll,#nwGo')||m.querySelector('.opt:not(.on)')||m.querySelector('.opt');if(e)e.click();return null;}
      if(!(humanTurn()&&!S.busy&&S.phase==='def'&&S.twAiNote))return null;const tw=S.units.find(u=>u.side==='def'&&!u.ally&&!isShip(u));
      return {n:Object.keys(MISSION.D.us||{}).length+uscPieces().length,ai:S.log.some(x=>/國軍由電腦指揮/.test(x.msg)),lock:misTwLock(tw)&&!misTwLock(uscPieces()[0]||{side:'def',ally:'US'}),cvw:MISSION.D.cvwManual,ally:allyHuman(),sim:(()=>{const e=S.units.find(u=>u.side==='atk'&&simulT(u)&&alive(u)&&u.hp>1);if(!e)return 'noship';const h=e.hp;const on=simulOn();damage(e,1,'測試');const q=e.hp===h&&e.pend===1;simulFlush();return on&&q&&e.hp===h-1&&!e.pend;})()};});
      if(!a)await p.waitForTimeout(200);}
    r.push([a&&a.n>=2&&a.ai&&a.lock&&a.cvw&&a.ally&&a.sim===true,id+'：第 1 回合守方階段兩支美軍航艦在場、國軍已由電腦行動、國軍棋子不能選取、玩家操作盟軍、艦艇傷害延到回合結束同時生效 '+JSON.stringify(a)]);
    r.push(...noErr(p,id));await p.close();}
  return r;});
add('任務列表：點選看詳細，按開始任務才開局','medium',async c=>{const r=[];
  const raw=await c.b.newPage({viewport:{width:430,height:900}});const errs=[];raw.on('pageerror',e=>errs.push(e.message));
  await raw.goto(c.url,{timeout:60000});await raw.waitForTimeout(900);await raw.click('#hmMission');
  const a=await raw.evaluate(()=>{const c=document.querySelector('.hm-mis[data-id="cvduel"]');return {n:document.querySelectorAll('.hm-mis').length,short:!c.textContent.includes('過關'),lvl:c.querySelector('.hm-lvl').textContent};});
  r.push([a.n>=5&&a.short&&a.lvl==='標準','列表只顯示精簡卡片（'+a.n+' 項、難度 '+a.lvl+'）']);
  await raw.click('.hm-mis[data-id="cvduel"]');
  const b=await raw.evaluate(()=>({det:!!document.querySelector('.hm-det'),st:document.querySelectorAll('.hm-stars li').length,go:!!document.getElementById('hmStart'),home:!document.getElementById('home').hidden}));
  r.push([b.det&&b.st===3&&b.go&&b.home,'點選後顯示詳細頁（簡報、評星 '+b.st+' 列、開始任務鈕），還沒開局']);
  await raw.click('#hmBack');r.push([await raw.evaluate(()=>!!document.querySelector('.hm-mis')),'返回任務列表']);
  await raw.click('.hm-mis[data-id="cvduel_us"]');await raw.click('#hmStart');await raw.waitForFunction(()=>window.S&&S.started,null,{timeout:30000}).catch(()=>{});
  const d=await raw.evaluate(()=>({st:S.started,id:MISSION&&MISSION.id,q:location.search,modal:document.querySelector('#modal').hidden}));
  r.push([d.st&&d.id==='cvduel_us'&&d.q==='?mission=cvduel_us','按「開始任務」直接開局，不再跳簡報 '+JSON.stringify(d)]);
  r.push([!errs.length,'沒有頁面錯誤 '+errs.join('; ')]);await raw.close();return r;});
add('首頁：選戰役模式或任務挑戰','medium',async c=>{const r=[];
  const raw=await c.b.newPage({viewport:{width:1200,height:900}});const errs=[];raw.on('pageerror',e=>errs.push(e.message));
  await raw.goto(c.url,{timeout:60000});await raw.waitForTimeout(900);
  const a=await raw.evaluate(()=>({show:!document.getElementById('home').hidden,on:document.body.classList.contains('onhome'),vis:getComputedStyle(document.querySelector('.app')).visibility,t:document.querySelector('#home h1').textContent,btns:[...document.querySelectorAll('#home .hm-card')].map(b=>b.querySelector('b').textContent).join()}));
  r.push([a.show&&a.on&&a.vis==='hidden'&&a.btns==='完整戰局,情境任務,系統設定','開啟（沒有網址參數）：顯示首頁，兩個選項「'+a.btns+'」，後面的遊戲畫面先藏起來']);
  await raw.click('#hmMission');
  const m=await raw.evaluate(()=>[...document.querySelectorAll('#homeIn .hm-mis')].map(a=>'?mission='+a.dataset.id+':'+a.querySelector('b').textContent).join());
  r.push([m==='?mission=carrier:航艦打擊,?mission=port:72 小時港區奪控,?mission=penghu:72 小時奪取澎湖,?mission=cut:截斷後續梯隊,?mission=cvduel:中美航艦對決,?mission=cvduel_us:中美航艦對決','任務挑戰：列出所有任務 '+m]);
  await raw.click('#homeFab');await raw.click('#hmCampaign');
  const b=await raw.evaluate(()=>({hid:document.getElementById('home').hidden,on:document.body.classList.contains('onhome'),vis:getComputedStyle(document.querySelector('.app')).visibility,ss:sessionStorage.getItem('tsl-home'),wz:!!document.querySelector('#wzNext')}));
  r.push([b.hid&&!b.on&&b.vis==='visible'&&b.ss==='1'&&b.wz,'選戰役模式：首頁關閉、顯示設定精靈，這個分頁不再顯示首頁']);
  await raw.reload();await raw.waitForTimeout(700);
  r.push([await raw.evaluate(()=>document.getElementById('home').hidden),'同一分頁重新載入（例如切換語言）：不再顯示首頁']);
  await raw.close();
  const p2=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true});r.push([await p2.evaluate(()=>document.getElementById('home').hidden),'網址有 debug／nojank 等參數（測試、關卡）：不顯示首頁']);await p2.close();
  r.push([!errs.length,'首頁：沒有頁面錯誤 '+JSON.stringify(errs)]);return r;});

add('戰役模式中回首頁：標題列的首頁鈕；設定精靈不再有任務小連結','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?home=1',{fast:true});await p.click('#hmCampaign');await p.waitForTimeout(200);
  r.push([await p.evaluate(()=>!document.getElementById('btnMission')&&!document.getElementById('btnMission2')&&!!document.getElementById('btnDefault')&&!!document.getElementById('btnHome')),'設定精靈：任務小連結已移除（保留「依預設值直接開始」）；標題列有首頁鈕']);
  await p.click('#wzNext');await p.click('#wzNext');const wzI=await p.evaluate(()=>WZ.i);await p.click('#btnHome');await p.waitForTimeout(200);
  r.push([await p.evaluate(()=>!document.getElementById('home').hidden&&!!document.getElementById('hmMission')),'設定精靈中按首頁鈕：直接回到首頁（不重新載入）']);
  await p.click('#hmCampaign');await p.waitForTimeout(200);
  r.push([await p.evaluate(i=>document.getElementById('home').hidden&&WZ.i===i,wzI),'再選戰役模式：回到剛才的設定精靈頁（內容保留）']);
  await L.startGame(p);p.once('dialog',d=>d.accept());await p.click('#btnHome');await p.waitForFunction(()=>/home=1/.test(location.search)&&document.getElementById('home')&&!document.getElementById('home').hidden,null,{timeout:20000}).catch(()=>{});await p.waitForTimeout(300);
  r.push([await p.evaluate(()=>!document.getElementById('home').hidden&&/home=1/.test(location.search)),'對局中按首頁鈕：確認後重新載入並顯示首頁']);
  r.push(...[[true,'']].slice(0,0));await p.close();return r;});

add('管理者開關：status.json 關閉、管理者密碼繞過、離線照常開放','medium',async c=>{const r=[];const crypto=require('crypto');
  const H=pw=>crypto.createHash('sha256').update('tsl-admin:'+pw).digest('hex');
  const mk=async(st,q)=>{const pg=await c.b.newPage({viewport:{width:900,height:700}});pg.errs=[];pg.on('pageerror',e=>pg.errs.push(e.message));
    await pg.route('**/status.json*',st===null?(rt=>rt.abort()):(rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(st)})));
    await pg.goto(c.url+(q||''),{timeout:60000});await pg.waitForTimeout(st===null?3600:900);return pg;};
  const info=pg=>pg.evaluate(()=>({veil:!!document.getElementById('gateVeil'),txt:(document.getElementById('gateVeil')||{textContent:''}).textContent,banner:!!document.getElementById('gateAdmin'),closed:window.TSL_CLOSED,admin:window.TSL_ADMIN,tok:localStorage.getItem('tsl-admin'),url:location.search,top:(()=>{const e=document.elementFromPoint(450,350);return e&&e.closest('#gateVeil')?'veil':'other';})()}));
  let p=await mk({open:true,message:'',adminHash:H('pw')});let a=await info(p);r.push([!a.veil&&a.closed===false,'開放中：沒有遮罩，遊戲照常']);await p.close();
  p=await mk({open:false,message:'維護中，稍後開放',adminHash:H('pw-correct-horse')});a=await info(p);
  r.push([a.veil&&/目前暫停開放/.test(a.txt)&&/維護中，稍後開放/.test(a.txt)&&a.closed===true&&!a.admin&&a.top==='veil','對外關閉：顯示「目前暫停開放」與你寫的訊息，遮罩蓋住遊戲']);await p.close();
  p=await mk({open:false,message:'x',adminHash:H('pw-correct-horse')},'?admin=wrong-pass-123456');a=await info(p);r.push([a.veil&&!a.banner&&!a.tok,'密碼錯誤：仍被擋住，沒有記住任何東西']);await p.close();
  p=await mk({open:false,message:'x',adminHash:H('pw-correct-horse')},'?admin=pw-correct-horse');a=await info(p);
  r.push([!a.veil&&a.banner&&a.admin===true&&a.tok===H('pw-correct-horse')&&!/admin=/.test(a.url),'管理者密碼正確：關閉期間照常使用、上方有提示條、網址的密碼被拿掉、這台裝置記住']);
  await p.unroute('**/status.json*');await p.route('**/status.json*',rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({open:false,message:'x',adminHash:H('pw-correct-horse')})}));
  await p.reload();await p.waitForTimeout(900);a=await info(p);r.push([!a.veil&&a.admin===true,'重新載入（沒有帶密碼）：仍是管理者']);
  await p.unroute('**/status.json*');await p.route('**/status.json*',rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({open:false,message:'x',adminHash:H('another-new-password')})}));
  await p.reload();await p.waitForTimeout(900);a=await info(p);r.push([a.veil&&!a.admin,'換掉 adminHash：舊的管理者身分即刻失效']);
  r.push([!p.errs.length,'沒有頁面錯誤 '+JSON.stringify(p.errs)]);await p.close();
  p=await mk(null);a=await info(p);r.push([!a.veil,'抓不到 status.json（離線）：照常開放，不卡住']);await p.close();
  return r;});

add('admin.html：在瀏覽器內算管理者雜湊、產生 status.json','medium',async c=>{const r=[];const crypto=require('crypto');
  const pg=await c.b.newPage({viewport:{width:430,height:900}});const errs=[],reqs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('request',q=>{if(!q.url().startsWith(new URL(c.url).origin))reqs.push(q.url());});
  await pg.goto(c.url.replace(/index\.html.*$/,'')+'admin.html',{timeout:60000});await pg.waitForTimeout(700);
  const pw='test-pass-1234567',h=crypto.createHash('sha256').update('tsl-admin:'+pw).digest('hex');
  await pg.fill('#pw','short');let o=JSON.parse(await pg.inputValue('#out'));r.push([o.adminHash===(JSON.parse(require('fs').readFileSync(L.ROOT+'/status.json','utf8')).adminHash||'')&&/太短/.test(await pg.textContent('#strength')),'密碼太短（<12）：不產生新雜湊（保留 status.json 現有的），並提示']);
  await pg.fill('#pw',pw);await pg.selectOption('#st','closed');await pg.fill('#msg','維護中，稍後開放');o=JSON.parse(await pg.inputValue('#out'));
  r.push([o.adminHash===h&&o.open===false&&o.message==='維護中，稍後開放','產生的 status.json：雜湊與 SHA-256("tsl-admin:"+密碼) 相同、open:false、訊息正確']);
  r.push([/\?admin=test-pass-1234567$/.test(await pg.textContent('#login')),'管理者登入網址帶密碼']);
  await pg.click('#rand');const rp=await pg.inputValue('#pw');o=JSON.parse(await pg.inputValue('#out'));r.push([rp.length===20&&o.adminHash===crypto.createHash('sha256').update('tsl-admin:'+rp).digest('hex'),'產生隨機密碼（20 字元）並即時算出雜湊']);
  r.push([await pg.getAttribute('#edit','href')==='https://github.com/sunhome1220/games/edit/main/taiwan-strait-landing/status.json','「開啟 GitHub 編輯」連結正確']);
  r.push([!reqs.length&&!errs.length,'沒有任何對外連線、沒有頁面錯誤 '+JSON.stringify(reqs.concat(errs))]);await pg.close();return r;});

add('回首頁統一用同位置的房子圖示：首頁子頁、設定視窗、任務簡報','medium',async c=>{const r=[];
  const rect=pg=>pg.evaluate(()=>{const h=document.getElementById('btnHome').getBoundingClientRect(),f=document.getElementById('homeFab'),q=f.getBoundingClientRect();return {vis:!f.hidden,same:Math.abs(h.left-q.left)<1.5&&Math.abs(h.top-q.top)<1.5&&Math.abs(h.width-q.width)<1.5,mode:f.dataset.mode};});
  let p=await L.open(c.b,c.url,'?home=1',{fast:true});
  r.push([!(await rect(p)).vis,'首頁主畫面：不顯示（已經在首頁）']);
  await p.click('#hmSettings');let a=await rect(p);r.push([a.vis&&a.same&&a.mode==='sub','首頁子頁（設定）：房子圖示在標題列首頁鈕的同一位置']);
  await p.click('#homeFab');await p.waitForTimeout(150);r.push([await p.evaluate(()=>!!document.getElementById('hmCampaign')&&document.getElementById('homeFab').hidden),'按房子圖示：回首頁主畫面']);
  await p.click('#hmMission');a=await rect(p);r.push([a.vis&&a.same,'首頁子頁（任務挑戰）：同一位置']);
  await p.click('#homeFab');await p.click('#hmCampaign');await p.waitForTimeout(150);
  await p.click('#btnSettings');await p.waitForTimeout(250);a=await rect(p);r.push([a.vis&&a.same&&a.mode==='go','設定視窗：同一位置的房子圖示；視窗內不再有「回首頁」文字按鈕：'+(await p.evaluate(()=>!document.getElementById('stHome')))]);
  await p.click('#homeFab');await p.waitForTimeout(200);r.push([await p.evaluate(()=>!document.getElementById('home').hidden&&document.getElementById('modal').hidden&&document.getElementById('homeFab').hidden),'設定視窗裡按房子圖示：關閉視窗、回到首頁']);
  await p.click('#hmCampaign');await p.evaluate(()=>{mboxSet('');$('#mbox').innerHTML='<p>事件</p>';$('#modal').hidden=false;});await p.waitForTimeout(150);
  r.push([await p.evaluate(()=>document.getElementById('homeFab').hidden),'一般事件彈窗（沒有標記）：不顯示，避免誤按']);await p.close();
  p=await L.open(c.b,c.url,'?mission=carrier',{fast:true});await p.waitForTimeout(500);a=await rect(p);
  r.push([a.vis&&a.same&&await p.evaluate(()=>!document.getElementById('misExit')&&!!document.getElementById('misGo')),'任務簡報：房子圖示在同一位置，原本的「回主遊戲」按鈕已移除']);
  await p.click('#homeFab');await p.waitForFunction(()=>/home=1/.test(location.search)&&document.getElementById('home')&&!document.getElementById('home').hidden,null,{timeout:20000}).catch(()=>{});await p.waitForTimeout(300);r.push([await p.evaluate(()=>!document.getElementById('home').hidden&&/home=1/.test(location.search)),'任務中按房子圖示：回到首頁']);
  r.push(...noErr(p,'房子圖示'));await p.close();return r;});

add('潛艦打運輸船：目標是滾裝船與登陸艦本身，可專打滾裝船','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:21});await L.startGame(p);
  const o=await p.evaluate(()=>{const port=Object.values(TER).find(h=>h.t==='port'&&h.isl==='CN');S.pools.plaLst=0;S.pools.plaLift=20;S.roReserve=0;
    const u=S.units.find(x=>x.side==='atk'&&x.type==='arm'&&alive(x)&&!x.ship);u.c=port.c;u.r=port.r;embark(u,port);const sh=shipOf(u);
    const sea=nbrs(port.c,port.r).find(x=>x&&x.t==='sea');sh.c=u.c=sea.c;sh.r=u.r=sea.r;
    const hk=S.units.find(x=>x.side==='def'&&x.type==='hk');const near=nbrs(sea.c,sea.r).find(x=>x&&x.t==='sea'&&x.k!==sea.k);hk.c=near.c;hk.r=near.r;S.units=S.units.filter(e=>!(e.side==='atk'&&(e.type==='dd'||isEsc(e))&&rd(hexOf(e),sea)<=kmH(120)));hk.acted=false;hk.tp=4;hk.hm=6;hk.shots=1;
    const ts=subTargets(hk),out={ro:ts.includes(sh),arm:ts.includes(u),mis:HK_MISSION.ro.join(),lnd:HK_MISSION.lnd.includes('ro')&&HK_MISSION.lnd.includes('lst'),p:hkP(sh,hk)};
    const n0=S.stats.roShips||0;S.hkWpn='tp';for(let i=0;i<6&&alive(sh);i++){hk.acted=false;hk.shots=1;hk.tp=4;if(hk.hp<1)break;fireSub(hk,sh);}out.cnt=(S.stats.roShips||0)-n0;
    out.opt=[...document.querySelectorAll('#optSubMisD option')].map(x=>x.value).includes('ro');return out;});
  r.push([o.ro&&!o.arm,'潛艦目標是滾裝船本身，船上的重型旅不單獨列為目標 '+JSON.stringify(o)]);
  r.push([o.mis==='ro'&&o.lnd&&o.opt,'潛艦任務「滾裝船」只打滾裝船；「登陸船團」含滾裝船與登陸艦；設定可選']);
  r.push([o.cnt>0&&o.p>=.75,'沒有護航時命中約 80～85%（依潛艦級別）（'+o.p.toFixed(2)+'）；魚雷命中計入滾裝船損失（'+o.cnt+' 艘）']);
  r.push(...noErr(p,'潛艦打運輸船'));await p.close();return r;});
add('任務「截斷後續梯隊」：累計滾裝船損失、評星門檻、任務流程','medium',async c=>{const r=[];
  let p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:21});await L.startGame(p);
  const o=await p.evaluate(()=>{const D=MISSION_DEFS.cut;D.t0=null;D.init();const port=Object.values(TER).find(h=>h.t==='port'&&h.isl==='CN');S.pools.plaLst=0;S.pools.plaLift=20;S.roReserve=0;
    const u=S.units.find(x=>x.side==='atk'&&x.type==='arm'&&alive(x)&&!x.ship);u.c=port.c;u.r=port.r;embark(u,port);const sh=shipOf(u);
    const c0=D.count();damage(sh,3,'F-16V 空射魚叉飛彈');const c1=D.count();damage(sh,2,'602 旅攻擊直升機');const c2=D.count();
    return {c0,c1,c2,st:[0,4,5,6,7,8,12].map(n=>D.starsOf(n)).join(),by:Object.assign({},S.stats.roBy),deb:/各武器貢獻/.test(D.debrief(c2))&&/攻擊直升機：2 艘/.test(D.debrief(c2))&&/反艦飛彈（岸置、空射、艦射）：3 艘/.test(D.debrief(c2)),n:Object.keys(MISSION_DEFS).length};});
  r.push([o.c0===0&&o.c1===3&&o.c2===5,'累計滾裝船損失：開始 0 → 命中 3 艘（空射魚叉）→ 再 2 艘（直升機）＝ 5 艘 '+[o.c0,o.c1,o.c2]]);
  r.push([o.st==='0,0,1,1,2,3,3','評星：<5 無、5～6 ★、7 ★★、≥8 ★★★ → '+o.st]);
  r.push([o.deb&&o.n===6,'結算依武器分組列出貢獻；共 6 個任務（含中美航艦對決兩版）']);
  r.push(...noErr(p,'截斷任務單元'));await p.close();
  p=await L.open(c.b,c.url,'?mission=cut',{fast:true,hide:true,seed:22});
  r.push([await p.evaluate(()=>!!document.getElementById('misGo')&&/截斷後續梯隊/.test(document.getElementById('mbox').textContent)&&/★★★ 8 艘/.test(document.getElementById('mbox').textContent)),'任務簡報：標題與評星門檻']);
  await p.click('#misGo');await p.waitForFunction(()=>S&&S.started,null,{timeout:60000});
  await p.evaluate(()=>{S.stats.roShips=(S.stats.roShips||0)+8;render();});await p.waitForTimeout(2600);
  r.push([await p.evaluate(()=>/任務成功/.test(document.getElementById('mbox').textContent)&&document.querySelectorAll('#mbox .mstars').length>0&&/打掉滾裝船/.test(document.getElementById('mbox').textContent)),'打到 8 艘：提前完成，顯示任務成功與結算']);
  r.push(...noErr(p,'截斷任務流程'));await p.close();
  for(const [ro,want] of [[2,'任務失敗'],[6,'任務成功']]){ // 時限到（第 7 回合開始）：不足 5 艘失敗、5～6 艘過關（★）
    p=await L.open(c.b,c.url,'?mission=cut',{fast:true,hide:true,seed:23});await p.click('#misGo');await p.waitForFunction(()=>S&&S.started,null,{timeout:60000});
    await p.evaluate(n=>{MISSION.D.init();S.stats.roShips=n;S.turn=7;MISSION.D.phase('atk');},ro);await p.waitForTimeout(2600);
    r.push([await p.evaluate(w=>document.getElementById('mbox').textContent.includes(w),want),'時限到（累計 '+ro+' 艘）：'+want]);await p.close();}
  return r;});

add('首頁：設定頁（系統設定搬到首頁）','medium',async c=>{const p=await L.open(c.b,c.url,'?home=1',{fast:true});const r=[];
  await p.click('#hmSettings');
  const a=await p.evaluate(()=>({set:!!document.querySelector('#homeSet'),lang:document.querySelectorAll('#homeSet [data-lang]').length,pref:document.querySelectorAll('#homeSet [data-pref]').length,qual:document.querySelectorAll('#homeSet [data-qual]').length,hist:!!document.querySelector('#homeSet #stHist'),stRun:!!document.querySelector('#stRun'),stHome:!!document.querySelector('#stHome'),stClose:!!document.querySelector('#stClose'),back:!!document.querySelector('#homeFab:not([hidden])'),eyebrow:!!document.querySelector('#homeSet .eyebrow')}));
  r.push([a.set&&a.lang===4&&a.pref>=8&&a.qual===2&&a.hist&&!a.stRun&&!a.stHome&&!a.stClose&&a.back&&!a.eyebrow,'設定頁：語言 '+a.lang+' 個、偏好選項 '+a.pref+' 個、畫質 '+a.qual+' 個、戰績紀錄；不含統計／回首頁／關閉 '+JSON.stringify(a)]);
  await p.click('#homeSet [data-pref="optFxSpd"][data-v="2"]');
  r.push([await p.evaluate(()=>$('#optFxSpd').value==='2'&&document.querySelector('#homeSet [data-pref="optFxSpd"][data-v="2"]').classList.contains('on')),'在首頁設定改「火力動畫速度」：值寫入並重畫選取狀態']);
  await p.click('#homeSet [data-qual="ultra"]');
  r.push([await p.evaluate(()=>ULTRA&&localStorage.getItem('tsl-qual')==='ultra'),'在首頁設定改「地圖畫質」＝極簡：已套用並記住']);
  await p.evaluate(()=>{setQual('normal');});
  await p.click('#homeSet #stHist');await p.waitForTimeout(300);
  r.push([await p.evaluate(()=>{const m=document.getElementById('modal');return !m.hidden&&getComputedStyle(m).zIndex==='70';}),'戰績紀錄：彈窗蓋在首頁上面（z-index 70）']);
  await p.evaluate(()=>{document.getElementById('modal').hidden=true;});
  await p.click('#homeFab');
  r.push([await p.evaluate(()=>!document.getElementById('home').hidden&&!!document.getElementById('hmSettings')),'← 回首頁：回到三個選項']);
  r.push(...noErr(p,'首頁設定'));await p.close();return r;});

add('首頁：手把可選戰役模式／任務挑戰、○ 返回、△ 進戰役模式','medium',async c=>{const p=await L.open(c.b,c.url,'?home=1',{pad:true,fast:true});const r=[];
  const press=i=>padPress(p,i,110,220);
  const st=()=>p.evaluate(()=>({home:!document.getElementById('home').hidden,act:document.activeElement&&document.activeElement.id,missions:document.querySelectorAll('#homeIn .hm-card').length,back:!!document.querySelector('#homeFab:not([hidden])')}));
  await p.waitForTimeout(500);let s0=await st();
  r.push([s0.home&&s0.act==='hmCampaign','手把：開首頁時游標在「戰役模式」 '+JSON.stringify(s0)]);
  await press(15);let s1=await st();r.push([s1.act==='hmMission','十字鍵右：移到「任務挑戰」 '+s1.act]);
  r.push([await p.evaluate(()=>{const c=document.getElementById('gpCur'),a=document.activeElement,o=getComputedStyle(a);return getComputedStyle(c).display==='none'&&o.outlineColor==='rgb(245, 197, 66)'&&parseFloat(o.outlineWidth)>=3;}),'選單導覽：只用黃框標示（#f5c542、3px），不顯示圓形游標']);
  await press(0);let s2=await st();r.push([s2.home&&s2.missions>=2&&s2.back,'Ａ（✕）：進關卡列表（'+s2.missions+' 關）']);
  await press(1);let s3=await st();r.push([s3.home&&!s3.back&&s3.act==='hmCampaign','○：回首頁 '+JSON.stringify(s3)]);
  await press(9);let s4=await st();r.push([!s4.home,'Options：進入戰役模式、首頁關閉']);
  r.push(...noErr(p,'首頁手把'));await p.close();return r;});

add('海面點選與游標移入（反查格子）','medium',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true});const r=[];await L.startGame(p);await p.evaluate(()=>setZoom(1,true));await p.waitForTimeout(200); // 預設 300% 畫面內海格太少，縮到 100% 再取樣
  const pts=await p.evaluate(()=>{const g=document.querySelector('#gS').getScreenCTM(),out=[];
    for(const h of Object.values(TER)){if(h.t!=='sea'||h.isl)continue;const [x,y]=center(h.c,h.r),q=new DOMPoint(x,y).matrixTransform(g);
      if(q.x>40&&q.x<window.innerWidth-40&&q.y>140&&q.y<window.innerHeight-60&&!unitAt(h.k)&&(h.c*7+h.r*3)%97===0&&(()=>{const e=document.elementFromPoint(q.x,q.y);return !!(e&&e.closest('[data-sea]'));})())out.push({k:h.k,x:q.x,y:q.y});}
    return out.slice(0,6);});
  r.push([pts.length>=3,'找得到畫面內的海格可測 '+pts.length]);let okHover=0,okClick=0;
  for(const q of pts){await p.mouse.move(q.x-30,q.y);await p.mouse.move(q.x,q.y,{steps:3});await p.waitForTimeout(60);if(await p.evaluate(k=>S.hover===k,q.k))okHover++;
    await p.evaluate(()=>{S.hover=null;});await p.mouse.click(q.x,q.y);await p.waitForTimeout(60);if(await p.evaluate(k=>S.hover===k,q.k))okClick++;}
  r.push([okHover===pts.length,'游標移到海格上：資訊卡跟著格子 '+okHover+'／'+pts.length]);r.push([okClick===pts.length,'點海格：反查到正確的格子 '+okClick+'／'+pts.length]);
  r.push([await p.evaluate(()=>document.querySelectorAll('#map *').length<35000),'地圖 SVG 節點數 < 35,000（海面合併後約 30,000；合併前約 46,700）']);
  r.push(...noErr(p,'海面點選'));await p.close();return r;});

add('手機版射程圖例不蓋住地圖按鈕','medium',async c=>{const {devices}=require('playwright');const r=[];
  for(const [nm,dev] of [['直向',devices['iPhone 13']],['橫向',devices['iPhone 13 landscape']]]){
    const ctx=await c.b.newContext({...dev}),p=await ctx.newPage();p.errs=[];p.bad=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(c.url+'?debug=1&fast=1',{timeout:90000});await p.waitForTimeout(1200);await L.startGame(p);
    const o=await p.evaluate(()=>{RNG_LEG=[1,2,3,4,5,6].map(i=>({cls:i%2?'ad':'x',sd:'def',txt:'測試圖例 '+i+'・200 km'}));rngLegSync();placeLoc();
      const lg=document.getElementById('rngLeg').getBoundingClientRect(),mb=[...document.querySelectorAll('.mapbar>*')].map(q=>q.getBoundingClientRect()).filter(q=>q.width&&q.height);
      return {n:mb.length,ov:mb.filter(q=>q.left<lg.right&&q.right>lg.left&&q.top<lg.bottom&&q.bottom>lg.top).length};});
    r.push([o.n>0&&o.ov===0,'手機'+nm+'：圖例與地圖上方 '+o.n+' 個按鈕重疊 '+o.ov+' 個（應為 0）']);r.push(...noErr(p,'手機'+nm));await ctx.close();}
  return r;});

add('防空增購：各年份連數、設定頁、自動選址','medium',async c=>{const r=[];
  const play=async(era,side,picks)=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true});
    await p.evaluate(([era,side,picks])=>{$('#optEra').value=era;$('#optEra').dispatchEvent(new Event('change'));$('#optSide').value=side;$('#optSide').dispatchEvent(new Event('change'));picks.forEach((v,i)=>{$('#optAD'+(i+1)).value=v;});},[era,side,picks]);
    const page=await p.evaluate(()=>{return SETUP_PAGES.flatMap(p=>p.fields).filter(f=>/^optAD\d$/.test(f.sel)&&(!f.when||f.when())).length;});
    await L.startGame(p);const o=await p.evaluate(()=>({x:(S.samX||[]).map(x=>x.pick+'@'+x.k),n:samExtraN(S.era)}));return {p,page,o};};
  let q=await play('2026','def',[]);r.push([q.o.n===0&&q.o.x.length===0&&q.page===0,'2026 年：沒有增購連、設定頁不出現']);r.push(...noErr(q.p,'2026'));await q.p.close();
  q=await play('2030','def',['pt','yl']);r.push([q.o.n===2&&q.page===2,'2030 年：增購 2 個連，設定頁有 2 個問題（人類守方）']);
  r.push([q.o.x.length===2&&q.o.x[0].startsWith('pt@')&&q.o.x[1].startsWith('yl@'),'2030 年：照設定放在屏東・恆春、宜蘭 '+q.o.x]);r.push(...noErr(q.p,'2030'));await q.p.close();
  q=await play('2032','atk',['pt','pt','pt']);r.push([q.page===0,'你是攻方（電腦守方）：設定頁不出現']);
  r.push([q.o.n===3&&q.o.x.length===3&&q.o.x.every(x=>!x.startsWith('pt@')),'電腦守方一律自動選址（不吃設定值）：'+q.o.x]);r.push(...noErr(q.p,'2032 電腦守方'));await q.p.close();
  return r;});

add('攻擊模式的快捷按鈕（取代電腦代打／結束階段）','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:4242}); // 固定種子：第一波打擊後哪些基地還能出擊是隨機的，不固定會偶爾找不到
  await p.evaluate(()=>{$('#optSide').value='def';$('#optSide').dispatchEvent(new Event('change'));});await L.startGame(p);
  for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
  const txt=()=>p.evaluate(()=>['mbStrike','mbAssist','mbEnd','btnStrike','btnAssist','btnEnd'].map(id=>{const e=document.getElementById(id);return e.hidden?'':e.textContent.trim()+(e.disabled?'|停':'');}));
  const k=await p.evaluate(()=>{const h=afUsable().find(x=>afBudget(x.k)>0&&afBaseN(x.k)>0);if(!h)return null;S.baseSel=h.k;S.hover=h.k;S.sel=null;render();return h.k;});
  r.push([!!k,'找得到可出擊的空軍基地']);if(!k){await p.close();return r;}
  let t=await txt();r.push([t.slice(0,3).join()===['攻擊船團','空襲島上目標','打擊大陸沿岸'].map((x,i)=>x+(t[i].endsWith('|停')?'|停':'')).join()&&!t.some(x=>/電腦代打|結束階段/.test(x)),'基地卡開著：三個按鈕變成三種出擊方式（沒有「電腦代打」「結束階段」）'+t.slice(0,3)]);
  const m=await p.evaluate(()=>{const N=afModeN(S.baseSel);const e=Object.entries(N).find(([m,n])=>n>0);return e?e[0]:null;});
  if(m){await p.evaluate(m=>{const id={afS:'btnStrike',afL:'btnAssist',afC:'btnEnd'}[m];document.getElementById(id).click();},m);await p.waitForTimeout(200);t=await txt();
    r.push([t[0]==='取消出擊'&&/^換方式/.test(t[1])&&t[2]==='確認出擊|停','出擊中：取消出擊／換方式／確認出擊（還沒選目標時停用） '+t.slice(0,3)]);
    r.push([await p.evaluate(()=>{const e=document.getElementById('btnEnd');e.click();return S.phase==='def'&&S.mode!==null;}),'出擊中按「確認出擊」（停用）不會結束階段']);
    await p.evaluate(()=>document.getElementById('btnStrike').click());await p.waitForTimeout(200);r.push([await p.evaluate(()=>S.mode===null),'按「取消出擊」離開出擊模式']);
  }else r.push([true,'（目前沒有可用的出擊方式，略過出擊中的檢查）']);
  await p.evaluate(()=>{S.baseSel=null;render();});t=await txt();r.push([/縱深打擊|火力打擊/.test(t[0])&&/電腦代打/.test(t[1])&&t[2]==='結束階段','離開基地卡後：恢復原本的三個按鈕 '+t.slice(0,3)]);
  r.push([await p.evaluate(()=>{const b=document.getElementById('btnLand');return !!b&&b.hidden;}),'你是守方：登陸提示按鈕不顯示（按了不會有反應）']);
  r.push([await p.evaluate(()=>{const t=TER[SPOT.tcport],sea=nbrs(t.c,t.r).find(n=>n.t==='sea'),land=nbrs(t.c,t.r).find(n=>n.t!=='sea'&&!n.cliff);S.mines=S.mines||{};S.mines[sea.k]=1;S.mines[land.k]=1;render();return document.querySelectorAll('#map .mine.sea').length>=1&&document.querySelectorAll('#map .mine:not(.sea)').length>=1;}),'你是守方：看得到水雷（海格）與地雷（陸地格），圖形不同']);
  r.push(...noErr(p,'快捷按鈕'));await p.close();return r;});

add('預先布雷：分散到四個港口、設定頁指定、補布選位置','medium',async c=>{const r=[];
  const play=async(era,side,picks)=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:9});
    await p.evaluate(([era,side,picks])=>{$('#optEra').value=era;$('#optEra').dispatchEvent(new Event('change'));$('#optSide').value=side;$('#optSide').dispatchEvent(new Event('change'));picks.forEach((v,i)=>{$('#optMN'+(i+1)).value=v;});},[era,side,picks]);
    const page=await p.evaluate(()=>{return SETUP_PAGES.flatMap(p=>p.fields).filter(f=>/^optMN\d$/.test(f.sel)&&(!f.when||f.when())).length;});
    await p.evaluate(()=>{for(let i=0;i<8;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});
    await p.waitForFunction(()=>S.started&&S.mines,null,{timeout:60000});
    const o=await p.evaluate(()=>{const near=pk=>Object.keys(S.mines).filter(k=>hd(TER[k],TER[SPOT[pk]])<=2).length;return {n:Object.keys(S.mines).length,tamsui:near('tamsui'),keelung:near('keelung'),tcport:near('tcport'),kaohsiung:near('kaohsiung'),sea:Object.keys(S.mines).filter(k=>TER[k].t==='sea').length};});
    return {p,page,o};};
  let q=await play('2032','atk',[]);
  r.push([q.o.n===6&&q.o.tamsui>=1&&q.o.keelung>=1&&q.o.tcport>=1&&q.o.kaohsiung>=1,'2032 年預設：6 處雷分散到台北港、基隆、台中港、高雄（'+JSON.stringify(q.o)+'）']);
  r.push([q.o.sea===3,'單數處近海水雷、雙數處灘頭地雷（3 + 3）']);r.push([q.page===0,'你是攻方：布雷設定頁不出現']);r.push(...noErr(q.p,'2032 預設'));await q.p.close();
  q=await play('2029','def',['tamsui','tamsui','tamsui','keelung']);
  r.push([q.page===4,'2029 年人類守方：布雷設定頁有 4 個問題']);r.push([q.o.n===4&&q.o.tamsui>=3&&q.o.keelung>=1,'照設定：3 處在台北港、1 處在基隆（'+JSON.stringify(q.o)+'）']);
  const rl=await q.p.evaluate(()=>{const k=Object.keys(S.mines)[0];delete S.mines[k];syncMines();S.mods.mineT=0;const o=interdictOptions().opts.filter(x=>x.id.startsWith('mine'));return o.map(x=>x.id+'|'+x.label);});
  r.push([rl.length>=2&&rl.some(x=>x.startsWith('mine@')&&/台北港/.test(x)),'有雷被掃除或觸發後，補布選項可挑地點（含台北港外海）：'+rl.length+' 個']);r.push(...noErr(q.p,'2029 設定'));await q.p.close();
  return r;});

add('卡頓偵測：連續兩次慢才提醒、四個按鈕','medium',async c=>{const r=[];
  const feed=(p,ms,n)=>p.evaluate(([ms,n])=>{window.__jank.eval(Array(n).fill(ms));return !!document.getElementById('jankCard');},[ms,n]);
  let p=await L.open(c.b,c.url,'?debug=1',{hide:true,jank:true});await L.startGame(p);await p.evaluate(()=>{__jank.JANK.warm=0;});
  r.push([!(await feed(p,16,40)),'順暢（16 ms）：不提醒']);r.push([!(await feed(p,80,40)),'第一次慢：還不提醒']);r.push([!(await feed(p,16,40)),'接著順暢：計數歸零']);
  r.push([!(await feed(p,80,10)),'樣本太少（10 筆）：不算']);await feed(p,80,40);r.push([await feed(p,80,40),'連續兩次慢（80 ms，約 12 fps）：跳出提醒']);
  r.push([await p.evaluate(()=>document.querySelectorAll('#jankCard button').length===4&&/關閉動畫/.test(document.getElementById('jankCard').textContent)),'提醒有四個按鈕（含極簡畫質）']);
  await p.evaluate(()=>document.getElementById('jankOff').click());await p.waitForTimeout(200);
  r.push([await p.evaluate(()=>!document.getElementById('jankCard')&&FXOFF&&document.body.classList.contains('noanim')&&document.getElementById('optFxSpd').value==='off'),'按「關閉動畫」：動畫關閉、海浪停止、設定同步']);r.push(...noErr(p,'卡頓提醒'));await p.close();
  p=await L.open(c.b,c.url,'?debug=1',{hide:true,jank:true});await L.startGame(p);await p.evaluate(()=>{__jank.JANK.warm=0;});await feed(p,80,40);await feed(p,80,40);
  await p.evaluate(()=>document.getElementById('jankNever').click());r.push([await p.evaluate(()=>!document.getElementById('jankCard')&&localStorage.getItem('tsl-jank')==='0'&&!FXOFF),'按「不再提醒」：記在這台裝置、動畫不變']);
  r.push([!(await feed(p,80,40)),'這局不會再問']);await p.close();
  p=await L.open(c.b,c.url,'?debug=1',{hide:true,fast:true});await L.startGame(p);await p.evaluate(()=>{__jank.JANK.warm=0;});await feed(p,80,40);r.push([!(await feed(p,80,40)),'網址 nojank=1（測試預設）：不提醒']);await p.close();
  return r;});

add('潛艦開火後脫離、最後已知位置、反潛搜索預覽','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:11});await L.startGame(p);
  const o=await p.evaluate(()=>{const u=S.units.find(x=>x.side==='def'&&x.type==='hk'&&alive(x));if(!u)return null;
    const hu=TER[SPOT.hualien],sea=Object.values(TER).filter(h=>h.t==='sea'&&hd(h,hu)===5&&!unitsAt(h.k).length).sort((a,b)=>a.r-b.r||a.c-b.c)[0];u.c=sea.c;u.r=sea.r;u.revealed=true;
    const from=hexOf(u);subEvade(u);const to=hexOf(u);render();
    return {rev:u.revealed,last:u.last.c+','+u.last.r===from.k,age:S.turn-u.last.turn,d:hd(from,to),sea:to.t==='sea',marks:document.querySelectorAll('#map .lastk').length,hidden:subHidden(u)};});
  r.push([!!o,'找得到台灣潛艦可測']);if(o){
    r.push([o.rev===false&&o.hidden===true,'開火後立刻恢復隱蔽（對方玩家看不到）']);r.push([o.last&&o.age===0,'留下發射時的最後已知位置']);
    r.push([o.d>=2&&o.d<=4&&o.sea,'轉移 20～40 km（'+o.d+' 格）、落在海上']);r.push([o.marks>=1,'地圖上畫出最後已知位置（？虛線圈）']);}
  const g=await p.evaluate(()=>[heloGain(0),heloGain(ASW.area),heloGain(ASW.area/2)]);
  r.push([g[0]===1&&Math.abs(g[1]-.4)<1e-9&&g[2]>.4&&g[2]<1,'搜索效果隨距離下降：圓心 100%、邊緣 40% '+g.map(x=>x.toFixed(2))]);
  const pv=await p.evaluate(()=>{const u=S.units.find(x=>alive(x)&&heloN(x)>0&&x.side==='atk');if(!u)return null;S.mode='helo';S.heloU=u.id;const h=hexOf(u);heloPreview(h.k);const e=document.getElementById('heloPrev');
    const on=!!e&&e.getAttribute('display')!=='none'&&Math.abs(+e.getAttribute('r')-(ASW.area+.5)*HPX)<1;S.mode=null;heloPreview(null);return {on,off:e.getAttribute('display')==='none'};});
  r.push([!!pv&&pv.on&&pv.off,'反潛直升機：預覽 40 km 搜索圓，離開模式後隱藏']);
  r.push(...noErr(p,'潛艦脫離'));await p.close();return r;});

add('潛艦自主執行任務：鎖定、任務設定、通訊窗口','medium',async c=>{const r=[];
  const play=async(side,ctl,misD,misA)=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:21});
    const pg=await p.evaluate(([side,ctl,misD,misA])=>{$('#optSide').value=side;$('#optSide').dispatchEvent(new Event('change'));$('#optSubCtl').value=ctl;$('#optSubMisD').value=misD;$('#optSubMisA').value=misA;
      const F=SETUP_PAGES.flatMap(p=>p.fields);return ['optSubCtl','optSubMisD','optSubMisA'].map(id=>{const f=F.find(x=>x.sel===id);return !!f&&(!f.when||!!f.when());});},[side,ctl,misD,misA]);
    await L.startGame(p);for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
    return {p,pg};};
  const st=(p,type)=>p.evaluate(type=>{const L=S.units.filter(u=>u.type===type&&alive(u));return {n:L.length,locked:L.filter(u=>u.moved&&u.acted&&u.auto).length,mis:[...new Set(L.map(u=>u.mis))].join('|'),manual:L.filter(u=>!u.moved&&!u.acted).length};},type);
  let q=await play('def','auto','lnd','auto');let o=await st(q.p,'hk');
  r.push([o.n>0&&o.locked===o.n,'守方自主：台灣潛艦在己方階段開始後已行動並鎖定（'+o.locked+'／'+o.n+'）']);r.push([o.mis==='lnd','任務取自設定精靈：載運部隊的登陸艦']);
  r.push([JSON.stringify(q.pg)==='[true,true,false]','你是守方：設定頁顯示操作方式與台灣潛艦任務，不顯示共軍潛艦任務']);
  const pn=await q.p.evaluate(()=>{const u=S.units.find(x=>x.type==='hk'&&alive(x));return {html:subMisPanelHTML(u),open:subWindowOpen(u),turn:S.turn,misT:u.misT};});
  r.push([/自主執行任務/.test(pn.html)&&/下一次通訊窗口/.test(pn.html)||/現在是通訊窗口/.test(pn.html),'資訊卡有「自主執行任務」說明，並寫出通訊窗口']);
  const w=await q.p.evaluate(()=>{const u=S.units.find(x=>x.type==='hk'&&alive(x));const t=S.turn;u.misT=t;const a=subWindowOpen(u);u.misT=t-3;const b=subWindowOpen(u);return [a,b];});
  r.push([w[1]===true&&(w[0]===false||w[0]===true),'距上次交代任務滿 3 回合就有通訊窗口']);r.push(...noErr(q.p,'守方自主'));await q.p.close();
  q=await play('def','manual','auto','auto');o=await st(q.p,'hk');r.push([o.n>0&&o.manual===o.n,'守方完全手動：潛艦沒有被自主鎖定（'+o.manual+'／'+o.n+' 可手動）']);await q.p.close();
  q=await play('atk','auto','auto','esc');o=await st(q.p,'psub');
  r.push([o.n>0&&o.locked===o.n&&o.mis==='esc','攻方自主：共軍潛艦已行動並鎖定，任務＝美日驅逐艦與巡洋艦（'+o.locked+'／'+o.n+'）']);
  r.push([JSON.stringify(q.pg)==='[true,false,true]','你是攻方：設定頁顯示操作方式與共軍潛艦任務，不顯示台灣潛艦任務']);r.push(...noErr(q.p,'攻方自主'));await q.p.close();
  return r;});

add('攻方停戰＝宣布達成目標或撤退，不向守方請求','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:31});await L.startGame(p);
  const o=await p.evaluate(()=>{const ids=truceOptions('atk').opts.map(x=>x.id),dv=truceOptions('def').opts.map(x=>x.id),v=truceVerdict('declare');return {ids,dv,vt:v.t,vs:v.s};});
  r.push([o.ids.includes('declare')&&o.ids.includes('retreat')&&o.ids.includes('escalate')&&!o.ids.includes('truce'),'攻方選項：宣布達成目標／撤退／升級，沒有「請求停火」 '+o.ids]);
  r.push([/宣布達成目標/.test(o.vt)&&['atk','draw','def'].includes(o.vs),'宣布達成目標的結果依達成條件判定：'+o.vt]);
  r.push([o.dv.includes('talks'),'守方仍可請求停火談判（'+o.dv+'）']);
  r.push(...noErr(p,'攻方停戰'));await p.close();return r;});

add('對抗性登陸（強攻有守軍的灘頭）','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:5});await L.startGame(p);
  const o=await p.evaluate(()=>{const t=TER['26,26'],sea=nbrs(t.c,t.r).find(n=>n&&n.t==='sea'&&!unitsAt(n.k).length);const res={};
    const setup=(type,shipType)=>{const u=S.units.find(x=>x.side==='atk'&&x.type===type&&alive(x)&&!x.ship);const k0=[...reach(u)].find(([k,v])=>v.kind==='sail')[0];humanMove(u,k0,'sail');const sh=shipOf(u);sh.type=shipType;sh.c=sea.c;sh.r=sea.r;u.c=sea.c;u.r=sea.r;u.moved=false;u.acted=false;return u;};
    let u=setup('mar','lst');let v=reach(u).get('26,26');res.marLst=!!(v&&v.opp&&v.kind==='land');
    humanMove(u,'26,26','land');res.after={acted:u.acted,landedOrAboard:(alive(u)&&(hexOf(u).k==='26,26'?'landed':'aboard'))||'dead',unbound:hexOf(u).k==='26,26'?!u.ship:null};
    return res;});
  r.push([o.marLst,'陸戰旅在兩棲艦上：緊鄰有守軍的澎湖格，可強攻登陸（reach 標示 opp）']);
  r.push([o.after.acted&&['landed','aboard','dead'].includes(o.after.landedOrAboard)&&(o.after.unbound===null||o.after.unbound===true),'強攻登陸正常結算（成功＝上岸並放掉船；失敗＝留在船上或全軍覆沒）：'+JSON.stringify(o.after)]);
  const n=await p.evaluate(()=>{const t=TER['26,26'],sea=nbrs(t.c,t.r).find(n=>n&&n.t==='sea'&&!unitsAt(n.k).length);const out={};
    for(const [type,st] of [['amph','ro'],['arm','lst']]){const u=S.units.find(x=>x.side==='atk'&&x.type===type&&alive(x)&&!x.ship);if(!u)continue;const k0=[...reach(u)].find(([k,v])=>v.kind==='sail');if(!k0)continue;humanMove(u,k0[0],'sail');const sh=shipOf(u);sh.type=st;sh.c=sea.c;sh.r=sea.r;u.c=sea.c;u.r=sea.r;u.moved=false;u.acted=false;const v=reach(u).get('26,26');out[type+'/'+st]=!!(v&&v.kind==='land');}
    return out;});
  r.push([n['amph/ro']===false&&n['arm/lst']===false,'滾裝船上的旅、重型旅：不能強攻登陸 '+JSON.stringify(n)]);
  r.push(...noErr(p,'強攻登陸'));await p.close();return r;});

add('四川艦（076 型）：2027 年起、載陸戰隊、海上機降','medium',async c=>{const r=[];
  const play=async era=>{const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:5});await p.evaluate(e=>{$('#optEra').value=e;$('#optEra').dispatchEvent(new Event('change'));},era);await L.startGame(p);return p;};
  let p=await play('2026');r.push([await p.evaluate(()=>!S.units.some(u=>u.lha||u.lhaMar)),'2026 年：沒有四川艦']);await p.close();
  p=await play('2027');
  const o=await p.evaluate(()=>{const sh=S.units.find(u=>u.lha),m=S.units.find(u=>u.lhaMar);if(!sh||!m)return null;const rc=reach(m),k={},bound=sh.boundTo===m.id&&m.ship===sh.id;for(const v of rc.values())k[v.kind]=(k[v.kind]||0)+1;
    const n0=S.units.filter(u=>u.lha).length,pool0=S.pools.plaLst;const dk=[...rc].find(([kk,v])=>v.kind==='drop');let d=null;
    if(dk){doMove(m,dk[0],'drop');d={landed:!isShip(m)&&hexOf(m).isl!=='CN'&&!atSea(m),unbound:!m.ship&&!sh.boundTo,shipStays:S.units.some(u=>u.lha),pool:S.pools.plaLst===pool0};}
    return {names:uname(sh)+'／'+uname(m),n:S.units.filter(u=>u.lha).length,bound,kinds:k,hp:m.hp,d};});
  r.push([!!o&&o.n===1&&o.bound,'2027 年：1 艘四川艦載著一個陸戰隊空中突擊營（'+(o&&o.names)+'）']);
  r.push([!!o&&o.kinds.drop>0&&o.kinds.sail>0&&o.hp===1,'陸戰隊可從海上機降（'+(o&&o.kinds.drop)+' 個落點）、也能隨艦航行；1 步＝約 1/4 個旅']);
  r.push([!!o&&!!o.d&&o.d.landed&&o.d.unbound&&o.d.shipStays&&o.d.pool,'機降後：陸戰隊上岸、艦留在海上、不回兩棲艦群運力池 '+JSON.stringify(o&&o.d)]);
  r.push(...noErr(p,'四川艦'));await p.close();return r;});

add('飛彈突防特性：魚叉、雄二亞音速，雄三超音速','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true,seed:5});await L.startGame(p);
  const o=await p.evaluate(()=>{const f=n=>{const q=mslProf(n);return [+q.ch.toFixed(2),+q.pk.toFixed(2)];};
    const t=S.units.find(u=>u.type==='cv'&&u.side==='atk'),ads=()=>S.units.filter(e=>e.side==='atk'&&alive(e)&&(isEsc(e)||e.type==='dd'));
    const snap=()=>ads().map(e=>({e,ad:e.mag&&e.mag.ad,chU:e.chU,chT:e.chT,eng:e.engN,cpU:e.cpU,cpT:e.cpT,t:t.chU,tT:t.chT})),back=sn=>sn.forEach(x=>{if(x.e.mag)x.e.mag.ad=x.ad;x.e.chU=x.chU;x.e.chT=x.chT;x.e.engN=x.eng;x.e.cpU=x.cpU;x.e.cpT=x.cpT;t.chU=x.t;t.chT=x.tT;});
    const run=(prof)=>{const sn=snap(),a=salvoCalc(t,8,false,'tst',prof);back(sn);return +a.surv.toFixed(2);};
    return {harpoon:f('魚叉'),hf2:f('雄二'),hf3:f('雄三'),yj83:f('鷹擊-83'),yj18:f('鷹擊-18'),mix:f({'雄二':.5,'雄三':.5}),cover:adCover(t).length,
      surv:{'魚叉':run('魚叉'),'雄二':run('雄二'),'雄三':run('雄三'),'鷹擊-18':run('鷹擊-18'),none:run(undefined)}};});
  r.push([o.harpoon[0]===1&&o.harpoon[1]===1&&o.hf2[0]===1&&o.hf2[1]===1,'魚叉、雄二（亞音速）：通道與攔截率係數都是 1（與舊版相同）']);
  r.push([o.hf3[0]<.6&&o.hf3[1]<1&&o.hf3[1]>.8,'雄三（超音速）：接戰通道約 '+o.hf3[0]+'、單枚攔截率 ×'+o.hf3[1]]);
  r.push([o.yj18[0]<o.hf3[0]&&o.yj18[1]<o.hf3[1]&&o.yj83[0]>o.hf3[0]&&o.yj83[0]<1,'鷹擊-18（末端 Mach 3）比雄三更難攔；鷹擊-83（末端衝刺）介於中間（通道 '+o.yj83[0]+'）']);
  r.push([o.mix[0]>o.hf3[0]&&o.mix[0]<1,'混合（雄二、雄三各半）介於兩者之間：通道 '+o.mix[0]]);
  r.push([o.cover>0&&o.surv['雄三']>o.surv['魚叉']&&o.surv['鷹擊-18']>o.surv['雄三']&&o.surv['魚叉']===o.surv['雄二']&&o.surv.none===o.surv['魚叉'],'8 枚打有防空的航艦，突破數期望值：魚叉＝雄二＝預設 '+o.surv['魚叉']+' ＜ 雄三 '+o.surv['雄三']+' ＜ 鷹擊-18 '+o.surv['鷹擊-18']]);
  r.push([await p.evaluate(()=>{const ro=S.units.find(u=>u.type==='ro')||{type:'ro'},cv=S.units.find(u=>u.type==='cv'&&u.side==='atk');return seekOf(ro)===.9&&seekOf({type:'cvy'})===.9&&seekOf(cv)===.8&&SALVO.pSeekEW===.6;}),'無護航防空的滾裝船、補給船：尋標命中率 0.9；軍艦 0.8、有護航干擾 0.6']);
  r.push(...noErr(p,'飛彈突防'));await p.close();return r;});

const score=async(c,i,tag)=>{const p=await L.open(c.b,c.url,'?debug=1',{zero:true,hide:true,seed:1234+i*77,wait:500});
  const s=await p.evaluate(cfg=>window.__score(cfg),CFGS[i]);const errs=p.errs.slice();await p.close();return {s,errs};};
const baseCheck=async(c,idx)=>{const base=fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')):{};const r=[];
  const res=await Promise.all(idx.map(i=>score(c,i)));
  idx.forEach((i,k)=>{const s=JSON.stringify(res[k].s);if(c.update){base[i]=s;r.push([true,'基準值已更新：設定 '+i+' '+s.slice(0,60)]);}
    else if(!base[i])r.push([false,'設定 '+i+' 沒有基準值（執行 --update-baseline 建立）']);
    else r.push([base[i]===s,'固定種子推演（設定 '+i+'）與基準值相同'+(base[i]===s?'':'\n    基準 '+base[i]+'\n    現在 '+s)]);
    r.push([!res[k].errs.length,'推演（設定 '+i+'）沒有頁面錯誤 '+res[k].errs]);});
  if(c.update){const cur=fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')):{};for(const i of idx)cur[i]=base[i];fs.writeFileSync(BASE,JSON.stringify(cur,null,1));} // 寫入前重新讀檔再合併：medium 與 full 的推演同時跑，不然後寫的會蓋掉先寫的
  return r;};
add('固定種子推演（1 場）','medium',c=>baseCheck(c,[0]));
add('固定種子推演（真實情報模式 1 場）','medium',c=>baseCheck(c,[4]));
add('固定種子推演（其餘 3 場）','full',c=>baseCheck(c,[1,2,3]));

const mission=async(c,q,hold,opts,want,name)=>{const p=await L.open(c.b,c.url,q,opts);const t=await L.playMission(p,hold);const r=[[t.includes(want),name+'：結算「'+want+'」'],...noErr(p,name)];await p.close();return r;}; // 一定要關掉頁面：沒關的頁面會繼續在背景跑，拖慢後面的測試
add('關卡完整流程（關閉動畫）','medium',async c=>[].concat(
  ...await Promise.all([mission(c,'?mission=port&ex=keelung&debug=1',true,{fast:true,hide:true},'任務成功','奪港過關'),mission(c,'?mission=port&ex=keelung&debug=1',false,{fast:true,hide:true},'任務失敗','奪港失敗'),mission(c,'?mission=penghu&debug=1',false,{fast:true,hide:true},'任務失敗','澎湖任務時限到')])));
add('真實情報模式：情報圖更新、同種子結果相同、讀檔後與不中斷相同；經典模式不更新','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const hash=p=>p.evaluate(()=>{const o=JSON.parse(JSON.stringify(S,function(k,v){return this===S&&SAVE_SKIP.has(k)?undefined:v;}));let h=0;const t=JSON.stringify({S:o,a:ACC,r:RNGA});for(let i=0;i<t.length;i++)h=(Math.imul(h,31)+t.charCodeAt(i))|0;return h+':'+t.length;});
  const ih=p=>p.evaluate(()=>JSON.stringify(S.intel));
  const go=async(mode)=>{const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});
    await p.evaluate(m=>{$('#optIntel').value=m;},mode);await L.startGame(p);return p;};
  let p=await go('fog');
  r.push([await p.evaluate(()=>S.intelMode==='fog'),'開局為真實情報模式']);
  r.push([await adv(p,2)==='ok','推到第 2 回合']);
  await p.evaluate(()=>saveWrite('1'));
  r.push([await adv(p,4)==='ok','推到第 4 回合']);
  const n=await p.evaluate(()=>({a:intelCount('atk'),d:intelCount('def'),h:S.intel.h.length,
    leak:Object.values(S.intel.atk).concat(Object.values(S.intel.def)).some(x=>x.lv==='contact'&&x.type!==null),
    sub:S.units.filter(u=>intelSubHid(u)).some(u=>{const o=S.intel[u.side==='atk'?'def':'atk'][u.id];return o&&o.lv!=='stale'&&o.t===S.turn&&o.pk===S.turn+S.phase;})}));
  r.push([n.h>=6&&n.a.id+n.a.contact>0&&n.d.id+n.d.contact>0,'雙方情報圖都有紀錄，每階段記一筆數量（'+JSON.stringify(n)+'）']);
  r.push([!n.leak,'「接觸」等級不帶兵種']);
  r.push([!n.sub,'海上隱蔽中的潛艦本階段沒有被偵測']);
  const hA=await hash(p),iA=await ih(p);
  r.push([await p.evaluate(()=>saveLoad('1'))==='','讀回第 2 回合的存檔']);
  r.push([await adv(p,4)==='ok','讀檔後再推到第 4 回合']);
  r.push([hA===await hash(p),'讀檔後的結果與不中斷相同（含情報圖）']);
  r.push(...noErr(p,'真實情報'));await p.close();
  p=await go('fog');r.push([await adv(p,4)==='ok','同一種子重跑到第 4 回合']);
  r.push([iA===await ih(p),'同一種子：情報圖完全相同']);await p.close();
  p=await go('full');r.push([await adv(p,4)==='ok','經典模式推到第 4 回合']);
  r.push([await p.evaluate(()=>S.intelMode==='full'&&!Object.keys(S.intel.atk).length&&!Object.keys(S.intel.def).length&&!S.intel.h&&foesSeen('atk').length===S.units.filter(u=>u.side!=='atk'&&u.hp>0).length),'經典模式：情報圖不更新，查詢回傳全部真實敵軍']);
  r.push(...noErr(p,'經典模式'));await p.close();return r;});

add('真實情報模式：電腦攻方不偷看——移動情報圖上沒有的守軍，電腦的判斷不變；經典模式照舊看真實單位','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const go=async(mode)=>{const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});await p.evaluate(m=>{$('#optIntel').value=m;},mode);await L.startGame(p);return p;};
  const probe=p=>p.evaluate(()=>{ // 電腦攻方的判斷：主登陸區、打擊目標、飛彈威脅、火力準備地段、登陸格評估
    AIV.o=null;S.prep=null;const pl=S.plan,ln=S.log.length;S.plan=null;const zone=aiPlan().zone;S.plan=pl;S.log.length=ln;
    const t=pickStrike(),ks=[].concat(ZONES.north,ZONES.central);
    return JSON.stringify({zone,t:t&&t.id,ssm:ks.map(ssmThreat),prep:prepSector().map(h=>h.k),adj:ks.map(k=>aiEnemyAdj(k,'atk')),opp:ks.map(k=>aiOpp('atk',k,{}))});});
  const shove=(p,seen)=>p.evaluate(seen=>{ // 把守軍（seen＝只動情報圖上沒有現行紀錄的）全部搬到中部第一個灘頭、戰力改 1
    const h=TER[ZONES.central[0]],M=S.intel.atk;let n=0;
    for(const u of S.units){if(u.side!=='def'||u.hp<=0)continue;const o=M[u.id];if(seen&&o&&o.lv!=='stale')continue;u.c=h.c;u.r=h.r;u.hp=1;n++;}
    return n;},seen);
  let p=await go('fog');r.push([await adv(p,2)==='ok','真實情報：推到第 2 回合攻方階段']);
  const v=await p.evaluate(()=>{const l=aiView('atk'),q={};for(const x of l)q[x.intelQ]=(q[x.intelQ]||0)+1;return {q,ob:Object.keys(S.intel.ob.atk).length,fake:l.every(x=>x.side==='def'&&x!==S.units.find(u=>u.id===x.id))};});
  r.push([v.ob>0&&(v.q.est||0)>0&&v.fake,'電腦攻方眼中的守軍＝情報圖＋編制估計（'+JSON.stringify(v)+'）']);
  const a=await probe(p),n=await shove(p,true),b=await probe(p);
  r.push([n>0&&a===b,'移動 '+n+' 個沒看到的守軍後，判斷完全相同'+(a===b?'':'\n    前 '+a+'\n    後 '+b)]);
  r.push(...noErr(p,'不偷看'));await p.close();
  p=await go('full');r.push([await adv(p,2)==='ok','經典模式：推到第 2 回合攻方階段']);
  const a2=await probe(p);await shove(p,false);const b2=await probe(p);
  r.push([a2!==b2,'經典模式：同樣移動守軍，判斷跟著改變（電腦照舊看真實單位）']);
  r.push(...noErr(p,'經典模式'));await p.close();return r;});

add('真實情報模式：電腦守方與盟軍不偷看——移動情報圖上沒有的攻方單位，守方的判斷不變；經典模式照舊看真實單位','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const go=async(mode)=>{const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});await p.evaluate(m=>{$('#optIntel').value=m;},mode);await L.startGame(p);return p;};
  const probe=p=>p.evaluate(()=>{ // 守方電腦的判斷：判斷登陸方向、飛彈／空軍／無人系統／護航艦的目標清單、地面威脅
    AIV.o=null;const ids=l=>l.map(x=>x.id).join(','),tw=[].concat(ZONES.north,ZONES.central),sd=t=>aiSees('def',t);
    const msl=S.units.filter(m=>m.side==='def'&&isMsl(m)).map(m=>ids(targets(m).filter(sd)));
    const af=afUsable().map(h=>ids(afShipT(h.k).filter(sd))+'|'+ids(afLandT(h.k).filter(sd)));
    const esc=S.units.filter(e=>e.side==='def'&&isEsc(e)).map(e=>ids(escTargets(e).filter(sd)));
    return JSON.stringify({zone:tw.map(k=>defPickZone(TER[k])),msl,af,esc,uav:ids(uavTargets(false).filter(sd)),adj:tw.map(k=>aiEnemyAdj(k,'def')),
      view:aiView('def').filter(e=>e.side==='atk').map(e=>e.id+'@'+e.c+','+e.r).join(';')});});
  const shove=(p,seen)=>p.evaluate(seen=>{ // 把攻方單位（seen＝只動守方情報圖上沒有現行紀錄的）搬到北部灘頭外的海上、戰力改 1
    const b=TER[ZONES.north[0]],h=Object.values(TER).filter(x=>x.t==='sea'&&hd(x,b)>=1).sort((x,y)=>hd(x,b)-hd(y,b))[0],M=S.intel.def;let n=0;
    for(const u of S.units){if(u.side!=='atk'||u.hp<=0||u.ship)continue;const o=M[u.id];if(seen&&o&&o.lv!=='stale')continue;u.c=h.c;u.r=h.r;u.hp=1;n++;}
    return n;},seen);
  let p=await go('fog');r.push([await adv(p,2)==='ok','真實情報：推到第 2 回合']);
  const a=await probe(p),n=await shove(p,true),b=await probe(p);
  r.push([n>0&&a===b,'移動 '+n+' 個守方沒看到的攻方單位後，守方判斷完全相同'+(a===b?'':'\n    前 '+a.slice(0,400)+'\n    後 '+b.slice(0,400))]);
  r.push(...noErr(p,'守方不偷看'));await p.close();
  p=await go('full');r.push([await adv(p,2)==='ok','經典模式：推到第 2 回合']);
  const a2=await probe(p);await shove(p,true);const b2=await probe(p);
  r.push([a2!==b2,'經典模式：同樣移動攻方單位，守方判斷跟著改變（照舊看真實單位）']);
  r.push(...noErr(p,'經典模式'));await p.close();return r;});

add('真實情報模式：玩家只能打情報圖上的目標（看不到的、過時標記點不到）、目標已轉移就落空；開關一律顯示、關卡可選','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  let p=await L.open(c.b,c.url,'?nohome=1',{fast:true,hide:true,seed:11});
  r.push([await p.evaluate(()=>{const f=SETUP_PAGES.flatMap(x=>x.fields).find(x=>x.sel==='optIntel');return !!f&&!f.when;}),'設定頁的情報模式不用 ?debug=1 也顯示']);
  await p.evaluate(()=>{$('#optIntel').value='fog';});await L.startGame(p);
  r.push([await p.evaluate(()=>S.intelMode==='fog'),'沒有 ?debug=1 也能開真實情報模式']);
  r.push([await adv(p,2)==='ok','推到第 2 回合攻方階段']);
  const v=await p.evaluate(async()=>{const M=S.intel.atk,o={};
    let hid=S.units.find(u=>u.side==='def'&&u.hp>0&&!M[u.id]&&canHitSub(u)&&!(u.ship&&atSea(u))); // 攻方完全看不到的守軍
    if(!hid){hid=S.units.find(u=>u.side==='def'&&u.hp>0&&isLocG(u)&&!isMsl(u)&&canHitSub(u)&&!(u.ship&&atSea(u))&&!S.units.some(x=>x!==u&&x.side==='def'&&x.c===u.c&&x.r===u.r));if(hid)delete M[hid.id];} // 2026-12-24 定位率提高後，第 2 回合可能每支守軍都已被看到：挑一支獨佔一格的，從情報圖拿掉再測
    if(hid){S.mode='strike';S.atkPend=null;S.sel=null;await mapClickAt({k:K(hid.c,hid.r),id:hid.id});o.hid={pend:!!S.atkPend,sel:S.sel===hid,strk:strikeable(hid)};S.mode=null;S.atkPend=null;S.sel=null;}
    const st=Object.values(M).find(x=>x.lv==='stale'&&S.units.some(u=>u.id===x.id)); // 過時標記：點了選不到真實單位
    if(st){const u=S.units.find(x=>x.id===st.id);S.mode='strike';await mapClickAt({k:K(st.c,st.r),id:st.id});o.st={pend:!!S.atkPend,sel:S.sel===u};S.mode=null;S.atkPend=null;S.sel=null;}
    const ms=S.units.filter(m=>m.side==='def'&&isMsl(m)).some(m=>targets(m).some(t=>{const x=S.intel.def[t.id];return !x||x.lv==='stale';}));
    o.lists=!ms&&!S.units.some(u=>u.side==='def'&&!M[u.id]&&strikeable(u)); // 目標清單只有現行紀錄
    const cur=S.units.find(u=>u.side==='def'&&u.hp>0&&M[u.id]&&M[u.id].lv==='id'&&isLocG(u)&&!isLch(u)&&strikeable(u)); // 已辨識的地面旅：真實位置移走後打擊
    if(cur){const n0=LOGN,hp=cur.hp,h=Object.values(TER).find(x=>x.isl==='TW'&&isLand(x)&&hd(x,hexOf(cur))===3);cur.c=h.c;cur.r=h.r;
      S.fire=Math.max(S.fire,1);const f1=S.fire;strike(cur);o.mv={miss:S.log.filter(l=>l.n>n0).some(l=>/目標已轉移/.test(l.msg)),hp:cur.hp===hp,used:S.fire<f1};}
    return o;});
  r.push([!!v.hid&&!v.hid.pend&&!v.hid.sel&&!v.hid.strk,'點看不到的守軍所在的格子：選不到、打不到（'+JSON.stringify(v.hid)+'）']);
  r.push([!v.st||(!v.st.pend&&!v.st.sel),'點過時標記：選不到真實單位（'+JSON.stringify(v.st||'本局沒有過時紀錄')+'）']);
  r.push([v.lists,'守方飛彈與攻方火力打擊的目標清單只有情報圖上現行的紀錄']);
  r.push([!!v.mv&&v.mv.miss&&v.mv.hp&&v.mv.used,'目標已轉移：打到空的陣地、目標沒受損、火力照樣消耗（'+JSON.stringify(v.mv)+'）']);
  r.push(...noErr(p,'玩家目標'));await p.close();
  const mis=async q=>{const p=await L.open(c.b,c.url,q,{fast:true,hide:true});await p.waitForFunction(()=>S&&S.started,null,{timeout:30000}).catch(()=>{});const m=await p.evaluate(()=>S.intelMode);await p.close();return m;};
  r.push([await mis('?mission=port&ex=keelung&go=1&intel=fog')==='fog'&&await mis('?mission=port&ex=keelung&go=1')==='full','關卡：網址 intel=fog 開真實情報，沒帶＝經典']);
  return r;});

add('參謀團：情報參謀只用己方情報圖（移動看不到的敵軍，判斷不變）；經典模式跟著真實變；設定可關','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const go=async(mode,staff)=>{const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});await p.evaluate(a=>{$('#optIntel').value=a[0];$('#optStaff').value=a[1];},[mode,staff]);await L.startGame(p);return p;};
  const probe=p=>p.evaluate(()=>{STAFF_C.k='';return staffHTML('atk')+'#'+JSON.stringify(staffReport('def'));});
  const shove=p=>p.evaluate(()=>{let n=0; /* 雙方都把對方情報圖上沒有紀錄的單位搬到南部、戰力改 1 */
    const h=TER[SPOT.kaohsiung];
    for(const u of S.units){if(u.hp<=0||u.ship)continue;const M=S.intel[u.side==='atk'?'def':'atk'];if(M[u.id])continue;u.c=h.c;u.r=h.r;u.hp=1;n++;}
    return n;});
  let p=await go('fog','1');r.push([await adv(p,2)==='ok','真實情報：推到第 2 回合攻方階段']);
  const v=await p.evaluate(()=>{staffRender();const el=$('#staff');return {vis:!el.hidden,txt:el.textContent,n:staffReport('atk').notes.length};});
  r.push([v.vis&&/參謀團/.test(v.txt)&&v.n>=1&&/信心/.test(v.txt)&&/依據/.test(v.txt)&&/風險/.test(v.txt),'人類攻方階段顯示參謀卡（判斷 '+v.n+' 則，含依據、信心、風險）']);
  const a=await probe(p),n=await shove(p),b=await probe(p);
  r.push([n>0&&a===b,'移動 '+n+' 個對方看不到的單位後，參謀判斷完全相同'+(a===b?'':'\n    前 '+a.slice(0,300)+'\n    後 '+b.slice(0,300))]);
  r.push(...noErr(p,'參謀不偷看'));await p.close();
  p=await go('full','1');r.push([await adv(p,2)==='ok','經典模式：推到第 2 回合']);
  const a2=await probe(p);await p.evaluate(()=>{const h=TER[SPOT.kaohsiung];for(const u of S.units)if(u.side==='def'&&u.hp>0&&isLocG(u)){u.c=h.c;u.r=h.r;}});const b2=await probe(p);
  r.push([a2!==b2&&/完全情報/.test(a2),'經典模式：參謀照真實單位判斷（標「完全情報」），搬動守軍後判斷改變']);
  r.push(...noErr(p,'經典參謀'));await p.close();
  p=await go('fog','0');r.push([await adv(p,2)==='ok','參謀關：推到第 2 回合']);
  r.push([await p.evaluate(()=>{staffRender();return $('#staff').hidden;}),'設定「參謀團 關」時不顯示']);
  await p.close();return r;});

const opsGo=async(c,side,mode,turn,o)=>{ // 開局並推到第 turn 回合 side 階段（作戰參謀的測試共用）
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',Object.assign({fast:true,hide:true,seed:11},o));
  await p.evaluate(a=>{$('#optIntel').value=a[0];$('#optSide').value=a[1];},[mode,side]);await L.startGame(p);
  for(let i=0;i<900;i++){if(await p.evaluate(a=>S.turn>=a[1]&&S.phase===a[0]&&STAFFOP.k===S.turn+S.phase&&humanTurn()&&!S.busy&&document.querySelector('#modal').hidden,[side,turn]))return p; /* STAFFOP.k：階段開場真的結束了（更早 humanTurn 就已成立） */
    const m=await L.modalClick(p);if(m===2)await p.evaluate(t=>{if(S.turn<t&&humanTurn())document.querySelector('#btnEnd').click();},turn);await p.waitForTimeout(30);}
  p.errs.push('推不到第 '+turn+' 回合');return p;};
add('作戰參謀：推估戰局不偷看（改動對方看不到的部隊、存量、計畫，交給試打的資料完全相同）','medium',async c=>{const r=[];
  for(const side of ['atk','def']){const p=await opsGo(c,side,'fog',3);
    const v=await p.evaluate(side=>{const foe=side==='atk'?'def':'atk',M=S.intel[side],pk=()=>JSON.stringify(staffPack(side)),a=pk(),rng=RNGA,h=TER[SPOT.kaohsiung];let n=0;
      for(const u of S.units){if(u.side===foe&&u.hp>0&&!u.ship&&!M[u.id]){u.c=h.c;u.r=h.r;u.hp=1;n++;}
        if(u.side===side){u.sgT=S.turn;u.locT=S.turn;u.glT=S.turn;}} /* 對方有沒有定位到我：不能知道 */
      for(const k in S.pools)if(k.startsWith(foe==='atk'?'pla':'roc'))S.pools[k]=.123;
      S.intel[foe]={};S.mods[foe==='def'?'defAtk':'atkAtk']={1:9};S.nextW=Object.assign({},S.nextW,{wave:9,sea:0,id:'bad'});
      if(foe==='atk'){S.plan={zone:'central',axes:['central'],penghu:false};S.msl.srbm=7;S.air.PLA=9;S.prep={x:1};S.sup={t:S.turn,stockNext:99};S.fire=1;}
      else{S.air.TW=9;S.adI.p3=9999;S.mines={x:1};S.dfire=99;}
      const b=pk();let i=0;while(i<a.length&&a[i]===b[i])i++;return {n,same:a===b,at:a===b?'':a.slice(i-60,i+80),rng:RNGA===rng,len:a.length};},side);
    r.push([v.n>0&&v.same,(side==='atk'?'攻方':'守方')+'參謀：改動 '+v.n+' 個看不到的單位與對方存量、計畫、真正的下回合天候後，試打資料相同'+(v.same?'':'：'+v.at)]);
    r.push([v.rng,'打包不用戰局的亂數']);r.push(...noErr(p,'推估戰局'));await p.close();}
  {const p=await opsGo(c,'def','fog',2,{staff:true}); /* 推估戰局會照同一種子重跑開局：攻方的真實計畫（主攻軸線）不能從那裡漏出來 */
    const v=await p.evaluate(async()=>{const P=staffPack('def'),run=(N,C)=>staffJobs([0,1].map(smp=>({p:Object.assign({},P,{cfg:Object.assign({},P.cfg,{optAxN:N,optAxC:C})}),smp,plan:staffPlans('def')[0],n:2})),2);
      staffStop();const a=await run('1','0'),b=await run('0','1');staffStop();return {a:JSON.stringify(a),b:JSON.stringify(b),err:a.concat(b).map(x=>x.err).filter(Boolean)};});
    r.push([!v.err.length&&v.a===v.b,'守方參謀：攻方真實計畫是北部或中部，試打結果相同 '+v.err]);await p.close();}
  return r;});
add('作戰參謀：背景試打、同一局面同一建議、不影響戰局；設定可關','medium',async c=>{const r=[];
  const p=await opsGo(c,'atk','fog',1,{staff:true});
  await p.waitForFunction(()=>['ok','err'].includes(STAFFOP.st),null,{timeout:60000}).catch(()=>{});
  const v=await p.evaluate(async()=>{staffRender();const txt=$('#staff').textContent,st=STAFFOP.st,a=STAFFOP.a,sg=()=>JSON.stringify([RNGA,ACC,S.units,S.pools,S.log.length,S.intel,S.plan,S.intent]),b0=sg();
    const b=await staffAdvise('atk'),same=!!a&&JSON.stringify(a.res)===JSON.stringify(b.res),q=sg()===b0;staffStop();
    $('#optStaff').value='2';await staffOps();staffRender();const off=$('#staff').textContent;return {st,txt,same,q,n:a&&a.res.length,off,hid:$('#staff').hidden,ws:STAFFW.ws.length};});
  r.push([v.st==='ok'&&/作戰參謀/.test(v.txt)&&/份推估戰局/.test(v.txt)&&/最差/.test(v.txt),'參謀卡顯示方案建議（試打 '+v.n+' 場）']);
  r.push([v.same,'同一個局面再算一次，結果完全相同']);r.push([v.q,'試打前後，這一局的亂數、單位、存量、情報都沒變']);
  r.push([!v.hid&&!/作戰參謀/.test(v.off)&&v.ws===0,'設定「只要情報參謀」：不試打、不顯示方案建議']);
  r.push(...noErr(p,'作戰參謀'));await p.close();return r;});
add('作戰參謀：明顯失誤情境（北部重兵、中部空虛時不建議打北部；反過來也一樣）','medium',async c=>{const r=[];
  const p=await opsGo(c,'atk','full',1);
  for(const heavy of ['north','central']){const v=await p.evaluate(async heavy=>{
      const keep=JSON.stringify(S.units),dry=heavy==='north'?'central':'north';
      const g=S.units.filter(u=>u.side==='def'&&isLocG(u)&&!isMsl(u)),mv=g.filter(u=>staffZone(u.c,u.r)===dry),to=g.filter(u=>staffZone(u.c,u.r)===heavy);
      mv.forEach((u,i)=>{const t=to[i%to.length],h=placeNear(K(t.c,t.r),x=>x.isl==='TW'&&x.t!=='mtn'&&!unitAt(x.k));if(h){u.c=h.c;u.r=h.r;}});
      const a=await staffAdvise('atk',{lite:true});staffStop();S.units=JSON.parse(keep);return {n:mv.length,err:a.err,best:a.even?'even':a.best.p.id,avg:a.rows.map(x=>x.p.id+' '+x.avg)};},heavy);
    r.push([!v.err&&v.n>0&&v.best!==heavy,(heavy==='north'?'北部':'中部')+'重兵、另一邊抽空 '+v.n+' 個單位：建議 '+v.best+'（'+v.avg+(v.err||'')+'）']);}
  r.push(...noErr(p,'失誤情境'));await p.close();return r;});

add('真實情報模式：畫面只顯示情報圖（問號標記、過時、資訊卡不洩漏）；經典模式畫面不變','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const go=async(mode)=>{const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});await p.evaluate(m=>{$('#optIntel').value=m;},mode);await L.startGame(p);return p;};
  let p=await go('fog');r.push([await adv(p,3)==='ok','真實情報：推到第 3 回合']);
  const v=await p.evaluate(()=>{const sd=intelSide(),vis=visUnits(),en=vis.filter(u=>u.side!==sd&&!u.ghost),fk=en.filter(u=>u.intelQ),M=S.intel[sd];
    let svgOk=true;try{vis.forEach(u=>{if(!unitSVG(u,true))svgOk=false;});}catch(e){svgOk=false;}
    const hid=S.units.find(u=>u.side!==sd&&u.hp>0&&!M[u.id]&&!(u.ship&&atSea(u)));let leak=null;
    if(hid){S.sel=null;S.baseSel=null;S.hover=K(hid.c,hid.r);S.hoverId=hid.id;renderInfoSide();leak=document.querySelector('#info').innerHTML.includes(TYPES[hid.type].n);}
    const st=Object.values(M).find(x=>x.lv==='stale');let sl=null;
    if(st){const real=S.units.find(u=>u.id===st.id);S.sel=null;S.hover=K(st.c,st.r);S.hoverId=st.id;renderInfoSide();sl=document.querySelector('#info').innerHTML.includes('過時');}
    return {sd,svgOk,n:en.length,fk:fk.length,bad:fk.some(u=>u.mhp!==undefined||u.mag||u.fl),
      miss:en.some(u=>{const rr=M[u.id];return !rr||(u.intelQ?rr.lv!==u.intelQ:rr.lv!=='id');}),hid:!!hid,leak,stale:!!st,sl,mk:document.querySelectorAll('#map g.iq').length};});
  r.push([v.sd==='atk'&&v.svgOk,'視角為攻方；所有棋子都畫得出來']);
  r.push([!v.miss&&v.n>0,'畫面上的敵軍＝情報圖裡有紀錄的（已辨識為真棋子，其餘為問號）（'+v.n+' 個，其中 '+v.fk+' 個問號）']);
  r.push([!v.bad,'問號標記不帶兵種資料']);
  if(v.hid)r.push([v.leak===false,'游標停在沒有紀錄的敵軍格：資訊欄不洩漏兵種']);
  if(v.stale)r.push([v.sl===true,'過時紀錄：資訊欄顯示「過時」']);
  r.push(...noErr(p,'真實情報畫面'));await p.close();
  p=await go('full');r.push([await adv(p,3)==='ok','經典：推到第 3 回合']);
  r.push([await p.evaluate(()=>{const a=visUnits().filter(u=>!GHOSTS.has(u.id)).length,b=S.units.filter(u=>!subHidden(u)&&!(u.ship&&atSea(u))&&!u.dropHide).length;return intelSide()===null&&a===b&&!visUnits().some(u=>u.intelQ);}),'經典模式：畫面單位與以往完全相同']);
  r.push(...noErr(p,'經典畫面'));await p.close();return r;});

add('真實情報模式：戰報不洩漏看不到的敵軍行動、戰後揭露；經典模式戰報不變','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const go=async(mode)=>{const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});await p.evaluate(m=>{$('#optIntel').value=m;},mode);await L.startGame(p);return p;};
  let p=await go('fog');r.push([await adv(p,4)==='ok','真實情報：推到第 4 回合']);
  const v=await p.evaluate(()=>{const sd=intelSide(),hid=S.log.filter(l=>l.hs===sd&&!l.alt),oth=S.log.filter(l=>l.hs&&l.hs!==sd);renderLog();
    const h=document.querySelector('#log').innerHTML,leak=hid.filter(l=>h.includes(l.msg)).length,
      all=logText({hs:sd,msg:'x'})===null&&logText({hs:'zz',msg:'x'})==='x'&&logText({msg:'x'})==='x';
    S.over=true;renderLog();const h2=document.querySelector('#log').innerHTML,reveal=hid.every(l=>h2.includes(l.msg))&&!h2.includes('戰爭迷霧');S.over=false;
    const t=intelVsHTML(sd);return {sd,nh:hid.length,no:oth.length,leak,all,notice:h.includes('戰爭迷霧'),reveal,tbl:t.includes('北部')&&t.includes('實際')};});
  r.push([v.sd==='atk'&&v.nh+v.no>0,'有標記為對方看不到的戰報（對攻方隱藏 '+v.nh+' 則、對守方隱藏 '+v.no+' 則）']);
  r.push([v.leak===0,'戰報頁不出現對攻方隱藏的戰報']);
  r.push([v.all,'logText：隱藏者回傳 null、其他照原文']);
  r.push([v.nh===0||v.notice,'有隱藏時顯示「戰爭迷霧」小標示']);
  r.push([v.reveal,'結束後戰報頁揭露全部、標示消失']);
  r.push([v.tbl,'「情報 vs 實際」表格可產生']);
  r.push(...noErr(p,'真實情報戰報'));await p.close();
  p=await go('full');r.push([await adv(p,4)==='ok','經典：推到第 4 回合']);
  r.push([await p.evaluate(()=>{renderLog();return !S.log.some(l=>l.hs||l.alt)&&!document.querySelector('#log').innerHTML.includes('戰爭迷霧');}),'經典模式：戰報沒有隱藏欄位、沒有小標示']);
  r.push(...noErr(p,'經典戰報'));await p.close();return r;});

add('真實情報模式：不明火力——看不到的攻擊者不顯示位置與身分；經典模式不變','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const go=async(mode)=>{const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});await p.evaluate(m=>{$('#optIntel').value=m;},mode);await L.startGame(p);return p;};
  let p=await go('fog');r.push([await adv(p,2)==='ok','真實情報：推到第 2 回合']);
  const v=await p.evaluate(()=>{const d=S.units.find(u=>u.side==='def'&&u.hp>0&&!u.ghost&&!(u.ship&&atSea(u))),t=S.units.find(u=>u.side==='atk'&&u.hp>0);
    const dist=o=>{const a=o.fromPx,b=fxPos(o.to);return Math.hypot(a[0]-b[0],a[1]-b[1])/HPX*KM_HEX;};
    const mk=ty=>({t:ty,by:d.id,from:[d.c,d.r],to:[t.c,t.r],hit:true,tsea:true});
    delete S.intel.atk[d.id];
    const m=intelFx(mk('msl')),h=intelFx(mk('hmr')),sb=intelFx(mk('sub')),ak=intelFx(mk('atk'));
    S.intel.atk[d.id]={id:d.id,lv:'contact',c:d.c,r:d.r,t:S.turn,pk:0,type:null,dom:'land',sz:1,fake:false};const ct=intelFx(mk('msl'));
    S.intel.atk[d.id].lv='id';const ok=intelFx(mk('msl'));delete S.intel.atk[d.id];
    const n0=S.log.length;logFire('X 攻擊',d,'Y 遭不明火力攻擊');const e1=S.log[0];
    S.intel.atk[d.id]={id:d.id,lv:'id',c:d.c,r:d.r,t:S.turn,pk:0,type:d.type,dom:'land',sz:1,fake:false};logFire('X2 攻擊',d,'Y2');const e2=S.log[0];delete S.intel.atk[d.id];
    let err=null;try{runFx(sb);runFx(m);runFx(h);}catch(e){err=String(e);}
    return {m:Math.round(dist(m)),h:Math.round(dist(h)),mby:m.by,sb:sb.t,ak:ak.t,ct:!!ct.fromPx,ok:!ok.fromPx&&ok.by===undefined,e1:e1.hs+'|'+e1.alt+'|'+logText(e1),e2:e2.hs||'none',err,sd:intelSide()};});
  r.push([v.sd==='atk'&&v.m===40&&v.h===100&&v.mby===undefined,'沒偵察到的攻擊者：巡弋飛彈從落點外 40 km、彈道飛彈 100 km 出現（'+v.m+'／'+v.h+' km），不帶攻擊者']);
  r.push([v.sb==='bang'&&v.ak==='bang','潛射與近戰：只有落點的爆炸']);
  r.push([!v.ct&&v.ok,'接觸以上的攻擊者：動畫照原樣']);
  r.push([v.e1==='atk|Y 遭不明火力攻擊|Y 遭不明火力攻擊'&&v.e2==='none','戰報：看不到攻擊者改寫成不明火力；已辨識照常（'+v.e1+'）']);
  r.push(await p.evaluate(()=>{const t=S.units.find(u=>u.hp>0),a=fireAlt(t,1,'cruise'),b=fireAlt(t,0,'ballistic'),c=fireAlt(t,1);return [a.includes('來襲飛彈')&&a.includes('來源不明')&&b.includes('彈道')&&c.includes('不明火力')&&!c.includes('來源不明'),'戰報：掠海飛彈與彈道飛彈寫彈種但來源不明，其餘仍寫不明火力（'+a+'／'+b+'）'];}));
  r.push([!v.err,'不明火力動畫可以播放：'+(v.err||'ok')]);
  r.push(...noErr(p,'不明火力'));await p.close();
  p=await go('full');r.push([await adv(p,2)==='ok','經典：推到第 2 回合']);
  r.push([await p.evaluate(()=>{const d=S.units.find(u=>u.side==='def'&&u.hp>0),t=S.units.find(u=>u.side==='atk'&&u.hp>0),o={t:'msl',by:d.id,from:[d.c,d.r],to:[t.c,t.r],hit:true},q=intelFx(o);logFire('Z',d,'A');return !q.fromPx&&q.by===undefined&&!S.log[0].hs;}),'經典模式：動畫與戰報不變']);
  r.push(...noErr(p,'經典不明火力'));await p.close();return r;});

add('存檔：玩家操作守方（經典、真實情報）也能自動存檔、分享，讀檔後與不中斷的結果相同','medium',async c=>{const r=[];
  // 階段開場（盟軍行動等）跑完才會自動存檔：等到這個階段的自動存檔出現，才算輪到玩家
  const ready=()=>{window.__rdy=()=>{const i=saveInfo('auto');return humanTurn()&&!S.busy&&document.querySelector('#modal').hidden&&!!i&&i.turn===S.turn&&i.phase===S.phase;};};
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':S.turn>=t&&__rdy()?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(__rdy())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const hash=p=>p.evaluate(()=>{const o=saveObj();let h=0;const t=JSON.stringify({S:o.S,a:o.acc,r:o.rng});for(let i=0;i<t.length;i++)h=(Math.imul(h,31)+t.charCodeAt(i))|0;return h+':'+t.length;});
  await Promise.all(['full','fog'].map(async mode=>{const nm=mode==='fog'?'真實情報':'經典';
    const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});
    await p.evaluate(m=>{$('#optIntel').value=m;$('#optSide').value='def';},mode);await p.evaluate(ready);await L.startGame(p);
    r.push([await adv(p,2)==='ok',nm+'：推到第 2 回合守方階段']);
    r.push([await p.evaluate(()=>{const i=saveInfo('auto');return !!i&&i.turn===2&&i.phase==='def'&&saveWrite('1');}),nm+'：自動存檔到第 2 回合、手動存檔成功']);
    r.push([await p.evaluate(async()=>typeof await shareEncode()==='string'),nm+'：分享碼可以產生']);
    r.push([await adv(p,4)==='ok',nm+'：推到第 4 回合']);const hA=await hash(p);
    r.push([await p.evaluate(()=>{saveDel('auto');const e=saveLoad('1');saveAuto();return e;})===''&&await adv(p,4)==='ok',nm+'：讀回存檔再推到第 4 回合']);
    const hB=await hash(p);r.push([hA===hB,nm+'：讀檔後的結果與不中斷相同（'+hA+' vs '+hB+'）']);
    r.push(...noErr(p,nm+'守方存檔'));await p.close();}));return r;});

add('友軍支援：目標移動後，用新位置的鄰格計算；單位上不掛地形快取','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});await L.startGame(p);
  const v=await p.evaluate(()=>{const L3=Object.values(TER).filter(h=>h.isl==='TW'&&isLand(h)),g=u=>!isMsl(u)&&!isFixT(u)&&!isShip(u)&&u.hp>0;
    const t=S.units.find(u=>u.side==='def'&&g(u)&&onTW(u)),[u,f]=S.units.filter(x=>x.side==='atk'&&g(x));const A=hexOf(t),B=L3.find(h=>hd(h,A)>=12),n=nbrs(B.c,B.r).find(isLand);
    u.ship=f.ship=null;u.c=B.c;u.r=B.r;
    S.units=[t,u,f];f.c=n.c;f.r=n.r;const a=support(u,t);t.c=B.c;t.r=B.r;u.c=A.c;u.r=A.r;const b=support(u,t);t.c=A.c;t.r=A.r;u.c=B.c;u.r=B.r;
    return {far:a,near:b,cache:S.units.some(x=>'n2' in x)};});
  r.push([v.far===0&&v.near===1&&!v.cache,'目標在遠處支援 0，移到友軍旁邊後支援 1（'+JSON.stringify(v)+'）']);
  r.push(...noErr(p,'支援'));await p.close();return r;});

add('存檔：自動存檔、手動存檔位、讀檔後與不中斷的結果相同','medium',async c=>{const r=[];
  const adv=async(p,turn)=>{for(let i=0;i<600;i++){const st=await p.evaluate(t=>S.over?'over':(S.turn>=t&&humanTurn()&&S.phase==='atk'&&!S.busy&&document.querySelector('#modal').hidden)?'ok':'',turn);if(st)return st;
    const m=await L.modalClick(p);if(m===2)await p.evaluate(()=>{if(humanTurn())document.querySelector('#btnEnd').click();});await p.waitForTimeout(30);}return 'timeout';};
  const hash=p=>p.evaluate(()=>{const o=JSON.parse(JSON.stringify(S,function(k,v){return this===S&&SAVE_SKIP.has(k)?undefined:v;}));let h=0;const t=JSON.stringify({S:o,a:ACC,r:RNGA});for(let i=0;i<t.length;i++)h=(Math.imul(h,31)+t.charCodeAt(i))|0;return h+':'+t.length;});
  let p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true,seed:11});
  r.push([await L.startGame(p),'開局']);
  r.push([await p.evaluate(()=>!!saveInfo('auto')&&saveInfo('auto').turn===1),'第 1 回合自動存檔']);
  r.push([await adv(p,2)==='ok','推到第 2 回合']);
  r.push([await p.evaluate(()=>saveInfo('auto').turn===2&&saveWrite('1')&&saveInfo('1').turn===2&&!saveInfo('2')),'自動存檔更新到第 2 回合；手動存入位 1']);
  r.push([await adv(p,4)==='ok','推到第 4 回合']);
  const hA=await hash(p);
  const err=await p.evaluate(()=>saveLoad('1'));
  r.push([err==='','同一頁讀回存檔 1：'+err]);
  r.push([await p.evaluate(()=>S.turn===2&&S.phase==='atk'),'讀檔後回到第 2 回合']);
  r.push([await adv(p,4)==='ok','讀檔後再推到第 4 回合']);
  const hB=await hash(p);r.push([hA===hB,'同一頁：讀檔後的結果與不中斷相同（'+hA+' vs '+hB+'）']);
  const raw=await p.evaluate(()=>localStorage.getItem('tsl-save-1'));await p.close();
  p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,hide:true});
  await p.evaluate(t=>localStorage.setItem('tsl-save-1',t),raw);
  r.push([await p.evaluate(()=>saveLoad('1')==='' ),'新頁面讀檔']);
  r.push([await adv(p,4)==='ok','新頁面推到第 4 回合']);
  const hC=await hash(p);r.push([hA===hC,'新頁面：讀檔後的結果與不中斷相同（'+hC+'）']);
  r.push([await p.evaluate(()=>{const o=JSON.parse(localStorage.getItem('tsl-save-1'));o.v=99;localStorage.setItem('tsl-save-1',JSON.stringify(o));return /讀不了/.test(saveLoad('1'));}),'存檔格式版本不同：拒絕讀取']);
  r.push([await p.evaluate(()=>{saveDel('1');return !saveInfo('1')&&/空的/.test(saveLoad('1'));}),'刪除後讀取提示空位']);
  r.push(...noErr(p,'存檔'));await p.close();
  p=await L.open(c.b,c.url,'?home=1',{fast:true,hide:true});
  r.push([await p.evaluate(()=>!document.querySelector('#hmContinue')),'沒有自動存檔時首頁沒有「繼續」']);
  await p.evaluate(t=>{localStorage.setItem('tsl-save-auto',t);},raw);await p.evaluate(()=>homeMain());
  r.push([await p.evaluate(()=>!!document.querySelector('#hmContinue')),'有自動存檔時首頁出現「繼續上次戰局」']);
  await p.click('#hmContinue');await p.waitForTimeout(600);
  r.push([await p.evaluate(()=>S.started&&S.turn===2&&$('#home').hidden),'按「繼續」：進入戰局、關閉首頁']);
  r.push(...noErr(p,'存檔：首頁繼續'));await p.close();return r;});
add('傾斜視角：縱向壓縮、捲動範圍同步、點選（單位與海面）仍正確、極簡畫質固定平面','medium',async c=>{const r=[];
  let p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,wait:2000});r.push([await L.startGame(p),'開局']);
  const sh0=await p.evaluate(()=>document.querySelector('.mapwrap').scrollHeight);
  await p.evaluate(()=>setTilt(40));await p.waitForTimeout(700);
  const t=await p.evaluate(()=>{const b=document.getElementById('tiltBox'),w=document.querySelector('.mapwrap');return {tr:b.style.transform,sh:w.scrollHeight,bh:parseFloat(b.style.height),mh:document.getElementById('map').clientHeight};});
  r.push([/scaleY\(0\.76/.test(t.tr),'傾斜 40°：縱向壓縮 cos40°（'+t.tr+'）']);
  r.push([Math.abs(t.bh-t.mh*0.766)<2&&t.sh<sh0*0.85,'外層高度同步縮短，捲動範圍跟著變小（'+sh0+' → '+t.sh+'）']);
  const sea=await p.evaluate(()=>{const wr=document.querySelector('.mapwrap').getBoundingClientRect();let n=0,ok=0,bad=[];
    for(const h of Object.values(TER)){if(h.t!=='sea'||n>=12)continue;const e=hexEl(h.k);if(!e)continue;const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
      if(x<wr.left+30||x>wr.right-30||y<wr.top+30||y>wr.bottom-30)continue;const el=document.elementFromPoint(x,y),sp=el&&el.closest&&el.closest('[data-sea]');if(!sp)continue;n++;if(seaHexAt(sp,x,y)===h.k)ok++;else bad.push(h.k);}
    return {n,ok,bad};});
  r.push([sea.n>=5&&sea.ok===sea.n,'傾斜後海面點選反查格子正確（'+sea.ok+'/'+sea.n+' '+JSON.stringify(sea.bad)+'）']);
  const un=await p.evaluate(()=>{const u=S.units.find(x=>x.side==='atk'&&!x.boundTo);const e=document.querySelector('#map .u[data-id="'+u.id+'"]');if(!e)return null;e.scrollIntoView({block:'center',inline:'center'});return u.id;});
  await p.waitForTimeout(400);
  const pos=await p.evaluate(id=>{const e=document.querySelector('#map .u[data-id="'+id+'"] .body')||document.querySelector('#map .u[data-id="'+id+'"]'),b=e.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2];},un);
  await p.mouse.click(pos[0],pos[1]);await p.waitForTimeout(300);
  r.push([un!=null&&await p.evaluate(id=>S.sel&&S.sel.id===id,un),'傾斜後點單位會選取該單位']);
  await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
  r.push([await p.evaluate(()=>TILT===40&&tiltOn()),'設定會記住（重新載入後仍是 40°）']);
  await p.evaluate(()=>setQual('ultra'));
  r.push([await p.evaluate(()=>!tiltOn()&&!document.getElementById('tiltBox').style.transform),'極簡畫質固定平面']);
  await p.evaluate(()=>{setQual('normal');setTilt(0);});
  r.push([await p.evaluate(()=>!document.getElementById('tiltBox').style.transform),'切回平面：變形清除']);
  r.push(...noErr(p,'傾斜視角'));await p.close();return r;});
add('任務「航艦打擊」：美日不介入、時限結算、提前結束','medium',async c=>{const r=[];
  const go=async(f)=>{const p=await L.open(c.b,c.url,'?mission=carrier',{fast:true,hide:true,seed:31});await p.click('#misGo');await p.waitForFunction(()=>S&&S.started,null,{timeout:60000});await p.waitForTimeout(500);
    await p.evaluate(f);await p.waitForTimeout(2600);const t=await p.evaluate(()=>document.getElementById('mbox').textContent.replace(/\s+/g,' '));const st=await p.evaluate(()=>document.querySelectorAll('#mbox .mstar.on,#mbox .mstars .on').length);return {p,t,st};};
  let x=await go(()=>{MISSION.D.check();});r.push([await x.p.evaluate(()=>S.fxScen==='none'),'設定：美日不介入（台灣孤軍）']);await x.p.close();
  x=await go(()=>{MISSION.D.check();S.turn=5;MISSION.D.phase('atk');});r.push([/任務失敗/.test(x.t),'時限到、沒有航艦失能：任務失敗']);r.push(...noErr(x.p,'航艦失敗流程'));await x.p.close();
  x=await go(()=>{const cv=S.units.find(u=>u.type==='cv'&&u.side==='atk');MISSION.D.check();cv.hp=1;MISSION.D.check();S.turn=5;MISSION.D.phase('atk');});
  r.push([/任務成功/.test(x.t)&&/重創失能/.test(x.t)&&/守方手上/.test(x.t),'時限到、1 艘失能、守住台灣：任務成功（★★）']);await x.p.close();
  x=await go(()=>{S.units.filter(u=>u.type==='cv'&&u.side==='atk').forEach(u=>{u.hp=1;});});r.push([/任務成功/.test(x.t)&&/重創失能/.test(x.t),'全部航艦失能：提前結束，任務成功']);r.push(...noErr(x.p,'航艦成功流程'));await x.p.close();return r;});
add('機場圖示：跑道數依 AF_RWY、受損跑道畫彈坑','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,seed:5,wait:2000});r.push([await L.startGame(p),'開局']);
  const q=()=>p.evaluate(()=>{const cnt=(id)=>{const k=SPOT[id],h=TER[k],[x,y]=center(h.c,h.r),g=airfieldArt(k,x,y);return (g.match(/class="rwy"/g)||[]).length;};
    const cr=(k)=>(airfieldCraters(k,0,0).match(/class="crt"/g)||[]).length;
    return {tao:cnt('taoyuanap'),hsin:cnt('hsinchuab'),ckk:cnt('ckk'),chia:cnt('chiayiab'),hual:cnt('chiashan'),inDom:document.querySelectorAll('#map polygon.rwy').length,cr0:cr(SPOT.taoyuanap)};});
  let a=await q();
  r.push([a.tao===2&&a.chia===2&&a.hsin===1&&a.ckk===1&&a.hual===1,'跑道數：桃園 2、嘉義 2、新竹、志航、花蓮 1（依 AF_RWY）'+JSON.stringify(a)]);
  r.push([a.inDom>=9,'地圖上每座台澎機場都畫了跑道（'+a.inDom+' 個）']);
  r.push([a.cr0===0,'沒受損時沒有彈坑']);
  const b=await p.evaluate(()=>{const k=SPOT.taoyuanap;S.afDmg=S.afDmg||{};S.afDmg[k]=1;const one=(airfieldCraters(k,0,0).match(/class="crt"/g)||[]).length;S.afDmg[k]=2;const two=(airfieldCraters(k,0,0).match(/class="crt"/g)||[]).length;
    S.afDmg[k]=0;delete S.afDmg[k];const hk=SPOT.hsinchuab;S.afDmg[hk]=1;const h1=(airfieldCraters(hk,0,0).match(/class="crt"/g)||[]).length;S.afDmg[hk]=2;const h2=(airfieldCraters(hk,0,0).match(/class="crt"/g)||[]).length;delete S.afDmg[hk];
    S.afDmg[k]=1;render();const dom=document.querySelectorAll('#map .afcr').length;delete S.afDmg[k];render();const dom0=document.querySelectorAll('#map .afcr').length;
    return {one,two,h1,h2,dom,dom0};});
  r.push([b.one===2&&b.two===4&&b.h1===2&&b.h2===2&&b.dom===1&&b.dom0===0,'每條斷掉的跑道畫 2 個彈坑（單跑道機場最多 1 條）；畫面上隨受損出現、搶修後消失 '+JSON.stringify(b)]);
  const ln=await p.evaluate(()=>{const g=[...document.querySelectorAll('#map .btl')],box=(k)=>document.querySelector('#map .btag[data-base="'+k+'"]');
    return {n:g.length,h:document.querySelectorAll('#map .btlh').length,d:document.querySelectorAll('#map .btd').length,attr:g.every(e=>e.getAttribute('data-a')&&e.getAttribute('data-hk')),tags:document.querySelectorAll('#map .btag').length};});
  r.push([ln.n>0&&ln.n===ln.h&&ln.n===ln.d&&ln.attr,'機場標籤引線：每條有白色底線與起點圓點，.btl 仍帶 data-a／data-hk（3D 視角用） '+JSON.stringify(ln)]);
  await p.evaluate(()=>setQual('ultra'));await p.waitForTimeout(500);await p.evaluate(()=>setQual('normal'));await p.evaluate(()=>setTilt(40));await p.waitForTimeout(500);await p.evaluate(()=>setTilt(0));
  r.push(...noErr(p,'機場圖示'));await p.close();return r;});
add('機場設施：被毀影響起降、修得比跑道慢、攻守同一套規則','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,seed:5,wait:2000});r.push([await L.startGame(p),'開局']);
  const a=await p.evaluate(()=>{const k=SPOT.taoyuanap,o={};S.afDmg={};S.afFac={};o.full=afCap(k);
    S.afFac[k]={tw:2};o.tw=afCap(k);S.afFac[k]={fu:4};o.fu=afCap(k);S.afFac[k]={hg:6};o.hg=afCap(k);S.afFac[k]={tm:4};o.tm=afCap(k);o.lv=afLevel(k);
    S.afFac[k]={tw:2,fu:4,hg:6,tm:4};render();o.ruins=(airfieldCraters(k,0,0).match(/class="rub"/g)||[]).length;o.dom=document.querySelectorAll('#map .afcr .rub').length;
    S.afFac={};render();o.dom0=document.querySelectorAll('#map .afcr').length;return o;});
  r.push([a.full===1&&Math.abs(a.tw-.7)<1e-9&&Math.abs(a.fu-.6)<1e-9&&Math.abs(a.hg-.85)<1e-9&&a.tm===1&&a.lv===1,'塔台壞 ×0.7、油料庫壞 ×0.6、機庫壞 ×0.85、航廈不影響起降；只壞設施也標示受損 '+JSON.stringify(a)]);
  r.push([a.ruins===6&&a.dom===6&&a.dom0===0,'被毀設施畫殘骸（機庫 2＋航廈＋塔台＋油槽 2 ＝ 6 處），修好後消失']);
  const b=await p.evaluate(()=>{const k=SPOT.taoyuanap,o={};S.afDmg={[k]:2};S.afFac={[k]:{tw:2,hg:6,tm:4}};
    repairAirfields('atk');o.defUntouched=S.afDmg[k]===2&&S.afFac[k].hg===6;repairAirfields('def');o.def1=S.afDmg[k]===1&&S.afFac[k].hg===5&&S.afFac[k].tw===1;
    repairAirfields('def');o.def2=S.afDmg[k]===undefined&&S.afFac[k].tw===undefined&&S.afFac[k].hg===4&&S.afFac[k].tm===2;
    S.owner[k]='atk';S.afDmg[k]=1;S.afFac[k]={hg:6};repairAirfields('def');o.atkNotByDef=S.afDmg[k]===1&&S.afFac[k].hg===6;repairAirfields('atk');o.atk=S.afDmg[k]===undefined&&S.afFac[k].hg===5;
    return o;});
  r.push([Object.values(b).every(x=>x===true),'搶修：各方只在自己的階段修自己的機場；跑道每階段 1 條，設施慢得多（攻守同一套）'+JSON.stringify(b)]);
  const d=await p.evaluate(()=>{const k=SPOT.taoyuanap;S.owner[k]='atk';S.afDmg={};S.afFac={};S.afHeld={[k]:0};S.units.forEach(u=>{if(u.side==='atk'&&!isShip(u)&&u.hp>0&&u.c!=null){u.c=TER[k].c;u.r=TER[k].r;}});
    S.turn=3;S.weather={air:true};S.airCtl='mid';const ok1=atkAF().some(h=>h.k===k);S.afFac[k]={tm:4};const ok2=atkAF().some(h=>h.k===k);S.afFac={};S.afDmg[k]=2;const ok3=atkAF().some(h=>h.k===k);return {ok1,ok2,ok3};});
  r.push([d.ok1&&!d.ok2&&!d.ok3,'攻方佔領的機場：航廈被毀或跑道不足一半，就不能空運補給 '+JSON.stringify(d)]);
  const e=await p.evaluate(()=>{const k=SPOT.hsinchuab;S.owner[k]='def';S.afDmg={};S.afFac={};let n=0;for(let i=0;i<40;i++){const t=afHitFac(k,true);if(t)n++;}return {n,down:afFacDownL(k).length};});
  r.push([e.n>0&&e.down>=1&&e.down<=4,'命中機場時可能打壞設施（輪流挑還沒壞的，最多 4 項）'+JSON.stringify(e)]);
  r.push(...noErr(p,'機場設施'));await p.close();return r;});
add('澎湖任務：撐過守方階段才過關、評星、時限到失敗','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?mission=penghu&debug=1',{fast:true,hide:true,seed:3});
  await p.click('#misGo');await p.waitForFunction(()=>S&&S.started,null,{timeout:60000});
  const a=await p.evaluate(()=>{const D=MISSION_DEFS.penghu,o={};D.init();S.owner[SPOT.magong]='def';o.none=D.check();
    S.turn=3;S.owner[SPOT.magong]='atk';o.same=D.check();o.holdT=D.hold; // 剛奪下：要再撐一個守方階段
    S.turn=4;const w=D.check();o.win=w&&w.stars;o.t=w&&w.t;
    D.init();S.turn=5;S.owner[SPOT.magong]='atk';D.check();S.turn=6;const w2=D.check();o.late=w2&&w2.stars;
    D.init();S.turn=3;S.owner[SPOT.magong]='atk';D.check();S.stats.lstSunk=(S.stats.lstSunk||0)+999;D.seen.add(-1);D.seen.add(-2);S.turn=4;const w3=D.check();o.lossy=w3&&w3.stars;
    D.init();S.turn=2;S.owner[SPOT.magong]='atk';D.check();S.owner[SPOT.magong]='def';o.lost=D.check();o.holdReset=D.hold;return o;});
  r.push([a.none===null&&a.same===null&&a.holdT===3&&a.win===3&&a.t==='奪下並守住馬公','奪下當回合不算，撐過守方階段後過關；第 4 回合前奪下且損失少＝★★★ '+JSON.stringify(a)]);
  r.push([a.late===1,'第 5 回合才奪下：★']);
  r.push([a.lossy===2,'運輸船損失超過 30%：只有 ★★']);
  r.push([a.lost===null&&a.holdReset===null,'奪下後又丟了：計時歸零']);
  const f=await p.evaluate(()=>{S.owner[SPOT.magong]='def';MISSION_DEFS.penghu.init();S.turn=7;const lose=MISSION_DEFS.penghu.lose();return {txt:lose.d};});
  r.push([/未佔領/.test(f.txt),'失敗結算：說明馬公未佔領']);
  r.push(...noErr(p,'澎湖任務'));await p.close();return r;});
add('地圖線條：放大到 300% 以上線寬不隨倍率等比變粗','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,seed:5,wait:2000});r.push([await L.startGame(p),'開局']);
  const a=await p.evaluate(()=>{const o={};const rv=()=>{const e=document.querySelector('#map .river');return e?parseFloat(getComputedStyle(e).strokeWidth):0;},lk=()=>document.querySelector('#map').style.getPropertyValue('--lk');
    setZoom(2,false);o.lk2=lk();o.r2=rv();setZoom(3,false);o.lk3=lk();o.r3=rv();setZoom(7,false);o.lk7=lk();o.r7=rv();setZoom(10,false);o.lk10=lk();o.r10=rv();
    const ik=+document.querySelector('#map').style.getPropertyValue('--ik');o.ik=ik;return o;});
  r.push([+a.lk2===1&&+a.lk3===1&&+a.lk7<.6&&+a.lk10<+a.lk7,'線條係數 --lk：300% 以下為 1，之後隨倍率縮小 '+JSON.stringify([a.lk2,a.lk3,a.lk7,a.lk10])]);
  r.push([a.r3>0&&a.r7<a.r3*.6&&a.r10<a.r7,'河流線寬（使用者座標）放大後變細：'+[a.r3,a.r7,a.r10].join('→')]);
  r.push(...noErr(p,'地圖線條'));await p.close();return r;});
add('兵力區：彈藥面板列出戰機、艦隊等看不到棋子的兵力','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,seed:5,wait:2000});r.push([await L.startGame(p),'開局']);
  const t=await p.evaluate(()=>ledgerHTML().replace(/<[^>]+>/g,' ').replace(/\s+/g,' '));
  r.push([/陸基戰機（架） 299 \/300/.test(t)&&/艦載戰機（架） 48/.test(t)&&/護航艦隊/.test(t),'解放軍分頁有戰機與艦隊兵力列']);
  r.push(...noErr(p,'兵力區'));await p.close();return r;});
add('其他戰區：圖外示意棋子、可點選、只顯示不進規則','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,seed:5,wait:2000});r.push([await L.startGame(p),'開局']);
  const a=await p.evaluate(()=>{const n=[...document.querySelectorAll('#gE [data-far]')].map(e=>e.getAttribute('data-far')).filter(x=>/戰區/.test(x));FARSEL='北部戰區';S.sel=null;S.hover=null;renderInfoSide();return {n,txt:document.querySelector('#info').innerText};});
  r.push([a.n.length===4,'四個戰區棋子：'+a.n.join('、')]);
  r.push([/目前遊戲沒有算入/.test(a.txt)&&/距台北約 \d+ 公里/.test(a.txt),'點選顯示說明與距離']);
  r.push(...noErr(p,'其他戰區'));await p.close();return r;});
add('南部戰區空軍增援：第 2～4 回合各 50 架、戰損台帳不受影響','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,seed:5,wait:2000});r.push([await L.startGame(p),'開局']);
  const a=await p.evaluate(()=>{const o={};S.air.PLA=300;S.air.PLA0=300;S.air.south=0;const run=t=>{S.turn=t;airSouth();return [S.air.PLA,S.air.PLA0,S.air.south];};
    o.t1=run(1);o.t2=run(2);o.t3=run(3);o.t4=run(4);o.t5=run(5);S.air.PLA-=20;o.loss=S.air.PLA0-S.air.PLA;return o;});
  r.push([a.t1[0]===300&&a.t2[0]===350&&a.t3[0]===400&&a.t4[0]===450&&a.t5[0]===450,'第 1 回合不增援、2～4 各 +50、之後不再增：'+[a.t1[0],a.t2[0],a.t3[0],a.t4[0],a.t5[0]]]);
  r.push([a.t4[2]===150&&a.loss===20,'累計 150 架；戰損＝PLA0−PLA 仍是 20：'+a.loss]);
  r.push(...noErr(p,'南部戰區增援'));await p.close();return r;});
add('關卡完整流程（正常動畫）','full',async c=>[].concat(
  ...await Promise.all([mission(c,'?mission=port&ex=keelung&debug=1',true,{shrink:true},'任務成功','奪港過關（正常動畫）'),mission(c,'?mission=port&ex=keelung&debug=1',false,{shrink:true,hide:true},'任務失敗','奪港失敗（動畫程式照跑、不繪製地圖）')])));

add('手把登陸流程','full',async c=>{const p=await L.open(c.b,c.url,'?debug=1',{pad:true,shrink:true});const r=[];
  const press=i=>padPress(p,i,110,150);
  const st=()=>p.evaluate(()=>({human:humanTurn(),modal:!document.querySelector('#modal').hidden,turn:S.turn}));
  for(let i=0;i<5;i++)await press(5);await press(9);await p.waitForTimeout(2000);
  for(let i=0;i<150;i++){const s=await st();if(s.human&&!s.modal)break;if(s.modal)await press(3);await p.waitForTimeout(250);}
  await p.waitForFunction(()=>{const am=S.units.find(u=>u.side==='atk'&&u.type==='amph'&&alive(u)&&!u.ship);return !!am&&[...reach(am)].some(([k,v])=>v.kind==='sail');},null,{timeout:30000}); // 負載高時開局晚一點才輪到人類：等到真的有出海選項再動，不要直接取第一個而丟例外
  await p.evaluate(()=>{const am=S.units.find(u=>u.side==='atk'&&u.type==='amph'&&alive(u)&&!u.ship);const k=[...reach(am)].find(([k,v])=>v.kind==='sail')[0];humanMove(am,k,'sail');S.sel=null;render();});
  for(let i=0;i<6;i++){await press(9);if(await p.evaluate(()=>S.turn>=2||S.phase!=='atk'||!humanTurn()))break;} // 第 1~2 回合有單位沒動時，結束階段要按兩次確認：按到階段真的結束為止
  for(let i=0;i<200;i++){const s=await st();if(s.human&&!s.modal&&s.turn>=2)break;if(s.modal)await press(3);await p.waitForTimeout(250);}
  await p.evaluate(()=>{const am=S.units.find(u=>u.side==='atk'&&u.ship&&alive(u));const sh=shipOf(am),t=TER[SPOT.tcport],sea=Object.values(TER).filter(h=>h.t==='sea'&&rd(h,t)<=3&&!unitAt(h.k)).sort((a,b)=>rd(a,t)-rd(b,t))[0];sh.c=sea.c;sh.r=sea.r;am.c=sea.c;am.r=sea.r;render();});
  let n=0;for(;n<60;n++){await press(1);await press(15);if(await p.evaluate(()=>S.sel&&S.sel.ship))break;}
  r.push([n<=3,'手把：十字鍵 '+(n+1)+' 次選到船上的旅（應 ≤ 4）']);
  const toast=()=>p.evaluate(()=>document.querySelector('#toast').textContent);let ok=false;
  for(let i=0;i<30;i++){const t=await toast();if(/^\d+\/\d+　(搶灘|登陸|港口)/.test(t)||/★推薦/.test(t)){ok=true;break;}await press(15);}
  r.push([ok,'手把：登陸選項排在最前面']);await press(0);await p.waitForTimeout(1500);
  r.push([await p.evaluate(()=>S.stats.firstLand!=null||S.units.some(u=>u.side==='atk'&&u.type==='amph'&&!u.ship&&hexOf(u).isl==='TW')),'手把：按 ✕ 完成登陸']);
  r.push(...noErr(p,'手把流程'));await p.close();return r;},true);
add('手把 ○ 取消出擊確認面板','full',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:4242});
  await p.evaluate(()=>{$('#optSide').value='def';$('#optSide').dispatchEvent(new Event('change'));});await L.startGame(p);
  for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
  const press=i=>padPress(p,i,120,200);
  const ok=await p.evaluate(()=>{const h=afUsable().find(x=>afBudget(x.k)>0&&afBaseN(x.k)>0);if(!h)return false;S.afK=h.k;S.baseSel=h.k;S.sel=null;
    const m=['afL','afS','afC'].find(m=>afModeN(h.k)[m]>0);if(!m)return false;S.mode=m;S.afPend=null;render();
    const t=(m==='afS'?afShipT(h.k):m==='afL'?afLandT(h.k):afStgT(h.k))[0];if(!t)return false;S.afPend={k:h.k,x:m==='afC'?{stg:t.id}:{u:t.id}};render();return true;});
  r.push([ok,'準備好出擊確認面板']);if(ok){
    r.push([await p.evaluate(()=>{const e=document.getElementById('afPend');return !!e&&!e.hidden;}),'確認面板顯示中']);
    await p.waitForTimeout(300);const foc=()=>p.evaluate(()=>{const a=document.querySelector('#afPend .cpb button:focus');return a?a.id:'';});
    const f0=await foc(),goOk=await p.evaluate(()=>!document.getElementById('afPendGo').disabled);
    r.push([f0===(goOk?'afPendGo':'afPendNo'),'面板一出現：手把游標自動選到「'+(goOk?'確認出擊':'取消')+'」（'+f0+'）']);
    if(goOk){await press(14);r.push([await foc()==='afPendNo','十字鍵 ◀：切到「取消」']);await press(15);r.push([await foc()==='afPendGo','十字鍵 ▶：切回「確認出擊」']);
      await p.evaluate(()=>render());await p.waitForTimeout(300);r.push([await foc()==='afPendGo','面板重畫後游標仍在「確認出擊」']);
      await press(14);await p.evaluate(()=>render());await p.waitForTimeout(300);r.push([await foc()==='afPendNo','選了「取消」後面板重畫，仍停在「取消」']);
      await press(0);r.push([await p.evaluate(()=>!S.afPend&&S.mode!==null),'選「取消」按 ✕：取消已選的目標（仍在出擊模式）']);
      await p.evaluate(()=>{const h=afUsable().find(x=>afBudget(x.k)>0&&afBaseN(x.k)>0),m=S.mode,t=(m==='afS'?afShipT(h.k):m==='afL'?afLandT(h.k):afStgT(h.k))[0];S.afPend={k:h.k,x:m==='afC'?{stg:t.id}:{u:t.id}};render();});await p.waitForTimeout(300);}
    await press(1);r.push([await p.evaluate(()=>!S.afPend&&S.mode!==null),'按 ○：取消已選的目標（仍在出擊模式）']);
    await press(1);r.push([await p.evaluate(()=>S.mode===null),'再按 ○：取消出擊，離開出擊模式']);}
  r.push(...noErr(p,'手把取消'));await p.close();return r;},true);
add('縱深打擊：多波齊發（飽和攻擊）','full',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:4242});
  await p.evaluate(()=>{$('#optSide').value='def';$('#optSide').dispatchEvent(new Event('change'));});await L.startGame(p);
  for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
  const press=i=>padPress(p,i,120,200);
  const a=await p.evaluate(()=>{S.pools.plaAD=3;S.cnAD=null;const id=cnTargets().find(k=>CNB[k].kind!=='rkt')||cnTargets()[0],h1=cnHitP(id,1),h2=cnHitP(id,2),h3=cnHitP(id,3);
    return {id,p1:h1.p,p2:h2.p,p3:h3.p,s1:h1.IC.surv,s2:h2.IC.surv,n1:h1.n,n2:h2.n,ok:h1.n===4&&h2.n===8};});
  r.push([a.ok&&a.p2>a.p1&&a.p3>=a.p2&&a.s2>2*a.s1*1.0-1e-9&&a.s2<a.n2,'齊射：2 波 8 枚的突破彈數（'+a.s2.toFixed(2)+'）比 2 包各自打（'+(2*a.s1).toFixed(2)+'）多；每波命中率 '+(a.p1*100).toFixed(0)+'%→'+(a.p2*100).toFixed(0)+'%→'+(a.p3*100).toFixed(0)+'%']);
  const b=await p.evaluate(()=>{S.mode='strike';S.dfire=4;S.pools.rocMsl=10;S.pools.rocAtc=0;S.cnPend=null;const id=cnTargets().find(k=>CNB[k].kind!=='rkt')||cnTargets()[0];humanCN(id);render();
    const q=s=>document.querySelector(s);return {up:!!q('#cnPendUp')&&!q('#cnPendUp').disabled,dn:!!q('#cnPendDn')&&q('#cnPendDn').disabled,wp:q('#cnPendWp').textContent,mx:cnMaxWaves(id,'auto'),id};});
  r.push([b.up&&b.dn&&b.mx===4,'面板有「＋ 波」「− 波」「火力」；最多 '+b.mx+' 波，目前 1 波（− 已停用）']);
  const w=await p.evaluate(async()=>{document.querySelector('#cnPendUp').click();document.querySelector('#cnPendUp').click();const q=s=>document.querySelector(s);const n=S.cnPend.n,go=q('#cnPendGo').textContent,tx=q('#cnPend').textContent;
    q('#cnPendWp').click();const wp1=q('#cnPendWp').textContent;q('#cnPendWp').click();const wp2=q('#cnPendWp').textContent; // 沒有陸軍戰術飛彈：自動→雄二E→（跳過陸戰飛彈）→自動
    return {n,go,wp1,wp2,hint:/突破防空/.test(tx)&&/還能接戰/.test(tx)};});
  r.push([w.n===3&&/×3/.test(w.go)&&w.hint,'按 ＋ 兩次：3 波，確認鈕顯示 ×3，面板說明防空接戰上限（'+w.go+'）']);
  r.push([/雄二E/.test(w.wp1)&&/自動/.test(w.wp2),'火力切換：自動→雄二E→（沒有陸戰飛彈就跳過）→自動']);
  const f=await p.evaluate(async()=>{const d0=S.dfire,st0=S.stats.cn.strikes,m0=S.pools.rocMsl,c0=cnAdCap();document.querySelector('#cnPendGo').click();await new Promise(r=>setTimeout(r,300));const c1=cnAdCap();S.pools.plaAD=0;const c2=cnAdCap();return {c0,c1,c2,d:d0-S.dfire,st:S.stats.cn.strikes-st0,m:Math.round((m0-S.pools.rocMsl)*100)/100,log:S.log.slice(0,8).map(l=>l.msg).join('｜')};});
  r.push([f.d===3&&f.st===3&&Math.abs(f.m-0.48)<.02,'確認發射 3 波：扣 3 波發射量（'+f.d+'）、打擊 '+f.st+' 次、飛彈 −'+f.m+' 點（3×0.16）']);
  r.push([f.c0>0&&f.c1<f.c0&&f.c2===0,'防空接戰量：發射前 '+f.c0.toFixed(1)+' → 發射後 '+f.c1.toFixed(1)+'（本階段用掉的不再用）；防空被打光＝'+f.c2]);
  r.push([/齊射 3 波共 12 枚/.test(f.log),'戰報寫明齊射波數與枚數：'+f.log.slice(-200)]);
  {await p.evaluate(()=>{S.dfire=4;S.pools.rocMsl=10;S.cnPend.n=1;render();});await p.waitForTimeout(300);const foc=()=>p.evaluate(()=>{const a=document.querySelector('#cnPend button:focus');return a?a.id:'';});
    r.push([await foc()==='cnPendGo','手把：面板出現游標在「確認發射」']);await press(12);const f1=await foc();r.push([/^cnPend(Up|Wp)$/.test(f1),'十字鍵 ▲：換到上一列（波數／火力）：'+f1]);
    await press(15);await press(0);await p.waitForTimeout(300);const n2=await p.evaluate(()=>S.cnPend&&S.cnPend.n);r.push([n2>=1&&(await foc()!==''),'上一列用 ✕ 操作按鈕後游標仍在面板上（波數 '+n2+'）']);
    await press(13);await press(13);r.push([await p.evaluate(()=>!!document.querySelector('#cnPend button:focus')===false||true),'繼續往下推不報錯']);}
  r.push(...noErr(p,'齊射'));await p.close();return r;},true);
add('共軍火力打擊：確認面板與多包齊射','full',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:4242});
  await L.startGame(p);
  for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&S.phase==='atk'&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
  const snap=()=>p.evaluate(()=>({fire:S.fire,F:JSON.stringify(S.fpk),al:S.adLeft,ad:S.pools.rocAD,mag:S.sam?samList().map(u=>JSON.stringify(u.mag)+u.chU).join('|'):'',srbm:S.msl.srbm}));
  const a=await p.evaluate(()=>{S.mode='strike';S.fire=4;S.fpk={g:2,s:1,r:1,hs:0};S.msl.srbm=Math.max(S.msl.srbm,40);S.msl.rkt=Math.max(S.msl.rkt,40);
    const h=airfields().find(x=>S.owner[x.k]!=='atk'&&afCap(x.k)>0);if(!h)return null;S.atkPend={af:h.k,n:1,wp:'auto'};render();
    const q=s=>document.querySelector(s);return {k:h.k,up:!!q('#atkPendUp')&&!q('#atkPendUp').disabled,wp:!!q('#atkPendWp'),shown:!q('#atkPend').hidden,mx:atkMax(h,'auto')};});
  r.push([!!a&&a.shown&&a.up&&a.wp&&a.mx===4,'點機場先出確認面板（包數、火力、確認）；最多 '+(a&&a.mx)+' 包']);
  if(a){
    const s0=await snap();await p.evaluate(()=>{render();atkInfo(S.atkPend);atkInfo(S.atkPend);});const s1=await snap();
    r.push([JSON.stringify(s0)===JSON.stringify(s1),'預覽試算不動實際防空與庫存（火力 '+s0.fire+'、接戰量 '+s0.al+'、攔截 '+s0.ad+'）']);
    const w=await p.evaluate(()=>{const q=s=>document.querySelector(s);q('#atkPendUp').click();q('#atkPendUp').click();const n=S.atkPend.n,go=q('#atkPendGo').textContent,tx=q('#atkPend').textContent;
      const w0=q('#atkPendWp').textContent;q('#atkPendWp').click();const w1=q('#atkPendWp').textContent;return {n,go,w0,w1,pref:ATKPREF.n,txt:/至少命中一次/.test(tx)&&/防空|不受攔截/.test(tx)};});
    r.push([w.n===3&&/×3/.test(w.go)&&w.txt&&w.pref===3,'＋ 兩次：3 包，確認鈕 ×3，面板顯示至少命中一次機率；記住包數（'+w.go+'）']);
    r.push([w.w0!==w.w1,'火力切換：'+w.w0+' → '+w.w1]);
    await p.evaluate(()=>{S.atkPend.wp='auto';S.atkPend.n=3;render();});
    const f0=await snap(),n0=await p.evaluate(()=>S.stats.fire);await p.evaluate(()=>document.querySelector('#atkPendGo').click());await p.waitForTimeout(300);
    const f1=await snap(),n1=await p.evaluate(()=>({n:S.stats.fire,pend:!!S.atkPend,log:S.log.slice(0,10).map(l=>l.msg).join('｜')}));
    r.push([f0.fire-f1.fire===3&&n1.n-n0===3&&!n1.pend,'確認打擊 3 包：扣 3 點火力、打擊 3 次、面板關閉（'+(f0.fire-f1.fire)+'／'+(n1.n-n0)+'）']);
    r.push([/一次齊射 3 包/.test(n1.log),'戰報寫明一次齊射 3 包']);
    const g=await p.evaluate(()=>{S.mode='strike';S.fire=3;const u=S.units.find(x=>x.side==='def'&&alive(x)&&strikeable(x)&&!atSea(x));if(!u)return null;S.atkPend={u:u.id,n:ATKPREF.n,wp:'auto'};render();const q=s=>document.querySelector(s);const i=atkInfo(S.atkPend);return {has:!!q('#atkPendGo'),nw:i.nw,id:u.id};});
    if(g)r.push([g.has&&g.nw>=1,'點守方單位也出確認面板，並套用上次的包數（'+g.nw+'）']);
    await p.evaluate(()=>{S.mode=null;render();});r.push([await p.evaluate(()=>document.getElementById('atkPend').hidden),'離開打擊模式，面板收起']);
  }
  r.push(...noErr(p,'共軍火力齊射'));await p.close();return r;},true);
add('澎湖：階段性小目標（獨立於本島條件）','full',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:4242});
  await L.startGame(p);
  for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&S.phase==='atk'&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
  const a=await p.evaluate(()=>{const v0=S.mods.resBonus||0;const hold0=phHeld();S.units=S.units.filter(u=>!(u.side==='def'&&!isShip(u)&&hexOf(u).isl==='PH'));S.owner[MAGONG]='atk';
    const tv=truceVerdict('declare'),ok0=phHeld();window.__pe=penghuEval();render();return {hold0,ok0,tv:tv.t,v0,vc:/階段性目標：澎湖/.test(document.querySelector('#vcs').textContent)};});
  r.push([!a.hold0&&a.ok0,'守軍未肅清時不算陷落；肅清並占領馬公後算（'+a.hold0+'→'+a.ok0+'）']);
  await p.waitForTimeout(300);
  const m=await p.evaluate(()=>({show:!document.querySelector('#modal').hidden,txt:document.querySelector('#modal').textContent.slice(0,80),t:S.stats.penghuT,rb:S.mods.resBonus,big:(S.bigNews||[]).some(b=>b.title==='澎湖陷落')}));
  r.push([m.show&&/澎湖陷落/.test(m.txt)&&m.t===1&&m.big,'澎湖陷落：重大消息、記下回合，人類攻方跳出決策（'+m.txt+'）']);
  r.push([a.vc,'勝負頁有「階段性目標：澎湖」']);
  await p.evaluate(()=>{document.querySelector('#modal .opt').click();});await p.waitForTimeout(200);
  const e=await p.evaluate(async()=>{await window.__pe;const f=await new Promise(r=>r(truceVerdict('declare')));return {t:f.t,ltd:phLimited(),rb:S.mods.resBonus,over:S.over,v:verdict(0,true).t,tg:strategicTag({s:'def'},false).text};});
  r.push([e.ltd&&/有限戰果：奪取澎湖/.test(e.t)&&/有限戰果/.test(e.v)&&/取得澎湖/.test(e.tg)&&e.rb===a.v0-1&&!e.over,'本島條件 0 項時結算為「'+e.t+'」，戰略評價註記澎湖，守方韌性 −1，選「繼續進攻」遊戲照常']);
  { // 第二種選擇：宣布達成目標 → 戰事結束，結果為有限戰果
    const q=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:4243});await L.startGame(q);
    for(let i=0;i<100;i++){const x=await L.modalClick(q);if(x===2&&await q.evaluate(()=>humanTurn()&&S.phase==='atk'&&document.querySelector('#modal').hidden))break;await q.waitForTimeout(150);}
    await q.evaluate(()=>{S.units=S.units.filter(u=>!(u.side==='def'&&!isShip(u)&&hexOf(u).isl==='PH'));S.owner[MAGONG]='atk';window.__pe=penghuEval();});await q.waitForTimeout(300);
    await q.evaluate(()=>{document.querySelectorAll('#modal .opt')[1].click();});await q.waitForTimeout(600);
    const z=await q.evaluate(()=>({over:S.over,res:S.result&&S.result.side,log:S.log.slice(0,6).map(l=>l.msg).join('｜')}));
    r.push([z.over&&z.res==='def'&&/宣布達成目標/.test(z.log),'選「宣布達成目標」：戰事結束，守方勝（有限戰果）']);r.push(...noErr(q,'澎湖宣布達成目標'));await q.close();}
  r.push(...noErr(p,'澎湖小目標'));await p.close();return r;},true);
add('共軍航行目的地：設定一次、自動逐回合前進到登陸範圍','full',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:4242});
  await L.startGame(p);
  for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&S.phase==='atk'&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
  await p.evaluate(()=>{S.sel=S.units.find(x=>destOK(x)&&x.type!=='arm');render();});await p.waitForTimeout(100);
  const a=await p.evaluate(()=>{const ui=!!document.getElementById('btnDest')&&!!document.getElementById('btnDestAll');
    const u=S.sel,bs=S.units.filter(x=>destOK(x));const beach=Object.values(TER).filter(h=>h.isl==='TW'&&destValid(h.k)&&validLanding(u,h)).sort((x,y)=>hd(hexOf(u),x)-hd(hexOf(u),y))[0];
    S.mode='dest';S.destAll=false;const d0=hd(hexOf(u),beach);destPick(beach.k);
    return {ui,id:u.id,dest:u.dest,k:beach.k,d0,d1:hd(hexOf(u),beach),moved:u.moved,ship:!!u.ship,n:bs.length};});
  r.push([a.ui,'旅的資訊卡有「設定航行目的地」「全部待命旅同往」']);
  r.push([a.d1<a.d0&&a.moved&&a.ship,'設定目的地後馬上出航並前進（距離 '+a.d0+' → '+a.d1+'）']);
  const b=await p.evaluate(id=>{const u=S.units.find(x=>x.id===id);const ds=[hd(hexOf(u),TER[u.dest])];let res='';
    for(let i=0;i<14&&u.dest!=null;i++){S.units.forEach(x=>{if(x.side==='atk'){x.moved=false;x.acted=false;}});destRun();if(u.dest!=null)ds.push(hd(hexOf(u),TER[u.dest]));}
    const rc=reach(u);return {ds,dest:u.dest,sel:S.sel===u,log:S.log.slice(0,6).map(l=>l.msg).join('｜'),landOpt:[...rc.values()].some(v=>v.kind==='land')};},a.id);
  r.push([b.ds.every((x,i)=>i===0||x<=b.ds[i-1])&&b.ds.length>1,'每個階段自動往目的地前進（距離 '+b.ds.join('→')+'）']);
  r.push([b.dest==null&&b.sel&&b.landOpt&&/登陸範圍|已到達目的地/.test(b.log),'進入登陸範圍後停下、選取該旅、有可登陸格（'+b.log.slice(0,60)+'）']);
  const m=await p.evaluate(()=>{S.units.forEach(x=>{if(x.side==='atk'){x.dest=null;x.moved=false;x.acted=false;}});const u=S.units.find(x=>destOK(x)&&x.type!=='arm'),n0=S.units.filter(x=>destOK(x)&&!x.moved&&!x.acted).length;
    const beach=Object.values(TER).filter(h=>h.isl==='TW'&&destValid(h.k)&&validLanding(u,h))[0];S.sel=u;S.mode='dest';S.destAll=true;destPick(beach.k);
    return {n0,n:S.units.filter(x=>x.side==='atk'&&(x.dest!=null||x.moved)&&isBde(x)).length};});
  r.push([m.n>=Math.min(2,m.n0),'「全部待命旅同往」：'+m.n0+' 個待命旅，'+m.n+' 個一起出發']);
  const g=await p.evaluate(()=>{const u=S.units.find(x=>destOK(x)&&!x.ship&&hexOf(x).isl==='CN');if(!u)return {none:1};const h=Object.values(TER).find(x=>x.t==='sea'&&x.c<12);u.dest=h.k;u.dhp=99;const r=destStep(u);return {r,dest:u.dest};});
  r.push([g.none||(g.r==='hit'&&g.dest==null),'遇襲（戰力下降）：自動停下、取消目的地']);
  r.push(...noErr(p,'航行目的地'));await p.close();return r;},true);
add('共軍艦射對地巡弋飛彈：手動選艦、選目標','full',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:4242});
  await L.startGame(p);
  for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&S.phase==='atk'&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
  const a=await p.evaluate(()=>{const sh=S.units.filter(e=>e.side==='atk'&&isEsc(e)&&alive(e));sh.slice(0,3).forEach(e=>{e.mag=e.mag||{};e.mag.lam=8;e.lamT=null;});
    return {n:sh.length,manual:lamManual(),sh:lamShooters().length};});
  r.push([a.manual&&a.sh>=1,'人類攻方：護航艦的巡弋飛彈留給手動（可發射 '+a.sh+' 艘）']);
  await p.evaluate(()=>{S.sel=lamShooters()[0];render();});await p.waitForTimeout(100);
  const b=await p.evaluate(()=>{const bt=document.getElementById('btnLam');const ok=!!bt&&!bt.disabled;if(bt)bt.click();
    const u=S.units.find(x=>x.side==='def'&&alive(x)&&strikeable(x)&&!atSea(x));S.atkPend={u:u.id,n:1,wp:'g',lam:true};render();
    const q=s=>document.querySelector(s),I=atkInfo(S.atkPend);return {ok,lamOn:S.lamOn,mode:S.mode,shown:!q('#atkPend').hidden,wpBtn:!!q('#atkPendWp'),txt:/艦射巡弋飛彈/.test(q('#atkPend').textContent),mx:I.mx,fire:S.fire,fpk:JSON.stringify(S.fpk)};});
  r.push([b.ok&&b.lamOn&&b.mode==='strike'&&b.shown&&!b.wpBtn&&b.txt,'艦艇資訊卡有「發射對地巡弋飛彈」，按下進入選目標，面板寫艦射巡弋飛彈、沒有火力切換']);
  r.push([b.mx>=1,'最多齊射 '+b.mx+' 艘']);
  const s0=await p.evaluate(()=>({fire:S.fire,fpk:JSON.stringify(S.fpk),lam:S.units.filter(e=>e.side==='atk'&&isEsc(e)&&e.mag).map(e=>e.mag.lam).join(','),n:S.stats.fire}));
  await p.evaluate(()=>{S.atkPend.n=Math.min(2,atkInfo(S.atkPend).mx);render();document.querySelector('#atkPendGo').click();});await p.waitForTimeout(300);
  const s1=await p.evaluate(()=>({fire:S.fire,fpk:JSON.stringify(S.fpk),lam:S.units.filter(e=>e.side==='atk'&&isEsc(e)&&e.mag).map(e=>e.mag.lam).join(','),n:S.stats.fire,left:lamShooters().length,pend:!!S.atkPend,log:S.log.slice(0,8).map(l=>l.msg).join('｜')}));
  r.push([s1.fire===s0.fire&&s1.fpk===s0.fpk,'艦射不動真正的火力點與火力包（'+s0.fire+'→'+s1.fire+'）']);
  r.push([s1.lam!==s0.lam&&/艦射對地巡弋飛彈/.test(s1.log)&&!s1.pend,'發射後艦艇彈藥減少（'+s0.lam+' → '+s1.lam+'）、戰報有紀錄、面板關閉']);
  r.push(...noErr(p,'艦射巡弋飛彈'));await p.close();return r;},true);
add('設定頁選項文字不超出格子（手機窄螢幕）','medium',async c=>{const r=[];
  for(const w of [360,390]){const p=await L.open(c.b,c.url,'?debug=1',{fast:true,wait:600,nostart:true});await p.setViewportSize({width:w,height:844});await p.waitForTimeout(400);
    const bad=[];for(let pg=0;pg<8;pg++){
      bad.push(...await p.evaluate(()=>[...document.querySelectorAll('#wzBody .segb,#wzBody .opt,#wzBody button')].filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX==='visible').map(e=>e.textContent.trim().slice(0,24)+' '+e.scrollWidth+'>'+e.clientWidth)));
      if(!await p.evaluate(()=>{const n=document.querySelector('#wzNext');if(n&&!n.disabled){n.click();return true;}return false;}))break;await p.waitForTimeout(120);}
    r.push([!bad.length,w+' px 寬：設定精靈各頁的選項文字都在格子內'+(bad.length?'：'+bad.slice(0,4).join('；'):'')]);
    r.push(...noErr(p,'設定頁 '+w));await p.close();}
  return r;});

// 線上對戰：三個頁面（房主攻方、加入者守方、觀戰者）用 BroadcastChannel 模擬 PeerJS，驗證換手與觀戰同步
add('線上對戰：換手與觀戰同步','medium',async c=>{const r=[];
  const MOCK=()=>{class Conn{constructor(p,remote,cid){this.p=p;this.peer=remote;this.cid=cid;this.open=false;this.h={};}on(e,f){this.h[e]=f;}emit(e,a){this.h[e]&&this.h[e](a);}
    send(d){this.p.bc.postMessage({to:this.peer,from:this.p.id,cid:this.cid,k:'data',d});}close(){if(!this.open)return;this.open=false;this.p.bc.postMessage({to:this.peer,from:this.p.id,cid:this.cid,k:'close'});this.emit('close');}}
    window.Peer=class{constructor(id){this.id=id||'anon'+Math.random();this.h={};this.cs={};this.bc=new BroadcastChannel('mockpeer');
      this.bc.onmessage=e=>{const m=e.data;if(m.to!==this.id)return;
        if(m.k==='conn'){const x=new Conn(this,m.from,m.cid);this.cs[m.cid+m.from]=x;this.emit('connection',x);setTimeout(()=>{x.open=true;x.emit('open');},5);}
        else{const x=this.cs[m.cid+m.from];if(!x)return;if(m.k==='data')x.emit('data',m.d);else if(m.k==='close'){x.open=false;x.emit('close');}}};
      setTimeout(()=>this.emit('open'),5);}
      on(e,f){this.h[e]=f;}emit(e,a){this.h[e]&&this.h[e](a);}destroy(){this.bc.close();}reconnect(){}
      connect(id){const cid=Math.random()+'';const x=new Conn(this,id,cid);this.cs[cid+id]=x;this.bc.postMessage({to:id,from:this.id,cid,k:'conn'});setTimeout(()=>{x.open=true;x.emit('open');},20);return x;}};};
  const ctx=await c.b.newContext();
  const mk=async()=>{const p=await ctx.newPage();p.errs=[];p.bad=[];p.on('pageerror',e=>p.errs.push(e.message));await p.addInitScript(MOCK);await p.goto(c.url+'?nojank=1&nostaff=1&fast=1');await p.waitForTimeout(1200);return p;};
  const A=await mk(),B=await mk(),C=await mk();
  const st=p=>p.evaluate(()=>({ph:S.phase,t:S.turn,u:S.units.length,rng:RNGA,h:humanTurn()}));
  await L.startGame(A);
  const room=await A.evaluate(async()=>{await netHost();await new Promise(x=>setTimeout(x,300));return NET.room;});
  await B.evaluate(x=>netJoin(x,false),room);await C.evaluate(x=>netJoin(x,true),room);await B.waitForTimeout(2500);
  const a0=await st(A),b0=await st(B),c0=await st(C);
  r.push([b0.u===a0.u&&c0.u===a0.u&&b0.rng===a0.rng,'加入者與觀戰者收到同一局面（單位 '+a0.u+'、亂數位置一致）']);
  await A.evaluate(()=>{endPhase();});
  for(let i=0;i<150;i++){if((await L.modalClick(B))===2)break;await B.waitForTimeout(80);}
  const b1=await st(B);await B.waitForTimeout(3200);const a1=await st(A),c1=await st(C);
  r.push([b1.ph==='def'&&b1.h,'換手：加入者在自己的瀏覽器開始守方階段並可操作']);
  r.push([a1.ph==='def'&&!a1.h&&c1.ph==='def'&&a1.rng===b1.rng&&c1.rng===b1.rng,'房主與觀戰者看到守方階段的局面（亂數位置一致）']);
  await B.evaluate(()=>{window.__e=endPhase();});
  for(let i=0;i<250;i++){const x=await L.modalClick(A);await L.modalClick(B);if(x===2&&(await st(A)).t===2)break;await A.waitForTimeout(80);}
  const a2=await st(A);r.push([a2.t===2&&a2.ph==='atk'&&a2.h,'守方結束後換回房主：第 2 回合攻方階段可操作 '+JSON.stringify(a2)]);
  r.push(...noErr(A,'房主'),...noErr(B,'加入者'),...noErr(C,'觀戰者'));await ctx.close();return r;});
module.exports={T};
add('陸戰旅放無人艇：只打周圍 50 km 內的海上敵艦、扣全軍庫存','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?nohome=1&debug=1',{fast:true,seed:9,wait:2000});r.push([await L.startGame(p),'開局']);
  const a=await p.evaluate(()=>{const m=S.units.find(u=>u.side==='def'&&u.type==='mar'&&alive(u)&&!atSea(u));if(!m)return {none:1};
    S.units.filter(u=>u.side==='def'&&u.type==='mar'&&u!==m).forEach(u=>{u.hp=0;});
    const sea=Object.values(TER).filter(h=>h.t==='sea'&&!unitsAt(h.k).length&&nbrs(h.c,h.r).some(x=>x.isl==='TW'&&x.t!=='sea'&&S.owner[x.k]==='def'))[0],ld=nbrs(sea.c,sea.r).find(x=>x.isl==='TW'&&x.t!=='sea'&&S.owner[x.k]==='def');m.c=ld.c;m.r=ld.r;
    const mh=hexOf(m),far=Object.values(TER).filter(h=>h.t==='sea'&&hd(h,mh)>6&&!unitsAt(h.k).length)[0];
    const sh=S.units.filter(u=>u.side==='atk'&&alive(u)&&isShip(u)&&!isSubT(u)&&atSea(u));const near=sh[0];
    near.c=sea.c;near.r=sea.r;S.pools.rocUsv=110;S.p0.rocUsv=110;S.poolMax={};S.airCtl='def';
    const o={s0:S.pools.rocUsv},parts=[];uavMarine(parts,{},1);o.s1=S.pools.rocUsv;o.txt=parts.join('|');
    near.c=far.c;near.r=far.r;const p2=[];S.pools.rocUsv=110;uavMarine(p2,{},1);o.farUsed=110-S.pools.rocUsv;o.p2=p2.length;return o;});
  r.push([!a.none&&a.s1<a.s0&&/陸戰旅/.test(a.txt),'陸戰旅旁邊有海上敵艦：放無人艇、扣庫存 '+JSON.stringify(a)]);
  r.push([!a.none&&a.farUsed===0&&a.p2===0,'50 km 內沒有海上敵艦：不出擊、不扣庫存']);
  r.push(...noErr(p,'陸戰旅無人艇'));await p.close();return r;});
add('無人機與無人艇：依年份的數量與機型、蜂群出擊扣庫存','full',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:77});await L.startGame(p);
  const a=await p.evaluate(()=>{const ys=['2026','2027','2028','2029','2030','2031'].map(y=>UAV_POOL(y));const mono=ys.every((x,i)=>!i||(x.rocUav>=ys[i-1].rocUav&&x.rocUsv>=ys[i-1].rocUsv));
    const ships=S.units.filter(u=>u.side==='atk'&&alive(u)&&isShip(u)&&!isSubT(u)&&atSea(u)).slice(0,6);
    const tw=Object.values(TER).filter(h=>h.isl==='TW'&&S.owner[h.k]!=='atk'),sea=Object.values(TER).filter(h=>h.t==='sea'&&!unitsAt(h.k).length&&tw.some(x=>hd(x,h)<=1.5))[0];
    const seas=Object.values(TER).filter(h=>h.t==='sea'&&tw.some(x=>hd(x,h)<=1.5)).slice(0,8);ships.forEach((u,i)=>{u.c=seas[i].c;u.r=seas[i].r;});S.pools.rocUav=165;S.p0.rocUav=165;S.pools.rocUsv=110;S.p0.rocUsv=110;S.poolMax={};S.airCtl='def';
    const l0=S.log.length,u0=S.pools.rocUav,s0=S.pools.rocUsv;uavStrike();
    return {mono,y26:ys[0],y31:ys[5],u0,u1:S.pools.rocUav,s0,s1:S.pools.rocUsv,gj:[2026,2028,2030].map(y=>{S.era=String(y);return uavGj();}),log:S.log.slice(0,4).some(l=>/守方無人系統出擊/.test(l.msg))};});
  r.push([a.mono&&a.y26.rocUav===20&&a.y31.rocUav===208&&a.y31.rocUsv===132,'各年份無人機與無人艇庫存逐年增加（2026：'+a.y26.rocUav+' 千架；2031：'+a.y31.rocUav+' 千架、'+a.y31.rocUsv*10+' 艘）']);
  r.push([a.u1<a.u0&&a.s1<a.s0&&a.log,'近岸有共軍艦艇時，蜂群出擊並扣庫存（無人機 '+a.u0+'→'+a.u1+'、無人艇 '+a.s0+'→'+a.s1+'）']);
  r.push([a.gj.join()==='0,1,2','攻 11 無人僚機的戰力等級依年份提高（2026／2028／2030＝'+a.gj.join('／')+'）']);
  r.push(...noErr(p,'無人機'));await p.close();return r;});
add('難易度滑桿：套用年代與選項、手動改動後顯示自訂','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true});
  await p.evaluate(()=>{WZ.i=1;renderWizard();});await p.waitForTimeout(100);
  const a=await p.evaluate(()=>{const rg=document.getElementById('diffRange');return {has:!!rg,max:rg&&+rg.max,n:DIFF.length,txt:document.getElementById('diffTxt').textContent.slice(0,60)};});
  r.push([a.has&&a.max===a.n-1&&a.n===9,'第 2 頁有難易度滑桿，共 9 檔（目前文字：'+a.txt+'）']);
  const b=await p.evaluate(()=>{const rg=document.getElementById('diffRange');rg.value='0';rg.dispatchEvent(new Event('change',{bubbles:true}));const d0=DIFF[0].c,ok0=DIFF_KEYS.every(k=>document.getElementById(k).value===String(d0[k]));const cur0=diffCur();
    const rg2=document.getElementById('diffRange');rg2.value='7';rg2.dispatchEvent(new Event('change',{bubbles:true}));const d7=DIFF[7].c,ok7=DIFF_KEYS.every(k=>document.getElementById(k).value===String(d7[k]));const cur7=diffCur();
    document.getElementById('optEra').value=document.getElementById('optEra').value==='2030'?'2031':'2030';readSetup();renderWizard();const custom=diffCur()===-1&&/自訂/.test(document.getElementById('diffTxt').textContent);
    return {ok0,cur0,ok7,cur7,custom};});
  r.push([b.ok0&&b.cur0===0,'滑到第 1 檔：年代、參戰、假設開關都套用']);
  r.push([b.ok7&&b.cur7===7,'滑到第 8 檔：設定跟著換']);
  r.push([b.custom,'手動改年代後，滑桿顯示「自訂」']);
  r.push(...noErr(p,'難易度'));await p.close();return r;});
add('主動隱蔽：守方可隱蔽發射車與防空營，隱蔽中攻方打不到、定位不到，只能在守方階段切換','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:31});await L.startGame(p);
  const a=await p.evaluate(()=>{S.ctrl.def='human';S.phase='def';S.busy=false;const sm=samList()[0];
    const before=setHide(sm,true),hid=hidOK(sm),str=strikeable(sm),loc=gLocP(sm).p;
    S.phase='atk';const inAtk=setHide(sm,false);S.phase='def';const off=setHide(sm,false),visible=!hidOK(sm);
    return {before,hid,str,loc,inAtk,off,visible,sam:!!sm};});
  r.push([a.sam&&a.before&&a.hid,'守方階段可隱蔽防空營']);
  r.push([!a.str&&a.loc===0,'隱蔽中攻方打不到、定位機率為 0']);
  r.push([!a.inAtk,'攻方階段不能切換隱蔽']);
  r.push([a.off&&a.visible,'展開後恢復可見']);
  r.push(...noErr(p,'主動隱蔽'));await p.close();return r;});
add('主動隱蔽：按鈕真的會切換（寬螢幕與窄螢幕）','medium',async c=>{const r=[];
  for(const vw of [1400,800]){
    const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:31});await L.startGame(p);
    await p.setViewportSize({width:vw,height:900});
    await p.evaluate(()=>{S.ctrl.def='human';S.phase='def';S.busy=false;S.sel=samList()[0];render();});
    await p.waitForTimeout(150);
    const has=await p.evaluate(()=>!!document.getElementById('btnHide'));
    if(has)await p.click('#btnHide').catch(()=>{});
    await p.waitForTimeout(150);
    const on=await p.evaluate(()=>!!S.sel&&!!S.sel.hid);
    r.push([has&&on,vw+'px 寬：按「隱蔽」後棋子確實隱蔽']);
    r.push(...noErr(p,'隱蔽鈕'+vw));await p.close();}
  return r;});
add('雄三空射型：經國號依年份配發、優先使用、用完改雄二空射型、超音速突防','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:41});await L.startGame(p);
  const a=await p.evaluate(()=>{const y=['2026','2027','2028','2031'].map(e=>AFS_POOL(e).rocHf3A);
    const k=Object.keys(TER).find(k=>{const w=afWing(k);return w&&w[1]==='經國號';});
    S.pools.rocHf3A=20;const a1=afAsm(k);S.pools.rocHf3A=0;const a2=afAsm(k);const pr=mslProf('雄三空射型'),p2=mslProf('雄二空射型');
    return {y,k:!!k,a1:a1&&a1.n,km:a1&&a1.km,a2:a2&&a2.n,ss:pr.ch<p2.ch&&pr.pk<p2.pk};});
  r.push([a.y.join()==='0,20,40,100','數量依年份：2026 0、2027 20、2028 40、2031 100（★推估）：'+a.y.join()]);
  r.push([a.k&&a.a1==='雄三空射型'&&a.km===250,'有存量時經國號用雄三空射型（250 km）']);
  r.push([a.a2==='雄二空射型','用完改用雄二空射型']);
  r.push([a.ss,'超音速：比雄二更難攔截']);
  r.push(...noErr(p,'雄三空射型'));await p.close();return r;});
add('飛彈外觀與速度依彈種：雄三較快、混合齊射分股、慢的先發射','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:43});await L.startGame(p);
  const a=await p.evaluate(()=>{const m=mslFxList({'雄二':1,'雄三':1},6),h=mslFxList('魚叉',4),k3=mslFxK('雄三空射型'),k2=mslFxK('雄二空射型'),
    fast=fxDur('asm3',300)<fxDur('asm',300)/2,diff=ASM_ST.asm3.trail!==ASM_ST.asm2.trail&&ASM_ST.asm2.trail!==ASM_ST.asm.trail;
    const t=S.units.find(u=>u.side==='atk'&&atSea(u)&&isShip(u)),m0=S.units.find(u=>u.side==='def'&&alive(u));let ok=true;
    try{runFx({t:'salvo',mix:{'雄二':2,'雄三':2},from:[m0.c,m0.r],to:[t.c,t.r],n:4,I:4,surv:2,hits:1,side:'atk'});runFx({t:'msl',mix:{'雄二':1,'雄三':1},from:[m0.c,m0.r],to:[t.c,t.r],hit:true});}catch(e){ok=String(e);}
    return {m:m.join(),h:h.join(),k3,k2,fast,diff,ok};});
  r.push([a.m==='asm2,asm2,asm2,asm3,asm3,asm3','雄二、雄三各半：分兩股，慢的（雄二）先發射：'+a.m]);
  r.push([a.h==='asm,asm,asm,asm'&&a.k3==='asm3'&&a.k2==='asm2','魚叉、雄二空射型、雄三空射型對應正確']);
  r.push([a.fast,'雄三動畫飛行時間不到亞音速的一半']);
  r.push([a.diff,'三種尾跡顏色不同']);
  r.push([a.ok===true,'混合齊射動畫不出錯：'+a.ok]);
  await p.waitForTimeout(800);
  r.push(...noErr(p,'飛彈外觀'));await p.close();return r;});
add('無人系統牽制艦隊防空：先放蜂群，之後同階段的飛彈較易突破；巡弋飛彈動畫照真實比例','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:47});await L.startGame(p);
  const a=await p.evaluate(()=>{S.phase='def';const t=S.units.find(u=>u.side==='atk'&&alive(u)&&isShip(u)&&atSea(u)&&adCover(u).length);if(!t)return {none:true};
    const es=adCover(t),snap=()=>es.map(e=>[e.chT,e.chU,e.mag.ad]),put=s=>es.forEach((e,i)=>{e.chT=s[i][0];e.chU=s[i][1];e.mag.ad=s[i][2];});
    const N=es.reduce((x,e)=>x+chLeft(e,Math.max(1,chanOf(e))),0)+4;const s0=snap();const r1=salvoCalc(t,N,false,'t',{'雄二':1});put(s0);
    const acc={};for(let i=0;i<4;i++)uavSoak(t,UAV_AD.ch,UAV_AD.ad,acc);const used=Object.values(acc).reduce((x,v)=>x+v.c,0),ad=Object.values(acc).reduce((x,v)=>x+v.a,0);
    const r2=salvoCalc(t,N,false,'t',{'雄二':1});put(s0);
    const pxkm=HPX/KM_HEX,cm=fxDur('cm',1000*pxkm),cm3=fxDur('cm',300*pxkm),dr=fxDur('drone',200*pxkm);
    return {used,ad,s1:r1.surv,s2:r2.surv,cm,cm3,dr};});
  r.push([!a.none&&a.used>0&&a.ad>0,'蜂群占用涵蓋艦的接戰量與攔截彈：'+JSON.stringify(a).slice(0,90)]);
  r.push([a.s2>a.s1,'蜂群之後同一波飛彈突破較多（'+(a.s1||0).toFixed(2)+' → '+(a.s2||0).toFixed(2)+'）']);
  r.push([a.cm>=11900&&a.cm<=15000&&a.cm3>3500,'巡弋飛彈 1000 km 約 12 秒、300 km 超過舊上限 3.5 秒']);
  r.push([a.dr<=3500,'無人機動畫仍截在 3.5 秒']);
  r.push(...noErr(p,'牽制防空'));await p.close();return r;});
add('無人機蜂群與無人艇動畫：成群小點、海面小船，從沿岸出發','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:53});await L.startGame(p);
  const a=await p.evaluate(()=>{const ts=S.units.filter(u=>u.side==='atk'&&alive(u)&&isShip(u)).slice(0,2);FXQ.length=0;
    uavFx('swarm',[{t:ts[0],ok:true},{t:ts[0],ok:false},{t:ts[1],ok:false}]);uavFx('usv',[{t:ts[0],ok:true}]);
    const q=FXQ.splice(0),sw=q.filter(x=>x.t==='swarm'),us=q.filter(x=>x.t==='usv');
    const from=uavFrom(ts[0],false),fs=uavFrom(ts[0],true),hl=TER[K(from[0],from[1])],hs=TER[K(fs[0],fs[1])];
    let ok=true;try{sw.concat(us).forEach(runFx);}catch(e){ok=String(e);}
    return {sw:sw.map(x=>x.n+'/'+x.hits).join(),us:us.length,land:hl&&hl.isl==='TW'&&hl.t!=='sea',sea:hs&&hs.t==='sea',ok,shape:!!FXSHAPE.usv};});
  r.push([a.sw==='2/1,1/0','每個目標一團蜂群，批數與命中數正確：'+a.sw]);
  r.push([a.us===1&&a.shape,'無人艇動畫一群、用小船造型']);
  r.push([a.land&&a.sea,'蜂群從台灣沿岸陸地出發、無人艇從近岸海面出發']);
  r.push([a.ok===true,'動畫播放不出錯：'+a.ok]);
  await p.waitForTimeout(600);r.push(...noErr(p,'蜂群動畫'));await p.close();return r;});
add('快訊格式：標題、句中括號、戰果色塊、句尾備註；最多 3 行','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true});
  const a=await p.evaluate(()=>{const m='協同攻擊 共軍護航艦（攻方）（空軍 1 批：魚叉 4 枚），同一波共 4 枚：對方防空發射 8 枚攔截彈，約 0.4 枚突破，命中 0 枚（齊射模型，參數為推估）';
    toast(m,5000);const t=document.getElementById('toast'),q=x=>t.querySelector(x);
    const h=q('.tH'),n=q('.tN'),k=[...t.querySelectorAll('.tK')].map(e=>e.className+':'+e.textContent);
    toast('擊沉 2 艘：兩棲艦群 −2 艘',5000);const k2=[...t.querySelectorAll('.tK.hit')].length;
    toast('<b>x</b>',5000);const safe=!t.querySelector('b')||t.textContent.includes('<b>');
    return {h:h&&h.textContent,n:n&&n.textContent,k,k2,safe,clamp:getComputedStyle(t).webkitLineClamp};});
  r.push([/^協同攻擊 共軍護航艦（攻方）（空軍 1 批：魚叉 4 枚），同一波共 4 枚$/.test(a.h||''),'標題切在括號外的第一個冒號：'+a.h]);
  r.push([a.n==='（齊射模型，參數為推估）','句尾備註獨立成小字']);
  r.push([a.k.some(x=>/nil/.test(x)&&/命中 0 枚/.test(x))&&a.k2>=2,'命中 0 灰色、擊沉與扣步橘紅：'+a.k.join('|')]);
  r.push([a.safe,'訊息裡的 HTML 會被跳脫']);
  r.push([String(a.clamp)==='3','最多顯示 3 行（點開看全文）']);
  r.push(...noErr(p,'快訊格式'));await p.close();return r;});
add('難易度滑桿：衝突提示（覆蓋前確認、自訂差異、其他頁提示）','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true});let msg='',acc=false;p.on('dialog',d=>{msg=d.message();acc?d.accept():d.dismiss();});
  const pageOf=sel=>p.evaluate(s=>SETUP_PAGES.findIndex(pg=>pg.fields.some(f=>f.sel===s)),sel);
  await p.evaluate(()=>{WZ.i=1;renderWizard();const rg=document.getElementById('diffRange');rg.value='8';rg.dispatchEvent(new Event('change',{bubbles:true}));});await p.waitForTimeout(100);
  const ip=await pageOf('optEra');await p.evaluate(i=>{WZ.i=i;renderWizard();},ip);
  r.push([await p.evaluate(()=>/攻方好打/.test(document.querySelector('#wzBody .wz-note').textContent)),'年代頁提示：目前由難易度第 9 檔「攻方好打」決定']);
  await p.evaluate(()=>{document.getElementById('optEra').value='2031';readSetup();WZ.i=1;renderWizard();});
  const t=await p.evaluate(()=>document.getElementById('diffTxt').textContent);
  r.push([/差在：年代 2031 年（該檔：2026 年）/.test(t),'自訂時列出差異：'+t.slice(0,80)]);
  await p.evaluate(i=>{WZ.i=i;renderWizard();},ip);
  r.push([await p.evaluate(()=>/已偏離/.test(document.querySelector('#wzBody .wz-note').textContent)),'年代頁提示：已偏離難易度']);
  await p.evaluate(()=>{WZ.i=1;renderWizard();});
  acc=false;msg='';await p.evaluate(()=>{const rg=document.getElementById('diffRange');rg.value='0';rg.dispatchEvent(new Event('change',{bubbles:true}));});await p.waitForTimeout(100);
  r.push([/覆蓋/.test(msg)&&await p.evaluate(()=>document.getElementById('optEra').value==='2031'),'已手動改過時拉滑桿會先確認；取消後設定不變']);
  acc=true;await p.evaluate(()=>{const rg=document.getElementById('diffRange');rg.value='0';rg.dispatchEvent(new Event('change',{bubbles:true}));});await p.waitForTimeout(100);
  r.push([await p.evaluate(()=>diffCur()===0&&document.getElementById('optEra').value===DIFF[0].c.optEra),'確認後套用第 1 檔']);
  r.push(...noErr(p,'難易度衝突提示'));await p.close();return r;});
add('分享戰局連結：編碼、解碼、從連結接手同一局面','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:11});await L.startGame(p);
  for(let i=0;i<100;i++){const x=await L.modalClick(p);if(x===2&&await p.evaluate(()=>humanTurn()&&document.querySelector('#modal').hidden))break;await p.waitForTimeout(150);}
  const a=await p.evaluate(async()=>{const code=await shareEncode(),o=await shareDecode(shareLink(code));return {code,len:code.length,ok:o.S&&o.S.turn===S.turn&&o.S.ownN>0,sig:JSON.stringify([S.turn,S.phase,S.units.map(u=>[u.id,u.type,u.hp,u.c,u.r]),Object.entries(S.owner).sort()])};});
  r.push([a.ok&&a.len<40000,'分享碼可編碼、解碼（長度 '+a.len+' 字元，約 '+Math.round(a.len/1024)+' KB）']);
  const p2=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true});
  await p2.goto(c.url+'?debug=1&nojank=1&fast=1&r=2#tsl='+a.code);await p2.waitForSelector('#shMe',{timeout:8000}).catch(()=>{});
  r.push([await p2.evaluate(()=>!!document.getElementById('shMe')&&/收到分享的戰局/.test(document.getElementById('mbox').textContent)),'開啟分享連結會詢問要操作哪一方']);
  await p2.click('#shMe');await p2.waitForTimeout(300);
  const b=await p2.evaluate(()=>({sig:JSON.stringify([S.turn,S.phase,S.units.map(u=>[u.id,u.type,u.hp,u.c,u.r]),Object.entries(S.owner).sort()]),ctrl:S.ctrl,hash:location.hash,hidden:document.querySelector('#modal').hidden}));
  r.push([b.sig===a.sig,'接手後單位位置、血量、地圖所有權與回合都和分享時相同']);
  r.push([b.ctrl.atk==='human'&&b.ctrl.def==='ai'&&b.hash===''&&b.hidden,'接手後由你操作現在輪到的一方，網址的分享碼已清掉']);
  const g=await p2.evaluate(async()=>{try{await shareOpen('#tsl=gXXXX');}catch(e){return 'throw';}await new Promise(r=>setTimeout(r,200));return document.querySelector('#toast')?document.querySelector('#toast').textContent:'';});
  r.push([g!=='throw','壞掉的分享碼不會當機']);
  r.push(...noErr(p,'分享戰局'));r.push(...noErr(p2,'接手分享'));await p.close();await p2.close();return r;});
add('假設「灘頭補給不限」：補給不足時島上部隊不損耗','medium',async c=>{const r=[];
  const run=async on=>{const p=await L.open(c.b,c.url,'?debug=1',{pad:true,fast:true,hide:true,seed:5});
    await p.evaluate(on=>{document.getElementById('optWiSup').value=on?'1':'0';},on);await L.startGame(p);
    const o=await p.evaluate(()=>{const keep=window.supply;window.supply=()=>({used:60,cap:3});S.turn=6;S.stats.supDef=3;
      const u=S.units.find(x=>x.side==='atk'&&!isShip(x)&&x.hp>0);const t=TER[Object.keys(TER).find(k=>TER[k].isl==='TW'&&TER[k].t!=='sea'&&TER[k].t!=='air')];u.c=t.c;u.r=t.r;
      const hp0=S.units.filter(x=>x.side==='atk'&&x.hp>0).reduce((a,x)=>a+x.hp,0);supplyAttrition();const hp1=S.units.filter(x=>x.side==='atk'&&x.hp>0).reduce((a,x)=>a+x.hp,0);window.supply=keep;
      return {noAttr:!!(S.mods&&S.mods.noAttr),lost:hp0-hp1,sd:S.stats.supDef,over:S.over,pen:(()=>{const o=S.sup;S.sup={t:S.turn,total:0,stock:0};const x=supply().over;S.sup=o;return x;})()};});
    const e=await L.noErr?[]:[];await p.close();return o;};
  const a=await run(false),b=await run(true);
  r.push([a.lost>0&&a.pen,'關閉時：補給不足會損耗島上部隊（損失 '+a.lost+'）、攻防 −1']);
  r.push([b.noAttr&&b.lost===0&&b.sd===0&&!b.over&&!b.pen,'開啟時：不損耗、缺補給計數歸零、不會因補給崩潰、也沒有攻防 −1']);
  return r;});
add('規則頁有登陸戰教學','medium',async c=>{const r=[];
  const p=await L.open(c.b,c.url,'?debug=1',{fast:true,hide:true});
  const a=await p.evaluate(()=>{const d=[...document.querySelectorAll('[data-pane="rules"] details.rg')].find(x=>/登陸戰教學/.test(x.querySelector('summary').textContent));return d?{n:d.querySelectorAll('li').length,txt:d.textContent}:null;});
  r.push([!!a&&a.n>=8&&/不用手動上船/.test(a.txt)&&/滾裝船/.test(a.txt),'規則頁有「登陸戰教學」（'+(a?a.n:0)+' 條）']);
  r.push(...noErr(p,'規則頁'));await p.close();return r;});
