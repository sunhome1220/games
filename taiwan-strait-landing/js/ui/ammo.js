'use strict';
/* 彈藥長條圖示（自 fx.js 拆出） */
// ---------- 彈藥圖示：各彈種「剩餘／滿載」的長條（綠 >50%、橘 25～50%、紅 <25%）----------
// 滿載量：艦艇依各型垂直發射管配置（SHIPW、DDW、RFW 艦隊加總）、潛艦依武器配置（HK_HM、hkTp、PSUB、SSN_ARM），美日飛彈單位依 NME／MDT；發射車依開局車數
function ammoRows(u){
  const R=[],add=(n,v,m)=>{if(m>0||v>0)R.push({n,v:Math.max(0,v||0),m:Math.max(m||0,v||0)});},g=u.mag||{};
  if(u.fl){const A=fleetAgg(u);add(TX('防空'),g.ad,A.ad);add(fleetWn(u),g.asm,A.asm);}
  else if(isEsc(u)&&SHIPW[u.type]){const W=SHIPW[u.type];add(TX('防空'),g.ad,W.ad);add(W.asmN,g.asm,W.asm);if(g.mst!=null)add(TX('海上打擊型戰斧'),g.mst,u.mst0||g.mst);add(TX('對地'),g.lam,W.lam);}
  else if(u.type==='dd')add(TX('防空'),g.ad,DDW.ad);
  else if(u.type==='ddh'&&SHIPW.ddh)add(TX('防空'),g.ad,SHIPW.ddh.ad);
  else if(u.type==='nme')add(TX('反艦'),g.asm,NME.asm);
  else if(u.type==='mdt'){add(TX('反艦'),g.asm,MDT.asm);add(TX('對地'),g.lam,MDT.lam);}
  else if(u.type==='ssn'){add(TX('魚雷'),u.tp,SSN_ARM.tp);add(TX('魚叉'),u.hm,SSN_ARM.hm);add(TX('戰斧'),g.lam,SSN_ARM.lam);}
  else if(u.type==='hk'){add(TX('魚雷'),(u.tp||0)*LED_TP,hkTp(u)*LED_TP);add(TX('魚叉'),u.hm,HK_HM);}
  else if(u.type==='psub'&&PSUB[u.cls]){add(TX('魚雷'),(u.tp||0)*LED_TP,PSUB[u.cls].tp*LED_TP);add(TX('鷹擊-18'),u.hm,PSUB[u.cls].hm);}
  return R;
}
const ammoLv=r=>r>.5?'g':r>=.25?'o':'r';
function ammoBar(n,v,m,unit){const r=m>0?v/m:0,f=x=>Math.abs(x-Math.round(x))<.05?String(Math.round(x)):x.toFixed(1);
  return '<div class="ab"><span class="abn">'+n+'</span><span class="abt"><i class="'+ammoLv(r)+'" style="width:'+Math.round(r*100)+'%"></i></span><span class="abv '+ammoLv(r)+'">'+f(v)+'<small>/'+f(m)+'</small></span></div>';} // 單位寫在名稱裡（長條才會對齊）
function ammoBarsHTML(u){
  const rows=ammoRows(u).map(x=>ammoBar(x.n,x.v,x.m));
  if(isLch(u)&&u.veh!=null&&!u.ghostFleet)rows.push(ammoBar(TX('發射車（輛）'),ssmReady(u),lchV0(u)));
  // 防空接戰上限（休斯齊射模型）：每一波最多接戰幾枚來襲；同一階段內多次齊射會累計（已用的在下一個階段歸零）
  const isAD=u.fl||u.type==='dd'||(isEsc(u)&&SHIPW[u.type]&&SHIPW[u.type].chan>0)||(u.type==='ddh'&&SHIPW.ddh);
  const cap=isAD&&u.mag&&u.mag.ad>0?chanOf(u):0;
  if(cap>0){const used=u.chT===S.turn+S.phase?(u.chU||0):0,left=Math.max(0,Math.min(cap-used,Math.floor(u.mag.ad/SALVO.perMsl)));
    rows.push('<div class="adcap">'+TX('防空接戰')+'：'+TX('每波最多')+' <b>'+cap+'</b> '+TX('枚來襲')+(used?'，'+TX('本階段還能接戰')+' <b class="'+(left?'':'r')+'">'+fmt1(left)+'</b> '+TX('枚'):'')+
      '<small>（'+TX('每枚來襲用')+' '+SALVO.perMsl+' '+TX('枚攔截彈；超過上限的不會被攔截，近迫防禦另可處理')+' '+SALVO.ciws+' '+TX('枚')+'；★'+TX('推估')+'）</small></div>');}
  return rows.length?'<div class="ammo">'+rows.join('')+'</div>':'';
}
// 守方彈藥存量（全軍共用）：滿載＝該年代的開局存量（S.p0，previewEra 設定）；之後若有補充超過，就取看過的最大值
function poolMax(k){const P=S.pools||{};S.poolMax=S.poolMax||{};const v=Math.max(P[k]||0,(S.p0&&S.p0[k])||0);if(!(S.poolMax[k]>=v))S.poolMax[k]=v;return S.poolMax[k];}
function poolTrack(){if(S&&S.started&&S.pools)['rocAS','rocAS3','rocHCD','rocAAsh','rocHf2A','rocHf3A','rocWC','rocSlam','rocMsl','rocAtc','rocGml','rocAD','rocRkt','rocUav','rocUsv'].forEach(poolMax);}
function defLedgerBars(){
  // 全部換算成「枚」顯示（庫存內部用「點」：雄二／雄三／魚叉岸防每點約 100 枚，長程飛彈每點約 25 枚），不顯示小數；防空是相對規模的點數
  const P=S.pools;if(!P)return '';const row=(n,k,per)=>{const m=poolMax(k)*(per||1);return m>0?ammoBar(n,Math.round((P[k]||0)*(per||1)),Math.round(m)):'';};
  return '<div class="ammo">'+row(TX('雄二（岸置、艦射）'),'rocAS',100)+row(TX('雄三（岸置、艦射）'),'rocAS3',100)+row(TX('魚叉岸防'),'rocHCD',100)+row(TX('空射魚叉（F-16）'),'rocAAsh')+row(TX('空射雄二（經國號）'),'rocHf2A')+row(TX('空射雄三（經國號）'),'rocHf3A')+
    row(TX('萬劍彈（空射對地）'),'rocWC')+row(TX('SLAM-ER（空射對地）'),'rocSlam')+row(TX('長程飛彈（雲峰、雄二E）'),'rocMsl',25)+
    row(TX('陸軍戰術飛彈（ATACMS）'),'rocAtc')+row(TX('海馬士火箭（枚）'),'rocGml',6)+row(TX('雷霆2000 火箭（枚）'),'rocRkt',LED_RT)+(S.adI?ammoBar(TX('防空攔截彈（枚）'),adTot(),ledMax('TW:ad',Math.max(adTot(),S.adI0||0))):'')+row(TX('濱海攻擊無人機（架）'),'rocUav',1000)+row(TX('自殺無人艇（艘）'),'rocUsv',10)+'</div>'+
    (()=>{const n=(S.units||[]).filter(u=>u.side==='def'&&u.type==='ssm'&&alive(u)).length;return n?'<div class="adcap">'+TX('岸置反艦飛彈發射能力')+' <b>'+n+'</b> '+TX('個單位，每回合每單位約 1～2 次，每次')+' '+SSM_N+' '+TX('枚')+'<small>（'+TX('庫存多半用不完：瓶頸是發射車數量與射程（雄二／雄三約 160 km、魚叉岸防約 120 km），不是彈藥；空射飛彈庫存小，電腦每階段最多用 8%（至少 1 批）')+'）</small></div>':'';})()+
    '<div class="adcap">'+TX('陸上防空每回合最多接戰')+' <b>'+(S.sam?samCap():MSL.adCap)+'</b> '+TX('枚來襲')+'<small>（'+TX(S.sam?'各防空營的連數 × 8 枚；只保護各營彈道飛彈防禦範圍內的機場、港口、城市；★推估':'21 個連 × 8 枚，只保護機場、港口、城市；★推估')+'）</small></div>';
}
// ---------- 各軍彈藥存量（2026-12-10）：國軍、解放軍、美軍、日軍分頁 ----------
//  看得到什麼：觀戰／雙方都由真人操作＝四軍確切數字；操作守方＝國軍（盟軍由你操作時加美軍、日軍），操作攻方＝解放軍；
//  對方只看得到「情報估計」：守方靠美國情報（不介入時沒有），攻方靠自己的偵察；★估計誤差：美國情報 ±15%、共軍偵察 ±20%、對美日 ±25%（推估）
const LEDF={TW:'國軍',PLA:'解放軍',US:'美軍',JP:'日軍'};
// 換算成「枚」顯示（規則內部用齊射數的項目；★推估）：巡弋飛彈、東風-17、東風-26 本身就是枚數（2026-12-12 起）；
//  共軍潛艦魚雷每次齊射 2 枚；雷霆2000 每點＝一組 11 輛各射一輪 Mk45（每車 12 枚）＝132 枚；海馬士每個莢艙 6 枚；防空改顯示實際攔截彈枚數（愛國者、天弓）
const LED_TP=2,LED_RT=MLRS_VEH*12;
const ledInit=()=>{S.ledMax={};for(const F of Object.keys(LEDF))ledRows(F);}; // 開局（戰前集結之後、第一次開火之前）記下各項滿載量；之後只會因補充而增加
function ledMax(k,v){S.ledMax=S.ledMax||{};if(!(S.ledMax[k]>=v))S.ledMax[k]=v;return S.ledMax[k];}
const sumU=(f,g)=>S.units.filter(u=>alive(u)&&f(u)).reduce((a,u)=>a+(g(u)||0),0);
function ledRows(F){ // 回傳 [[名稱,現有,滿載]]（只列有東西的）
  const P=S.pools||{},R=[],add=(n,k,v)=>{const m=ledMax(F+':'+k,v);if(m>0)R.push([n,v,m]);};
  if(F==='PLA'){
    add(TX('短程彈道飛彈（枚）'),'srbm',S.msl?S.msl.srbm:0);add(TX('長程火箭（枚）'),'rkt',S.msl?S.msl.rkt:0);
    add(TX('長劍-10 巡弋飛彈（枚）'),'cm',P.plaCM||0);add(TX('反艦彈道飛彈 東風-26（枚）'),'lr',P.plaLR||0);add(TX('東風-17 高超音速（枚）'),'hs',P.plaHS||0);
    add(TX('艦載機 鷹擊-83K（枚）'),'cvw',sumU(u=>u.type==='cv'&&u.side==='atk',u=>u.wmag));
    add(TX('艦射反艦飛彈（枚）'),'asm',sumU(u=>u.side==='atk'&&isEsc(u)&&u.mag,u=>u.mag.asm));
    add(TX('潛艦 魚雷（枚）'),'ptp',sumU(u=>u.type==='psub',u=>u.tp)*LED_TP);add(TX('潛艦 鷹擊-18（枚）'),'phm',sumU(u=>u.type==='psub',u=>u.hm));
    add(TX('改裝無人機（架）'),'drone',P.plaDrone||0);
  }else if(F==='US'){
    const us=u=>u.ally==='US';
    add(TX('艦載機 LRASM（枚）'),'lrasm',sumU(u=>u.type==='csg',u=>u.wmag));
    add(TX('SM-6 對艦／魚叉（枚）'),'asm',sumU(u=>us(u)&&isEsc(u)&&u.mag,u=>u.mag.asm));
    add(TX('海上打擊型戰斧（枚）'),'mst',sumU(u=>us(u)&&u.mag,u=>u.mag.mst));
    add(TX('戰斧 對地（枚）'),'lam',sumU(u=>us(u)&&u.mag,u=>u.mag.lam));
    add(TX('防空飛彈（枚）'),'ad',sumU(u=>us(u)&&isEsc(u)&&u.mag,u=>u.mag.ad));
    add(TX('攻擊潛艦 魚雷（枚）'),'tp',sumU(u=>u.type==='ssn',u=>u.tp));
    add(TX('NMESIS 反艦飛彈（枚）'),'nme',sumU(u=>u.type==='nme',u=>u.mag&&u.mag.asm));add(TX('堤豐 反艦（枚）'),'mdt',sumU(u=>u.type==='mdt',u=>u.mag&&u.mag.asm));
  }else if(F==='JP'){
    const jp=u=>u.ally==='JP';
    add(TX('艦射反艦飛彈（枚）'),'asm',sumU(u=>jp(u)&&u.mag,u=>u.mag.asm));add(TX('防空飛彈（枚）'),'ad',sumU(u=>jp(u)&&u.mag,u=>u.mag.ad));
  }
  return R;
}
function ledView(){ // 回傳 {F:'exact'|'est'|'none'}，沒列出的軍種不顯示
  const h={atk:S.ctrl&&S.ctrl.atk==='human',def:S.ctrl&&S.ctrl.def==='human'},spect=(!h.atk&&!h.def)||(h.atk&&h.def)||S.sim||S.video,V={};
  const usOn=S.units.some(u=>u.ally==='US'),jpOn=S.units.some(u=>u.ally==='JP');
  if(spect){V.TW='exact';V.PLA='exact';if(usOn)V.US='exact';if(jpOn)V.JP='exact';return V;}
  if(h.def){V.TW='exact';V.PLA=intelOK()?'est':'none';const own=typeof allyHuman==='function'&&allyHuman();if(usOn)V.US=own?'exact':'est';if(jpOn)V.JP=own?'exact':'est';return V;}
  V.PLA='exact';V.TW='est';if(usOn)V.US='est';if(jpOn)V.JP='est';return V;
}
const ledErr=F=>{const h=S.ctrl&&S.ctrl.def==='human';return h?.15:F==='TW'?.2:.25;}; // ★估計誤差
function ledEstBar(n,v,m,F,k){ // 情報估計：只給剩餘比例的範圍（成），中心依回合有固定的偏差，不洩漏確切數字
  const r=m>0?v/m:0,w=ledErr(F),c=Math.max(0,Math.min(1,r+(HJ(F+k)-.5)*w)),lo=Math.max(0,Math.floor((c-w)*10)),hi=Math.min(10,Math.ceil((c+w)*10));
  return '<div class="ab est"><span class="abn">'+n+'</span><span class="abt"><i class="'+ammoLv((lo+hi)/20)+'" style="margin-left:'+lo*10+'%;width:'+(hi-lo)*10+'%"></i></span><span class="abv">'+(lo===hi?lo:lo+'～'+hi)+'<small> 成</small></span></div>';
}
// 兵力（2026-12-15）：彈藥之外，把「地圖上看不到的兵力」也列出來（戰機、艦艇、潛艦、登陸運力）；雙方都看得到確切數字時加一行對比
//  數字都是遊戲內部數量：戰機＝架數（陸基＋艦載）、艦艇＝護航艦隊／航艦／潛艦點數（1 點約 1 艘～2、3 艘，見 docs/data/pla.md）
function forceRows(F){
  const P=S.pools||{},A=S.air,R=[],add=(n,k,v)=>{const m=ledMax('F:'+F+':'+k,v);if(m>0)R.push([n,Math.round(v),Math.round(m)]);};
  if(!A)return R;
  if(F==='PLA'){add(TX('陸基戰機（架）'),'air',A.PLA);add(TX('艦載戰機（架）'),'cv',typeof cvFighters==='function'?cvFighters():0);
    add(TX('護航艦隊（點）'),'navy',P.plaNavy||0);add(TX('航艦'),'cv2',P.plaCV||0);add(TX('潛艦（點）'),'sub',P.plaSub||0);add(TX('登陸運力（點）'),'lift',P.plaLift||0);}
  else if(F==='TW'){add(TX('戰機（架）'),'air',A.TW);add(TX('海軍（點）'),'navy',P.rocNavy||0);add(TX('潛艦（點）'),'sub',P.rocSub||0);}
  return R;
}
const forceHTML=(F,V)=>{const R=forceRows(F);if(!R.length)return '';
  const cmp=V.PLA==='exact'&&V.TW==='exact'&&S.air?'<div class="adcap">'+TX('戰機 解放軍')+' <b>'+Math.round(S.air.PLA+(typeof cvFighters==='function'?cvFighters():0))+'</b> '+TX('架（陸基＋艦載）對 台灣')+' <b>'+Math.round(S.air.TW)+'</b> '+TX('架；美日另計。有效戰力還要看稀釋、預警機與飛彈。')+'</div>':'';
  return '<div class="eyebrow" style="margin-top:6px">'+TX('兵力（含地圖上沒有棋子的部分）')+'</div>'+cmp+'<div class="ammo">'+R.map(([n,v,m])=>ammoBar(n,v,m)).join('')+'</div>';};
function ledgerHTML(){
  const V=ledView(),Fs=Object.keys(LEDF).filter(F=>V[F]);if(!Fs.length)return '';
  let tab=S.ledTab;const sel=S.sel&&alive(S.sel)?S.sel:null,selF=sel?(sel.ally||(sel.side==='atk'?'PLA':'TW')):null;
  if(selF&&V[selF]&&S.ledSelId!==(sel&&sel.id)){tab=selF;S.ledSelId=sel.id;} // 點選某一軍的單位時自動切到那一頁
  if(!V[tab])tab=Fs.find(F=>V[F]==='exact')||Fs[0];S.ledTab=tab;
  const tabs='<div class="ledtabs">'+Fs.map(F=>'<button class="ghost'+(F===tab?' on':'')+'" data-led="'+F+'">'+TX(LEDF[F])+(V[F]==='est'?'<small class="pn">'+TX('估計')+'</small>':'')+'</button>').join('')+'</div>';
  let body;
  if(tab==='TW'&&V.TW==='exact')body=defLedgerBars();
  else if(V[tab]==='none')body='<div class="hint">'+TX('沒有可靠情報：美國沒有提供情報時，看不到對方的彈藥存量。')+'</div>';
  else{const rows=tab==='TW'?twLedRows():ledRows(tab);
    body=(rows.length?'<div class="ammo">'+rows.map(([n,v,m],i)=>V[tab]==='est'?ledEstBar(n,v,m,tab,'r'+i):ammoBar(n,Math.round(v),Math.round(m))).join('')+'</div>':'<div class="hint">'+TX('目前沒有在場的單位。')+'</div>')+
      (V[tab]==='est'?'<div class="adcap"><small>'+TX(S.ctrl&&S.ctrl.def==='human'?'美國情報估計：只知道大約還剩幾成，誤差約 ±15%（推估）':'偵察估計：只知道大約還剩幾成，誤差約 ±'+Math.round(ledErr(tab)*100)+'%（推估）')+'</small></div>':'');}
  setTimeout(()=>{document.querySelectorAll('#ledger [data-led]').forEach(b=>b.onclick=()=>{S.ledTab=b.dataset.led;S.ledSelId=S.sel&&S.sel.id;const lg=$('#ledger');if(lg)lg.innerHTML=ledgerHTML();});},0);
  return '<div class="eyebrow" style="margin-top:6px">'+TX('彈藥存量')+'</div>'+tabs+(V[tab]==='exact'?forceHTML(tab,V):'')+body;
}
// 國軍的估計版（攻方看）：同一組項目，換算成枚
function twLedRows(){const P=S.pools||{},R=[],row=(n,k,per)=>{const m=poolMax(k)*(per||1);if(m>0)R.push([n,(P[k]||0)*(per||1),m]);};
  row(TX('雄二（岸置、艦射）'),'rocAS',100);row(TX('雄三（岸置、艦射）'),'rocAS3',100);row(TX('魚叉岸防'),'rocHCD',100);row(TX('空射魚叉（F-16）'),'rocAAsh');row(TX('長程飛彈（雲峰、雄二E）'),'rocMsl',25);
  row(TX('陸軍戰術飛彈（ATACMS）'),'rocAtc');row(TX('海馬士火箭（枚）'),'rocGml',6);row(TX('雷霆2000 火箭（枚）'),'rocRkt',LED_RT);if(S.adI){const m=ledMax('TW:ad',Math.max(adTot(),S.adI0||0));if(m>0)R.push([TX('防空攔截彈（枚）'),adTot(),m]);}return R;}
function renderInfoSide(){
  const el=$('#info');
  if(FARSEL&&FARINFO[FARSEL]&&!S.sel){const f=FARINFO[FARSEL];
    el.innerHTML='<div class="eyebrow">外圍示意區 · '+FARWHO[f.w]+'</div><h2 style="color:var(--'+(f.w==='atk'?'atk':f.w==='us'?'us':'jp')+')">'+f.t+'</h2><div class="k">'+
        f.d+'<br>'+f.r+'</div><div class="k" style="margin-top:6px">這裡不是遊戲格，不能操作，只顯示各方火力的出發位置；距離為概略值，圖上位置為示意。</div>'+(matchMedia('(hover:none)').matches?'<button class="ghost" id="btnDetail" data-far="'+FARSEL+'">詳細資料</button>':'');
      return;
      }
  const hu=S.hoverId?S.units.find(x=>x.id===S.hoverId):null;
  let u=S.sel&&alive(S.sel)?S.sel:(S.hover&&S.baseSel!==S.hover?(hu&&K(hu.c,hu.r)===S.hover?hu:unitAt(S.hover)):null),fq=null; // 點基地標籤：顯示機場本身
  if(intelSide()&&(!u||!intelKnown(u))){const pk=S.hover&&S.baseSel!==S.hover?intelPickAt(S.hover,S.hoverId):{u:null};u=pk.u;fq=pk.fq||null;} // 真實情報模式：只顯示情報圖裡知道的
  const h=fq?TER[K(fq.c,fq.r)]:u?hexOf(u):(S.hover?TER[S.hover]:null);
  if(!h){el.innerHTML='<div class="k">點選地圖上的單位或地格查看資料。</div>';return;}
  let o='<div class="eyebrow">'+hname(h)+' · '+TERN[h.t]+(h.town?'（城鎮）':'')+(h.cliff?' · 斷崖':'')+(h.mud?' · 泥灘潮間帶':'')+(h.coastal&&tideRange(h)>=1.5?' · 潮差約 '+tideRange(h).toFixed(1)+' m'+(tideRange(h)>=TIDE_STRAND?'（兩棲艦卸載後退潮擱淺）':''):'')+(MINOR_PORTS[h.k]?' · 次要港口：'+MINOR_PORTS[h.k]+'（占領後補給 +2，不計入勝負條件）':'')+
      ((S.bh&&S.bh[h.k]&&S.turn-S.bh[h.k]>=1&&S.owner[h.k]==='atk')?' · 灘頭堡（補給 +2）':'')+(isLand(h)?' · '+SIDE[S.owner[h.k]]+'控制':'')+'</div>';
  if(fq)o+=intelCardHTML(fq);
  else if(u){
    const T=TYPES[u.type];
    o+='<h2 style="color:var(--'+u.side+')">'+T.n+'</h2>';
    o+='<div class="stats"><div><b>'+effAtk(u)+'</b><span>攻擊</span></div><div><b>'+effDef(u)+'</b><span>防禦</span></div><div><b>'+T.mv+'</b><span>移動</span></div><div><b>'+hpCell(u)[0]+'</b><span>'+hpCell(u)[1]+'</span></div></div>';
    if(hidCanToggle(u))o+='<div class="cvord"><button class="ghost" id="btnHide">'+(u.hid?'👁 展開（攻方下一個攻方階段起看得到）':'🫥 隱蔽（攻方打不到、也定位不到；本階段不能開火）')+'</button></div>';
  o+=ammoBarsHTML(u); // 彈藥長條（剩餘／滿載）
    const en=effNote(u);if(en.length)o+='<div class="hint effn">數值修正：'+en.join('、')+'</div>';
    const st=unitStatusList(u,h);
    o+='<div class="hint">'+st.join(' · ')+'</div>';
    o+=fleetPanelHTML(u);o+=hkPanelHTML(u);o+=subMisPanelHTML(u);o+=heloPanelHTML(u);if(u.type==='heli'&&heliB(u.hb))o+=heliPanelHTML(heliB(u.hb));if(h.t==='air'&&h.isl==='TW')o+=afPanelHTML(h.k);
    if(humanTurn()&&allyHuman()&&S.phase==='def'&&u.ally&&u.side==='def'){const ts=tomShooters(u);
      if(ts.length||(u.type==='csg'&&S.units.some(e=>e.grp===u.id&&e.mag&&e.mag.lam>0)))o+='<div class="cvord"><button class="ghost" id="btnTom"'+(ts.length?'':' disabled')+
          '>戰斧巡弋飛彈縱深打擊<small class="pn">（可發射 '+ts.length+' 艘、每次 '+LAM.per+' 枚）</small></button></div><div class="hint">按下後點地圖上的大陸基地，再選艘數確認（面板會顯示命中率與升級警告）。</div>';
      }
    {const cvg=isEsc(u)&&u.grp?S.units.find(x=>x.id===u.grp):null;
      if(cvg&&humanTurn()&&u.side===S.phase&&cvOwn(cvg)&&u.mag&&(u.mag.asm!==undefined||u.mag.mst!==undefined)){
        const et=escTargets(u),R=Math.round(escRange(u)*KM_HEX),why=u.shots<=0?'本階段已發射':!(u.mag.asm>0||u.mag.mst>0)?'對艦飛彈已用完':!et.length?R+' km 內沒有看得到的敵艦':'射程 '+R+' km 內目標 '+et.length;
        o+='<div class="cvord"><button class="ghost" id="btnEscFire"'+(et.length?'':' disabled')+'>對艦射擊<small class="pn">（只由這艘發射；'+why+'）</small></button></div>';
        setTimeout(()=>{const b=document.getElementById('btnEscFire');if(b)b.onclick=()=>{S.usPend=null;if(S.mode==='volley'&&S.volOnly===u.id){S.mode=null;tgtDone();render();return;}S.mode=null;S.volOnly=u.id;tgtToggle(cvg,'volley');};},0);}}
    if(u.type==='ssn'&&humanTurn()&&allyHuman()&&S.phase==='def'&&u.side==='def'){
      const mk=(w,id,lab,R,left)=>{const ts=ssnTargets(u,w),why=u.acted?'本階段已開火':left<=0?'已用完':!ts.length?R+' km 內沒有看得到的敵艦':'目標 '+ts.length+'、剩 '+left+' 枚';return '<button class="ghost" id="'+id+'"'+(ts.length?'':' disabled')+'>'+lab+'<small class="pn">（'+R+' km；'+why+'）</small></button>';};
      o+='<div class="cvord">'+mk('tp','btnSsnT','魚雷攻擊',60,u.tp)+mk('hm','btnSsnH','魚叉攻擊',120,u.hm)+'</div><div class="hint">按下後點橘圈的敵艦，再選枚數確認；每階段只能開火一次（魚雷、魚叉擇一）。</div>';
      setTimeout(()=>{[['btnSsnT','tp'],['btnSsnH','hm']].forEach(([id,w])=>{const b=document.getElementById(id);if(b)b.onclick=()=>{S.usPend=null;if(S.mode==='ssn'&&S.ssnW===w){S.mode=null;tgtDone();render();return;}S.mode=null;S.ssnW=w;tgtToggle(u,'ssn');};});},0);}
    if(destMan()&&destOK(u)){
      o+='<div class="cvord"><button class="ghost" id="btnDest">'+(S.mode==='dest'&&!S.destAll?'取消選目的地':'🧭 設定航行目的地')+'</button><button class="ghost" id="btnDestAll">'+(S.mode==='dest'&&S.destAll?'取消選目的地':'🧭 全部待命旅同往')+'</button>'+(u.dest!=null?'<button class="ghost" id="btnDestNo">取消航行</button>':'')+'</div>'+
        (u.dest!=null?'<div class="hint">航行中 → '+hname(TER[u.dest])+'（約還需 '+destEta(u)+' 回合）；每個階段自動前進，遇襲或進入登陸範圍會停下。</div>':'<div class="hint">按下後點遠處的海面或台灣海岸格，之後自動前進；不用每回合重點。</div>');}
    if(destMan()&&(u.qb||qbWait(u))){const nw=S.units.filter(x=>qbWait(x)&&!x.qb).length;
      o+='<div class="cvord"><button class="ghost" id="btnQb">'+(u.qb?'取消排隊':'⚓ 排隊上船')+'</button>'+(nw>(u.qb?0:1)?'<button class="ghost" id="btnQbAll">⚓ 全部等船的旅排隊<small class="pn">（'+nw+'）</small></button>':'')+'</div>'+
        '<div class="hint">'+(u.qb?'排隊中：每回合自動往最近的港口移動，有船就裝船，不會自動出航。':'按下後每回合自動往最近的港口移動，登陸艦或滾裝船一可用就裝船；裝好後點海面出航。')+'</div>';}
    if(humanTurn()&&S.phase==='atk'&&u.side==='atk'&&isEsc(u)&&lamManual()&&u.mag&&u.mag.lam>0){const ok=u.mag.lam>=LAM.per&&u.lamT!==S.turn;
      o+='<div class="cvord"><button class="ghost" id="btnLam"'+(ok?'':' disabled')+'>發射對地巡弋飛彈<small class="pn">（剩 '+u.mag.lam+' 枚、每次 '+LAM.per+' 枚'+(u.lamT===S.turn?'、本回合已發射':'')+'）</small></button></div><div class="hint">按下後點守方單位或台灣機場；出面板可選齊射艘數（一艘一'+pkU()+'）。</div>';}
    setTimeout(()=>{const bd1=document.getElementById('btnDest'),bd2=document.getElementById('btnDestAll'),bd3=document.getElementById('btnDestNo');
      const dm=all=>{S.sel=u;if(S.mode==='dest'&&!!S.destAll===all){S.mode=null;S.destAll=false;}else{S.mode='dest';S.destAll=all;S.atkPend=null;}render();};
      const q1=document.getElementById('btnQb'),q2=document.getElementById('btnQbAll');if(q1)q1.onclick=()=>{S.sel=u;qbSet([u],!u.qb);};if(q2)q2.onclick=()=>qbSet(S.units.filter(x=>qbWait(x)&&!x.qb),true);
      if(bd1)bd1.onclick=()=>dm(false);if(bd2)bd2.onclick=()=>dm(true);if(bd3)bd3.onclick=()=>{destCancel(u);render();};
      const bl2=document.getElementById('btnLam');if(bl2)bl2.onclick=()=>{S.sel=u;if(S.mode==='strike'&&S.lamOn){S.mode=null;S.lamOn=false;}else{S.mode='strike';S.lamOn=true;S.atkPend=null;}render();};const bt=document.getElementById('btnTom');if(bt)bt.onclick=()=>{S.sel=u;S.mode=S.mode==='tom'?null:'tom';render();};const bv=document.getElementById('btnVolley'),
        bc=document.getElementById('btnCvw'),bl=document.getElementById('btnCvwL');if(bl)bl.onclick=()=>tgtToggle(u,'cvwL');if(bv)bv.onclick=()=>tgtToggle(u,'volley');if(bc)bc.onclick=()=>tgtToggle(u,'cvw');},0);
    if(matchMedia('(hover:none)').matches)o+='<button class="ghost" id="btnDetail" data-id="'+u.id+'">詳細資料（照片、說明、規則）</button>';
  } else if(h.t==='air'&&h.isl==='TW'){const lv=afLevel(h.k);
    o+='<h2 style="color:var(--def)">'+(h.name||'機場')+'</h2>';
    /* 有標題，手機浮動資訊卡才會出現（才點得到出擊按鈕） */o+='<div class="hint">機場：'+(S.owner[h.k]==='atk'?'被攻方占領（守方無法起降）；現況：':'')+afTxt(h.k)+'。攻守雙方同一套規則：各方在自己的階段搶修，跑道每階段 1 條，塔台 2、航廈 4、油料庫 4、機庫 6 個階段（★推估）；塔台壞 ×0.7、油料庫壞 ×0.6、機庫壞 ×0.85 起降能力，航廈壞則無法空運補給。守方空軍只能從還能用的機場起飛；整體可用機場能量 '+Math.round(afShare()*100)+'%。</div>'+afPanelHTML(h.k);
  } else o+='<div class="hint">'+(terrDef(h)?'地形防禦 +'+terrDef(h)+'。':'')+(h.coastal&&!h.cliff&&!h.mud&&h.t!=='mtn'&&h.isl!=='CN'&&h.isl!=='JP'&&h.k!==TAIPEI?'可供登陸。':'')+
      (h.isl==='JP'?'日本領土（'+(h.name||'琉球群島')+'）。'+(FARINFO[h.name]?FARINFO[h.name].d+FARINFO[h.name].r:'')+'目前沒有日本地面部隊棋子，暫不開放登陸。':'')+'</div>';
  el.innerHTML=o;
}
// 判定提示：開局不急著說結論；判定回合快到（最後 2 個回合）或條件數有變化的那一兩回合，才顯示「若現在判定」
function verdictNote(n){
  if(S.vnSeen===undefined)S.vnSeen=n;
  if(n!==S.vnSeen){S.vnChg={t:S.turn,from:S.vnSeen,to:n};S.vnSeen=n;}
  const near=S.turn>=S.T-1,chg=!!(S.vnChg&&S.turn-S.vnChg.t<=1),vd='<b class="verdict '+verdict(n).s+'">'+verdict(n).t+'</b>';
  if(near)return '若現在判定：攻方 <b>'+n+'</b> / 3 → '+vd;
  if(chg)return '判定有變化：攻方達成 '+S.vnChg.from+' → <b>'+n+'</b> / 3，若現在判定 → '+vd;
  return '攻方目前達成 <b>'+n+'</b> / 3 項條件；第 '+S.T+' 回合結束時才判定。';
}
function renderVC(){
  const cs=conditions();const n=cs.filter(c=>c.atk).length;
  $('#vcs').innerHTML=cs.map((c,i)=>'<div class="vc"><span class="n">'+(i+1)+'</span><div><div class="t">'+c.title+'</div><div class="d">'+c.desc+'<br>'+c.now+'</div></div><span class="pill '+(c.atk?'atk':'def')+'">'+(c.atk?'攻方':'守方')+'</span></div>').join('')+
    '<div class="vc"><span class="n">★</span><div><div class="t">階段性目標：澎湖（不計入上面三項）</div><div class="d">攻方控制馬公並肅清澎湖守軍。效果：火力 +1、補給容量 +2、守方社會韌性 −1。取得澎湖不等於取得本島；沒達成本島條件就結算，標題為「有限戰果：奪取澎湖」。<br>'+(phLimited()?'已由攻方占領（第 '+S.stats.penghuT+' 回合）':S.stats.penghuT?'曾被攻方占領（第 '+S.stats.penghuT+' 回合），已被守方收復':'目前由守方控制')+'</div></div><span class="pill '+(phLimited()?'atk':'def')+'">'+(phLimited()?'攻方':'守方')+'</span></div>'+
    '<div class="dd" style="margin-top:8px">攻方控制本島領土 '+Math.round(twControl()*100)+'%（達 80% 立即判攻方勝利）；渡海船團全滅、登陸部隊耗盡則守方獲勝；灘頭補給線未建立時，島上部隊會逐回合損耗。</div>'+
    '<div class="proj">'+verdictNote(n)+'</div>';
  $('#miniGoal').innerHTML=verdictNote(n)+'（詳見「勝負」頁）';
}
function renderLog(){
  const rows=S.log.map(l=>[l,logText(l)]).filter(x=>x[1]!==null).map(([l,m])=>'<li><span class="tn">T'+l.t+(l.p==='atk'?'攻':'守')+'</span>'+m+'</li>');
  $('#log').innerHTML=(logHidden()?'<li class="hint">🌫 戰爭迷霧：沒偵察到的敵軍行動不會寫進戰報（戰後檢討報告會揭露）。</li>':'')+(rows.length?rows.join(''):'<li>尚無戰報。</li>');
}
function renderAll(){renderMap();renderStatus();renderCtrl();renderInfo();renderVC();renderNodes();renderLog();renderTheater();renderCost();}
// while recording a video simulation, a render call stores a frame instead of drawing
// 開局視角：第 1 回合輪到玩家時，畫面裡看得到的己方單位不到三分之一，就把地圖捲到己方單位最集中的地方（每一局、每一方只做一次）
const FOCUS_DONE=new WeakMap();
function focusOwnOnce(){
  if(!S||!S.started||S.over||S.sim||S.video||S.rec||S.turn!==1||!humanTurn())return;
  let done=FOCUS_DONE.get(S);
  if(!done){done={};FOCUS_DONE.set(S,done);}
  if(done[S.phase])return;
  if(typeof MISSION!=='undefined'&&MISSION&&MISSION.D.focusK){const k=MISSION.D.focusK();if(k){done[S.phase]=true;mapCenterK(k);}return;} // 關卡指定要對準的位置（例：美軍航艦）
  if(typeof v3On==='function'&&v3On()){done[S.phase]=true;v3FocusOwn();return;} // 3D：鏡頭平滑移過去（條件同下方 2D）
  const w=document.querySelector('.mapwrap');
  if(!w||document.body.classList.contains('mapfs')||w.scrollWidth<=w.clientWidth+2&&w.scrollHeight<=w.clientHeight+2)return;
  done[S.phase]=true;
  const pts=[];
  for(const u of S.units){
    if(u.side!==S.phase||u.hp<=0||typeof misTwLock==='function'&&misTwLock(u))continue; // 關卡由電腦指揮的國軍不算（例：中美航艦對決只對準美日盟軍）
    const p=center(u.c,u.r);
    pts.push([(MX0+p[0])/EVBW*w.scrollWidth,(MY0+p[1])/EVBH*w.scrollHeight]);
  }
  if(!pts.length)return;
  const inView=(p,l,t)=>p[0]>=l&&p[0]<=l+w.clientWidth&&p[1]>=t&&p[1]<=t+w.clientHeight;
  const seen=pts.filter(p=>inView(p,w.scrollLeft,w.scrollTop)).length;
  if(seen*3>=pts.length)return;
  let best=null,bn=-1;
  for(const c of pts){ // 以每個單位為中心試一次，取畫面內己方單位最多的位置
    const l=c[0]-w.clientWidth/2,t=c[1]-w.clientHeight/2,n=pts.filter(p=>inView(p,l,t)).length;
    if(n>bn){bn=n;best=[l,t];}
  }
  if(bn>seen){w.scrollLeft=best[0];w.scrollTop=best[1];}
}
// 新手引導：人類操作的前 2 回合，依目前動作顯示「下一步該做什麼」，可按 ✕ 永久關閉
// 登陸新手引導：玩家攻方在登陸過程的幾個狀態（有部隊在海上、選了船上的旅、上岸之後）；回傳 [標題,說明] 或 null
function landCoach(){
  if(!S||!S.started||S.phase!=='atk'||!S.ctrl||S.ctrl.atk!=='human')return null;
  const u=S.sel;
  if(u&&alive(u)&&u.side==='atk'&&u.ship&&!u.moved&&!u.acted){
    const sh=shipOf(u),ro=!!sh&&sh.type==='ro';for(const v of reach(u).values())if(v.kind==='land')return ['登陸：選地點','橘色格子＝可登陸，點一格就上岸（上岸後這個旅本回合不能再動）。地圖上的「★推薦」標籤是守軍少、離目標近的位置；工具列的「登陸提示」可以開關標籤。'];
    return ro?['登陸：滾裝船',(u.type==='arm'?'重型旅要在已控制的港口或浮動碼頭（已占領的灘頭，地圖上綠色虛線格＋⚓）卸載，現在還沒有。':'浪高超過 1.25 m 時，滾裝船不能放出兩棲裝甲車，只能在港口或浮動碼頭（地圖上綠色虛線格＋⚓）卸載。')+'詳細原因看資訊卡。']:['登陸：還沒靠岸','這個旅現在沒有可登陸的格子。綠色格子＝可航行的海面，往岸邊靠近，下回合再登陸；詳細原因看資訊卡。'];
  }
  if(!u&&S.units.some(x=>x.side==='atk'&&x.ship&&alive(x)&&!x.moved&&!x.acted))return ['登陸：你有部隊在海上','點選海上的船（或船上的旅），亮橘色的格子就是可登陸的位置，綠色是可航行的海面；「登陸提示」標籤會指出適合的地點。'];
  const fl=S.stats&&S.stats.firstLand;
  if(fl!=null&&S.turn<=fl+1)return ['登陸之後','灘頭已經有部隊：接著占領港口與城市（★勝負目標）、顧好補給（容量看狀態列）；滾裝船要等港口或浮動碼頭才能卸載重型旅。'];
  return null;
}
function coachUpdate(){
  let el=document.getElementById('coach');
  const off=(()=>{try{return localStorage.getItem('tsl-coach')==='off';}catch(e){return false;}})();
  const show=!off&&S&&S.started&&!S.over&&!S.sim&&!S.video&&!S.rec&&humanTurn()&&(S.turn<=2||landCoach()!==null);
  if(!show){if(el&&!el.hidden){el.hidden=true;locReq();}return;}
  const side=S.phase,col=side==='atk'?'紅色':'藍色',me=S.units.filter(u=>u.side===side),moved=me.some(u=>u.moved||u.acted);
  let step,txt;
  if(S.mode==='strike'){step='第 2 步：火力打擊';txt='點地圖上有橘圈的敵方目標來打擊；不想打了，再按一次「火力打擊」取消。';}
  else if(landCoach()){[step,txt]=landCoach();}
  else if(S.sel){step='第 2 步：下令';txt='點綠色格子＝移動；點橘圈的敵方單位＝攻擊。點空白處可取消選取。';}
  else if(!moved){step='第 1 步：選單位';txt='點一個'+col+'單位（例如沿岸的'+(side==='atk'?'兩棲旅，先讓它出航':'步兵旅')+'）。';}
  else{step='第 3 步：收尾';txt='還有單位想動就繼續；想打擊按「火力打擊」，不想一個個點就按「電腦代打」；做完按「結束階段」。';}
  if(!el){el=document.createElement('div');el.id='coach';el.className='coach';el.setAttribute('role','status');document.body.appendChild(el);}
  el.hidden=false;locReq();
  const key=step+txt;
    if(el.dataset.k!==key){el.dataset.k=key;
    el.innerHTML='<b>新手引導 · '+TX(step)+'</b>'+TX(txt)+'<button aria-label="'+TX('關閉引導')+'" title="'+TX('關閉引導（之後不再顯示）')+'">✕</button>';
    el.querySelector('button').onclick=()=>{try{localStorage.setItem('tsl-coach','off');
    }catch(e){}el.hidden=true;locReq();
    };
    }
}
