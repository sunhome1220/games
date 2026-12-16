// 3D 地圖模式（PR 1-1：骨架與地形）單獨測試：node tools/test/view3d.js
// 不放進 quick／medium／full（軟體繪圖慢）。雲端沒有 GPU，用 swiftshader，fps 只有 20～30 屬正常。
// 檢查：v3HexAt 自我檢查、切換 2D↔3D 十次無錯誤、記憶體不持續增加、極簡畫質停用、截圖（桌機＋iPhone 13）。
// PR 1-4：靜止時不重畫、開局鏡頭對準己方（電腦行動不動鏡頭）、2D↔3D 看同一格、3D 卡頓提示切回 2D、不支援 WebGL／繪圖中斷時切回 2D。
const L=require('./lib.js'),{chromium,devices}=require('playwright'),path=require('path');
const OUT=process.env.SHOTS||'/tmp';
(async()=>{const {s,url}=await L.serve(),b=await chromium.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  let fails=0;const T0=Date.now(),ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+'['+((Date.now()-T0)/1000).toFixed(0)+'s] '+m);if(!c)fails++;};
  const p=await L.open(b,url,'?debug=1&fast=1',{fast:false,wait:1500});
  await p.evaluate(()=>{for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});
  await L.startGame(p).catch(()=>{});
  ok(await p.evaluate(()=>typeof setView3d==='function'&&!!document.getElementById('btnV3d')),'3D 按鈕與函式存在');
  ok(await p.evaluate(()=>typeof THREE==='undefined'&&!window.__v3.on),'3D 關閉時不載入 Three.js');
  await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3&&window.__v3.on,null,{timeout:60000});await p.waitForTimeout(1500);
  const sc=await p.evaluate(()=>window.__v3.selfCheck(300));ok(sc.bad===0,'v3HexAt 自我檢查：'+sc.n+' 格往返，錯 '+sc.bad);
  const pr=await p.evaluate(()=>{const k=SPOT.tcport,xy=window.__v3.projectHex(k);return {k,xy};});ok(!!pr.xy,'projectHex 回傳螢幕座標 '+JSON.stringify(pr.xy));
  {const r=await p.evaluate(()=>{const sg=v3RVSegs(),m=sg.find(x=>x[4]>.5),mid=[(m[0]+m[2])/2,(m[1]+m[3])/2];
      const it=V3LM.items.find(x=>x.n==='台北101');return {n:sg.length,on:v3OnRiver(mid[0],mid[1],0),off:v3OnRiver(mid[0]+500,mid[1]+500,0),wetSea:v3Wet(-300,-300,.5)||v3Height(-300,-300)<=.02,ys:it?it.g.scale.y:0,sx:it?it.g.scale.x:0,vis:it?it.g.visible:false,pres:V3LM.items.some(x=>x.n==='總統府')};});
    ok(r.n>0&&r.on&&!r.off,'河道線段判斷：河中央在河上、遠處不在 '+JSON.stringify(r));
    ok(r.ys>=1.8&&Math.abs(r.ys/r.sx-3.4)<.01&&!r.pres&&Math.abs(r.sx-V3UR_F)<1e-6,'台北101 垂直放大且與房子等比縮小、沒有總統府 '+JSON.stringify({ys:r.ys,sx:r.sx,pres:r.pres}));}
  const chkUnits=async(tag)=>{const r=await p.evaluate(()=>{render(); // 先重畫：可見狀態（例如潛艦被發現）可能在上次重畫後才變，2D 與 3D 都要等下一次 render 才更新
      const us=window.__v3.units(),vis=visUnits().concat(typeof ghostFleetUnits==='function'?ghostFleetUnits():[]),byId=new Map(us.map(u=>[u.id,u]));let bad=0;
      vis.forEach((u,i)=>{const g=byId.get(v3UKey(u,i));if(!g){bad++;return;}const q=v3UXZ(u);if(Math.abs(g.x-q[0])>1e-3||Math.abs(g.z-q[1])>1e-3)bad++;});
      const ids=vis.map(u=>u.id),dup=ids.filter((x,i)=>ids.indexOf(x)!==i);
      const miss=vis.filter((u,i)=>!byId.get(v3UKey(u,i))).map(u=>({id:u.id,type:u.type,side:u.side,ghost:!!u.ghost,in2d:!!document.querySelector('#map g.u[data-id="'+u.id+'"]'),dropHide:!!u.dropHide}));
      return {n3:us.length,nv:vis.length,bad,dup:dup.join(','),gh:vis.filter(u=>u.ghost).length,miss:JSON.stringify(miss),n2d:document.querySelectorAll('#map g.u[data-id]').length};});
    {const m=await p.evaluate(()=>{const d=new Set([...document.querySelectorAll('#map g.u[data-id]')].map(e=>e.dataset.id));return window.__v3.units().filter(u=>!d.has(String(u.id).replace(/^g/,''))).length;});ok(m===0,tag+'：每個 3D 棋子在 2D 畫面上都有對應（不符 '+m+' 個）');}
    if(r.n3!==r.nv)console.log('  診斷：缺少 '+r.miss+'；2D 畫面棋子 '+r.n2d+' 個');
    ok(r.n3===r.nv&&r.bad===0,tag+'：3D 棋子 '+r.n3+' 個＝visUnits '+r.nv+' 個，位置不符 '+r.bad+' 個'+(r.dup?'（重複 id：'+r.dup+'，殘影 '+r.gh+' 個）':''));};
  await chkUnits('開局');
  await p.waitForFunction(()=>window.__v3.units().every(u=>u.face),null,{timeout:20000}).catch(()=>{});
  {const f=await p.evaluate(()=>{const us=window.__v3.units();return {n:us.length,ok:us.filter(u=>u.face).length};});ok(f.n>0&&f.ok===f.n,'立牌圖案（2D 棋子樣式）全部產生：'+f.ok+'/'+f.n);}
  await p.screenshot({path:path.join(OUT,'v3d_desktop.png')});
  for(let i=0;i<400&&await p.evaluate(()=>S.turn<3);i++){await L.modalClick(p);await p.evaluate(()=>{if(humanTurn()){const b=document.querySelector('#btnAssist');if(b)b.click();}});await p.waitForTimeout(80);}
  await p.waitForTimeout(800);ok(await p.evaluate(()=>S.turn>=3),'推進到第 '+await p.evaluate(()=>S.turn)+' 回合');await chkUnits('第 3 回合');
  await p.evaluate(()=>{const u=S.units.find(x=>x.side===S.phase&&!subHidden(x));if(u){S.sel=u;render();}});await p.waitForTimeout(300);
  ok(await p.evaluate(()=>V3U.ring&&V3U.ring.visible),'選取單位：3D 出現光圈');
  { // PR 1-3：標示、游標、拖曳不算點擊
    for(let i=0;i<300;i++){const m=await L.modalClick(p);if(m===2&&await p.evaluate(()=>humanTurn()&&!S.simAuto))break;await p.waitForTimeout(80);} // 先處理掉彈窗（會蓋住地圖），並等到輪到人類操作
    const r=await p.evaluate(()=>{const u=S.units.find(x=>humanTurn()&&x.side===S.phase&&!x.acted&&!subHidden(x)&&reach(x).size>0);if(!u)return null;S.sel=u;render();return {n:reach(u).size,hm:V3M.hex?V3M.hex.count:-1,tr:targetRings().length,rg:V3M.rings.filter(m=>m.visible).length};});
    ok(r&&r.hm===r.n&&r.rg===r.tr,'可移動範圍 '+(r&&r.hm)+' 格＝reach '+(r&&r.n)+'；目標圈 '+(r&&r.rg)+'＝targetRings '+(r&&r.tr));
    const q=await p.evaluate(()=>{S.sel=null;render();const u=visUnits().find(x=>x.side===S.phase&&!subHidden(x)&&stackVis(K(x.c,x.r)).length===1);window.__v3.focus(K(u.c,u.r),150);V3.view.pitch=1.35;v3PlaceCam();v3Sync();const pt=window.__v3.projectUnit(u.id);const el=document.elementFromPoint(pt[0],pt[1]);return {id:u.id,pt,top:el===document.getElementById('map3d'),cover:el?(el.id||el.className||el.tagName)+'<'+(el.parentElement?(el.parentElement.id||el.parentElement.className||el.parentElement.tagName):'')+'>「'+(el.textContent||'').slice(0,20)+'」':'無',h:window.__v3.height(...v3W(u.c,u.r))};});
    ok(q.top,'立牌位置在 3D 畫布上（沒有被其他畫面蓋住）'+(q.top?'':' 位置 '+JSON.stringify(q.pt.map(Math.round))+'，蓋住的是 '+q.cover+'，高度 '+q.h));
    await p.mouse.move(q.pt[0]+40,q.pt[1]+40);await p.waitForTimeout(150);await p.mouse.move(q.pt[0],q.pt[1]);await p.waitForTimeout(200);
    ok(await p.evaluate(id=>S.hoverId===id,q.id),'游標移到立牌：資訊卡顯示該單位（hoverId '+q.id+'）');
    const v0=await p.evaluate(()=>V3.view.tx);await p.mouse.move(q.pt[0],q.pt[1]);await p.mouse.down();await p.mouse.move(q.pt[0]+40,q.pt[1]+10,{steps:5});await p.mouse.up();await p.waitForTimeout(150);
    ok(await p.evaluate(v0=>!S.sel&&V3.view.tx!==v0,v0),'拖曳超過 6 px：平移鏡頭、不選取單位');
    const pt2=await p.evaluate(id=>window.__v3.projectUnit(id),q.id);await p.mouse.click(pt2[0],pt2[1]);await p.waitForTimeout(200); // 拖曳後鏡頭移動了，重新取位置
    ok(await p.evaluate(id=>S.sel&&S.sel.id===id,q.id),'點立牌：選取該單位');
    await p.evaluate(()=>{S.sel=null;render();});}
  await p.screenshot({path:path.join(OUT,'v3d_units.png')});
  { // 階段 3（PR 3-1）：火力特效在 3D 畫出來、時間點和 2D 相同、播完清乾淨、減少動態效果時略過
    await p.evaluate(()=>{FXOFF=false;}); // 這個頁面開了 fast=1（關閉動畫）：特效測試期間暫時打開
    const r=await p.evaluate(()=>new Promise(res=>{const tc=TER[SPOT.tcport],sea=Object.values(TER).find(h=>h.t==='sea'&&hd(h,tc)>=6&&hd(h,tc)<=9),d=S.units.find(u=>u.side==='def'&&hexOf(u).isl==='TW'),a=S.units.find(u=>u.side==='atk'&&hexOf(u).isl==='CN');
      const lst=[{t:'msl',from:[sea.c,sea.r],to:[tc.c,tc.r],hit:true},{t:'air',k:'bm',from:[a.c,a.r],at:[d.c,d.r],hit:true},{t:'salvo',from:[sea.c,sea.r],to:[d.c,d.r],n:6,I:2,surv:3,hits:2,side:'def',air:null},{t:'dmg',at:[d.c,d.r],n:1,side:'def',id:d.id},{t:'txt',at:[tc.c,tc.r],s:'測試',col:'atk'}];
      const og=window.v3FxFlash,hits=[],t0=performance.now();window.v3FxFlash=function(p,r1,r2,col,ms){if(col==='#ffb347')hits.push([performance.now()-t0,p]);return og.apply(this,arguments);};
      const g=document.getElementById('gF'),n0=g.childNodes.length,want=fxArrive(lst[0])*fxK(),bp=fxPos(lst[0].to);let peak=0;playFx(lst);
      const iv=setInterval(()=>{peak=Math.max(peak,V3F.n);},50);
      setTimeout(()=>{clearInterval(iv);window.v3FxFlash=og;const h=hits.find(x=>Math.hypot(x[1][0]-bp[0],x[1][1]-bp[1])<1);res({want,got:h?h[0]:null,peak,left:V3F.n,grp:V3F.grp?V3F.grp.children.length:-1,txt:V3F.txt.size,gf:g.childNodes.length-n0});},5500);}));
    ok(r.peak>20,'3D 火力特效：播放中場景裡有特效物件（最多 '+r.peak+' 個）');
    ok(r.got!=null&&Math.abs(r.got-r.want)<200,'反艦飛彈命中時間和 2D 相同（2D 預計 '+Math.round(r.want)+' ms，3D '+(r.got==null?'沒有命中':Math.round(r.got)+' ms')+'）');
    ok(r.left===0&&r.grp===0&&r.txt===0,'播完清乾淨（剩 '+r.left+' 個物件、群組 '+r.grp+'、文字貼圖 '+r.txt+'）');
    ok(r.gf<=0,'3D 時不在隱藏的 2D 特效層畫東西（多了 '+r.gf+' 個）');
    const q=await p.evaluate(()=>new Promise(res=>{const tc=TER[SPOT.tcport];fxSet('off');playFx([{t:'txt',at:[tc.c,tc.r],s:'x',col:'atk'},{t:'land',at:[tc.c,tc.r]}]);setTimeout(()=>{const n=V3F.n;FXOFF=false;res(n);},300);}));
    ok(q===0,'關閉動畫時 3D 也不播特效');
    await p.evaluate(()=>{const tc=TER[SPOT.tcport],sea=Object.values(TER).find(h=>h.t==='sea'&&hd(h,tc)>=6&&hd(h,tc)<=9);window.__v3.focus(K(tc.c,tc.r),230);V3.view.pitch=.62;v3PlaceCam();
      playFx([{t:'msl',from:[sea.c,sea.r],to:[tc.c,tc.r],hit:true},{t:'salvo',from:[sea.c,sea.r],to:[tc.c+2,tc.r],n:6,I:2,surv:3,hits:2,side:'def',air:null}]);});
    await p.waitForTimeout(700);await p.screenshot({path:path.join(OUT,'v3d_fx.png')});await p.waitForTimeout(4000);await p.evaluate(()=>{FXOFF=true;});}
  { // 海有深淺、陸地高於海面（海岸有斷面）
    const r=await p.evaluate(()=>{const w=h=>v3W(h.c,h.r),H=h=>window.__v3.height(...w(h)),sea=Object.values(TER).find(h=>h.t==='sea'),cn=S.units.find(u=>u.side==='atk'&&hexOf(u).isl==='CN'),
      col=V3T.seabed.geometry.attributes.color.array,u=new Set();for(let i=0;i<col.length;i+=3)u.add(Math.round(col[i]*20)+','+Math.round(col[i+1]*20)+','+Math.round(col[i+2]*20));
      const ys=V3T.seabed.geometry.attributes.position.array;let lo=0,hi=-99;for(let i=1;i<ys.length;i+=3){lo=Math.min(lo,ys[i]);hi=Math.max(hi,ys[i]);}
      return {tp:H(TER[TAIPEI]),sea:H(sea),cn:H(hexOf(cn)),base:V3T.base,colors:u.size,lo,hi};});
    ok(r.tp>=r.base&&r.cn>=r.base-.01&&r.sea===0,'陸地高於海面：台北 '+r.tp.toFixed(2)+'、大陸 '+r.cn.toFixed(2)+'，海 '+r.sea+' km');
    ok(r.colors>=6&&r.lo<-4&&r.hi<0,'海床依深淺分色與下沉（'+r.colors+' 種顏色，最深 '+r.lo.toFixed(1)+' km）');}
  { // 階段 3（PR 3-2）：飛機、直升機、空降在 3D 畫出圖示（時間同 2D），播完全部清掉
    await p.evaluate(()=>{FXOFF=false;});
    const res={};
    for(const nm of ['bomb','cva','dog','drop','helo']){
      res[nm]=await p.evaluate(nm=>new Promise(r=>{const tc=TER[SPOT.tcport],sea=Object.values(TER).filter(h=>h.t==='sea'&&hd(h,tc)>=7&&hd(h,tc)<=10)[0];
        const O={bomb:{t:'air',k:'bomb',from:[sea.c,sea.r],at:[tc.c,tc.r],hit:true},cva:{t:'cva',from:[sea.c,sea.r],to:[tc.c,tc.r],n:3,side:'atk',hit:true,R:11},
          dog:{t:'dog',na:3,nd:3,al:1,dl:1,ctl:'atk',pst:0,dst:0},drop:{t:'drop',from:[sea.c,sea.r],at:[tc.c,tc.r],id:-1},helo:{t:'helo',from:[sea.c,sea.r],at:[tc.c,tc.r],side:'atk'}};
        const og=window.v3FxGlyph;let made=0,jets=0;window.v3FxGlyph=function(){const g=og.apply(this,arguments);made++;jets+=g.jets.length;return g;};
        const ogc=window.v3FxChutes;let chutes=0;window.v3FxChutes=function(b,n){chutes+=n;return ogc.apply(this,arguments);};
        let err=null;try{playFx([O[nm]]);}catch(e){err=String(e);}
        setTimeout(()=>{window.v3FxGlyph=og;window.v3FxChutes=ogc;r({made,jets,chutes,err});},nm==='helo'||nm==='dog'?9000:4500);}),nm);}
    ok(res.bomb.made===1&&res.bomb.jets===3&&!res.bomb.err,'轟炸機：3D 畫出三機編隊（'+res.bomb.jets+' 架）');
    ok(res.cva.made===1&&res.cva.jets===3&&!res.cva.err,'艦載機打擊：3D 畫出三機編隊（'+res.cva.jets+' 架）');
    ok(res.dog.made>=4&&!res.dog.err,'空優爭奪：3D 畫出雙方機群（'+res.dog.made+' 組）');
    ok(res.drop.made===1&&res.drop.chutes===5&&!res.drop.err,'空降：3D 畫出運輸機與 5 朵傘花');
    ok(res.helo.made===1&&res.helo.jets===1&&!res.helo.err,'直升機：3D 畫出直升機');
    await p.waitForTimeout(3000);
    const left=await p.evaluate(()=>({n:V3F.n,grp:V3F.grp?V3F.grp.children.length:-1}));
    ok(left.n===0&&left.grp===0,'飛機特效播完全部清掉（剩 '+left.n+' 個物件、群組 '+left.grp+'）');
    await p.evaluate(()=>{FXOFF=true;});}
  { // 階段 3（PR 3-3）：海馬士、火箭、潛艦、基地打擊（飛彈飛向大陸／盟國基地）在 3D 畫出，位置有效、播完全部清掉
    await p.evaluate(()=>{FXOFF=false;});
    const res={};
    for(const nm of ['hmr','atc','sub','torp','cm','bm']){
      res[nm]=await p.evaluate(nm=>new Promise(r=>{const tc=TER[SPOT.tcport],sea=Object.values(TER).filter(h=>h.t==='sea'&&hd(h,tc)>=7&&hd(h,tc)<=10)[0],cb=Object.keys(CNB)[0],bb=Object.keys(BASES)[0];
        const O={hmr:{t:'hmr',from:[tc.c,tc.r],to:[sea.c,sea.r],hit:true,atc:false},atc:{t:'hmr',from:[tc.c,tc.r],to:[sea.c,sea.r],hit:true,atc:true},
          sub:{t:'sub',from:[sea.c,sea.r],to:[tc.c,tc.r],hit:true,w:'hm'},torp:{t:'sub',from:[sea.c,sea.r],to:[tc.c,tc.r],hit:true,w:'tp'},
          cm:{t:'tfa',a:'tw',b:cb,hit:true},bm:{t:'tfa',a:cb,b:bb,hit:true}};
        const o=O[nm];let peak=0,bad=0,err=null;const iv=setInterval(()=>{peak=Math.max(peak,V3F.n);V3F.grp&&V3F.grp.children.forEach(c=>{if(!isFinite(c.position.x+c.position.y+c.position.z))bad++;});},40);
        try{playFx([o]);}catch(e){err=String(e);}
        setTimeout(()=>{clearInterval(iv);r({peak,bad,err});},nm==='cm'||nm==='torp'?5200:3800);}),nm);}
    for(const [nm,t] of [['hmr','海馬士火箭彈'],['atc','陸軍戰術飛彈'],['sub','潛射魚叉'],['torp','魚雷'],['cm','巡弋飛彈打大陸基地'],['bm','彈道飛彈打盟國基地']])
      ok(res[nm].peak>0&&res[nm].bad===0&&!res[nm].err,t+'：3D 畫出特效（'+res[nm].peak+' 個物件，座標有效）');
    await p.waitForFunction(()=>V3F.n===0&&(!V3F.grp||V3F.grp.children.length===0),null,{timeout:20000}).catch(()=>{}); // 巡弋飛彈動畫照真實比例（最長 15 秒），等播完再檢查
    const left2=await p.evaluate(()=>({n:V3F.n,grp:V3F.grp?V3F.grp.children.length:-1}));
    ok(left2.n===0&&left2.grp===0,'海馬士、潛艦、基地打擊特效播完全部清掉（剩 '+left2.n+' 個物件、群組 '+left2.grp+'）');
    await p.evaluate(()=>{FXOFF=true;});}
  { // 階段 2（PR 2-1）：佔領區、灘頭堡、射程圈（和 2D 同一份條件與清單）
    const r=await p.evaluate(()=>{const t0=TER[SPOT.tcport],hs=terList('tw',h=>h.isl==='TW').filter(h=>h.t!=='sea'&&hd(h,t0)<=3).slice(0,5);
      const o0={...S.owner},bh0=S.bh,tn=S.turn,fresh=hs.filter(h=>S.owner[h.k]!=='atk').length;render();const base=V3R.own?V3R.own.count:0;hs.forEach(h=>{S.owner[h.k]='atk';});S.bh={...(S.bh||{}),[hs[0].k]:1};S.turn=Math.max(tn,3); // 灘頭堡記的是占領的回合（0 會被當成沒有）
      RNG_ATK=1;RNG_ALL=true;render();
      const a={own:V3R.own?V3R.own.count:-1,want:base+fresh,fresh,bh:V3R.bh.filter(m=>m.visible).length,rr:RR3.length,items:V3R.items.length,
        bad:V3R.items.filter(it=>!it.segs.every(isFinite)).length,lab:V3R.items.filter(it=>it.lab).length,labWant:RR3.filter(x=>x.txt).length};
      RNG_ATK=0;RNG_ALL=false;render();a.off=V3R.items.length;a.rrOff=RR3.length;
      hs.forEach(h=>{S.owner[h.k]=o0[h.k];});S.bh=bh0;S.turn=tn;render();a.ownOff=V3R.own.count;a.base=base;return a;});
    ok(r.own===r.want&&r.ownOff===r.base,'佔領區：3D 畫出攻方佔領的 '+r.own+' 格（新增 '+r.fresh+' 格，2D 同一份條件），還原後回到 '+r.base+' 格');
    ok(r.bh>=1,'灘頭堡外框：3D 畫出（'+r.bh+' 格）');
    ok(r.rr>0&&r.items===r.rr&&r.bad===0,'射程圈：3D 畫出 2D 這次畫的全部 '+r.rr+' 個圈（座標有效）');
    ok(r.lab===r.labWant,'射程圈文字標籤：'+r.lab+'／'+r.labWant);
    ok(r.off===0&&r.rrOff===0,'關掉「射程」「攻擊」後，3D 射程圈全部清掉');}
  { // 階段 2（PR 2-2）：雷達與設施、水雷與地雷、浪高、颱風、未進場艦隊（2D 小圖示轉成貼圖看板；條件讀 2D 留在 #gD 的節點）
    const r=await p.evaluate(()=>new Promise(res=>{const t0=TER[SPOT.tcport],seaH=Object.values(TER).find(h=>h.t==='sea'&&hd(h,t0)>=3&&hd(h,t0)<=4),landH=terList('tw',h=>h.isl==='TW').find(h=>h.t!=='sea'&&hd(h,t0)<=2);
      const sv={ctrl:S.ctrl,mines:S.mines,ty:S.weather.ty,nx:S.nextW};
      S.ctrl={atk:'human',def:'human'};S.mines={[seaH.k]:1,[landH.k]:1};S.weather.ty={lon:122.2,lat:23.6,R:120,cls:Object.keys(TYC)[0],trail:[[123.4,22.4],[122.8,23]]};S.nextW={ty:{lon:121.6,lat:24.2}};render();
      setTimeout(()=>{const g=document.getElementById('gD'),q=s=>g.querySelectorAll(s).length,nodes=q(V3O_SEL);
        const a={nodes,spr:V3O.items.length,vis:V3O.items.filter(i=>i.sp.visible).length,dead:[...V3O.tex.values()].filter(e=>e.dead).length,mine:q('.mine'),eye:q('.tyeye'),fac:q('.fac'),wx:q('.wxl'),
          extra:v3OExtra().length,rr:V3R.items.length,gh:ghostFleetUnits().length,ghIn:ghostFleetUnits().filter(u=>V3U.map.has(u.id)).length};
        S.ctrl=sv.ctrl;S.mines=sv.mines;S.weather.ty=sv.ty;S.nextW=sv.nx;render();
        setTimeout(()=>{a.after=V3O.items.length;a.extraAfter=v3OExtra().length;const gq=x=>document.getElementById('gD').querySelectorAll(x).length;a.mineAfter=gq('.mine');a.eyeAfter=gq('.tyeye,.tylab');a.nodesAfter=document.getElementById('gD').querySelectorAll(V3O_SEL).length;res(a);},600);},2500);}));
    ok(r.nodes>0&&r.spr===r.nodes&&r.vis===r.nodes&&r.dead===0,'2D 小圖示轉成 3D 看板：節點 '+r.nodes+'、看板 '+r.spr+'、已載入 '+r.vis+'、失敗 '+r.dead);
    ok(r.fac>0&&r.wx>0&&r.mine===2&&r.eye===1,'雷達設施 '+r.fac+'、浪高徽章 '+r.wx+'、水雷地雷 '+r.mine+'、颱風中心 '+r.eye);
    ok(r.extra===5&&r.rr>=5,'颱風暴風圈、路徑、預測線：3D 畫出（清單 '+r.extra+'、圈線 '+r.rr+'）');
    ok(r.ghIn===r.gh,'未進場艦隊：'+r.gh+' 艘預告立牌在 3D 畫出（'+r.ghIn+'）');
    ok(r.after===r.nodesAfter&&r.mineAfter===0&&r.eyeAfter===0&&r.extraAfter===0,'條件消失後（沒有雷與颱風）：看板跟著節點更新（節點 '+r.nodesAfter+'、看板 '+r.after+'），颱風清單清空');}
  { // 階段 2（PR 2-3）：次要港口、基地標籤（可點）、機場／港口損毀、登陸提示標籤、設施可點、直升機範圍圈
    const r=await p.evaluate(()=>new Promise(res=>{const af=airfields()[0],port=PORTS.find(k=>TER[k]&&TER[k].isl==='TW'),sv={owner:S.owner[af.k],pd:S.portDown[port],ctrl:S.ctrl,mode:S.mode,sel:S.sel};
      S.ctrl={atk:'human',def:'human'};S.owner[af.k]='atk';S.portDown[port]=1;S.mode=null;S.sel=null;render();
      setTimeout(()=>{const g=document.getElementById('gD'),q=s=>g.querySelectorAll(s).length,a={nodes:q(V3O_SEL),spr:V3O.items.length,vis:V3O.items.filter(i=>i.sp.visible).length,dead:[...V3O.tex.values()].filter(e=>e.dead).length,
          mport:q('.mport'),btag:q('.btag'),af3:q('.fxt.af3'),pdown:q('.fxt.dead'),btagSpr:V3O.items.filter(i=>i.d.pick&&i.d.pick.base).length,facSpr:V3O.items.filter(i=>i.d.pick&&i.d.pick.fac).length,afk:af.k,site:V3S.items.length,siteVis:V3S.items.filter(m=>m.visible).length,siteWant:Object.values(TER).filter(h=>(v3SKind(h)==='air'||v3SKind(h)==='port')&&tileDetail0(h,0,0)).length,urban:{b:V3UR.nb,p:V3UR.np,cities:Object.values(TER).filter(h=>v3SKind(h)==='city').length,towns:Object.values(TER).filter(h=>v3SKind(h)==='town').length},siteAir:Object.values(TER).filter(h=>h.t==='air').length,lines:V3O.lines.length,btl:q('.btl'),rv:{tri:V3RV.water?V3RV.water.geometry.index.count/3:0,bank:!!V3RV.bank,lakes:V3RV.lakes.length/2,lb:V3RV.labels.length,want:RIVERS.length+TRIBS.length,lw:OUTER_LAKES.filter(l=>l[1].length>=3).length},djb:V3LM.items.map(i=>i.n).join(),lmw:LANDMARKS.map(x=>x[0]).join()};
        // 點基地標籤：把滑鼠放在看板中心，走 3D 的點擊流程
        const it=V3O.items.find(i=>i.d.pick&&i.d.pick.base===af.k);let hit=null,fh=null;
        if(it){window.__v3.focus(K(...[it.d.hex.c,it.d.hex.r]),120);V3.view.pitch=1.1;v3PlaceCam();const sp=it.sp,ks=v3UScale(),sc=v3ScreenOf(sp.position.x,sp.position.y,sp.position.z),w=sp.scale.x/ks,h=sp.scale.y/ks;
          if(sc){const cx=sc[0]-sp.center.x*w+w/2,cy=sc[1]-(1-sp.center.y)*h+h/2;S.baseSel=null;v3Click(cx,cy);hit=S.baseSel;}}
        const f=V3O.items.find(i=>i.d.pick&&i.d.pick.fac);
        if(f){window.__v3.focus(K(...[f.d.hex.c,f.d.hex.r]),120);V3.view.pitch=1.1;v3PlaceCam();const sp=f.sp,ks=v3UScale(),sc=v3ScreenOf(sp.position.x,sp.position.y,sp.position.z),w=sp.scale.x/ks,h=sp.scale.y/ks;
          if(sc){const cx=sc[0]-sp.center.x*w+w/2,cy=sc[1]-(1-sp.center.y)*h+h/2;fh=v3PickAt(cx,cy).fac;}a.facWant=f.d.pick.fac;}
        a.hit=hit;a.fh=fh;
        // 直升機範圍圈
        const hu=S.units.find(u=>alive(u)&&u.side==='def');let heli=null;if(hu){S.mode='helo';S.heloU=hu.id;render();heli=RR3.some(x=>x.circles[0][0]===hu.c&&x.circles[0][1]===hu.r&&x.R===ASW.R+.5);S.mode=null;}
        a.heli=heli;a.hu=!!hu;
        S.owner[af.k]=sv.owner;if(sv.pd)S.portDown[port]=sv.pd;else delete S.portDown[port];S.ctrl=sv.ctrl;S.mode=sv.mode;S.sel=sv.sel;render();
        setTimeout(()=>{a.after=V3O.items.length;a.nodesAfter=document.getElementById('gD').querySelectorAll(V3O_SEL).length;a.pdAfter=document.getElementById('gD').querySelectorAll('.fxt.dead').length;a.pdWant=Object.keys(S.portDown||{}).filter(k=>S.portDown[k]&&TER[k]).length;res(a);},600);},700);}));
    ok(r.nodes>0&&r.spr===r.nodes&&r.vis===r.nodes&&r.dead===0,'2D 小圖示轉成 3D 看板（含 2-3）：節點 '+r.nodes+'、看板 '+r.spr+'、已載入 '+r.vis+'、失敗 '+r.dead);
    ok(r.mport>=5&&r.btag>=3&&r.af3>=1&&r.pdown>=1,'次要港口 '+r.mport+'、基地標籤 '+r.btag+'、機場損毀 '+r.af3+'、港口損毀 '+r.pdown);
    ok(r.site>0&&r.site===r.siteWant&&r.siteVis===r.site&&r.siteAir>0,'機場跑道、港口碼頭貼在地面：'+r.siteVis+'／'+r.siteWant+' 處（機場 '+r.siteAir+' 座）');
    ok(r.rv.tri>1000&&r.rv.bank&&r.rv.lakes===r.rv.lw&&r.rv.lb>=r.rv.want&&r.djb===r.lmw,'河流與湖泊：河道 '+r.rv.tri+' 個三角形、湖泊 '+r.rv.lakes+' 個、河名 '+r.rv.lb+' 個（台灣主流與支流 '+r.rv.want+' 條）；地標模型 '+r.djb);
    ok(r.urban.p===r.urban.cities+r.urban.towns&&r.urban.b>=r.urban.cities*10+r.urban.towns*3,'城市與城鎮改 3D 建築：'+r.urban.b+' 棟、市區底色 '+r.urban.p+' 處（城市 '+r.urban.cities+'、城鎮 '+r.urban.towns+'）');
    ok(r.btl>0&&r.lines===r.btl,'基地標籤連到機場的細線：2D '+r.btl+' 條、3D '+r.lines+' 條');
    ok(r.btagSpr===r.btag&&r.hit===r.afk,'基地標籤可點：點 3D 看板中心 → 選到該機場（'+r.hit+'／'+r.afk+'）');
    ok(r.facSpr>0&&r.fh===r.facWant,'設施圖示可點：點看板中心得到設施（'+r.fh+'／'+r.facWant+'）');
    ok(!r.hu||r.heli,'直升機範圍圈：3D 射程圈清單有它（'+(r.hu?r.heli:'沒有直升機，略過')+'）');
    ok(r.after===r.nodesAfter&&r.pdAfter===r.pdWant,'還原後：看板跟著節點更新（節點 '+r.nodesAfter+'、看板 '+r.after+'）、港口損毀標記數＝目前損毀的港口數（'+r.pdAfter+'／'+r.pdWant+'）');}
  { // PR 1-4：沒有東西在動就不重畫
    await p.waitForTimeout(1500);const f0=await p.evaluate(()=>window.__v3.frames);await p.waitForTimeout(800);
    const a=await p.evaluate(()=>({f:window.__v3.frames,loop:window.__v3.loop}));ok(a.f===f0&&!a.loop,'靜止時停止重畫（0.8 秒內重畫 '+(a.f-f0)+' 次，繪製迴圈 '+(a.loop?'仍在跑':'已停')+'）');
    const r=await p.evaluate(()=>{const c=document.getElementById('map3d').getBoundingClientRect();return [c.left+c.width/2,c.top+c.height/2];});
    await p.mouse.move(r[0],r[1]);await p.mouse.wheel(0,-200);await p.waitForTimeout(300);
    const f2=await p.evaluate(()=>window.__v3.frames);ok(f2>a.f,'滾輪縮放後恢復重畫（'+(f2-a.f)+' 次）');
    await p.waitForTimeout(1500);const f3=await p.evaluate(()=>window.__v3.frames);await p.evaluate(()=>render());await p.waitForTimeout(300);
    ok(await p.evaluate(f3=>window.__v3.frames>f3,f3),'render()（v3Sync）後重畫');}
  { // PR 1-4：2D ↔ 3D 切換時看同一個地方
    await p.evaluate(()=>{if(typeof setTilt==='function')setTilt(0);});
    const c2=()=>p.evaluate(()=>{const w=document.querySelector('.mapwrap').getBoundingClientRect(),x=w.left+w.width/2,y=w.top+w.height/2,e=document.elementFromPoint(x,y);if(!e)return null;
      const el=e.closest('[data-k]');if(el)return el.getAttribute('data-k');const sp=e.closest('[data-sea]');if(sp)return seaHexAt(sp,x,y);const u=e.closest('g.u[data-id]');if(u){const v=S.units.find(z=>z.id===+u.dataset.id);return v?K(v.c,v.r):null;}return null;});
    const k1=await p.evaluate(()=>{const h=TER[SPOT.tcport];window.__v3.focus(K(h.c,h.r));return K(h.c,h.r);});
    await p.evaluate(()=>setView3d(false));await p.waitForTimeout(400);const g1=await c2();
    const d1=await p.evaluate(([a,b])=>a&&b&&TER[a]&&TER[b]?hd(TER[a],TER[b]):99,[k1,g1]);ok(d1<=2,'3D→2D：2D 畫面中心 '+g1+' 在 3D 對準的 '+k1+' 附近（'+d1+' 格）');
    const k2=await p.evaluate(()=>{const w=document.querySelector('.mapwrap');w.scrollLeft+=w.clientWidth*.8;w.scrollTop+=w.clientHeight*.5;return 1;});await p.waitForTimeout(300);const g2=await c2();
    await p.evaluate(()=>setView3d(true));await p.waitForTimeout(400);
    const k3=await p.evaluate(()=>window.__v3.hexAt(V3.view.tx,V3.view.tz));const d2=await p.evaluate(([a,b])=>a&&b&&TER[a]&&TER[b]?hd(TER[a],TER[b]):99,[g2,k3]);
    ok(d2<=2,'2D→3D：3D 對準 '+k3+' 在 2D 畫面中心 '+g2+' 附近（'+d2+' 格）');}
  const m0=await p.evaluate(()=>window.__v3.mem());
  for(let i=0;i<10;i++){await p.evaluate(()=>setView3d(false));await p.waitForTimeout(150);await p.evaluate(()=>setView3d(true));await p.waitForTimeout(250);}
  const m1=await p.evaluate(()=>window.__v3.mem());
  ok(JSON.stringify(m0)===JSON.stringify(m1),'切換十次記憶體不增加：'+JSON.stringify(m0)+' → '+JSON.stringify(m1));
  { // PR 1-4：繪圖中斷（WebGL context lost）→ 切回 2D 並提示；恢復後可再進 3D
    await p.evaluate(()=>{window.__lc=V3.r.getContext().getExtension('WEBGL_lose_context');window.__lc.loseContext();});await p.waitForTimeout(600);
    const a=await p.evaluate(()=>({on:window.__v3.on,t:document.getElementById('toast').textContent}));ok(!a.on&&/繪圖中斷/.test(a.t),'繪圖中斷：自動切回 2D 並提示（'+a.t+'）');
    await p.evaluate(()=>window.__lc.restoreContext());await p.waitForTimeout(800);await p.evaluate(()=>setView3d(true));await p.waitForTimeout(800);
    ok(await p.evaluate(()=>window.__v3.on),'繪圖恢復後可再切回 3D');}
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
  { // PR 1-4：第 1 回合玩家階段開始，鏡頭對準己方（每階段一次）；電腦行動時鏡頭不動
    for(let i=0;i<200&&!(await m.evaluate(()=>humanTurn()&&document.querySelector('#modal').hidden));i++){await L.modalClick(m);await m.waitForTimeout(100);}
    await m.waitForTimeout(800);
    const a=await m.evaluate(()=>{const d=FOCUS_DONE.get(S)||{},v=V3.view,pts=S.units.filter(u=>u.side===S.phase&&u.hp>0);let seen=0;
      for(const u of pts){const w=v3W(u.c,u.r),q=new V3.T.Vector3(w[0],v3Height(w[0],w[1]),w[1]).project(V3.cam);if(Math.abs(q.x)<=1&&Math.abs(q.y)<=1&&q.z<1)seen++;}
      return {done:!!d[S.phase],turn:S.turn,seen,n:pts.length,v:[v.tx,v.tz]};});
    ok(a.done&&a.turn===1&&a.seen>0,'手機 3D：第 1 回合玩家階段開始時鏡頭對準己方（畫面內己方 '+a.seen+'/'+a.n+'）');
    let moved=false;for(let i=0;i<400&&await m.evaluate(()=>S.turn<2||!humanTurn());i++){await L.modalClick(m);
      moved=moved||await m.evaluate(v=>Math.hypot(V3.view.tx-v[0],V3.view.tz-v[1])>1e-6,a.v);
      await m.evaluate(()=>{if(humanTurn()&&S.turn===1){const b=document.querySelector('#mbAssist,#btnAssist');if(b)b.click();}});await m.waitForTimeout(100);}
    ok(!moved,'電腦行動到第 2 回合，鏡頭都沒有被移動');}
  await m.screenshot({path:path.join(OUT,'v3d_mobile.png')});ok(errs.length===0,'手機無頁面錯誤'+(errs.length?'：'+errs[0]:''));
  { // 瀏覽器快取著舊版 three.min.js（缺 RingGeometry）：要自動切回 2D、不出現頁面錯誤，不能停在空白畫布
    const q=await b.newPage({viewport:{width:1280,height:800}}),qe=[];q.on('pageerror',e=>qe.push(e.message));let vurl='';
    await q.route('**/vendor/three.min.js*',r=>{vurl=r.request().url();r.fulfill({body:require('child_process').execSync('git show 0375420:taiwan-strait-landing/vendor/three.min.js',{cwd:L.ROOT,maxBuffer:1<<24}),contentType:'text/javascript'});});
    await q.goto(url+'?debug=1&nojank=1&fast=1');await q.waitForTimeout(1200);await L.startGame(q).catch(()=>{});
    await q.evaluate(()=>setView3d(true));await q.waitForTimeout(2500);
    ok(/three\.min\.js\?v=\d{4}-/.test(vurl),'載入 Three.js 帶版本參數：'+vurl.replace(/^.*vendor\//,''));
    const st=await q.evaluate(()=>({on:window.__v3.on,cv:document.getElementById('map3d').hidden,toast:(document.getElementById('toast')||{}).textContent||''}));
    ok(!st.on&&st.cv&&/切回 2D|維持 2D/.test(st.toast),'舊版打包檔：自動切回 2D 並提示（'+st.toast+'）');
    await q.evaluate(()=>render());ok(qe.length===0,'舊版打包檔：無頁面錯誤'+(qe.length?'：'+qe[0]:''));await q.close();}
  { // PR 1-4：不支援 WebGL：直接提示並維持 2D，不下載 Three.js
    const q=await b.newPage({viewport:{width:1280,height:800}}),qe=[];q.on('pageerror',e=>qe.push(e.message));let got=false;
    await q.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:g.call(this,t,...a);};});
    await q.route('**/vendor/three.min.js*',r=>{got=true;r.continue();});
    await q.goto(url+'?debug=1&nojank=1&fast=1');await q.waitForTimeout(1200);await L.startGame(q).catch(()=>{});
    await q.evaluate(()=>setView3d(true));await q.waitForTimeout(1200);
    const st=await q.evaluate(()=>({on:window.__v3.on,t:document.getElementById('toast').textContent,v:localStorage.getItem('tsl-view')}));
    ok(!st.on&&/不支援 WebGL/.test(st.t)&&!got&&st.v==='2d','不支援 WebGL：維持 2D、提示、沒有下載 Three.js（'+st.t+'）');
    ok(qe.length===0,'不支援 WebGL：無頁面錯誤'+(qe.length?'：'+qe[0]:''));await q.close();}
  { // 巡弋飛彈 3D 軌跡：貼地低飛、翻山脊前先抬升、末端俯衝；不再是高高的拋物線，也不逐點跟著山形抖動
    const p=await L.open(b,url,'?debug=1',{fast:true,wait:1500});await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3.on,null,{timeout:60000});
    const cr=await p.evaluate(()=>{const hs=Object.values(TER).filter(h=>h.isl==='TW'),top=hs.map(h=>{const w=v3W(h.c,h.r);return {h,ht:v3Height(w[0],w[1])};}).sort((a,b)=>b.ht-a.ht)[0],c=cen(top.h.c,top.h.r);
      const A=[(c[0]-160)*V3K,(c[1]-50)*V3K],B=[(c[0]+160)*V3K,(c[1]+50)*V3K],hA=v3Height(A[0],A[1])+.4,hB=v3Height(B[0],B[1])+.4,out={};
      for(const kind of ['cm','asm']){const pr=v3FxCruise(A,B,kind,hA,hB),N=pr.length-1;let mxD=0,minClr=1e9,maxClr=-1e9,sea=0;
        for(let i=0;i<=N;i++){const k=i/N,x=A[0]+(B[0]-A[0])*k,z=A[1]+(B[1]-A[1])*k,g=v3Height(x,z);if(i>0)mxD=Math.max(mxD,Math.abs(pr[i]-pr[i-1]));if(i>2&&i<N-2){minClr=Math.min(minClr,pr[i]-g);maxClr=Math.max(maxClr,pr[i]-g);}}
        out[kind]={st:Math.hypot(B[0]-A[0],B[1]-A[1])/N,mxD,minClr,maxClr,ends:Math.abs(pr[0]-hA)<1e-6&&Math.abs(pr[N]-hB)<1e-6,peak:Math.max(...pr)};}
      out.top=top.ht;return out;});
    for(const kind of ['cm','asm']){const o=cr[kind];ok(o.ends&&o.minClr>=0&&o.maxClr<cr.top+8&&o.mxD<=o.st*.65,'3D 巡弋飛彈軌跡（'+(kind==='cm'?'對地':'反艦')+'）：起點終點正確、全程高於地形（最低 '+o.minClr.toFixed(2)+'）、相鄰節點高度變化 ≤ '+(o.st*.65).toFixed(2)+'（實測 '+o.mxD.toFixed(2)+'，平順不抖動）、最高 '+o.peak.toFixed(1));}
    await p.close();}
  { // 低角度遠景：遠的棋子較小、較淡、較糊（俯視則不變）
    const p=await L.open(b,url,'?debug=1',{fast:false,wait:1500});
    await p.evaluate(()=>{for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});
    await L.startGame(p).catch(()=>{});await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3&&window.__v3.on,null,{timeout:60000});await p.waitForTimeout(1500);
    const r=await p.evaluate(()=>{const f=()=>{const a=[...V3U.map.values()].map(g=>v3UFar(g));return {smin:Math.min(...a.map(x=>x.s)),hmax:Math.max(...a.map(x=>x.h))};};
      V3.view.pitch=1.5;const top=f();V3.view.pitch=.25;V3.view.dist*=.6;const low=f();return {top,low};});
    ok(r.low.smin<.75&&r.low.hmax>.1&&r.top.smin>r.low.smin&&r.top.hmax<=r.low.hmax,'3D 低角度：遠處棋子縮小並變淡（最小比例 '+r.low.smin.toFixed(2)+'，霞光 '+r.low.hmax.toFixed(2)+'；俯視 '+r.top.smin.toFixed(2)+'）');
    await p.close();}
  { // 單位移動在 3D：要滑過去（和 2D 一樣），不是瞬間移動
    const p=await L.open(b,url,'?debug=1',{fast:false,wait:1500});
    await p.evaluate(()=>{for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});
    await L.startGame(p).catch(()=>{});await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3&&window.__v3.on,null,{timeout:60000});await p.waitForTimeout(1500);
    for(let i=0;i<200&&!(await p.evaluate(()=>humanTurn()&&document.querySelector('#modal').hidden));i++){await L.modalClick(p);await p.waitForTimeout(100);}
    const r=await p.evaluate(()=>{const u=S.units.find(x=>x.side===S.phase&&alive(x)&&!x.moved&&[...reach(x).values()].some(v=>v.kind==='move'||v.kind==='sail'));if(!u)return {none:1};
      const rc=reach(u);let best=null,bd=0;for(const [k,v] of rc){if(v.kind!=='move'&&v.kind!=='sail')continue;const d=hd(hexOf(u),TER[k]);if(d>bd){bd=d;best=k;}}
      const id=u.id,g=V3U.map.get(id),from=[g.position.x,g.position.z];humanMove(u,best,rc.get(best).kind);render();
      const w=v3W(u.c,u.r),tot=Math.hypot(w[0]-from[0],w[1]-from[1]),d0=Math.hypot(g.position.x-from[0],g.position.z-from[1]);return {tot,d0,sl:!!g.userData.slide,bd};});
    ok(!r.none&&r.bd>=2&&r.sl&&r.d0<r.tot*.3,'3D 單位移動：移動後先留在原位、開始滑動（共 '+(r.tot||0).toFixed(0)+'，剛開始 '+(r.d0||0).toFixed(0)+'）');
    await p.waitForFunction(()=>{const g=[...V3U.map.values()].filter(x=>x.userData.slide);return !g.length;},null,{timeout:12000}).catch(()=>{});
    const e=await p.evaluate(()=>{const u=S.units.find(x=>S.undo&&x.id===S.undo.id),g=V3U.map.get(u.id),w=v3W(u.c,u.r),sp=stackPos(u);return Math.hypot(g.position.x-(w[0]+sp[0]*V3K),g.position.z-(w[1]+sp[1]*V3K));});
    ok(e<1e-3,'3D 單位移動：滑完後停在目標格（誤差 '+e.toFixed(3)+'）');ok(p.errs.length===0,'3D 單位移動：無頁面錯誤');await p.close();}
  { // 影片模式在 3D：能播、能跳格、有變動的格子畫黃色強調圈（2D：.vfocus）
    const p=await L.open(b,url,'?debug=1',{fast:true,wait:1500});
    await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3.on,null,{timeout:60000});
    await p.evaluate(()=>{const e=document.getElementById('optMode');e.value='video';e.dispatchEvent(new Event('change'));for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});
    await p.waitForFunction(()=>V.fr&&V.fr.length>10,null,{timeout:240000}).catch(()=>{});await p.waitForTimeout(1500);
    const vo=await p.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),res={on:V3.on,frames:V.fr.length,units0:V3U.map.size};
      const fi=V.fr.findIndex(f=>f.S.focus&&f.S.focus.length>0&&f.S.units.length>20);res.fi=fi;
      if(fi>=0){vShow(fi,true,false);await w(1200);const nodes=document.querySelectorAll('#gD .vfocus').length;res.foc=[V3O.items.filter(i=>i.d.pulse).length,nodes];res.units=[V3U.map.size,S.units.length];
        res.op=V3O.items.filter(i=>i.d.pulse).every(i=>i.sp.visible&&i.sp.material.opacity>0);}
      vShow(Math.floor(V.fr.length*.7),true,false);await w(800);res.units2=[V3U.map.size,S.units.filter(u=>u.hp>0).length>0];res.ok=true;return res;});
    ok(vo.on&&vo.frames>10&&vo.fi>=0&&vo.foc&&vo.foc[0]===vo.foc[1]&&vo.foc[0]>0&&vo.op&&vo.units2[0]>0,'3D 影片模式：播放 '+vo.frames+' 格、跳格後強調圈 3D '+(vo.foc&&vo.foc[0])+'／2D '+(vo.foc&&vo.foc[1])+'、棋子 '+(vo.units2&&vo.units2[0]));
    const ve=await p.evaluate(()=>(window.__errs||[]).length);ok(!p.errs.length,'3D 影片模式：沒有頁面錯誤'+(p.errs.length?'：'+p.errs[0]:''));
    await p.close();}
  { // 手把：3D 時右搖桿平移鏡頭、L2／R2 縮放
    const p=await L.open(b,url,'?debug=1',{fast:true,wait:1500,pad:true});
    await p.evaluate(()=>{for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});await L.startGame(p).catch(()=>{});
    await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3.on,null,{timeout:60000});await p.waitForTimeout(1500);
    const hold=async(f,ms)=>{await p.evaluate(f,1);await p.waitForTimeout(ms);await p.evaluate(f,0);await p.waitForTimeout(150);};
    const st=()=>p.evaluate(()=>({tx:V3.view.tx,tz:V3.view.tz,d:V3.view.dist}));
    const s0=await st();await hold(v=>{__pad.axes[2]=v;},500);const s1=await st();await hold(v=>{__pad.axes[3]=v;},500);const s2=await st();
    await hold(v=>{__pad.buttons[7].value=v;__pad.buttons[7].pressed=!!v;},500);const s3=await st();await hold(v=>{__pad.buttons[6].value=v;__pad.buttons[6].pressed=!!v;},500);const s4=await st();
    ok(Math.abs(s1.tx-s0.tx)+Math.abs(s1.tz-s0.tz)>5&&Math.abs(s2.tx-s1.tx)+Math.abs(s2.tz-s1.tz)>5,'3D 手把：右搖桿左右、上下都能平移鏡頭（'+Math.round(Math.hypot(s1.tx-s0.tx,s1.tz-s0.tz))+'、'+Math.round(Math.hypot(s2.tx-s1.tx,s2.tz-s1.tz))+'）');
    ok(s3.d<s2.d*.9&&s4.d>s3.d*1.1,'3D 手把：R2 拉近、L2 拉遠（'+Math.round(s2.d)+' → '+Math.round(s3.d)+' → '+Math.round(s4.d)+'）');
    await p.close();}
  { // 棋子大小跟著鏡頭距離（和 2D 一樣：遠看縮小、只留兵種符號；近看才有文字）
    const p=await L.open(b,url,'?debug=1',{fast:true,wait:1500});
    await p.evaluate(()=>{for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});await L.startGame(p).catch(()=>{});
    await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3.on,null,{timeout:60000});await p.waitForTimeout(1200);
    const o=await p.evaluate(async()=>{const d0=V3.view.dist,w=ms=>new Promise(r=>setTimeout(r,ms)),res={};
      for(const [n,d] of [['far',700],['near',120]]){V3.view.dist=d;v3PlaceCam();await w(900);const gs=[...V3U.map.values()].filter(g=>g.userData.sp.material.map&&!g.userData.occ);
        const ov=V3O.items.find(i=>!i.d.mv),bt=V3O.items.filter(i=>i.d.mv);res[n]={ow:ov?+ov.sp.scale.x.toFixed(5):0,btVis:bt.filter(i=>i.sp.material.opacity>0).length,bt:bt.length,m:+V3U.m.toFixed(2),zlo:V3U.zlo,w:gs[0]&&+gs[0].userData.sp.scale.x.toFixed(5),z:gs.every(g=>n==='far'?(!g.userData.sp.visible&&g.userData.sp2.visible):(g.userData.sp.visible&&!g.userData.sp2.visible)),tf:+V3U.tf.toFixed(2),n:gs.length};}
      V3.view.dist=d0;v3PlaceCam();await w(500);return res;});
    ok(o.far.zlo&&o.far.m<.7&&o.far.z&&!o.near.zlo&&o.near.m>1.3&&o.near.z&&o.far.w<o.near.w&&o.far.ow<o.near.ow&&o.far.btVis===0&&o.near.btVis===o.near.bt,'棋子隨鏡頭距離：遠看縮小且只留符號（m='+o.far.m+'）、近看正常大小有文字（m='+o.near.m+'）；標示隨之縮放、基地標籤遠看隱藏（'+o.far.btVis+'／'+o.near.btVis+'）');
    const ou=await p.evaluate(()=>{const land=[...OFINE.values()].find(h=>h.t!=='sea'),sea=[...OFINE.values()].find(h=>h.t==='sea');const w=h=>[h.x*V3K,h.y*V3K];
      const bx=v3Bounds(),v=V3.view,t0=[v.tx,v.tz];v.tx=bx.x1+300;v.tz=bx.z0-300;v3Clamp();const moved=[v.tx>bx.x1,v.tz<bx.z0];v.tx=t0[0];v.tz=t0[1];v3PlaceCam();
      return {kids:V3T.outer?V3T.outer.children.length:0,hl:v3Height(...w(land)),hs:v3Height(...w(sea)),base:V3T.base,moved};});
    ok(ou.kids>=15&&ou.hl===ou.base&&ou.hs===0&&ou.moved[0]&&ou.moved[1],'3D 外圍陸地：'+ou.kids+' 塊（大陸北段、九州、琉球、呂宋、關島…）；外圍陸地高度＝'+ou.hl+'、外圍海面＝'+ou.hs+'；鏡頭可移到遊戲格以外');
    const om=await p.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),res={},orig=window.mapClickAt;let got=null;window.mapClickAt=pk=>{got=pk;};
      const g=document.getElementById('gD'),v=V3.view,d0=v.dist,p0=[v.tx,v.tz,v.pitch];
      res.cn=[V3O.items.filter(i=>i.d.pick&&i.d.pick.cn).length,g.querySelectorAll('.mcg').length];res.b=[V3O.items.filter(i=>i.d.pick&&i.d.pick.b).length,g.querySelectorAll('.mbg').length];
      res.lbl=[V3OL.items.length,V3OL.items.filter(i=>i.sp.visible).length];
      const click=async(wx,wz,dist)=>{v.tx=wx;v.tz=wz;v.dist=dist;v.pitch=1.25;v3PlaceCam();await w(900);got=null;const y=v3Height(wx,wz)+.8,sc=v3ScreenOf(wx,y,wz);if(sc)v3Click(sc[0],sc[1]);return got;};
      const ci=V3O.items.find(i=>i.d.pick&&i.d.pick.cn);res.gotCn=ci?(await click(ci.d.wx,ci.d.wz,160)||{}).cn===ci.d.pick.cn:false;
      const bi=V3O.items.find(i=>i.d.pick&&i.d.pick.b);res.gotB=bi?(await click(bi.d.wx,bi.d.wz,160)||{}).b===bi.d.pick.b:false;
      const fk=[...v3FarKeys().entries()].find(e=>e[1]==='伊特巴雅特'),fh=OFINE.get(fk[0]); /* 選沒有基地標記壓在上面的地點（黃山、梅州、舟山有大陸基地標記，點到的是標記） */res.far=fk[1];res.gotFar=(await click(fh.x*V3K,fh.y*V3K,150)||{}).far===fk[1];
      window.mapClickAt=orig;v.tx=p0[0];v.tz=p0[1];v.dist=d0;v.pitch=p0[2];v3PlaceCam();return res;});
    ok(om.cn[0]===om.cn[1]&&om.cn[0]>=10&&om.b[0]===om.b[1]&&om.b[0]>=3&&om.lbl[0]>=30&&om.lbl[1]===om.lbl[0],'3D 外圍標記：大陸基地 '+om.cn[0]+'／'+om.cn[1]+'、美日基地 '+om.b[0]+'／'+om.b[1]+'、地名與城市看板 '+om.lbl[1]+'／'+om.lbl[0]);
    ok(om.gotCn&&om.gotB&&om.gotFar,'3D 點外圍：點大陸基地得到 cn、點美日基地得到 b、點外圍地點（'+om.far+'）得到 far');
    const fx=await p.evaluate(async()=>{const d0=V3.view.dist,w=ms=>new Promise(r=>setTimeout(r,ms)),res={};
      for(const [n,d] of [['far',700],['near',120]]){V3.view.dist=d;v3PlaceCam();await w(700);
        const G=v3FxGlyph('air',['j16','j16','j16'],'#fff',{});G.setAttribute('transform','translate(300 300) rotate(0) scale(1)');v3FxGlyphUpdate(G);
        const sp=G.jets[0].sp,tn=v3FxText?(()=>{const n0=v3FxGrp().children.length;v3FxText([300,300],'測試','atk',3000);const s=v3FxGrp().children[v3FxGrp().children.length-1];return s;})():null;await w(200);
        res[n]={bld:V3UR.city.visible,pc:V3UR.pcity.visible,k:+v3FxK().toFixed(2),jet:+sp.scale.x.toFixed(5),txt:tn?+tn.scale.x.toFixed(5):0,tv:tn?tn.visible&&tn.material.opacity>0:0};G.remove();}
      V3.view.dist=d0;v3PlaceCam();await w(400);return res;});
    ok(!fx.far.bld&&fx.far.pc&&fx.near.bld,'城市建築遠看隱藏（只留市區底色）、近看顯示');
    ok(fx.far.k<fx.near.k&&fx.near.k===1&&fx.far.jet<fx.near.jet*.7&&fx.far.txt<fx.near.txt*.7,'3D 特效跟著縮放：遠看飛機圖示與飄字變小（係數 '+fx.far.k+'／'+fx.near.k+'；飛機 '+fx.far.jet+'／'+fx.near.jet+'；字 '+fx.far.txt+'／'+fx.near.txt+'）');
    const oc=await p.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),c=TER[SPOT.tcport],st=()=>({hid:[...V3U.map.values()].filter(g=>g.userData.occ).length,bad:[...V3U.map.values()].filter(g=>g.userData.occ&&(g.userData.sp.visible||g.userData.sp2.visible)).length,
        pk:[...V3U.map.values()].filter(g=>g.userData.occ&&v3UnitAtScreen(...(()=>{const s=v3ScreenOf(g.position.x,g.position.y+.8+8,g.position.z);return s||[-9,-9];})())===g.userData.u).length});
      window.__v3.focus(K(c.c,c.r),200);V3.view.pitch=.14;V3.view.yaw=0;v3PlaceCam();await w(900);const lo=st();V3.view.pitch=1.3;v3PlaceCam();await w(900);const hi=st();return {lo,hi};});
    ok(oc.lo.hid>0&&oc.lo.bad===0&&oc.lo.pk===0&&oc.hi.hid===0&&oc.hi.bad===0,'低視角：被山擋住的棋子不畫也不能點（'+oc.lo.hid+' 個）；高視角全部看得到（'+oc.hi.hid+' 個被擋）');
    await p.close();}
  { // PR 1-4：3D 下持續卡頓 → 提示切回 2D（不影響 2D 的動畫提示）
    const q=await L.open(b,url,'?debug=1',{fast:false,wait:1500,jank:true});
    await q.evaluate(()=>{for(let i=0;i<14;i++){const n=document.querySelector('#wzNext');if(n&&!n.disabled)n.click();}document.querySelector('#btnStart').click();});await L.startGame(q).catch(()=>{});
    await q.evaluate(()=>setView3d(true));await q.waitForFunction(()=>window.__v3.on,null,{timeout:60000});
    const a=await q.evaluate(()=>{__jank.JANK.t0=0;localStorage.removeItem('tsl-v3jank');const buf=Array(40).fill(90);__jank.eval(buf);__jank.eval(buf);const c=document.getElementById('jankCard');
      return {card:!!c&&!!c.querySelector('#jankV2d'),off:!!(c&&c.querySelector('#jankOff')),asked2d:!!S.jankAsked};});
    ok(a.card&&!a.off&&!a.asked2d,'3D 卡頓：出現「切回 2D」提示（不是 2D 的關閉動畫提示）');
    await q.click('#jankV2d');await q.waitForTimeout(400);ok(await q.evaluate(()=>!window.__v3.on&&!document.getElementById('jankCard')),'按「切回 2D」：回到 2D');
    await q.close();}
  await b.close();s.close();console.log(fails?'失敗 '+fails+' 項':'全部通過');process.exit(fails?1:0);})();
