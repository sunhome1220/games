'use strict';
/* ---------- 攻守難易度滑桿（2026-12-07）----------
   9 檔：左＝守方好打（攻方勝率低）、右＝攻方好打。每一檔對應一組「年代＋美日參戰＋集結方式＋六個假設開關」，
   依 tools/diff_model.js（電腦對電腦模擬資料的迴歸模型）預測的攻方分差由低到高排列，只是相對難度，不標勝率（勝率樣本少、不準）。 */
const DIFF_KEYS=['optEra','optFx','optBuild','optWiLift','optWiShip','optWiWx','optWiSup','optWiDArms','optWiLocal','optWiAllies'];
const DIFF=[
  {n:"守方極易",c:{"optEra": "2032", "optFx": "full", "optBuild": "exercise", "optWiLift": "0", "optWiShip": "0", "optWiWx": "0", "optWiSup": "0", "optWiDArms": "1", "optWiLocal": "0", "optWiAllies": "1"}},
  {n:"守方很易",c:{"optEra": "2029", "optFx": "full", "optBuild": "exercise", "optWiLift": "0", "optWiShip": "0", "optWiWx": "0", "optWiSup": "0", "optWiDArms": "0", "optWiLocal": "0", "optWiAllies": "0"}},
  {n:"守方偏易",c:{"optEra": "2028", "optFx": "full", "optBuild": "exercise", "optWiLift": "1", "optWiShip": "0", "optWiWx": "0", "optWiSup": "0", "optWiDArms": "0", "optWiLocal": "0", "optWiAllies": "0"}},
  {n:"守方略易",c:{"optEra": "2028", "optFx": "none", "optBuild": "exercise", "optWiLift": "0", "optWiShip": "0", "optWiWx": "0", "optWiSup": "0", "optWiDArms": "0", "optWiLocal": "0", "optWiAllies": "0"}},
  {n:"守方稍易",c:{"optEra": "2028", "optFx": "interest", "optBuild": "exercise", "optWiLift": "1", "optWiShip": "1", "optWiWx": "0", "optWiSup": "0", "optWiDArms": "0", "optWiLocal": "0", "optWiAllies": "0"}},
  {n:"守方微優",c:{"optEra": "2026", "optFx": "none", "optBuild": "exercise", "optWiLift": "1", "optWiShip": "0", "optWiWx": "0", "optWiSup": "0", "optWiDArms": "0", "optWiLocal": "0", "optWiAllies": "0"}},
  {n:"接近均勢",c:{"optEra": "2026", "optFx": "none", "optBuild": "exercise", "optWiLift": "1", "optWiShip": "1", "optWiWx": "0", "optWiSup": "0", "optWiDArms": "0", "optWiLocal": "0", "optWiAllies": "0"}},
  {n:"勢均力敵",c:{"optEra": "2026", "optFx": "none", "optBuild": "exercise", "optWiLift": "1", "optWiShip": "1", "optWiWx": "1", "optWiSup": "0", "optWiDArms": "0", "optWiLocal": "0", "optWiAllies": "0"}},
  {n:"攻方好打",c:{"optEra": "2028", "optFx": "interest", "optBuild": "exercise", "optWiLift": "1", "optWiShip": "1", "optWiWx": "1", "optWiSup": "1", "optWiDArms": "0", "optWiLocal": "0", "optWiAllies": "0"}}
];
function diffCur(){ // 目前設定剛好符合哪一檔（-1＝自訂）
  const v=k=>{const e=document.getElementById(k);return e?e.value:'';};
  return DIFF.findIndex(d=>DIFF_KEYS.every(k=>v(k)===String(d.c[k])));
}
function diffApply(i){
  const d=DIFF[i];if(!d)return;WZ.diffLast=i;
  DIFF_KEYS.forEach(k=>{const e=document.getElementById(k);if(e)e.value=String(d.c[k]);});
}
function diffDesc(d){
  const on=k=>d.c[k]==='1'||d.c[k]===1,w=[];
  if(on('optWiLift'))w.push('海運運力無限');if(on('optWiShip'))w.push('加速造艦');if(on('optWiWx'))w.push('海象永遠適合登陸');if(on('optWiSup'))w.push('灘頭補給不限');
  if(on('optWiDArms'))w.push('守方追加武器');if(on('optWiLocal'))w.push('守方追加潛艦與在地戰力');if(on('optWiAllies'))w.push('美日提前介入');
  const fx={none:'美日不介入',interest:'美日依利益介入',intel:'美日依情報介入',full:'美日完整介入',dice:'美日擲骰介入'}[d.c.optFx]||d.c.optFx;
  const bd={open:'公開集結',exercise:'演習轉進攻',surprise:'突襲'}[d.c.optBuild]||d.c.optBuild;
  return d.c.optEra+' 年・'+fx+'・'+bd+(w.length?'・假設：'+w.join('、'):'');
}

const DIFF_DEF={optEra:'2026',optFx:'interest',optBuild:'exercise',optWiLift:'0',optWiShip:'0',optWiWx:'0',optWiSup:'0',optWiDArms:'0',optWiLocal:'0',optWiAllies:'0'}; // 遊戲預設值（沒手動調過就是這組）
const DIFF_LBL={optEra:'年代',optFx:'美日參戰',optBuild:'集結方式',optWiLift:'運力無限',optWiShip:'加速造艦',optWiWx:'海象永遠適合',optWiSup:'灘頭補給不限',optWiDArms:'守方追加武器',optWiLocal:'守方在地戰力',optWiAllies:'美日提前介入'};
const diffVal=(k,v)=>{v=String(v);if(k==='optEra')return v+' 年';if(k==='optFx')return ({none:'不介入',interest:'依利益',intel:'依情報',full:'完整介入',dice:'擲骰'})[v]||v;if(k==='optBuild')return ({open:'公開集結',exercise:'演習轉進攻',surprise:'突襲'})[v]||v;return v==='1'?'開':'關';};
const diffGet=k=>{const e=document.getElementById(k);return e?e.value:'';};
const diffTouched=()=>DIFF_KEYS.some(k=>diffGet(k)!==DIFF_DEF[k]); // 是否有任何一項偏離預設
function diffNearest(){ // 最接近目前設定的一檔與差異清單
  let best=0,bd=99,bl=[];DIFF.forEach((d,i)=>{const l=DIFF_KEYS.filter(k=>diffGet(k)!==String(d.c[k]));if(l.length<bd||(l.length===bd&&i===WZ.diffLast)){bd=l.length;best=i;bl=l;}});
  return {i:best,diff:bl.map(k=>diffLbl(k,best))};
}
const diffLbl=(k,i)=>DIFF_LBL[k]+' '+diffVal(k,diffGet(k))+'（該檔：'+diffVal(k,DIFF[i].c[k])+'）';
function diffHint(){ // 其他設定頁的提示：年代等選項目前由誰決定
  if(!DIFF.length)return '';const cur=diffCur();
  if(cur>=0)return '目前的年代、美日參戰、集結方式與假設開關是「難易度」第 '+(cur+1)+' 檔「'+DIFF[cur].n+'」設定的；在這裡改動任何一項，難易度會變成「自訂」。';
  if(diffTouched()&&WZ.diffLast!=null)return '年代等選項已偏離難易度第 '+(WZ.diffLast+1)+' 檔（現在是「自訂」）；回「難易度」頁再拉滑桿會覆蓋這裡的選擇。';
  return '';
}
function diffNote(){ // 作戰設定頁：滑桿
  if(!DIFF.length)return '';
  const cur=diffCur(),i=cur>=0?cur:(WZ.diffLast!=null?WZ.diffLast:Math.floor(DIFF.length/2)),d=DIFF[i];
  return '<div class="diffbox"><div class="wz-q">難易度（攻守）</div><div class="diffends"><span>守方好打</span><span>攻方好打</span></div>'+
    '<input type="range" id="diffRange" min="0" max="'+(DIFF.length-1)+'" step="1" value="'+i+'" aria-label="攻守難易度"'+(cur<0?' class="custom"':'')+'>'+
    '<div class="seg-desc" id="diffTxt">'+diffTxtHTML(i,cur<0)+'</div>'+
    '<div class="dd">放開滑桿才會套用：會同時設定年代、美日參戰、集結方式與假設開關（可在後面頁面再微調，微調後這裡顯示「自訂」）。各檔是依電腦對電腦的模擬資料排出來的相對難易，不是勝率保證；實際勝負還看你的打法與運氣。</div></div>';
}
function diffTxtHTML(i,custom){const d=DIFF[i];return (custom?'<b>自訂</b>（目前選項不屬於任何一檔'+(WZ.diffLast!=null?'；最近一次選的是「'+DIFF[WZ.diffLast].n+'」':'；拉動滑桿可套用一檔')+'）<br>'+(()=>{const n=diffNearest();return diffTouched()?'最接近第 '+(n.i+1)+' 檔「'+DIFF[n.i].n+'」，差在：'+(n.diff.join('、')||'無')+'。<br>':'';})()+'灰色滑桿位置的那一檔：':'<b>'+d.n+'</b>　')+(custom?d.n+'・':'')+diffDesc(d);}
$('#wzBody').addEventListener('input',e=>{if(e.target.id!=='diffRange')return;const t=$('#diffTxt');if(t)t.innerHTML=diffTxtHTML(+e.target.value,false);});
$('#wzBody').addEventListener('change',e=>{if(e.target.id!=='diffRange')return;const i=+e.target.value;if(diffCur()===-1&&diffTouched()&&!window.confirm('套用「'+DIFF[i].n+'」會覆蓋你已選的年代、美日參戰、集結方式與假設開關（目前和預設不同）。要繼續嗎？')){renderWizard();return;}
  diffApply(i);readSetup();saveSetup();renderWizard();render();});
