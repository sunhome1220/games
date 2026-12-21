// 核心引擎：Three.js Renderer、主場景(S)、鏡頭、控制器、基礎材質/貼圖、地理與道路工具
const T = THREE, view = document.getElementById('view'), hud = document.getElementById('hud');
const R = new T.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true});
R.setPixelRatio(Math.min(devicePixelRatio,2));
R.outputEncoding = T.sRGBEncoding;
R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1;
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
view.prepend(R.domElement);
const S = new T.Scene();
const DAY = {sky:0x9cc7ea, fog:0xc4dbeb}, NIGHT = {sky:0x0b1424, fog:0x16223a};
S.background = new T.Color(DAY.sky);
S.fog = new T.Fog(DAY.fog, 900, 3200);
const cam = new T.PerspectiveCamera(45, 1, .3, 20000);
const ctl = new T.OrbitControls(cam, R.domElement);
ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI*0.8; ctl.minDistance = 1.5; ctl.maxDistance = 2600;

const hemi = new T.HemisphereLight(0xdfefff, 0x8a8070, 0.75); S.add(hemi);
const sun = new T.DirectionalLight(0xfff3df, 1.35);
sun.position.set(260, 420, 300); sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-320,right:320,top:320,bottom:-320,near:50,far:1400});
sun.shadow.bias = -0.0005;
S.add(sun); S.add(sun.target);

/* ---------- textures ---------- */
function cvs(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
function tex(c){const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.anisotropy=4;return t}
function facade(o){ // o: cols, rows, bg, glass, rail, lit
  const cw=32,ch=32,[c,g]=cvs(o.cols*cw,o.rows*ch),[e,ge]=cvs(o.cols*cw,o.rows*ch);
  g.fillStyle=o.bg;g.fillRect(0,0,c.width,c.height);ge.fillStyle='#000';ge.fillRect(0,0,c.width,c.height);
  for(let r=0;r<o.rows;r++)for(let k=0;k<o.cols;k++){
    const x=k*cw,y=r*ch,gr=g.createLinearGradient(x,y,x+cw,y+ch);
    gr.addColorStop(0,o.glass[0]);gr.addColorStop(1,o.glass[1]);
    g.fillStyle=gr;g.fillRect(x+o.pad,y+4,cw-o.pad*2,ch-11);
    if(o.rail){g.fillStyle=o.rail;g.fillRect(x+1,y+ch-8,cw-2,3)}
    g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x+cw/2-1,y+4,2,ch-11);
    if(Math.random()<o.lit){   // 夜間窗光：暖色為主、亮度不一、上亮下暗，部分拉窗簾只透微光
      const wx=x+o.pad,wy=y+4,ww=cw-o.pad*2,wh=ch-11,r=Math.random(),col=r<.55?[255,196,120]:r<.85?[255,222,170]:r<.95?[255,176,96]:[214,228,255],a=(o.dim?.3:.3)+Math.random()*(o.dim?.6:.7),cur=Math.random()<.3;
      const lg=ge.createLinearGradient(0,wy,0,wy+wh);lg.addColorStop(0,`rgba(${col},${a*(cur?.45:1)})`);lg.addColorStop(1,`rgba(${col},${a*(cur?.3:.55)})`);ge.fillStyle=lg;ge.fillRect(wx,wy,ww,wh);
      if(!cur&&Math.random()<.5){const rg=ge.createRadialGradient(wx+ww*(.3+Math.random()*.4),wy+wh*.35,0,wx+ww/2,wy+wh*.35,ww*.6);rg.addColorStop(0,`rgba(255,235,200,${a*.8})`);rg.addColorStop(1,'rgba(255,235,200,0)');ge.fillStyle=rg;ge.fillRect(wx,wy,ww,wh)}
      if(cur){ge.fillStyle=`rgba(0,0,0,.35)`;for(let i=0;i<ww;i+=4)ge.fillRect(wx+i,wy,1,wh)}}
  }
  return {map:tex(c),emi:tex(e),cols:o.cols,rows:o.rows};
}
const matCache={};
function faceMat(F,w,h,bw,fh,key,extra){
  const k=key+'|'+Math.round(w)+'|'+Math.round(h);
  if(matCache[k])return matCache[k];
  const m=F.map.clone(),e=F.emi.clone();m.needsUpdate=e.needsUpdate=true;
  m.repeat.set(w/(bw*F.cols),h/(fh*F.rows));e.repeat.copy(m.repeat);
  const mat=new T.MeshStandardMaterial(Object.assign({map:m,emissiveMap:e,emissive:0xffffff,emissiveIntensity:0,roughness:.55,metalness:.15},extra||{}));
  nightMats.push(mat);
  return matCache[k]=mat;
}
const nightMats=[];
function boxF(F,w,h,d,bw,fh,key,top,extra){
  const fx=faceMat(F,d,h,bw,fh,key,extra),fz=faceMat(F,w,h,bw,fh,key,extra);
  const g=new T.BoxGeometry(w,h,d);
  return new T.Mesh(g,[fx,fx,top,top,fz,fz]);
}
const TOWER = facade({cols:8,rows:32,bg:'#222326',glass:['#2c3036','#4f5760'],rail:'#6e6c68',pad:3,lit:.58,dim:1});
const BLD = [
  facade({cols:6,rows:12,bg:'#d9d6cf',glass:['#5d6c7a','#9fb3c4'],rail:'#bdbab3',pad:6,lit:.45}),
  facade({cols:6,rows:12,bg:'#bfb5a6',glass:['#4c5864','#8b9cab'],rail:null,pad:7,lit:.45}),
  facade({cols:6,rows:12,bg:'#eeeeec',glass:['#56677a','#a8bccd'],rail:'#d0d0cc',pad:5,lit:.45}),
  facade({cols:6,rows:12,bg:'#a9a59e',glass:['#3e4954','#7c8d9c'],rail:null,pad:6,lit:.45})
];
const PODIUM = facade({cols:4,rows:2,bg:'#d8c9a8',glass:['#2b3138','#56636f'],rail:null,pad:6,lit:.9});

/* ---------- materials ---------- */
const M = {
  ground:new T.MeshStandardMaterial({color:0xc8c3b8,roughness:1}),
  road:new T.MeshStandardMaterial({color:0x44474d,roughness:.95}),
  walk:new T.MeshStandardMaterial({color:0xb7b1a6,roughness:1}),
  grass:new T.MeshStandardMaterial({color:0x7fa35a,roughness:1}),
  water:new T.MeshLambertMaterial({color:0x2e7194}),
  levee:new T.MeshStandardMaterial({color:0x9c9a93,roughness:.9}),
  stone:new T.MeshStandardMaterial({color:0xcfc0a2,roughness:.55,metalness:.05,emissive:0xffd9a0,emissiveIntensity:0}),
  dark:new T.MeshStandardMaterial({color:0x1f2124,roughness:.5,metalness:.3}),
  roof:new T.MeshStandardMaterial({color:0x8e8b85,roughness:.9}),
  gold:new T.MeshStandardMaterial({color:0xd4a84f,roughness:.25,metalness:.9,emissive:0xffc860,emissiveIntensity:0}),
  bridge:new T.MeshStandardMaterial({color:0xb9b9b4,roughness:.8}),
  track:new T.MeshStandardMaterial({color:0xb5553f,roughness:1}),
  leaf:new T.MeshStandardMaterial({color:0x4f7a3a,roughness:1}),
  trunk:new T.MeshStandardMaterial({color:0x6b5033,roughness:1}),
  mrt:new T.MeshStandardMaterial({color:0x0070bd,roughness:.4,emissive:0x0070bd,emissiveIntensity:.2}),
  glassbox:new T.MeshStandardMaterial({color:0x9fc3d8,roughness:.1,metalness:.5,transparent:true,opacity:.8})
};
function add(geo,mat,x,y,z,o){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);if(o&&o.ry)m.rotation.y=o.ry;if(!o||o.cast!==false)m.castShadow=true;m.receiveShadow=true;S.add(m);return m}
function plane(w,d,mat,x,z,y){const m=new T.Mesh(new T.PlaneGeometry(w,d),mat);m.rotation.x=-Math.PI/2;m.position.set(x,y||0,z);m.receiveShadow=true;S.add(m);return m}


/* ---------- 實際地理（依 Google 地圖量測；原點=文化路二段558號，x 向東、z 向南，單位公尺） ---------- */
const PX=2.164,P=(a,b)=>[(a-519)*PX,(b-492)*PX],PP=a=>a.map(([x,y])=>P(x,y));
const WATER=PP([[-500,240],[0,170],[200,110],[380,80],[560,40],[640,-120],[1150,-120],[1150,150],[980,220],[990,330],[960,470],[940,600],[1000,700],[1060,780],[1150,990],[1260,1300],[1090,1300],[1000,990],[930,820],[870,700],[820,560],[800,415],[760,240],[690,245],[560,255],[420,245],[300,265],[150,220],[0,255],[-500,340]]);
const GREENS=[
 PP([[-500,340],[0,255],[150,220],[300,265],[420,245],[560,255],[690,245],[760,240],[800,415],[760,425],[725,330],[600,318],[540,330],[300,392],[0,488],[-500,640]]),
 PP([[800,415],[820,560],[870,700],[930,820],[1000,990],[1090,1300],[1010,1300],[915,990],[835,760],[782,560],[762,425]]),
 PP([[960,470],[940,600],[1000,700],[1060,780],[1150,990],[1260,1300],[1340,1300],[1250,900],[1130,700],[1040,560]]),
 PP([[0,170],[200,110],[380,80],[560,40],[640,-120],[560,-120],[480,0],[300,40],[0,120],[-500,190]])
];
const inPoly=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[xi,zi]=p[i],[xj,zj]=p[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c}return c};
function shapeMesh(poly,mat,y){const s=new T.Shape(poly.map(([x,z])=>new T.Vector2(x,-z)));const m=new T.Mesh(new T.ShapeGeometry(s),mat);m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;S.add(m);return m}
plane(40000,40000,M.ground,0,0,-0.05);
shapeMesh(WATER,M.water,0.03).receiveShadow=false;
GREENS.forEach(g=>shapeMesh(g,M.grass,0.02));

// 路面高度：地面 .05；高架段在橋面（橋梁頂 +1.27），引道依高度平順過渡，車輛也用同一函式
const SURF=y=>y+.05+1.22*Math.min(1,Math.max(0,y/2));
// 路面帶：沿路徑 p（[x,y,z]，已平滑）左右展開成連續曲面，off=中心偏移，ys(y) 給高度
function ribbon(p,w,mat,off=0,ys=SURF,par=S){const n=p.length,pos=[],idx=[];
  for(let i=0;i<n;i++){const a=p[Math.max(0,i-1)],b=p[Math.min(n-1,i+1)];let tx=b[0]-a[0],tz=b[2]-a[2];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const nx=-tz,nz=tx,y=ys(p[i][1]);
    pos.push(p[i][0]+nx*(off-w/2),y,p[i][2]+nz*(off-w/2),p[i][0]+nx*(off+w/2),y,p[i][2]+nz*(off+w/2));if(i<n-1)idx.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  if(g.attributes.normal.getY(0)<0){idx.reverse();g.setIndex(idx);g.computeVertexNormals()}
  const m=new T.Mesh(g,mat);m.receiveShadow=true;par.add(m);return m}
// 以 Catmull-Rom 把折線轉成平順曲線（約每 4 m 一點），轉角變弧線
function smoothPts(p,step=4){if(p.length<3)return p;const c=new T.CatmullRomCurve3(p.map(q=>new T.Vector3(...q)),false,'centripetal');const n=Math.max(2,Math.ceil(c.getLength()/step));const lo=Math.min(...p.map(q=>q[1])),hi=Math.max(...p.map(q=>q[1]));return c.getSpacedPoints(n).map(v=>[v.x,Math.min(hi,Math.max(lo,v.y<.15?0:v.y)),v.z])}
// 道路：pts=[[px,py,高度],...]
const ROADS=[], ELEV=[];
function road(name,pts,w,o){
  let p=smoothPts(pts.map(([a,b,h])=>{const[x,z]=P(a,b);return [x,h||0,z]}));
  // 平面道路兩端多延伸 w/4，蓋住路口接縫
  const ext=(a,b)=>{const dx=a[0]-b[0],dz=a[2]-b[2],l=Math.hypot(dx,dz)||1;return[a[0]+dx/l*w/4,a[1],a[2]+dz/l*w/4]};
  if(p[0][1]<.5)p=[ext(p[0],p[1]),...p];if(p[p.length-1][1]<.5)p=[...p,ext(p[p.length-1],p[p.length-2])];
  ROADS.push({name,p,w});
  const elev=p.some(q=>q[1]>.5);
  ribbon(p,elev?w-3:w,M.road);
  if(elev){let acc=0;
   for(let i=0;i<p.length-1;i++){const [x0,y0,z0]=p[i],[x1,y1,z1]=p[i+1],dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz),s0=SURF(y0),s1=SURF(y1);
    if(y0<.3&&y1<.3){acc+=L;continue}
    const th=Math.min(1.8,Math.max(.2,(s0+s1)/2-.05)),m=new T.Mesh(new T.BoxGeometry(Math.hypot(L,s1-s0)+.05,th,w),M.bridge);
    m.position.set((x0+x1)/2,(s0+s1)/2-th/2-.08,(z0+z1)/2);m.rotation.order='YZX';m.rotation.y=-Math.atan2(dz,dx);m.rotation.z=Math.atan2(s1-s0,L);m.receiveShadow=true;m.castShadow=true;S.add(m);
    for(let t=(42-acc%42)%42;t<L;t+=42){const k=t/L,h=y0+(y1-y0)*k;if(h<3)continue;add(new T.BoxGeometry(3,h,Math.min(10,w*.5)),M.bridge,x0+dx*k,h/2,z0+dz*k,{ry:-Math.atan2(dz,dx)})}
    acc+=L}}
}
// 文化路二段 → 華江橋（往萬華）
// 文化路二段與華江橋線形依 Overture Maps（OSM）道路中心線
const WH=[[120,1060,0],[268,780,0],[522.2,464.9,0],[540,452,0],[578,424,6],[621,411,12],[700,413,14],[760,413,15],[1000,415,15],[1100,416,12],[1160,416,0],[1300,417,0]];
road('文化路',WH,26);
// 以下市區道路線形取自 Overture Maps（OpenStreetMap）2026-12 道路資料
// 長江路、華江一～六路一帶依 Overture Maps（OSM）道路中心線（Sean 依 Google 地圖要求校正）
road('華江五路',[[330.3,371.5],[368.2,490.8]],8);
road('華江一路',[[536.0,414.0],[525.0,409.4],[509.3,408.4],[168.1,518.1],[-18.6,581.9],[-25.8,582.0],[-67.3,570.0]],12);
road('華江一路',[[554.2,419.7],[536.0,414.0]],12);
road('華江一路',[[536.0,414.0],[543.3,420.7],[544.4,427.7]],12);
road('長江路一段',[[-370.7,789.8],[-303.9,747.1],[-218.4,699.0],[-198.5,690.3],[-64.7,648.2]],12);
road('長江路二段',[[-64.7,648.2],[258.5,543.4]],12);
road('華江六路',[[232.4,393.6],[254.1,531.2]],8);
road('長江路三段',[[258.5,543.4],[456.2,479.5],[511.9,458.6],[528.9,462.7]],12);
road('華江三路',[[584.6,386.5],[570.1,374.5],[559.0,369.0],[536.5,364.9],[527.3,366.1],[447.9,383.3],[241.3,448.6]],10);
road('華江三路',[[584.6,386.5],[587.5,392.8],[587.2,404.3]],10);
road('華江三路',[[599.0,401.1],[584.6,386.5]],10);
road('長江路三段1巷',[[454.1,459.9],[416.5,478.4],[302.3,522.6],[289.7,533.2]],7);
road('華江二路',[[440.0,349.7],[462.7,456.6]],10);
road('華江二路2巷',[[532.1,439.4],[522.7,444.9],[505.8,440.7],[462.7,456.6]],7);
road('雙十路',[[206,561],[237,616],[239,647],[313,715],[494,852],[555,971],[600,1060]],20);
road('民治街',[[524,470],[597,495],[640,526],[655,557],[639,624],[543,684]],9);
road('文新路',[[546,450],[740,502]],10);
road('仁化街',[[386,636],[502,610],[633,475]],9);
road('松柏街',[[374,759],[531,670]],9);
road('文聖街',[[437,573],[539,680],[617,836],[706,946]],9);
road('台64',[[-500,640,16],[0,480,16],[300,385,16],[540,325,16],[650,300,16],[700,262,18],[708,150,20],[690,0,20],[660,-150,20]],24);
road('環河快速道路',[[738,240,10],[745,420,10],[762,560,10],[800,700,9],[860,900,9],[915,1100,9],[960,1300,9]],22);
road('華翠大橋',[[560,950,0],[640,930,8],[760,905,14],[1000,850,14],[1150,830,10],[1250,820,0]],26);

// 經緯度換算為場景公尺座標（原點=基地文化路二段 558 號）
const GEO=(lat,lon)=>[(lon-121.4766518)*100890,-(lat-25.0342874)*111320];

// 道路路徑長度與偏移查詢工具（供標線、車流與路燈共用）
function mkPath(p){const seg=[];let L=0;for(let i=0;i<p.length-1;i++){const l=Math.hypot(p[i+1][0]-p[i][0],p[i+1][2]-p[i][2]);seg.push([L,l]);L+=l}return{p,seg,L}}
function at(P_,s,off){s=((s%P_.L)+P_.L)%P_.L;let i=0;while(i<P_.seg.length-1&&s>P_.seg[i][0]+P_.seg[i][1])i++;
  const[a,b]=[P_.p[i],P_.p[i+1]],k=(s-P_.seg[i][0])/P_.seg[i][1],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);
  return{x:a[0]+dx*k-dz/l*off,y:a[1]+(b[1]-a[1])*k,z:a[2]+dz*k+dx/l*off,ry:-Math.atan2(dz,dx),up:a[1]>.5||b[1]>.5}}
