'use strict';
/* ---------- 攻守難易度滑桿（2026-12-07）----------
   9 檔：左＝守方好打（攻方勝率低）、右＝攻方好打。每一檔對應一組「年代＋美日參戰＋集結方式＋六個假設開關」，
   由電腦對電腦模擬（每檔多場）排序挑出；wr＝模擬的攻方勝率（AI 對 AI，場數少、有誤差，僅供參考）。 */
const DIFF_KEYS=['optEra','optFx','optBuild','optWiLift','optWiShip','optWiWx','optWiDArms','optWiLocal','optWiAllies'];
const DIFF=[/*DIFF_TABLE*/];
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
  if(on('optWiLift'))w.push('海運運力無限');if(on('optWiShip'))w.push('加速造艦');if(on('optWiWx'))w.push('海象永遠適合登陸');
  if(on('optWiDArms'))w.push('守方追加武器');if(on('optWiLocal'))w.push('守方追加潛艦與在地戰力');if(on('optWiAllies'))w.push('美日提前介入');
  const fx={none:'美日不介入',interest:'美日依利益介入',intel:'美日依情報介入',full:'美日完整介入',dice:'美日擲骰介入'}[d.c.optFx]||d.c.optFx;
  const bd={open:'公開集結',exercise:'演習轉進攻',surprise:'突襲'}[d.c.optBuild]||d.c.optBuild;
  return d.c.optEra+' 年・'+fx+'・'+bd+(w.length?'・假設：'+w.join('、'):'');
}
function diffNote(){ // 作戰設定頁：滑桿
  if(!DIFF.length)return '';
  const cur=diffCur(),i=cur>=0?cur:(WZ.diffLast!=null?WZ.diffLast:Math.floor(DIFF.length/2)),d=DIFF[i];
  return '<div class="diffbox"><div class="wz-q">難易度（攻守）</div><div class="diffends"><span>守方好打</span><span>勢均力敵</span><span>攻方好打</span></div>'+
    '<input type="range" id="diffRange" min="0" max="'+(DIFF.length-1)+'" step="1" value="'+i+'" aria-label="攻守難易度"'+(cur<0?' class="custom"':'')+'>'+
    '<div class="seg-desc" id="diffTxt">'+diffTxtHTML(i,cur<0)+'</div>'+
    '<div class="dd">放開滑桿才會套用：會同時設定年代、美日參戰、集結方式與假設開關（可在後面頁面再微調，微調後這裡顯示「自訂」）。勝率是電腦對電腦模擬出來的攻方勝率（場數有限、有誤差），真人玩的結果會不同。</div></div>';
}
function diffTxtHTML(i,custom){const d=DIFF[i];return (custom?'<b>自訂</b>（目前選項不屬於任何一檔；最近一次選的是「'+d.n+'」）':'<b>'+d.n+'</b>')+'　模擬攻方勝率約 '+d.wr+'%<br>'+diffDesc(d);}
$('#wzBody').addEventListener('input',e=>{if(e.target.id!=='diffRange')return;const t=$('#diffTxt');if(t)t.innerHTML=diffTxtHTML(+e.target.value,false);});
$('#wzBody').addEventListener('change',e=>{if(e.target.id!=='diffRange')return;diffApply(+e.target.value);readSetup();saveSetup();renderWizard();render();});
