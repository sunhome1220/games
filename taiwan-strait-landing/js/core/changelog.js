'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-24.07',items:['平衡調整（試玩回饋：共軍幾乎贏不了）：共軍火力打擊對已定位目標的單組命中率 33%→50%（★推估）；地面部隊定位率提高（與敵接觸 35%→60%、開戰前已知駐地 25%→40%、隱蔽中每營 攻方制空 5%→15%、均勢 3%→10%，★推估）；共軍海運運力預設改為「樂觀」估計（Shugart 2022，總運力約 13 個旅）。','電腦攻方集中登陸在相鄰灘頭與火力準備地段，不再分散成各自孤立的灘頭被逐一擊破。','登陸前預估：空降落點標籤顯示預估損失 %；運輸船上與待命空降的旅，資訊卡顯示上岸後補給是否足夠。','模擬（2026 預設設定、美日依情勢介入，24 場電腦對電腦）：攻方勝率 0% → 約 42%；美日全面介入約 8%、2030 年約 17%。']},
  {v:'2026-12-24.06',items:['「部隊兵力的表示方式」選通俗文字（預設）時，火力打擊的「包」改稱「組」（一組＝4 枚彈道飛彈或 8 枚長程火箭）：確認面板的「− 組／＋ 組」、「N 組齊射」、「各組命中率」、剩餘火力改寫成「本階段還能發射 N 組」，結束階段的提醒也一樣；選戰棋用語時仍是「包」與「點火力」','同樣的落差一併補上：火力打擊與縱深打擊的命中說明（打掉約 33% 戰力、目標剩 N% 戰力、本階段找到其中約 N%）、美潛艦與盟軍打擊面板的目標戰力與預估損失、單位資訊的「本回合已受傷害」、旅屬砲兵與海鯤維修的戰報、反輻射作戰戰報、作戰參謀的分區戰力（改以旅計）、航艦對決任務的美日航艦狀態，在通俗模式下都不再出現「步」']},
  {v:'2026-12-24.05',items:['暫時關閉「十秒精華影片」：每回合都要把整張地圖轉成圖片存起來，會拖慢遊戲（試玩曾出現 8 fps 警告）。戰後報告的影片按鈕與每回合存圖都已停用，其他匯出（文字、圖片、截圖）不受影響；程式碼保留，日後把 video.js 的 HL_ON 改回 true 即可恢復。']},
  {v:'2026-12-24.04',items:['3D 地圖：左上角新增視角按鈕「俯瞰／斜視／低角度」，一鍵切換傾角（手機不用再靠雙指拖曳）；棋子放大約 25%、縮遠時最小尺寸加大，較好辨認；3D 卡頓時先自動降低解析度，仍不順才詢問是否切回 2D']},
  {v:'2026-12-24.03',items:['修正 3D 地圖點守軍只跳單位資訊、不出火力打擊確認框：同一格疊了好幾個守軍時，立牌互相遮住，點中的常是打不到的那一個；火力打擊模式下改打同格打得到的守軍（2D 也適用）']},
  {v:'2026-12-24.02',items:['判定回合改為最多延後一次：到預計回合（預設 8）時勝負未分，只會再延 2 回合（8→10），第 10 回合一定判定，不再 10→12→14 一路延下去；延後時顯示原因與新判定回合','開局地圖不再是 300% 裁切：預設縮放改為「完整戰區」（台灣全島、海峽與大陸沿岸集結區都看得到），縮放按鈕的百分比可重設回此倍率；縮放下限放寬到 40%','手機：地圖工具列按鈕變多時改為折行，不再把整頁撐寬（原本底部操作列的按鈕會被擠出畫面、文字重疊）','參謀「守方主防方向」的依據改為「戰力（步）＋已辨識／接觸／不明單位數」，與下方敵情表一致（原本一邊是戰力步數、一邊是單位數，看起來對不上）']},
  {v:'2026-12-24.01',items:['新增：攻方運輸船（含載運中的旅）的資訊卡多一行「預估損耗」：守方下一階段打得到這艘船的岸置反艦飛彈車與空射反艦飛彈，沿用既有齊射模型（艦隊防空攔截、尋標命中率）算出預估命中枚數與約損失步數，只是期望值預覽，不改任何規則與數字（全部集火這艘船的最壞估計；潛艦、無人艇、水雷不在內）。']},
  {v:'2026-12-23.01',items:['新增：線上對戰與觀戰（設定頁最下方）。一方在自己的階段「開房」，對手用房號或連結加入、操作另一方，其他人可輸入房號觀戰（唯讀）。用 PeerJS 點對點連線，不需要伺服器；階段結束時把整個局面交給對手，操作中每 2.5 秒更新給對手與觀戰者看。目前沒有防作弊，連線中不能存檔。']},
  {v:'2026-12-22.04',items:['新增作戰參謀（操作攻方時）：輪到你操作時，在背景用己方情報推估的戰局，把主攻北部、主攻中部、先取澎湖各試打 3 回合，在參謀團卡片建議接下來哪個較有利，附依據、信心與風險；敵情不足或差別不大時會直說。只看 3 回合，不代表最後勝負。設定「參謀團」可改成只要情報參謀或關閉']},
  {v:'2026-12-22.03',items:['修正：三機編隊的隨機偏移原本用到戰局種子亂數，開關動畫會讓同一個戰局碼走出不同結果；改用動畫專用亂數（為線上對戰兩邊結果一致做準備）。']},
  {v:'2026-12-22.02',items:['修正：玩家操作守方時，自動存檔、手動存檔、分享連結都會失敗（沒有提示）；現在可以正常存檔與接續。','修正：友軍支援的計算在目標移動後仍用舊位置的鄰格，現在一律用目前位置（電腦推演結果會因此與舊版不同）。']},
  {v:'2026-12-22.01',items:['手感與順暢度：手把震動依事件分輕重（飛彈發射＜命中／輕傷＜受創＜單位被擊毀，齊射時只放行更強的）；單位被擊毀時棋子先閃白再淡出、地圖短暫晃動；點選棋子時彈跳一下；手機地圖工具列按鈕改用半透明純色，不再做背景模糊（省一層合成）。手機的海浪循環動畫本來就已預設關閉（精簡模式）']},
  {v:'2026-12-18.07',items:['601、602 旅（攻擊直升機）出擊時可選批數：面板新增「− 批／＋ 批」，一次對同一目標連續出擊 N 批（預設 1 批，最多到本階段剩餘批數；目標被打掉就停）。沒派完的批數仍在階段結束時自動出擊']},
  {v:'2026-12-18.06',items:['拿掉台北101 的名稱標籤（2D、3D 都不再顯示），101 的外形仍一直顯示']},
  {v:'2026-12-18.05',items:['修正手機上資訊卡的「詳細資料」按鈕按了沒反應（資訊卡搬到浮動卡片後點擊收不到）']},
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
