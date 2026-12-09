'use strict';
/* ---------- 戰後報告：結果、勝負關鍵、損失、完整戰況 ---------- */
function mwrDur(m){m=Math.round(m);return (m>=60?Math.floor(m/60)+' 小時 ':'')+(m%60?m%60+' 分':'');}
function mwrKeys(S,me){
  const out=[],nm=sd=>me?(sd===me?'我方':'敵方'):MW_SIDES[sd].name+'方';
  const first={};for(const l of S.log)if(l.kind==='spot'&&l.side&&first[l.side]==null&&/航艦/.test(l.msg)&&!/沒有看到/.test(l.msg))first[l.side]=l.t;
  const [a,b]=['J','U'];
  if(first[a]!=null||first[b]!=null){
    const w=first[b]==null||(first[a]!=null&&first[a]<first[b])?a:b,o=mwFoe(w);
    out.push(nm(w)+' '+mwHHMM(first[w])+' 先確認敵方航艦位置'+(first[o]!=null?'，比對方早 '+mwrDur(first[o]-first[w])+'。':'；對方始終沒有確認我方航艦。'));
  }else out.push('雙方整天都沒有確認對方航艦的位置。');
  const strikes={J:0,U:0};for(const l of S.log)if(l.kind==='atk')strikes[l.side]++;
  for(const sd of [a,b]){
    const fires=S.log.filter(l=>l.kind==='fire'&&l.side===sd);
    if(fires.length)out.push(nm(sd)+'航艦中彈時，甲板與機庫裡有加滿油、掛好彈的飛機，引發大火（'+fires.map(f=>mwHHMM(f.t)).join('、')+'）——這是中途島海戰日方四艘航艦沉沒的主因。');
    const miss=S.log.filter(l=>l.kind==='miss'&&l.side===sd).length;
    if(miss)out.push(nm(sd)+'有 '+miss+' 支攻擊隊找不到敵艦、空手返航。');
    const ditch=S.log.filter(l=>l.kind==='ditch'&&l.side===sd&&/母艦/.test(l.msg)).length;
    if(ditch)out.push(nm(sd)+'有 '+ditch+' 批飛機返航時母艦已無法降落，只能迫降海面。');
  }
  if(S.surfLog)out.push('雙方艦隊一度接近到目視距離，爆發水面交戰。');
  if(S.byScore)out.push('天黑時雙方航艦都還能作戰，依戰果計分判定。');
  return out;
}
function mwrLoss(S){
  let h='<table class="loss"><tr><th></th><th>日方</th><th>美方</th></tr>';
  const shipRow=sd=>S.sides[sd].ships.filter(s=>s.sunk).map(s=>s.name).join('、')||'—';
  const cvRow=sd=>{const s=S.sides[sd],c=mwCV(s);return c.name+'：'+(c.sunk?'沉沒':s.out?s.outWhy:c.dmg>0?'受損（'+Math.round(Math.min(1,c.dmg/c.hp)*100)+'%）':'無損');};
  h+='<tr><td>航艦</td><td>'+cvRow('J')+'</td><td>'+cvRow('U')+'</td></tr>';
  h+='<tr><td>沉沒艦艇</td><td>'+shipRow('J')+'</td><td>'+shipRow('U')+'</td></tr>';
  const pl=sd=>Object.entries(S.sides[sd].lost).filter(([,n])=>n>0).map(([k,n])=>MW_PLANES[k].short+' '+n).join('、')||'—';
  const tot=sd=>Object.values(S.sides[sd].lost).reduce((a,b)=>a+b,0);
  h+='<tr><td>損失飛機</td><td>'+pl('J')+'（共 '+tot('J')+'）</td><td>'+pl('U')+'（共 '+tot('U')+'）</td></tr>';
  h+='<tr><td>得分</td><td>'+S.score.J+'</td><td>'+S.score.U+'</td></tr></table>';
  return h;
}
function mwrCards(S,me){   // 重大決策與史實對照
  const L=(S.pickLog||[]).filter(p=>!me||p.side===me);if(!L.length)return '';
  let h='<h3>重大決策'+(me?'':'（雙方）')+'</h3><table class="loss">';
  for(const p of L){const C=MW_CARDS[p.card],hp=typeof C.histPick==='object'?C.histPick[p.side]:C.histPick;
    h+='<tr><td>'+mwHHMM(p.t)+(me?'':' '+MW_SIDES[p.side].flag)+'</td><td><b>'+C.title.split('：')[0]+'</b><br>'+(me?'你的選擇':'選擇')+'：'+C.opts[p.opt].name+(C.side&&C.side!==p.side?'':hp&&C.opts[hp]?'<br><small>史實：'+C.opts[hp].name+(hp===p.opt?'（與史實相同）':'')+'</small>':'')+'</td></tr>';}
  return h+'</table>';
}
function mwrHTML(S,me){
  const w=S.winner;
  const title=w==='draw'?'平手':me?(w===me?'勝利':'敗北'):MW_SIDES[w].name+'獲勝';
  let h='<h1 class="'+(me?(w===me?'win':w==='draw'?'':'lose'):'')+'">'+title+'</h1>';
  h+='<p>'+(me?'你指揮'+MW_SIDES[me].name+'（'+mwCV(S.sides[me]).name+'）。':'')+'結束時間 '+mwHHMM(S.t)+(S.byScore?'，依戰果計分':'')+'。</p>';
  h+='<h3>勝負關鍵</h3><ul>'+mwrKeys(S,me).map(x=>'<li>'+x+'</li>').join('')+'</ul>';
  if(me){const foe=S.sides[mwFoe(me)];h+='<p class="hint">對手方案：'+MW_CV[foe.cfg.cv].name+'｜'+(foe.cfg.name||'')+'</p>';}
  h+='<h3>損失</h3>'+mwrLoss(S);
  h+=mwrCards(S,me);
  h+='<details><summary>完整戰況（含雙方）</summary><div class="full">'+S.log.map(l=>'<div class="ll '+(l.side||'n')+' '+(l.kind||'')+'"><b>'+mwHHMM(l.t)+'</b> '+(l.side?'<i>'+MW_SIDES[l.side].flag+'</i>':'')+l.msg+'</div>').join('')+'</div></details>';
  return h;
}
