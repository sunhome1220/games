'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-05.11',items:['新增「被包圍斷補」規則：島上地面部隊（雙方）若四周都被敵軍占住或落在敵軍控制區內、找不到出口（攻方靠海有海路出口），第 1 個階段只警告，連續第 2 個階段起彈藥與補給斷絕、每階段損失 1 步；突圍或敵軍撤走就歸零。空降部隊維持原本的孤立規則。電腦對電腦推演的結果沒有改變。']},
  {v:'2026-12-05.10',items:['3D 地圖的雷達、設施、浪高、水雷、港口等標示，大小與文字改成和棋子一樣隨鏡頭遠近縮放（拉遠變小、靠近恢復原大小），機場基地標籤在縮小時隱藏，和 2D 一致。']},
  {v:'2026-12-05.09',items:['3D 地圖補上第三批標示：次要港口 ⚓、機場基地標籤（可點，點了選到該機場）、機場損毀與港口損毀標記、登陸提示標籤，反潛直升機範圍圈也畫出來；雷達設施圖示現在也能點（顯示設施說明）。']},
  {v:'2026-12-05.08',items:['3D 地圖：被山擋住的棋子與標示（雷達、浪高、水雷、颱風等）不再穿過地形顯示，低視角時遠處山後的東西看不到，也不能點；高視角不受影響。']},
  {v:'2026-12-05.07',items:['3D 地圖的棋子大小改成和 2D 一樣隨縮放變化：拉遠看全局時棋子縮小、只留兵種符號（不顯示文字與戰力點），靠近才顯示完整棋子；全局畫面不再被巨大的棋子擠滿。']},
  {v:'2026-12-05.06',items:['修正：傾斜視角下縮放後，地圖有時會突然跳到南方（菲律賓一帶）；現在縮放後會停在原本對準的位置。']},
  {v:'2026-12-05.05',items:['2D 地圖縮放更順：雙指、Ctrl＋滾輪、＋／－鈕進行中只用變形放大縮小（不再每一格都重排整張地圖），停手約 0.15 秒後才換成清晰畫面；規則與畫面內容都沒有改變。']},
  {v:'2026-12-05.04',items:['3D 地圖第二批標示：雷達與設施、水雷與地雷、各海域浪高、颱風（中心、暴風圈、走過的路徑、預測線）、潛艦上次發現點、未進場的美軍艦隊預告（半透明立牌與名稱），圖樣與條件都和 2D 相同；射程圈改成漂在空中的半透明半球，邊緣線比圓頂略深，不再貼著地形起伏。']},
  {v:'2026-12-05.03',items:['3D 地圖補上第一批標示：攻方佔領區（紅色底色）、灘頭堡外框，以及「射程」「攻擊」鈕與選取艦艇、防空營、機場、攻擊直升機時的射程圈——貼在地面上，虛線樣式、顏色、文字標籤和圖例都和 2D 相同。']},
  {v:'2026-12-05.02',items:['戰機改畫各自的機型（2D、3D 都一樣）：台灣方有 F-16、經國號、幻象 2000，共軍有殲-16、殲-10C、殲-20、殲-15（航艦）、轟-6、運-20，盟軍有 F-35、美軍航艦是 F/A-18E；三機編隊混編不同機型，機型比例依兵力架數（共軍各型比例為推估）。只改畫面，規則與數字不變。']},
  {v:'2026-12-05.01',items:['3D 地圖的火力動畫改回 2D 同款畫法：飛彈有和 2D 一樣的彈體造型、閃動的尾焰與亮芯、由尾焰色漸變成灰白的漸細尾跡；火光、煙團是實心圓，爆炸環線寬固定，火花是由中心向外的短線，戰機編隊補上尾焰；海馬士、潛艦、基地打擊在 3D 也有測試。步兵、裝甲等近戰單位的攻擊改成平射（直線曳光彈），不再和砲兵一樣走拋物線。']},
  {v:'2026-12-04.09',items:['3D 地圖的海有深淺了：沿用 2D 的分法，近岸與陸棚（台灣海峽、東海）淺、顏色淡，台灣東岸與外海深、顏色深，水面半透明；陸地整體抬高，海岸有明顯的斷面，不再和海面貼在同一個水平面上。']},
  {v:'2026-12-04.08',items:['3D 地圖看得到飛機了：戰機編隊（三機楔形）、轟炸機、艦載機、直升機、空降運輸機與傘花，飛在地面上方、地面有影子，機頭朝飛行方向；編隊、返航轉彎、被擊落、空降、直升機懸停的時間都和 2D 一樣。海馬士（火箭）與潛艦的載具之後再加。']},
  {v:'2026-12-04.07',items:['3D 地圖開始有火力動畫：彈道飛彈真的往上飛再落下、反艦飛彈貼著海面、防空攔截在空中爆開，命中有火光、震波與火花，「−1」「殲滅」等文字浮在單位上方；時間和 2D 完全相同。飛機、直升機、火箭、潛艦的機影與載具之後陸續加入（目前先看得到它們射出的飛彈與炸彈）。']},
  {v:'2026-12-04.06',items:['3D 地圖更順、更省電：畫面靜止時不再重畫；第 1 回合輪到你時鏡頭會平滑移到己方部隊，電腦行動時鏡頭不亂跳；2D 與 3D 互相切換時看的是同一個地方。','3D 地圖在裝置上持續卡頓時，會提示可以切回 2D（只提醒，不自動切）。','裝置不支援 3D（WebGL）時直接說明並維持 2D，不浪費流量下載 3D 程式；3D 繪圖中途被系統中斷時自動切回 2D，稍後可再切回 3D。']},
];
let wnSeen='';try{wnSeen=localStorage.getItem('tsl-seen-ver')||'';
  if(!wnSeen&&!localStorage.getItem('tsl-setup')&&!localStorage.getItem('tsl-lang')){wnSeen=VERSION;localStorage.setItem('tsl-seen-ver',VERSION);} // 全新使用者不需要看更新內容，直接記為已看過
}catch(e){}
let CHANGELOG_OLD=null; // 更早的版本，需要時才載入 changelog_old.js
function changelogMore(cb){
  if(CHANGELOG_OLD)return cb();
  const s=document.createElement('script');s.src='js/core/changelog_old.js?v='+VERSION;s.onload=()=>{CHANGELOG_OLD=typeof CHANGELOG_OLD_DATA!=='undefined'?CHANGELOG_OLD_DATA:[];cb();};s.onerror=()=>{CHANGELOG_OLD=[];cb();};document.head.appendChild(s);
}
function showChangelog(all){
  const oldest=CHANGELOG[CHANGELOG.length-1].v,needOld=(all||(wnSeen&&wnSeen<oldest))&&!CHANGELOG_OLD;
  if(needOld)return changelogMore(()=>showChangelog(all)); // 看全部、或很久沒開而漏看很多版時，才載入舊的更新內容
  const ALL=CHANGELOG.concat(CHANGELOG_OLD||[]);
  const list=all||!wnSeen?ALL.slice(0,all?ALL.length:3):ALL.filter(c=>c.v>wnSeen);
  if(!list.length)return;
  let d=document.getElementById('wn');if(d)d.remove();
  d=document.createElement('div');d.id='wn';d.setAttribute('role','dialog');d.setAttribute('aria-label','更新內容');
  d.innerHTML='<div class="wn-card"><button class="wn-x" aria-label="關閉">✕</button><h3>更新內容</h3>'+list.map(c=>'<h4>版本 '+c.v+'</h4><ul>'+c.items.map(x=>'<li>'+x+'</li>').join('')+'</ul>').join('')+'<div class="btns"><button id="wnOk">知道了</button></div></div>';
  document.body.appendChild(d);
  const close=()=>{d.remove();try{localStorage.setItem('tsl-seen-ver',VERSION);}catch(e){}};
  d.querySelector('#wnOk').onclick=close;d.querySelector('.wn-x').onclick=close;d.addEventListener('click',e=>{if(e.target===d)close();});
  d.querySelector('#wnOk').focus();
}
