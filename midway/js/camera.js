'use strict';
/* ---------- 鏡頭：環繞目標點；可跟隨船艦或編隊 ----------
   滑鼠：左鍵拖曳平移、右鍵（或 Shift＋左鍵）拖曳旋轉、滾輪縮放。
   觸控：單指平移、雙指捏合縮放＋旋轉＋上下拖改俯角。 */
const MWC={tgt:new THREE.Vector3(),dist:2e5,yaw:0,pitch:1.0,follow:null,fly:null};
const MWC_MIN=40, MWC_MAX=1.6e6;

function mwcApply(){
  const c=MW3.cam,p=MWC.pitch,d=MWC.dist;
  c.position.set(MWC.tgt.x+Math.sin(MWC.yaw)*Math.cos(p)*d,MWC.tgt.y+Math.sin(p)*d,MWC.tgt.z+Math.cos(MWC.yaw)*Math.cos(p)*d);
  if(c.position.y<6)c.position.y=6;
  c.lookAt(MWC.tgt);
}
function mwcPan(dx,dy){
  const k=MWC.dist*0.0016,s=Math.sin(MWC.yaw),c=Math.cos(MWC.yaw);
  MWC.tgt.x+=(-dx*c-dy*s)*k;MWC.tgt.z+=(dx*s-dy*c)*k;MWC.follow=null;MWC.fly=null;
}
function mwcZoom(f){MWC.dist=THREE.MathUtils.clamp(MWC.dist*f,MWC_MIN,MWC_MAX);}
function mwcRot(dx,dy){MWC.yaw-=dx*0.005;MWC.pitch=THREE.MathUtils.clamp(MWC.pitch+dy*0.004,0.05,1.5);}
/* 平滑飛到某處（距離、俯角） */
function mwcFlyTo(pos,dist,pitch,yaw){
  const y1=yaw==null?MWC.yaw:MWC.yaw+((yaw-MWC.yaw)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;   // 轉最短的方向
  MWC.fly={from:MWC.tgt.clone(),to:pos.clone(),d0:MWC.dist,d1:dist||MWC.dist,p0:MWC.pitch,p1:pitch==null?MWC.pitch:pitch,y0:MWC.yaw,y1,t:0};
}
function mwcStep(dt,followPos){
  if(MWC.fly){
    const F=MWC.fly;F.t=Math.min(1,F.t+dt/1.2);const e=F.t<.5?2*F.t*F.t:1-Math.pow(-2*F.t+2,2)/2;
    const to=followPos||F.to;MWC.tgt.lerpVectors(F.from,to,e);
    MWC.dist=Math.exp(Math.log(F.d0)+(Math.log(F.d1)-Math.log(F.d0))*e);MWC.pitch=F.p0+(F.p1-F.p0)*e;MWC.yaw=F.y0+(F.y1-F.y0)*e;
    if(F.t>=1)MWC.fly=null;
  }else if(followPos)MWC.tgt.copy(followPos);
  mwcApply();
}

function mwcBind(el,onClick){
  let drag=null;const pts=new Map();
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('wheel',e=>{e.preventDefault();mwcZoom(Math.exp(e.deltaY*0.0012));},{passive:false});
  el.addEventListener('pointerdown',e=>{
    el.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,rot:e.button===2||e.shiftKey,moved:0,t:performance.now()};
  });
  el.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId))return;
    const prev=pts.get(e.pointerId);
    if(pts.size>=2){
      const ids=[...pts.keys()],o=ids.find(i=>i!==e.pointerId),q=pts.get(o);
      const d0=Math.hypot(prev.x-q.x,prev.y-q.y),d1=Math.hypot(e.clientX-q.x,e.clientY-q.y);
      const a0=Math.atan2(prev.y-q.y,prev.x-q.x),a1=Math.atan2(e.clientY-q.y,e.clientX-q.x);
      if(d1>0)mwcZoom(d0/d1);MWC.yaw+=(a1-a0);mwcRot(0,(e.clientY-prev.y)*0.5);
      if(drag)drag.moved=99;
    }else if(drag){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
      drag.moved=Math.max(drag.moved,Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0));
      if(drag.moved>4){if(drag.rot)mwcRot(dx,dy);else mwcPan(dx,dy);}
    }
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  });
  const up=e=>{
    if(drag&&pts.size===1&&drag.moved<=4&&onClick)onClick(e.clientX,e.clientY);
    pts.delete(e.pointerId);if(!pts.size)drag=null;
  };
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
}
