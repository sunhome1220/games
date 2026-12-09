'use strict';
/* ---------- 動畫特效：煙、火、爆炸、水柱、防空砲火、俯衝與魚雷攻擊、擊落、沉沒、航跡、起飛 ----------
   特效依真實時間播放（不影響模擬）。模擬在 S.fx 留下攻擊明細，這裡讀了就演出來。 */
const MWFX={anims:[],shipSt:new Map(),fxN:0,proto:{},wake:new Map(),launchT:{J:0,U:0}};
const MWFX_R=Math.random;   // 特效只用原生亂數，不碰戰局種子

/* ----- 粒子系統：一個 Points 一次畫完（手機也省） ----- */
function mwfxTex(kind){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  if(kind==='smoke'){for(let i=0;i<9;i++){const x=20+MWFX_R()*24,y=20+MWFX_R()*24,r=12+MWFX_R()*16,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);}}
  else{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.35,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);}
  const t=new THREE.CanvasTexture(c);return t;
}
class MWPS{
  constructor(max,additive,tex){
    this.max=max;this.n=0;this.P=[];
    const g=new THREE.BufferGeometry();
    this.pos=new Float32Array(max*3);this.size=new Float32Array(max);this.col=new Float32Array(max*4);
    g.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size',new THREE.BufferAttribute(this.size,1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col',new THREE.BufferAttribute(this.col,4).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0,0);
    this.mat=new THREE.ShaderMaterial({uniforms:{map:{value:tex},uScale:{value:500}},transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute float size; attribute vec4 col; varying vec4 vC; uniform float uScale;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(size*uScale/max(-mv.z,1.0),0.0,1500.0); vC=col;
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        uniform sampler2D map; varying vec4 vC;
        void main(){
          #include <logdepthbuf_fragment>
          vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC.rgb,vC.a*t.a); if(gl_FragColor.a<0.004) discard;
        }`});
    this.pts=new THREE.Points(g,this.mat);this.pts.frustumCulled=false;this.pts.renderOrder=5;this.geo=g;MW3.scene.add(this.pts);
  }
  /* o：{p:[x,y,z], v:[vx,vy,vz], life, s0, s1, c0:[r,g,b,a], c1:[r,g,b,a], drag, grav} */
  add(o){if(this.P.length>=this.max)this.P.shift();o.age=0;this.P.push(o);}
  step(dt){
    const P=this.P;let w=0;
    for(let i=0;i<P.length;i++){
      const o=P[i];o.age+=dt;if(o.age>=o.life)continue;
      const k=Math.exp(-(o.drag||0)*dt);o.v[0]*=k;o.v[1]=o.v[1]*k-(o.grav||0)*dt;o.v[2]*=k;
      o.p[0]+=o.v[0]*dt;o.p[1]+=o.v[1]*dt;o.p[2]+=o.v[2]*dt;
      if(o.floor!=null&&o.p[1]<o.floor){o.p[1]=o.floor;o.v[1]=0;}
      P[w++]=o;
    }
    P.length=w;
    const n=Math.min(P.length,this.max);
    for(let i=0;i<n;i++){
      const o=P[i],f=o.age/o.life,e=o.ease?Math.sqrt(f):f;
      this.pos[i*3]=o.p[0];this.pos[i*3+1]=o.p[1];this.pos[i*3+2]=o.p[2];
      this.size[i]=o.s0+(o.s1-o.s0)*e;
      for(let j=0;j<4;j++)this.col[i*4+j]=o.c0[j]+(o.c1[j]-o.c0[j])*f;
      if(o.fadeIn&&f<o.fadeIn)this.col[i*4+3]*=f/o.fadeIn;
    }
    this.geo.setDrawRange(0,n);
    for(const k of ['position','size','col'])this.geo.attributes[k].needsUpdate=true;
  }
}

function mwfxInit(){
  const soft=mwfxTex('soft'),smoke=mwfxTex('smoke');
  MWFX.smoke=new MWPS(6000,false,smoke);
  MWFX.fire=new MWPS(2500,true,soft);
  MWFX.water=new MWPS(2500,false,soft);
}
function mwfxReset(){
  for(const a of MWFX.anims)a.dispose&&a.dispose();
  MWFX.anims=[];MWFX.shipSt.clear();MWFX.fxN=0;
  for(const ps of [MWFX.smoke,MWFX.fire,MWFX.water])ps.P.length=0;
  for(const w of MWFX.wake.values())MW3.scene.remove(w);MWFX.wake.clear();
}

/* ----- 基本特效 ----- */
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
const rnd=(a,b)=>a+(b-a)*MWFX_R();
function mwfxExplosion(p,big){
  const k=big===true?1.6:big||1;   // true＝命中船艦；數字＝自訂倍率（空中擊落用小的）
  MWFX.fire.add({p:[p.x,p.y+5,p.z],v:[0,0,0],life:0.35,s0:60*k,s1:140*k,c0:[1,0.9,0.6,1],c1:[1,0.5,0.1,0]});
  for(let i=0;i<Math.ceil(14*k);i++)MWFX.fire.add({p:[p.x+rnd(-6,6),p.y+rnd(2,10),p.z+rnd(-6,6)],v:[rnd(-25,25),rnd(10,45),rnd(-25,25)],drag:2,life:rnd(0.8,1.6),s0:rnd(14,26)*k,s1:rnd(30,55)*k,c0:[1,0.65,0.2,0.95],c1:[0.6,0.15,0.02,0]});
  for(let i=0;i<Math.ceil(10*k);i++)MWFX.smoke.add({p:[p.x+rnd(-8,8),p.y+rnd(5,15),p.z+rnd(-8,8)],v:[rnd(-10,10),rnd(15,35),rnd(-10,10)],drag:0.6,life:rnd(5,9),s0:30*k,s1:rnd(90,150)*k,c0:[0.1,0.09,0.08,0.6],c1:[0.2,0.19,0.18,0],ease:true});
  for(let i=0;i<Math.ceil(8*k);i++)MWFX.smoke.add({p:[p.x,p.y+8,p.z],v:[rnd(-40,40),rnd(30,70),rnd(-40,40)],grav:40,life:rnd(1.5,2.5),s0:5,s1:3,c0:[0.15,0.13,0.1,1],c1:[0.1,0.1,0.1,0]});
}
function mwfxSplash(p,h){
  h=h||1;
  for(let i=0;i<26*h;i++){const a=MWFX_R()*Math.PI*2,r=rnd(0,8*h);
    MWFX.water.add({p:[p.x+Math.cos(a)*r,0.5,p.z+Math.sin(a)*r],v:[Math.cos(a)*rnd(2,8),rnd(25,55)*Math.sqrt(h),Math.sin(a)*rnd(2,8)],grav:22,floor:0,drag:0.3,life:rnd(2.5,4),s0:rnd(10,18)*h,s1:rnd(25,40)*h,c0:[0.95,0.97,1,0.9],c1:[0.9,0.93,0.97,0],fadeIn:0.03});}
  for(let i=0;i<8;i++){const a=MWFX_R()*Math.PI*2;MWFX.water.add({p:[p.x,0.6,p.z],v:[Math.cos(a)*12,0,Math.sin(a)*12],drag:0.8,life:4,s0:20*h,s1:60*h,c0:[0.9,0.95,1,0.5],c1:[0.9,0.95,1,0]});}
}
function mwfxFlak(p){
  MWFX.fire.add({p:[p.x,p.y,p.z],v:[0,0,0],life:0.15,s0:18,s1:30,c0:[1,0.8,0.5,1],c1:[1,0.5,0.2,0]});
  MWFX.smoke.add({p:[p.x,p.y,p.z],v:[rnd(-2,2),rnd(0,3),rnd(-2,2)],drag:1,life:rnd(4,7),s0:14,s1:rnd(35,50),c0:[0.12,0.12,0.12,0.85],c1:[0.3,0.3,0.3,0],ease:true});
}
function mwfxTracer(a,b){   // 防空機砲曳光彈：一串小亮點沿直線飛過去
  const d=b.clone().sub(a),L=d.length();d.normalize();
  for(let i=0;i<4;i++){const s=rnd(0,0.6);MWFX.fire.add({p:[a.x+d.x*L*s*0.2,a.y+d.y*L*s*0.2,a.z+d.z*L*s*0.2],v:[d.x*900,d.y*900,d.z*900],life:L/900*rnd(0.6,1),s0:5,s1:5,c0:[1,0.85,0.4,1],c1:[1,0.5,0.2,0.4]});}
}

/* ----- 飛機模型（共用幾何） ----- */
function mwfxPlane(type){
  if(!MWFX.proto[type])MWFX.proto[type]=mwmPlane(type)||(()=>{const g=new THREE.Group();mwmBox(1,1,8,mwmMat('dark',{color:0x333333}),g);return g;})();
  const p=MWFX.proto[type].clone();p.userData.prop=p.children.find(c=>c.userData&&c.userData.disc);MW3.scene.add(p);return p;
}
function mwfxOrient(o,from,to){
  const d=to.clone().sub(from);if(d.lengthSq()<1e-6)return;
  o.lookAt(o.position.clone().sub(d));   // 模型朝 −Z
}
function mwfxShipPos(ship){const m=MWV.ships.get(ship);return m?m.position.clone():null;}
function mwfxShipHdg(ship){const m=MWV.ships.get(ship);return m?m.rotation.y:0;}

/* ----- 一次空襲的演出 ----- */
function mwfxAttack(f){
  const sm=MWV.ships.get(f.ship);if(!sm)return;
  const center=sm.position.clone();
  const fromW=mwW(f.from.x,f.from.y,0);let dir=fromW.sub(center).setY(0);if(dir.lengthSq()<1)dir.set(1,0,0);dir.normalize();
  const side=V3(-dir.z,0,dir.x);
  const A={t:0,planes:[],objs:[],done:false,ship:f.ship,dur:22};
  const info=f.ship.cv?MW_CV[f.ship.cls]:MW_ESC[f.ship.cls],len=info.L;
  let di=0,ti=0;
  for(const [type,r] of Object.entries(f.ty)){
    const P=MW_PLANES[type],W=MW_WPN[r.w]||{kind:'bomb'};
    const reach=Math.max(0,r.n0-r.cap-r.flak);
    // 畫面上最多畫 12 架（多的按比例縮），被擊落的照比例
    const k=Math.min(1,12/Math.max(1,r.n0));
    const nv=Math.max(r.n0?1:0,Math.round(r.n0*k)),nShot=Math.min(nv,Math.round((r.cap+r.flak)*k)),nHit=Math.min(nv-nShot,r.hits);
    const torp=W.kind==='torp',lvl=W.kind==='lvl';
    // 魚雷機兵分兩路夾擊（從兩舷）
    for(let i=0;i<nv;i++){
      const shot=i<nShot,hit=!shot&&i-nShot<nHit;
      const pl={type,obj:mwfxPlane(type),shot,hit,kind:torp?'torp':lvl?'lvl':'dive',start:(torp?ti++:di++)*(torp?0.55:0.75)+(torp?0:2.5),deadAt:shot?rnd(0.25,0.7):9,smoke:0};
      const lat=(i%2?1:-1)*Math.ceil(i/2)*40+rnd(-15,15);
      const d=torp?dir.clone().applyAxisAngle(V3(0,1,0),(i%2?1:-1)*rnd(0.5,0.9)):dir.clone().applyAxisAngle(V3(0,1,0),rnd(-0.25,0.25));
      const sd=V3(-d.z,0,d.x);
      const aim=center.clone().addScaledVector(sd,hit?rnd(-len*0.25,len*0.25)*0.2:0);
      const pt=(a,b,h)=>aim.clone().addScaledVector(d,a).addScaledVector(sd,b).setY(h);
      if(pl.kind==='dive')pl.path=[[0,pt(5200,lat,3600)],[0.35,pt(1100,lat*0.4,3200)],[0.62,pt(220,lat*0.05,520)],[0.75,pt(-500,0,160)],[1,pt(-3500,-lat,300)]],pl.dur=8.5,pl.rel=0.62;
      else if(pl.kind==='lvl')pl.path=[[0,pt(6000,lat,3400)],[0.45,pt(1200,lat*0.3,3000)],[0.55,pt(500,lat*0.2,3000)],[1,pt(-4000,lat*0.2,3100)]],pl.dur=10,pl.rel=0.5;
      else pl.path=[[0,pt(7000,lat,700)],[0.35,pt(2600,lat*0.5,45)],[0.55,pt(1000,lat*0.2,30)],[0.7,pt(150,0,70)],[1,pt(-3000,-lat,120)]],pl.dur=9.5,pl.rel=0.55;
      pl.aim=aim;pl.d=d;pl.miss=hit?null:aim.clone().addScaledVector(sd,(MWFX_R()<.5?-1:1)*rnd(25,90)).addScaledVector(d,rnd(-60,60));
      if(torp&&!hit)pl.miss=aim.clone().addScaledVector(sd,(MWFX_R()<.5?-1:1)*rnd(len*0.6,len*1.2));
      A.planes.push(pl);
    }
  }
  A.aa=f.aa||3;A.center=center;A.wait=A.planes.some(p=>p.hit);   // 炸彈落下前，船上先不演出這次造成的火
  MWFX.anims.push(A);
}
function mwfxPath(path,u){
  u=Math.max(0,Math.min(1,u));
  for(let i=0;i<path.length-1;i++){const [a,p]=path[i],[b,q]=path[i+1];if(u<=b){const f=(u-a)/(b-a),e=f*f*(3-2*f);return p.clone().lerp(q,e*0.6+f*0.4);}}
  return path[path.length-1][1].clone();
}
function mwfxAttackStep(A,dt){
  A.t+=dt;
  const sp=mwfxShipPos(A.ship)||A.center;const off=sp.clone().sub(A.center);
  let alive=0;
  for(const pl of A.planes){
    const o=pl.obj,u=(A.t-pl.start)/pl.dur;
    if(u<0){o.visible=false;alive++;continue;}
    if(pl.gone){continue;}
    o.visible=true;
    if(pl.fall){   // 被擊落：拖著黑煙墜海
      pl.fall.v.y-=9.8*dt*3;o.position.addScaledVector(pl.fall.v,dt);o.rotation.z+=dt*pl.fall.roll;
      pl.smoke+=dt;if(pl.smoke>0.04){pl.smoke=0;MWFX.smoke.add({p:[o.position.x,o.position.y,o.position.z],v:[0,2,0],drag:0.5,life:6,s0:8,s1:40,c0:[0.08,0.07,0.06,0.9],c1:[0.25,0.25,0.25,0],ease:true});MWFX.fire.add({p:[o.position.x,o.position.y,o.position.z],v:[0,0,0],life:0.25,s0:10,s1:4,c0:[1,0.6,0.2,1],c1:[1,0.3,0,0]});}
      if(o.position.y<=0){mwfxSplash(o.position,0.8);o.visible=false;pl.gone=true;MW3.scene.remove(o);}
      alive++;continue;
    }
    if(u>=1){o.visible=false;pl.gone=true;MW3.scene.remove(o);continue;}
    alive++;
    const p=mwfxPath(pl.path,u).add(off),q=mwfxPath(pl.path,u+0.01).add(off);
    o.position.copy(p);mwfxOrient(o,p,q);
    if(pl.kind==='dive'&&u>0.33&&u<0.66)o.rotateZ(Math.PI*0.15*Math.sin((u-0.33)/0.33*Math.PI));
    if(o.userData.prop)o.userData.prop.rotation.z+=dt*60;
    // 防空砲火：艦隊周圍的爆炸煙團與曳光
    if(u>0.08&&u<pl.rel+0.08&&MWFX_R()<dt*A.aa*(pl.kind==='torp'?0.9:1.4)){
      const fp=p.clone().add(V3(rnd(-120,120),rnd(-80,120),rnd(-120,120)));if(fp.y>20)mwfxFlak(fp);
      if(p.y<1500&&MWFX_R()<0.6)mwfxTracer(sp.clone().add(V3(rnd(-60,60),15,rnd(-60,60))),p.clone().add(V3(rnd(-30,30),rnd(-20,20),rnd(-30,30))));
    }
    if(pl.shot&&u>=pl.deadAt){const v=q.clone().sub(p).multiplyScalar(1/(0.01*pl.dur));pl.fall={v,roll:rnd(-3,3)};mwfxExplosion(p,0.35);continue;}
    if(!pl.dropped&&u>=pl.rel){pl.dropped=true;mwfxDrop(A,pl,p,off);}
  }
  for(const b of A.objs)b.step(dt,off);
  A.objs=A.objs.filter(b=>!b.done);
  if(alive===0&&!A.objs.length)A.done=true;
}
/* 投彈／投雷 */
function mwfxDrop(A,pl,p,off){
  const torp=pl.kind==='torp';
  const m=mwmMesh(new THREE.CylinderGeometry(torp?0.27:0.22,torp?0.27:0.22,torp?5.5:1.9,8),mwmMat('ord',{color:0x2b2d2f}),MW3.scene);
  m.rotation.x=Math.PI/2;
  const tgt0=(pl.hit?pl.aim:pl.miss).clone();
  if(!torp){   // 炸彈：拋物線落下
    const T=pl.kind==='lvl'?14:Math.sqrt(2*p.y/9.8)*0.55;const start=p.clone().sub(off);let t=0;
    A.objs.push({step(dt,o){t+=dt;const f=Math.min(1,t/T);const cur=start.clone().lerp(tgt0,f);cur.y=start.y*(1-f*f)+ (pl.hit?14:0)*f*f;m.position.copy(cur.add(o));
      if(f>=1){this.done=true;MW3.scene.remove(m);const at=tgt0.clone().add(o);if(pl.hit){at.y=16;mwfxExplosion(at,true);mwfxHitMark(A.ship);A.wait=false;}else mwfxSplash(at,1);}}});
  }else{       // 魚雷：入水濺起水花，留下白色航跡朝目標跑
    const s0=p.clone().sub(off).setY(0);let t=0,state=0,wakeT=0;const T=4.5;
    A.objs.push({step(dt,o){t+=dt;
      if(state===0){const f=Math.min(1,t/0.6);m.position.copy(p.clone().lerp(s0.clone().add(o),f));if(f>=1){state=1;t=0;mwfxSplash(s0.clone().add(o),0.5);m.visible=false;}return;}
      const f=Math.min(1.25,t/T),cur=s0.clone().lerp(tgt0,f).add(o);
      wakeT+=dt;if(wakeT>0.05){wakeT=0;MWFX.water.add({p:[cur.x,0.4,cur.z],v:[0,0,0],life:8,s0:6,s1:14,c0:[0.95,0.97,1,0.7],c1:[0.9,0.95,1,0]});}
      if(pl.hit&&f>=1){this.done=true;MW3.scene.remove(m);mwfxSplash(cur,2.4);cur.y=4;mwfxExplosion(cur,true);mwfxHitMark(A.ship);A.wait=false;}
      else if(!pl.hit&&f>=1.25){this.done=true;MW3.scene.remove(m);}}});
  }
}
/* 命中的地方之後持續冒煙（直到模擬裡的火撲滅） */
function mwfxHitMark(ship){const st=mwfxSt(ship);st.hits=(st.hits||0)+1;st.flash=1;}
function mwfxSt(ship){let st=MWFX.shipSt.get(ship);if(!st){st={acc:0,sink:0,hits:0};MWFX.shipSt.set(ship,st);}return st;}

/* ----- 船艦：火與煙柱、沉沒、航跡 ----- */
function mwfxWakeMesh(){
  if(!MWFX.wakeTex){const c=document.createElement('canvas');c.width=64;c.height=256;const g=c.getContext('2d');
    const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'rgba(255,255,255,.85)');gr.addColorStop(1,'rgba(255,255,255,0)');
    for(let x=0;x<64;x++){const e=Math.sin(x/63*Math.PI);g.globalAlpha=Math.pow(e,0.6)*(0.6+0.4*Math.abs(Math.sin(x*1.3)));g.fillStyle=gr;g.fillRect(x,0,1,256);}
    MWFX.wakeTex=new THREE.CanvasTexture(c);}
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:MWFX.wakeTex,transparent:true,depthWrite:false,opacity:0.8}));
  m.geometry.rotateX(-Math.PI/2);m.geometry.translate(0,0,0.5);m.renderOrder=2;MW3.scene.add(m);return m;
}
function mwfxShips(S,dt,me,seen){
  for(const sd of Object.values(S.sides))for(const s of sd.ships){
    const m=MWV.ships.get(s);if(!m)continue;
    const st=mwfxSt(s),info=s.cv?MW_CV[s.cls]:MW_ESC[s.cls];
    const hidden=me&&sd.id!==me&&!seen;
    // 航跡（依艦隊航速）
    let w=MWFX.wake.get(s);if(!w){w=mwfxWakeMesh();MWFX.wake.set(s,w);}
    const kn=s.sunk?0:sd.kn;w.visible=!hidden&&kn>1&&!st.sink;
    if(w.visible){w.position.set(m.position.x,0.3,m.position.z);w.rotation.y=m.rotation.y;w.position.addScaledVector(V3(Math.sin(m.rotation.y),0,Math.cos(m.rotation.y)),info.L*0.42);w.scale.set(info.B*1.6,1,info.L*(0.8+kn/12));}
    const wait=MWFX.anims.some(A=>A.ship===s&&A.wait&&!A.done);
    // 沉沒：慢慢傾斜下沉
    if(s.sunk&&!wait&&!st.sinkDone){st.sink+=dt;const f=Math.min(1,st.sink/30);m.visible=!hidden;m.position.y=-f*f*45;m.rotation.z=f*0.35;m.rotation.x=f*0.08;if(f>=1){st.sinkDone=true;m.visible=false;}}
    if(hidden)continue;
    // 火與煙：模擬裡的火勢＋受損程度
    const fire=wait?(st.fire0||0):(st.fire0=s.sunk?(st.sinkDone?0:0.5):s.fire),dmgF=wait?(st.dmg0||0):(st.dmg0=Math.min(1,s.dmg/info.hp));
    const rate=fire*14+(dmgF>0?dmgF*5:0)+(st.flash?20:0);st.flash=Math.max(0,(st.flash||0)-dt);
    st.acc+=rate*dt;
    while(st.acc>=1){st.acc-=1;
      const along=rnd(-0.3,0.3)*info.L,h=m.rotation.y,px=m.position.x+Math.sin(h)*along,pz=m.position.z+Math.cos(h)*along,py=(s.cv?18:12)+m.position.y;
      const big=fire>1?1.6:1;
      // 煙柱：往上竄、越高越淡越寬，被風吹斜
      MWFX.smoke.add({p:[px,py,pz],v:[rnd(-2,2)+6,rnd(28,40)*big,rnd(-2,2)+2],drag:0.035,life:rnd(35,50),s0:18*big,s1:rnd(170,240)*big,c0:[0.05,0.045,0.04,0.42],c1:[0.35,0.34,0.33,0],ease:true,fadeIn:0.03});
      if(fire>0.25)MWFX.fire.add({p:[px+rnd(-6,6),py,pz+rnd(-6,6)],v:[0,rnd(6,14),0],life:rnd(0.5,1),s0:rnd(10,18)*big,s1:4,c0:[1,0.6,0.15,0.9],c1:[1,0.25,0.02,0]});
    }
  }
}

/* ----- 起飛（甲板作業中、鏡頭夠近時） ----- */
function mwfxLaunch(S,dt,me){
  for(const sd of Object.values(S.sides)){
    const op=sd.deck.op;if(!op||(op.k!=='launch'&&op.k!=='scramble')||sd.out)continue;
    if(me&&sd.id!==me)continue;
    const cv=mwCV(sd),m=MWV.ships.get(cv);if(!m||mwfxDistCam(m.position)>25000)continue;
    MWFX.launchT[sd.id]+=dt;if(MWFX.launchT[sd.id]<1.1)continue;MWFX.launchT[sd.id]=0;
    const type=Object.keys(op.pkg||{}).find(k=>op.pkg[k]>0);if(!type||!MW_PLANES[type])continue;
    const L=MW_CV[cv.cls].L,o=mwfxPlane(type),A={t:0,objs:[],planes:[],done:false};
    const fwd=V3(-Math.sin(m.rotation.y),0,-Math.cos(m.rotation.y));
    A.step=dt=>{A.t+=dt;const t=A.t,s=Math.min(L*0.8,4*t*t+5*t),climb=t>3.2?Math.pow(t-3.2,1.6)*6:0,run=t>3.2?L*0.8+(t-3.2)*45:s;
      const p=m.position.clone().addScaledVector(fwd,-L*0.38+run);p.y=(MW_CV[cv.cls]?17:14)+climb+(m.position.y);o.position.copy(p);o.lookAt(p.clone().sub(fwd));o.rotateX(t>3.2?-0.12:0);
      if(o.userData.prop)o.userData.prop.rotation.z+=dt*60;
      if(t>14){MW3.scene.remove(o);A.done=true;}};
    MWFX.anims.push(A);
  }
}
const mwfxDistCam=p=>MW3.cam.position.distanceTo(p);

/* ----- 每個畫面 ----- */
function mwfxFrame(S,dt,me,seenFleet){
  if(!MWFX.smoke||!S)return;
  // 新的攻擊明細
  while(MWFX.fxN<S.fx.length){const f=S.fx[MWFX.fxN++];if(f.k==='atk'&&(!me||f.side===me||f.foe===me||seenFleet))mwfxAttack(f);}
  mwfxShips(S,dt,me,seenFleet);
  mwfxLaunch(S,dt,me);
  for(const A of MWFX.anims){if(A.step)A.step(dt);else mwfxAttackStep(A,dt);}
  MWFX.anims=MWFX.anims.filter(A=>{if(A.done&&A.planes)for(const p of A.planes)if(!p.gone)MW3.scene.remove(p.obj);return !A.done;});
  const sc=MW3.R.domElement.height/(2*Math.tan(MW3.cam.fov*Math.PI/360));
  for(const ps of [MWFX.smoke,MWFX.fire,MWFX.water]){ps.mat.uniforms.uScale.value=sc;ps.step(dt);}
}
