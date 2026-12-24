'use strict';
/* ---------- input ---------- */
// 地圖點擊分兩半：mapPickSVG（2D：從 SVG 元素找出點到什麼）→ mapClickAt（點到之後怎麼做，2D 與 3D 共用；3D 由 v3d_pick.js 組 pick）
// pick={k,id,cn,fac,b,base,far}：格子 key、單位 id、大陸基地、設施、盟國基地、機場標籤、外圍地名；沒有的為 null
function mapPickSVG(e){
  const t=e.target,at=(sel,a)=>{const x=t.closest(sel);return x?x.getAttribute(a):null;};
  const el=t.closest('[data-k]'),sp=!el&&t.closest('[data-sea]'),idEl=t.closest('[data-id]');
  return {cn:at('[data-cn]','data-cn'),fac:at('[data-fac]','data-fac'),b:at('[data-b]','data-b'),base:at('[data-base]','data-base'),far:at('[data-far]','data-far'),
    k:el?el.getAttribute('data-k'):sp?seaHexAt(sp,e.clientX,e.clientY):null,id:idEl?+idEl.dataset.id:null};
}
async function mapClickAt(pick){
  if(S.mode==='dest'&&pick.k&&destMan()){destPick(pick.k);return;}
  if(pick.cn!=null){const id=pick.cn;
    if(tomClick(id))return;
    if(humanCN(id))return;
    const fn=CNB[id]&&CNB[id].n;if(fn&&FARINFO[fn]){FARSEL=fn;S.sel=null;S.hover=null;renderInfo();}return;}
  if(pick.fac!=null){const id=pick.fac;
    if(humanTurn()&&S.phase==='atk'&&S.mode==='strike'&&S.fire>0&&facUp(id)){strikeFac(id);if(S.fire<=0)S.mode=null;render();return;}
    toast(FAC[id].n+'：'+(!facUp(id)?'已被摧毀。':facDmg(id)?'受損（效果減半，再被命中就失效）；守方每 2 回合有機會搶修。':'運作中。')+FAC[id].d,5200);return;}
  if(pick.b!=null){const b=pick.b;
    if(humanTurn()&&S.phase==='atk'&&S.mode==='strike'&&S.fire>0&&baseTargets(b).length){const w=escalationText(b);if(w&&!(await confirmBox(w)))return;strikeBase(b);if(S.fire<=0)S.mode=null;render();return;}
    return;}
  if(pick.base!=null){const k=pick.base;FARSEL=null; // 基地標籤：直接選機場（就算機場上有部隊）
    if(humanTurn()&&S.phase==='atk'&&S.mode==='strike'&&(S.fire>0||S.lamOn)&&TER[k]&&afCap(k)>0&&(S.atkPend={af:k,n:ATKPREF.n,wp:S.lamOn?'g':ATKPREF.wp,lam:S.lamOn})){if(S.fire<=0&&!S.lamOn)S.mode=null;render();return;}
    S.sel=null;S.hover=k;S.hoverId=null;S.baseSel=k;UC.closedKey=null;render();return;}
  if(pick.far!=null){FARSEL=pick.far;S.sel=null;S.hover=null;renderInfo();return;}
  const k=pick.k;if(!k)return;FARSEL=null;S.baseSel=null;
  S.hover=k;const hitU=pick.id!=null?S.units.find(x=>x.id===pick.id):null;S.hoverId=hitU?hitU.id:null;
  if(!humanTurn()){S.sel=intelClick(hitU||unitAtVis(k))||null;render();return;}
  let u=intelClick(hitU||unitAtVis(k)); // 真實情報模式：看不到的敵軍、過時標記選不到
  if(u&&u.boundTo&&u.side===S.phase&&!(S.sel&&S.sel.side!==u.side)){const b=S.units.find(y=>y.id===u.boundTo);if(b&&alive(b))u=b;} // 點自己的運輸船＝選取船上的旅（旅不畫在海上）
  if(S.mode==='tom')S.mode=null;
  if((S.mode==='afS'||S.mode==='afL'||S.mode==='afC')&&afClick(u))return;
  if((S.mode==='hlS'||S.mode==='hlL')&&heliClick(u))return; // 攻擊直升機：點目標 // 守方空軍：點目標
  if(S.mode==='volley'||S.mode==='cvw'||S.mode==='cvwL'){ // 航艦命令：點選射程內的目標
    const cv=S.sel&&cvOwn(S.sel)?S.sel:null;let ok=false,why='';
    if(!cv){S.mode=null;tgtDone();render();return;}
    if(S.mode==='cvwL'){ok=cvwManualLand(cv,{u:u&&u.side!==cv.side?u:null,af:k,port:k});if(!ok)why='這裡不是作戰半徑內的對地目標（敵方地面部隊、機場或港口）';}
    else if(!u)why='這裡沒有敵方船艦';
    else if(u.side===cv.side)why='這是己方單位';
    else if(S.mode==='volley'){const only=S.volOnly&&S.units.find(x=>x.id===S.volOnly),okT=only?escTargets(only).includes(u):volleyTargets(cv).includes(u)&&volleyShooters(cv,u).length>0;
      if(okT){S.usPend={kind:'ship',cv:cv.id,t:u.id,wp:USPREF.wp,n:0,only:only?only.id:null};render();return;}why=uname(u)+(only?'超出這艘的射程':'超出艦隊齊射射程');}
    else{const I=cvwManualInfo(cv);if(I&&I.n>0&&I.foes.includes(u)){S.usPend={kind:'cvw',cv:cv.id,t:u.id,n:0};render();return;}why=uname(u)+'不在艦載機打擊距離內，或本回合份額已用完';}
    if(ok){S.mode=null;tgtDone();render();return;}
    toast(why+'：請點橘圈目標，或按「✕ 取消」',3000);return;
  }
  if(S.mode==='ssn'){ // 美軍攻擊潛艦：點射程內的敵艦 → 確認面板
    const sb=S.sel&&S.sel.type==='ssn'?S.sel:null,w=S.ssnW;if(!sb){S.mode=null;tgtDone();render();return;}
    if(u&&u.side!==sb.side&&ssnTargets(sb,w).includes(u)){S.usPend={kind:'ssn',cv:sb.id,t:u.id,w,n:0};render();return;}
    toast((!u?'這裡沒有敵方船艦':u.side===sb.side?'這是己方單位':uname(u)+'超出'+(w==='tp'?'魚雷 60 km':'魚叉 120 km')+'射程')+'：請點橘圈目標，或按「✕ 取消」',3000);return;
  }
  if(S.mode==='helo'){ // 反潛直升機：點搜索的海域
    const hu=S.units.find(x=>x.id===S.heloU),th=TER[k];
    if(hu&&th&&th.t==='sea'&&hd(hexOf(hu),th)<=ASW.R)heloSearch(hu,th);else toast('請點直升機半徑（150 km）內的海域',2500);
    S.mode=null;render();return;
  }
  if(S.mode==='strike'){
    if(S.phase==='atk'&&(S.fire>0||S.lamOn)&&!(u&&u.side==='def'&&strikeable(u))){ // 同一格疊了好幾個守軍：點到的那個打不到（被藏起來、尚未定位）時，改打同格打得到的（3D 的立牌互相遮住，點中的常是前面那個）
      const alt=stackVis(k).find(x=>x.side==='def'&&strikeable(x)&&intelClick(x));if(alt&&(!u||u.side==='def'))u=alt;}
    if(S.phase==='atk'&&u&&u.side==='def'&&strikeable(u)&&(S.fire>0||S.lamOn)){S.atkPend={u:u.id,n:ATKPREF.n,wp:S.lamOn?'g':ATKPREF.wp,lam:S.lamOn};} // 先出確認面板（包數、火力、預覽），按「確認打擊」才發射
    else if(S.phase==='def'&&u&&u.side==='atk'&&hexOf(u).isl==='CN'&&S.dfire>0&&lrOK()){if(stgFound(u)>0){S.cnPend={u:u.id,n:S.cnPend&&S.cnPend.n,wp:S.cnPend&&S.cnPend.wp};}else toast('這個集結中的單位本階段沒有被找到（或找到的部分都打過了），打不到',3200);}
    else if(S.phase==='def'&&u&&u.side==='atk'&&hexOf(u).isl==='CN')toast('本階段已沒有可發射的長程飛彈（發射車或存量用完）',3200);
    else if(S.phase==='atk'&&u&&u.side==='def'&&isLch(u)&&canHitSub(u))toast('本階段尚未偵獲此發射陣地的真實發射車（誘餌不計），或已偵獲者均已打擊，無法攻擊',3200);
    else if(S.phase==='atk'&&!u&&S.fire>0&&TER[k]&&TER[k].t==='air'&&TER[k].isl==='TW'&&strikeAirfield(k)){if(S.fire<=0)S.mode=null;}
    render();return;
  }
  const sel=S.sel&&alive(S.sel)&&S.sel.side===S.phase?S.sel:null;
  if(sel&&u&&u!==sel&&u.side===sel.side){const rc=reach(sel);if(rc.has(k)){humanMove(sel,k,rc.get(k).kind);if(!alive(sel)||(sel.acted&&!targets(sel).length))S.sel=null;render();return;}}
  if(u){
    if(sel&&u.side!==sel.side&&targets(sel).includes(u)){
      if(sel.type==='hk')fireSub(sel,u);else if(sel.type==='psub')psubFire(sel,u);else if(isMsl(sel)||isEsc(sel)||sel.ally)fireMissile(sel,u);else attack(sel,u);
      if(sel.acted||!alive(sel))S.sel=null;
    } else S.sel=(S.sel===u||(u.ally&&!allyHuman())||misTwLock(u))?null:u; // 預設美日由電腦操作，點了只看資訊；選「你操作」時可選取
    render();if(S.sel===u)selPop();return;
  }
  if(sel){const rc=reach(sel);if(rc.has(k)){humanMove(sel,k,rc.get(k).kind);if(!alive(sel)||(sel.acted&&!targets(sel).length))S.sel=null;render();return;}}
  S.sel=null;render();
}
$('#map').addEventListener('click',e=>mapClickAt(mapPickSVG(e)));
let LAST_TOUCH=0;document.addEventListener('touchstart',()=>{LAST_TOUCH=Date.now();},{passive:true,capture:true}); // 手機點一下會先產生模擬的滑鼠移入事件：跳過，避免資訊卡先蓋到手指下，讓這次點擊落在卡片上而不是地圖
const mapHover=e=>{if(Date.now()-LAST_TOUCH<1000)return;const el=e.target.closest('[data-k]'),sp=!el&&e.target.closest('[data-sea]');if((!el&&!sp)||S.sel||S.baseSel)return;const k=el?el.getAttribute('data-k'):seaHexAt(sp,e.clientX,e.clientY);if(!k)return;const // 已點選基地（S.baseSel）：資訊卡固定住，游標移開不會換成別格
    ue=e.target.closest('[data-id]'),hid=ue?+ue.dataset.id:null;mapHoverAt(k,hid);};
function mapHoverAt(k,hid){ // 游標移到某格（2D 與 3D 共用）：更新資訊卡
  if(!k||S.sel||S.baseSel)return;if(k!==S.hover||hid!==S.hoverId){S.hover=k;S.hoverId=hid;if(FARSEL)FARSEL=null;renderInfo();}}
$('#map').addEventListener('mousemove',e=>{if(!S||S.mode!=='helo'||typeof heloPreview!=='function')return;const el=e.target.closest('[data-k]'),sp=!el&&e.target.closest('[data-sea]');heloPreview(el?el.getAttribute('data-k'):sp?seaHexAt(sp,e.clientX,e.clientY):null);}); // 反潛直升機：游標移到哪，就預覽哪裡的 40 km 搜索圓
$('#map').addEventListener('mouseover',mapHover);$('#map').addEventListener('mousemove',e=>{if(e.target.closest&&e.target.closest('[data-sea]'))mapHover(e);}); // 海面是幾個大 path：游標在同一個 path 內移動不會再觸發 mouseover，改用 mousemove 反查格子
