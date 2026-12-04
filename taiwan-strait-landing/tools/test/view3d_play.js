// 3D 地圖 PR 1-3 驗收：同一個固定種子的對局，分別在 2D 與 3D 用「真的滑鼠點擊」完成
// 選單位 → 移動 → 選單位 → 攻擊 → 結束階段，比對戰報最後幾行與所有單位位置／戰力必須完全相同。
// 單獨執行：node tools/test/view3d_play.js（軟體繪圖，約 1～2 分鐘）
const L=require('./lib.js'),{chromium}=require('playwright');
const SEED=20261204;
async function plan(p){return p.evaluate(()=>{ // 依目前狀態挑動作（兩邊狀態相同，挑出來也相同）
  const mine=S.units.filter(u=>u.side===S.phase&&!u.acted&&!subHidden(u)&&!u.ship&&!u.dropHide&&stackVis(K(u.c,u.r)).length===1);
  const empty=k=>{const h=TER[k];return !unitsAt(k).length&&nbrs(h.c,h.r).every(n=>!n||!unitsAt(n.k).length)&&ring2(h).every(n=>!unitsAt(n.k).length);};
  let mv=null;for(const u of mine){const ks=[...reach(u)].filter(([k,v])=>(v.kind==='move'||v.kind==='sail')&&empty(k)).map(([k])=>k).sort();if(ks.length){mv={id:u.id,k:ks[Math.floor(ks.length/2)]};break;}}
  let at=null;for(const u of mine){if(mv&&u.id===mv.id)continue;const ts=targets(u).filter(t=>!subHidden(t)&&stackVis(K(t.c,t.r)).length===1);if(ts.length){at={id:u.id,t:ts[0].id};break;}}
  return {mv,at};});}
async function pt2d(p,what){return p.evaluate(w=>{ // 2D：把目標捲進畫面，找一個 mapPickSVG 會選到它的點
  const wr=document.querySelector('.mapwrap'),svg=$('#map'),m=svg.getScreenCTM();
  const want=w.id!=null?(pk=>pk.id===w.id):(pk=>pk.k===w.k&&pk.id==null);
  let x0,y0;if(w.id!=null){const r=document.querySelector('#map g.u[data-id="'+w.id+'"] rect.body').getBoundingClientRect();x0=r.left+r.width/2;y0=r.top+r.height/2;}
  else{const h=TER[w.k],c=cen(h.c,h.r),q=new DOMPoint(c[0],c[1]).matrixTransform(m);x0=q.x;y0=q.y;}
  const b=wr.getBoundingClientRect();wr.scrollLeft+=x0-(b.left+b.width/2);wr.scrollTop+=y0-(b.top+b.height/2);
  const dx=(b.left+b.width/2)-x0,dy=(b.top+b.height/2)-y0;x0+=dx;y0+=dy;
  for(const [ox,oy] of [[0,0],[0,4],[0,-4],[4,0],[-4,0],[0,8]]){const x=x0+ox,y=y0+oy,el=document.elementFromPoint(x,y);if(!el||!svg.contains(el))continue;
    const pk=mapPickSVG({target:el,clientX:x,clientY:y});if(want(pk))return [x,y];}
  return null;},what);}
async function pt3d(p,what){return p.evaluate(w=>{ // 3D：鏡頭移到目標上方，找一個 v3PickAt 會選到它的點
  const u=w.id!=null?S.units.find(x=>x.id===w.id):null,k=u?K(u.c,u.r):w.k;window.__v3.focus(k,150);V3.view.pitch=1.35;v3PlaceCam();v3Sync();
  const want=w.id!=null?(pk=>pk.id===w.id):(pk=>pk.k===w.k&&pk.id==null),cv=document.getElementById('map3d');
  const pts=[];if(u){const s=window.__v3.projectUnit(u.id);if(s)pts.push(s);}else{const h=TER[k],c=v3W(h.c,h.r);for(const [ox,oz] of [[0,0],[0,2.5],[0,4],[2.5,0],[-2.5,0],[0,-2.5]]){const s=v3ScreenOf(c[0]+ox,v3Height(c[0]+ox,c[1]+oz),c[1]+oz);if(s)pts.push(s);}}
  for(const [x,y] of pts){if(document.elementFromPoint(x,y)!==cv)continue;if(want(v3PickAt(x,y)))return [x,y];}
  return null;},what);}
async function run(b,url,mode,log){
  const p=await L.open(b,url,'?debug=1',{seed:SEED,fast:true,wait:1500});
  await p.evaluate(()=>{try{localStorage.setItem('tsl-coach','0');}catch(e){}});
  if(!(await L.startGame(p)))throw new Error(mode+'：開局失敗');
  await p.evaluate(()=>{const c=document.getElementById('coach');if(c)c.style.display='none';});
  if(mode==='3d'){await p.evaluate(()=>setView3d(true));await p.waitForFunction(()=>window.__v3&&window.__v3.on,null,{timeout:60000});await p.waitForTimeout(800);}
  const pl=await plan(p),pt=mode==='3d'?pt3d:pt2d,click=async(w,tag)=>{const q=await pt(p,w);if(!q)throw new Error(mode+'：找不到可點的位置（'+tag+'）');await p.mouse.click(q[0],q[1]);await p.waitForTimeout(250);};
  if(!pl.mv)throw new Error('找不到可移動的單位');
  await click({id:pl.mv.id},'選單位');const s1=await p.evaluate(()=>S.sel&&S.sel.id);
  await click({k:pl.mv.k},'移動目的地');const mv=await p.evaluate(id=>{const u=S.units.find(x=>x.id===id);return u?K(u.c,u.r):null;},pl.mv.id);
  let s2=null,hp=null;if(pl.at){await click({id:pl.at.id},'選攻擊單位');s2=await p.evaluate(()=>S.sel&&S.sel.id);
    await click({id:pl.at.t},'攻擊目標');hp=await p.evaluate(id=>{const u=S.units.find(x=>x.id===id);return u?u.hp:'消滅';},pl.at.t);}
  await p.click('#btnEnd');await p.waitForTimeout(300);await p.click('#btnEnd'); // 還有單位可行動時要再按一次確認（endPhaseGuard）
  for(let i=0;i<600;i++){const r=await L.modalClick(p);if(r===2&&await p.evaluate(()=>S.turn>1))break;await p.waitForTimeout(60);}
  const out=await p.evaluate(()=>({turn:S.turn,phase:S.phase,log:S.log.slice(-8).map(l=>String(l.msg)),units:S.units.map(u=>[u.id,u.side,u.type,u.c,u.r,u.hp]).sort((a,b)=>a[0]-b[0])}));
  out.steps={plan:pl,sel1:s1,moved:mv,sel2:s2,targetHp:hp};out.errs=p.errs.slice();await p.close();return out;}
(async()=>{const {s,url}=await L.serve(),b=await chromium.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
  try{
    const a=await run(b,url,'2d'),c=await run(b,url,'3d');
    console.log('動作：'+JSON.stringify(a.steps.plan));
    ok(a.steps.sel1===a.steps.plan.mv.id&&c.steps.sel1===a.steps.plan.mv.id,'點棋子選取：2D '+a.steps.sel1+'、3D '+c.steps.sel1);
    ok(a.steps.moved===a.steps.plan.mv.k&&c.steps.moved===a.steps.plan.mv.k,'點格子移動：2D '+a.steps.moved+'、3D '+c.steps.moved+'（目的地 '+a.steps.plan.mv.k+'）');
    if(a.steps.plan.at)ok(a.steps.sel2===c.steps.sel2&&a.steps.targetHp===c.steps.targetHp,'攻擊：2D 目標剩 '+a.steps.targetHp+'、3D 目標剩 '+c.steps.targetHp);else console.log('（這個種子第 1 回合沒有可攻擊的目標，略過攻擊）');
    ok(a.turn===c.turn&&a.phase===c.phase,'結束階段後：2D 第 '+a.turn+' 回合 '+a.phase+'、3D 第 '+c.turn+' 回合 '+c.phase);
    ok(JSON.stringify(a.log)===JSON.stringify(c.log),'戰報最後 8 行相同');
    ok(JSON.stringify(a.units)===JSON.stringify(c.units),'所有單位位置與戰力相同（'+a.units.length+' 個）');
    ok(!a.errs.length&&!c.errs.length,'無頁面錯誤'+(a.errs.concat(c.errs).length?'：'+a.errs.concat(c.errs)[0]:''));
  }catch(e){ok(false,'執行失敗：'+e.message);}
  await b.close();s.close();console.log(fails?'失敗 '+fails+' 項':'全部通過');process.exit(fails?1:0);})();
