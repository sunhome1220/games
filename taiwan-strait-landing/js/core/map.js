'use strict';
// coordinates may be negative: columns COL0..COL1-1, rows ROW0..ROW1-1 (original Taiwan coordinates are unchanged)
// 遊戲格是舊版格子（粗格，R=26，約 40 km）的 FG×FG 細分（FG 見下方 KM_HEX）；舊座標系（粗格）仍用於地形來源與外圍示意區
// 第 3b 階段：遊戲格往東延伸到約 128.5°E（粗格 OC1 16→30、細格 COL1 33→61），讓美航艦能在共軍艦射反艦飛彈射程外作戰；
// 預設畫面（縮放 100%）仍以原本的台灣範圍（OC1V）為準，東側要捲動或縮小才看得到
const OC0=-1, OC1=30, OC1V=16, OR0=-2, OR1=16, OR=26, OW=Math.sqrt(3)*OR, OPAD=6;
const OVBW=OW*(OC1V-OC0)+OW/2+OPAD*2, OVBH=1.5*OR*(OR1-OR0-1)+2*OR+OPAD*2+12;
const KS=16/(OR/2); // 畫面縮放：細格像素＝舊座標系像素 × KS
// 細格＝舊粗格（約 40 km）切成 FG×FG；FG 由每格公里數決定（20 km→2、10 km→4）
const KM_HEX=10;
const FG=Math.round(40/KM_HEX);
const R=OR/FG*KS, W=Math.sqrt(3)*R, PAD=6, HPX=KS*OW/FG; // HPX：相鄰格中心的像素距離
const OX0=1.5*OW+OPAD, OY0=4*OR+OPAD; // 細格中心在舊座標系中的原點
const COL0=FG*OC0-1, COL1=FG*OC1+1, ROW0=FG*OR0, ROW1=FG*OR1; // 細格索引範圍（涵蓋整個粗格範圍）
const VBW=OVBW*KS, VBH=OVBH*KS, GVBW=(OW*(OC1-OC0)+OW/2+OPAD*2)*KS; // GVBW＝整個遊戲格的寬度
const oCenter=(c,r)=>[OW*(c-OC0+.5*(r&1))+OW/2+OPAD,(r-OR0)*1.5*OR+OR+OPAD];
// 外圍示意區（僅縮小時可見，不參與遊戲）：左／右／上／下的延伸量（舊座標系 px）
const oMX0=330, oMX1=760, oMY0=720, oMY1=400;
const MX0=oMX0*KS, MX1=oMX1*KS, MY0=oMY0*KS, MY1=oMY1*KS, EVBW=VBW+MX0+MX1, EVBH=VBH+MY0+MY1, EXT=EVBW/VBW;
// 地圖尺度：每格（相鄰格中心距離）約幾公里。射程、移動、距離一律用公里寫，再用 kmH() 換成格數；要改格子大小只改 KM_HEX（地形與地點座標另需重建）
const kmH=km=>km/KM_HEX;
const K=(c,r)=>c+','+r;
const $=s=>document.querySelector(s);
let GEN=0; // 每次重新開局加一：舊的非同步流程（動畫等待中）不會再接續執行
const sleep=ms=>S&&S.rec?Promise.resolve():(g=>new Promise(r=>setTimeout(()=>{if(g===GEN)r();},(typeof FXOFF!=='undefined'&&FXOFF?0:ms*(S&&S.speed||1)))))(GEN); // 關閉動畫時不停頓（仍讓出一次事件迴圈，畫面不會凍結）
const NR=Math.random.bind(Math); // 原生亂數：只給動畫用，不吃種子，讓同一個戰局碼在不同機器上走同樣的結果
let SEEDF=null,RNGA=0; // RNGA：亂數產生器目前的位置（存檔時一起存，讀檔後接著同一條亂數序列）
function seedRng(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19;}
  RNGA=(h^h>>>16)>>>0;SEEDF=()=>{RNGA=(RNGA+0x6D2B79F5)>>>0;let t=RNGA;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};Math.random=SEEDF;}
const newSeed=()=>Math.floor(NR()*0x7fffffff).toString(36).toUpperCase().padStart(6,'0');
// 電腦決策的平手判定（取代評分裡的 Math.random）：依鍵與回合算出固定的 0～1 值，不吃戰局種子，同樣的局面永遠得到同樣的選擇
const HJ=key=>{let h=2166136261^((typeof S!=='undefined'&&S&&S.turn)||0)*2654435761;for(const ch of String(key)){h=Math.imul(h^ch.charCodeAt(0),16777619);}h^=h>>>13;h=Math.imul(h,1274126177);return ((h^h>>>16)>>>0)/4294967296;};
// 依權重的固定選擇（取代「依權重擲骰」）：每次評估把各選項的權重比例加進累計值，選累計最高的、再扣 1（平滑加權輪替）。
//  不擲骰、不吃戰局種子；同一個決策重複評估時，各選項出現的比例符合原本的權重；只評估一次時就是權重最高的選項。
function wDet(ws,key){const t=ws.reduce((a,x)=>a+Math.max(0,x[1]),0)||1;let best=null,bv=-1e9;
  for(const [id,w] of ws){const k='w:'+key+':'+id;ACC[k]=(ACC[k]||0)+Math.max(0,w)/t;if(ACC[k]>bv){bv=ACC[k];best=id;}}
  ACC['w:'+key+':'+best]-=1;return best;}
const d6=()=>1+Math.floor(NR()*6); // 只給擲骰動畫用，不吃戰局種子
// 命中判定：基礎命中率 p 由武器與條件決定，骰子只帶來有限的運氣起伏（相對 ±22%，上限 100%）。
const LUCK=.22;let LAST={p:.5,r:3,pe:.5,hit:false};
const pNeed=need=>Math.max(.03,Math.min(.97,(7-need)/6)); // 舊的門檻 → 基礎命中率
// 固定規則的命中判定（不擲骰）：把命中率累積起來，累積滿 1 就命中——10 發 90% 剛好中 9 發，3 發 33% 中 1 發，零頭留到下一次
const ACC={};
function hitP(p,key){const k=key||'x';p=Math.max(0,Math.min(1,p));let a=(ACC[k]===undefined?.5:ACC[k])+p,h=false;if(a>=1){a-=1;h=true;}ACC[k]=a;LAST={p,r:'—',L:0,pe:p,hit:h,det:true};return h;}
function takeInt(ev,key){const k=key||'x';const a=(ACC[k]===undefined?.5:ACC[k])+ev,n=Math.floor(a);ACC[k]=a-n;return n;}
// 「成功機率」＝這次攻擊造成一次效果（扣 1 步、基地受損一級）的機率，已含武器命中與目標分散、掩蔽的折扣
const stepOdds=(u,p)=>(plainT()?'打掉約 '+lossTxt(u,1):'打掉 1 步')+(['amph','mar','arm','abn','aas','inf','tank','res'].includes(u.type)?'（約一個營）':'')+'的機率 <b>'+Math.round(p*100)+'%</b>；目標剩 '+(plainT()?pctU(u)+'% 戰力':u.hp+' 步');
const lastTxt=()=>LAST.det?'成功機率 '+Math.round(LAST.p*100)+'%（固定規則）':'基礎 '+Math.round(LAST.p*100)+'%・運氣 '+((LAST.pe-LAST.p)>=0?'+':'')+Math.round((LAST.pe-LAST.p)*100)+'%（擲 '+LAST.r+'）→ '+Math.round(LAST.pe*100)+'%';
const SIDE={atk:'攻方',def:'守方'};
const TERN={sea:'海域',main:'大陸',plain:'平原',city:'城市',mtn:'山地',port:'港口',air:'機場'};

const TYPES={
  amph:{n:'兩棲合成旅',s:'兩棲',atk:3,def:3,mv:kmH(80),hp:3},
  mar:{n:'陸戰旅',s:'陸戰',atk:3,def:3,mv:kmH(80),hp:3},
  abn:{n:'空降旅',s:'空降',atk:3,def:2,mv:kmH(80),hp:2},
  aas:{n:'空中突擊旅（直升機機降）',s:'機降',atk:3,def:2,mv:kmH(80),hp:2},
  arm:{n:'重型合成旅',s:'裝甲',atk:5,def:3,mv:kmH(120),hp:3},
  inf:{n:'聯兵旅',s:'步兵',atk:2,def:3,mv:kmH(80),hp:3},
  tank:{n:'裝甲旅',s:'裝甲',atk:4,def:3,mv:kmH(120),hp:3},
  res:{n:'後備旅',s:'後備',atk:2,def:2,mv:kmH(80),hp:2},
  ssm:{n:'岸置反艦飛彈',s:'飛彈',atk:0,def:1,mv:kmH(80),hp:2},
  hmr:{n:'海馬士火箭砲（HIMARS）',s:'海馬士',atk:0,def:1,mv:kmH(80),hp:2},
  mlrs:{n:'雷霆2000多管火箭',s:'雷霆',atk:0,def:1,mv:kmH(80),hp:2},
  cga:{n:'海巡艦隊（海洋委員會海巡署）',s:'海巡',atk:0,def:1,mv:kmH(120),hp:2},
  ccg:{n:'海警與海上民兵船隊',s:'海警',atk:0,def:1,mv:kmH(120),hp:2},
  dd:{n:'共軍護航艦',s:'護航',atk:2,def:1,mv:kmH(120),hp:2},
  cv:{n:'共軍航艦群',s:'航艦',atk:0,def:2,mv:kmH(120),hp:3},
  csg:{n:'美軍航艦打擊群',s:'美航艦',atk:0,def:3,mv:kmH(120),hp:3},
  d55:{n:'055 型驅逐艦',s:'055',atk:0,def:2,mv:kmH(120),hp:2},
  ssn:{n:'美軍 攻擊潛艦',s:'SSN',atk:0,def:1,mv:kmH(120),hp:2},
  nme:{n:'美陸戰隊 NMESIS 反艦飛彈',s:'NMESIS',atk:0,def:1,mv:0,hp:2},
  mdt:{n:'美陸軍 堤豐（多域特遣隊）',s:'堤豐',atk:0,def:1,mv:0,hp:2},
  tak:{n:'美軍 戰鬥支援艦',s:'補給',atk:0,def:1,mv:kmH(120),hp:2},
  ddh:{n:'海自 出雲級直升機護衛艦',s:'出雲',atk:0,def:2,mv:kmH(120),hp:2},
  jdg:{n:'海自 神盾護衛艦（摩耶級／愛宕級）',s:'神盾',atk:0,def:2,mv:kmH(120),hp:2},
  jdd:{n:'海自 通用護衛艦（代表其餘 5 艘）',s:'護衛艦',atk:0,def:1,mv:kmH(120),hp:2},
  d52:{n:'052D 型驅逐艦',s:'052D',atk:0,def:2,mv:kmH(120),hp:2},
  f54:{n:'054A 型護衛艦',s:'054A',atk:0,def:1,mv:kmH(120),hp:1},
  cg:{n:'提康德羅加級巡洋艦',s:'巡洋艦',atk:0,def:2,mv:kmH(120),hp:2},
  ddg:{n:'柏克級驅逐艦',s:'神盾艦',atk:0,def:2,mv:kmH(120),hp:2},
  ff:{n:'守方艦艇群（巡防艦、飛彈快艇）',s:'艦艇',atk:0,def:1,mv:kmH(120),hp:2},
  hk:{n:'海鯤潛艦',s:'潛艦',atk:0,def:1,mv:kmH(120),hp:2},
  sam:{n:'防空飛彈營',s:'防空',atk:0,def:1,mv:0,hp:2},
  heli:{n:'攻擊直升機部隊',s:'直升機',atk:0,def:1,mv:0,hp:2},
  psub:{n:'共軍潛艦群',s:'潛艦',atk:0,def:1,mv:kmH(120),hp:2},
  lst:{n:'兩棲艦群',s:'兩棲艦',atk:0,def:1,mv:kmH(120),hp:2},
  ro:{n:'滾裝船團',s:'滾裝',atk:0,def:1,mv:kmH(80),hp:4}, // 預設 4 艘；實際依載運的旅型（輕型旅 4 艘、重型旅 10 艘，★推估）在裝船時設定，hp＝剩餘船數、mhp＝總船數
  cvy:{n:'補給船團',s:'補給',atk:0,def:1,mv:kmH(80),hp:2}, // 滾裝客貨輪比軍艦慢：每回合最多航行 2 個舊格
  fob:{n:'灘頭補給站',s:'補給站',atk:0,def:2,mv:0,hp:3}
};
const WEATHER={
  good:{id:'good',n:'良好',sea:kmH(100),air:true,fire:0},
  fair:{id:'fair',n:'普通',sea:kmH(80),air:true,fire:0},
  bad:{id:'bad',n:'惡劣',sea:kmH(40),air:false,fire:-2}
};


/* ---------- map ---------- */
const TERC={}; // 舊版粗格地形（作為細格與外圍示意區的來源）
for(let r=OR0;r<OR1;r++)for(let c=OC0;c<OC1;c++)TERC[K(c,r)]={c,r,k:K(c,r),t:'sea',isl:null};
const COAST=[4,4,3,3,3,3,4,3,3,3,2,2,2,1,1,1,1,1]; // coast column per row, starting at OR0
for(let r=OR0;r<OR1;r++)for(let c=OC0;c<=COAST[r-OR0];c++)Object.assign(TERC[K(c,r)],{t:'main',isl:'CN'});
[[3,3,'port','福州'],[4,4,'port','平潭'],[2,4,'air','龍田'],[3,7,'port','泉州'],[2,9,'port','廈門'],
 [4,-2,'port','寧波'],[1,15,'port','汕頭'],[2,2,'air','長樂'],[2,6,'air','惠安'],
 [2,-1,'air','櫟社'],[2,0,'air','路橋'],[2,1,'air','龍灣'],[1,3,'air','武夷山'],[1,5,'air','連城'],[1,8,'air','龍海'],[1,9,'air','高崎'],[1,12,'air','潮汕']]
  .forEach(([c,r,t,n])=>Object.assign(TERC[K(c,r)],{t,name:n}));
const TW=[
 [11,1,'plain','淡水'],[12,1,'port','基隆'],
 [10,2,'plain','林口'],[11,2,'city','台北'],[12,2,'mtn'],
 [10,3,'air','桃園機場'],[11,3,'city','桃園'],[12,3,'mtn'],[13,3,'plain','宜蘭'],
 [9,4,'city','新竹'],[10,4,'plain','湖口'],[11,4,'mtn'],[12,4,'mtn'],[13,4,'plain',null,1],
 [9,5,'plain','苗栗'],[10,5,'plain'],[11,5,'mtn'],[12,5,'mtn'],[13,5,'plain',null,1],
 [9,6,'port','台中港'],[10,6,'city','台中'],[11,6,'mtn'],[12,6,'mtn'],[13,6,'port','花蓮'],
 [9,7,'plain','彰化',null,0,1],[10,7,'plain'],[11,7,'mtn'],[12,7,'mtn'],[13,7,'plain',null,1],
 [9,8,'plain','雲林',null,0,1],[10,8,'city','嘉義'],[11,8,'mtn'],[12,8,'mtn'],[13,8,'plain',null,1],
 [9,9,'city','台南'],[10,9,'plain'],[11,9,'mtn'],[12,9,'city','台東',1],
 [10,10,'port','高雄'],[11,10,'mtn'],[12,10,'plain',null,1],
 [10,11,'plain','屏東'],[11,11,'mtn'],
 [11,12,'plain','恆春']
];
TW.forEach(([c,r,t,n,cl,mud])=>Object.assign(TERC[K(c,r)],{t,name:n||null,cliff:!!cl,mud:!!mud,isl:'TW'}));
[[7,8,'port','馬公'],[7,9,'plain','澎湖']].forEach(([c,r,t,n])=>Object.assign(TERC[K(c,r)],{t,name:n,isl:'PH'}));

// 細格地形：每個粗格細分成 2×2，名稱／港口／機場只留在中心細格
const TER={};
// 地形是載入後就不變的：「符合條件的格子清單」第一次用到時算一次、之後直接用（每次重畫都掃 9,000 格太浪費）；條件只能看地形，不能看 S 的狀態
const terList=(()=>{const m={};return (key,fn)=>m[key]||(m[key]=Object.values(TER).filter(fn));})();
for(let r=ROW0;r<ROW1;r++)for(let c=COL0;c<COL1;c++)TER[K(c,r)]={c,r,k:K(c,r),t:'sea',isl:null};
(function(){
  const cells=Object.values(TERC),cp=cells.map(h=>oCenter(h.c,h.r));
  for(const h of Object.values(TER)){
    const x=OW/FG*(h.c+.5*(h.r&1))+OX0,y=1.5*OR/FG*h.r+OY0;let bi=0,bd=1e18;
    for(let i=0;i<cells.length;i++){const dx=cp[i][0]-x,dy=cp[i][1]-y,d=dx*dx+dy*dy;if(d<bd){bd=d;bi=i;}}
    const q=cells[bi],ctr=(h.c===FG*q.c+(q.r&1)*FG/2&&h.r===FG*q.r);
    h.t=q.t;h.isl=q.isl;h.cliff=!!q.cliff;h.mud=!!q.mud;h.name=null;h.pc=q.c;h.pr=q.r;
    if(q.t==='port'||q.t==='air'){if(ctr)h.name=q.name||null;else{h.t='plain';}}
    else if(ctr)h.name=q.name||null;
  }
})();
// 粗格座標 → 細格座標（中心細格）
const MAINC={}; // 舊版大陸座標 → 新版（真實經緯度）大陸地點
const FK=k=>{if(MAINC[k])return MAINC[k];const [c,r]=k.split(',').map(Number);return K(FG*c+(r&1)*FG/2,FG*r);};
const FC=(c,r)=>[FG*c+(r&1)*FG/2,FG*r];
const cc=(c,r)=>{const [a,b]=FC(c,r);return center(a,b);};
const ZOC_KM=10; // 控制區：敵軍進入單位 10 km 內（相鄰格）要停下（使用者 2026-11-16 選定；原本跟著 ADJ_KM 用 20 km，敵軍永遠只能停在第 2 圈）
const ADJ_KM=20; // 地面戰鬥的「相鄰」（攻擊距離、控制區）：20 km 內＝旅的直射武器加旅屬砲兵（155 mm 約 15～24 km）能交戰的距離（使用者 2026-11-14 選定；原本沿用舊粗格的 40 km）
function ring2(h){ // 距離 ADJ_KM 內的格（相當於舊版的「相鄰」）；h 一定要是地形格（單位請先 hexOf）：結果快取在 h.n2，掛在單位上會在移動後過期、也會讓存檔失敗
  if(h.n2)return h.n2;const seen=new Set([h.k]),out=[];let fr=[h];
  for(let d=0;d<Math.round(kmH(ADJ_KM));d++){const nx=[];for(const a of fr)for(const b of nbrs(a.c,a.r))if(!seen.has(b.k)){seen.add(b.k);out.push(b);nx.push(b);}fr=nx;}
  return h.n2=out;
}
function nbrs(c,r){
  const d=(r&1)?[[1,0],[1,-1],[0,-1],[-1,0],[0,1],[1,1]]:[[1,0],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1]];
  const o=[];for(const [dc,dr] of d){const a=c+dc,b=r+dr;if(a>=COL0&&a<COL1&&b>=ROW0&&b<ROW1)o.push(TER[K(a,b)]);}return o;
}
function cube(c,r){const x=c-(r-(r&1))/2;return [x,-x-r,r];}
// 射程用的直線距離（以「相鄰格中心距離＝1」為單位，1 單位約 20 km）：武器、雷達、防空的射程判定都用它，範圍是圓形；移動、相鄰、控制區仍用格數 hd
function rd(a,b){const [ax,ay]=center(a.c,a.r),[bx,by]=center(b.c,b.r);return Math.hypot(ax-bx,ay-by)/HPX-1e-9;}
function hd(a,b){const p=cube(a.c,a.r),q=cube(b.c,b.r);return Math.max(Math.abs(p[0]-q[0]),Math.abs(p[1]-q[1]),Math.abs(p[2]-q[2]));}
const isLand=h=>h.t!=='sea';

// ---- 台灣本島與澎湖：依真實海岸線、山脈與城市位置重畫（大陸沿岸仍沿用舊版格局）
const GEO={r0:2*FG,lat0:25.04,dlat:.1557*KM_HEX/20,c0:9*FG,lon0:120.5,dlon:.1917*KM_HEX/20}; // 每列約 KM_HEX×√3/2 公里、每欄約 KM_HEX 公里（約北緯 24 度）
const llToRC=(lon,lat)=>{const r=Math.round(GEO.r0+(GEO.lat0-lat)/GEO.dlat);return [Math.round(GEO.c0+(lon-GEO.lon0)/GEO.dlon-.5*(r&1)),r];};
const rcToLL=(c,r)=>[GEO.lon0+(c+.5*(r&1)-GEO.c0)*GEO.dlon,GEO.lat0-(r-GEO.r0)*GEO.dlat];
const SPOT={};
(function(){
  const inPoly=(x,y,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c;}return c;};
  // 每格取 7 個取樣點（中心＋周圍 6 點，距中心約 0.35 格），用來估計這一格有多少比例落在多邊形內（與格子大小無關）
  const SMP=[[0,0]].concat([0,1,2,3,4,5].map(i=>[.35*Math.cos(i*Math.PI/3),.35*Math.sin(i*Math.PI/3)]));
  const cover=(h,polys)=>{const [lon,lat]=rcToLL(h.c,h.r);let n=0;for(const [dx,dy] of SMP){const x=lon+dx*GEO.dlon,y=lat+dy*GEO.dlat*1.15;if(polys.some(P=>inPoly(x,y,P)))n++;}return n/SMP.length;};
  // 山地（約海拔 1,000 公尺以上，含雪山、中央、玉山、阿里山山脈與海岸山脈、大屯火山群）：★依地形圖手繪的近似輪廓（誤差約 5～10 km；沒有可下載的高程資料）
  const MTN=[
    [[121.62,24.97],[121.72,24.86],[121.68,24.68],[121.74,24.56],[121.70,24.30],[121.62,24.10],[121.50,23.90],[121.35,23.50],[121.25,23.20],[121.10,22.95],[121.00,
        22.75],[120.90,22.45],[120.85,22.15],[120.75,22.15],[120.66,22.45],[120.66,22.80],[120.70,23.10],[120.62,23.35],[120.68,23.60],[120.78,23.82],[120.88,24.05],[120.97,
        24.32],[121.08,24.58],[121.27,24.78],[121.45,24.90]],
    [[121.62,23.90],[121.56,23.50],[121.46,23.20],[121.30,22.94],[121.20,22.82],[121.15,22.86],[121.27,23.06],[121.38,23.32],[121.46,23.58],[121.53,23.88]],
    [[121.47,25.22],[121.62,25.24],[121.66,25.13],[121.52,25.11]]];
  for(const h of Object.values(TER))if(h.isl==='TW'||h.isl==='PH'){h.t='sea';h.isl=null;h.name=null;h.cliff=false;h.mud=false;}
  const tw=[];
  for(const h of Object.values(TER)){
    if(h.t!=='sea')continue;const [lon,lat]=rcToLL(h.c,h.r);
    if(lon<119.9||lon>122.2||lat<21.8||lat>25.4)continue;
    if(cover(h,[GEO_TW])>=.5){h.t='plain';h.isl='TW';h.lon=lon;h.lat=lat;tw.push(h);} // 一半以上是陸地才算陸地格（Natural Earth 1:10m 海岸線）
  }
  // 海拔：SRTM 高程網格（js/data/dem.js）在 7 個取樣點的平均；山地＝平均海拔 1,000 公尺以上（★門檻），沒有高程資料時退回手繪輪廓
  const DEMA=typeof DEM!=='undefined'?Uint8Array.from(atob(DEM.b),ch=>ch.charCodeAt(0)):null;
  const demAt=(lon,lat)=>{const i=Math.floor((lon-DEM.lon0)/DEM.d),j=Math.floor((DEM.lat1-lat)/DEM.d);return i<0||j<0||i>=DEM.w||j>=DEM.h?0:DEMA[j*DEM.w+i]*20;};
  const hexElev=h=>{const [lon,lat]=rcToLL(h.c,h.r);let s=0;for(const [dx,dy] of SMP)s+=demAt(lon+dx*GEO.dlon,lat+dy*GEO.dlat*1.15);return Math.round(s/SMP.length);};
  for(const h of tw){if(DEMA){h.elev=hexElev(h);if(h.elev>=1000)h.t='mtn';}else if(cover(h,MTN)>=.5)h.t='mtn';}
  // 海岸旗標：東岸斷崖、西岸泥灘
  const coastal=h=>nbrs(h.c,h.r).some(n=>n.t==='sea');
  for(const h of tw){
    if(!coastal(h))continue;
    if(h.lon>121.3&&h.lat>22.9&&h.lat<24.6&&!(h.lat>23.85&&h.lat<24.1))h.cliff=true;
    if(h.lat>22.9&&h.lat<24.8&&h.lon<121.0&&h.t==='plain'&&h.lat>23.55&&h.lat<24.2)h.mud=true;
  }
  // 地點
  const near=(lon,lat,filter)=>{let best=null,bd=1e9;for(const h of tw){if(filter&&!filter(h))continue;const d=Math.hypot((h.lon-lon)/GEO.dlon,(h.lat-lat)/GEO.dlat);if(d<bd){bd=d;best=h;}}return best;};
  const put=(id,name,type,lon,lat,opt)=>{opt=opt||{};const h=near(lon,lat,opt.coast?(x=>coastal(x)&&x.t!=='sea'&&!x.named):(x=>!x.named));if(!h)return;h.t=type;h.name=name;h.named=true;h.cliff=!!opt.cliff;h.mud=false;SPOT[id]=h.k;};
  put('taipei','台北','city',121.52,25.04);
  put('keelung','基隆','port',121.74,25.13,{coast:1});
  put('tamsui','台北港','port',121.44,25.17,{coast:1}); // 淡水河口：南岸八里的台北港（深水商港，貨櫃與汽車滾裝碼頭）與淡水同一格
  put('linkou','林口','plain',121.35,25.08);
  put('taoyuanap','桃園機場','air',121.23,25.08);
  put('taoyuan','桃園','city',121.30,24.99);
  put('hsinchu','新竹','city',120.97,24.80);
  put('hsinchuab','新竹基地','air',120.94,24.82);
  put('hukou','湖口','plain',121.04,24.90);
  put('miaoli','苗栗','plain',120.82,24.56);
  put('tcport','台中港','port',120.52,24.28,{coast:1});
  put('ckk','清泉崗','air',120.62,24.26);
  put('taichung','台中','city',120.67,24.15);
  put('changhua','彰化','plain',120.54,24.07);
  put('yunlin','雲林','plain',120.40,23.72);
  put('chiayi','嘉義','city',120.45,23.48);
  put('chiayiab','嘉義基地','air',120.39,23.46);
  put('tainan','台南','city',120.20,23.00);
  put('tainanab','台南基地','air',120.21,22.95);
  put('gangshan','岡山基地','air',120.27,22.79);
  put('kaohsiung','高雄','port',120.28,22.61,{coast:1});
  put('pingtung','屏東基地','air',120.46,22.70);
  put('pingtungc','屏東','plain',120.50,22.66);
  put('hengchun','恆春','plain',120.76,22.00);
  put('yilan','宜蘭','plain',121.75,24.75);
  put('suao','蘇澳','port',121.86,24.60,{coast:1,cliff:0});
  put('hualien','花蓮','port',121.60,23.98,{coast:1});
  put('chiashan','佳山基地','air',121.58,24.00);
  put('taitung','台東','city',121.14,22.76);
  put('chihhang','志航基地','air',121.10,22.76);
  // 都市範圍：Natural Earth 都市區圖層（js/data/urban.js，依衛星影像判讀的建成區）。每格取 19 個取樣點，算出都市區占這一格的比例（h.urb）
  if(typeof GEO_URB!=='undefined'){
    const SMU=SMP.concat([0,1,2,3,4,5].map(i=>[.2*Math.cos((i+.5)*Math.PI/3),.2*Math.sin((i+.5)*Math.PI/3)]),[0,1,2,3,4,5].map(i=>[.45*Math.cos((i+.5)*Math.PI/3),.45*Math.sin((i+.5)*Math.PI/3)]));
    const inUrb=(x,y)=>GEO_URB.some(P=>inPoly(x,y,P[0])&&!P.slice(1).some(H=>inPoly(x,y,H)));
    for(const h of tw){
      let n=0;
      for(const [dx,dy] of SMU)if(inUrb(h.lon+dx*GEO.dlon,h.lat+dy*GEO.dlat*1.15))n++;
      h.urb=n/SMU.length;
    }
    // 城鎮（h.town）：都市區占一半以上的平原格。防禦 +1（城市的一半，見 terrDef），其他規則同平原（★門檻 50%）
    for(const h of tw)if(h.t==='plain'&&!h.named&&h.urb>=.5)h.town=true;
    // 城市（規則上的城市格）：六都與新竹的市區不只一格。格數＝人口 ÷ 每格可容納人口，四捨五入、至少 1 格（含原本有地名的那一格）；
    // ★每格可容納 URB_POP 萬人＝一格 87 平方公里 × 建成區約 1 萬人／平方公里（推估）。人口為 2024 年底戶籍人口（內政部戶政司，萬人）：
    // 台北市＋新北市 652、桃園市 234、新竹市＋新竹縣 105、台中市 286、台南市 186、高雄市 273
    const URB_POP=87;
    const METRO=[['taipei',121.52,25.04,652],['taoyuan',121.30,24.99,234],['hsinchu',120.97,24.80,105],['taichung',120.67,24.15,286],['tainan',120.20,23.00,186],['kaohsiung',120.31,22.63,273]];
    for(const [id,lon,lat,pop] of METRO){
      const has=TER[SPOT[id]]&&TER[SPOT[id]].t==='city'?1:0,need=Math.max(1,Math.round(pop/URB_POP))-has;
      const dist=h=>Math.hypot((h.lon-lon)/GEO.dlon,(h.lat-lat)/GEO.dlat);
      tw.filter(h=>h.town).sort((a,b)=>dist(a)-dist(b)).slice(0,need).forEach(h=>{h.t='city';h.town=false;h.cliff=false;h.mud=false;});
    }
  }
  // 澎湖：馬公本島（2 格）與白沙（1 格，與本島隔海）；沒有駐軍的小島（望安、七美、西嶼等）不畫出
  // 澎湖：依真實島嶼輪廓（Natural Earth），碰到島嶼的格都算澎湖的陸地（群島總面積約 127 平方公里，比一格小，★取「有碰到」以免整個群島只剩一格）
  const phs=Object.values(TER).filter(h=>{if(h.t!=='sea')return false;const [lon,lat]=rcToLL(h.c,h.r);return lon>119.1&&lon<120.0&&lat>23.0&&lat<24.0&&cover(h,GEO_PH)>0;});
  phs.forEach(h=>{h.t='plain';h.isl='PH';if(DEMA)h.elev=hexElev(h);});
  if(phs.length){
    const nearPH=(lon,lat,ex)=>phs.filter(h=>!ex||!ex.includes(h)).sort((a,b)=>{const p=rcToLL(a.c,a.r),q=rcToLL(b.c,b.r);return Math.hypot((p[0]-lon)/GEO.dlon,(p[1]-lat)/GEO.dlat)-Math.hypot((q[0]-lon)/GEO.dlon,(q[1]-lat)/GEO.dlat);})[0];
    const mg=nearPH(119.57,23.57);mg.t='port';mg.name='馬公';SPOT.magong=mg.k;
    const PHN=['澎湖本島','西嶼','白沙'],isl=h=>{const v=GEO_PH.map(P=>cover(h,[P]));const i=v.indexOf(Math.max(...v));return {i,c:v.reduce((a,x)=>a+x,0)};}; // GEO_PH 依序約為本島、西嶼、白沙（依質心判斷）
    const rest=phs.filter(h=>h!==mg).sort((a,b)=>isl(b).c-isl(a).c);
    rest.forEach(h=>{const I=isl(h);h.name=GEO_PH.length===3?PHN[I.i]:null;});
    SPOT.penghu=rest.length?rest[0].k:mg.k; // 澎湖第二個重點格：除馬公外陸地最多的一格
  }
  tw.forEach(h=>{h.pc=h.c;h.pr=h.r;});
  // 同名的外島仍屬澎湖；補上需要的別名
  SPOT.tcity=SPOT.taichung;
})();
// ---- 共用：多邊形覆蓋比例（每格 7 個取樣點；與格子大小無關）
const gInPoly=(x,y,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c;}return c;};
const GSMP=[[0,0]].concat([0,1,2,3,4,5].map(i=>[.35*Math.cos(i*Math.PI/3),.35*Math.sin(i*Math.PI/3)]));
const gCover=(h,polys)=>{const [lon,lat]=rcToLL(h.c,h.r);let n=0;for(const [dx,dy] of GSMP){const x=lon+dx*GEO.dlon,y=lat+dy*GEO.dlat*1.15;if(polys.some(P=>gInPoly(x,y,P)))n++;}return n/GSMP.length;};
// ---- 大陸沿岸（福建、廣東，含沿岸島嶼）：Natural Earth 1:10m 海岸線（GEO_CN）；沒有資料時退回手繪多邊形
const SPOTC={};
const BRIDGES=[],BRIDGE_NB={}; // 平潭島與大陸的兩座橋：地面部隊可沿橋往返（landReach 把橋另一端算成相鄰）；BRIDGE_NB[格] ＝ 橋另一端的格子 key
(function(){
  const COASTL=[[120.35,26.8],[119.9,26.5],[119.62,26.25],[119.68,25.95],[119.8,25.62],[119.6,25.35],[119.15,25.25],[118.95,24.98],[118.65,24.62],[118.2,24.45],[117.95,24.3],[117.5,23.7],[117.0,23.4],[116.7,23.2],[116.0,22.85],[115.4,22.7],[114.9,22.3],[114.6,22.1]];
  const poly=[[114.0,27.2],[120.5,27.2]].concat(COASTL,[[114.0,22.1]]);
  const inPoly=(x,y,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c;}return c;};
  for(const h of Object.values(TER))if(h.isl==='CN'){h.t='sea';h.isl=null;h.name=null;h.cliff=false;h.mud=false;}
  const cn=[];
  for(const h of Object.values(TER)){
    if(h.t!=='sea')continue;const [lon,lat]=rcToLL(h.c,h.r);
    if(typeof GEO_CN!=='undefined'?gCover(h,GEO_CN)>=.5:inPoly(lon,lat,poly)){h.t='main';h.isl='CN';h.lon=lon;h.lat=lat;cn.push(h);}
  }
  { // 平潭島（海壇島）：南北約 29 km、東西約 19 km、約 270 km²，單一格（約 87 km²）太小；取這個島嶼多邊形覆蓋率最高的 3 格（覆蓋率相同時取最靠島中央經度的，沿島的南北長軸）
    const ex=P=>{const xs=P.map(q=>q[0]),ys=P.map(q=>q[1]);return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];};
    const PTP=typeof GEO_CN!=='undefined'?GEO_CN.find(P=>{if(P.length>=100)return false;const [a,b,c,d]=ex(P);return a>119.6&&b<119.95&&c>25.3&&d<25.75;}):null;
    if(PTP){const [x0,x1]=ex(PTP),cx=(x0+x1)/2;
      Object.values(TER).filter(h=>{const [lo,la]=rcToLL(h.c,h.r);return lo>119.5&&lo<120.1&&la>25.3&&la<25.8;}).map(h=>[h,gCover(h,[PTP])]).filter(x=>x[1]>=.25)
        .sort((a,b)=>b[1]-a[1]||Math.abs(rcToLL(a[0].c,a[0].r)[0]-cx)-Math.abs(rcToLL(b[0].c,b[0].r)[0]-cx)).slice(0,3)
        .forEach(([h])=>{h.pt=1;if(h.t==='sea'){const [lon,lat]=rcToLL(h.c,h.r);h.t='main';h.isl='CN';h.lon=lon;h.lat=lat;cn.push(h);}});}
  }
  const coastalC=h=>nbrs(h.c,h.r).some(n=>n.t==='sea');
  const dist=(h,lon,lat)=>Math.hypot((rcToLL(h.c,h.r)[0]-lon)/GEO.dlon,(rcToLL(h.c,h.r)[1]-lat)/GEO.dlat);
  const nearC=(lon,lat,filter)=>{let best=null,bd=1e9;for(const h of cn){if(filter&&!filter(h))continue;const d=dist(h,lon,lat);if(d<bd){bd=d;best=h;}}return best;};
  const put=(id,name,type,lon,lat,coast)=>{const h=nearC(lon,lat,x=>!x.named&&(!coast||coastalC(x)));if(!h)return;h.t=type;h.name=name;h.named=true;SPOTC[id]=h.k;SPOTC[name]=h.k;};
  put('fuzhou','福州','port',119.62,26.0,1);put('pingtan','平潭','port',119.78,25.52,1);put('quanzhou','泉州','port',118.65,24.85,1);
  put('xiamen','廈門','port',118.12,24.46,1);put('shantou','汕頭','port',116.72,23.36,1);
  put('jiangyin','江陰','port',119.30,25.45,1);put('meizhou','湄洲灣','port',119.10,25.22,1);put('zhaoyin','漳州','port',117.98,24.43,1);put('gulei','古雷','port',117.60,23.75,1); // 2026-12-11 加：福清江陰港區、莆田湄洲灣（秀嶼）、漳州招銀港區、古雷港（Dahm／CMSI 2023 港口報告；古雷外海曾觀察到演習中的滾裝船）
  put('changle','長樂','air',119.66,25.93);put('longtian','龍田','air',119.45,25.7);put('huian','惠安','air',118.8,25.0);
  put('liancheng','連城','air',116.75,25.7);put('longhai','龍海','air',117.82,24.43);put('gaoqi','高崎','air',118.1,24.56);put('chaoshan','潮汕','air',116.5,23.56);
  { // 平潭的兩座橋：北側＝公鐵兩用大橋（長樂松下→平潭蘇澳）、南側＝跨海大橋（福清一側→平潭西側）；連接最近的大陸格與島上對應格（示意，不是精確橋位）
    const pts=cn.filter(h=>h.pt);if(pts.length>=2){
      const north=pts.slice().sort((a,b)=>rcToLL(b.c,b.r)[1]-rcToLL(a.c,a.r)[1])[0],west=pts.slice().sort((a,b)=>rcToLL(a.c,a.r)[0]-rcToLL(b.c,b.r)[0])[0];
      for(const [n,a,b] of [['公鐵大橋',nearC(119.62,25.78,h=>!h.pt),north],['跨海大橋',nearC(119.55,25.52,h=>!h.pt),west]]){if(!a||!b)continue;
        BRIDGES.push({n,a:a.k,b:b.k});(BRIDGE_NB[a.k]=BRIDGE_NB[a.k]||[]).push(b.k);(BRIDGE_NB[b.k]=BRIDGE_NB[b.k]||[]).push(a.k);}}
  }
  const AN={fuding:[120.2,26.7],lianjiang:[119.6,26.25],fuzhou:[119.62,26.0],pingtan:[119.78,25.52],putian:[119.1,25.3],huian:[118.9,25.0],quanzhou:[118.65,24.85],jinjiang:[118.55,24.7],xiamen:[118.12,24.46],dongshan:[117.5,23.75],shantou:[116.72,23.36]};
  const used={};
  const pick=(an,i)=>{const [lon,lat]=AN[an];const list=cn.filter(h=>coastalC(h)&&!h.pt).sort((a,b)=>dist(a,lon,lat)-dist(b,lon,lat));return list[i]||list[0];};
  const M={'3,0':['fuding',0],'4,-1':['fuding',1],'4,-2':['fuding',2],'3,1':['lianjiang',0],'3,2':['fuzhou',1],'3,3':['fuzhou',0],'4,4':['pingtan',0],'3,4':['pingtan',
      1],'3,5':['putian',0],'3,6':['huian',0],'3,7':['quanzhou',0],'2,8':['jinjiang',0],'2,9':['xiamen',0],'2,10':['xiamen',1],'1,9':['xiamen',2],'1,10':['dongshan',0],
      '1,14':['shantou',1],'1,15':['shantou',0]};
  for(const [k,[an,i]] of Object.entries(M)){const h=an==='fuzhou'&&i===0?TER[SPOTC.fuzhou]:an==='pingtan'&&i===0?TER[SPOTC.pingtan]:an==='quanzhou'&&i===0?TER[SPOTC.quanzhou]:an==='xiamen'&&i===0?TER[SPOTC.xiamen]:an==='shantou'&&i===0?TER[SPOTC.shantou]:pick(an,i);if(h)MAINC[k]=h.k;}
  MAINC['2,4']=SPOTC['龍田'];MAINC['2,6']=SPOTC['惠安'];
})();
// ---- 金門、馬祖（外島，貼近大陸沿岸）：地圖上為小島，守軍少
(function(){
  const seaNear=(lon,lat)=>{const [c,r]=llToRC(lon,lat);let h=TER[K(c,r)];if(h&&h.t==='sea')return h;return Object.values(TER).filter(x=>x.t==='sea').sort((a,b)=>hd(a,TER[K(c,r)]||a)-hd(b,TER[K(c,r)]||b))[0];};
  const mk=(id,name,base,n)=>{
    base.t='port';base.isl='KM';base.name=name;base.kmId=id;SPOT[id]=base.k;
    nbrs(base.c,base.r).filter(h=>h.t==='sea').slice(0,n).forEach((h,i)=>{h.t='plain';h.isl='KM';h.kmId=id;if(i===0)SPOT[id+'2']=h.k;});
  };
  if(typeof GEO_KM!=='undefined'&&GEO_KM.length){ // 金門：Natural Earth 真實輪廓，★四分之一以上是陸地的格才算，與大陸重疊的格看哪邊陸地多
    const hs=Object.values(TER).filter(h=>{const [lon,lat]=rcToLL(h.c,h.r);if(lon<118.0||lon>118.7||lat<24.2||lat>24.7)return false;const v=gCover(h,GEO_KM);return v>=.25&&v>=(h.isl==='CN'?gCover(h,GEO_CN):0);}); // 至少四分之一是陸地（金門約 150 平方公里，不到 2 格）
    const d=h=>{const [a,b]=rcToLL(h.c,h.r);return Math.hypot((a-118.32)/GEO.dlon,(b-24.43)/GEO.dlat);};hs.sort((a,b)=>d(a)-d(b));
    hs.forEach((h,i)=>{h.t=i?'plain':'port';h.isl='KM';h.kmId='kinmen';h.name=i?null:'金門';h.named=false;if(!i)SPOT.kinmen=h.k;if(i===1)SPOT.kinmen2=h.k;});
  }else mk('kinmen','金門',seaNear(118.37,24.45),2);
  mk('matsu','馬祖',seaNear(119.93,26.15),1); // 南竿；Natural Earth 1:10m 沒有收錄馬祖，依真實座標放小島格
})();

// 外圍與遊戲格內的島鏈：「線段＋半徑」(度)；與那國依真實位置（約 123.0°E）
const ISL_CAP=[ // [lon1,lat1,lon2,lat2,半徑]
  [128.28,26.86,127.68,26.12,.13], // 沖繩本島（東北—西南向細長）
  [129.5,28.5,129.25,28.12,.1],[128.95,27.85,128.9,27.75,.08],[128.6,27.4,128.55,27.33,.07], // 奄美、德之島、沖永良部
  [126.8,26.36,126.75,26.32,.08], // 久米島
  [125.33,24.8,125.25,24.74,.11],[124.3,24.5,124.1,24.38,.11],[123.85,24.38,123.75,24.3,.1],[123.05,24.47,122.94,24.45,.07], // 宮古、石垣、西表、與那國
  [130.55,30.4,130.45,30.3,.1],[131.05,30.62,130.95,30.4,.08], // 屋久島、種子島
  [121.97,20.4,121.99,20.36,.1],[121.83,20.6,121.85,20.56,.1],[121.87,20.25,121.89,20.22,.06], // 巴丹、伊特巴雅特、薩布坦
  [121.95,19.5,121.95,19.45,.1],[121.47,19.35,121.45,19.3,.1],[121.9,18.95,121.9,18.93,.07],[121.35,18.87,121.33,18.86,.06], // 巴布煙群島
];
// 遊戲格內的琉球島嶼（與那國、西表、石垣、宮古、沖繩南部）：畫成日本的陸地格；太小的島至少占最近的一格
(function(){
  const sea=Object.values(TER).filter(h=>h.t==='sea'&&rcToLL(h.c,h.r)[0]>122.6);
  if(typeof GEO_JP!=='undefined'&&GEO_JP.length){ // Natural Earth 真實輪廓：一半以上是陸地才算；太小的島至少占覆蓋最多的一格
    for(const P of GEO_JP){let n=0,best=null,bv=0;const xs=P.map(q=>q[0]),ys=P.map(q=>q[1]),b=[Math.min(...xs)-.15,Math.min(...ys)-.15,Math.max(...xs)+.15,Math.max(...ys)+.15];
      for(const h of sea){if(h.t!=='sea')continue;const [lon,lat]=rcToLL(h.c,h.r);if(lon<b[0]||lon>b[2]||lat<b[1]||lat>b[3])continue;const v=gCover(h,[P]);if(v>=.5){h.t='plain';h.isl='JP';n++;}else if(v>bv){bv=v;best=h;}}
      if(!n&&best){best.t='plain';best.isl='JP';}}
  }else for(const [x1,y1,x2,y2,r] of ISL_CAP){
    if(Math.max(x1,x2)<122.6||Math.min(x1,x2)>128.7||Math.min(y1,y2)>26.4||Math.max(y1,y2)<20.8)continue;let n=0,best=null,bd=1e9;
    for(const h of sea){if(h.t!=='sea')continue;const [lon,lat]=rcToLL(h.c,h.r),k=Math.cos(lat*Math.PI/180),dx=(x2-x1)*k,dy=y2-y1,px=(lon-x1)*k,py=lat-y1,L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,(px*dx+py*dy)/L)):0,d=Math.hypot(px-t*dx,py-t*dy);
      if(d<=r){h.t='plain';h.isl='JP';n++;}else if(d<bd){bd=d;best=h;}}
    if(!n&&best&&bd<.2){best.t='plain';best.isl='JP';}
  }
  const jp=Object.values(TER).filter(h=>h.isl==='JP');
  [['與那國',123.0,24.46],['西表',123.8,24.33],['石垣',124.17,24.4],['宮古島',125.3,24.78],['沖繩',127.7,26.2]].forEach(([n,lon,lat])=>{let b=null,bd=1e9;
    for(const h of jp){if(h.name)continue;const [a,c]=rcToLL(h.c,h.r),d=Math.hypot(a-lon,c-lat);if(d<bd){bd=d;b=h;}}if(b&&bd<.35)b.name=n;});
})();
Object.values(TER).forEach(h=>{h.coastal=isLand(h)&&nbrs(h.c,h.r).some(n=>n.t==='sea');});

const TAIPEI=SPOT.taipei, PORTS=[SPOT.keelung,SPOT.tamsui,SPOT.tcport,SPOT.kaohsiung], MAGONG=SPOT.magong;
// 主要港口的戰時卸載容量（每回合可支撐的旅數，★推估）：依 2024（民國 113）年貨物裝卸量（計費噸）的相對比例，以基隆＝4 為基準（原本每個主要港口都是 4）——
//  高雄約 4.07 億、台中港約 1.36 億、台北港約 0.81 億、基隆約 0.66 億計費噸（台中港、台北港的統計期間與口徑未完全確認）；其他港口（蘇澳、花蓮、馬公）維持 4
const PORTCAP={[SPOT.keelung]:4,[SPOT.tamsui]:5,[SPOT.tcport]:8,[SPOT.kaohsiung]:25};
const portCap=k=>PORTCAP[k]||4;
const PORT_NEED0=8; // ★港口條件的最低門檻＝原本「2 個主要港口 × 4」
function portHold(){ // 攻方控制（未被破壞）的主要港口卸載容量，對上島上部隊的補給需求
  const cap=PORTS.filter(k=>S.owner[k]==='atk'&&!S.portDown[k]).reduce((a,k)=>a+portCap(k),0);
  const need=Math.max(PORT_NEED0,S.units.filter(u=>u.side==='atk'&&onTW(u)&&!isSup(u)).length);
  return {cap,need,ok:cap>=need};
}
// 麥寮港（雲林，台塑六輕工業專用港）：年吞吐量約 7,000 萬噸以上、可進出 30 萬噸級油輪的深水港，但碼頭多為石化、煤、油專用，不是貨櫃或滾裝碼頭——列為次要港口；也是雲林泥灘海岸唯一能靠岸卸載的地方
const MINOR_PORTS=(()=>{const o={};[['麥寮港',120.19,23.79],['新竹港',120.92,24.85],['安平港',120.16,22.99],['烏石港',121.84,24.87],['富岡港',121.19,22.79]].forEach(([n,lon,lat])=>{let b=null,
    bd=1e9;for(const h of Object.values(TER)){if(h.isl!=='TW'||!h.coastal||h.t==='port'||h.t==='air'||o[h.k])continue;const [a,c]=rcToLL(h.c,h.r),d=Math.hypot((a-lon)/GEO.dlon,
    (c-lat)/GEO.dlat);if(d<bd){bd=d;b=h;}}if(b)o[b.k]=n;});return o;})(); // 依經緯度放在最近的海岸格 // 次要港口：占領後補給容量 +2（共 3），不計入勝負條件、重型旅仍需主要港口才能上岸
const ZONES={north:[SPOT.linkou,SPOT.tamsui,SPOT.taoyuanap],central:[SPOT.miaoli,SPOT.hsinchu,SPOT.tcport],penghu:[SPOT.penghu,SPOT.magong]};

// 空降目標（★推估，依公開分析：奪取灘頭附近的機場、阻斷守方往灘頭增援的橋梁與要道）：第 1 個空降旅打機場，第 2 個打灘頭後方的橋梁
const ABN_PTS={north:[['桃園機場',121.23,25.08],['大漢溪橋（鶯歌）',121.36,24.95],['頭前溪橋（新竹）',121.01,24.82]],central:[['清泉崗機場',120.61,24.26],['濁水溪橋（西螺）',120.46,23.81],['頭前溪橋（新竹）',121.01,24.82]]};
const ABN_GOAL={};
  for(const z in ABN_PTS)ABN_GOAL[z]=ABN_PTS[z].map(([n,lo,la])=>{const [c,r]=llToRC(lo,la);let b=null,bd=1e9;for(const h of Object.values(TER)){if(h.isl!=='TW'||h.t==='mtn')continue;const d=hd(h,{c,r});if(d<bd){bd=d;b=h;}}return b?b.k:SPOT.taoyuan;});
  ABN_GOAL.north[0]=SPOT.taoyuanap;
