'use strict';
/* ---------- 航行目的地（人類攻方）：點一次遠處的海面或灘頭，旅（連同運輸船）之後每個攻方階段自動往目的地前進 ----------
   u.dest＝目的地格 key；u.dhp＝設定／上次前進時的戰力（旅＋船），變少＝遭到攻擊，自動停下由玩家決定。
   每個攻方階段開始（atkPhaseStart）呼叫 destRun()：用當回合的移動力走到離目的地最近的海面；
   目的地是灘頭且已在登陸範圍內：停下、選取該旅、目的地亮起，由玩家按一下登陸（強攻登陸等判定不變）。 */
const destOK=u=>!!u&&u.side==='atk'&&isBde(u)&&alive(u)&&!u.dropped&&(!!u.ship||(isLand(hexOf(u))&&hexOf(u).isl==='CN'));
const destMan=()=>humanTurn()&&S.phase==='atk'&&S.ctrl.atk==='human'&&!S.sim&&!S.video;
function destValid(k){const h=TER[k];if(!h)return false;if(h.t==='sea')return true;return isLand(h)&&(h.isl==='TW'||h.isl==='PH')&&h.coastal&&!h.cliff&&!h.mud&&h.t!=='mtn';}
const destHp=u=>u.hp+(shipOf(u)?shipOf(u).hp:0);
const destEta=u=>{const T=TER[u.dest];if(!T)return 0;return Math.max(1,Math.ceil(hd(hexOf(u),T)/Math.max(1,seaMove(u))));};
function destStep(u){ // → 'land'|'arrive'|'moved'|'wait'|'stuck'|'hit'|null
  if(u.dest==null)return null;const T=TER[u.dest];
  if(!T||!alive(u)){u.dest=null;return null;}
  if(u.dhp!=null&&destHp(u)<u.dhp){u.dest=null;return 'hit';}
  if(u.moved||u.acted)return null;
  const rc=reach(u),r=rc.get(u.dest);
  if(r&&r.kind==='land'){u.dest=null;S.sel=u;return 'land';}
  if(r&&r.kind==='sail'){doMove(u,T.k,'sail');u.dest=null;u.dhp=destHp(u);return 'arrive';}
  let best=null,bd=hd(hexOf(u),T),bs=-1;
  for(const [k,v] of rc){if(v.kind!=='sail')continue;const q=hd(TER[k],T),s=-enemyAdj(k,'atk');if(q<bd||(q===bd&&best&&s>bs)){bd=q;best=k;bs=s;}}
  if(!best){if(u.ship||rc.size>0){u.dest=null;return 'stuck';}return 'wait';} // 沒船可裝、還在大陸沿岸：留著目的地，等有船再走
  doMove(u,best,'sail');u.dhp=destHp(u);return 'moved';
}
function destRun(){ // 攻方階段開始：自動前進並提示一次
  if(!(S.ctrl&&S.ctrl.atk==='human')||S.sim||S.video)return;
  const us=S.units.filter(u=>u.side==='atk'&&u.dest!=null),R={moved:0,land:[],arrive:0,stuck:0,hit:0,wait:0};if(!us.length)return;
  for(const u of us){const r=destStep(u);if(r==='land')R.land.push(u);else if(r)R[r]++;}
  S.undo=null;
  const t=[];if(R.moved)t.push(R.moved+' 個旅按目的地前進');if(R.arrive)t.push(R.arrive+' 個旅已到達目的地');if(R.land.length)t.push(R.land.map(uname).join('、')+' 已進入登陸範圍，點亮起的灘頭登陸');
  if(R.hit)t.push(R.hit+' 個旅遭攻擊，航行中止，請重新下令');if(R.stuck)t.push(R.stuck+' 個旅前進不了，已取消航行');if(R.wait)t.push(R.wait+' 個旅等待運輸船');
  if(t.length){log('自動航行：'+t.join('；'));toast(t.join('；'),4200);}
}
function destPick(k){ // 點地圖設定目的地：單旅或全部待命旅
  const all=!!S.destAll,sel=S.sel;S.mode=null;S.destAll=false;
  if(!destValid(k)){toast('目的地要是海面，或台灣、澎湖可登陸的海岸格',3000);render();return;}
  const us=all?S.units.filter(u=>destOK(u)&&!u.moved&&!u.acted):[sel].filter(u=>destOK(u));
  if(!us.length){toast('沒有可以出航的旅',2500);render();return;}
  for(const u of us){u.dest=k;u.dhp=destHp(u);}
  let n=0;for(const u of us){const r=destStep(u);if(r==='moved'||r==='arrive')n++;else if(r==='land')n++;}
  S.undo=null;toast(us.length+' 個旅往 '+hname(TER[k])+' 航行（約 '+Math.max(...us.map(u=>u.dest!=null?destEta(u):0))+' 回合）；之後每個階段自動前進，遇襲或到達登陸範圍會停下',4200);
  S.sel=us[0]&&alive(us[0])?us[0]:null;render();
}
function destCancel(u){if(u&&u.dest!=null){u.dest=null;toast('已取消航行',1800);}}
function destSVG(){ // 地圖上的航行目的地：虛線＋旗（只有人類攻方看得到，電腦代打時沒有）
  if(!S.started||!(S.ctrl&&S.ctrl.atk==='human'))return '';let o='';
  for(const u of S.units){if(u.side!=='atk'||u.dest==null||!alive(u))continue;const T=TER[u.dest];if(!T)continue;const [x1,y1]=cen(u.c,u.r),[x2,y2]=cen(T.c,T.r);
    o+='<g class="dest" pointer-events="none"><path d="M'+x1.toFixed(1)+' '+y1.toFixed(1)+'L'+x2.toFixed(1)+' '+y2.toFixed(1)+'" fill="none" stroke="#ffd166" stroke-width="'+(R*.12).toFixed(1)+'" stroke-dasharray="'+(R*.5).toFixed(1)+' '+(R*.35).toFixed(1)+'" opacity=".85"/><circle cx="'+x2.toFixed(1)+'" cy="'+y2.toFixed(1)+'" r="'+(R*.45).toFixed(1)+'" fill="none" stroke="#ffd166" stroke-width="'+(R*.14).toFixed(1)+'"/><text x="'+x2.toFixed(1)+'" y="'+(y2+R*.2).toFixed(1)+'" text-anchor="middle" font-size="'+(R*.6).toFixed(1)+'">⚑</text></g>';}
  return o;}
