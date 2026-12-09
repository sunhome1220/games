'use strict';
/* ---------- 模擬狀態 → 3D 物件 ----------
   第 2 段的暫代外形：船艦是依真實長寬的方塊（航艦有飛行甲板與艦島），飛機群只有圖示與名牌；第 3 段換成真實外形模型。 */
const MWV={ships:new Map(),groups:new Map(),rings:{},fleetLbl:{},pick:[]};
const MW_COL={J:'#e0483e',U:'#3f8fe8'};
const MW_ALT={strike:3000,cap:3600,scout:900};

function mwvLabel(text,col,small){
  const c=document.createElement('canvas'),g=c.getContext('2d'),fs=small?26:32;
  g.font='bold '+fs+'px sans-serif';const w=Math.ceil(g.measureText(text).width)+fs*1.6;
  c.width=w;c.height=fs*1.6;g.font='bold '+fs+'px sans-serif';
  g.fillStyle='rgba(10,18,28,.72)';g.beginPath();g.roundRect(0,0,w,c.height,c.height/2);g.fill();
  g.fillStyle=col;g.beginPath();g.arc(c.height/2,c.height/2,fs*0.3,0,Math.PI*2);g.fill();
  g.fillStyle='#fff';g.textBaseline='middle';g.fillText(text,c.height*0.9,c.height/2+1);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,sizeAttenuation:false,depthTest:false,transparent:true}));
  const h=small?0.032:0.04;s.scale.set(h*w/c.height,h,1);s.center.set(0.5,0);s.renderOrder=10;s.userData.text=text;
  return s;
}
function mwvSetLabel(s,text,col,small){
  if(s.userData.text===text)return s;const n=mwvLabel(text,col,small);
  s.material.map.dispose();s.material.map=n.material.map;s.scale.copy(n.scale);s.userData.text=text;return s;
}

function mwvShipMesh(side,s){
  const real=typeof mwmShip==='function'&&mwmShip(s.cls);if(real)return real;   // 已做好真實外形的艦型
  const info=s.cv?MW_CV[s.cls]:MW_ESC[s.cls],L=info.L,B=info.B,g=new THREE.Group();
  const hull=new THREE.Mesh(new THREE.BoxGeometry(B*0.9,9,L),new THREE.MeshStandardMaterial({color:0x6b7178,roughness:.8}));hull.position.y=4;g.add(hull);
  if(s.cv){
    const deck=new THREE.Mesh(new THREE.BoxGeometry(B,1.2,L*0.96),new THREE.MeshStandardMaterial({color:side==='J'?0xa8865a:0x55606b,roughness:.9}));deck.position.y=16;g.add(deck);
    const sx=(info.island==='左'?-1:1)*B*0.45;
    const isl=new THREE.Mesh(new THREE.BoxGeometry(5,14,22),new THREE.MeshStandardMaterial({color:0x5d636a}));isl.position.set(sx,23,-L*0.12);g.add(isl);
  }else{
    const sup=new THREE.Mesh(new THREE.BoxGeometry(B*0.5,10,L*0.3),new THREE.MeshStandardMaterial({color:0x6b7178}));sup.position.set(0,13,-L*0.05);g.add(sup);
  }
  return g;
}

function mwvBuild(S){
  for(const o of [...MWV.ships.values(),...MWV.groups.values()])MW3.scene.remove(o.obj||o);
  for(const r of Object.values(MWV.rings))MW3.scene.remove(r);
  for(const l of Object.values(MWV.fleetLbl))MW3.scene.remove(l);
  MWV.ships.clear();MWV.groups.clear();MWV.rings={};MWV.fleetLbl={};MWV.pick=[];
  for(const sd of Object.values(S.sides)){
    for(const s of sd.ships){const m=mwvShipMesh(sd.id,s);MW3.scene.add(m);MWV.ships.set(s,m);}
    const l=mwvLabel(MW_SIDES[sd.id].flag+'　'+mwCV(sd).name+' 艦隊',MW_COL[sd.id]);l.userData.pick={fleet:sd.id};MW3.scene.add(l);MWV.fleetLbl[sd.id]=l;MWV.pick.push(l);
    const ring=new THREE.Mesh(new THREE.RingGeometry(18000,20000,64),new THREE.MeshBasicMaterial({color:MW_COL[mwFoe(sd.id)],transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.position.y=30;MW3.scene.add(ring);MWV.rings[sd.id]=ring;
  }
}

const mwvLerp=(o,f)=>o.px==null?{x:o.x,y:o.y}:{x:o.px+(o.x-o.px)*f,y:o.py+(o.y-o.py)*f};
function mwvGroupText(g){
  const parts=Object.entries(g.pl).filter(([,n])=>n>0).map(([k,n])=>MW_PLANES[k].short+' '+n);
  const tag=g.kind==='scout'?'偵察':g.kind==='cap'?'掩護':'攻擊隊';
  return tag+'｜'+parts.join('、');
}

/* 每個畫面更新一次；f＝這一分鐘內的進度（0～1）用來內插 */
/* 指揮官看得到的：敵艦隊在我方任何飛機或艦隊的目視距離內；敵機在我方艦隊附近（美方雷達 110 km、日方目視 40 km）或我方飛機附近 */
function mwvSeen(S,me){
  const foe=S.sides[mwFoe(me)],mine=S.groups.filter(g=>g.side===me&&g.st!=='hold'&&g.st!=='form');
  const vis=mwVis(S,foe);const fleet=mwD(S.sides[me],foe)<vis||mine.some(g=>mwD(g,foe)<vis);
  const R=me==='U'?110:40,grp=new Set();
  for(const g of S.groups)if(g.side!==me&&(mwD(g,S.sides[me])<R||mine.some(m=>mwD(m,g)<25)||fleet&&mwD(g,foe)<20))grp.add(g.id);
  return {fleet,grp};
}
function mwvSync(S,f,me){
  const seen=me?mwvSeen(S,me):null;
  for(const sd of Object.values(S.sides)){
    const hide=me&&sd.id!==me&&!seen.fleet;
    const c=mwvLerp(sd,f);
    const hdg=THREE.MathUtils.degToRad(sd.ph!=null?sd.ph+(((sd.hdg-sd.ph+540)%360)-180)*f:sd.hdg);
    for(const s of sd.ships){
      const m=MWV.ships.get(s);if(!m)continue;
      m.visible=!s.sunk&&!hide;
      const h=hdg,cs=Math.cos(h),sn=Math.sin(h);
      m.position.copy(mwW(c.x+s.ox*cs+s.oy*sn,c.y-s.ox*sn+s.oy*cs,0));m.rotation.y=-h;
    }
    const l=MWV.fleetLbl[sd.id];l.position.copy(mwW(c.x,c.y,300));l.visible=!hide;
    mwvSetLabel(l,(me?(sd.id===me?'我方':'敵方')+'　':MW_SIDES[sd.id].flag+'　')+mwCV(sd).name+' 艦隊'+(sd.out?'（'+sd.outWhy+'）':''),MW_COL[sd.id]);
    // 敵情回報位置（半透明圈，越舊越淡）
    const ring=MWV.rings[sd.id],ct=sd.contact;
    if(me&&sd.id!==me)ring.material.opacity=0;
    else if(ct){const age=S.t-ct.t;ring.material.opacity=Math.max(0,0.45*(1-age/120));ring.position.x=ct.x*1000;ring.position.z=-ct.y*1000;}
    else ring.material.opacity=0;
  }
  const live=new Set();
  for(const g of S.groups){
    live.add(g.id);let o=MWV.groups.get(g.id);
    if(!o){o=mwvLabel(mwvGroupText(g),MW_COL[g.side],true);o.userData.pick={group:g.id};MW3.scene.add(o);MWV.groups.set(g.id,o);MWV.pick.push(o);}
    mwvSetLabel(o,mwvGroupText(g),MW_COL[g.side],true);
    const p=mwvLerp(g,f);o.position.copy(mwW(p.x,p.y,MW_ALT[g.kind]||2000));
    o.visible=g.st!=='hold'&&g.st!=='form'&&(!me||g.side===me||seen.grp.has(g.id));
  }
  for(const [id,o] of MWV.groups)if(!live.has(id)){MW3.scene.remove(o);o.material.map.dispose();MWV.groups.delete(id);MWV.pick=MWV.pick.filter(x=>x!==o);}
}
/* 跟隨目標的目前位置 */
function mwvPos(S,f,pick){
  if(!pick)return null;
  if(pick.fleet){const sd=S.sides[pick.fleet],c=mwvLerp(sd,f);return mwW(c.x,c.y,0);}
  if(pick.group){const g=S.groups.find(x=>x.id===pick.group);if(!g)return null;const p=mwvLerp(g,f);return mwW(p.x,p.y,MW_ALT[g.kind]||2000);}
  return null;
}
function mwvPick(x,y,w,h){
  const rc=new THREE.Raycaster();rc.setFromCamera(new THREE.Vector2(x/w*2-1,-(y/h)*2+1),MW3.cam);
  const hit=rc.intersectObjects(MWV.pick.filter(o=>o.visible),false)[0];
  return hit?hit.object.userData.pick:null;
}
