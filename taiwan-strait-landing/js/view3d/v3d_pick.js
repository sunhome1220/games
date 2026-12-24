'use strict';
/* ---------- 3D 地圖：點擊與游標 ----------
   點擊：先看有沒有點到棋子立牌（照螢幕上看到的圖案範圍，離鏡頭近的在上面），沒有再對地形／海面做光線投射，用 v3HexAt 換成格子；
   組好 pick 後交給 input.js 的 mapClickAt（和 2D 同一套判斷）。游標：滑鼠移動每 80 ms 反查一次，交給 mapHoverAt。 */
const V3P={ray:null,last:0,cardW:15,cardH:33};
function v3ScreenOf(x,y,z){ // 世界座標 → 畫布上的像素（clientX/Y），在鏡頭後方回傳 null
  const v=new V3.T.Vector3(x,y,z).project(V3.cam);if(v.z>1)return null;
  const r=V3.cv.getBoundingClientRect();return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height];
}
function v3UnitAtScreen(cx,cy){ // 點到哪個棋子立牌：立牌的卡片部分（2D 棋子的 30×33 範圍）在螢幕上的矩形
  let best=null,bd=1e18;const px=V3U.m;
  for(const [id,g] of V3U.map){const u=g.userData.u;if(!u||u.ghostFleet||g.userData.occ)continue; // 未進場的艦隊預告不能點
    const s=v3ScreenOf(g.position.x,g.position.y+.8,g.position.z);if(!s)continue;
    const lift=(S.sel===u?.08*V3U_CROP[3]*px:0),bot=s[1]-lift,top=bot-V3P.cardH*px;
    if(Math.abs(cx-s[0])>V3P.cardW*px||cy>bot||cy<top)continue;
    const d=V3.cam.position.distanceToSquared(g.position);if(d<bd){bd=d;best=u;}}
  return best;
}
function v3GroundAt(cx,cy){ // 光線投射到地形、平面陸塊或海面 → 世界座標
  const T=V3.T;if(!V3P.ray)V3P.ray=new T.Raycaster();
  const r=V3.cv.getBoundingClientRect(),nd=new T.Vector2((cx-r.left)/r.width*2-1,-(cy-r.top)/r.height*2+1);V3P.ray.setFromCamera(nd,V3.cam);
  const hit=V3P.ray.intersectObjects([V3T.mesh,V3T.flat,V3T.outer,V3T.sea].filter(Boolean),true)[0];return hit?hit.point:null;
}
function v3OverAt(cx,cy){ // 點到哪個可點的標示（設施圖示、基地標籤）：看板在螢幕上的矩形，離鏡頭近的優先；被地形擋住（透明）的不算；下移動命令時基地標籤不能點（和 2D 一樣）
  const all=V3O.items.concat(typeof V3OL!=='undefined'?V3OL.items:[]),ks=v3UScale();if(!ks||!all.length)return null;let best=null,bd=1e18;const mv=!!document.querySelector('#map.mvsel');
  for(const it of all){const sp=it.sp;if(!it.d.pick||!sp.visible||sp.material.opacity<=0||(mv&&it.d.mv))continue;
    const s=v3ScreenOf(sp.position.x,sp.position.y,sp.position.z);if(!s)continue;const w=sp.scale.x/ks,h=sp.scale.y/ks,l=s[0]-sp.center.x*w,t=s[1]-(1-sp.center.y)*h;
    if(cx<l||cx>l+w||cy<t||cy>t+h)continue;const d=V3.cam.position.distanceToSquared(sp.position);if(d<bd){bd=d;best=it.d.pick;}}
  return best;
}
function v3ReachHex(cx,cy){ // 已選單位下移動命令時：點到的位置底下的格子若是可移動／登陸／空降的目的地，回傳格子 key（否則 null）
  if(!humanTurn()||S.mode||!S.sel||!alive(S.sel)||S.sel.side!==S.phase)return null;
  const p=v3GroundAt(cx,cy);if(!p)return null;const k=v3HexAt(p.x,p.z);if(!k)return null;
  const rc=reach(S.sel);return rc.has(k)?k:null;
}
function v3PickAt(cx,cy){ // 螢幕座標 → pick（格式同 input.js 的 mapPickSVG）
  const pick={k:null,id:null,cn:null,fac:null,b:null,base:null,far:null},ov=v3OverAt(cx,cy),u0=ov?null:v3UnitAtScreen(cx,cy);
  // 目的地優先：看板（大陸基地、設施、基地標籤）與旁邊棋子的立牌會蓋住好幾格，手機上常常點不到橘／綠格（muse 試玩）；底下那格是這個單位的目的地，就當成點了那一格
  const rk=(ov||u0)?v3ReachHex(cx,cy):null;
  if(rk&&(ov||(u0&&K(u0.c,u0.r)!==rk&&!targets(S.sel).includes(u0)))){pick.k=rk;return pick;}
  if(ov){Object.assign(pick,ov);return pick;}
  const u=u0;
  if(u){pick.id=u.id!=null?u.id:null;pick.k=K(u.c,u.r);return pick;}
  const p=v3GroundAt(cx,cy);if(p){pick.k=v3HexAt(p.x,p.z);if(!pick.k&&typeof v3FarAt==='function')pick.far=v3FarAt(p.x,p.z);}return pick; // 遊戲格外：點到有名稱的外圍地點格就開資訊（同 2D 的 data-far）
}
function v3Click(cx,cy){if(!V3.on||typeof mapClickAt!=='function')return;mapClickAt(v3PickAt(cx,cy));}
function v3Hover(cx,cy){ // 滑鼠游標（非觸控）：節流 80 ms
  const now=performance.now();if(!V3.on||now-V3P.last<80||!S||!S.started)return;V3P.last=now;
  const pk=v3PickAt(cx,cy);
  if(S.mode==='helo'&&typeof heloPreview==='function')heloPreview(pk.k);
  if(typeof mapHoverAt==='function')mapHoverAt(pk.k,pk.id);
}
