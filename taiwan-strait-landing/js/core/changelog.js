'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-08.06',items:['新任務「中美航艦對決」：你指揮兩支美軍航艦打擊群（含護航艦、攻擊潛艦），台灣國軍由電腦指揮；5 回合內重創共軍航艦。標準版共軍先發動第一波反艦彈道飛彈，另有簡易版「美軍先制」。','這兩個任務中，艦載機要自己下令出擊（沒派出的不會在階段結束時自動出擊）。']},
  {v:'2026-12-08.05',items:['快訊改成分層格式（中文介面）：標題（冒號前）金黃粗體獨立一行；括號說明小一號灰色；命中、擊沉、擊落、摧毀、突破與扣步用色塊（大於 0 橘紅、0 灰色）；數字粗體；句尾的推估備註換到最下面一行小字。快訊最多顯示 3 行（原 2 行），點一下看全文。']},
  {v:'2026-12-08.04',items:['無人機蜂群與無人艇有了新動畫（2D、3D）：蜂群是一團小點從台灣沿岸飛向目標，出發時散開、接近時聚攏，沒命中的比例越高，中途被打掉（閃一下消失）的越多；無人艇改成海面上的小船，拖白色航跡與水花，從近岸海面高速衝向目標，途中被打掉的閃光沉沒。每個目標一團／一群，戰果文字在抵達後才出現。']},
  {v:'2026-12-08.03',items:['守方無人機蜂群與自殺無人艇會牽制共軍艦隊防空：飛向防空艦涵蓋範圍內的目標時，占用該艦本階段的接戰量（每批無人機 2、每點無人艇 1）並消耗少量攔截彈（★推估）；蜂群在守方階段一開始出擊，之後同一階段的雄二、雄三在防空接近飽和時更容易突破。','巡弋飛彈（雄二E、戰斧、萬劍彈、SLAM-ER）動畫改照真實比例，最長 15 秒（例如飛 1000 km 約 12 秒）；嫌慢可在設定把動畫速度調快。魚雷、無人機仍最長 3.5 秒。']},
  {v:'2026-12-08.02',items:['反艦飛彈動畫依彈種區分（2D 與 3D）：魚叉藍灰細尾跡、雄二金黃細尾跡（皆亞音速）、雄三橘紅粗亮尾焰且飛得快約 2.4 倍（約 2 馬赫）。混合齊射（艦隊雄二／雄三、空射加岸置聯合打擊）分成並排的幾股，慢的先發射，雄三後發先至。']},
  {v:'2026-12-08.01',items:['新增「雄三空射型」（經國號）：依 2026 年 7 月九棚外海首次實彈射擊的報導，射程取 250 km（報導 250～400 km）、超音速，比雄二空射型更難攔截；★數量未公開，推估 2027 年起每年約 20 枚（上限 100）。有存量時經國號優先使用，用完改用雄二空射型。']},
  {v:'2026-12-07.11',items:['修正：隱蔽按鈕按了沒反應（窄螢幕時資訊卡會搬到底部，按鈕事件收不到）。現在寬、窄螢幕都會切換隱蔽／展開。']},
  {v:'2026-12-07.10',items:['守方可主動隱蔽發射車與防空營（守方階段切換，棋子淡化並有虛線圈）：隱蔽中攻方打不到、定位不到，也不能開火或開雷達；展開後攻方下一個攻方階段起看得到。電腦守方不使用此功能。']},
  {v:'2026-12-07.09',items:['取消「海運運力無限」假設：改由「加速造艦」加量取代（兩棲艦群 +6、滾裝船團 +6，運力仍有上限；舊存檔／連結若開了運力無限，視同加速造艦）。難易度滑桿 9 檔依新規則重排，最右端「攻方好打」改為 2026 年、美日不介入、加速造艦＋海象良好＋灘頭補給不限。']},
  {v:'2026-12-07.08',items:['規則頁新增「登陸戰教學（攻方）」：不用手動上船、每個階段的流程、顏色意義、登陸艦與滾裝船的差別、哪裡能登陸、風險、灘頭補給、航行目的地等省事技巧與新手打法。']},
  {v:'2026-12-07.07',items:['假設情境新增攻方「灘頭補給不限（純假設）」：島上部隊不會因灘頭補給容量不足而損耗或崩潰（補給船團運力與被包圍斷補仍照常）；結算頁會標明使用了這個假設。難易度最右檔「攻方好打」一併開啟。']},
  {v:'2026-12-07.06',items:['難易度滑桿不再標示勝率（樣本少、不準）：9 檔改依預測模型排出的相對難度，只顯示每一檔的條件；「攻方好打」仍是 2028 年、運力無限、加速造艦、海象良好的組合。']},
  {v:'2026-12-07.05',items:['新增「分享戰局連結」：設定頁「分享戰局」可複製目前局面的連結（約 10～20 KB），傳給朋友後對方開啟就能從同一局面接手，並選擇操作現在輪到的一方或雙方輪流；也可在設定頁貼上別人的連結載入。這是接力，不是即時同步：兩邊各自繼續。']},
  {v:'2026-12-07.04',items:['難易度滑桿更完整：補了「美日依利益／依情報介入」的模擬樣本，現在最右端「攻方好打」是真的攻方優勢（2028 年、運力無限、加速造艦、海象良好，模擬攻方勝）；已手動改過年代或假設時，拉滑桿會先確認才覆蓋；「自訂」時會列出和最接近一檔差在哪些項目；年代、美日參戰、集結、假設各頁會提示目前是否由難易度決定。']},
  {v:'2026-12-07.03',items:['設定新增「難易度」頁：一條 9 檔的滑桿，從「守方好打」到「攻方好打」，放開後同時套用年代、美日參戰、集結方式與假設開關；每檔顯示電腦對電腦模擬的攻方勝率與平均分差（各 6 場，有誤差）。實測攻方這一端目前最多只到「勢均力敵」附近；後面頁面手動改選項後，滑桿顯示「自訂」。']},
  {v:'2026-12-07.02',items:['新增無人機與無人艇（依年份、★推估）：守方「濱海攻擊無人機」（特別條例，2026 年約 2 萬架、逐年增至 2031 年 20.8 萬架）與「小型自殺無人艇」（2027 年起，至 1,320 艘），守方階段對近岸共軍艦艇與登陸部隊放出蜂群，共軍防空與制空、電戰會降低成效；彈藥面板新增兩列。共軍「攻 11 無人僚機」依年份提高空中戰力（2028 年起 +4%、2030 年起 +8%）。']},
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
