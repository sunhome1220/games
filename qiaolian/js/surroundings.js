// 周邊建物、雙北地標、學校捷運、行道樹、新北大橋、地形網格、淡江大橋、遠景夜景、煙火、車流與 YouBike 站體
/* ---------- 周邊建物 ---------- */
const topMat=M.roof;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
function bldg(x,z,w,d,h,ry){
  const F=BLD[(rnd()*BLD.length)|0];
  const m=boxF(F,w,h,d,5,3.2,'b'+BLD.indexOf(F),topMat);m.position.set(x,h/2,z);m.rotation.y=ry||0;m.castShadow=m.receiveShadow=true;S.add(m);
  if(h>40&&rnd()<.6){const r=add(new T.BoxGeometry(w*.35,4,d*.35),M.roof,x,h+2,z);r.rotation.y=ry||0}
}
function segDist(x,z,a,b){const dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t)}
const nearRoad=(x,z,r)=>ROADS.some(R=>{for(let i=0;i<R.p.length-1;i++)if(segDist(x,z,R.p[i],R.p[i+1])<R.w/2+r)return true;return false});
const SCHOOLS=[{n:'江翠國小',c:P(373,573)},{n:'文聖國小',c:P(555,745)}];
const blocked=(x,z,r)=>{
  if(Math.hypot(x-SITE.x,z-SITE.z)<60+r)return true;
  if(SCHOOLS.some(s=>Math.hypot(x-s.c[0],z-s.c[1])<85+r))return true;
  for(const[dx,dz]of[[0,0],[r,0],[-r,0],[0,r],[0,-r]]){if(inPoly(x+dx,z+dz,WATER)||GREENS.some(g=>inPoly(x+dx,z+dz,g)))return true}
  return nearRoad(x,z,r*.8);
};
const ANG=-Math.atan2(RD[1],RD[0]);
for(let x=-1300;x<1500;x+=44)for(let z=-1150;z<1350;z+=44){
  if(rnd()<.15)continue;
  const w=16+rnd()*18,d=14+rnd()*16,xx=x+rnd()*8,zz=z+rnd()*8,r=Math.max(w,d)/2;
  if(blocked(xx,zz,r))continue;
  let h=rnd()<.11?60+rnd()*50:12+rnd()*rnd()*42;
  if(Math.hypot(xx-SITE.x,zz-SITE.z)<380)h=Math.min(h,12+rnd()*30);
  const east=xx>P(1000,0)[0];
  bldg(xx,zz,w,d,h,east?0.25:(xx<-300&&zz<200?0.35:ANG));
}
// 新板特區天際線（西南約2.6公里）
[[-1180,2360,175],[-1100,2450,150],[-1260,2480,140],[-1050,2300,130],[-1300,2280,120],[-1350,2420,110]].forEach(([x,z,h])=>bldg(x,z,34,30,h,0.3));

/* ---------- 遠景：台北 101、台北雙星、台北市天際線、遠山（依實際經緯度換算） ---------- */
{// 台北 101：基座金字塔台座＋8 節「花開富貴」斗狀節＋頂部＋尖塔，總高 508 m
 const [X,Z]=GEO(25.03364,121.56447);
 const gM=new T.MeshStandardMaterial({color:0x6f9a92,roughness:.18,metalness:.75}),mM=new T.MeshStandardMaterial({color:0xb9c3c4,roughness:.4,metalness:.6});
 const sq=(rb,rt,h,y,mat)=>{const m=add(new T.CylinderGeometry(rt*Math.SQRT2,rb*Math.SQRT2,h,4),mat||gM,X,y+h/2,Z);m.rotation.y=Math.PI/4;return m};
 sq(34,29,26,0,mM);                                  // 裙樓
 sq(31,25,92,26);                                    // 1–26 層內收台座
 for(let i=0;i<8;i++){const y=118+i*33.6;sq(22,29,33.6,y);add(new T.BoxGeometry(58,.8,58),mM,X,y+33.6,Z)}   // 8 節斗狀節
 for(const s of[-1,1])for(const a of[0,1]){const c=add(new T.TorusGeometry(6,1.3,8,24),new T.MeshStandardMaterial({color:0xd4a84f,metalness:.9,roughness:.3}),X+(a?0:s*30),130,Z+(a?s*30:0));c.rotation.y=a?0:Math.PI/2}  // 如意（古錢幣）
 sq(20,17,58,387);                                   // 91–101 層
 sq(10,8,14,445,mM);
 add(new T.CylinderGeometry(.9,2.6,52,8),mM,X,459+26,Z);    // 尖塔至 508 m
 window.T101=[X,Z]}
{// 台北雙星（SOM 設計）：橢圓錐形雙塔，D1 360 m／70 層、C1 280 m／53 層，12 層銅銀色裙樓
 const tw=(lat,lon,H,rx,rz)=>{const[X,Z]=GEO(lat,lon);
   const gl=new T.MeshStandardMaterial({color:0x9db4c4,roughness:.12,metalness:.8}),cu=new T.MeshStandardMaterial({color:0xb07a4f,roughness:.35,metalness:.7});
   const pod=add(new T.CylinderGeometry(1,1.18,58,40),cu,X,29,Z);pod.scale.set(rx*1.9,1,rz*1.7);
   const t=add(new T.CylinderGeometry(.62,1,H-58,48),gl,X,58+(H-58)/2,Z);t.scale.set(rx,1,rz);
   for(let y=70;y<H-4;y+=18){const r=add(new T.CylinderGeometry(1,1,.6,48),new T.MeshStandardMaterial({color:0xd6dde2,metalness:.6,roughness:.3}),X,y,Z);const k=1-.38*(y-58)/(H-58);r.scale.set(rx*k+.3,1,rz*k+.3)}
   const cr=add(new T.CylinderGeometry(.5,.62,10,48,1,true),new T.MeshStandardMaterial({color:0xd6dde2,metalness:.7,roughness:.25,side:T.DoubleSide}),X,H-3,Z);cr.scale.set(rx,1,rz);
   return[X,Z]};
 window.TW_D1=tw(25.04885,121.51685,360,30,19);
 window.TW_C1=tw(25.04925,121.51465,280,26,17);
}
/* ---------- 周邊地標建築（高度依維基百科新北市／臺北市高樓列表；位置依地址與地圖概略換算） ---------- */
const LMK=[];
{const mat=(c,m=.6,r=.25)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r,emissive:0xffd9a0,emissiveIntensity:0}),G={blue:mat(0x5f87a6),teal:mat(0x6f9aa0),dark:mat(0x3d4652,.5,.35),light:mat(0xd9d6cf,.2,.6),gold:mat(0x9b8358,.7,.3),white:mat(0xf2f0ea,.1,.6),red:mat(0xa8423a,.1,.7),green:mat(0x3f7a5a,.2,.5),blueR:mat(0x2f5fa0,.3,.4),yellow:mat(0xd9a23c,.25,.45),redC:mat(0xb3352c,.1,.7),cream:mat(0xeadfc6,.1,.7),blueT:mat(0x1d4d9c,.15,.55),goldT:mat(0xd6b04a,.8,.3)};
 Object.values(G).forEach(m=>nightMats.push(m));
 const B=(x,z,w,d,h,m,y=0,ry=0)=>{const o=add(new T.BoxGeometry(w,h,d),m,x,y+h/2,z);o.rotation.y=ry;return o};
 // 截頭方錐（屋頂、斜牆）：底 w0×d0、頂 w1×d1
 const FR=(x,y,z,w0,d0,w1,d1,h,m)=>{const g=new T.BoxGeometry(1,1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=p.getY(i)>0;p.setXYZ(i,p.getX(i)*(t?w1:w0),(p.getY(i)+.5)*h,p.getZ(i)*(t?d1:d0))}g.computeVertexNormals();return add(g,m,x,y,z)};
 const L=(name,lat,lon,f)=>{const[x,z]=GEO(lat,lon);const top=f(x,z);LMK.push({name,x,z,top})};
 // 板橋
 L('百揚大樓（220.6 m）',25.0130,121.4663,(x,z)=>{B(x,z,40,40,190,G.blue);B(x,z,30,30,23,G.blue,190);add(new T.CylinderGeometry(.6,2,20,8),G.light,x,223,z);return 222});
 L('新巨蛋（B棟 189 m）',25.0222,121.4677,(x,z)=>{B(x-35,z-25,30,26,156,G.light);B(x+5,z-35,32,28,189,G.light);B(x+38,z,30,26,177,G.light);B(x+10,z+32,30,26,177,G.light);for(const[a,b,h]of[[-35,-25,156],[5,-35,189],[38,0,177],[10,32,177]])add(new T.SphereGeometry(10,16,8,0,Math.PI*2,0,Math.PI/2),G.teal,x+a,h,z+b);return 200});
 L('板信雙子星（183 m）',25.0123,121.4633,(x,z)=>{B(x,z,36,30,168,G.dark);B(x,z,24,20,8,G.gold,168);add(new T.CylinderGeometry(.5,1.8,14,8),G.light,x,183,z);B(x+55,z+10,30,24,123,G.light);return 186});
 L('新北市政府（140.5 m）',25.0120,121.4650,(x,z)=>{for(const s of[-1,1])B(x+s*16,z,20,46,130,G.light);B(x,z,52,46,10,G.light,130);B(x,z,12,46,22,G.white,118);return 143});
 L('板橋凱撒大飯店（141 m）',25.0140,121.4625,(x,z)=>{B(x,z,46,24,141,G.teal);return 143});
 L('板橋車站（117 m）',25.0145,121.4640,(x,z)=>{B(x,z,120,60,40,G.light);B(x,z,60,40,117,G.blueR);return 119});
 L('馥華艾美（172 m）',25.0108,121.4618,(x,z)=>{B(x,z,34,30,172,G.gold);B(x,z,24,22,6,G.white,172);return 178});
 // 三重
 L('群光電子總部（181.6 m）',25.0655,121.4598,(x,z)=>{B(x,z,44,34,170,G.blue);B(x,z,30,24,12,G.light,170);return 182});
 L('捷運三重站聯開（145 m）',25.0560,121.4850,(x,z)=>{B(x,z,34,28,145,G.teal);B(x+45,z+10,32,26,134,G.teal);B(x-40,z+15,30,26,127,G.light);return 147});
 L('麗寶之星 T1（140 m）',25.0640,121.4870,(x,z)=>{for(const[a,b,h]of[[0,0,140],[40,10,137],[-40,10,137]])B(x+a,z+b,26,26,h,G.light);return 142});
 // 新莊
 L('遠雄九五（184 m）',25.060054,121.452093,(x,z)=>{B(x,z,34,34,176,G.light);B(x,z,22,22,8,G.gold,176);return 186});
 L('宏匯 i-Tower（180.6 m）',25.0612,121.4478,(x,z)=>{B(x,z,90,70,40,G.dark);B(x,z,40,34,180,G.blue);return 182});
 L('中悅天匯（123.5 m）',25.0588,121.4505,(x,z)=>{B(x,z,30,26,123.5,G.light);return 125});
 // 臺北市
 L('新光摩天大樓（244 m）',25.0458,121.5150,(x,z)=>{B(x,z,74,36,236,G.gold);B(x,z,60,26,8,G.dark,236);return 246});
 L('總統府',25.0401,121.5119,(x,z)=>{B(x,z,140,30,22,G.red);for(const s of[-1,1])B(x+s*62,z+30,16,50,22,G.red);B(x,z,14,14,60,G.red);B(x,z,10,10,6,G.white,60);return 66});
 L('中正紀念堂（70 m）',25.0347,121.5217,(x,z)=>{   // 白色三層台基、斜牆方形主體、藍色琉璃八角攢尖雙層頂、正面朝西的大階梯
  B(x,z,84,84,4,G.white);B(x,z,74,74,4,G.white,4);B(x,z,66,66,4,G.white,8);
  for(let i=0;i<12;i++)B(x-33-i*1.6-.8,z,1.6,24,12-i,G.white);                         // 西側 89 階大階梯（示意）
  FR(x,12,z,50,50,44,44,28,G.white);B(x-23.4,z,1.4,9,13,G.dark,12);B(x-24.2,z,.8,11,1.2,G.goldT,25);
  B(x,z,52,52,2.2,G.white,40);B(x,z,52.5,52.5,.8,G.goldT,42.2);
  {const r=add(new T.CylinderGeometry(21,37,7,8),G.blueT,x,46.5,z);r.rotation.y=Math.PI/8}
  {const d=add(new T.CylinderGeometry(19,19,4.5,8),G.white,x,52.25,z);d.rotation.y=Math.PI/8;const b=add(new T.CylinderGeometry(19.3,19.3,.6,8),G.goldT,x,54.6,z);b.rotation.y=Math.PI/8}
  {const r=add(new T.ConeGeometry(27,14,8),G.blueT,x,61.9,z);r.rotation.y=Math.PI/8}
  add(new T.CylinderGeometry(.8,1.6,3,8),G.goldT,x,70,z);add(new T.SphereGeometry(1.4,10,8),G.goldT,x,72.2,z);return 74});
 L('圓山大飯店（87 m）',25.0789,121.5262,(x,z)=>{const y=40;   // 山坡上的宮殿式建築：紅柱紅牆、黃色琉璃重簷歇山頂，正面朝南
  FR(x,0,z+6,200,110,140,48,y+.2,G.green);B(x,z,128,32,8,G.redC,y);B(x,z,116,24,46,G.redC,y+8);
  for(let i=1;i<12;i++)B(x,z,117,25,.7,G.cream,y+8+i*3.8);                                // 各層白色欄杆
  for(let c=-5;c<=5;c++)B(x+c*10.6,z+12.6,1.6,1.4,46,G.redC,y+8);                          // 正面紅柱
  for(const s of[-1,1])B(x+s*48,z+12,18,6,46,G.redC,y+8);                                   // 兩翼凸出
  FR(x,y+54,z,130,38,114,26,5,G.yellow);B(x,z,106,20,6,G.redC,y+59);B(x,z,107,21,.8,G.cream,y+64.2);
  FR(x,y+65,z,120,32,82,3,15,G.yellow);B(x,z,84,2.4,1.8,G.yellow,y+80);for(const s of[-1,1])add(new T.ConeGeometry(1.2,4,6),G.goldT,x+s*42,y+83,z);
  return y+86});
 L('臺北大巨蛋',25.0436,121.5604,(x,z)=>{const d=add(new T.SphereGeometry(1,32,12,0,Math.PI*2,0,Math.PI/2),G.white,x,0,z);d.scale.set(130,60,115);return 64});
 L('美麗華摩天輪（100 m）',25.0834,121.5575,(x,z)=>{B(x,z,60,40,30,G.light);const w=add(new T.TorusGeometry(35,1.4,8,40),G.red,x,65,z);for(let i=0;i<12;i++){const s=add(new T.BoxGeometry(.6,70,.6),G.light,x,65,z);s.rotation.z=i*Math.PI/12}return 102});
 L('南山廣場（272 m）',25.0340,121.5656,(x,z)=>{add(new T.CylinderGeometry(20,32,272,4),G.teal,x,136,z).rotation.y=Math.PI/4;return 274});
 L('國泰置地廣場（212 m）',25.0366,121.5668,(x,z)=>{B(x,z,40,30,212,G.dark);return 214});
}
{const city=[];for(let i=0;i<900;i++){const a=-1.1+rnd()*2.1,r=1800+rnd()*8200,x=Math.cos(a)*r,z=Math.sin(a)*r*.9;if(x<1500||inPoly(x,z,WATER))continue;
   if(Math.hypot(x-T101[0],z-T101[1])<120||Math.hypot(x-TW_D1[0],z-TW_D1[1])<130||Math.hypot(x-TW_C1[0],z-TW_C1[1])<130||LMK.some(l=>Math.hypot(x-l.x,z-l.z)<170))continue;city.push([x,z])}
 const cg=new T.BoxGeometry(1,1,1),im=new T.InstancedMesh(cg,new T.MeshStandardMaterial({color:0xd8d6d0,roughness:.9}),city.length),o=new T.Object3D();
 city.forEach(([x,z],i)=>{const w=25+rnd()*35,h=20+rnd()*rnd()*110;o.position.set(x,h/2,z);o.scale.set(w,h,w*.8);o.updateMatrix();im.setMatrixAt(i,o.matrix)});S.add(im);
 const mt=new T.MeshStandardMaterial({color:0x6f8a78,roughness:1,flatShading:true});
 }
/* ---------- 學校、捷運 ---------- */
const white=new T.MeshStandardMaterial({color:0xf0ebe0,roughness:.8});
SCHOOLS.forEach(({c:[sx,sz]})=>{
 plane(150,150,M.walk,sx,sz,0.04).rotation.z=ANG;
 const g=plane(90,55,M.grass,sx+8,sz+10,0.06);g.rotation.z=ANG;
 const ring=new T.Mesh(new T.RingGeometry(22,27,48),M.track);ring.rotation.set(-Math.PI/2,0,ANG);ring.scale.set(1.5,1,1);ring.position.set(sx+8,.08,sz+10);S.add(ring);
 add(new T.BoxGeometry(120,16,15),white,sx-20*RD[1]*-1,8,sz-40,{ry:ANG});
});
{const [mx,mz]=P(318,718);
 for(const s of[-1,1]){const x=mx+s*NR[0]*22,z=mz+s*NR[1]*22;add(new T.BoxGeometry(10,4,6),M.glassbox,x,2,z,{ry:ANG});add(new T.BoxGeometry(10.4,.5,6.4),M.mrt,x,4.2,z,{ry:ANG})}
 add(new T.CylinderGeometry(.25,.25,6),M.dark,mx+18,3,mz+14);add(new T.BoxGeometry(2.2,2.2,.3),M.mrt,mx+18,6.5,mz+14)}
// 捷運板南線（地下，地面以藍線示意）
{const pts=smoothPts(WH.slice(1,8).map(([a,b,h])=>{const[x,z]=P(a,b);return[x,h||0,z]})).map(q=>new T.Vector3(q[0],SURF(q[1])+.15,q[2]));
 S.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0x0070bd})))}

/* ---------- 行道樹、公園樹 ---------- */
{const pts=[];
 const wh=ROADS[0].p;
 for(let i=0;i<2;i++){const a=wh[i],b=wh[i+1],L=Math.hypot(b[0]-a[0],b[2]-a[2]);
   for(let t=0;t<L;t+=11){const x=a[0]+(b[0]-a[0])*t/L,z=a[2]+(b[2]-a[2])*t/L;for(const s of[-1,1]){const px=x+s*NR[0]*15,pz=z+s*NR[1]*15;if(Math.hypot(px-SITE.x,pz-SITE.z)>62&&!inPoly(px,pz,PARK))pts.push([px,pz])}}}
 for(let du=-40;du<=40;du+=10)if(Math.abs(du)>10)pts.push(SW(du,15));
 __GTREES.forEach(([x,z])=>pts.push(__GLOCAL(x,z)));
 for(let i=0;i<40;i++){const u=rnd(),w=rnd()*(1-u);const p=[0,1].map(k=>PARK[0][k]*(1-u-w)+PARK[1][k]*u+PARK[2][k]*w);if(Math.hypot(p[0]-__PARKC[0],p[1]-__PARKC[1])>7)pts.push(p)}
 for(let i=0;i<1400;i++){const x=-1300+rnd()*2800,z=-1300+rnd()*2700;if(GREENS.some(g=>inPoly(x,z,g))&&!nearRoad(x,z,4))pts.push([x,z])}
 SCHOOLS.forEach(({c:[sx,sz]})=>{for(let i=0;i<24;i++){const a=i/24*Math.PI*2;pts.push([sx+Math.cos(a)*70,sz+Math.sin(a)*70])}});
 const n=pts.length,cg=new T.SphereGeometry(1,8,6),tg=new T.CylinderGeometry(.25,.35,1,5);
 const C=new T.InstancedMesh(cg,M.leaf,n),Tr=new T.InstancedMesh(tg,M.trunk,n),o=new T.Object3D(),col=new T.Color();
 pts.forEach(([x,z],i)=>{const s=2.6+rnd()*2.2;o.position.set(x,2.2+s*.8,z);o.scale.set(s,s*1.1,s);o.updateMatrix();C.setMatrixAt(i,o.matrix);
  col.setHSL(.26+rnd()*.06,.35+rnd()*.15,.3+rnd()*.12).convertSRGBToLinear();C.setColorAt(i,col);
  o.position.set(x,1.5,z);o.scale.set(1,3,1);o.updateMatrix();Tr.setMatrixAt(i,o.matrix)});
 C.castShadow=true;S.add(C,Tr)}


/* ---------- 新北大橋（環河快速道路，跨二重疏洪道）：倒 Y 型單塔對稱斜張橋，塔高 135.75 m，左右各 13 對鋼纜共 52 束 ---------- */
const NB={};
{road('新北大橋・重翠大橋',[[738,240,10],[780,40,16],[818,-173,20],[866,-418,16],[885,-518,0]],40);
 const C=P(818,-173),u=new T.Vector3(866-818,0,-418+173).normalize(),n=new T.Vector3(-u.z,0,u.x),c0=new T.Vector3(C[0],20,C[1]);
 const pyM=new T.MeshStandardMaterial({color:0xeeeeea,roughness:.5,emissive:0xffffff,emissiveIntensity:0});nightMats.push(pyM);NB.pyM=pyM;
 const beam=(a,b,w)=>{const m=new T.Mesh(new T.BoxGeometry(w,w,a.distanceTo(b)),pyM);m.position.copy(a).add(b).multiplyScalar(.5);m.lookAt(b);m.castShadow=true;S.add(m);return m};
 const top=new T.Vector3(C[0],136,C[1]),fork=new T.Vector3(C[0],78,C[1]);
 for(const s of[-1,1])beam(c0.clone().addScaledVector(n,s*23).setY(0),fork,4.2);
 beam(fork,top,4.6);beam(new T.Vector3(C[0],30,C[1]).addScaledVector(n,-17),new T.Vector3(C[0],30,C[1]).addScaledVector(n,17),3);
 const pts=[];for(const side of[-1,1])for(const e of[-1,1])for(let k=0;k<13;k++){const a=new T.Vector3(C[0],86+k*3.6,C[1]),b=c0.clone().addScaledVector(u,side*(22+k*13.5)).addScaledVector(n,e*19);b.y=21;pts.push(a.x,a.y,a.z,b.x,b.y,b.z)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 {const fl=new T.Mesh(new T.PlaneGeometry(520,900),M.grass);fl.rotation.x=-Math.PI/2;fl.rotation.z=Math.atan2(u.x,-u.z);fl.position.set(C[0],.04,C[1]);fl.receiveShadow=true;S.add(fl)}  // 二重疏洪道綠地
 NB.cab=new T.LineSegments(g,new T.LineBasicMaterial({color:0xf4f4f4}));S.add(NB.cab);NB.top=top}
/* ---------- 周邊山脈實際地形（AWS Terrain Tiles 高程，約 250 m 網格，範圍約 55×55 公里）：大屯山、七星山、觀音山、林口台地、南側丘陵 ---------- */
const TER={};
{const HF=TERRAIN_HF;const bin=atob(HF.B),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);const H=new Uint16Array(u8.buffer);
 const[x0,z0]=GEO(HF.la1,HF.lo0),[x1,z1]=GEO(HF.la0,HF.lo1);
 const geo=new T.PlaneGeometry(x1-x0,z1-z0,HF.NX-1,HF.NZ-1);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,cols=new Float32Array(p.count*3),c=new T.Color(),cx=(x0+x1)/2,cz=(z0+z1)/2;
 const ramp=[[0,0x7e9a5c],[150,0x5f8148],[450,0x4c6b3d],[800,0x55633f],[1100,0x7a7458]];
 for(let i=0;i<p.count;i++){let h=H[i];const wx=p.getX(i)+cx,wz=p.getZ(i)+cz;if(h<25||Math.hypot(wx,wz)<2500)h=-8;p.setY(i,h);
   let k=0;while(k<ramp.length-2&&h>ramp[k+1][0])k++;const[a0,ca]=ramp[k],[a1,cb]=ramp[k+1];c.set(ca).lerp(new T.Color(cb),Math.max(0,Math.min(1,(h-a0)/(a1-a0)))).convertSRGBToLinear();cols.set([c.r,c.g,c.b],i*3)}
 geo.setAttribute('color',new T.BufferAttribute(cols,3));geo.computeVertexNormals();
 const m=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}));m.material.__lin=1;m.position.set(cx,0,cz);S.add(m);
 TER.peak=(lat,lon)=>{const[x,z]=GEO(lat,lon);const i=Math.round((lon-HF.lo0)/(HF.lo1-HF.lo0)*(HF.NX-1)),j=Math.round((HF.la1-lat)/(HF.la1-HF.la0)*(HF.NZ-1));return[x,H[j*HF.NX+i],z]}}
/* ---------- 淡江大橋（淡水河口，單塔不對稱斜張橋，主塔 211 m，Zaha Hadid 事務所設計；位置為概略） ---------- */
const TK={};
{const[ax,az]=GEO(25.1786,121.4212),[bx,bz]=GEO(25.1705,121.4128),A=new T.Vector3(ax,0,az),B=new T.Vector3(bx,0,bz),u=B.clone().sub(A).normalize(),n=new T.Vector3(-u.z,0,u.x);
 const tM=new T.MeshStandardMaterial({color:0xf0f0ee,roughness:.4,emissive:0xffffff,emissiveIntensity:0});nightMats.push(tM);
 const L=A.distanceTo(B),py=A.clone().addScaledVector(u,175);
 const d=new T.Mesh(new T.BoxGeometry(L,2.5,24),tM);d.position.copy(A).add(B).multiplyScalar(.5).setY(22);d.rotation.y=-Math.atan2(u.z,u.x);S.add(d);
 for(const s of[-1,1]){const m=new T.Mesh(new T.CylinderGeometry(1.5,5,211,6),tM);m.position.copy(py).addScaledVector(n,s*4).setY(105);m.rotation.set(0,0,0);m.rotateOnWorldAxis(n,s*0.02);S.add(m)}
 TK.c=py;TK.u=u}
/* ---------- 夜間燈光：101 依星期換色（一紅、二橙、三黃、四綠、五藍、六靛、日紫），雙星為示意 ---------- */
const NL=new T.Group();NL.visible=false;S.add(NL);
{const day=new Date(Date.now()+8*3600e3).getUTCDay(),col=[0x9b5cff,0xff3a3a,0xff8c1a,0xffd422,0x3ee06a,0x2f8bff,0x4b5bff][day];
 const lm=new T.LineBasicMaterial({color:col,fog:false}),wm=new T.LineBasicMaterial({color:0xfff2d8,fog:false}),seg=[];
 const X=T101[0],Z=T101[1],sqL=(r,y)=>{const c=[[r,r],[r,-r],[-r,-r],[-r,r]];for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4];seg.push(X+a[0],y,Z+a[1],X+b[0],y,Z+b[1])}};
 for(let i=0;i<8;i++){const y=118+i*33.6;for(const[sx,sz]of[[1,1],[1,-1],[-1,1],[-1,-1]])seg.push(X+sx*22,y,Z+sz*22,X+sx*29,y+33.6,Z+sz*29);sqL(29,y+33.6);sqL(22,y)}
 for(const[sx,sz]of[[1,1],[1,-1],[-1,1],[-1,-1]])seg.push(X+sx*25,26,Z+sz*25,X+sx*31,118-92,Z+sz*31),seg.push(X+sx*20,387,Z+sz*20,X+sx*17,445,Z+sz*17);
 sqL(25,118);sqL(17,445);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(seg,3));NL.add(new T.LineSegments(g,lm));
 const sp=new T.BufferGeometry();sp.setAttribute('position',new T.Float32BufferAttribute([X,459,Z,X,510,Z],3));NL.add(new T.LineSegments(sp,wm));
 for(const[[X2,Z2],H,rx,rz]of[[TW_D1,360,30,19],[TW_C1,280,26,17]]){for(let y=70;y<H-4;y+=18){const k=1-.38*(y-58)/(H-58),pts=[];for(let a=0;a<=48;a++){const t=a/48*Math.PI*2;pts.push(new T.Vector3(X2+Math.cos(t)*(rx*k+.4),y,Z2+Math.sin(t)*(rz*k+.4)))}NL.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),wm))}
   const pts=[];for(let a=0;a<=48;a++){const t=a/48*Math.PI*2;pts.push(new T.Vector3(X2+Math.cos(t)*rx*.62,H+1,Z2+Math.sin(t)*rz*.62))}NL.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0xbfe6ff,fog:false})))}
 NL.userData.col=col}
/* ---------- 煙火模擬：台北 101、大稻埕、淡江大橋（依實際位置與高度；地形與建物會遮擋） ---------- */
const FW={on:false,pool:[],shows:[],t101:0};
{const N=150;for(let i=0;i<110;i++){const g=new T.BufferGeometry(),pos=new Float32Array(N*3);g.setAttribute('position',new T.BufferAttribute(pos,3));
  const m=new T.PointsMaterial({size:20,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false});const p=new T.Points(g,m);p.visible=false;p.frustumCulled=false;S.add(p);
  const dir=[],rnd=[];for(let k=0;k<N;k++){const z=Math.random()*2-1,a=Math.random()*Math.PI*2,r=Math.sqrt(1-z*z),s=.75+Math.random()*.25;dir.push(r*Math.cos(a)*s,z*s,r*Math.sin(a)*s);rnd.push(Math.random(),Math.random())}
  FW.pool.push({p,g,pos,dir,rnd,t:9,life:2.6})}
 const[dx0,dz0]=GEO(25.0560,121.5058),[dx1,dz1]=GEO(25.0628,121.5076);
 FW.shows=[
  {rate:3,pick:()=>{const t=Math.random();return[dx0+(dx1-dx0)*t+(Math.random()-.5)*60,140+Math.random()*140,dz0+(dz1-dz0)*t,55+Math.random()*55]}},
  {rate:4,pick:()=>{const s=(Math.random()-.5)*1100;const c=TK.c.clone().addScaledVector(TK.u,s);return[c.x+(Math.random()-.5)*150,150+Math.random()*200,c.z+(Math.random()-.5)*150,70+Math.random()*60]}}];
 // mode: burst 球形爆開／jet 由大樓角往外水平噴射的彗星流／fall 沿樓層邊緣落下的金色瀑布
 FW.spawn=(x,y,z,R,o={})=>{const b=FW.pool.find(b=>b.t>=b.life);if(!b)return;b.c=[x,y,z];b.R=R;b.t=0;b.p.visible=true;b.mode=o.mode||'burst';b.ax=o.ax||[1,0,0];b.life=o.life||2.6;
   const c=b.p.material.color;if(o.col!=null)c.set(o.col);else c.setHSL(Math.random(),1,.6);c.convertSRGBToLinear();
   b.p.material.size=Math.max(6,Math.hypot(x-cam.position.x,z-cam.position.z)*.0028)*(o.sz||R/60)};
 const GOLD=0xffc65a,SILV=0xf4f6ff,X=()=>T101[0],Z=()=>T101[1];
 const corners=[[1,1],[1,-1],[-1,-1],[-1,1]];
 const secY=i=>118+i*33.6+30;   // 每節上緣（斗口最寬處）
 const jetSec=(i,col)=>{for(const[sx,sz]of corners)for(const[ax,az]of[[sx,0],[0,sz]])FW.spawn(X()+sx*29,secY(i),Z()+sz*29,90,{mode:'jet',ax:[ax,.12,az],col,life:2.2,sz:.9})};
 const fallSec=(i,col)=>{for(const[sx,sz]of corners)FW.spawn(X()+sx*29,secY(i),Z()+sz*29,58,{mode:'fall',ax:sx*sz>0?[0,0,-sz]:[-sx,0,0],col,life:3.4,sz:.7})};
 const burstSec=(i,col,R)=>{for(const[sx,sz]of corners)FW.spawn(X()+sx*(36+Math.random()*10),secY(i)+Math.random()*10,Z()+sz*(36+Math.random()*10),R||28,{col,sz:.8})};
 // 倒數與年份：101 外牆 LED 字幕
 const txt=(s)=>{const cv=document.createElement('canvas');cv.width=256;cv.height=128;const x=cv.getContext('2d');x.font='900 96px "Noto Sans TC",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.shadowColor='#ffd27a';x.shadowBlur=18;x.fillText(s,128,68);return new T.CanvasTexture(cv)};
 FW.sign=new T.Sprite(new T.SpriteMaterial({map:txt(''),fog:false,transparent:true,depthWrite:false}));FW.sign.scale.set(64,32,1);FW.sign.visible=false;S.add(FW.sign);
 const setSign=s=>{FW.sign.material.map.dispose();FW.sign.material.map=txt(s);FW.sign.visible=!!s};
 const yr=String(new Date(Date.now()+8*3600e3).getUTCFullYear()+1);
 // 101 跨年煙火節目（循環 52 秒）：倒數 10→1 → 由下而上逐節噴射 → 金色瀑布 → 全塔齊放＋年份 → 尖塔壓軸
 const EV=[];
 for(let k=0;k<10;k++)EV.push([k,()=>setSign(String(10-k))]);
 EV.push([10,()=>setSign('')]);
 for(let i=0;i<8;i++){EV.push([10+i*1.4,()=>{jetSec(i,i%2?SILV:GOLD);burstSec(i,null,24)}]);EV.push([10.7+i*1.4,()=>jetSec(i,i%2?GOLD:SILV)])}
 for(let i=7;i>=0;i--)EV.push([22+(7-i)*.5,()=>jetSec(i,null)]);
 for(let k=0;k<5;k++)EV.push([26+k*1.2,()=>{for(let i=0;i<8;i++)fallSec(i,GOLD)}]);
 EV.push([28,()=>setSign(yr)]);
 for(let k=0;k<14;k++)EV.push([32+k*.45,()=>{const i=Math.floor(Math.random()*8);burstSec(i,null,34);jetSec(Math.floor(Math.random()*8),SILV)}]);
 for(let k=0;k<6;k++)EV.push([38.5+k*.35,()=>{for(let j=0;j<3;j++)FW.spawn(X()+(Math.random()-.5)*40,470+Math.random()*80,Z()+(Math.random()-.5)*40,70+Math.random()*30,{col:[GOLD,SILV,null][j],sz:1.1})}]);
 EV.push([44,()=>setSign('')]);
 EV.sort((a,b)=>a[0]-b[0]);FW.LEN=52;FW.EV=EV;
 FW.tick=dt=>{if(FW.on){for(const s of FW.shows){s.acc=(s.acc||0)+dt*s.rate;while(s.acc>1){s.acc-=1;const q=s.pick();FW.spawn(...q)}}
     const t0=FW.t101;FW.t101=(FW.t101+dt)%FW.LEN;const t1=FW.t101;for(const[a,f]of FW.EV)if(t1>=t0?(a>t0&&a<=t1):(a>t0||a<=t1))f();
     const d=Math.hypot(T101[0]-cam.position.x,T101[1]-cam.position.z);FW.sign.position.set(T101[0]+(cam.position.x-T101[0])/d*31,302,T101[1]+(cam.position.z-T101[1])/d*31);FW.sign.scale.set(46,23,1)}
   else if(FW.sign.visible)FW.sign.visible=false;
   for(const b of FW.pool){if(b.t>=b.life){b.p.visible=false;continue}b.t+=dt;const t=b.t,R=b.R,P=b.pos,D=b.dir,Q=b.rnd,c=b.c,a=b.ax;
     if(b.mode==='burst'){const k=1-Math.exp(-3.2*t),drop=.5*R*.35*t*t;for(let i=0,j=0;i<D.length;i+=3,j+=2){P[i]=c[0]+D[i]*R*k;P[i+1]=c[1]+D[i+1]*R*k-drop;P[i+2]=c[2]+D[i+2]*R*k}}
     else if(b.mode==='jet'){for(let i=0,j=0;i<D.length;i+=3,j+=2){const s=Math.max(0,Math.min(1.2,t*1.3-Q[j]*.9)),sp=.12;P[i]=c[0]+(a[0]+D[i]*sp)*R*s;P[i+1]=c[1]+(a[1]+D[i+1]*sp)*R*s-6*s*s;P[i+2]=c[2]+(a[2]+D[i+2]*sp)*R*s}}
     else{for(let i=0,j=0;i<D.length;i+=3,j+=2){const tt=Math.max(0,t-Q[j+1]*1.2),u=Q[j]-.5;P[i]=c[0]+a[0]*u*R+D[i]*1.5;P[i+1]=c[1]-.5*9*tt*tt;P[i+2]=c[2]+a[2]*u*R+D[i+2]*1.5}}
     b.g.attributes.position.needsUpdate=true;b.p.material.opacity=Math.max(0,1-Math.pow(t/b.life,1.6))*(t<.08?t/.08:1)*(b.mode==='fall'?.75+.25*Math.sin(t*40+c[1]):b.mode==='jet'?.7:1)}}}
/* ---------- 車流（文化路／華江橋、台64） ---------- */
const PATHS=[mkPath(ROADS[0].p),mkPath(ROADS.find(r=>r.name==='台64').p)];
const cars=[];
{const ext=(pts,d)=>{const g=new T.ExtrudeGeometry(new T.Shape(pts.map(p=>new T.Vector2(...p))),{depth:d,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:2});g.translate(0,0,-d/2);return g};
 const SEDAN={body:ext([[-2.25,.32],[2.25,.32],[2.3,.62],[2.15,.82],[1.0,.92],[.45,1.38],[-1.05,1.42],[-1.75,.98],[-2.3,.9]],1.66),
   glass:ext([[.92,.95],[.42,1.33],[-1.0,1.37],[-1.62,1.0]],1.7),wx:[1.45,-1.45],r:.33};
 const SUV={body:ext([[-2.3,.38],[2.3,.38],[2.35,.75],[2.1,1.0],[1.3,1.1],[.9,1.68],[-2.2,1.72],[-2.35,1.0]],1.78),
   glass:ext([[1.22,1.12],[.86,1.6],[-2.1,1.63],[-2.2,1.12]],1.82),wx:[1.5,-1.5],r:.38};
 const BUS={body:new T.BoxGeometry(11,2.7,2.5).translate(0,1.75,0),glass:new T.BoxGeometry(10.6,.9,2.56).translate(.1,2.35,0),wx:[3.6,-3.4],r:.5};
 const tire=new T.CylinderGeometry(1,1,.28,16).rotateX(Math.PI/2),rim=new T.CylinderGeometry(.6,.6,.3,10).rotateX(Math.PI/2);
 const tM=new T.MeshStandardMaterial({color:0x151515,roughness:.9}),rM=new T.MeshStandardMaterial({color:0xb8bcc0,metalness:.9,roughness:.3}),
   gM=new T.MeshStandardMaterial({color:0x1a2430,roughness:.05,metalness:.8}),hM=new T.MeshStandardMaterial({color:0xfff6e0,emissive:0xfff2cc,emissiveIntensity:0}),
   rlM=new T.MeshStandardMaterial({color:0xaa1010,emissive:0xff2020,emissiveIntensity:0});
 const lamp=new T.BoxGeometry(.08,.14,.42);
 const cols=[0xf2f2f0,0x1d1f22,0xa9aeb3,0x7d1414,0x1c355e,0x5a6168,0xd9d5cc,0x2f4a3a];
 const bodyMats=cols.map(c=>new T.MeshPhysicalMaterial({color:c,roughness:.3,metalness:.25,clearcoat:1,clearcoatRoughness:.1})),busMat=new T.MeshStandardMaterial({color:0x2a6fb0,roughness:.4,metalness:.3});
 function car(i){const K=i%11===0?BUS:(i%3===0?SUV:SEDAN),g=new T.Group(),half=K===BUS?1.25:(K===SUV?.89:.83);
  const b=new T.Mesh(K.body,K===BUS?busMat:bodyMats[i%cols.length]);b.castShadow=true;g.add(b);g.add(new T.Mesh(K.glass,gM));
  for(const x of K.wx)for(const z of[-half,half]){const t=new T.Mesh(tire,tM);t.scale.set(K.r,K.r,1);t.position.set(x,K.r,z);g.add(t);const r=new T.Mesh(rim,rM);r.scale.set(K.r,K.r,1);r.position.set(x,K.r,z);g.add(r)}
  const L=K===BUS?5.5:(K===SUV?2.38:2.33),hy=K===BUS?.9:(K===SUV?.82:.66);
  for(const z of[-half+.3,half-.3]){const h=new T.Mesh(lamp,hM);h.position.set(L,hy,z);g.add(h);const r=new T.Mesh(lamp,rlM);r.position.set(-L,hy,z);g.add(r)}
  return g}
 nightMats.push(hM,rlM);
 for(let i=0;i<64;i++){const pth=PATHS[i<42?0:1],dir=i%2?1:-1,lane=(pth===PATHS[1]?[3.6,7.4,10.8][i%3]*.8:(dir*window.__WPS.sg>0?[2.1,5.1,8.1,11.1][(i>>1)%4]:[2.6,6.6,10.7][(i>>1)%3])),m=car(i);
  S.add(m);cars.push({m,pth,dir,off:dir*lane,s:rnd()*pth.L,v:(i%11===0?8:10)+rnd()*6})}
 }
const lampMat=new T.MeshBasicMaterial({color:0xffe2a8});
let lamps;
{const g=new T.SphereGeometry(.7,6,4),im=new T.InstancedMesh(g,lampMat,900),o=new T.Object3D();let i=0;
 for(const R of ROADS)for(const s of[-1,1]){const pp=mkPath(R.p);for(let t=0;t<pp.L&&i<900;t+=34){const q=at(pp,t,s*(R.w/2+.5));o.position.set(q.x,q.y+(q.up?8:9),q.z);o.updateMatrix();im.setMatrixAt(i++,o.matrix)}}
 im.count=i;im.visible=false;S.add(im);lamps=im}

const YB=new T.Group(),YBP=[];YB.visible=true;S.add(YB);
{const yel=new T.MeshStandardMaterial({color:0xf5b400,roughness:.5,emissive:0xf5b400,emissiveIntensity:0}),
   gry=new T.MeshStandardMaterial({color:0x9aa0a6,roughness:.5,metalness:.4}),
   halo=new T.MeshBasicMaterial({color:0xf5b400,transparent:true,opacity:.35,depthWrite:false}),
   hNew=new T.MeshBasicMaterial({color:0x35c46a,transparent:true,opacity:.4,depthWrite:false});
 nightMats.push(yel);
 const postG=new T.BoxGeometry(.12,.9,.25),N=YBS.reduce((a,s)=>a+Math.min(s[3],40),0),pi=new T.InstancedMesh(postG,gry,N),o=new T.Object3D();let k=0;
 // 站點座標多半落在路口中心：推到最近道路的人行道上，柱列與道路平行
 const snap=(x,z)=>{let best=null;for(const R of ROADS){for(let i=0;i<R.p.length-1;i++){const a=R.p[i],b=R.p[i+1];if(a[1]>.5||b[1]>.5)continue;const dx=b[0]-a[0],dz=b[2]-a[2],L2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/L2)),px=a[0]+dx*t,pz=a[2]+dz*t,dd=Math.hypot(x-px,z-pz);
   if(!best||dd-R.w/2<best.e)best={e:dd-R.w/2,px,pz,dx,dz,w:R.w}}}
  if(!best||best.e>4)return[x,z,Math.atan2(x,z)];const L=Math.hypot(best.dx,best.dz),nx=-best.dz/L,nz=best.dx/L;let sg=Math.sign((x-best.px)*nx+(z-best.pz)*nz);
  if(Math.hypot(x-best.px,z-best.pz)<1.5)sg=Math.sign((SITE.x-best.px)*nx+(SITE.z-best.pz)*nz)||1;const o=best.w/2+4.5;return[best.px+nx*o*sg,best.pz+nz*o*sg,-Math.atan2(best.dz,best.dx)]};
 for(const[n,la,lo,c,d]of YBS){const[x0,z0]=GEO(la,lo),[x,z,ry]=snap(x0,z0);YBP.push([x,z]);const isNew=d>='2025',m=Math.min(c,40),L=m*.42;
  const st=new T.Group();st.position.set(x,0,z);st.rotation.y=ry;YB.add(st);
  const hr=new T.Mesh(new T.CircleGeometry(7,32),isNew?hNew:halo);hr.rotation.x=-Math.PI/2;hr.position.y=.3;hr.renderOrder=2;st.add(hr);
  const base=new T.Mesh(new T.BoxGeometry(L,.08,.5),gry);base.position.y=.04;st.add(base);
  for(let i=0;i<m;i++){o.position.set(x,0,z);o.rotation.set(0,ry,0);o.translateX(-L/2+.21+i*.42);o.translateY(.45);o.updateMatrix();pi.setMatrixAt(k++,o.matrix)}
  const pole=new T.Mesh(new T.CylinderGeometry(.08,.08,4.2,8),gry);pole.position.set(-L/2-.8,2.1,0);st.add(pole);
  const sg=new T.Mesh(new T.BoxGeometry(1.4,1,.12),yel);sg.position.set(-L/2-.8,3.9,0);st.add(sg)}
 pi.count=k;YB.add(pi)}
