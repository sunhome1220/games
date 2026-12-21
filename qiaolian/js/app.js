// HUD 標籤、指北針、視角(V)、裝潢面板(STY/門櫃/燈光/FOV)、HQ 高畫質累積渲染、街景移動、小地圖(MM)與主迴圈
/* ---------- 標籤 ---------- */
const L=[
 ['僑蓮雄鋒','main',[SITE.x,CORE_TOP+20,SITE.z]],
 ['資訊公園','',[__PARKC[0],9,__PARKC[1]],700],
 ['中庭花園（廣場式開放空間）','',[...((p)=>[p[0],6,p[1]])(__GLOCAL(10,-20.5))],95],
 ['車道出入口（民治街8巷）','',[...((p)=>[p[0],4,p[1]])(__GLOCAL(-13.5,-24))],140],
 ['公立托嬰中心（公益設施，3 層）','',[...((p)=>[p[0],15,p[1]])(__GLOCAL(-26.6,-20.1))],180],
 ['民治街8巷','road',[...((p)=>[p[0],2,p[1]])(SW(20,67))],400],
 ['4 米退縮人行步道','',[...((p)=>[p[0],4,p[1]])(SW(-38,19))],350],
 ['文化路二段','road',[P(380,690)[0],2,P(380,690)[1]]],
 ['華江橋','road',[P(720,413)[0],24,P(720,413)[1]]],
 ['往台北市萬華區','far',[P(1130,416)[0],14,P(1130,416)[1]]],
 ['新店溪','water',[P(890,560)[0],4,P(890,560)[1]]],
 ['大漢溪','water',[P(420,170)[0],4,P(420,170)[1]]],
 ['捷運板南線 江子翠站','mrt',[P(318,718)[0],10,P(318,718)[1]]],
 ['江翠國小','',[SCHOOLS[0].c[0],20,SCHOOLS[0].c[1]]],
 ['文聖國小','',[SCHOOLS[1].c[0],20,SCHOOLS[1].c[1]]],
 ['長江路三段','road',[P(380,504)[0],2,P(380,504)[1]]],['華江二路','road',[P(452,405)[0],2,P(452,405)[1]]],['華江三路','road',[P(350,414)[0],2,P(350,414)[1]]],
 ['華江一路','road',[P(250,492)[0],2,P(250,492)[1]]],
 ['雙十路','road',[P(420,797)[0],2,P(420,797)[1]]],
 ['台64 快速道路','road',[P(300,385)[0],22,P(300,385)[1]]],
 ['台64 大漢溪橋','road',[P(700,120)[0],28,P(700,120)[1]]],
 ...LMK.map(l=>[l.name,'far',[l.x,l.top+4,l.z],22000]),
 ['七星山（1120 m）','far',TER.peak(25.1697,121.5546),40000],
 ['大屯山（1092 m）','far',TER.peak(25.1766,121.5222),40000],
 ['面天山（977 m）','far',TER.peak(25.1743,121.5051),40000],
 ['觀音山（616 m）','far',TER.peak(25.1356,121.4261),40000],
 ['新北大橋（塔高 136 m）','far',[NB.top.x,NB.top.y+4,NB.top.z],9000],
 ['淡江大橋（被觀音山遮住）','far',[TK.c.x,215,TK.c.z],30000],
 ['大稻埕煙火施放河段','far',[...((q)=>[q[0],60,q[1]])(GEO(25.0594,121.5067))],30000],
 ['環河快速道路','road',[P(805,760)[0],16,P(805,760)[1]]],
 ['華江河濱公園・時光公園','',[P(690,360)[0],8,P(690,360)[1]]],
 ['華翠大橋','road',[P(880,880)[0],22,P(880,880)[1]]],
 ['台北 101（508 m）','far',[T101[0],512,T101[1]],20000],
 ['台北雙星 D1（360 m）','far',[TW_D1[0],364,TW_D1[1]],20000],
 ['台北雙星 C1（280 m）','far',[TW_C1[0],284,TW_C1[1]],20000],
 ...YBS.map(([n,la,lo,c,d],i)=>{const[x,z]=YBP[i];return['🚲 '+n+'（'+c+' 柱'+(d>='2025'?'，'+d+' 新設':'')+'）','yb',[x,6,z],1500]}),
 ['RF 星空酒吧','',[...((p)=>[p[0],p[1]+6,p[2]])(LW(0,CORE_TOP+4.6,-7.25))],260],
 ['R1–R3 屋突（機房・水箱）','',[...((p)=>[p[0],p[1]+3,p[2]])(LW(0,CORE_TOP+1.4+3*FH,-1.5))],260],
 ['RF 空中電動車道','',[...((p)=>[p[0],p[1]+3,p[2]])(LW(0,CORE_TOP+1.4,6.2))],260],
 ['2F 健身房・保齡球・兒童遊戲區','',[...LW(9,PH-6,-14)],160],
 ['3F Sport Club・歡唱室・湯姆熊','',[...LW(-9,PH-1.5,-14)],160]
].map(([t,c,p,mx])=>{const d=document.createElement('div');d.className='lbl '+c;d.textContent=t;{const g=c==='far'?28:14,dx=c==='far'?22:12;d.style.setProperty('--L',Math.hypot(g,dx)+'px');d.style.setProperty('--a',(Math.atan2(dx,g)*180/Math.PI)+'deg')}hud.appendChild(d);return {d,p:new T.Vector3(...p),mx:mx||3200,gap:c==='road'?0:c==='far'?28:14,dx:c==='road'?0:c==='far'?22:12,yb:c==='yb'}});
function roomLabels(){for(let i=L.length-1;i>=0;i--)if(L[i].room){L[i].d.remove();L.splice(i,1)}
 for(const[t,x,z,y]of IN.R){const d=document.createElement('div');d.className='lbl room';d.textContent=t;d.style.setProperty('--L',Math.hypot(14,12)+'px');d.style.setProperty('--a',(Math.atan2(12,14)*180/Math.PI)+'deg');hud.appendChild(d);L.push({d,p:new T.Vector3(...LW(x,IN.FY+(y==null?.4:y),z)),mx:80,gap:14,dx:12,room:1,pri:/\n|比例尺/.test(t)?1:0})}}
roomLabels();
const v3=new T.Vector3();
let lf=0;const occRay=new T.Raycaster();
function occl(){for(const l of L){if(!tower.visible){l.occ=false;continue}const d=cam.position.distanceTo(l.p);occRay.set(cam.position,l.p.clone().sub(cam.position).normalize());occRay.far=d-3;l.occ=occRay.intersectObject(tower,true).some(h=>!h.object.material.transparent&&h.object.material.side!==T.DoubleSide)}}
function labels(){if(++lf%15===1)occl();
  const w=view.clientWidth,h=view.clientHeight;const inside=(Math.hypot(cam.position.x-SITE.x,cam.position.z-SITE.z)<22&&cam.position.y<12)||(tower.visible&&cam.position.distanceTo(IN.C)<IN.P.rad);hud.style.display=inside?'none':'';if(inside)return;
  const cand=[];
  for(const l of L){v3.copy(l.p).project(cam);
    const vis=v3.z<1&&Math.abs(v3.x)<1.1&&Math.abs(v3.y)<1.1&&cam.position.distanceTo(l.p)<l.mx&&!l.occ&&!(l.yb&&(!YB.visible||document.body.classList.contains('deco')||(IG.visible&&isI(curK))));
    if(!vis){l.d.style.display='none';continue}
    l.sx=(v3.x*.5+.5)*w;l.sy=(-v3.y*.5+.5)*h;l.dist=cam.position.distanceTo(l.p);cand.push(l)}
  // 標籤避讓：主建案優先，其次由近到遠；與已放置的標籤重疊就先隱藏
  cand.sort((a,b)=>(b.d.classList.contains('main')-a.d.classList.contains('main'))||((b.pri|0)-(a.pri|0))||a.dist-b.dist);
  const placed=[];
  for(const l of cand){if(!l.W){const ln=l.d.textContent.split('\n'),fs=l.room?11:13;l.W=Math.max(...ln.map(x=>[...x].reduce((a,c)=>a+(c.charCodeAt(0)>255?fs:fs*.58),0)))+18;l.H=ln.length*fs*1.3+8}
    const x0=l.sx+l.dx-l.W/2,y0=l.sy-l.gap-l.H,r=[x0,y0,x0+l.W,y0+l.H];
    if(placed.some(p=>r[0]<p[2]+4&&r[2]>p[0]-4&&r[1]<p[3]+2&&r[3]>p[1]-2)){l.d.style.display='none';continue}
    placed.push(r);l.d.style.display='';l.d.style.transform=`translate(${l.sx}px,${l.sy}px) translate(calc(-50% + ${l.dx}px),calc(-100% - ${l.gap}px))`}
}
const needle=document.getElementById('needle'),N=new T.Vector3(0,0,-1);
function compass(){const f=new T.Vector3().subVectors(ctl.target,cam.position);f.y=0;f.normalize();const r=new T.Vector3(-f.z,0,f.x);
  needle.setAttribute('transform',`rotate(${Math.atan2(N.dot(r),N.dot(f))*180/Math.PI})`)}

/* ---------- 視角 ---------- */
const sx=SITE.x,sz=SITE.z,st=P(420,640);

const FP=(p,t)=>{const P0=new T.Vector3(...p),d=new T.Vector3(...t).sub(P0).normalize().multiplyScalar(.3);return{p,t:[P0.x+d.x,P0.y+d.y,P0.z+d.z]}};
// 頂樓觀景站位：依官方 RF 公設圖，只站在戶外可到的地方——前半部空中電動車道邊、兩側翼背半部屋頂平台；挑目標方向那一側、走到欄杆邊
const RFSPOT=(()=>{const regs=[[-17.8,18.4,3.2,9.4],[-10.5,10.5,9.4,11.6],[12.1,17.2,-9.8,-4.3],[-18.2,-11.9,-9.8,-4.3]],C=[];
  for(const[x0,x1,z0,z1]of regs)for(let x=x0;x<=x1+.01;x+=1.1)for(let z=z0;z<=z1+.01;z+=1.1)C.push([x,z]);
  const rc=new T.Raycaster(),o=new T.Vector3(),d=new T.Vector3(),Y=CORE_TOP+3.0;
  const blocked=h=>h.some(x=>{const m=x.object.material;return x.object.visible&&!(m&&m.transparent&&m.opacity<.6)});
  return(tx,tz)=>{tower.updateMatrixWorld(true);const l=tower.worldToLocal(new T.Vector3(tx,0,tz)),L=Math.hypot(l.x,l.z),dx=l.x/L,dz=l.z/L;let best=null,bs=-1e9;
   for(const[x,z]of C){if(x*dx+z*dz<0)continue;o.set(...LW(x,Y,z));let free=0,n=0;
    for(const ha of[-.2,-.1,0,.1,.2])for(const va of[-.06,0,.05]){const a=Math.atan2(dx,dz)+ha,ld=new T.Vector3(Math.sin(a),0,Math.cos(a)),wp=new T.Vector3(...LW(x+ld.x,Y,z+ld.z)).sub(o);wp.y=0;wp.normalize();wp.y=va;wp.normalize();
     rc.set(o,wp);rc.far=45;n++;if(!blocked(rc.intersectObject(tower,true)))free++}
    const sc=free/n+.004*(x*dx+z*dz);if(sc>bs){bs=sc;best=[x,z]}}
   return LW(best[0],Y,best[1])}})();
const RE=(tx,ty,tz,zoom)=>Object.assign(FP(RFSPOT(tx,tz),[tx,ty,tz]),{zoom:zoom||1});
const IV=(u,v,lu,lv,h=1.55)=>{const[x,z]=IN.PT(u,v),[a,b]=IN.PT(lu,lv);return FP(LW(x,IN.FY+h,z),LW(a,IN.FY+.75,b))};
function IVIEWS(){const o={},big=IN.P.rad>7,sx=-Math.sign(IN.cx),sz=-Math.sign(IN.cz);
 const por=view.clientWidth<view.clientHeight;o.iplan=por?{p:LW(IN.cx+sx*(big?1.6:1),IN.FY+(big?21:14),IN.cz+sz*(big?8.5:6)),t:LW(IN.cx+sx*(big?1:.6),IN.FY,IN.cz+sz*(big?3.3:2.4))}:{p:LW(IN.cx+sx*(big?3:2),IN.FY+(big?20:16),IN.cz+sz*(big?11:9)),t:LW(IN.cx+sx*(big?1.2:.8),IN.FY,IN.cz+sz*(big?4.5:3.5))};
 for(let i=0;i<10;i++){const w=IN.P.views[i];o['i'+i]=w?IV(w[1],w[2],w[3],w[4]):o.iplan}return o}
const V={...IVIEWS(),bq:(()=>{const[x,z]=GEO(25.016,121.465);return RE(x,90,z,1.3)})(),tp:(()=>{const[x,z]=GEO(25.045,121.52);return RE(x,90,z,1.5)})(),xz:(()=>{const[x,z]=GEO(25.061,121.452);return RE(x,110,z,1.3)})(),mtn:(()=>{const q=TER.peak(25.1766,121.5222);return RE(q[0],500,q[2],1.4)})(),fwv:(()=>{const[dx,dz]=GEO(25.0594,121.5067);return RE(dx,190,dz,1.6)})(),tk:RE(TK.c.x,230,TK.c.z,2.4),rooftop:{p:LW(-14,CORE_TOP+30,-30),t:LW(0,CORE_TOP,0)},drive:{p:[...((p)=>[p[0],9,p[1]])(__GLOCAL(-9,-46))],t:[...((p)=>[p[0],1,p[1]])(__GLOCAL(-13,-15))]},
 roof:(()=>{const l=tower.worldToLocal(new T.Vector3(T101[0],0,T101[1]));const a=Math.atan2(l.x,l.z),r=Math.min(10.6/Math.abs(Math.sin(a)||1e-6),11.6/Math.abs(Math.cos(a)||1e-6))-3.2;return Object.assign(FP(RFSPOT(T101[0],T101[1]),[T101[0],150,T101[1]]),{zoom:2.2})})(),   // 站在屋頂平台欄杆邊朝 101
 unit:null,
 offi:{p:LW(-40,26,165),t:LW(0,58,0),zoom:1.12},
 hero:{p:[...((p)=>[p[0],2.5,p[1]])(SW(-30,-58))],t:[sx,72,sz]},
 garden:{p:[...((p)=>[p[0],62,p[1]])(SW(-22,108))],t:[...((p)=>[p[0],0,p[1]])(SW(-2,52))]},
 width:{p:[...((p)=>[p[0],30,p[1]])(SW(-12,-40))],t:[...((p)=>[p[0],0,p[1]])(SW(-12,8))]},
 street:{p:[...((p)=>[p[0],9,p[1]])(SW(-50,2))],t:[...((p)=>[p[0],6,p[1]])(SW(8,20))]},
 aerial:{p:[sx-620,520,sz+760],t:[sx+120,0,sz-40]},
 river:{p:[P(900,300)[0],90,P(900,300)[1]],t:[sx,50,sz]},
 entrance:{p:LW(0,3,44),t:LW(0,7.5,14)},
 lobby:{p:LW(5.6,2,13.5),t:LW(-1.5,3,4.5)},
 plan:{p:[sx+120,2300,sz+40],t:[sx+120,0,sz]},
 ybv:{p:[sx+40,1150,sz+620],t:[sx,0,sz+60]}
};
let anim=null;
function go(k){const v=V[k];cam.zoom=v.zoom||1;cam.updateProjectionMatrix();anim={t0:performance.now(),p0:cam.position.clone(),t0v:ctl.target.clone(),p1:new T.Vector3(...v.p),t1:new T.Vector3(...v.t)};
  document.querySelectorAll('#views button:not(#v-door):not(#v-udoor):not(#v-style):not(#v-din)').forEach(b=>b.classList.toggle('on',b.id==='v-'+k));curK=k;saveV();DIM.visible=k==='width';IG.visible=isI(k)||k==='unit';   // 室內模型只在室內與住戶視野時顯示，免得從外觀看到穿出立面
  document.getElementById('unitp').hidden=!(k==='unit'||isI(k));{const dh=k==='iplan';tower.visible=!dh;IN.ceil.visible=!dh;if(IN.shadowCeil)IN.shadowCeil.visible=dh;if(IN.sbar)IN.sbar.visible=dh;(IN.arcs||[]).forEach(a=>a.visible=dh);hud.classList.toggle('dh',dh)}ufc();if(typeof applyLit==='function')applyLit();if(typeof DAYLIGHT!=='undefined')DAYLIGHT.updateVisibility(isI(curK))}
let curK='hero';const isI=k=>/^i(plan|\d)$/.test(k);
function ufc(){document.getElementById('ufc').textContent=`${UF}F ${UU}：${UNITS[UU][3]}（約離地 ${Math.round(PH+(UF-5)*FH+1.5)} m）`;const o=document.getElementById('unitp').classList.contains('open');document.getElementById('usum').textContent=`${UF}F ${UU}・${UNITS[UU][3].split('，')[0]} ${o?'▴':'▾'}`}
function uopen(o){const u=document.getElementById('unitp');u.classList.toggle('open',o);document.getElementById('usum').setAttribute('aria-expanded',o);ufc()}
document.getElementById('usum').addEventListener('click',()=>uopen(!document.getElementById('unitp').classList.contains('open')));
function ibtn(){const rn=FAM&&IN.P.r3?{'第三房':'書房','次臥':'孩子房'}:{};IN.P.views.forEach((w,i)=>{document.getElementById('v-i'+i).textContent=rn[w[0]]||w[0]});for(let i=0;i<10;i++)document.getElementById('v-i'+i).classList.toggle('nx',!IN.P.views[i])}
let UF=24,UU='A7';
function unitView(F,U){const[,sd,sx]=UNITS[U],fy=PH+(F-5)*FH,[x,z]=IN.win,dn=Math.hypot(sx,1);const p=LW(x,fy+1.5,z),t=LW(x+sx/dn*300,fy-28,z+sd/dn*300);return FP(p,t)}
function setUnit(noGo){buildInterior(UF,UU);r3ui();drui();Object.assign(V,IVIEWS());roomLabels();ibtn();V.unit=unitView(UF,UU);document.getElementById('flsel').value=UF;document.getElementById('fl').value=UF;
 document.querySelectorAll('#unitp .ug button').forEach(b=>{b.classList.toggle('on',b.dataset.u===UU);if(b.dataset.u===UU){const g=b.parentElement;g.scrollLeft=Math.max(0,b.offsetLeft-g.offsetLeft-g.clientWidth/2+b.offsetWidth/2)}});
 ufc();if(!noGo)go(isI(curK)?(curK!=='iplan'&&!IN.P.views[+curK.slice(1)]?'iplan':curK):'unit')}
V.unit=unitView(UF,UU);ibtn();
// 房門／櫃門面板：點名稱選取，換種類與開向（立即重建，鏡頭不動），全開／全關
function togDC(q){q.open=!q.open;DST[q.key]=q.open;DSEL=q.key;drui();if(typeof DAYLIGHT!=='undefined')DAYLIGHT.scheduleSolve()}
function rebuildKeep(){setUnit(true);const dh=curK==='iplan';tower.visible=!dh;IN.ceil.visible=!dh;if(IN.shadowCeil)IN.shadowCeil.visible=dh;if(IN.sbar)IN.sbar.visible=dh;(IN.arcs||[]).forEach(a=>a.visible=dh);if(typeof applyLit==='function')applyLit();if(typeof DAYLIGHT!=='undefined')DAYLIGHT.updateVisibility(isI(curK))}
function drui(){const q=(id)=>document.getElementById(id);if(!q('drc'))return;const all=RDOORS.concat(CABS),sel=all.find(x=>x.key===DSEL);
 const chip=(x)=>`<button data-dk="${x.key}" class="${x===sel?'on':''}">${x.name}${(x.c?x.c.t!=='none':1)?`<small>${x.open?'開':'關'}</small>`:''}</button>`;
 q('drrow').hidden=!RDOORS.length;q('strow').hidden=!(FAM&&IN.P&&IN.P.r3);q('dustrow').hidden=!(FAM&&IN.P&&IN.P.r3);document.querySelectorAll('#stylep button[data-du]').forEach(b=>b.classList.toggle('on',b.dataset.du===DUST));document.querySelectorAll('#stylep button[data-st]').forEach(b=>b.classList.toggle('on',STOR.has(b.dataset.st)));q('cbrow').hidden=!CABS.length;
 q('drc').innerHTML=RDOORS.map(chip).join('')+'<button data-dall="d1">全開</button><button data-dall="d0">全關</button>';
 q('cbc').innerHTML=CABS.map(chip).join('')+'<button data-dall="c1">全開</button><button data-dall="c0">全關</button>';
 const dsel=sel&&sel.c,csel=sel&&!sel.c;q('drsub').hidden=!dsel;q('cbsub').hidden=!csel;
 if(dsel){const c=sel.c,b=(a,t,on)=>`<button data-da="${a}" class="${on?'on':''}">${t}</button>`;let h=b('t:swing','平開門',c.t==='swing')+b('t:slide','推拉門',c.t==='slide')+b('t:none','不裝門',c.t==='none');
  if(c.t==='swing')h+=b('o:in','往房內開',c.o===sel.side)+b('o:out','往外開',c.o!==sel.side)+b('h','門軸換邊',0);
  if(c.t==='slide')h+=b('p','收到另一邊',0)+b('f','門片換到另一面',0)+b('g:0','木門',!c.g)+b('g:1','玻璃門',!!c.g);
  if(c.t!=='none')h+=b('x',sel.open?'關門':'開門',0);if(sel.bump)h+='<button disabled style="color:#ffb4a8;border-color:#ffb4a8">⚠ 開門會碰到家具</button>';q('drs').innerHTML=h}
 if(csel){const b=(a,t,on)=>`<button data-ca="${a}" class="${on?'on':''}">${t}</button>`;q('cbs').innerHTML=sel.ty==='lift'?b('x',sel.open?'放下床墊':'掀起床墊',0):b('swing','平開門片',sel.ty==='swing')+b('slide','推拉門片',sel.ty==='slide')+b('x',sel.open?'關櫃門':'開櫃門',0)}}
{const sp=document.getElementById('stylep');sp.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const all=RDOORS.concat(CABS),sel=all.find(x=>x.key===DSEL);
 if(b.dataset.du){DUST=b.dataset.du;try{localStorage.setItem('qiaolian-dust',DUST)}catch(_){}rebuildKeep();return}
 if(b.dataset.st){const k=b.dataset.st;STOR.has(k)?STOR.delete(k):STOR.add(k);try{localStorage.setItem('qiaolian-stor',[...STOR].join(','))}catch(_){}rebuildKeep();return}
 if(b.dataset.dk){DSEL=DSEL===b.dataset.dk?null:b.dataset.dk;drui();return}
 if(b.dataset.dall){const[g,v]=[b.dataset.dall[0],b.dataset.dall[1]==='1'];for(const x of(g==='d'?RDOORS:CABS)){x.open=v;DST[x.key]=v}drui();if(g==='d'&&typeof DAYLIGHT!=='undefined')DAYLIGHT.scheduleSolve();return}
 if(b.dataset.da&&sel&&sel.c){const[a,v]=b.dataset.da.split(':'),c=sel.c,o=DCFG[sel.key]=Object.assign({},DCFG[sel.key]||{});
  if(a==='x'){togDC(sel);return}
  if(a==='t')o.t=v;else if(a==='o')o.o=v==='in'?sel.side:-sel.side;else if(a==='h')o.h=c.h?0:1;else if(a==='p')o.p=-c.p;else if(a==='f')o.f=-c.f;else if(a==='g')o.g=+v;
  saveDC();rebuildKeep();return}
 if(b.dataset.ca&&sel&&!sel.c){if(b.dataset.ca==='x'){togDC(sel);return}DCFG[sel.key]={t:b.dataset.ca};saveDC();rebuildKeep();return}})}
drui();
document.getElementById('fl').addEventListener('input',e=>{UF=+e.target.value;setUnit()});
document.getElementById('flsel').addEventListener('change',e=>{UF=+e.target.value;setUnit()});
document.getElementById('bmin').addEventListener('click',e=>{const m=document.getElementById('bar').classList.toggle('min');e.currentTarget.textContent=m?'▴':'▾'});
{const h=document.getElementById('hint'),off=()=>h.classList.add('off');setTimeout(off,6000);view.addEventListener('pointerdown',off,{once:true})}
document.getElementById('fdn').addEventListener('click',()=>{UF=Math.max(5,UF-1);setUnit()});
document.getElementById('fup').addEventListener('click',()=>{UF=Math.min(35,UF+1);setUnit()});
document.querySelectorAll('#unitp .ug button').forEach(b=>b.addEventListener('click',()=>{UU=b.dataset.u;setUnit();uopen(false)}));
function setDin(d,init){DIN=d;try{localStorage.setItem('qiaolian-dining',d)}catch(_){}document.querySelectorAll('#stylep button[data-d]').forEach(b=>b.classList.toggle('on',b.dataset.d===d));if(!init){setUnit(true);if(isI(curK))go(curK)}}
setDin(DIN,1);
function r3ui(){document.querySelectorAll('#stylep button[data-r]').forEach(b=>b.classList.toggle('on',b.dataset.r===R3));document.querySelectorAll('#stylep button[data-i]').forEach(b=>b.classList.toggle('on',b.dataset.i===INS));document.getElementById('insrow').hidden=!(IN.P&&IN.P.r3&&(R3==='music'||FAM));document.getElementById('r3row').hidden=!(IN.P&&IN.P.r3)||FAM;document.querySelectorAll('#stylep button[data-p]').forEach(b=>b.classList.toggle('on',(b.dataset.p==='fam')===FAM));document.getElementById('famrow').hidden=!(IN.P&&IN.P.r3);document.getElementById('frdrow').hidden=!(IN.P&&IN.P.r3);document.getElementById('barrow').hidden=DIN!=='bar';document.querySelectorAll('#stylep button[data-bh]').forEach(b=>b.classList.toggle('on',b.dataset.bh===BARH));document.querySelectorAll('#stylep button[data-fr]').forEach(b=>b.classList.toggle('on',b.dataset.fr===FRD))}
r3ui();
function setFam(f){FAM=f;try{localStorage.setItem('qiaolian-plan',f?'fam':'show')}catch(_){}if(f){applyStyle('nordic');setDin('bar',1)}setUnit(true);if(isI(curK))go(curK);ibtn()}
function setR3(r){R3=r;try{localStorage.setItem('qiaolian-r3',r)}catch(_){}setUnit(true);if(isI(curK))go(curK)}
let curT='ext';function saveV(){try{localStorage.setItem('qiaolian-view',JSON.stringify({k:curK,t:curT,F:UF,U:UU,n:night}))}catch(_){}}
let SPH=null;function decoMode(on){const sp=document.getElementById('stylep'),d=document.getElementById('deco');if(!SPH)SPH=[sp.parentNode,sp.nextSibling];
 if(on===document.body.classList.contains('deco'))return;document.body.classList.toggle('deco',on);d.hidden=!on;
 if(on){document.getElementById('decoslot').appendChild(sp);sp.hidden=false}else{SPH[0].insertBefore(sp,SPH[1]);sp.hidden=true;document.getElementById('v-style').classList.remove('on')}
 requestAnimationFrame(()=>size())}
let FS=false;function setFS(f){FS=f;document.body.classList.toggle('fs',f);const b=document.getElementById('v-fs');b.textContent=f?'✕ 結束全螢幕':'⛶ 全螢幕';b.classList.toggle('on',f);if(f)window.scrollTo(0,0);decoMode(curT==='a7'&&!f);requestAnimationFrame(()=>size())}
document.getElementById('v-fs').addEventListener('click',()=>setFS(!FS));
document.getElementById('decoh').addEventListener('click',()=>{const d=document.getElementById('deco'),c=d.classList.toggle('col');document.body.classList.toggle('dcol',c);const h=document.getElementById('decoh');h.setAttribute('aria-expanded',!c);h.querySelector('i').textContent=c?'▴ 展開':'▾ 收合';requestAnimationFrame(()=>size())});
function tab(t){curT=t;decoMode(t==='a7'&&!FS);if(t==='a7'&&typeof isI==='function'&&!isI(curK))setTimeout(()=>go('iplan'),0);document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));document.querySelectorAll('#views button').forEach(b=>b.classList.toggle('hide',!b.dataset.g.split(' ').includes(t)));document.getElementById('views').scrollLeft=0}
document.querySelectorAll('#tabs button[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));tab('ext');
Object.keys(V).forEach(k=>document.getElementById('v-'+k).addEventListener('click',()=>{go(k);if(k==='lobby')setDoor(true)}));
function setUD(o){if(!UD)return;UD.open=o;UD.led.material.color.set(o?0x34c759:0xff3b30);const b=document.getElementById('v-udoor');b.textContent=o?'關大門':'開大門';b.classList.toggle('on',o)}
let doorOpen=false,doorA=0;const doorBtn=document.getElementById('v-door');
function setDoor(o){doorOpen=o;doorBtn.textContent=o?'關門':'開門';doorBtn.classList.toggle('on',o)}
doorBtn.addEventListener('click',()=>setDoor(!doorOpen));
document.getElementById('v-udoor').addEventListener('click',()=>setUD(!(UD&&UD.open)));
// 室內設計風格：換材質顏色（共用材質，切換即時生效，換樓層戶號也保留）
const STY=[
 {k:'show',n:'樣品屋',sw:['#22305c','#ece7df','#c9a35d'],m:{}},
 {k:'nordic',n:'北歐',sw:['#b7b4ad','#f3e6d2','#2a2a2a'],m:{mLeath2:[0xd9cfc0,{roughness:.95}],mThrow:[0xa9a49b],mWall:[0xf7f5f0],mWood:[0xfff4e2],mWoodD:[0xd8c3a5],mVel:[0xb7b4ad,{roughness:1}],mVel2:[0xd8d2c6],mGold:[0x2a2a2a,{metalness:.2,roughness:.6,emissive:0}],mWal:[0xffffff,{map:'mOak'}],mPanel:[0xeeeae3],mWool:[0xd9d4cb],mUph:[0xe6e1d8],mLeath:[0xc49a6c],mPink:[0xc7cfd6],mMarble:[0xf4f4f2]}},
 {k:'muji',n:'日式無印',sw:['#cbbb9f','#f5dfc0','#c9a77c'],m:{mLeath2:[0xd2c09f,{roughness:.9}],mThrow:[0xb7a88d],mWall:[0xf1eadf],mWood:[0xf7e2c4],mWoodD:[0xc9a77c],mVel:[0xcbbb9f,{roughness:1}],mVel2:[0xbfae92],mGold:[0xc9a77c,{metalness:0,roughness:.6,emissive:0}],mWal:[0xffe9cc,{map:'mOak'}],mPanel:[0xe5d8c2],mWool:[0xd8cbb3],mUph:[0xd9ccb4],mLeath:[0xb08a5f],mPink:[0xa9b59a],mMarble:[0xf0e6d6],mCurt:[0xe9e1d1],mCurtD:[0xe6dccb]}},
 {k:'mono',n:'現代黑白',sw:['#3b3c40','#f4f4f4','#c0c4c8'],m:{mLeath2:[0x2b2b2d,{roughness:.35}],mThrow:[0x9a9a9a],mWall:[0xf6f6f5],mWood:[0xcfcfcf],mWoodD:[0x3a3a3a],mVel:[0x3b3c40],mVel2:[0x6b6c70],mGold:[0xc0c4c8,{metalness:.7,roughness:.25,emissive:0}],mWal:[0x5a5a5a],mPanel:[0xdcdcdc],mWool:[0x7a7e83],mUph:[0xe8e8e8],mLeath:[0x2a2a2a],mPink:[0x9aa0a6],mMarble:[0xf6f6f6],mLac:[0xf2f2f2],mQuartz:[0x1f1f22]}},
 {k:'ind',n:'工業風',sw:['#7a4a2a','#b9b5af','#1e1e1e'],m:{mLeath2:[0x6b4226,{roughness:.45}],mThrow:[0x6e665c],mWall:[0xbab6b0,{emissive:0x1e1d1b}],mWood:[0x9c7652],mWoodD:[0x4a3a2c],mVel:[0x7a4a2a,{roughness:.5}],mVel2:[0x5a3a22],mGold:[0x1e1e1e,{metalness:.5,roughness:.5,emissive:0}],mPanel:[0x6b6762],mWool:[0x8a7c6a],mUph:[0x8d8a84],mLeath:[0x6b4226],mPink:[0xb5651d],mMarble:[0xb3b0ab,{roughness:.5}],mTileG:[0xa8a6a2],mLac:[0x4a4a4a],mCeil:[0xd9d6d1]}},
 {k:'lux',n:'奢華深色',sw:['#1f4a3d','#6b5440','#d4ad62'],m:{mLeath2:[0xb08d57,{roughness:.5}],mWall:[0xe5ddd2],mWood:[0xa07d5c],mVel:[0x1f4a3d],mVel2:[0x2f5f50],mPanel:[0x6b5440],mWool:[0x6b625a],mUph:[0xd8c8b0],mPink:[0xb08d57],mMarble:[0xebe4da],mGold:[0xd4ad62,{metalness:.8,roughness:.22}]}}];
const S0={};for(const[k,m]of Object.entries(IM))if(m&&m.isMaterial&&m.color){const lin=!!m.__lin,c=m.color.clone(),e=m.emissive?m.emissive.clone():null;if(lin){c.convertLinearToSRGB();e&&e.convertLinearToSRGB()}S0[k]={c:c.getHex(),e:e&&e.getHex(),map:m.map,mt:m.metalness,ro:m.roughness}}
let STYK='show',_litReady=false;
function applyStyle(k,init){const st=STY.find(x=>x.k===k)||STY[0];STYK=st.k;
 for(const[n,o]of Object.entries(S0)){const m=IM[n],[c,x={}]=st.m[n]||[];m.color.set(c!=null?c:o.c).convertSRGBToLinear();if(m.emissive)m.emissive.set(x.emissive!=null?x.emissive:o.e).convertSRGBToLinear();m.__lin=1;
  m.metalness=x.metalness!=null?x.metalness:o.mt;m.roughness=x.roughness!=null?x.roughness:o.ro;const mp=x.map?IM[x.map].map:o.map;if(m.map!==mp){m.map=mp;m.needsUpdate=true}}
 if(IM.mDust)IM.mDust.color.copy(IM.mMarble.color).multiplyScalar(.38);document.querySelectorAll('#stylec button').forEach(b=>b.classList.toggle('on',b.dataset.s===st.k));try{localStorage.setItem('qiaolian-style',st.k)}catch(_){}if(!init){if(typeof applyLit==='function')applyLit();if(typeof DAYLIGHT!=='undefined')DAYLIGHT.scheduleSolve()}}
{const sp=document.getElementById('stylep'),sb=document.getElementById('v-style');
 document.getElementById('stylec').innerHTML=STY.map(x=>`<button data-s="${x.k}"><b>${x.sw.map(c=>`<i style="background:${c}"></i>`).join('')}</b>${x.n}</button>`).join('');
 sp.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.dataset.s)applyStyle(b.dataset.s);if(b&&b.dataset.d)setDin(b.dataset.d);if(b&&b.dataset.r)setR3(b.dataset.r);if(b&&b.dataset.p)setFam(b.dataset.p==='fam');if(b&&b.dataset.bh){BARH=b.dataset.bh;try{localStorage.setItem('qiaolian-barh',BARH)}catch(_){}setUnit(true);if(isI(curK))go(curK)}if(b&&b.dataset.fr){FRD=b.dataset.fr;try{localStorage.setItem('qiaolian-frd',FRD)}catch(_){}setUnit(true);if(isI(curK))go(curK)}if(b&&b.dataset.i){INS=b.dataset.i;try{localStorage.setItem('qiaolian-ins',INS)}catch(_){}if(FAM){setUnit(true);if(isI(curK))go(curK)}else setR3('music')}});
 sb.addEventListener('click',()=>{sp.hidden=!sp.hidden;sb.classList.toggle('on',!sp.hidden)});
 document.querySelectorAll('#tabs button[data-tab]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab!=='a7'){sp.hidden=true;sb.classList.remove('on')}}));
 let s0='show';try{s0=localStorage.getItem('qiaolian-style')||(FAM?'nordic':'show')}catch(_){}applyStyle(s0,true)}

{const ray=new T.Raycaster(),m=new T.Vector2();let d0=null;
 R.domElement.addEventListener('pointerdown',e=>{d0=[e.clientX,e.clientY]});
 R.domElement.addEventListener('pointerup',e=>{if(!d0||Math.hypot(e.clientX-d0[0],e.clientY-d0[1])>6)return;const r=R.domElement.getBoundingClientRect();m.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(m,cam);
  if(ray.intersectObjects(DOORS.map(d=>d.piv),true).length)setDoor(!doorOpen);
  if(UD&&IG.visible&&ray.intersectObject(UD.leaf,true).length)setUD(!UD.open)})}
let night=false;
document.getElementById('v-night').addEventListener('click',e=>{night=!night;setTimeout(saveV);e.currentTarget.classList.toggle('on',night);
  S.background.set(night?NIGHT.sky:DAY.sky);S.fog.color.set(night?NIGHT.fog:DAY.fog);view.style.background=night?'#0b1424':'#9cc7ea';
  sun.intensity=night?.12:1.35;hemi.intensity=night?.22:.75;
  nightMats.forEach(m=>m.emissiveIntensity=night?.75:0);M.stone.emissiveIntensity=night?.025:0;TNL.visible=night;M.gold.emissiveIntensity=night?.8:0;
  M.water.color.set(night?0x1b3448:0x2e7194).convertSRGBToLinear();lamps.visible=night;R.toneMappingExposure=night?1.15:1;NL.visible=night;if(!night){NB.cab.material.color.set(0xf4f4f4);FW.on=false;fwBtn.classList.remove('on')}});
const fwBtn=document.getElementById('v-fw');
// 室內燈光：時段（沿用夜景開關）＋室內燈 全開／氛圍燈（間接照明、暖色低亮）／關燈（只剩窗外天光或夜色）
// 室內第一人稱的視角寬度（水平視角：標準 60°、廣角 80°、超廣角 100°），預設廣角
let FOVK=(()=>{try{return localStorage.getItem('qiaolian-fov')||'wide'}catch(_){return'wide'}})();const FOVH={std:60,wide:80,ultra:100};
function fovUI(){document.querySelectorAll('#stylep button[data-fv]').forEach(b=>b.classList.toggle('on',b.dataset.fv===FOVK))}
document.getElementById('stylep').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.dataset.fv){FOVK=b.dataset.fv;try{localStorage.setItem('qiaolian-fov',FOVK)}catch(_){}fovUI()}});fovUI();
function wantFov(){const w=view.clientWidth,h=view.clientHeight;if(IG.visible&&isI(curK)&&curK!=='iplan'&&FPM.on){const hf=FOVH[FOVK]*Math.PI/180;return Math.min(115,2*Math.atan(Math.tan(hf/2)/(w/h))*180/Math.PI)}return w<h?62:45}
let LIT=(()=>{try{return localStorage.getItem('qiaolian-lit')||'on'}catch(_){return'on'}})();_litReady=true;
function applyLit(){if(!_litReady)return;const L=LIT,base=night?[1.9,1.5,1.4]:[.8,.6,.55],f=L==='on'?1:L==='amb'?.3:0;
 ILT.forEach((l,i)=>{l.intensity=base[i]*f;l.color.set(L==='amb'?0xffc48a:night?0xffe8cc:0xfff8f0)});
 IM.mLed.color.set(L==='off'?0x4a4844:L==='amb'?0xffcf94:0xfff1d2);IM.mShade.emissiveIntensity=L==='off'?0:L==='amb'?1:.6;
 if(IM.mWall.emissive)IM.mWall.emissiveIntensity=L==='off'?0:L==='amb'?.25:.7;
 if(IM.mCeil.emissive)IM.mCeil.emissiveIntensity=L==='off'?0:L==='amb'?.25:.75;
 {const ei=L==='off'?(night?.01:.03):L==='amb'?(night?.10:.16):.36;for(const m of Object.values(IM))if(m&&m.isMaterial&&'envMapIntensity'in m)m.envMapIntensity=m===IM.mMirror?1.3:ei}
 IHEMI.intensity=(L==='off'?(night?.008:.025):L==='amb'?(night?.08:.11):(night?.38:.36));
 if(typeof DAYLIGHT!=='undefined')DAYLIGHT.applyLights();
 else WLP.forEach(l=>l.intensity=(l.userData.a||0)*(night?.06:1.5));
 const ds=typeof DAYLIGHT!=='undefined'?DAYLIGHT.getState():{time:'morn',season:'eq',heat:false};
 const activeTm=night?'night':ds.time;
 document.querySelectorAll('#stylep button[data-lt]').forEach(b=>b.classList.toggle('on',b.dataset.lt===L));
 document.querySelectorAll('#stylep button[data-tm]').forEach(b=>b.classList.toggle('on',b.dataset.tm===activeTm));
 document.querySelectorAll('#stylep button[data-se]').forEach(b=>b.classList.toggle('on',b.dataset.se===ds.season));
 const hb=document.getElementById('v-heat');if(hb)hb.classList.toggle('on',!!ds.heat);
 const sr=document.getElementById('seasrow');if(sr)sr.hidden=activeTm==='night'||activeTm==='overcast'}
document.getElementById('v-night').addEventListener('click',()=>{applyLit();if(typeof DAYLIGHT!=='undefined')DAYLIGHT.scheduleSolve()});
document.getElementById('stylep').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.lt){LIT=b.dataset.lt;try{localStorage.setItem('qiaolian-lit',LIT)}catch(_){}applyLit()}
 if(b.dataset.tm){const tm=b.dataset.tm;
  if(tm==='night'){if(!night)document.getElementById('v-night').click();else if(typeof DAYLIGHT!=='undefined')DAYLIGHT.setTime('night')}
  else{if(typeof DAYLIGHT!=='undefined')DAYLIGHT.setTime(tm);if(night)document.getElementById('v-night').click()}}
 if(b.dataset.se&&typeof DAYLIGHT!=='undefined')DAYLIGHT.setSeason(b.dataset.se);
 if(b.id==='v-heat'&&typeof DAYLIGHT!=='undefined')DAYLIGHT.setHeat(!DAYLIGHT.getState().heat)});
applyLit();
if(typeof DAYLIGHT!=='undefined')DAYLIGHT.onRebuild();
// 高畫質渲染：畫面靜止時，連續算 N 張「光源位置與取樣點微抖動」的畫面再平均 → 柔和的窗光／燈光陰影、無鋸齒
const HQ={on:false,n:0,N:64,rt:null,acc:[null,null],q:null,cam2:null};
{const qs=new T.Scene(),qc=new T.OrthographicCamera(-1,1,1,-1,0,1),geo=new T.PlaneGeometry(2,2);
 const blend=new T.ShaderMaterial({uniforms:{a:{value:null},b:{value:null},w:{value:1}},vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D a,b;uniform float w;varying vec2 vU;void main(){gl_FragColor=mix(texture2D(a,vU),texture2D(b,vU),w);}',depthTest:false,depthWrite:false});
 const show=new T.ShaderMaterial({uniforms:{a:{value:null}},vertexShader:blend.vertexShader,fragmentShader:'uniform sampler2D a;varying vec2 vU;void main(){gl_FragColor=texture2D(a,vU);}',depthTest:false,depthWrite:false});
 const quad=new T.Mesh(geo,blend);quad.frustumCulled=false;qs.add(quad);
 const btn=document.getElementById('v-hq');let base=[],saved=null,meshSaved=[],isunSaved=null;
 const mk=()=>{const v=R.getDrawingBufferSize(new T.Vector2()),o={minFilter:T.LinearFilter,magFilter:T.LinearFilter,encoding:T.sRGBEncoding};
  if(!HQ.rt||HQ.rt.width!==v.x||HQ.rt.height!==v.y){[HQ.rt,...HQ.acc].forEach(r=>r&&r.dispose());HQ.rt=new T.WebGLRenderTarget(v.x,v.y,o);HQ.acc=[new T.WebGLRenderTarget(v.x,v.y,o),new T.WebGLRenderTarget(v.x,v.y,o)]}};
 const setShadowSize=(l,sz)=>{if(l.shadow.mapSize.x!==sz){if(l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}l.shadow.mapSize.set(sz,sz)}};
 HQ.start=()=>{if(HQ.on)HQ.stop();mk();HQ.on=true;HQ.n=0;btn.classList.add('on');
  saved=[sun.position.clone(),IG.visible];meshSaved=[];base=[];isunSaved=null;
  if(IG.visible){
   IG.traverse(o=>{if(!o.isMesh)return;meshSaved.push([o,o.castShadow,o.receiveShadow]);
    const mats=[].concat(o.material);const isTrans=mats.some(m=>m.transparent||m===CSHM||m===IM.mGlass||m===IM.mGlass2||m===IM.mFrost);
    const isLed=mats.some(m=>m===IM.mLed||m===IM.mLedB||m===IM.mLedC);
    if(o===IN.shadowCeil){o.castShadow=true;o.receiveShadow=false}
    else if(!isTrans&&!isLed&&o!==(typeof DAYLIGHT!=='undefined'&&DAYLIGHT.getHeatMesh())){o.castShadow=true;o.receiveShadow=true}});
   if(typeof ISUN!=='undefined'&&ISUN.intensity>0)isunSaved={pos:ISUN.position.clone(),cast:ISUN.castShadow};
   const activeWlp=WLP.filter(l=>l.intensity>0&&l.castShadow);
   const activeIlt=ILT.filter(l=>l.intensity>0);
   for(const l of activeWlp){const prev={pos:l.position.clone(),cast:l.castShadow,sz:l.shadow.mapSize.x,win:l.userData.win};setShadowSize(l,512);l.shadow.bias=-.003;l.shadow.camera.near=.15;l.shadow.camera.far=9;base.push({l,kind:'wlp',prev})}
   for(const l of activeIlt){const prev={pos:l.position.clone(),cast:l.castShadow,sz:l.shadow.mapSize.x};l.castShadow=true;setShadowSize(l,512);l.shadow.bias=-.003;l.shadow.camera.near=.1;l.shadow.camera.far=9;base.push({l,kind:'ilt',prev})}
  }
  mmEl.style.visibility='hidden'};
 HQ.stop=()=>{if(!HQ.on)return;HQ.on=false;btn.classList.remove('on');btn.textContent='📷 高畫質';
  for(const{l,kind,prev}of base){l.position.copy(prev.pos);l.castShadow=prev.cast;if(kind==='wlp')setShadowSize(l,256);else{setShadowSize(l,prev.sz);if(!prev.cast&&l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}}}
  base=[];if(isunSaved&&typeof ISUN!=='undefined'){ISUN.position.copy(isunSaved.pos);ISUN.castShadow=isunSaved.cast;isunSaved=null}
  if(saved)sun.position.copy(saved[0]);
  for(const[o,cs,rs]of meshSaved){o.castShadow=cs;o.receiveShadow=rs}meshSaved=[];
  mmEl.style.visibility='';cam.clearViewOffset();
  if(typeof DAYLIGHT!=='undefined')DAYLIGHT.applyLights()};
 HQ.step=()=>{const v=R.getDrawingBufferSize(new T.Vector2());
  if(HQ.n<HQ.N){const jx=Math.random()-.5,jy=Math.random()-.5;cam.setViewOffset(v.x,v.y,jx,jy,v.x,v.y);
   for(const{l,kind,prev}of base){
    if(kind==='wlp'&&prev.win){const w=prev.win,fu=Math.random(),fv=Math.random();
     l.position.set(w.x0+(w.x1-w.x0)*fu-w.nx*.35,IN.FY+w.y0+(w.y1-w.y0)*fv,w.z0+(w.z1-w.z0)*fu-w.nz*.35)}
    else if(kind==='ilt'){const r=.15;l.position.set(prev.pos.x+(Math.random()-.5)*r*2,prev.pos.y,prev.pos.z+(Math.random()-.5)*r*2)}
    else{const r=.25;l.position.set(prev.pos.x+(Math.random()-.5)*r,prev.pos.y+(Math.random()-.5)*r*.4,prev.pos.z+(Math.random()-.5)*r)}}
   if(saved&&saved[1]&&isunSaved&&typeof ISUN!=='undefined'){const r=.45;ISUN.position.set(isunSaved.pos.x+(Math.random()-.5)*r*2,isunSaved.pos.y+(Math.random()-.5)*r*1.5,isunSaved.pos.z+(Math.random()-.5)*r*2)}
   else if(saved&&!saved[1]){sun.position.set(saved[0].x+(Math.random()-.5)*12,saved[0].y,saved[0].z+(Math.random()-.5)*12)}
   R.setRenderTarget(HQ.rt);R.clear();R.render(S,cam);if(IG.visible){R.autoClear=false;R.render(IS,cam);R.autoClear=true}
   const src=HQ.acc[HQ.n%2],dst=HQ.acc[(HQ.n+1)%2];quad.material=blend;blend.uniforms.a.value=src.texture;blend.uniforms.b.value=HQ.rt.texture;blend.uniforms.w.value=1/(HQ.n+1);
   R.setRenderTarget(dst);R.render(qs,qc);HQ.n++;btn.textContent=HQ.n<HQ.N?`渲染中 ${Math.round(HQ.n/HQ.N*100)}%`:'✓ 高畫質（動一下即恢復）'}
  R.setRenderTarget(null);quad.material=show;show.uniforms.a.value=HQ.acc[HQ.n%2].texture;R.render(qs,qc)};
 btn.addEventListener('click',()=>HQ.on?HQ.stop():HQ.start());
 R.domElement.addEventListener('pointerdown',()=>HQ.stop());R.domElement.addEventListener('wheel',()=>HQ.stop(),{passive:true});
 document.getElementById('bar').addEventListener('click',()=>HQ.stop());document.getElementById('deco').addEventListener('click',()=>HQ.stop());
 for(const id of['v-night','v-fw','v-yb','v-lbl','v-fs'])document.getElementById(id).addEventListener('click',()=>HQ.stop())}
{let m=0;const b=document.getElementById('v-lbl'),names=['標籤：全部','標籤：地標','標籤：關'];b.addEventListener('click',()=>{m=(m+1)%3;b.textContent=names[m];hud.classList.toggle('m1',m===1);hud.classList.toggle('m2',m===2);b.classList.toggle('on',m>0)})}
document.getElementById('v-yb').addEventListener('click',e=>{YB.visible=!YB.visible;e.currentTarget.classList.toggle('on',YB.visible)});
fwBtn.addEventListener('click',()=>{FW.on=!FW.on;FW.t101=0;fwBtn.classList.toggle('on',FW.on);if(FW.on&&!night)document.getElementById('v-night').click()});

S.traverse(o=>{[].concat(o.material||[]).forEach(m=>{if(m.__lin)return;m.__lin=1;if(m.color)m.color.convertSRGBToLinear();if(m.emissive)m.emissive.convertSRGBToLinear()})});
cam.position.set(...V.aerial.p);ctl.target.set(...V.aerial.t);
function size(){const w=view.clientWidth,h=view.clientHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?62:45;cam.updateProjectionMatrix()}
const ro=new ResizeObserver(size);ro.observe(view);size();
const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
// 第一人稱視角：拖曳方向同 Google 街景（畫面跟著手指走），雙指／滾輪只縮放
const FPM={on:false};
{const pts=new Map();let d0=0,z0=1;const el=R.domElement,setZ=z=>{cam.zoom=Math.max(.8,Math.min(5,z));cam.updateProjectionMatrix()};
 el.addEventListener('pointerdown',e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const[a,b]=[...pts.values()];d0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=cam.zoom}});
 let mid=null;const midOf=()=>{const[a,b]=[...pts.values()];return[(a[0]+b[0])/2,(a[1]+b[1])/2]};
 el.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);if(FPM.on&&pts.size===2&&d0){const[a,b]=[...pts.values()];setZ(z0*Math.hypot(a[0]-b[0],a[1]-b[1])/d0);
   /* 改為街景式操作：雙指只縮放，不再平移（避免縮放時人跟著亂跑） */}});
 const up=e=>{pts.delete(e.pointerId);if(pts.size<2){d0=0;mid=null}};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 el.addEventListener('wheel',e=>{if(FPM.on){e.preventDefault();setZ(cam.zoom*(e.deltaY<0?1.1:1/1.1))}},{passive:false})}
// 室內移動：限制在該戶範圍內，視線高度固定
function clampIn(p){if(!IG.visible||!IN.P)return p;const[a0,b0]=IN.PT(IN.P.bb[0],IN.P.bb[1]),[a1,b1]=IN.PT(IN.P.bb[2],IN.P.bb[3]);
 const l=tower.worldToLocal(p.clone());l.x=Math.min(Math.max(l.x,Math.min(a0,a1)+.35),Math.max(a0,a1)-.35);l.z=Math.min(Math.max(l.z,Math.min(b0,b1)+.35),Math.max(b0,b1)-.35);return tower.localToWorld(l)}
const WALK=k=>isI(k)||k==='lobby'||k==='street';
const vis=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
function walk(d){if(!WALK(curK))return;anim=null;const n=cam.position.clone().add(d);const c=IG.visible&&isI(curK)?clampIn(n):n;const dd=c.sub(cam.position);cam.position.add(dd);ctl.target.add(dd)}
// 街景式移動：室內（第一人稱）單指拖曳只轉頭；「點一下地板」才走過去，地上先出現落點圈；外觀仍是雙擊移過去
// 小地圖：左上角俯視該戶平面，藍點＋扇形＝人站的位置與面向；點小地圖也能直接走到那裡
const MM={on:false,x:12,y:76,w:128,h:128,cam:new T.OrthographicCamera(-5,5,5,-5,.05,3)};MM.cam.layers.enable(1);
const PEG=new T.Group();PEG.layers.set(1);S.add(PEG);
{const dot=new T.Mesh(new T.CircleGeometry(.32,24),new T.MeshBasicMaterial({color:0x1a73e8,depthTest:false,transparent:true}));
 const rim=new T.Mesh(new T.RingGeometry(.32,.42,24),new T.MeshBasicMaterial({color:0xffffff,depthTest:false,transparent:true}));
 const fan=new T.Mesh(new T.CircleGeometry(1.6,24,Math.PI/2-.55,1.1),new T.MeshBasicMaterial({color:0x1a73e8,transparent:true,opacity:.35,depthTest:false}));
 for(const o of[fan,rim,dot]){o.rotation.x=-Math.PI/2;o.renderOrder=20;o.layers.set(1);PEG.add(o)}}
const RING=new T.Mesh(new T.RingGeometry(.22,.3,32),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));RING.rotation.x=-Math.PI/2;RING.renderOrder=15;S.add(RING);
const mmEl=document.createElement('div');mmEl.id='mmap';mmEl.innerHTML='<span>所在位置・點地圖可移動</span><button class="mmx" aria-label="放大平面圖">⤢</button>';view.appendChild(mmEl);
mmEl.querySelector('.mmx').addEventListener('click',e=>{e.stopPropagation();MM.big=!MM.big;mmEl.classList.toggle('big',MM.big);e.currentTarget.textContent=MM.big?'✕':'⤢';e.currentTarget.setAttribute('aria-label',MM.big?'縮小平面圖':'放大平面圖')});
function walkTo(p,keepDir=true){const dir=new T.Vector3();cam.getWorldDirection(dir);const eye=cam.position.y,p1=(IG.visible&&isI(curK)?clampIn(p.clone()):p.clone());p1.y=eye;
 anim={t0:performance.now(),p0:cam.position.clone(),t0v:ctl.target.clone(),p1,t1:p1.clone().add(dir.multiplyScalar(.3))};anim.dur=650}
function showRing(pt,stay){RING.position.set(pt.x,pt.y+.02,pt.z);RING.material.opacity=.9;RING.userData.fade=stay?0:1}
{const ray=new T.Raycaster(),m=new T.Vector2(),el=R.domElement;let lt=0,lp=[0,0],dn=null,multi=false,hv=0;
 const pick=(cx,cy,objs)=>{const r=el.getBoundingClientRect();m.set((cx-r.left)/r.width*2-1,-(cy-r.top)/r.height*2+1);ray.setFromCamera(m,cam);
   return ray.intersectObjects(objs,true).filter(h=>vis(h.object)&&!(FPM.on&&h.distance>40)&&!(h.object.material&&h.object.material.transparent&&h.object.material.opacity<.5))};
 const inMM=(cx,cy)=>{if(!MM.on)return false;const r=el.getBoundingClientRect(),x=cx-r.left,y=cy-r.top;return x>=MM.x&&x<=MM.x+MM.w&&y>=MM.y&&y<=MM.y+MM.h};
 const isDoor=o=>{for(;o;o=o.parent)if(UD&&o===UD.leaf)return true;return false};
 el.addEventListener('pointerdown',e=>{dn=[e.clientX,e.clientY,performance.now()];if(!e.isPrimary)multi=true});
 // 滑鼠移動時（電腦）在地板上預覽落點圈
 el.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons||!FPM.on||!WALK(curK))return;const now=performance.now();if(now-hv<60)return;hv=now;
  if(inMM(e.clientX,e.clientY)){RING.material.opacity=0;return}const hs=pick(e.clientX,e.clientY,IG.visible?[IG]:S.children);const h=hs[0];
  if(h&&h.face&&Math.abs(h.face.normal.clone().transformDirection(h.object.matrixWorld).y)>.7&&h.point.y<cam.position.y-.8)showRing(h.point,true);else RING.material.opacity=0});
 el.addEventListener('pointerup',e=>{const now=performance.now();if(!e.isPrimary)return;
  if(!dn||multi||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>10||now-dn[2]>350){multi=false;lt=0;return}
  if(IG.visible&&isI(curK)&&!inMM(e.clientX,e.clientY)){const h=pick(e.clientX,e.clientY,[IG])[0];let o=h&&h.object,q=null;for(;o&&!q;o=o.parent)q=o.userData&&(o.userData.dr||o.userData.cb);if(q){togDC(q);return}}   // 點房門／櫃門：開關
  if(FPM.on&&WALK(curK)){tap(e.clientX,e.clientY);return}                     // 室內：點一下就走
  if(now-lt<400&&Math.hypot(e.clientX-lp[0],e.clientY-lp[1])<30){lt=0;dbl(e.clientX,e.clientY)}else{lt=now;lp=[e.clientX,e.clientY]}});
 function tap(cx,cy){if(inMM(cx,cy)){const r=el.getBoundingClientRect(),u=(cx-r.left-MM.x)/MM.w*2-1,v=-((cy-r.top-MM.y)/MM.h*2-1);
   const p=new T.Vector3(u,v,0).unproject(MM.cam);p.y=cam.position.y;showRing(new T.Vector3(p.x,IN.FY||0,p.z));walkTo(p);return}
  const hs=pick(cx,cy,IG.visible&&isI(curK)?[IG]:S.children);if(!hs.length)return;const h=hs[0];if(isDoor(h.object))return;
  const flo=h.face&&Math.abs(h.face.normal.clone().transformDirection(h.object.matrixWorld).y)>.7;
  // 點到牆或家具：走到它前面一點；點到地板：走到那一點
  const q=flo?h.point.clone():h.point.clone().sub(ray.ray.direction.clone().setY(0).normalize().multiplyScalar(.6));
  showRing(flo?h.point:new T.Vector3(q.x,(IN.FY||0)+.01,q.z));walkTo(q)}
 function dbl(cx,cy){if(FPM.on)return;const hs=pick(cx,cy,S.children);if(!hs.length)return;const h=hs[0];
  const d=cam.position.clone().sub(ctl.target),t1=h.point.clone(),p1=t1.clone().add(d.multiplyScalar(.65));anim={t0:performance.now(),p0:cam.position.clone(),t0v:ctl.target.clone(),p1,t1};anim.dur=900}}
function miniMap(){MM.on=FPM.on&&IG.visible&&isI(curK)&&!!IN.P;mmEl.style.display=MM.on?'block':'none';PEG.visible=MM.on;if(!MM.on)return;
 const[a0,b0]=IN.PT(IN.P.bb[0],IN.P.bb[1]),[a1,b1]=IN.PT(IN.P.bb[2],IN.P.bb[3]),hw=Math.max(Math.abs(a1-a0),Math.abs(b1-b0))/2+.6,c=new T.Vector3(...LW((a0+a1)/2,0,(b0+b1)/2));
 if(MM.big){const bh=document.getElementById('bar').offsetHeight;MM.x=8;MM.y=8;MM.w=view.clientWidth-16;MM.h=Math.max(160,view.clientHeight-bh-16)}else{MM.x=12;MM.y=76;MM.w=128;MM.h=128}
 Object.assign(mmEl.style,{left:MM.x+'px',top:MM.y+'px',width:MM.w+'px',height:MM.h+'px'});
 const ar=MM.w/MM.h,ex=ar>=1?ar:1,ey=ar>=1?1:1/ar;const o=MM.cam;o.left=-hw*ex;o.right=hw*ex;o.top=hw*ey;o.bottom=-hw*ey;o.position.set(c.x,IN.FY+2.65,c.z);const up=new T.Vector3(...LW(0,0,1)).sub(new T.Vector3(...LW(0,0,0)));o.up.copy(up);o.lookAt(c.x,IN.FY,c.z);o.updateProjectionMatrix();
 const f=new T.Vector3();cam.getWorldDirection(f);PEG.position.set(cam.position.x,IN.FY+2.45,cam.position.z);PEG.rotation.y=Math.atan2(-f.x,-f.z);
 const H=view.clientHeight;R.setScissorTest(true);R.setScissor(MM.x,H-MM.y-MM.h,MM.w,MM.h);R.setViewport(MM.x,H-MM.y-MM.h,MM.w,MM.h);
 const bg=S.background,fg=S.fog;S.background=new T.Color(0xf4efe6);S.fog=null;R.render(S,o);{const hi=IHEMI.intensity,wc=IM.mWall.color.clone(),we=IM.mWall.emissive.clone(),wei=IM.mWall.emissiveIntensity,hm=typeof DAYLIGHT!=='undefined'&&DAYLIGHT.getHeatMesh(),hv=hm&&hm.visible;if(hm)hm.visible=false;IHEMI.intensity=1.1;IM.mWall.color.setRGB(.035,.035,.04);IM.mWall.emissive.setRGB(0,0,0);IM.mWall.emissiveIntensity=0;R.autoClear=false;R.render(IS,o);R.autoClear=true;IHEMI.intensity=hi;IM.mWall.color.copy(wc);IM.mWall.emissive.copy(we);IM.mWall.emissiveIntensity=wei;if(hm)hm.visible=hv}/* 平面圖：牆畫成深灰，對比清楚 */S.background=bg;S.fog=fg;R.setScissorTest(false);R.setViewport(0,0,view.clientWidth,H)}
let last=performance.now();
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(anim){const t=Math.min(1,(now-anim.t0)/(reduce?1:(anim.dur||1800))),e=ease(t);cam.position.lerpVectors(anim.p0,anim.p1,e);ctl.target.lerpVectors(anim.t0v,anim.t1,e);if(t>=1)anim=null}
  for(const c of cars){c.s+=c.dir*c.v*dt;const q=at(c.pth,c.s,c.off);c.m.position.set(q.x,SURF(q.y)+.01,q.z);c.m.rotation.y=q.ry+(c.dir<0?Math.PI:0)}
  FW.tick(dt);if(IG.visible)SCR.tick(now);if(night){const h=(now/6000)%1;NB.cab.material.color.setHSL(h,.9,.6);NB.pyM.emissive.setHSL((h+.5)%1,.8,.5)}
  doorA+=((doorOpen?1.35:0)-doorA)*Math.min(1,dt*3);DOORS.forEach(d=>d.piv.rotation.y=-d.s*doorA);if(SLD){SLD.t+=((slOpen?1:0)-SLD.t)*Math.min(1,dt*3);for(const q of SLD.p){q.m.position.x=q.x+q.dx*SLD.t;q.m.position.z=q.z+q.dz*SLD.t}}for(const q of RDOORS.concat(CABS)){const g=q.open?1:0;if(q.t!==g){q.t+=(g-q.t)*Math.min(1,dt*4);if(Math.abs(g-q.t)<.003)q.t=g;q.ap(q.t)}}if(UD&&IG.visible){UD.a+=((UD.open?1.55:0)-UD.a)*Math.min(1,dt*3);UD.leaf.rotation.y=UD.s*UD.a}
  {const fp=cam.position.distanceTo(ctl.target)<4;ctl.rotateSpeed=fp?-.28/cam.zoom:1;ctl.minDistance=fp?.05:1.5;ctl.enableZoom=!fp;ctl.enablePan=!fp;FPM.on=fp}
  {const fv=wantFov();if(Math.abs(cam.fov-fv)>.05){cam.fov+=(fv-cam.fov)*Math.min(1,dt*8);cam.updateProjectionMatrix()}}
  ctl.update();if(cam.position.y<1.5)cam.position.y=1.5;{const d=cam.position.distanceTo(ctl.target);S.fog.near=Math.max(d*.8+500,cam.position.y*40);S.fog.far=S.fog.near+3000+cam.position.y*150}if(HQ.on&&!anim){HQ.step()}else{if(HQ.on&&anim)HQ.stop();R.render(S,cam);if(IG.visible){R.autoClear=false;R.render(IS,cam);R.autoClear=true}miniMap()}if(RING.userData.fade&&RING.material.opacity>0)RING.material.opacity=Math.max(0,RING.material.opacity-dt*1.2);labels();compass();requestAnimationFrame(loop)}
document.getElementById('load').remove();
requestAnimationFrame(loop);
{let sv=null;try{sv=JSON.parse(localStorage.getItem('qiaolian-view')||'null')}catch(_){}
 if(sv&&UNITS[sv.U]&&sv.F>=5&&sv.F<=35){UF=sv.F;UU=sv.U;setUnit(true)}
 const k=sv&&V[sv.k]?sv.k:'hero',t=sv&&document.querySelector(`#tabs button[data-tab="${sv.t}"]`)?sv.t:'ext';
 setTimeout(()=>{tab(t);go(k);if(sv&&sv.n&&!night)document.getElementById('v-night').click()},700)}
