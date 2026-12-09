'use strict';
/* ---------- 單位資料 ----------
   名稱、尺寸為真實資料（L＝全長 m、B＝艦寬 m；飛機 span＝翼展 m、len＝機長 m），供之後 3D 模型使用。
   其餘數值（耐久、防空、命中、航程…）一律是遊戲值，不考究真實。 */

const MW_SIDES={
  J:{name:'日本',fleet:'機動部隊',flag:'日'},
  U:{name:'美國',fleet:'特遣艦隊',flag:'美'},
};

/* 艦載機。role：F 戰鬥機、D 俯衝轟炸、T 魚雷／水平轟炸、S 偵察。
   spd＝巡航 km/h；rad＝作戰半徑 km（遊戲值）；air＝空戰力；tough＝耐打（被擊落機率除以它）；acc＝命中率（遊戲值） */
const MW_PLANES={
  A6M2:{side:'J',role:'F',name:'零式艦上戰鬥機二一型',short:'零戰',spd:330,rad:450,air:10,tough:0.9,span:12.0,len:9.06},
  D3A1:{side:'J',role:'D',name:'九九式艦上爆擊機',short:'九九艦爆',spd:300,rad:400,air:2,tough:1,span:14.37,len:10.2,wpn:['b250']},
  B5N2:{side:'J',role:'T',name:'九七式艦上攻擊機',short:'九七艦攻',spd:260,rad:450,air:1,tough:1,span:15.52,len:10.3,wpn:['t91','b800']},
  E13A1:{side:'J',role:'S',name:'零式水上偵察機',short:'零式水偵',spd:220,rad:560,air:1,tough:1,span:14.5,len:11.3,float:true},
  D4Y1C:{side:'J',role:'S',name:'十三試艦上爆擊機（偵察型）',short:'十三試艦爆',spd:400,rad:650,air:2,tough:0.9,span:11.5,len:10.22},
  F4F4:{side:'U',role:'F',name:'F4F-4 野貓式',short:'野貓',spd:300,rad:280,air:8,tough:1.5,span:11.58,len:8.76},
  SBD3:{side:'U',role:'D',name:'SBD-3 無畏式',short:'無畏',spd:260,rad:330,air:3,tough:1.3,span:12.66,len:10.09,wpn:['lb1000','lb500']},
  TBD1:{side:'U',role:'T',name:'TBD-1 毀滅者式',short:'毀滅者',spd:180,rad:280,air:1,tough:1,span:15.24,len:10.67,wpn:['mk13']},
};

/* 武器。kind：bomb 俯衝投彈／lvl 水平投彈／torp 魚雷。dmg＝船體傷害、deck＝甲板傷害；acc＝命中率；radK＝作戰半徑倍率（遊戲值） */
const MW_WPN={
  b250:{name:'二五番（250 kg）炸彈',kind:'bomb',dmg:1,deck:1,acc:0.24,radK:1},
  t91:{name:'九一式航空魚雷',kind:'torp',dmg:2,flood:1,acc:0.2,radK:1},
  b800:{name:'八〇番（800 kg）炸彈',kind:'lvl',dmg:2,deck:1,acc:0.07,radK:1},
  lb1000:{name:'1,000 磅炸彈',kind:'bomb',dmg:2,deck:1,acc:0.22,radK:0.9},
  lb500:{name:'500 磅炸彈',kind:'bomb',dmg:1,deck:1,acc:0.24,radK:1.15},
  mk13:{name:'Mk 13 魚雷',kind:'torp',dmg:2,flood:1,acc:0.07,radK:1},
};

/* 航艦。air＝預設編制（接近 1942 年 6 月 4 日；總數＝搭載量上限）；hp＝耐久；aa＝防空；dc＝損管（控火、修甲板）；island＝艦島舷側 */
const MW_CV={
  akagi:{side:'J',name:'赤城',L:260.7,B:31.3,island:'左',kn:31,hp:9,aa:3,dc:0.1,air:{A6M2:21,D3A1:18,B5N2:18}},
  kaga:{side:'J',name:'加賀',L:247.6,B:32.5,island:'右',kn:28,hp:10,aa:3,dc:0.1,air:{A6M2:21,D3A1:18,B5N2:27}},
  soryu:{side:'J',name:'蒼龍',L:227.5,B:21.3,island:'右',kn:34,hp:6,aa:2.5,dc:0.1,air:{A6M2:18,D3A1:16,B5N2:18,D4Y1C:2}},
  hiryu:{side:'J',name:'飛龍',L:227.4,B:22.3,island:'左',kn:34,hp:7,aa:2.5,dc:0.1,air:{A6M2:18,D3A1:18,B5N2:18}},
  enterprise:{side:'U',name:'企業號',hull:'CV-6',L:251.4,B:33.4,island:'右',kn:32,hp:9,aa:4,dc:0.25,air:{F4F4:27,SBD3:38,TBD1:14}},
  hornet:{side:'U',name:'大黃蜂號',hull:'CV-8',L:251.4,B:33.4,island:'右',kn:32,hp:9,aa:4,dc:0.25,air:{F4F4:27,SBD3:35,TBD1:15}},
  yorktown:{side:'U',name:'約克鎮號',hull:'CV-5',L:251.4,B:33.4,island:'右',kn:32,hp:9,aa:4,dc:0.25,air:{F4F4:25,SBD3:37,TBD1:13}},
};

/* 護衛艦。cost＝點數；names＝可用艦名；aa 防空、gun 火砲、torp 魚雷、scout＝水上偵察機數 */
const MW_ESC={
  kongo:{side:'J',name:'金剛級戰艦',names:['霧島','榛名'],L:222,B:31,kn:30,cost:30,hp:12,aa:4,gun:10,torp:0,scout:3},
  tone:{side:'J',name:'利根級重巡洋艦',names:['利根','筑摩'],L:189.1,B:19.4,kn:35,cost:20,hp:7,aa:3,gun:5,torp:3,scout:5},
  nagara:{side:'J',name:'長良級輕巡洋艦',names:['長良'],L:162.2,B:14.2,kn:36,cost:12,hp:4,aa:2,gun:3,torp:3,scout:1},
  kagero:{side:'J',name:'陽炎級驅逐艦',names:['野分','嵐','萩風','舞風','谷風','浦風','磯風','濱風'],L:118.5,B:10.8,kn:35,cost:6,hp:2,aa:1,gun:1,torp:4,scout:0},
  neworleans:{side:'U',name:'新奧爾良級重巡洋艦',names:['新奧爾良號','明尼亞波利斯號','阿斯托利亞號','文森斯號'],L:179.2,B:18.8,kn:32,cost:20,hp:7,aa:4,gun:5,torp:0,scout:2},
  atlanta:{side:'U',name:'亞特蘭大級防空巡洋艦',names:['亞特蘭大號'],L:165,B:16.2,kn:32,cost:16,hp:4,aa:7,gun:3,torp:2,scout:0},
  sims:{side:'U',name:'西姆斯級驅逐艦',names:['哈曼號','安德森號','休斯號','羅素號','莫里斯號','歐布萊恩號'],L:106.2,B:11,kn:35,cost:6,hp:2,aa:1.5,gun:1,torp:2,scout:0},
};

/* 開局雙方艦隊距離（km，實際再加 0～20% 隨機）；史實中途島約 400～500 km */
const MW_DIST={100:'近 100 km',150:'中 150 km',250:'遠 250 km',450:'史實 450 km'},MW_DIST0=150;
const MW_BUDGET=80, MW_MAXESC=6;

/* 戰術選項（白話；值給模擬用） */
const MW_DOCT={
  scouts:{name:'偵察機數',opts:[2,4,6,8]},
  escort:{name:'戰鬥機護航比例',opts:[0,0.25,0.5,0.75]},   // 其餘留在上空掩護
  timing:{name:'出擊時機',opts:{now:'發現就立刻出擊',form:'集結完再出擊'}},
  waves:{name:'攻擊波次',opts:{all:'一次全力',two:'分兩波'}},
  form:{name:'陣形',opts:{tight:'密集輪型陣',spread:'分散'}},
  after:{name:'打擊後動向',opts:{close:'接近',hold:'保持距離',away:'後撤'}},
  target:{name:'目標優先',opts:{cv:'只打航艦',near:'打最近的船'}},
};

/* 電腦預設方案（對手從中選一套） */
const MW_PRESETS={
  J:[
    {cv:'akagi',esc:['kongo','tone','kagero','kagero','kagero'],wpn:{B5N2:'t91'},doct:{scouts:6,escort:0.5,timing:'form',waves:'all',form:'tight',after:'close',target:'cv'},name:'正攻：戰艦護衛、集結齊攻'},
    {cv:'hiryu',esc:['tone','tone','nagara','kagero','kagero'],wpn:{B5N2:'t91'},doct:{scouts:8,escort:0.25,timing:'now',waves:'two',form:'spread',after:'hold',target:'cv'},name:'先發制人：多派偵察、發現即打'},
    {cv:'kaga',esc:['kongo','nagara','kagero','kagero','kagero','kagero'],wpn:{B5N2:'b800'},doct:{scouts:4,escort:0.5,timing:'form',waves:'two',form:'tight',after:'away',target:'cv'},name:'穩守：大型航艦、保留第二波'},
  ],
  U:[
    {cv:'enterprise',esc:['neworleans','neworleans','sims','sims','sims'],wpn:{SBD3:'lb1000'},doct:{scouts:6,escort:0.25,timing:'now',waves:'all',form:'tight',after:'hold',target:'cv'},name:'企業號：先找到、先出手'},
    {cv:'yorktown',esc:['neworleans','atlanta','sims','sims','sims','sims'],wpn:{SBD3:'lb1000'},doct:{scouts:8,escort:0.5,timing:'form',waves:'two',form:'tight',after:'hold',target:'cv'},name:'約克鎮號：重防空、分兩波'},
    {cv:'hornet',esc:['neworleans','neworleans','sims','sims','sims','sims'],wpn:{SBD3:'lb500'},doct:{scouts:4,escort:0.5,timing:'form',waves:'all',form:'spread',after:'close',target:'near'},name:'大黃蜂號：遠程集結'},
  ],
};

if(typeof module!=='undefined')module.exports={MW_DIST,MW_DIST0,MW_SIDES,MW_PLANES,MW_WPN,MW_CV,MW_ESC,MW_BUDGET,MW_MAXESC,MW_DOCT,MW_PRESETS};
