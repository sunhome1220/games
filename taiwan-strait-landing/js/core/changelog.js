'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-24.01',items:['修正 3D 地圖點守軍只跳單位資訊、不出火力打擊確認框：同一格疊了好幾個守軍時，立牌互相遮住，點中的常是打不到的那一個；火力打擊模式下改打同格打得到的守軍（2D 也適用）']},
  {v:'2026-12-23.01',items:['新增：線上對戰與觀戰（設定頁最下方）。一方在自己的階段「開房」，對手用房號或連結加入、操作另一方，其他人可輸入房號觀戰（唯讀）。用 PeerJS 點對點連線，不需要伺服器；階段結束時把整個局面交給對手，操作中每 2.5 秒更新給對手與觀戰者看。目前沒有防作弊，連線中不能存檔。']},
  {v:'2026-12-22.04',items:['新增作戰參謀（操作攻方時）：輪到你操作時，在背景用己方情報推估的戰局，把主攻北部、主攻中部、先取澎湖各試打 3 回合，在參謀團卡片建議接下來哪個較有利，附依據、信心與風險；敵情不足或差別不大時會直說。只看 3 回合，不代表最後勝負。設定「參謀團」可改成只要情報參謀或關閉']},
  {v:'2026-12-22.03',items:['修正：三機編隊的隨機偏移原本用到戰局種子亂數，開關動畫會讓同一個戰局碼走出不同結果；改用動畫專用亂數（為線上對戰兩邊結果一致做準備）。']},
  {v:'2026-12-22.02',items:['修正：玩家操作守方時，自動存檔、手動存檔、分享連結都會失敗（沒有提示）；現在可以正常存檔與接續。','修正：友軍支援的計算在目標移動後仍用舊位置的鄰格，現在一律用目前位置（電腦推演結果會因此與舊版不同）。']},
  {v:'2026-12-22.01',items:['手感與順暢度：手把震動依事件分輕重（飛彈發射＜命中／輕傷＜受創＜單位被擊毀，齊射時只放行更強的）；單位被擊毀時棋子先閃白再淡出、地圖短暫晃動；點選棋子時彈跳一下；手機地圖工具列按鈕改用半透明純色，不再做背景模糊（省一層合成）。手機的海浪循環動畫本來就已預設關閉（精簡模式）']},
  {v:'2026-12-18.07',items:['601、602 旅（攻擊直升機）出擊時可選批數：面板新增「− 批／＋ 批」，一次對同一目標連續出擊 N 批（預設 1 批，最多到本階段剩餘批數；目標被打掉就停）。沒派完的批數仍在階段結束時自動出擊']},
  {v:'2026-12-18.06',items:['拿掉台北101 的名稱標籤（2D、3D 都不再顯示），101 的外形仍一直顯示']},
  {v:'2026-12-18.05',items:['修正手機上資訊卡的「詳細資料」按鈕按了沒反應（資訊卡搬到浮動卡片後點擊收不到）']},
  {v:'2026-12-18.04',items:['手機橫向資訊卡：空間不足，不再顯示「詳細資料」按鈕']},
  {v:'2026-12-18.03',items:['手機橫向資訊卡瘦身：卡片高度跟著內容走，不再撐滿右側留一大塊空白；下方三個按鈕縮小、括號小字換行，不再互相擠壓重疊']},
  {v:'2026-12-18.02',items:['手機橫向：點選單位的資訊卡一律停在右側欄，不再浮在地圖上擋住畫面；手把游標掃過空白處時卡片不會自動收起（避免版面一直來回變動），按 ✕ 才關']},
  {v:'2026-12-18.01',items:['修正手機橫向用手把玩時，資訊卡一直開關閃爍、選取一直切換：只是游標掃過的資訊卡不再併入右側欄（併入會讓地圖變窄、游標下的目標跟著變）；選取單位或基地才併入']},
  {v:'2026-12-17.05',items:['新增參謀團（情報參謀）：你操作的階段，指揮欄多一張「情報參謀」卡片，依己方情報整理北、中、南部、澎湖、海上、大陸各區的敵情（已辨識、接觸、位置不明）與信心，並判斷守方主防方向或攻方可能的主攻方向（附依據與風險）。真實情報模式下只用己方情報，可能判斷錯；設定頁可關閉。']},
  {v:'2026-12-17.04',items:['真實情報模式正式開放：設定頁「情報模式」可選真實情報（戰爭迷霧），關卡也可選。真實情報模式下只能打情報圖上現行的目標（看不到的敵軍點不到、過時標記只看說明）；目標已轉移時火力打擊落空。電腦推演模式也會照情報模式設定。']},
  {v:'2026-12-17.03',items:['真實情報模式（開發中）：電腦守方與美日盟軍也只用情報圖——飛彈、空軍、潛艦、直升機、無人系統、護航艦只打情報圖上現行的目標（雷達接觸可以開火），沒辨識的目標不知道兵種；判斷登陸方向只看到的船團。經典模式不變。']},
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
