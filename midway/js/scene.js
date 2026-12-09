'use strict';
/* ---------- 3D 場景：天空、太陽、海面、雲 ----------
   世界座標：1 單位＝1 m；X＝東（模擬 x km×1000）、Z＝南（−模擬 y km×1000）、Y＝高度。 */
const MW3={};
const mwW=(x,y,h)=>new THREE.Vector3(x*1000,h||0,-y*1000);

function mw3Init(canvas){
  const R=new THREE.WebGLRenderer({canvas,antialias:true,logarithmicDepthBuffer:true});
  R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=0.5;
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(50,1,1,6e6);
  // 天空（Preetham 模型）
  const sky=new THREE.Sky();sky.scale.setScalar(5e6);scene.add(sky);
  const su=sky.material.uniforms;su.turbidity.value=3;su.rayleigh.value=1.2;su.mieCoefficient.value=0.005;su.mieDirectionalG.value=0.8;
  const sun=new THREE.DirectionalLight(0xffffff,2);scene.add(sun);scene.add(sun.target);
  const hemi=new THREE.HemisphereLight(0xbcd6ff,0x1a3550,0.6);scene.add(hemi);
  Object.assign(MW3,{R,scene,cam,sky,sun,hemi,sunDir:new THREE.Vector3(0,1,0),horizon:new THREE.Color(0x9fc3e0)});
  mw3Ocean();
  return MW3;
}

/* 海面：只在片段著色器取法線貼圖（平面不位移，任何距離都便宜）；
   網格跟著鏡頭移動；法線貼圖三種尺度（150／600／2400 m）都整除 2400 m，移動時接得起來。 */
function mw3WaveTex(){
  // 可無縫拼接的海浪法線貼圖：40 道整數週期的正弦波疊加（每道方向、波長固定），交給 mipmap 處理遠處的鋸齒與疊紋
  const N=256,h=new Float32Array(N*N),R=mwRng(9);
  const W=[];for(let i=0;i<40;i++){const fx=Math.round((R()*2-1)*(3+i*0.6)),fy=Math.round((R()*2-1)*(3+i*0.6));if(!fx&&!fy)continue;W.push([fx,fy,1/Math.pow(Math.hypot(fx,fy),1.3),R()*6.283]);}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0;for(const [fx,fy,a,ph] of W)v+=a*Math.sin(6.2831853*(fx*x+fy*y)/N+ph);h[y*N+x]=v;}
  const d=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const dx=h[y*N+(x+1)%N]-h[y*N+(x+N-1)%N],dy=h[((y+1)%N)*N+x]-h[((y+N-1)%N)*N+x];
    const nx=-dx*1.6,ny=-dy*1.6,l=Math.hypot(nx,ny,1),i=(y*N+x)*4;
    d[i]=(nx/l*0.5+0.5)*255;d[i+1]=(ny/l*0.5+0.5)*255;d[i+2]=(1/l*0.5+0.5)*255;d[i+3]=255;
  }
  const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.anisotropy=MW3.R.capabilities.getMaxAnisotropy();t.needsUpdate=true;return t;
}
function mw3Ocean(){
  const geo=new THREE.PlaneGeometry(1,1,1,1);geo.rotateX(-Math.PI/2);
  const mat=new THREE.ShaderMaterial({
    uniforms:{uOff:{value:new THREE.Vector2()},uTime:{value:0},uSun:{value:new THREE.Vector3(0,1,0)},uSunCol:{value:new THREE.Color(1,1,1)},uN:{value:mw3WaveTex()},
      uDeep:{value:new THREE.Color(0x0b3a63)},uSky:{value:new THREE.Color(0x9fc3e0)},uHor:{value:new THREE.Color(0x9fc3e0)},uCam:{value:new THREE.Vector3()},uFar:{value:3e5}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vW;
      void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec2 uOff; uniform float uTime; uniform vec3 uSun,uSunCol,uDeep,uSky,uHor,uCam; uniform float uFar; uniform sampler2D uN;
      varying vec3 vW;
      vec2 nm(vec2 uv){ return texture2D(uN,uv).xy*2.0-1.0; }
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=vW.xz-uCam.xz+uOff; // 相對鏡頭＋整除 2400 m 的偏移，避免浮點精度問題、貼圖接得起來
        float d=length(vW-uCam);
        vec2 g=nm(p/150.0+vec2(uTime*0.010,uTime*0.004))*0.5
              +nm(p/600.0+vec2(-uTime*0.003,uTime*0.005))*0.8
              +nm(p/2400.0+vec2(uTime*0.0012,-uTime*0.0007))*0.6;
        vec3 n=normalize(vec3(g.x*0.35,1.0,g.y*0.35));
        vec3 v=normalize(uCam-vW);
        float fr=0.02+0.98*pow(1.0-max(dot(n,v),0.0),5.0);
        vec3 r=reflect(-v,n); r.y=abs(r.y);
        vec3 refl=mix(uHor,uSky,clamp(r.y*2.0,0.0,1.0));
        float lit=0.25+0.75*max(uSun.y,0.0);
        vec3 col=mix(uDeep*lit,refl,fr*0.9);
        float sp=pow(max(dot(r,uSun),0.0),300.0)*step(0.0,uSun.y);
        col+=uSunCol*sp*3.0;
        float h=clamp(d/uFar,0.0,1.0);
        col=mix(col,uHor,pow(h,1.3));
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;MW3.scene.add(m);MW3.ocean=m;
}

/* 時刻（模擬分鐘）→ 太陽位置與光線。05:00 日出附近、19:00 日落附近 */
function mw3Time(t){
  const f=(t+15)/870, elev=Math.sin(Math.PI*f)*78-3, az=80+200*f;
  const e=THREE.MathUtils.degToRad(elev),a=THREE.MathUtils.degToRad(az);
  const d=MW3.sunDir.set(Math.cos(e)*Math.sin(a),Math.sin(e),-Math.cos(e)*Math.cos(a)).normalize();
  MW3.sky.material.uniforms.sunPosition.value.copy(d);
  const day=THREE.MathUtils.clamp((elev+4)/14,0,1);
  const warm=1-THREE.MathUtils.clamp(elev/25,0,1);
  MW3.sun.color.setRGB(1,0.85-0.3*warm,0.7-0.45*warm);
  MW3.sun.intensity=0.3+3.9*day;
  MW3.hemi.intensity=0.15+1.2*day;
  MW3.horizon.setRGB(0.55+0.35*warm*day,0.62+0.1*day,0.72-0.2*warm).multiplyScalar(0.15+0.85*day);
  const u=MW3.ocean.material.uniforms;
  u.uSun.value.copy(d);u.uSunCol.value.copy(MW3.sun.color).multiplyScalar(day);
  u.uHor.value.copy(MW3.horizon);u.uSky.value.setRGB(0.35,0.55,0.85).multiplyScalar(0.1+0.9*day);
  MW3.R.toneMappingExposure=0.35+0.25*day;
  if(MW3.clouds)for(const s of MW3.clouds.children)s.material.color.copy(MW3.cloudTint(day,warm));
  MW3.day=day;
}

/* 雲：依模擬的雲區產生積雲（一群柔邊看板），高度 600～1,800 m */
function mw3CloudTex(){
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  for(let i=0;i<14;i++){const x=34+Math.random()*60,y=40+Math.random()*48,r=18+Math.random()*28;
    const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function mw3Clouds(S){
  if(MW3.clouds){MW3.scene.remove(MW3.clouds);MW3.clouds.children.forEach(s=>s.material.dispose());}
  const grp=new THREE.Group(),tex=mw3CloudTex(),R=mwRng(S.seed*31+7);
  const mat=new THREE.SpriteMaterial({map:tex,depthWrite:false,transparent:true,fog:false});
  for(const c of S.clouds){
    const n=Math.round(c.r*0.9);
    for(let i=0;i<n;i++){
      const a=R()*Math.PI*2,r=Math.sqrt(R())*c.r,s=new THREE.Sprite(mat.clone());
      s.position.copy(mwW(c.x+Math.sin(a)*r,c.y+Math.cos(a)*r,700+R()*1100));
      const sz=2500+R()*4500;s.scale.set(sz,sz*0.6,1);grp.add(s);
    }
  }
  MW3.cloudTint=(day,warm)=>new THREE.Color().setRGB(0.2+0.8*day,0.2+0.75*day-0.1*warm,0.22+0.75*day-0.25*warm);
  MW3.scene.add(grp);MW3.clouds=grp;
}

MW3.drift=new THREE.Vector2();
function mw3Frame(simT,wallT){
  const u=MW3.ocean.material.uniforms,c=MW3.cam.position;
  u.uTime.value=wallT;u.uCam.value.copy(c);
  const dx=c.x-MW3.drift.x,dz=c.z-MW3.drift.y;   // drift：海面跟著鏡頭追蹤的艦隊漂移（見 main.js 的 mwmDrift）
  u.uOff.value.set(((dx%2400)+2400)%2400,((dz%2400)+2400)%2400);
  const h=Math.max(c.y,100),far=Math.min(2.5e6,Math.max(6e4,h*60));
  MW3.ocean.position.set(c.x,0,c.z);MW3.ocean.scale.set(far*2,1,far*2);u.uFar.value=far;
  MW3.sun.position.copy(c).addScaledVector(MW3.sunDir,1e5);MW3.sun.target.position.copy(c);
  MW3.sky.position.copy(c);
  MW3.R.render(MW3.scene,MW3.cam);
}
function mw3Resize(w,h){MW3.R.setSize(w,h,false);MW3.cam.aspect=w/h;MW3.cam.updateProjectionMatrix();}
