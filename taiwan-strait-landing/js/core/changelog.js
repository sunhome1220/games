'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-06.10',items:['「反制先制打擊」決策視窗的文字重新整理：攻方先制打擊的結果改成摘要（陣地數、每處打擊波數、定位機率、偵獲發射車數、摧毀／火力受損／機動受損合計、受創陣地名稱），不再逐一列出每個陣地每輛車的狀況；各項一行、縮排；「目前守方」分成空軍防空、反艦飛彈、長程火力三行。']},
  {v:'2026-12-06.09',items:['結局畫面在手機窄螢幕的排版修正：「雙方損失」每一格的名稱不再被拆成單字（原本「戰／機」「護航／艦」）、數值不再被切掉，放不下時整段換到下一行靠右；結局標題只差一兩個字就換行時（例如「…（慘／勝）」）自動縮小字級留在同一行，縮不下則平衡斷行。']},
  {v:'2026-12-06.08',items:['共軍火力打擊也能多包齊射（飽和攻擊）：點守方單位或機場先出確認面板，可選包數（− 包／＋ 包）與火力（自動／空軍·巡弋／短程彈道／長程火箭），並預覽守方防空本階段還能接戰多少、約幾枚突破、各包命中率、至少命中一次的機率與浪費警告；確認後多包同時發射，守方接戰量與攔截彈逐包消耗，所以打得越集中越容易突破。面板記住上次的包數與火力；手把可操作。電腦攻方不變。']},
  {v:'2026-12-06.07',items:['修改提示文字：點選尚未偵獲的發射陣地時，改為「本階段尚未偵獲此發射陣地的真實發射車（誘餌不計），或已偵獲者均已打擊，無法攻擊」。']},
  {v:'2026-12-06.06',items:['縱深打擊的飽和攻擊改成看共軍「剩餘防空接戰能力」，不再是固定 6 枚：能攔的枚數＝剩餘防空 ×1.5 ÷ 要穿過的防空層數（深入內陸的目標層數多，更容易被打滿）；本階段每打一次就用掉一部分，後面的齊射更容易突破；防空被空戰消耗或打光，接戰量也跟著降低。面板顯示「共軍防空這階段還能接戰約 N 枚」。電腦對手一階段連發多包也適用，所以推演結果略有變動。']},
  {v:'2026-12-06.05',items:['縱深打擊可以一次多波齊發：確認面板新增「− 波／＋ 波」（最多到本階段還能發射的波數與飛彈量）與「火力：自動／雄二E／陸戰飛彈」。共軍防空一次最多同時接戰 6 枚，超過的彈不受攔截，所以多波齊發的每波命中率比分次打高（例：深部目標每波 5%→2 波 10%→3 波 15%）；代價是飛彈用得多、報復值與成本照波數累加，而且命中數超過目標剩餘級數／步數的部分會浪費。面板會即時顯示突破枚數、至少命中一次的機率與浪費警告；手把可用十字鍵／左搖桿上下換列、左右選按鈕。']},
  {v:'2026-12-06.04',items:['手把：縱深打擊／空軍出擊的確認面板一出現，游標自動選到「確認」（不能按時選「取消」），十字鍵／左搖桿左右切換「取消」「確認」，✕ 按下、○ 取消，搖桿上下推可回到地圖游標；有手把時按鈕放大並顯示操作提示']},
  {v:'2026-12-06.03',items:['3D 地圖下的影片模式補上「這一步有變動的格子」黃色強調圈（和 2D 一樣一明一滅）；影片裡雷達站的受損／失效狀態改成每個畫面各存一份，倒回去看時不再顯示成最終狀態。']},
  {v:'2026-12-06.01',items:['修正 3D 地圖時手把無法移動與縮放：右搖桿平移鏡頭、R2 拉近、L2 拉遠；手把游標在 3D 地圖上也會反映滑鼠移動的提示，按 ✕ 可點選棋子與標示。']},
  {v:'2026-12-05.20',items:['3D 地圖補上外圍標記：大陸基地（火箭軍、東部戰區等，顯示戰力數字、可點）、美日基地（嘉手納、宮古・石垣、佐世保、關島等，可點）、外圍地名與隸屬、城市點與名稱、海域名；點外圍有名稱的地點會開資訊。大小跟著棋子縮放，縮小時隱藏隸屬與城市小字，被山擋住時不畫。']},
  {v:'2026-12-05.19',items:['3D 地圖補上外圍陸地：遊戲格以外的大陸北段（長江口、杭州灣一帶）與南段、九州、琉球北段、呂宋北部、巴丹與巴布煙群島、關島，用和 2D 相同的真實海岸輪廓畫成低平陸塊；鏡頭也能移到遊戲格以外。外圍沒有高程資料，所以是平的（2D 也是示意）。']},
  {v:'2026-12-05.18',items:['3D 地圖的城市與城鎮改成真的 3D 小建築：城市是一群高低不同的淺色方塊（中心較高）、城鎮是幾棟矮房，底下鋪柔邊的市區底色；吃光線、順著地形、被山擋住。拉遠時只留市區底色，再遠只留城市，不再是 2D 貼圖排成的點陣。']},
  {v:'2026-12-05.17',items:['固定雷達站（樂山、東引）不再一發就永久失效：有 2 點耐久，第 1 次命中只是「受損」（效果減半，圖示變橘色），第 2 次命中才失效；受損的雷達守方每 2 回合有 50% 機率搶修恢復。']},
  {v:'2026-12-05.16',items:['地圖上台北與各港口的地名不再加 ★，改用粗體加強調色區分勝負目標；圖例同步改成「粗體地名＝勝負目標」。']},
  {v:'2026-12-05.15',items:['縮小看全局時，戰機圖示與「攔截成功」等戰況飄字改成和棋子同比例變小（3D 地圖原本固定螢幕大小，拉遠時比棋子大好幾倍；2D 也跟著棋子縮放）。字縮到小於約 5 像素看不清楚時就不再顯示、5～9 像素之間淡出，戰報裡仍照常記錄。']},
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
