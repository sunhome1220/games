'use strict';
/* 主地圖上的基地繪製（自 render.js 拆出） */
/* ---------- 基地直接畫在主地圖上：大陸基地（火箭軍、空軍、海軍、集結港）與美日基地，可直接點選打擊，不必切到戰區圖 ---------- */
const HIDEFAR=new Set(['嘉手納','宮古島','佐世保','關島','黃山','梅州','舟山']); // 這些外圍地標改由基地標記取代
let BPX=null;
function basePx(){
  if(BPX)return BPX;BPX={};
  for(const [id,B] of Object.entries(CNB)){const [x,y]=llPx(B.lon,B.lat);BPX['c'+id]=[x,y];}
  const bm={okinawa:'嘉手納',sakishima:'宮古島',sasebo:'佐世保',guam:'關島'};
  for(const [b,n] of Object.entries(bm)){const f=FAR[n];if(f)BPX['b'+b]=[f.x*KS,f.y*KS];}
  const [sx,sy]=oCenter(19,9);BPX.bsea=[sx*KS,sy*KS];
  return BPX;
}
// 基地標籤：機場上有部隊時點不到機場，所以每座台澎機場在附近的空格（優先海上）放一個可點的長方形標籤，用細線連回機場
function baseTagsSVG(){
  let o='';const used=new Set();
  for(const h of airfields()){
    const fs0=8.5*Math.max(.72,SC),tw=((h.name||'機場').replace(/(基地|機場)$/,'').length+1.6)*fs0+8,th=fs0+7;
    const unitOn=k=>S.units.some(u=>K(u.c,u.r)===k&&!subHidden(u)&&!(u.ship&&atSea(u)));
    const seen=new Set([h.k]);let q=[h],cand=[];
    for(let d=1;d<=6&&q.length;d++){const nx=[];for(const a of q)for(const n of nbrs(a.c,a.r)){if(!n||seen.has(n.k))continue;seen.add(n.k);nx.push(n);
        if(n.t!=='sea'||used.has(n.k)||unitOn(n.k))continue; // 只放海上、不和單位或其他標籤重疊（海上有單位時自動換位）
        const nb=nbrs(n.c,n.r).filter(Boolean),landN=nb.filter(m=>isLand(m)).length,busy=nb.filter(m=>unitOn(m.k)||used.has(m.k)).length;
        const [cx,cy]=cen(n.c,n.r),near=[...nb];for(const m of nb)for(const z of nbrs(m.c,m.r))if(z&&!near.includes(z))near.push(z);
        const side=near.filter(m=>{if(!isLand(m))return false;const [mx,my]=cen(m.c,m.r);return Math.abs(mx-cx)<tw/2+R*.75&&Math.abs(my-cy)<th/2+R*.75;}).length; // 標籤比一格寬：用實際的長方形範圍檢查會不會壓到陸地
        cand.push([n,d+landN*.5+side*3+busy*.8]);} // 標籤比一格寬：旁邊是陸地或有單位的格子扣分，盡量放在開闊海面
      q=nx;}
    cand.sort((a,b)=>a[1]-b[1]||a[0].r-b[0].r||a[0].c-b[0].c);
    const t=cand.length?cand[0][0]:h;used.add(t.k);
    const [x0,y0]=cen(h.c,h.r),[x,y]=cen(t.c,t.r),fs=8.5*Math.max(.72,SC),nm=(h.name||'機場').replace(/(基地|機場)$/,''),w=(nm.length+1.6)*fs+8,hh=fs+7,own=S.owner[h.k]==='atk';
    if(t!==h){ // 連到機場的引線：從圖示邊緣（不是格子中心，避免壓在新機場圖示上）到標籤邊框，起點有一顆小圓點；.btl 維持 line（3D 視角靠它的 data-a／data-hk 重畫）
      const dx=x0-x,dy=y0-y,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,sx=Math.abs(ux)>1e-6?(w/2)/Math.abs(ux):1e9,sy=Math.abs(uy)>1e-6?(hh/2)/Math.abs(uy):1e9,e=Math.min(sx,sy)+.5; // 標籤邊框上的交點
      const ax=x0-ux*R*.55,ay=y0-uy*R*.55,ex=x+ux*e,ey=y+uy*e,c=own?' lost':'',f=v=>v.toFixed(1);
      if(len>R*.55+e){
        o+='<line class="btlh" pointer-events="none" x1="'+f(ax)+'" y1="'+f(ay)+'" x2="'+f(ex)+'" y2="'+f(ey)+'"/>'+
          '<line class="btl'+c+'" data-a="'+h.k+'" data-hk="'+t.k+'" x1="'+f(ax)+'" y1="'+f(ay)+'" x2="'+f(ex)+'" y2="'+f(ey)+'"/>'+
          '<circle class="btd'+c+'" pointer-events="none" cx="'+f(ax)+'" cy="'+f(ay)+'" r="'+f(1.7*Math.max(.7,SC))+'"/>';}
    }
    o+='<g class="btag'+(own?' lost':'')+'" data-base="'+h.k+'" data-hk="'+t.k+'" data-x="'+x.toFixed(1)+'" data-y="'+y.toFixed(1)+'">'+
      '<rect x="'+(x-w/2).toFixed(1)+'" y="'+(y-hh/2).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="3"/><text x="'+x.toFixed(1)+'" y="'+(y+fs*.36).toFixed(1)+'" text-anchor="middle" font-size="'+fs.toFixed(1)+'">✈'+nm+'</text></g>';
  }
  return o;
}
// 基地名稱標籤：白底色框（同台灣機場標籤 .btag），放在圖示左或右；cls＝us／jp（美日基地的框色）
function mlPill(n,left,cls){const fs=9,w=n.length*fs+8,h=fs+6,x=left?-13-w:13;
  return '<g class="mlp'+(cls?' '+cls:'')+'"><rect x="'+x+'" y="'+(-h/2+.5)+'" width="'+w+'" height="'+h+'" rx="3"/><text x="'+(x+w/2)+'" y="'+(fs*.36+.5).toFixed(1)+'">'+n+'</text></g>';}
function baseMarkersSVG(){
  const P=basePx(),strikeOn=humanTurn()&&S.phase==='atk'&&S.mode==='strike',dOn=(humanTurn()&&S.phase==='def'&&S.mode==='strike'&&S.dfire>0&&lrOK())||tomOn();
  let o='';
  for(const [id,B] of Object.entries(CNB)){
    const pt=P['c'+id];if(!pt)continue;const [x,y]=pt,hp=cnShown(id),tg=dOn&&cnTargets().includes(id);
    const shape=B.kind==='rkt'?'<polygon class="mcb" points="-9,-7 9,-7 0,9"/>':B.kind==='rf'?'<polygon class="mcb" points="0,-10 10,0 0,10 -10,0"/>':B.kind==='air'?'<polygon class="mcb" points="0,-9 9,7 -9,7"/>':B.kind==='navy'?'<rect class="mcb" x="-8" y="-8" width="16" height="16"/>':B.kind==='brg'?'<rect class="mcb" x="-11" y="-6" width="22" height="12" rx="2"/>':B.kind==='isr'?'<polygon class="mcb" points="0,-10 3,-3 10,0 3,3 0,10 -3,3 -10,0 -3,-3"/>':'<circle class="mcb" r="8"/>';
    const pd=(S.cnPend&&S.cnPend.id===id)||(S.afPend&&S.afPend.x.cn===id);
    o+='<g class="mcg'+(hp>0?'':' off')+(pd?' pend':'')+'" data-cn="'+id+'" transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') scale('+US.toFixed(3)+')"><circle r="24" fill="transparent" class="hit"/>'+
        shape+'<text class="mnum" y="4">'+hp+'</text>'+(tg?'<circle class="ttg d" r="16"/>':'')+mlPill(B.n,B.side==='l')+'</g>';
  }
  for(const [b,B] of Object.entries(BASES)){
    const pt=P['b'+b];if(!pt)continue;const [x,y]=pt,us=S.fx.units.filter(f=>f.base===b),live=us.filter(f=>f.hp>0).length,act=us.some(fxActive),tg=strikeOn&&baseTargets(b).length;
    o+='<g class="mbg" data-b="'+b+'" transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') scale('+US.toFixed(3)+')"><circle r="24" fill="transparent" class="hit"/><circle class="mbd '+
        B.c.toLowerCase()+(act?' on':'')+'" r="10"/><text class="mnum'+(act?' w':'')+'" y="4">'+live+'</text>'+(tg?'<circle class="ttg" r="16"/>':'')+mlPill(B.n,false,B.c.toLowerCase())+'</g>';
  }
  return o;
}
// 射程圈的線寬與文字大小固定為螢幕像素（地圖整張放大時不跟著變粗、變大）：--ik＝1／（每個座標單位的螢幕像素數）
function ringScaleSync(){const m=document.querySelector('#map');if(!m)return;let k=1;try{const c=m.getScreenCTM();k=c&&c.a>0?c.a:1;}catch(e){}
  const ik=(1/k).toFixed(4);if(m.__ik!==ik){m.__ik=ik;m.style.setProperty('--ik',ik);}
  const z=typeof ZOOM!=='undefined'?ZOOM:3,lk=z>3?Math.pow(3/z,.8).toFixed(3):'1'; // 線條粗細：放大到 300% 以上時，使用者座標的線寬隨倍率縮小，螢幕上的粗細只慢慢變粗（7 倍時約 3.5 倍，而不是 7 倍）
  if(m.__lk!==lk){m.__lk=lk;m.style.setProperty('--lk',lk);}}
function textZoomFix(){ringScaleSync(); // 放大到 500% 以上時，地名、浪高等文字以自己的座標為中心縮小（不用 CSS transform-box：iOS Safari 對 SVG 文字支援不完整，會跑位）
  const k=typeof ZOOM!=='undefined'&&ZOOM>5?5/ZOOM:1;
  document.querySelectorAll('#map .lbl,#map .wxl,#map .mport,#map .fpier,#map .big,#map .fxt,#map .btag,#map .ltg').forEach(e=>{if(k===1){if(e.__tz){e.removeAttribute('transform');e.__tz=0;}return;}const x=+
      (e.getAttribute('x')||e.getAttribute('data-x'))||0,y=+(e.getAttribute('y')||e.getAttribute('data-y'))||0;e.setAttribute('transform','translate('+x+' '+y+') scale('+
      k.toFixed(4)+') translate('+(-x)+' '+(-y)+')');e.__tz=1;});
}
// 地圖動態層：攻方占領區、灘頭堡、可移動範圍
function mapOverlaySVG(){let o='';
  for(const h of terList('landNotCN',h=>isLand(h)&&h.isl!=='CN')){
    if(S.owner[h.k]!=='atk')continue;
    const [x,y]=cen(h.c,h.r);o+='<polygon class="ov-atk" points="'+hexPts(x,y,R-1)+'"/>';
  }
  for(const h of terList('tw',h=>h.isl==='TW')){ // 次要港口 ⚓ 與灘頭堡外框
    const mp=MINOR_PORTS[h.k],bh=S.bh&&S.bh[h.k]&&S.turn-S.bh[h.k]>=1&&S.owner[h.k]==='atk';if(!mp&&!bh)continue;
    const [x,y]=cen(h.c,h.r);if(bh)o+='<polygon class="ov-bh" points="'+hexPts(x,y,R-3)+'"/>';
  }
  if(humanTurn()&&S.sel&&alive(S.sel)&&S.sel.side===S.phase){
    for(const [k,v] of reach(S.sel)){const [x,y]=cen(TER[k].c,TER[k].r);o+='<polygon class="hl '+v.kind+'" points="'+hexPts(x,y,R-2)+'"/>';}
  }
  return o;}
// 射程圈、棋子、潛艦上次發現點
const visUnits=()=>{const v=S.units.filter(u=>!subHidden(u)&&!(u.ship&&atSea(u))&&!u.dropHide),sd=intelSide();return (sd?intelFilter(v,sd):v).concat([...GHOSTS.values()]);}; // 地圖上看得到的棋子（2D 與 3D 共用：隱蔽的潛艦、船上的旅、空投中的單位不畫）
function mapUnitsSVG(){let o='',smk='';RNG_LEG=[];RR3=[];
  {const iu0=S.sel&&alive(S.sel)?S.sel:(S.hoverId?S.units.find(x=>x.id===S.hoverId):null),iu=iu0&&intelKnown(iu0)?iu0:null; // 射程圈：一鍵全開時畫雙方所有航艦艦隊；點選（或游標停在）艦艇時畫該艦
   if(S.started&&RNG_ALL)S.units.filter(x=>(x.type==='cv'||x.type==='csg'||x.type==='ddh'||x.type==='sam')&&alive(x)&&x!==iu&&intelKnown(x)).forEach(x=>{o+=rangeRingsSVG(x,true);});
   if(S.started&&RNG_ATK)o+=atkRingsSVG(iu,RNG_ATK);
   if(S.started&&iu&&(iu.type==='cv'||iu.type==='csg'||iu.type==='ddh'||isEsc(iu)||iu.fl||iu.type==='dd'||iu.type==='sam')&&!subHidden(iu))o+=rangeRingsSVG(iu,false);
   if(S.started){const bk=(S.mode==='afS'||S.mode==='afL'||S.mode==='afC')&&S.afK?S.afK:!iu&&S.baseSel&&S.baseSel===S.hover?S.baseSel:null;if(bk)o+=baseRingsSVG(bk);}
   if(S.started)o+=heliRangeSVG();
   rngLegSync();}
  if(typeof destSVG==='function')o+=destSVG();
  visUnits().sort((a,b)=>cen(a.c,a.r)[1]-cen(b.c,b.r)[1]).forEach(u=>{const p=unitSVG(u,true).split('\u0001');o+=p[0];if(p[1])smk+=p[1];});
  o+=smk;
  // 潛艦「上次發現點」：目前沒被發現的潛艦，只在地圖上留下最後被發現的位置（淡虛線圈與回合數）
  // 潛艦「上次發現點」：淡淡的潛艦剪影＋小標籤「T 回合」，越久越淡；完整說明放在 title（滑鼠停留）
  S.units.filter(u=>subHidden(u)&&u.last&&S.turn-u.last.turn<=6).forEach(u=>{const p=cen(u.last.c,u.last.r),k=US/(16/26*1.18),age=S.turn-u.last.turn,op=Math.max(.35,.8-age*.08),c=u.side==='atk'?'#c0392b':'#3f7fd0';
    o+='<g class="lastseen" data-k="'+K(u.last.c,u.last.r)+'" opacity="'+op.toFixed(2)+'" transform="translate('+p[0].toFixed(1)+' '+p[1].toFixed(1)+') scale('+(k*1.3).toFixed(3)+')"><title>'+TX('潛艦上次被發現的位置')+'（第 '+u.last.turn+' 回合）</title>'+
      '<path d="M-11 2q0-5 6-5h10q7 0 7 5t-7 5h-10q-6 0-6-5zM-2-3v-3h4v3" fill="none" stroke="'+c+'" stroke-width="1.4" stroke-dasharray="3 2" stroke-linejoin="round"/>'+
      '<rect x="-9" y="9" width="18" height="9" rx="4.5" fill="var(--panel,#fff)" stroke="'+c+'" stroke-width=".8" opacity=".9"/><text x="0" y="15.8" text-anchor="middle" font-size="6.5" font-weight="700" fill="'+c+'">T'+u.last.turn+'</text></g>';});
  return o;}
// 次要港口、水雷、機場與港口損毀、影片焦點
// 水雷（圓球＋八根觸角）與地雷（扁圓盤＋叉）：小而清楚，深色底＋黃邊；圖例也用同一組圖形
const MINE_SVG=(cx,cy,q,sea)=>{const f=n=>n.toFixed(1),st='stroke="#ffd45a" stroke-linecap="round" fill="none"';
  if(sea){const r=4*q;let h='';for(let i=0;i<8;i++){const a=i*Math.PI/4;h+='M'+f(cx+Math.cos(a)*r)+' '+f(cy+Math.sin(a)*r)+'L'+f(cx+Math.cos(a)*r*1.65)+' '+f(cy+Math.sin(a)*r*1.65);}
    return '<path d="'+h+'" '+st+' stroke-width="'+f(1.1*q)+'"/><circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="'+f(r)+'" fill="#1d1d1d" stroke="#ffd45a" stroke-width="'+f(1*q)+'"/>';}
  const rx=5.2*q,ry=3.2*q;return '<ellipse cx="'+f(cx)+'" cy="'+f(cy)+'" rx="'+f(rx)+'" ry="'+f(ry)+'" fill="#1d1d1d" stroke="#ffd45a" stroke-width="'+f(1*q)+'"/><path d="M'+f(cx-rx*.45)+' '+f(cy-ry*.4)+'l'+f(rx*.9)+' '+f(ry*.8)+'M'+f(cx+rx*.45)+' '+f(cy-ry*.4)+'l'+f(-rx*.9)+' '+f(ry*.8)+'" '+st+' stroke-width="'+f(.9*q)+'"/>';};
function pierSVG(){ // 可用的浮動碼頭（floatPier：攻方占領、浪高 ≤1.25 m 的台灣海岸格）：人類操作攻方時標出，滾裝船可在這些格子卸載
  if(!S.started||!(S.ctrl&&S.ctrl.atk==='human')||S.video)return '';let o='',hx='';const q=Math.max(.55,SC);
  for(const h of terList('twPierCand',x=>x.isl==='TW'&&isLand(x)&&x.coastal&&!x.cliff&&!x.mud&&x.t!=='mtn')){if(!floatPier(h))continue;const [x,y]=cen(h.c,h.r);
    hx+='<polygon points="'+hexPts(x,y,R*.9)+'"/>';
    o+='<text class="fpier" data-hk="'+h.k+'" style="font-size:'+(16*q).toFixed(1)+'px" x="'+x.toFixed(1)+'" y="'+(y+R*.25).toFixed(1)+'"><title>浮動碼頭：滾裝船可在這裡卸載</title>⚓</text>';}
  return hx?'<g class="fpierHex" pointer-events="none" stroke-width="'+(R*.14).toFixed(1)+'" stroke-dasharray="'+(R*.28).toFixed(1)+' '+(R*.18).toFixed(1)+'">'+hx+'</g>'+o:'';}
function mapMarksSVG(){let o=pierSVG();
  for(const b of BRIDGES){if(!brgCut(b.n))continue;const A=TER[b.a],B=TER[b.b];if(!A||!B)continue;const [x1,y1]=cen(A.c,A.r),[x2,y2]=cen(B.c,B.r),x=(x1+x2)/2,y=(y1+y2)/2,d=R*.32; // 斷橋：橋中間畫紅色 ✕
    o+='<path class="brgcut" stroke-width="'+(R*.16).toFixed(1)+'" d="M'+(x-d).toFixed(1)+' '+(y-d).toFixed(1)+'L'+(x+d).toFixed(1)+' '+(y+d).toFixed(1)+'M'+(x+d).toFixed(1)+' '+(y-d).toFixed(1)+'L'+(x-d).toFixed(1)+' '+(y+d).toFixed(1)+'"/>';}
  for(const k of Object.keys(MINOR_PORTS)){const h=TER[k];if(!h)continue;const [x,y]=cen(h.c,h.r);o+='<text class="mport" data-hk="'+k+'" style="font-size:'+(14*Math.max(.55,SC)).toFixed(1)+'px" x="'+(x+R*.7).toFixed(1)+'" y="'+(y-R*.35).toFixed(1)+'">⚓</text>';} // 次要港口標記畫在單位之上
  // 布雷區：只有守方（或旁觀、影片）看得到；攻方不知道雷區在哪裡，觸雷時才從戰報知道。海格＝近海水雷（海軍閔江級布雷艇），陸地格＝灘頭地雷（火山布雷車，M136 只能布陸上）
  if(!(S.ctrl&&S.ctrl.atk==='human'&&S.ctrl.def!=='human'))Object.keys(S.mines||{}).forEach(k=>{const h=TER[k];if(!h)return;const [x,y]=cen(h.c,h.r),sea=h.t==='sea',q=Math.max(.55,SC),f=n=>n.toFixed(1),cx=x,cy=y+R*.5;
    o+='<g class="mine'+(sea?' sea':'')+'" data-k="'+k+'" pointer-events="none"><title>'+(sea?'水雷（近海）':'地雷（灘頭）')+'</title>'+MINE_SVG(cx,cy,q,sea)+'</g>';});
  // 潛艦開火後的「最後已知位置」：潛艦已經回到隱蔽（看不到），只留一個淡淡的虛線圈，約 2 回合內逐漸變淡
  S.units.filter(s=>alive(s)&&isSubT(s)&&s.last&&S.turn-s.last.turn<=2&&typeof subHidden==='function'&&subHidden(s)).forEach(s=>{const h=TER[K(s.last.c,s.last.r)];if(!h)return;const [x,y]=cen(h.c,h.r),age=S.turn-s.last.turn;
    o+='<g class="lastk '+s.side+'" data-k="'+K(s.last.c,s.last.r)+'" pointer-events="none" opacity="'+[.9,.6,.35][age]+'"><title>潛艦最後已知位置（第 '+s.last.turn+' 回合）</title><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(R*.62).toFixed(1)+'"/><text x="'+x.toFixed(1)+'" y="'+(y+R*.2).toFixed(1)+'" text-anchor="middle" style="font-size:'+(R*.62).toFixed(1)+'px">？</text></g>';});
  airfields().forEach(h=>{const lv=afLevel(h.k);if(!lv)return;const [x,y]=cen(h.c,h.r);if(typeof airfieldCraters==='function')o+=airfieldCraters(h.k,x,y);o+='<text class="fxt af'+lv+'" data-hk="'+h.k+'" pointer-events="none" x="'+(x+R*.65).toFixed(1)+
      '" y="'+(y-R*.4).toFixed(1)+'" text-anchor="middle" style="font-size:'+((lv===3?15:12)*Math.max(.55,SC)).toFixed(1)+'px;stroke-width:'+(3*Math.max(.55,SC)).toFixed(1)+
      'px" fill="'+(lv===3?'#c0392b':lv===2?'#e67e22':'#e0a800')+'">'+(lv===3?'✕':'⚠')+'</text>';});
  Object.keys(S.portDown||{}).forEach(k=>{const h=TER[k];if(!h)return;const [x,y]=cen(h.c,h.r);o+='<text class="fxt dead" data-hk="'+k+'" pointer-events="none" x="'+x.toFixed(1)+'" y="'+(y+4).toFixed(1)+'" text-anchor="middle" font-size="18" fill="#c0392b">✕</text>';});
  (S.focus||[]).forEach(k=>{const h=TER[k];if(!h)return;const [x,y]=cen(h.c,h.r);o+='<ellipse class="vfocus" data-hk="'+k+'" cx="'+x.toFixed(1)+'" cy="'+(y+4).toFixed(1)+'" rx="17" ry="12"/>';});
  return o;}
// 可攻擊目標圈、已選定目標、出擊中的基地
// 地圖上畫橘圈的目標（棋子＋圈的種類）；手把切換目標也用這份清單
function targetRings(){
  if(!S||!S.started||!humanTurn())return [];
  let rings=[];
    if(S.mode==='strike'){if(S.phase==='atk')rings=S.units.filter(u=>u.side==='def'&&strikeable(u)).map(u=>[u,'strike']);else if(S.phase==='def'&&S.dfire>0&&lrOK())rings=stgTargets().map(u=>[u,'strike']);}
    else if(S.mode==='volley'&&S.sel&&cvOwn(S.sel)){const o=S.volOnly&&S.units.find(x=>x.id===S.volOnly);rings=(o?escTargets(o):volleyTargets(S.sel)).map(u=>[u,'strike']);}
    else if(S.mode==='ssn'&&S.sel&&S.sel.type==='ssn')rings=ssnTargets(S.sel,S.ssnW).map(u=>[u,'strike']);
    else if(S.mode==='afS'||S.mode==='afL'||S.mode==='afC')rings=afRings().map(u=>[u,'strike']);
    else if(S.mode==='hlS'||S.mode==='hlL')rings=heliRings().map(u=>[u,'strike']);
    else if(S.mode==='cvw'&&S.sel&&cvOwn(S.sel)){const I=cvwManualInfo(S.sel);rings=I&&I.n>0?I.foes.map(u=>[u,'strike']):[];}
    else if(S.mode==='cvwL'&&S.sel&&cvOwn(S.sel)){const I=cvwManualLandInfo(S.sel);rings=I&&I.n>0?I.tg.filter(x=>x.u).map(x=>[x.u,'strike']):[];}
    else if(S.sel&&alive(S.sel)&&S.sel.side===S.phase)rings=targets(S.sel).map(u=>[u,isGndAtk(S.sel)&&isArtShot(S.sel,u)?'art':'']);
  return rings.filter(([u])=>!subHidden(u)&&!(u.ship&&atSea(u))); // 地圖上沒畫出來的單位（船上的旅、隱蔽的潛艦）不畫圈
}
function mapTargetsSVG(){let o='';
  if(humanTurn()){
    const rings=targetRings();
    const rf=US/(16/26*1.18); // 目標圈跟著棋子大小縮放
    rings.forEach(([u,c])=>{const [x0,y0]=cen(u.c,u.r),[sx,sy]=stackPos(u),x=x0+sx,y=y0+sy;o+='<circle class="ring '+c+'" cx="'+x+'" cy="'+y+'" r="'+(15*rf).toFixed(1)+'" style="stroke-width:'+(2.5*Math.max(.6,rf)).toFixed(1)+'px"/>';});
    // 已選定的目標：粗的實線圈＋十字；空軍出擊中的基地：藍色實線圈
    const pu=S.cnPend&&S.cnPend.u?S.units.find(x=>x.id===S.cnPend.u):S.afPend&&(S.afPend.x.u||S.afPend.x.stg)?S.units.find(x=>x.id===(S.afPend.x.u||S.afPend.x.stg)):null;
    if(pu&&alive(pu)){const [x0,y0]=cen(pu.c,pu.r),[sx,sy]=stackPos(pu),x=x0+sx,y=y0+sy,r=19*rf,w=Math.max(1.5,3.5*rf);
      o+='<g class="pendmk" pointer-events="none"><circle cx="'+x+'" cy="'+y+'" r="'+r.toFixed(1)+'" fill="none" stroke="#e8b400" stroke-width="'+w.toFixed(1)+'"/><path d="M'+
          (x-r*1.35)+' '+y+'h'+(r*.55)+'M'+(x+r*.8)+' '+y+'h'+(r*.55)+'M'+x+' '+(y-r*1.35)+'v'+(r*.55)+'M'+x+' '+(y+r*.8)+'v'+(r*.55)+'" stroke="#e8b400" stroke-width="'+w.toFixed(1)+'"/></g>';
      }
    if((S.mode==='afS'||S.mode==='afL'||S.mode==='afC')&&S.afK&&TER[S.afK]){const [x,y]=cen(TER[S.afK].c,TER[S.afK].r);o+='<circle pointer-events="none" cx="'+x+'" cy="'+y+'" r="'+(R*1.05).toFixed(1)+'" fill="none" stroke="var(--def)" stroke-width="'+Math.max(1.5,3*rf).toFixed(1)+'"/>';}
  }
  return o;}
// 棋子移動的滑動動畫、新棋子淡入
// 滑動時間依距離：每格約 85 ms（最短 300 ms、最長 1.9 秒），先加速再減速，遠距離移動（艦艇一回合 12 格）看得出是連續航行；超過 20 格（空降、新生成）不滑，改淡入
const FIRE_WAIT=900; // 從舊位置開火的棋子，等這麼久（ms，乘動畫速度）才滑向新位置，讓開火動畫先從牠原本的位置發出（★近似值）
const slideMs=dd=>Math.max(300,Math.min(1900,200+dd/HPX*85)),easeIO=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
function animateUnitSlides(){
  // slide units that moved since the previous render, pop in new ones
  const now=new Map(),act=new Map(),k=fxK(),t1=performance.now();ANIM.slid=false;ANIM.slidMs=0;
  const srcs=(typeof FXQ!=='undefined'?FXQ:[]).filter(o=>Array.isArray(o.from)&&typeof o.from[0]==='number').map(o=>fxPos(o.from)); // 等待播放的火力動畫的出發點：從舊位置開火的棋子，先留在原地開火，播完才滑走（不然動畫會從空格冒出）
  document.querySelectorAll('#gD .u[data-id]').forEach(e=>{
    const id=+e.dataset.id,x=+e.dataset.x,y=+e.dataset.y;now.set(id,[x,y]);
    if(!ANIM.ok||ANIM.gid!==S.gid||reduce())return;
    const p=ANIM.pos.get(id);
    if(p){let from=p;const a=ANIM.act&&ANIM.act.get(id);if(a&&t1-a.t0<a.dur){const q=easeIO(Math.max(0,(t1-a.t0)/a.dur));from=[a.fx+(a.tx-a.fx)*q,a.fy+(a.ty-a.fy)*q];} // 上一段還沒滑完又被重畫：從目前看到的位置接著滑，不跳
      const dx=from[0]-x,dy=from[1]-y,dd=Math.hypot(dx,dy);
      if(dd>1&&dd<HPX*20){const ms=slideMs(dd)*k,shot=srcs.some(q=>Math.hypot(q[0]-from[0],q[1]-from[1])<HPX*.6),dl=shot?FIRE_WAIT*k:0;
        if(!shot){ANIM.slid=true;ANIM.slidMs=Math.max(ANIM.slidMs,ms);} // 先移動再開火的棋子：火力動畫等它滑到
        act.set(id,{fx:from[0],fy:from[1],tx:x,ty:y,t0:t1+dl,dur:ms});
        e.animate([{transform:'translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px)'},{transform:'translate(0,0)'}],{duration:ms,delay:dl,fill:'backwards',easing:'ease-in-out'});}}
    else if(ANIM.pos.size)e.animate([{opacity:0,transform:'translateY(-14px)'},{opacity:1,transform:'translateY(0)'}],{duration:360*k,easing:'ease-out'});
  });
  ANIM.pos=now;ANIM.act=act;ANIM.gid=S.gid;
}
function renderMap(){
  if(!STATIC.built)buildStatic();
  updateCsg();
  let o='';
  o+=mapOverlaySVG();
  o+=mapUnitsSVG();
  o+=facSVG();
  o+=wxMapSVG();
  o+=ghostFleetsSVG();
  o+=baseMarkersSVG();
  o+=baseTagsSVG();
  o+=mapMarksSVG();
  o+=mapTargetsSVG();
  o+=landTagsSVG(); // 登陸提示標籤（landtips.js）
  o+=heloRingSVG();
  $('#gD').innerHTML=o;
  if(typeof landTipsSync==='function')landTipsSync();
  // 選了己方單位、正要下移動命令時：機場標籤變半透明且不能點，不然標籤蓋在海上的目標格上會點不到（點基地改看資訊要先取消選取）
  {const mv=!!(S.started&&S.sel&&alive(S.sel)&&S.sel.side===S.phase&&!S.mode&&humanTurn()&&reach(S.sel).size>0);$('#map').classList.toggle('mvsel',mv);}
  landmarkDim();lblAvoid();
  if(typeof heloPreview==='function')heloPreview(S.mode==='helo'?S.hover:null);
  animateUnitSlides();
}
