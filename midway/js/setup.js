'use strict';
/* ---------- 開戰前配置：陣營 → 航艦 → 護衛艦 → 艦載機與武器 → 戰術 → 開戰 ---------- */
const MWS={dist:MW_DIST0,step:0,side:'J',cv:null,esc:{},air:{},wpn:{},doct:null};
const MWS_STEPS=['陣營','航艦','護衛艦','艦載機','戰術'];
const MWS_DOCT_HELP={
  scouts:'派得越多越早發現敵人；美方的偵察機由無畏式兼任，會減少攻擊兵力（日方用巡洋艦、戰艦的水上偵察機）。',
  escort:'戰鬥機護航攻擊隊的比例，其餘留在艦隊上空掩護。',
  timing:'立刻出擊：快，但各機種分頭到達；集結：一起到達、較強，但多花時間。',
  waves:'分兩波：先出一半，約 1 小時後第二波；一次全力：打完要等回收、重新掛彈。',
  form:'密集：整個艦隊的防空集中保護航艦；分散：防空較弱，但敵機命中率稍低。',
  after:'派出攻擊隊之後，艦隊往哪裡走。',
  target:'攻擊隊找到敵艦隊時優先打哪艘。',
};
const mwsCap=k=>Object.values(MW_CV[k].air).reduce((a,b)=>a+b,0);
const mwsCost=()=>Object.entries(MWS.esc).reduce((a,[k,n])=>a+MW_ESC[k].cost*n,0);
const mwsEscN=()=>Object.values(MWS.esc).reduce((a,b)=>a+b,0);
const mwsAirN=()=>Object.values(MWS.air).reduce((a,b)=>a+b,0);

function mwsSide(sd){
  MWS.side=sd;const p=MW_PRESETS[sd][0];
  mwsCV(p.cv);MWS.esc={};for(const k of p.esc)MWS.esc[k]=(MWS.esc[k]||0)+1;
  MWS.doct=Object.assign({},p.doct);
}
function mwsCV(k){
  MWS.cv=k;MWS.air=Object.assign({},MW_CV[k].air);MWS.wpn={};
  for(const t of Object.keys(MWS.air)){const w=MW_PLANES[t].wpn;if(w)MWS.wpn[t]=w[0];}
}
function mwsCfg(){return {cv:MWS.cv,esc:Object.entries(MWS.esc).flatMap(([k,n])=>Array(n).fill(k)),air:Object.assign({},MWS.air),wpn:Object.assign({},MWS.wpn),doct:Object.assign({},MWS.doct)};}

function mwsBar(v,max,col){return '<span class="sbar"><i style="width:'+Math.round(Math.min(1,v/max)*100)+'%;background:'+col+'"></i></span>';}
function mwsRender(){
  const el=document.getElementById('setup'),s=MWS.step,sd=MWS.side;
  let h='<div class="steps">'+MWS_STEPS.map((n,i)=>'<span class="'+(i===s?'on':i<s?'done':'')+'">'+(i+1)+'. '+n+'</span>').join('')+'</div><div class="sbody">';
  if(s===0){
    h+='<h2>選擇陣營</h2><p class="hint">雙方各 1 艘航艦加護衛艦，同樣的點數預算。你配置好艦隊與戰術後，由艦隊指揮官依你的戰術自動作戰；對手由電腦從幾套方案中挑一套，開戰前看不到。</p>';
    h+='<p class="hint">不過雙方能力不對稱（雷達、損管、機種），和 1942 年的史實一樣美方比較佔優勢。</p>';
    for(const k of ['J','U'])h+='<button class="card'+(sd===k?' on':'')+'" data-side="'+k+'"><b>'+MW_SIDES[k].name+' <span class="diff '+k+'">'+MW_SIDES[k].diff+'</span></b><small class="dn">'+MW_SIDES[k].diffNote+'</small><small>'+(k==='J'?'零戰強、魚雷好；飛機較少、損管較差、只靠目視警戒':'雷達提早預警、防空與損管較好、飛機多；魚雷機性能差')+'</small></button>';
  }else if(s===1){
    h+='<h2>選擇航艦</h2>';
    for(const [k,c] of Object.entries(MW_CV)){if(c.side!==sd)continue;
      h+='<button class="card'+(MWS.cv===k?' on':'')+'" data-cv="'+k+'"><b>'+c.name+(c.hull?' <small>'+c.hull+'</small>':'')+'</b><small>搭載 '+mwsCap(k)+' 架　耐久 '+c.hp+'　航速 '+c.kn+' 節　艦島在'+c.island+'舷<br>全長 '+c.L+' m、艦寬 '+c.B+' m</small></button>';}
  }else if(s===2){
    const cost=mwsCost();
    h+='<h2>護衛艦</h2><p class="hint">預算 <b class="'+(cost>MW_BUDGET?'bad':'')+'">'+cost+'／'+MW_BUDGET+'</b> 點，最多 '+MW_MAXESC+' 艘（目前 '+mwsEscN()+' 艘）。</p>';
    for(const [k,e] of Object.entries(MW_ESC)){if(e.side!==sd)continue;const n=MWS.esc[k]||0;
      h+='<div class="row"><div class="rl"><b>'+e.name+'</b> <small>'+e.cost+' 點</small><br><small>'+e.names.slice(0,4).join('、')+(e.names.length>4?'…':'')+'</small>'
        +'<div class="stats"><span>防空</span>'+mwsBar(e.aa,7,'#5bb0ff')+'<span>火砲</span>'+mwsBar(e.gun,10,'#ff9a5b')+'<span>魚雷</span>'+mwsBar(e.torp,4,'#c58bff')+'<span>偵察</span>'+mwsBar(e.scout,5,'#7fd67f')+'</div></div>'
        +'<div class="cnt"><button data-esc="'+k+'" data-d="-1">−</button><b>'+n+'</b><button data-esc="'+k+'" data-d="1">＋</button></div></div>';}
  }else if(s===3){
    const cap=mwsCap(MWS.cv),n=mwsAirN();
    h+='<h2>艦載機與武器</h2><p class="hint">'+MW_CV[MWS.cv].name+' 最多搭載 <b>'+cap+'</b> 架（目前 <b class="'+(n>cap?'bad':'')+'">'+n+'</b> 架）。</p>';
    const all=Object.entries(MW_PLANES).filter(([k,p])=>p.side===sd&&!p.float&&(k!=='D4Y1C'||MWS.cv==='soryu'));
    for(const [k,p] of all){const v=MWS.air[k]||0,role={F:'戰鬥機',D:'俯衝轟炸機',T:'魚雷／水平轟炸機',S:'偵察機'}[p.role];
      h+='<div class="row"><div class="rl"><b>'+p.name+'</b><br><small>'+role+'　作戰半徑約 '+p.rad+' km</small>';
      if(p.wpn&&p.wpn.length>1)h+='<div class="wp">'+p.wpn.map(w=>'<button class="chip'+(MWS.wpn[k]===w?' on':'')+'" data-wpn="'+k+'" data-w="'+w+'">'+MW_WPN[w].name+'</button>').join('')+'</div>';
      else if(p.wpn)h+='<div class="wp"><small>掛載：'+MW_WPN[p.wpn[0]].name+'</small></div>';
      h+='</div><div class="cnt"><button data-air="'+k+'" data-d="-3">−</button><b>'+v+'</b><button data-air="'+k+'" data-d="3">＋</button></div></div>';}
    h+='<p class="hint">武器：魚雷命中率較低但讓敵艦進水降速；俯衝轟炸命中率高、會破壞飛行甲板；重炸彈威力大、作戰半徑較短。</p>';
  }else if(s===4){
    h+='<h2>戰術</h2>';
    for(const [k,d] of Object.entries(MW_DOCT)){
      const opts=Array.isArray(d.opts)?d.opts.map(v=>[v,k==='escort'?Math.round(v*100)+'%':v+' 架']):Object.entries(d.opts);
      h+='<div class="drow"><b>'+d.name+'</b><div class="wp">'+opts.map(([v,t])=>'<button class="chip'+(String(MWS.doct[k])===String(v)?' on':'')+'" data-doct="'+k+'" data-v="'+v+'">'+t+'</button>').join('')+'</div><small>'+MWS_DOCT_HELP[k]+'</small></div>';
    }
    h+='<div class="drow"><b>開局距離</b><div class="wp">'+Object.entries(MW_DIST).map(([v,t])=>'<button class="chip'+(MWS.dist===+v?' on':'')+'" data-dist="'+v+'">'+t+'</button>').join('')+'</div><small>雙方艦隊一開始相距多遠（兩邊相同）。越近越快開打；越遠越要靠偵察找人，也越可能整天找不到。</small></div>';
    h+='<label class="seed">戰局種子（同一個數字會重現同一場）<input id="seed" inputmode="numeric" value="'+(MWS.seed||'')+'"></label>';
  }
  const err=mwsErr();
  h+='</div><div class="nav"><button id="sPrev"'+(s?'':' disabled')+'>上一步</button><span class="err">'+(err||'')+'</span><button id="sNext" class="go"'+(err?' disabled':'')+'>'+(s===MWS_STEPS.length-1?'開戰':'下一步')+'</button></div>';
  el.innerHTML=h;
}
function mwsErr(){
  if(MWS.step===2&&mwsCost()>MW_BUDGET)return '超過預算';
  if(MWS.step===3&&mwsAirN()>mwsCap(MWS.cv))return '超過搭載量';
  if(MWS.step===3&&!Object.entries(MWS.air).some(([k,n])=>n>0&&'DT'.includes(MW_PLANES[k].role)))return '至少要有攻擊機';
  return '';
}
function mwsClick(e){
  const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
  if(d.side){mwsSide(d.side);}
  else if(d.cv){mwsCV(d.cv);}
  else if(d.esc){const k=d.esc,n=(MWS.esc[k]||0)+(+d.d),E=MW_ESC[k];
    if(n>=0&&n<=E.names.length&&(+d.d<0||mwsEscN()<MW_MAXESC))MWS.esc[k]=n;}
  else if(d.air){const k=d.air,v=Math.max(0,(MWS.air[k]||0)+(+d.d)),cap=mwsCap(MWS.cv);
    MWS.air[k]=Math.min(v,(MWS.air[k]||0)+Math.max(0,cap-mwsAirN()));if(k==='D4Y1C')MWS.air[k]=Math.min(2,MWS.air[k]);}
  else if(d.wpn){MWS.wpn[d.wpn]=d.w;}
  else if(d.dist){MWS.dist=+d.dist;try{localStorage.setItem('mw-dist',d.dist);}catch(e){}}
  else if(d.doct){const v=d.v;MWS.doct[d.doct]=isNaN(+v)?v:+v;}
  else if(b.id==='sPrev'){MWS.step--;}
  else if(b.id==='sNext'){
    if(MWS.step===MWS_STEPS.length-1){const si=document.getElementById('seed');MWS.seed=+si.value||0;mwmStartPlayer(mwsCfg(),MWS.side,MWS.seed);return;}
    MWS.step++;
  }else return;
  mwsRender();
}
function mwsInit(){
  try{const v=+localStorage.getItem('mw-dist');if(MW_DIST[v])MWS.dist=v;}catch(e){}
  mwsSide('J');
  const el=document.getElementById('setup');el.addEventListener('click',mwsClick);
  el.addEventListener('input',e=>{if(e.target.id==='seed')MWS.seed=+e.target.value||0;});
  mwsRender();
}
