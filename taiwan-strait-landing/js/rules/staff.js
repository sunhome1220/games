'use strict';
/* ---------- 參謀團（PR 4-1a）：情報參謀——各區敵情判斷；規格 docs/intel-plan.md 第 5 節，說明 docs/data/intel.md ----------
   只讀視角方的情報圖（aiView：情報圖＋開戰前已知的編制），不改任何狀態、不用亂數，所以不影響戰局結果；經典模式情報完整、信心一律高。
   每則判斷含：判斷、依據、信心（高／中／低）、風險；每個階段最多 2 則。作戰參謀（方案試打）在 staffsim.js（PR 4-1b）。 */
const STAFF_ZN={north:'北部',central:'中部',south:'南部',penghu:'澎湖',sea:'海上',cn:'大陸'};
const STAFF_LAND=['north','central','south'];
const STAFF={conf:[.8,.5],main:.45,lead:1.5}; // ★信心：該區已辨識＋接觸占 ≥80% 高、≥50% 中；主方向：最大一區占 ≥45% 且是第二區的 1.5 倍以上
let STAFF_PTS=null,STAFF_OPEN=true,STAFF_C={k:'',h:''};
function staffPts(){ // 各區代表地點（第一次用到時算）
  if(!STAFF_PTS)STAFF_PTS={north:ZONES.north.concat([TAIPEI,SPOT.keelung]),central:ZONES.central,south:[SPOT.tainan,SPOT.kaohsiung],penghu:ZONES.penghu};
  return STAFF_PTS;
}
function staffZone(c,r){ // 參謀分區：台灣本島依最近的地點分北、中、南（只給參謀用，不影響電腦 AI 的 ZONES）
  const h=TER[K(c,r)];if(!h||h.t==='sea')return 'sea';
  if(h.isl==='CN')return 'cn';
  if(h.isl==='PH')return 'penghu';
  if(h.isl!=='TW')return null; // 金馬、琉球不計
  const P=staffPts();let b='north',bd=1e9;
  for(const z of STAFF_LAND)for(const k of P[z]){const t=TER[k];if(!t)continue;const d=hd(t,h);if(d<bd){bd=d;b=z;}}
  return b;
}
const staffCls=e=>isShip(e)?'ship':isMsl(e)?'msl':'land';
const staffConf=r=>r>=STAFF.conf[0]?'高':r>=STAFF.conf[1]?'中':'低';
function staffZones(side){ // 各區敵軍：已辨識、接觸、不明（過時紀錄＋編制估計），戰力（步）
  const Z={};
  for(const e of aiView(side)){
    if(e.side===side||!(e.intelQ||e.hp>0))continue;
    const z=staffZone(e.c,e.r);if(!z)continue;
    const o=Z[z]||(Z[z]={id:0,ct:0,st:0,est:0,hp:0,hpU:0,land:0,msl:0,ship:0});
    const q=e.intelQ||'id';
    if(q==='id'||q==='contact'){o[q==='id'?'id':'ct']++;o.hp+=e.hp;}
    else{o[q==='stale'?'st':'est']++;o.hpU+=e.hp;}
    o[staffCls(e)]++;
  }
  for(const z in Z){const o=Z[z],n=o.id+o.ct+o.st+o.est;o.conf=staffConf(n?(o.id+o.ct)/n:1);}
  return Z;
}
function staffMain(w){ // 依各區權重找主方向：回傳 {z,share} 或 null（分布平均）
  const zs=Object.keys(w).filter(z=>w[z]>0).sort((a,b)=>w[b]-w[a]);if(!zs.length)return null;
  const tot=zs.reduce((a,z)=>a+w[z],0),s1=w[zs[0]]/tot,s2=zs[1]?w[zs[1]]/tot:0;
  return s1>=STAFF.main&&s1>=s2*STAFF.lead?{z:zs[0],share:s1,tot}:{z:null,share:s1,tot,zs};
}
const staffPct=x=>Math.round(x*10)+' 成';
function staffNotes(side,Z){
  const out=[],unk=z=>(Z[z]?Z[z].st+Z[z].est:0);
  if(side==='atk'){ // 守方主防方向：本島三區的地面兵力（含不明的估計）
    const w={};for(const z of STAFF_LAND)w[z]=Z[z]?Z[z].hp+Z[z].hpU:0;
    const m=staffMain(w);
    if(m){
      const kn=STAFF_LAND.reduce((a,z)=>a+(Z[z]?Z[z].hp:0),0),r=m.tot?kn/m.tot:1,low=STAFF_LAND.filter(z=>w[z]>0).sort((a,b)=>w[a]-w[b])[0];
      const why='本島三區守方戰力（'+(plainT()?'以旅計':'步')+'，非單位數；單位數見下表）：'+STAFF_LAND.map(z=>STAFF_ZN[z]+' '+(plainT()?'約 '+fmt1(w[z]/3)+' 個旅':Math.round(w[z])+' 步')+'（'+(Z[z]?Z[z].id:0)+' 已辨識、'+(Z[z]?Z[z].ct:0)+' 接觸、'+unk(z)+' 不明）').join('、')+'；其中 '+Math.round(r*100)+'% 來自已辨識或接觸，其餘是過時紀錄與開戰前駐地估計';
      out.push(m.z?{t:'守方主防方向：'+STAFF_ZN[m.z]+'（約 '+staffPct(m.share)+'本島地面兵力）'+(low&&low!==m.z?'；'+STAFF_ZN[low]+'最薄弱':''),why,conf:staffConf(r),
        risk:'不明的單位若已調動，比例會改變'+(low&&unk(low)?'；'+STAFF_ZN[low]+'有 '+unk(low)+' 個單位位置不明':'')}:
        {t:'守方兵力平均分布在北、中、南部，看不出主防方向',why,conf:staffConf(r),risk:'守方可能保留機動預備隊，等我方登陸後才集中'});
    }
  }else{ // 攻方可能的主攻方向：已登陸的攻方部隊所在區＋看到的海上船團（不含編制估計）各歸到最近的一區；還沒出海就看大陸集結區
    const w={north:0,central:0,south:0,penghu:0},P=staffPts();let n=0,nk=0,nl=0;
    for(const e of aiView(side)){
      if(e.side===side||e.intelQ==='est'||!(e.intelQ||e.hp>0))continue;
      const z=staffZone(e.c,e.r);if(z!=='sea'&&!(z in w))continue;
      if(!e.intelQ&&e.ship)continue;
      n++;if(e.intelQ!=='stale')nk++;
      if(z!=='sea'){w[z]++;nl++;continue;}
      let b=null,bd=1e9;for(const q in w)for(const k of P[q]){const d=hd(TER[k],TER[K(e.c,e.r)]);if(d<bd){bd=d;b=q;}}
      w[b]++;
    }
    if(n){
      const m=staffMain(w),r=n?nk/n:1,cf=staffConf(r)==='高'&&n>=3?'高':n>=3?staffConf(r):'低';
      out.push(m.z?{t:'攻方可能的主攻方向：'+STAFF_ZN[m.z],why:'看到 '+n+' 個攻方船團、艦艇或部隊（已登陸 '+nl+'、現行 '+nk+'、過時 '+(n-nk)+'），約 '+staffPct(m.share)+'在'+STAFF_ZN[m.z]+'附近',conf:cf,
        risk:'船團可能轉向或佯動；看不到的船團（偵測不到）不在估算內'}:
        {t:'攻方船團分散，看不出主攻方向',why:'看到 '+n+' 個攻方船團、艦艇或部隊，在'+m.zs.slice(0,2).map(z=>STAFF_ZN[z]).join('、')+'附近的數量相近',conf:'低',risk:'分兵或佯動牽制'});
    }else{
      const c=Z.cn;out.push({t:'攻方船團尚未出海（或沒偵測到），主攻方向還無法判斷',why:c?'大陸沿岸看到 '+(c.id+c.ct)+' 個集結單位，另有 '+(c.st+c.est)+' 個依開戰前資料估計':'大陸沿岸沒有偵察到集結單位',conf:'低',
        risk:'船團出海後才看得出方向；北部、中部都有可能'});
    }
  }
  const lz=Object.keys(Z).filter(z=>z!=='cn'&&unk(z)>0&&Z[z].conf!=='高').sort((a,b)=>unk(b)-unk(a))[0]; // 情報缺口：信心最低、不明單位最多的一區
  if(lz)out.push({t:STAFF_ZN[lz]+'有 '+unk(lz)+' 個敵方單位位置不明',why:'過時紀錄 '+Z[lz].st+' 個（停在最後看到的位置）、開戰前駐地估計 '+Z[lz].est+' 個',conf:Z[lz].conf,
    risk:'實際可能已調動或已被消耗；要確認需靠接觸或偵察'});
  return out.slice(0,2);
}
function staffReport(side){const Z=staffZones(side);return {Z,notes:staffNotes(side,Z)};}
const staffOn=()=>!!S&&S.started&&!S.over&&!S.video&&!S.sim&&humanTurn()&&$('#optStaff').value!=='0';
function staffHTML(side){
  const k=side+S.turn+S.phase+'|'+(S.intel&&S.intel.v||0)+'|'+S.hits.length+'|'+S.units.length+'|'+STAFF_OPEN+'|'+S.intelMode+'|'+STAFFOP.st+STAFFOP.ver;
  if(STAFF_C.k===k)return STAFF_C.h;
  const R=staffReport(side),zs=Object.keys(STAFF_ZN).filter(z=>R.Z[z]),fog=fogOn();
  const row=z=>{const o=R.Z[z];return '<tr><td>'+STAFF_ZN[z]+'</td><td>'+o.id+'</td><td>'+o.ct+'</td><td>'+(o.st+o.est?o.st+o.est:'—')+'</td><td class="sc'+o.conf+'">'+o.conf+'</td></tr>';};
  const h='<details class="staff"'+(STAFF_OPEN?' open':'')+'><summary>🎖 參謀團'+(fog?'':'<small class="pn">（完全情報）</small>')+'</summary>'+staffOpsHTML()+'<div class="stw"><b>🔎 情報參謀</b></div>'+
    R.notes.map(n=>'<div class="stn"><div><b>'+n.t+'</b> <span class="sc'+n.conf+'">信心 '+n.conf+'</span></div><div class="stw">依據：'+n.why+'</div><div class="stw">風險：'+n.risk+'</div></div>').join('')+
    (zs.length?'<table class="stz"><tr><th>敵情</th><th>已辨識</th><th>接觸</th><th>不明</th><th>信心</th></tr>'+zs.map(row).join('')+'</table>':'')+
    '<div class="stw">只用己方情報；可能判斷錯，僅供參考。</div></details>';
  STAFF_C={k,h};return h;
}
function staffRender(){
  const el=$('#staff');if(!el)return;const on=staffOn();el.hidden=!on;if(!on){el.innerHTML='';return;}
  el.innerHTML=staffHTML(S.phase);
  const d=el.querySelector('details');if(d)d.ontoggle=()=>{STAFF_OPEN=d.open;};
}
if(/[?&]debug=1/.test(location.search))window.__staff=side=>staffReport(side||S.phase);
